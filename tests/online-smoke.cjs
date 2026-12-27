'use strict';
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const rawBase=process.env.BASE_URL||'http://127.0.0.1:3000';
const BASE=rawBase.endsWith('/')?rawBase.slice(0,-1):rawBase;
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function request(path,{method='GET',body,cookie}={}){
 const headers={};if(body!==undefined)headers['content-type']='application/json';if(cookie)headers.cookie=cookie;
 const r=await fetch(BASE+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body)});
 return {status:r.status,data:await r.json().catch(()=>({})),cookie:r.headers.get('set-cookie')?.split(';',1)[0]||cookie||''};
}
async function makeClient(label){
 const username=('on'+label+Date.now().toString(36)+crypto.randomBytes(2).toString('hex')).slice(0,18).toLowerCase();
 const result=await request('/api/auth/register',{method:'POST',body:{username,displayName:'Smoke '+label,password:'Online-Smoke-Only-2026!'}});
 assert.equal(result.status,201,'test player account should register');
 return {cookie:result.cookie,token:crypto.randomUUID(),name:'Smoke '+label};
}
async function post(client,path,body={}){return request(path,{method:'POST',cookie:client.cookie,body:{token:client.token,...body}});}
async function poll(client,since=0,wait=0){return request('/api/poll?token='+encodeURIComponent(client.token)+'&since='+since+'&wait='+wait,{cookie:client.cookie});}
(async()=>{
 const guest=await request('/api/session',{method:'POST',body:{token:crypto.randomUUID(),name:'Guest'}});
 assert.equal(guest.status,401,'anonymous online sessions must be rejected');
 const a=await makeClient('White'),b=await makeClient('Black');
 assert.equal((await post(a,'/api/session')).status,200);
 assert.equal((await post(b,'/api/session')).status,200);
 assert.equal((await post(a,'/api/quick-match')).status,200);
 assert.equal((await post(b,'/api/quick-match')).status,200);
 const [pa,pb]=await Promise.all([poll(a),poll(b)]);
 const ma=pa.data.events.find(x=>x.type==='match_found')?.data;
 const mb=pb.data.events.find(x=>x.type==='match_found')?.data;
 assert.ok(ma&&mb);assert.notEqual(ma.color,mb.color);
 const white=ma.color==='w'?a:b,black=white===a?b:a;
 const move=await post(white,'/api/move',{from:52,to:36});assert.equal(move.status,200);
 const illegal=await post(black,'/api/move',{from:0,to:16});assert.equal(illegal.status,422);
 await post(white,'/api/leave-room');await post(black,'/api/leave-room');
 const room=await post(a,'/api/create-room');assert.equal(room.status,200);assert.match(room.data.code,/^[A-Z0-9]{6}$/);
 const joined=await post(b,'/api/join-room',{code:room.data.code});assert.equal(joined.status,200);
 const baseline=await poll(b);const seq=baseline.data.seq||0;
 const waitingPoll=poll(b,seq,5000);await sleep(120);
 const resigned=await post(a,'/api/resign');assert.equal(resigned.status,200);
 const delivered=await waitingPoll;assert.equal(delivered.status,200);
 assert.ok(delivered.data.events.some(event=>event.type==='game_state'));
 const resumed=await post(a,'/api/session');assert.equal(resumed.status,200);assert.equal(resumed.data.resumed,true);
 const restored=await poll(a,0,0);assert.ok(restored.data.events.some(event=>event.type==='game_state'));
 await post(a,'/api/leave-room');await post(b,'/api/leave-room');
 console.log('V16 authenticated matchmaking, move validation, private rooms, polling, reconnect and anonymous rejection tests passed.');
})().catch(e=>{console.error(e);process.exit(1);});
