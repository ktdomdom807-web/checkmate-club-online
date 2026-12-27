/* V20 original low-volume chiptune and illustrated move guide. */
(() => {
 'use strict';
 document.title='Cute Chess Pixel — V20';
 const versionMeta=document.querySelector('meta[name="checkmate-club-version"]');if(versionMeta)versionMeta.content='V20';
 const $ = (s,root=document) => root.querySelector(s);
 const topActions = $('.top-actions');
 const soundBtn = $('#soundBtn');
 if (!topActions || document.querySelector('.cp-music-toggle')) return;
 const musicBtn = document.createElement('button');
 musicBtn.type='button'; musicBtn.className='cp-music-toggle'; musicBtn.textContent='MUSIC OFF';
 musicBtn.setAttribute('aria-pressed','false');
 if(soundBtn && soundBtn.parentNode===topActions) soundBtn.insertAdjacentElement('afterend',musicBtn); else topActions.append(musicBtn);

 let audio=null, master=null, timer=null, step=0, enabled=false;
 const melody=[659.25,783.99,987.77,783.99,587.33,698.46,880,698.46,523.25,659.25,783.99,659.25,587.33,698.46,880,1046.5];
 const bass=[164.81,196,146.83,174.61];
 function startMusic(){
  const Ctx=window.AudioContext||window.webkitAudioContext;
  if(!Ctx)return;
  if(!audio){audio=new Ctx();master=audio.createGain();master.gain.value=.0001;master.connect(audio.destination);}
  audio.resume();
  master.gain.cancelScheduledValues(audio.currentTime);master.gain.setTargetAtTime(.075,audio.currentTime,.5);
  enabled=true;musicBtn.textContent='MUSIC ON';musicBtn.setAttribute('aria-pressed','true');
  if(timer)return;
  const play=(freq,duration,when,type,volume)=>{
   const osc=audio.createOscillator(),gain=audio.createGain();
   osc.type=type;osc.frequency.setValueAtTime(freq,when);
   gain.gain.setValueAtTime(.0001,when);gain.gain.exponentialRampToValueAtTime(volume,when+.025);gain.gain.exponentialRampToValueAtTime(.0001,when+duration);
   osc.connect(gain);gain.connect(master);osc.start(when);osc.stop(when+duration+.04);
  };
  timer=setInterval(()=>{
   if(!enabled||!audio)return;
   const now=audio.currentTime+.025, i=step++%melody.length;
   play(melody[i],.23,now,'triangle',.12);
   if(i%4===0)play(bass[Math.floor(i/4)%bass.length],.68,now,'sine',.085);
   if(i%8===0)play(melody[(i+4)%melody.length]*2,.12,now+.13,'sine',.035);
  },310);
 }
 function stopMusic(){
  enabled=false;musicBtn.textContent='MUSIC OFF';musicBtn.setAttribute('aria-pressed','false');
  if(master&&audio){master.gain.cancelScheduledValues(audio.currentTime);master.gain.setTargetAtTime(.0001,audio.currentTime,.18);}
 }
 musicBtn.addEventListener('click',()=>enabled?stopMusic():startMusic());
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&enabled)stopMusic();});

 const guide=document.createElement('button');
 guide.type='button';guide.className='cp-music-toggle';guide.textContent='VISUAL GUIDE';guide.setAttribute('aria-label','Open illustrated chess guide');
 musicBtn.insertAdjacentElement('afterend',guide);
 const modal=document.createElement('div');modal.className='cp-visual-modal';modal.setAttribute('aria-hidden','true');
 const pieces=[
  ['PAWN','Moves one square forward; from its starting row it may move two.','M1 2'],
  ['ROOK','Moves any number of clear squares in straight lines.','M2 0'],
  ['BISHOP','Moves any number of clear squares diagonally.','M3 1'],
  ['KNIGHT','Moves in an L shape: two squares, then one sideways.','M4 2'],
  ['QUEEN','Combines rook and bishop movement.','M5 0'],
  ['KING','Moves one square in any direction. Keep it safe.','M6 3']
 ];
 const patterns=[
  [[1,2],[0,2]],[[2,0],[1,0],[3,0],[4,0],[2,1],[2,3],[2,4]],[[1,1],[3,1],[1,3],[3,3],[0,0],[4,4]],[[1,1],[3,1],[0,2],[4,2],[1,3],[3,3],[2,0],[2,4]],[[2,0],[2,1],[2,3],[2,4],[0,2],[1,2],[3,2],[4,2],[1,1],[3,1],[1,3],[3,3]],[[1,1],[2,1],[3,1],[1,2],[3,2],[1,3],[2,3],[3,3]]
 ];
 function boardSvg(index){
  const center=12,cell=30,grid=5;let s='<svg viewBox="0 0 150 150" role="img" aria-label="Illustrated legal moves"><defs><marker id="cpArrow" markerWidth="5" markerHeight="5" refX="3" refY="2.5" orient="auto"><path d="M0 0L5 2.5L0 5z" fill="#ffe2a1"/></marker></defs>';
  for(let r=0;r<grid;r++)for(let c=0;c<grid;c++){const x= center+c*cell,y=center+r*cell;s+='<rect x="'+x+'" y="'+y+'" width="'+cell+'" height="'+cell+'" fill="'+((r+c)%2?'#47775f':'#e7e9d9')+'" stroke="#142536" stroke-width="1"/>';}
  const cx=center+2*cell+15,cy=center+2*cell+15;
  for(const [r,c] of patterns[index]){const x=center+c*cell+15,y=center+r*cell+15;s+='<circle cx="'+x+'" cy="'+y+'" r="5" fill="#f5c66d" stroke="#68431f" stroke-width="1"/><path d="M'+cx+' '+cy+' L'+x+' '+y+'" stroke="#fff0b3" stroke-width="1.4" opacity=".75" marker-end="url(#cpArrow)"/>';}
  s+='<rect x="'+(center+2*cell+4)+'" y="'+(center+2*cell+4)+'" width="22" height="22" fill="#173e2c" stroke="#ffe2a1" stroke-width="2"/><text x="'+cx+'" y="'+(cy+5)+'" text-anchor="middle" font-size="17" fill="#fff4dc" font-family="monospace">'+['P','R','B','N','Q','K'][index]+'</text></svg>';
  return s;
 }
 modal.innerHTML='<div class="cp-visual-card" role="dialog" aria-modal="true" aria-label="Chess moves visual guide"><div class="cp-visual-head"><h2>CHESS MOVES — VISUAL GUIDE</h2><button type="button" data-close> CLOSE </button></div><p class="cp-visual-intro">The highlighted squares show examples of where each piece may move from the center. Every move must still leave your own king safe.</p><div class="cp-visual-grid">'+pieces.map((p,i)=>'<article class="cp-visual-piece"><h3>'+p[0]+'</h3><p>'+p[1]+'</p>'+boardSvg(i)+'<div class="cp-visual-caption">CENTER SQUARE · LEGAL MOVE EXAMPLES</div></article>').join('')+'</div></div>';
  document.body.append(modal);
 function close(){modal.classList.remove('open');modal.setAttribute('aria-hidden','true');}
 guide.addEventListener('click',()=>{modal.classList.add('open');modal.setAttribute('aria-hidden','false');});
 modal.addEventListener('click',e=>{if(e.target===modal||e.target.closest('[data-close]'))close();});
 document.addEventListener('keydown',e=>{if(e.key==='Escape')close();});
 const scene=$('.season-backdrop');
 if(scene&&!scene.querySelector('.cp-float-crystal'))[['9%','40%','12s'],['87%','28%','15s'],['76%','77%','18s'],['18%','84%','14s'],['53%','11%','20s'],['94%','55%','16s']].forEach(([x,y,t])=>{const el=document.createElement('i');el.className='cp-float-crystal';el.style.setProperty('--x',x);el.style.setProperty('--y',y);el.style.setProperty('--t',t);scene.append(el);});
})();
