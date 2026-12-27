'use strict';

(function(){
  const topActions=document.querySelector('.top-actions');
  if(!topActions)return;
  const avatarGlyphs={cat:'🐱',fox:'🦊',frog:'🐸',bunny:'🐰',bear:'🐻',panda:'🐼',ghost:'👻',robot:'🤖',knight:'🛡️',dragon:'🐲',slime:'🟢',chicken:'🐤'};
  const avatarChoices=[['cat','Cat'],['fox','Fox'],['frog','Frog'],['bunny','Bunny'],['bear','Bear'],['panda','Panda'],['ghost','Ghost'],['robot','Robot'],['knight','Knight'],['dragon','Dragon'],['slime','Slime'],['chicken','Chicken']];
  const state={data:null,tab:'friends',searching:false,match:{active:false,color:null,profiles:{},players:{}}};
  const style=document.createElement('style');
  style.textContent=[
    '.cp-pixel,.cp-pixel *{font-family:"Courier New",monospace!important;letter-spacing:.015em}',
    '.cp-overlay{position:fixed;inset:0;z-index:42000;display:none;align-items:center;justify-content:center;padding:12px;background:#070c18ef;backdrop-filter:blur(3px)}.cp-overlay.show{display:flex}',
    '.cp-dialog{width:min(760px,100%);max-height:min(90dvh,820px);overflow:auto;border:3px solid #5fdbbd;background:#15243a;color:#fff3d7;box-shadow:8px 8px 0 #050914;border-radius:3px;padding:16px}',
    '.cp-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:13px;border-bottom:2px dashed #47657b;padding-bottom:10px}.cp-head h2{margin:0;color:#ffe4a6;font-size:18px;letter-spacing:.08em;text-transform:uppercase}',
    '.cp-close,.cp-button,.cp-tab,.cp-skin-card{border:2px solid #4d7c84;background:#203c51;color:#e9fff3;padding:9px 11px;border-radius:3px;font-weight:900;cursor:pointer;box-shadow:3px 3px 0 #07121c}.cp-close{font-size:17px;padding:4px 10px}',
    '.cp-tabs{display:flex;gap:7px;flex-wrap:wrap;margin:0 0 14px}.cp-tab{flex:1;min-width:110px;color:#b7d8d7}.cp-tab.active{background:#e7ba77;border-color:#fff0bd;color:#352416}.cp-panel{display:none}.cp-panel.active{display:block}',
    '.cp-card{border:2px solid #426574;background:#1b3042;padding:11px;margin:9px 0;border-radius:3px;box-shadow:3px 3px 0 #0b1420}.cp-row{display:flex;align-items:center;gap:10px;min-width:0}',
    '.cp-avatar{display:grid;place-items:center;flex:none;width:38px;height:38px;background:#eac38b;color:#2c2730;border:2px solid #fff0c3;box-shadow:2px 2px 0 #06111c;font-size:22px;image-rendering:pixelated}',
    '.cp-main{min-width:0;flex:1}.cp-main strong{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#fff2d4;font-size:12px}.cp-main small{display:block;color:#9fc7c7;font-size:10px;margin-top:4px}.cp-meta{color:#f4d18e;font-size:10px;font-weight:900;white-space:nowrap}',
    '.cp-actions{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}.cp-button{font-size:10px;padding:7px 9px}.cp-button.primary{background:#b8f0c7;border-color:#ecffdb;color:#153526}.cp-button.danger{background:#7c3946;border-color:#dc8995;color:#fff0f0}.cp-button:disabled{opacity:.38;cursor:not-allowed}',
    '.cp-empty{padding:14px;text-align:center;color:#a9cbcb;border:2px dashed #456979;font-size:11px}.cp-form{display:flex;gap:8px;margin-bottom:12px}.cp-form input{min-width:0;flex:1;border:2px solid #4d7c84;background:#0e1b2b;color:#fff5df;padding:10px;border-radius:3px;font:inherit;outline:none}',
    '.cp-section-title{margin:14px 0 6px;color:#aee5d1;font-size:10px;font-weight:900;letter-spacing:.14em;text-transform:uppercase}.cp-rank{display:inline-block;border:1px solid #c79b5d;padding:3px 5px;margin-right:5px;background:#3d3340;color:#ffdfa0;font-size:9px;font-weight:900}',
    '.cp-list{display:grid;gap:7px}.cp-profile-top{display:flex;align-items:center;gap:13px;margin-bottom:12px}.cp-profile-top .cp-avatar{width:58px;height:58px;font-size:32px}',
    '.cp-avatar-grid{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:8px}.cp-avatar-choice{border:2px solid #426574;background:#1b3042;color:#fff2d4;padding:8px 3px;border-radius:3px;cursor:pointer;box-shadow:2px 2px 0 #0b1420}.cp-avatar-choice span{display:block;font-size:22px}.cp-avatar-choice small{font-size:9px}.cp-avatar-choice.active{border-color:#ffe2a2;background:#4b442f}',
    '.cp-rating{font-size:28px;color:#ffe6a8;font-weight:900}.cp-toast{position:fixed;z-index:50000;left:50%;bottom:20px;transform:translateX(-50%);max-width:min(90vw,520px);background:#152b3d;border:2px solid #7fe1c5;color:#effff7;padding:10px 14px;box-shadow:4px 4px 0 #050914;font:900 11px "Courier New",monospace;text-align:center}',
    '.cp-skin-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}.cp-skin-card{min-height:98px;text-align:left}.cp-skin-card.active{border-color:#ffe2a2;background:#605039;color:#fff4d6}.cp-skin-card strong{display:block;font-size:12px;margin-bottom:7px}.cp-skin-card small{display:block;color:#a9cbcb;font-size:9px}',
    '.cp-original-skin-section{display:none!important}#cpHubButton,#cpShopButton{font-size:10px!important;letter-spacing:.06em;padding:10px 11px!important}',
    '@media(max-width:760px){#cpHubButton,#cpShopButton{padding:8px 7px!important;font-size:9px!important}.cp-dialog{padding:11px}.cp-avatar-grid{grid-template-columns:repeat(4,minmax(0,1fr))}.cp-row{align-items:flex-start}.cp-actions{max-width:43%}.cp-meta{white-space:normal}}',
    '@media(max-width:390px){#cpHubButton{font-size:0!important}#cpHubButton:after{content:"♟";font-size:17px}#cpShopButton{font-size:0!important}#cpShopButton:after{content:"✦";font-size:17px}}'
  ].join('');
  document.head.appendChild(style);
  function makeButton(id,label,title){const button=document.createElement('button');button.type='button';button.id=id;button.className='icon-btn cp-pixel';button.textContent=label;button.title=title;return button;}
  const hubButton=makeButton('cpHubButton','SOCIAL','Friends, avatars and leaderboard');
  const shopButton=makeButton('cpShopButton','PIXEL SHOP','Change your board and piece skin');
  const settingsButton=document.getElementById('settingsBtn');
  topActions.insertBefore(hubButton,settingsButton||null);topActions.insertBefore(shopButton,settingsButton||null);
  const brand=document.querySelector('.brand-name');if(brand)brand.textContent='CUTE CHESS PIXEL';
  const sub=document.querySelector('.brand-sub');if(sub)sub.textContent='PIXEL CHESS · PLAY TOGETHER';
  const heading=document.querySelector('.board-heading h1');if(heading)heading.textContent='Cute Chess Pixel';
  document.title='Cute Chess Pixel — Pixel Chess Online';
  const boardColumn=document.querySelector('.board-column');
  const profileRibbon=document.createElement('section');
  profileRibbon.className='cp-match-profiles cp-pixel';
  profileRibbon.id='cpMatchProfiles';
  profileRibbon.setAttribute('aria-label','Your player profile and match opponent');
  profileRibbon.innerHTML=
    '<article class="cp-match-card cp-match-you" data-profile-slot="you">' +
      '<div class="cp-match-avatar" data-avatar>♟</div>' +
      '<div class="cp-match-copy"><span class="cp-match-label" data-label>YOUR PROFILE</span><strong data-name>Loading profile…</strong><small data-details>Sign in to show your player card</small></div>' +
      '<span class="cp-match-badge" data-badge>YOU</span>' +
    '</article>' +
    '<article class="cp-match-card cp-match-opponent" data-profile-slot="opponent">' +
      '<div class="cp-match-avatar" data-avatar>♟</div>' +
      '<div class="cp-match-copy"><span class="cp-match-label" data-label>OPPONENT</span><strong data-name>Waiting for a match</strong><small data-details>Your opponent appears here</small></div>' +
      '<span class="cp-match-badge" data-badge>WAITING</span>' +
    '</article>';
  if(boardColumn)boardColumn.insertBefore(profileRibbon,boardColumn.firstElementChild);

  const sceneBackdrop=document.querySelector('.season-backdrop');
  if(sceneBackdrop&&!sceneBackdrop.querySelector('.cp-scene-particles')){
    const particles=document.createElement('div');
    particles.className='cp-scene-particles';
    particles.setAttribute('aria-hidden','true');
    for(let i=0;i<26;i++){
      const particle=document.createElement('i');
      particle.className='cp-scene-particle';
      particle.style.left=((i*37+11)%97)+'%';
      particle.style.setProperty('--delay',(-((i*7)%23))+'s');
      particle.style.setProperty('--duration',(12+(i%7)*2)+'s');
      particle.style.setProperty('--drift',(((i%5)-2)*13)+'px');
      particle.style.setProperty('--size',(2+(i%3))+'px');
      particles.appendChild(particle);
    }
    sceneBackdrop.appendChild(particles);
  }

  const skinButtons=Array.from(document.querySelectorAll('.skin-btn'));
  if(skinButtons.length){
    const leftPanel=document.querySelector('.left-panel');
    const headingNode=Array.from(document.querySelectorAll('.left-panel *')).find(node=>node.children.length===0&&/^(PIECE STYLE|PIECE SKIN|รูปแบบตัวหมาก)$/i.test((node.textContent||'').trim()));
    if(headingNode&&leftPanel){let section=headingNode;while(section.parentElement&&section.parentElement!==leftPanel&&!section.querySelector('.skin-btn'))section=section.parentElement;if(section!==leftPanel&&section.querySelector('.skin-btn'))section.classList.add('cp-original-skin-section');}
  }
  const hub=document.createElement('div');hub.className='cp-overlay cp-pixel';hub.id='cpHubOverlay';
  hub.innerHTML='<section class="cp-dialog" role="dialog" aria-modal="true" aria-labelledby="cpHubTitle"><header class="cp-head"><h2 id="cpHubTitle">PLAYER HUB</h2><button type="button" class="cp-close" id="cpHubClose">×</button></header><nav class="cp-tabs"><button class="cp-tab active" data-tab="friends">FRIENDS</button><button class="cp-tab" data-tab="leaderboard">LEADERBOARD</button><button class="cp-tab" data-tab="ranked">RANKED</button><button class="cp-tab" data-tab="avatar">AVATAR</button></nav><section class="cp-panel active" id="cpFriendsPanel"><form class="cp-form" id="cpAddFriendForm"><input id="cpFriendUsername" maxlength="18" placeholder="Enter player username" required><button class="cp-button primary">ADD FRIEND</button></form><h3 class="cp-section-title">Friend requests</h3><div class="cp-list" id="cpRequests"></div><h3 class="cp-section-title">Game invitations</h3><div class="cp-list" id="cpInvites"></div><h3 class="cp-section-title">Your friends</h3><div class="cp-list" id="cpFriends"></div><h3 class="cp-section-title">Outgoing requests</h3><div class="cp-list" id="cpOutgoing"></div></section><section class="cp-panel" id="cpLeaderboardPanel"><p class="cp-empty">GLOBAL STANDINGS · TOP 100 PLAYERS</p><div class="cp-list" id="cpLeaderboard"></div></section><section class="cp-panel" id="cpRankedPanel"><div class="cp-card"><div class="cp-section-title">YOUR RANKED RATING</div><div class="cp-rating" id="cpRating">1200</div><div class="cp-rank" id="cpRank">GOLD</div><p class="cp-empty">Only ranked games change your rating.</p><button class="cp-button primary" type="button" id="cpRankedStart">FIND RANKED MATCH</button><p class="cp-section-title" id="cpRankedStatus">Ready to play.</p></div></section><section class="cp-panel" id="cpAvatarPanel"><div class="cp-profile-top"><div class="cp-avatar" id="cpCurrentAvatar">🐱</div><div><strong id="cpCurrentName">Player</strong><div class="cp-meta" id="cpCurrentUsername">@player</div></div></div><h3 class="cp-section-title">Choose your pixel avatar</h3><div class="cp-avatar-grid" id="cpAvatarChoices"></div></section></section>';
  document.body.appendChild(hub);
  const shop=document.createElement('div');shop.className='cp-overlay cp-pixel';shop.id='cpShopOverlay';
  shop.innerHTML='<section class="cp-dialog" role="dialog" aria-modal="true"><header class="cp-head"><h2>PIXEL SKIN SHOP</h2><button type="button" class="cp-close" id="cpShopClose">×</button></header><p class="cp-empty">Choose your board and piece appearance here.</p><div class="cp-skin-grid" id="cpSkinGrid"></div></section>';
  document.body.appendChild(shop);
  const $=id=>document.getElementById(id);
  function toast(message){let el=$('cpToast');if(!el){el=document.createElement('div');el.id='cpToast';el.className='cp-toast cp-pixel';document.body.appendChild(el);}el.textContent=message;el.hidden=false;clearTimeout(el._timer);el._timer=setTimeout(()=>{el.hidden=true;},3000);}
  function token(){try{return localStorage.getItem('checkmateClubOnlineToken')||'';}catch(_){return '';}}
  async function api(path,method='GET',body){const response=await fetch(path,{method,credentials:'same-origin',cache:'no-store',headers:body===undefined?{}:{'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});const data=await response.json().catch(()=>({}));if(!response.ok||data.ok===false)throw new Error(data.error||'Request failed.');return data;}
  const avatar=id=>avatarGlyphs[id]||'🐱';
  function empty(host,message){host.replaceChildren();const p=document.createElement('p');p.className='cp-empty';p.textContent=message;host.appendChild(p);}
  function personCard(person,extra,actions=[]){const row=document.createElement('div');row.className='cp-card cp-row';const pic=document.createElement('div');pic.className='cp-avatar';pic.textContent=avatar(person.avatarId);const main=document.createElement('div');main.className='cp-main';const name=document.createElement('strong');name.textContent=person.displayName||person.username||'Player';const detail=document.createElement('small');detail.textContent='@'+(person.username||'player')+' · '+(person.rank||'PLAYER')+' · '+Number(person.rating||1200)+' RP';main.append(name,detail);const meta=document.createElement('span');meta.className='cp-meta';meta.textContent=extra||'';const buttons=document.createElement('div');buttons.className='cp-actions';actions.forEach(b=>buttons.appendChild(b));row.append(pic,main,meta,buttons);return row;}
  function action(label,kind,handler,disabled=false){const b=document.createElement('button');b.type='button';b.className='cp-button '+(kind||'');b.textContent=label;b.disabled=disabled;b.addEventListener('click',handler);return b;}
  function setTab(tab){state.tab=tab;hub.querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('active',b.dataset.tab===tab));['friends','leaderboard','ranked','avatar'].forEach(n=>$(n==='avatar'?'cpAvatarPanel':'cp'+n.charAt(0).toUpperCase()+n.slice(1)+'Panel').classList.toggle('active',n===tab));if(tab==='leaderboard')loadLeaderboard();}
  function renderAvatars(){const host=$('cpAvatarChoices');host.replaceChildren();const selected=state.data?.profile?.avatarId||'cat';avatarChoices.forEach(([id,label])=>{const b=document.createElement('button');b.type='button';b.className='cp-avatar-choice'+(selected===id?' active':'');b.innerHTML='<span></span><small></small>';b.querySelector('span').textContent=avatar(id);b.querySelector('small').textContent=label;b.addEventListener('click',async()=>{try{const result=await api('/api/social/avatar','POST',{avatarId:id});state.data.profile=result.profile;if($('cmcAvatar'))$('cmcAvatar').textContent=avatar(id);if(token())api('/api/auth/link-player','POST',{token:token()}).catch(()=>{});renderHub();renderMatchProfiles();toast('Avatar updated.');}catch(e){toast(e.message);}});host.appendChild(b);});}
  function renderMatchProfiles(){
    const data=state.data&&state.data.profile?state.data.profile:null;
    const match=state.match||{active:false,color:null,profiles:{},players:{}};
    const ownColor=match.color;
    const otherColor=ownColor==='w'?'b':ownColor==='b'?'w':null;
    const ownFromMatch=match.active&&ownColor?match.profiles?.[ownColor]:null;
    const opponentFromMatch=match.active&&otherColor?match.profiles?.[otherColor]:null;
    const own=ownFromMatch||data;
    const opponentName=otherColor?(match.players?.[otherColor]||'Opponent'):'';
    const drawCard=(slot,person,label,badge,placeholder)=>{
      const card=profileRibbon.querySelector('[data-profile-slot="'+slot+'"]');
      if(!card)return;
      const photo=card.querySelector('[data-avatar]');
      const name=card.querySelector('[data-name]');
      const details=card.querySelector('[data-details]');
      const tag=card.querySelector('[data-label]');
      const badgeNode=card.querySelector('[data-badge]');
      const display=person?.displayName||person?.name||placeholder;
      photo.textContent=person?avatar(person.avatarId):'♟';
      name.textContent=display;
      const username=person?.username?('@'+person.username+' · '):'';
      const rating=person?.rating?Number(person.rating).toLocaleString()+' RP':'';
      const rank=person?.rating?(person.rating>=1800?'MASTER':person.rating>=1600?'DIAMOND':person.rating>=1400?'PLATINUM':person.rating>=1200?'GOLD':person.rating>=1000?'SILVER':'BRONZE'):'';
      details.textContent=person?(username+rating+(rank?' · '+rank:'')):(slot==='you'?'Your account profile will appear here.':'Play online to meet your opponent.');
      tag.textContent=label;
      badgeNode.textContent=badge;
      card.classList.toggle('is-waiting',!person&&slot==='opponent');
      card.classList.toggle('is-live',!!person&&slot==='opponent'&&match.active);
    };
    drawCard('you',own,match.active&&ownColor?'YOU · '+(ownColor==='w'?'WHITE':'BLACK'):'YOUR PROFILE','YOU','Sign in to continue');
    drawCard('opponent',opponentFromMatch||null,match.active?'OPPONENT · '+(otherColor==='w'?'WHITE':'BLACK'):'OPPONENT',match.active?'LIVE':'WAITING',opponentName||'Waiting for a match');
  }
  document.addEventListener('cutechess:matchprofiles',event=>{
    const detail=event.detail||{};
    state.match={active:!!detail.active,color:detail.color||null,profiles:detail.profiles||{},players:detail.players||{}};
    renderMatchProfiles();
  });
  function renderHub(){if(!state.data)return;const p=state.data.profile||{};$('cpCurrentAvatar').textContent=avatar(p.avatarId);$('cpCurrentName').textContent=p.displayName||'Player';$('cpCurrentUsername').textContent='@'+(p.username||'player');$('cpRating').textContent=Number(p.rating||1200).toLocaleString();$('cpRank').textContent=p.rating>=1800?'MASTER':p.rating>=1600?'DIAMOND':p.rating>=1400?'PLATINUM':p.rating>=1200?'GOLD':p.rating>=1000?'SILVER':'BRONZE';
    const requests=$('cpRequests');requests.replaceChildren();(state.data.incomingRequests||[]).forEach(r=>{requests.appendChild(personCard(r,'REQUEST',[action('ACCEPT','primary',async()=>{try{await api('/api/social/friend-response','POST',{requestId:r.id,accept:true});await refresh();toast('Friend added.');}catch(e){toast(e.message);}}),action('DECLINE','danger',async()=>{try{await api('/api/social/friend-response','POST',{requestId:r.id,accept:false});await refresh();}catch(e){toast(e.message);}})]));});if(!requests.children.length)empty(requests,'No new friend requests.');
    const invites=$('cpInvites');invites.replaceChildren();(state.data.invitations||[]).forEach(i=>{invites.appendChild(personCard(i,'GAME INVITE',[action('JOIN','primary',async()=>{try{const accepted=await api('/api/social/invite-response','POST',{inviteId:i.id,accept:true});await api('/api/join-room','POST',{token:token(),code:accepted.code});hub.classList.remove('show');toast('Joining your friend’s game…');}catch(e){toast(e.message);}}),action('DECLINE','danger',async()=>{try{await api('/api/social/invite-response','POST',{inviteId:i.id,accept:false});await refresh();}catch(e){toast(e.message);}})]));});if(!invites.children.length)empty(invites,'No active game invitations.');
    const friends=$('cpFriends');friends.replaceChildren();(state.data.friends||[]).forEach(f=>{friends.appendChild(personCard(f,f.online?'ONLINE':'OFFLINE',[action('INVITE','primary',async()=>{try{const room=await api('/api/create-room','POST',{token:token()});await api('/api/social/invite','POST',{friendId:f.id,code:room.code});await refresh();toast('Game invite sent to '+f.displayName+'.');}catch(e){toast(e.message);}},!f.online),action('REMOVE','danger',async()=>{try{await api('/api/social/friend-remove','POST',{friendId:f.id});await refresh();}catch(e){toast(e.message);}})]));});if(!friends.children.length)empty(friends,'Add a friend by their username to play together.');
    const outgoing=$('cpOutgoing');outgoing.replaceChildren();(state.data.outgoingRequests||[]).forEach(r=>outgoing.appendChild(personCard(r,'PENDING')));if(!outgoing.children.length)empty(outgoing,'No outgoing requests.');
    const notifications=(state.data.incomingRequests||[]).length+(state.data.invitations||[]).length;hubButton.textContent=notifications?'SOCIAL ('+notifications+')':'SOCIAL';renderAvatars();renderMatchProfiles();}
  async function refresh(){try{state.data=await api('/api/social/friends');renderHub();renderMatchProfiles();}catch(e){if(e.message==='Please sign in first.'){state.data=null;hubButton.textContent='SOCIAL';renderMatchProfiles();}else if(hub.classList.contains('show'))toast(e.message);}}
  async function loadLeaderboard(){try{const data=await api('/api/social/leaderboard');const host=$('cpLeaderboard');host.replaceChildren();(data.players||[]).forEach(p=>host.appendChild(personCard(p,'#'+p.position+' · '+p.wins+'W / '+p.gamesPlayed+'G',[(()=>{const r=document.createElement('span');r.className='cp-rank';r.textContent=p.rank;return r;})()])));if(!host.children.length)empty(host,'No ranked players yet.');}catch(e){empty($('cpLeaderboard'),e.message);}}
  hubButton.addEventListener('click',async()=>{hub.classList.add('show');await refresh();});
  shopButton.addEventListener('click',()=>{shop.classList.add('show');renderSkins();});
  $('cpHubClose').addEventListener('click',()=>hub.classList.remove('show'));$('cpShopClose').addEventListener('click',()=>shop.classList.remove('show'));
  hub.addEventListener('click',e=>{if(e.target===hub)hub.classList.remove('show');});shop.addEventListener('click',e=>{if(e.target===shop)shop.classList.remove('show');});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){hub.classList.remove('show');shop.classList.remove('show');}});
  hub.querySelectorAll('[data-tab]').forEach(b=>b.addEventListener('click',()=>setTab(b.dataset.tab)));
  $('cpAddFriendForm').addEventListener('submit',async e=>{e.preventDefault();try{await api('/api/social/friend-request','POST',{username:$('cpFriendUsername').value});$('cpFriendUsername').value='';await refresh();toast('Friend request sent.');}catch(err){toast(err.message);}});
  $('cpRankedStart').addEventListener('click',async()=>{const b=$('cpRankedStart');try{if(!token())throw new Error('Sign in before starting ranked games.');if(state.searching){await api('/api/cancel-queue','POST',{token:token()});state.searching=false;b.textContent='FIND RANKED MATCH';$('cpRankedStatus').textContent='Search cancelled.';return;}const result=await api('/api/ranked-match','POST',{token:token()});if(result.status==='matched'){state.searching=false;b.textContent='FIND RANKED MATCH';$('cpRankedStatus').textContent='Opponent found. Good luck!';}else{state.searching=true;b.textContent='CANCEL SEARCH';$('cpRankedStatus').textContent='Searching for an opponent…';}}catch(e){toast(e.message);}});
  function renderSkins(){const host=$('cpSkinGrid');host.replaceChildren();if(!skinButtons.length){empty(host,'No skin presets available.');return;}skinButtons.forEach((source,i)=>{const label=(source.textContent||'Skin '+(i+1)).trim();const b=document.createElement('button');b.type='button';b.className='cp-skin-card'+(source.classList.contains('active')?' active':'');b.innerHTML='<strong></strong><small>Board and pieces</small>';b.querySelector('strong').textContent=label;b.addEventListener('click',()=>{source.click();host.querySelectorAll('.cp-skin-card').forEach(x=>x.classList.remove('active'));b.classList.add('active');toast(label+' selected.');});host.appendChild(b);});}
  const nativeFetch=window.fetch.bind(window);window.fetch=function(input,init){return nativeFetch(input,init).then(response=>{const url=typeof input==='string'?input:(input&&input.url)||'';if(url.includes('/api/poll'))response.clone().json().then(data=>{if((data.events||[]).some(e=>e.type==='match_found'&&e.data?.mode==='ranked')){state.searching=false;$('cpRankedStart').textContent='FIND RANKED MATCH';$('cpRankedStatus').textContent='Ranked opponent found. Good luck!';toast('Ranked opponent found!');}}).catch(()=>{});return response;});};
  document.getElementById('cmcAccountButton')?.addEventListener('click',()=>setTimeout(refresh,300));
  setInterval(()=>{if(!document.hidden)refresh();},20000);setTimeout(refresh,1200);
})();
