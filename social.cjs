'use strict';

const { pool, isReady } = require('./database.cjs');
const Auth = require('./auth.cjs');
const AVATARS = new Set(['cat','fox','frog','bunny','bear','panda','ghost','robot','knight','dragon','slime','chicken']);

function sendJson(res, status, payload) {
  const body = Buffer.from(JSON.stringify(payload));
  res.writeHead(status, {'Content-Type':'application/json; charset=utf-8','Content-Length':body.length,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
  res.end(body);
}
function fail(res, status, error) { sendJson(res, status, {ok:false,error}); }
function originAllowed(req) {
  if (!req.headers.origin) return true;
  try { return new URL(req.headers.origin).host === String(req.headers.host || ''); }
  catch (_) { return false; }
}
function rankName(rating) {
  const value = Number(rating || 1200);
  if (value >= 1800) return 'MASTER';
  if (value >= 1600) return 'DIAMOND';
  if (value >= 1400) return 'PLATINUM';
  if (value >= 1200) return 'GOLD';
  if (value >= 1000) return 'SILVER';
  return 'BRONZE';
}
function publicPlayer(row) {
  return {id:Number(row.id),username:row.username,displayName:row.display_name,avatarId:row.avatar_id||'cat',
    rating:Number(row.rating||1200),gamesPlayed:Number(row.games_played||0),wins:Number(row.wins||0),rank:rankName(row.rating)};
}

async function handleSocialRequest(req, res, url, body = {}, rateLimit = () => true) {
  if (!url.pathname.startsWith('/api/social/')) return false;
  if (!pool || !isReady()) return fail(res,503,'Account services are temporarily unavailable.');
  if (req.method !== 'GET' && req.method !== 'POST') return fail(res,405,'Method not allowed.');
  if (req.method === 'POST' && !originAllowed(req)) return fail(res,403,'Request origin was not allowed.');
  let account;
  try { account = await Auth.getAuthenticatedAccount(req); }
  catch (error) { console.error('[social] auth lookup failed:',error.message); return fail(res,503,'Could not verify your account right now.'); }
  if (!account) return fail(res,401,'Please sign in first.');

  try {
    if (url.pathname === '/api/social/friends' && req.method === 'GET') {
      const [friendRows,incomingRows,outgoingRows,inviteRows] = await Promise.all([
        pool.query("SELECT a.id,a.username,a.display_name,a.avatar_id,a.rating,a.games_played,a.wins,EXISTS(SELECT 1 FROM online_players op WHERE op.account_id=a.id AND op.updated_at>NOW()-INTERVAL '45 seconds') AS online FROM friends f JOIN accounts a ON a.id=f.friend_id WHERE f.account_id=$1 ORDER BY online DESC,a.display_name ASC",[account.id]),
        pool.query("SELECT fr.id,a.id AS account_id,a.username,a.display_name,a.avatar_id,a.rating FROM friend_requests fr JOIN accounts a ON a.id=fr.from_account_id WHERE fr.to_account_id=$1 AND fr.status='pending' ORDER BY fr.created_at DESC LIMIT 30",[account.id]),
        pool.query("SELECT fr.id,a.username,a.display_name FROM friend_requests fr JOIN accounts a ON a.id=fr.to_account_id WHERE fr.from_account_id=$1 AND fr.status='pending' ORDER BY fr.created_at DESC LIMIT 30",[account.id]),
        pool.query("SELECT gi.id,gi.room_code,gi.expires_at,a.username,a.display_name,a.avatar_id FROM game_invites gi JOIN accounts a ON a.id=gi.from_account_id WHERE gi.to_account_id=$1 AND gi.status='pending' AND gi.expires_at>NOW() ORDER BY gi.created_at DESC LIMIT 20",[account.id])
      ]);
      return sendJson(res,200,{
        ok:true,profile:Auth.publicProfile(account),
        friends:friendRows.rows.map(row=>({...publicPlayer(row),online:!!row.online})),
        incomingRequests:incomingRows.rows.map(row=>({...publicPlayer(row),accountId:Number(row.account_id)})),
        outgoingRequests:outgoingRows.rows.map(row=>({id:Number(row.id),username:row.username,displayName:row.display_name})),
        invitations:inviteRows.rows.map(row=>({id:Number(row.id),roomCode:row.room_code,expiresAt:row.expires_at,username:row.username,displayName:row.display_name,avatarId:row.avatar_id||'cat'}))
      });
    }

    if (url.pathname === '/api/social/leaderboard' && req.method === 'GET') {
      const result = await pool.query('SELECT id,username,display_name,avatar_id,rating,games_played,wins FROM accounts ORDER BY rating DESC,wins DESC,games_played DESC,created_at ASC LIMIT 100');
      return sendJson(res,200,{ok:true,players:result.rows.map((row,index)=>({...publicPlayer(row),position:index+1}))});
    }

    if (req.method !== 'POST') return fail(res,405,'Method not allowed.');
    if (!rateLimit(req,'social-'+url.pathname.split('/').pop(),16,60_000,String(account.id))) return fail(res,429,'Too many requests. Please wait a moment.');

    if (url.pathname === '/api/social/avatar') {
      const avatarId=String(body.avatarId||'').toLowerCase();
      if (!AVATARS.has(avatarId)) return fail(res,400,'That avatar is not available.');
      const updated=await pool.query('UPDATE accounts SET avatar_id=$1,updated_at=NOW() WHERE id=$2 RETURNING *',[avatarId,account.id]);
      return sendJson(res,200,{ok:true,profile:Auth.publicProfile(updated.rows[0])});
    }

    if (url.pathname === '/api/social/friend-request') {
      const username=String(body.username||'').trim().toLowerCase();
      if (!/^[a-z0-9_]{3,18}$/.test(username)) return fail(res,400,'Enter a valid username.');
      const found=await pool.query('SELECT id FROM accounts WHERE username=$1 LIMIT 1',[username]);
      if (!found.rowCount) return fail(res,404,'Player not found.');
      const targetId=Number(found.rows[0].id);
      if (targetId===Number(account.id)) return fail(res,400,'You cannot add yourself.');
      const already=await pool.query('SELECT 1 FROM friends WHERE account_id=$1 AND friend_id=$2 LIMIT 1',[account.id,targetId]);
      if (already.rowCount) return fail(res,409,'You are already friends.');
      const reverse=await pool.query("SELECT id FROM friend_requests WHERE from_account_id=$1 AND to_account_id=$2 AND status='pending' ORDER BY created_at DESC LIMIT 1",[targetId,account.id]);
      if (reverse.rowCount) {
        const client=await pool.connect();
        try {
          await client.query('BEGIN');
          await client.query('INSERT INTO friends(account_id,friend_id) VALUES($1,$2),($2,$1) ON CONFLICT DO NOTHING',[account.id,targetId]);
          await client.query("UPDATE friend_requests SET status='accepted',responded_at=NOW() WHERE id=$1",[reverse.rows[0].id]);
          await client.query('COMMIT');
        } catch(error) { await client.query('ROLLBACK').catch(()=>{}); throw error; }
        finally { client.release(); }
        return sendJson(res,200,{ok:true,accepted:true,message:'Friend request accepted.'});
      }
      await pool.query("INSERT INTO friend_requests(from_account_id,to_account_id,status) VALUES($1,$2,'pending')",[account.id,targetId]);
      return sendJson(res,201,{ok:true,message:'Friend request sent.'});
    }

    if (url.pathname === '/api/social/friend-response') {
      const requestId=Number(body.requestId),accept=!!body.accept;
      if (!Number.isSafeInteger(requestId)||requestId<1) return fail(res,400,'Invalid friend request.');
      const client=await pool.connect();
      try {
        await client.query('BEGIN');
        const selected=await client.query('SELECT id,from_account_id,to_account_id,status FROM friend_requests WHERE id=$1 FOR UPDATE',[requestId]);
        const request=selected.rows[0];
        if (!request||Number(request.to_account_id)!==Number(account.id)||request.status!=='pending') {
          await client.query('ROLLBACK'); return fail(res,404,'Friend request not found.');
        }
        if (accept) await client.query('INSERT INTO friends(account_id,friend_id) VALUES($1,$2),($2,$1) ON CONFLICT DO NOTHING',[request.from_account_id,request.to_account_id]);
        await client.query('UPDATE friend_requests SET status=$1,responded_at=NOW() WHERE id=$2',[accept?'accepted':'declined',requestId]);
        await client.query('COMMIT');
        return sendJson(res,200,{ok:true,accepted:accept});
      } catch(error) { await client.query('ROLLBACK').catch(()=>{}); throw error; }
      finally { client.release(); }
    }

    if (url.pathname === '/api/social/friend-remove') {
      const friendId=Number(body.friendId);
      if (!Number.isSafeInteger(friendId)||friendId<1||friendId===Number(account.id)) return fail(res,400,'Invalid friend.');
      await pool.query('DELETE FROM friends WHERE (account_id=$1 AND friend_id=$2) OR (account_id=$2 AND friend_id=$1)',[account.id,friendId]);
      return sendJson(res,200,{ok:true});
    }

    if (url.pathname === '/api/social/invite') {
      const friendId=Number(body.friendId),code=String(body.code||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,6);
      if (!Number.isSafeInteger(friendId)||friendId<1||friendId===Number(account.id)) return fail(res,400,'Invalid friend.');
      if (!/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/.test(code)) return fail(res,400,'Invalid room code.');
      const friendship=await pool.query('SELECT 1 FROM friends WHERE account_id=$1 AND friend_id=$2 LIMIT 1',[account.id,friendId]);
      if (!friendship.rowCount) return fail(res,403,'You can invite friends only.');
      const room=await pool.query("SELECT r.room_id FROM active_rooms r JOIN online_players p ON p.token=r.white_token WHERE r.code=$1 AND r.mode='private' AND r.black_token IS NULL AND p.account_id=$2 AND r.updated_at>NOW()-INTERVAL '15 minutes' ORDER BY r.updated_at DESC LIMIT 1",[code,account.id]);
      if (!room.rowCount) return fail(res,409,'Create a new private room before inviting a friend.');
      await pool.query("INSERT INTO game_invites(from_account_id,to_account_id,room_id,room_code,expires_at) VALUES($1,$2,$3,$4,NOW()+INTERVAL '5 minutes')",[account.id,friendId,room.rows[0].room_id,code]);
      return sendJson(res,201,{ok:true,message:'Game invitation sent.'});
    }

    if (url.pathname === '/api/social/invite-response') {
      const inviteId=Number(body.inviteId),accept=!!body.accept;
      if (!Number.isSafeInteger(inviteId)||inviteId<1) return fail(res,400,'Invalid invitation.');
      const client=await pool.connect();
      try {
        await client.query('BEGIN');
        const selected=await client.query('SELECT id,room_id,room_code,status,expires_at FROM game_invites WHERE id=$1 AND to_account_id=$2 FOR UPDATE',[inviteId,account.id]);
        const invite=selected.rows[0];
        if (!invite||invite.status!=='pending') { await client.query('ROLLBACK'); return fail(res,404,'Invitation not found.'); }
        if (new Date(invite.expires_at).getTime()<=Date.now()) {
          await client.query("UPDATE game_invites SET status='expired',responded_at=NOW() WHERE id=$1",[inviteId]);
          await client.query('COMMIT'); return fail(res,410,'This invitation has expired.');
        }
        if (accept) {
          const room=await client.query("SELECT 1 FROM active_rooms WHERE room_id=$1 AND code=$2 AND mode='private' AND black_token IS NULL",[invite.room_id,invite.room_code]);
          if (!room.rowCount) {
            await client.query("UPDATE game_invites SET status='expired',responded_at=NOW() WHERE id=$1",[inviteId]);
            await client.query('COMMIT'); return fail(res,410,'The room is no longer available.');
          }
        }
        await client.query('UPDATE game_invites SET status=$1,responded_at=NOW() WHERE id=$2',[accept?'accepted':'declined',inviteId]);
        await client.query('COMMIT');
        return sendJson(res,200,{ok:true,accepted:accept,code:accept?invite.room_code:null});
      } catch(error) { await client.query('ROLLBACK').catch(()=>{}); throw error; }
      finally { client.release(); }
    }
    return fail(res,404,'Unknown social endpoint.');
  } catch(error) {
    if (error&&error.code==='23505') return fail(res,409,'A matching request already exists.');
    console.error('[social] endpoint failed:',error.message);
    return fail(res,500,'Social request failed. Please try again.');
  }
}
module.exports = {handleSocialRequest,rankName};
