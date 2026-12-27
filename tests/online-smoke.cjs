'use strict';
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const rawBase=process.env.BASE_URL||'http://127.0.0.1:3000';
const BASE=rawBase.endsWith('/')?rawBase.slice(0,-1):rawBase;
async function post(path,body){const r=await fetch(BASE+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});return {status:r.status,data:await r.json().catch(()=>({}))};}
async function poll(token){const r=await fetch(BASE+'/api/poll?token='+encodeURIComponent(token)+'&since=0&wait=0');return r.json();}
(async()=>{
 const a=crypto.randomUUID(),b=crypto.randomUUID();
 assert.equal((await post('/api/session',{token:a,name:'Smoke White'})).status,200);
 assert.equal((await post('/api/session',{token:b,name:'Smoke Black'})).status,200);
 assert.equal((await post('/api/quick-match',{token:a})).status,200);
 assert.equal((await post('/api/quick-match',{token:b})).status,200);
 const [pa,pb]=await Promise.all([poll(a),poll(b)]);
 const ma=pa.events.find(x=>x.type==='match_found')?.data;
 const mb=pb.events.find(x=>x.type==='match_found')?.data;
 assert.ok(ma&&mb);assert.notEqual(ma.color,mb.color);
 const white=ma.color==='w'?a:b, black=white===a?b:a;
 const move=await post('/api/move',{token:white,from:52,to:36});
 assert.equal(move.status,200);
 const illegal=await post('/api/move',{token:black,from:0,to:16});
 assert.equal(illegal.status,422);
 await post('/api/leave-room',{token:white});
 await post('/api/leave-room',{token:black});
 const room=await post('/api/create-room',{token:a});
 assert.equal(room.status,200);assert.match(room.data.code,/^[A-Z0-9]{6}$/);
 const joined=await post('/api/join-room',{token:b,code:room.data.code});
 assert.equal(joined.status,200);
 console.log('Online matchmaking, legal move, illegal-move rejection and private-room tests passed.');
})().catch(e=>{console.error(e);process.exit(1);});
