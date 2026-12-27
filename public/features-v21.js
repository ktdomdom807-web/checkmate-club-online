/* V21 — board fit, panel drawers, PGN/FEN export and real move review. */
(() => {
 'use strict';
 document.title='Cute Chess Pixel — V21';
 const version=document.querySelector('meta[name="checkmate-club-version"]');if(version)version.content='V21';
 const $=id=>document.getElementById(id);
 const body=document.body,root=document.documentElement;
 const layout=document.querySelector('.layout'),column=document.querySelector('.board-column');
 const topbar=document.querySelector('.topbar'),left=document.querySelector('.left-panel'),right=document.querySelector('.right-panel');
 if(!layout||!column||!left||!right)return;
 // Keep drawers outside .app's stacking context: otherwise the dimmer can cover the drawers themselves.
 const backdrop=document.createElement('div');backdrop.className='cp-drawer-backdrop';backdrop.setAttribute('aria-hidden','true');
 left.classList.add('cp-drawer-panel');right.classList.add('cp-drawer-panel');
 left.setAttribute('role','dialog');left.setAttribute('aria-label','Game menu');left.setAttribute('aria-hidden','true');
 right.setAttribute('role','dialog');right.setAttribute('aria-label','Game tools and game information');right.setAttribute('aria-hidden','true');
 body.append(backdrop,left,right);
 const scene=document.querySelector('.season-backdrop');
 if(scene&&!scene.querySelector('.cp-nebula-field')){
  const field=document.createElement('div');field.className='cp-nebula-field';field.setAttribute('aria-hidden','true');
  for(let i=0;i<5;i++){const orb=document.createElement('i');orb.className='cp-nebula-orb orb-'+(i+1);field.append(orb);}
  scene.prepend(field);
  const motes=document.createElement('div');motes.className='cp-atmosphere-motes';motes.setAttribute('aria-hidden','true');
  for(let i=0;i<28;i++){const mote=document.createElement('i');mote.className='cp-star-mote';mote.style.left=((i*37+13)%97)+'%';mote.style.top=((i*61+9)%91)+'%';mote.style.setProperty('--delay',(-((i*7)%19))+'s');mote.style.setProperty('--duration',(12+(i%9)*2)+'s');mote.style.setProperty('--drift',(((i%7)-3)*12)+'px');mote.style.setProperty('--mote-size',(2+(i%3))+'px');motes.append(mote);}
  for(let i=0;i<3;i++){const meteor=document.createElement('i');meteor.className='cp-shooting-star meteor-'+(i+1);motes.append(meteor);}
  scene.append(motes);
 }
 const heading=document.querySelector('.board-heading'),turn=$('turnChip');
 const actionGroup=document.createElement('div');actionGroup.className='cp-board-actions';
 const menuBtn=document.createElement('button');menuBtn.type='button';menuBtn.textContent='MENU';menuBtn.setAttribute('aria-expanded','false');menuBtn.setAttribute('aria-label','Open game menu');
 const infoBtn=document.createElement('button');infoBtn.type='button';infoBtn.textContent='TOOLS';infoBtn.setAttribute('aria-expanded','false');infoBtn.setAttribute('aria-label','Open game information and tools');
 const focusLabel=document.createElement('span');focusLabel.className='cp-focus-label';focusLabel.textContent='BOARD';
 actionGroup.append(menuBtn,infoBtn,focusLabel);
 if(turn)actionGroup.append(turn);
 if(heading)heading.append(actionGroup);
 function closeDrawers(){
  body.classList.remove('cp-drawer-menu','cp-drawer-info');
  left.classList.remove('mobile-open');document.querySelector('.mobile-menu-backdrop')?.classList.remove('show');
  left.setAttribute('aria-hidden','true');right.setAttribute('aria-hidden','true');backdrop.setAttribute('aria-hidden','true');
  menuBtn.setAttribute('aria-expanded','false');infoBtn.setAttribute('aria-expanded','false');
 }
 function openDrawer(which){
  const menu=which==='menu',wasOpen=body.classList.contains(menu?'cp-drawer-menu':'cp-drawer-info');
  closeDrawers();
  if(!wasOpen){
   body.classList.add(menu?'cp-drawer-menu':'cp-drawer-info');
   (menu?left:right).setAttribute('aria-hidden','false');
   backdrop.setAttribute('aria-hidden','false');
   (menu?menuBtn:infoBtn).setAttribute('aria-expanded','true');
   requestAnimationFrame(()=>{(menu?left:right).querySelector('button:not(:disabled),input:not(:disabled),select:not(:disabled)')?.focus({preventScroll:true});});
  }else (menu?menuBtn:infoBtn).focus({preventScroll:true});
 }
 menuBtn.addEventListener('click',()=>openDrawer('menu'));
 infoBtn.addEventListener('click',()=>openDrawer('info'));
 backdrop.addEventListener('click',closeDrawers);
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){closeDrawers();closeReview();}
  if(reviewOverlay.classList.contains('open')&&(e.key==='ArrowLeft'||e.key==='ArrowRight')){
   if(e.target instanceof HTMLInputElement||e.target instanceof HTMLTextAreaElement)return;
   e.preventDefault();setReviewIndex(reviewIndex+(e.key==='ArrowRight'?1:-1));
  }
 });
 // The original page has a legacy click handler on this mobile button. Capture and stop it
 // so one tap opens exactly one drawer instead of toggling two competing menu systems.
 const mobileMenuButton=$('mobileMenuBtn');
 if(mobileMenuButton)mobileMenuButton.addEventListener('click',e=>{e.preventDefault();e.stopImmediatePropagation();openDrawer('menu');},true);

 function fitBoard(){
  const frame=document.querySelector('.board-frame');
  if(!frame)return;
  const children=Array.from(column.children).filter(el=>{
   if(el===frame||el.hidden)return false;
   const style=getComputedStyle(el);
   return style.display!=='none'&&style.visibility!=='hidden';
  });
  const gap=parseFloat(getComputedStyle(column).rowGap)||0;
  const fixedHeight=children.reduce((sum,el)=>sum+el.getBoundingClientRect().height,0);
  const availableHeight=Math.max(0,column.clientHeight-fixedHeight-gap*6);
  const availableWidth=Math.max(0,column.clientWidth-4);
  const edge=Math.max(120,Math.floor(Math.min(availableHeight,availableWidth)));
  root.style.setProperty('--board-edge',edge+'px');
  const top=topbar?Math.ceil(topbar.getBoundingClientRect().bottom+8):72;
  root.style.setProperty('--cp-drawer-top',top+'px');
 }
 let fitRaf=0;
 function scheduleFit(){if(fitRaf)return;fitRaf=requestAnimationFrame(()=>{fitRaf=0;fitBoard();});}
 const resizeObserver=typeof ResizeObserver==='function'?new ResizeObserver(scheduleFit):null;
 [column,topbar,document.querySelector('.cp-match-profiles'),document.querySelector('.board-heading')].filter(Boolean).forEach(el=>resizeObserver?.observe(el));
 window.addEventListener('resize',scheduleFit,{passive:true});
 window.addEventListener('orientationchange',()=>setTimeout(scheduleFit,80),{passive:true});
 window.visualViewport?.addEventListener('resize',scheduleFit,{passive:true});
 scheduleFit();

 // Move the dense status panels into drawers. Keep game actions available from MENU and live data in TOOLS.
 const tools=document.createElement('section');tools.className='cp-game-tools';
 tools.innerHTML='<h3>GAME TOOLS</h3><button type="button" data-cp-review>REVIEW MOVES</button><button type="button" data-cp-pgn>DOWNLOAD PGN</button><button type="button" data-cp-fen>COPY FEN</button><button type="button" data-cp-focus>BOARD FOCUS</button>';
 right.insertBefore(tools,right.firstChild);
 tools.querySelector('[data-cp-focus]').addEventListener('click',closeDrawers);

 function currentFen(state){
  const rows=state.board.map(row=>{
   let empty=0,out='';
   for(const piece of row){if(!piece){empty++;continue;}if(empty){out+=empty;empty=0;}out+=piece;}
   if(empty)out+=empty;return out;
  }).join('/');
  const rights=['K','Q','k','q'].filter(k=>state.castling[k]).join('')||'-';
  const ep=state.ep>=0?squareName(state.ep):'-';
  return rows+' '+state.turn+' '+rights+' '+ep+' '+state.halfmove+' '+state.fullmove;
 }
 function resultCode(){
  if(typeof resultNow==='undefined'||!resultNow)return '*';
  if(resultNow.winner==='w')return '1-0';
  if(resultNow.winner==='b')return '0-1';
  return '1/2-1/2';
 }
 function pgnText(){
  const clean=value=>String(value||'').replace(/\\/g,'\\\\').replace(/"/g,'\\"').replace(/[\r\n]/g,' ');
  const now=new Date(),date=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('.');
  let white='White',black='Black';
  if(typeof gameMode!=='undefined'&&gameMode==='cpu'){white=playerSide==='w'?'You':'Computer';black=playerSide==='b'?'You':'Computer';}
  else if(typeof gameMode!=='undefined'&&gameMode==='local'){white='Player 1';black='Player 2';}
  else if(typeof online!=='undefined'&&online.players){white=online.players.w||'White';black=online.players.b||'Black';}
  const code=resultCode();
  const tags=[['Event','Cute Chess Pixel game'],['Site','checkmate-club-online.onrender.com'],['Date',date],['White',white],['Black',black],['Result',code]];
  const header=tags.map(([k,v])=>'['+k+' "'+clean(v)+'"]').join('\n');
  const notation=[];
  if(typeof moveLog!=='undefined')for(let i=0;i<moveLog.length;i+=2){
   const whiteMove=moveLog[i]?.san||'';
   const blackMove=moveLog[i+1]?.san||'';
   notation.push((Math.floor(i/2)+1)+'. '+whiteMove+(blackMove?' '+blackMove:''));
  }
  const chunks=[];for(let i=0;i<notation.length;i+=8)chunks.push(notation.slice(i,i+8).join(' '));
  return header+'\n\n'+chunks.join('\n')+(chunks.length?' ':'')+code+'\n';
 }
 function downloadPGN(){
  if(typeof moveLog==='undefined'||!moveLog.length){showToast('No moves to export yet.');return;}
  const blob=new Blob([pgnText()],{type:'application/x-chess-pgn;charset=utf-8'});
  const url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download='cute-chess-'+new Date().toISOString().slice(0,10)+'.pgn';
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1200);
  showToast('PGN downloaded. You can import it into a chess analysis tool.');
 }
 async function copyText(value,message){
  try{
   if(navigator.clipboard&&window.isSecureContext)await navigator.clipboard.writeText(value);
   else{
    const box=document.createElement('textarea');box.value=value;box.style.position='fixed';box.style.opacity='0';document.body.append(box);box.select();
    const ok=document.execCommand('copy');box.remove();if(!ok)throw new Error('Clipboard unavailable');
   }
   showToast(message);
  }catch(_){showToast('Could not copy automatically. Use the PGN download instead.');}
 }
 tools.querySelector('[data-cp-pgn]').addEventListener('click',downloadPGN);
 tools.querySelector('[data-cp-fen]').addEventListener('click',()=>copyText(currentFen(position),'Current FEN copied.'));
 const moveCount=()=>typeof moveLog==='undefined'?0:moveLog.length;
 const reviewOverlay=document.createElement('div');reviewOverlay.className='cp-review-overlay';reviewOverlay.setAttribute('aria-hidden','true');
 reviewOverlay.innerHTML='<section class="cp-review-card" role="dialog" aria-modal="true" aria-label="Game review"><header class="cp-review-head"><h2>GAME REVIEW</h2><button type="button" class="cp-review-close" data-review-close>CLOSE</button></header><div class="cp-review-stage"><div class="cp-review-board" data-review-board></div><div class="cp-review-meta" data-review-meta>Starting position</div><nav class="cp-review-nav"><button data-review-start>START</button><button data-review-prev>PREVIOUS</button><button data-review-next>NEXT</button><button data-review-end>END</button></nav></div><aside class="cp-review-list"><h3>MOVE NOTATION</h3><div data-review-moves></div></aside><footer class="cp-review-foot"><span data-review-count>POSITION 0 / 0</span><span>ARROW KEYS TO NAVIGATE</span></footer></section>';
 body.append(reviewOverlay);
 const reviewBoard=reviewOverlay.querySelector('[data-review-board]'),reviewMeta=reviewOverlay.querySelector('[data-review-meta]');
 const reviewMoves=reviewOverlay.querySelector('[data-review-moves]'),reviewCount=reviewOverlay.querySelector('[data-review-count]');
 let reviewStates=[],reviewIndex=0;
 function showToast(message){const toast=$('toast');if(toast){toast.textContent=message;toast.classList.add('show');clearTimeout(showToast.timer);showToast.timer=setTimeout(()=>toast.classList.remove('show'),2400);}else console.info(message);}
 function setReviewIndex(next){
  reviewIndex=Math.max(0,Math.min(reviewStates.length-1,next));
  const state=reviewStates[reviewIndex],last=typeof moveLog!=='undefined'?moveLog[reviewIndex-1]:null;
  reviewBoard.replaceChildren();
  for(let visual=0;visual<64;visual++){
   const sq=typeof boardFlipped!=='undefined'&&boardFlipped?63-visual:visual;
   const r=Math.floor(sq/8),c=sq%8,piece=state.board[r][c];
   const cell=document.createElement('div');cell.className='cp-review-cell '+((r+c)%2===0?'light':'dark');
   if(last&&last.from===sq)cell.classList.add('last-from');if(last&&last.to===sq)cell.classList.add('last-to');
   if(piece){
    const img=document.createElement('img');const color=piece===piece.toUpperCase()?'w':'b',type=piece.toUpperCase();
    img.src=SPRITES[theme][color][type];img.alt=(color==='w'?'White ':'Black ')+PIECE_NAMES[type];cell.append(img);
   }
   reviewBoard.append(cell);
  }
  if(reviewIndex===0)reviewMeta.textContent='START POSITION';
  else if(last)reviewMeta.textContent=(last.color==='w'?'WHITE':'BLACK')+' · '+Math.ceil(reviewIndex/2)+'. '+last.san;
  reviewCount.textContent='POSITION '+reviewIndex+' / '+(reviewStates.length-1);
  reviewOverlay.querySelector('[data-review-prev]').disabled=reviewIndex===0;
  reviewOverlay.querySelector('[data-review-start]').disabled=reviewIndex===0;
  reviewOverlay.querySelector('[data-review-next]').disabled=reviewIndex===reviewStates.length-1;
  reviewOverlay.querySelector('[data-review-end]').disabled=reviewIndex===reviewStates.length-1;
  reviewMoves.querySelectorAll('[data-review-ply]').forEach(btn=>btn.classList.toggle('active',Number(btn.dataset.reviewPly)===reviewIndex));
  const active=reviewMoves.querySelector('[data-review-ply="'+reviewIndex+'"]');active?.scrollIntoView({block:'nearest'});
 }
 function openReview(){
  if(typeof undoStack==='undefined'||moveCount()===0){showToast('Play a few moves before opening game review.');return;}
  if(undoStack.length!==moveCount()){showToast('Move review is available for games played on this device.');return;}
  reviewStates=undoStack.map(item=>item.position).concat([position]);
  reviewIndex=reviewStates.length-1;
  reviewMoves.replaceChildren();
  const startButton=document.createElement('button');startButton.type='button';startButton.textContent='START POSITION';startButton.dataset.reviewPly='0';startButton.addEventListener('click',()=>setReviewIndex(0));reviewMoves.append(startButton);
  for(let i=0;i<moveLog.length;i++){
   if(i%2===0){const row=document.createElement('div');row.className='cp-review-row';const number=document.createElement('span');number.textContent=(Math.floor(i/2)+1)+'.';row.append(number);const white=document.createElement('button');white.type='button';white.textContent=moveLog[i].san;white.dataset.reviewPly=String(i+1);white.addEventListener('click',()=>setReviewIndex(i+1));row.append(white);const black=document.createElement('button');black.type='button';black.textContent=moveLog[i+1]?.san||'…';black.dataset.reviewPly=String(i+2);black.disabled=!moveLog[i+1];if(moveLog[i+1])black.addEventListener('click',()=>setReviewIndex(i+2));row.append(black);reviewMoves.append(row);}
  }
  reviewOverlay.classList.add('open');reviewOverlay.setAttribute('aria-hidden','false');closeDrawers();setReviewIndex(reviewIndex);scheduleFit();
 }
 function closeReview(){if(!reviewOverlay)return;reviewOverlay.classList.remove('open');reviewOverlay.setAttribute('aria-hidden','true');}
 tools.querySelector('[data-cp-review]').addEventListener('click',openReview);
 reviewOverlay.addEventListener('click',e=>{if(e.target===reviewOverlay||e.target.closest('[data-review-close]'))closeReview();});
 reviewOverlay.querySelector('[data-review-start]').addEventListener('click',()=>setReviewIndex(0));
 reviewOverlay.querySelector('[data-review-prev]').addEventListener('click',()=>setReviewIndex(reviewIndex-1));
 reviewOverlay.querySelector('[data-review-next]').addEventListener('click',()=>setReviewIndex(reviewIndex+1));
 reviewOverlay.querySelector('[data-review-end]').addEventListener('click',()=>setReviewIndex(reviewStates.length-1));
 const reviewButton=$('reviewBtn');if(reviewButton)reviewButton.addEventListener('click',()=>setTimeout(openReview,0));
 window.addEventListener('cutechess:open-review',openReview);
 // Correct height again once fonts, profiles and online status have settled.
 document.fonts?.ready?.then(scheduleFit).catch(()=>{});
 setTimeout(scheduleFit,150);
})();
