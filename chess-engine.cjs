const FILES = 'abcdefgh';
const VALUES = {P:100,N:320,B:330,R:500,Q:900,K:20000};
const PIECE_NAMES = {K:'King',Q:'Queen',R:'Rook',B:'Bishop',N:'Knight',P:'Pawn'};
const START_BOARD = [
 'rnbqkbnr'.split(''), 'pppppppp'.split(''), ...Array.from({length:4},()=>Array(8).fill(null)),
 'PPPPPPPP'.split(''), 'RNBQKBNR'.split('')
];
const START = () => ({board:START_BOARD.map(r=>r.slice()),turn:'w',castling:{K:true,Q:true,k:true,q:true},ep:-1,halfmove:0,fullmove:1});
const cloneState = s => ({board:s.board.map(r=>r.slice()),turn:s.turn,castling:{...s.castling},ep:s.ep,halfmove:s.halfmove,fullmove:s.fullmove});
const colorOf = p => !p ? null : (p===p.toUpperCase()?'w':'b');
const typeOf = p => p ? p.toUpperCase() : null;
const coords = sq => ({r:Math.floor(sq/8),c:sq%8});
const squareName = sq => FILES[sq%8] + (8-Math.floor(sq/8));
const opposite = c => c==='w'?'b':'w';
const inBounds = (r,c) => r>=0&&r<8&&c>=0&&c<8;

function isSquareAttacked(board,sq,by){
 const {r,c}=coords(sq);
 const pawnRow = r + (by==='w'?1:-1);
 for(const dc of [-1,1]) if(inBounds(pawnRow,c+dc)){
  const p=board[pawnRow][c+dc]; if(p && colorOf(p)===by && typeOf(p)==='P') return true;
 }
 for(const [dr,dc] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]){
  const rr=r+dr,cc=c+dc;if(inBounds(rr,cc)){const p=board[rr][cc];if(p&&colorOf(p)===by&&typeOf(p)==='N')return true;}
 }
 for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){
  if(!dr&&!dc)continue;const rr=r+dr,cc=c+dc;if(inBounds(rr,cc)){const p=board[rr][cc];if(p&&colorOf(p)===by&&typeOf(p)==='K')return true;}
 }
 const rays=[{dirs:[[1,0],[-1,0],[0,1],[0,-1]],types:['R','Q']},{dirs:[[1,1],[1,-1],[-1,1],[-1,-1]],types:['B','Q']}];
 for(const ray of rays)for(const [dr,dc] of ray.dirs){let rr=r+dr,cc=c+dc;while(inBounds(rr,cc)){const p=board[rr][cc];if(p){if(colorOf(p)===by&&ray.types.includes(typeOf(p)))return true;break;}rr+=dr;cc+=dc;}}
 return false;
}
function findKing(board,color){const target=color==='w'?'K':'k';for(let r=0;r<8;r++)for(let c=0;c<8;c++)if(board[r][c]===target)return r*8+c;return -1;}
function inCheck(board,color){const k=findKing(board,color);return k<0 || isSquareAttacked(board,k,opposite(color));}

function pseudoMoves(state,color=state.turn){
 const board=state.board, out=[];
 const push=(from,to,extra={})=>{const target=board[Math.floor(to/8)][to%8];if(target&&typeOf(target)==='K')return;out.push({from,to,capture:!!target,...extra});};
 for(let r=0;r<8;r++)for(let c=0;c<8;c++){
  const p=board[r][c];if(!p||colorOf(p)!==color)continue;
  const t=typeOf(p),from=r*8+c;
  if(t==='P'){
   const dir=color==='w'?-1:1, start=color==='w'?6:1, last=color==='w'?0:7;
   const nr=r+dir;
   if(inBounds(nr,c)&&!board[nr][c]){
    const to=nr*8+c;
    if(nr===last)for(const promotion of ['Q','R','B','N'])push(from,to,{promotion});else push(from,to);
    const nr2=r+2*dir;if(r===start&&!board[nr2][c])push(from,nr2*8+c,{doublePawn:true});
   }
   for(const dc of [-1,1])if(inBounds(nr,c+dc)){
    const target=board[nr][c+dc],to=nr*8+c+dc;
    if(target&&colorOf(target)!==color){if(nr===last)for(const promotion of ['Q','R','B','N'])push(from,to,{promotion});else push(from,to);}
    else if(!target&&to===state.ep&&board[r][c+dc]===(color==='w'?'p':'P'))push(from,to,{enPassant:true,capture:true});
   }
  }else if(t==='N'){
   for(const [dr,dc] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]){const rr=r+dr,cc=c+dc;if(inBounds(rr,cc)&&(!board[rr][cc]||colorOf(board[rr][cc])!==color))push(from,rr*8+cc);}
  }else if(t==='B'||t==='R'||t==='Q'){
   const dirs=[];if(t!=='B')dirs.push([1,0],[-1,0],[0,1],[0,-1]);if(t!=='R')dirs.push([1,1],[1,-1],[-1,1],[-1,-1]);
   for(const [dr,dc] of dirs){let rr=r+dr,cc=c+dc;while(inBounds(rr,cc)){const target=board[rr][cc];if(!target)push(from,rr*8+cc);else{if(colorOf(target)!==color)push(from,rr*8+cc);break;}rr+=dr;cc+=dc;}}
  }else if(t==='K'){
   for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){if(!dr&&!dc)continue;const rr=r+dr,cc=c+dc;if(inBounds(rr,cc)&&(!board[rr][cc]||colorOf(board[rr][cc])!==color))push(from,rr*8+cc);}
   const enemy=opposite(color), home=color==='w'?7:0;
   if(r===home&&c===4&&!inCheck(board,color)){
    const kingRight=color==='w'?'K':'k',queenRight=color==='w'?'Q':'q';
    if(state.castling[kingRight]&&board[home][7]===(color==='w'?'R':'r')&&!board[home][5]&&!board[home][6]&&!isSquareAttacked(board,home*8+5,enemy)&&!isSquareAttacked(board,home*8+6,enemy))push(from,home*8+6,{castle:kingRight});
    if(state.castling[queenRight]&&board[home][0]===(color==='w'?'R':'r')&&!board[home][1]&&!board[home][2]&&!board[home][3]&&!isSquareAttacked(board,home*8+3,enemy)&&!isSquareAttacked(board,home*8+2,enemy))push(from,home*8+2,{castle:queenRight});
   }
  }
 }
 return out;
}
function applyMove(state,move){
 const next=cloneState(state),board=next.board;
 const piece=board[Math.floor(move.from/8)][move.from%8],color=colorOf(piece),target=board[Math.floor(move.to/8)][move.to%8];
 board[Math.floor(move.from/8)][move.from%8]=null;
 if(move.enPassant){const capRow=Math.floor(move.to/8)+(color==='w'?1:-1);board[capRow][move.to%8]=null;}
 let placed=piece;if(move.promotion)placed=color==='w'?move.promotion.toUpperCase():move.promotion.toLowerCase();
 board[Math.floor(move.to/8)][move.to%8]=placed;
 if(move.castle){const row=color==='w'?7:0;if(move.castle==='K'||move.castle==='k'){board[row][5]=board[row][7];board[row][7]=null;}else{board[row][3]=board[row][0];board[row][0]=null;}}
 if(typeOf(piece)==='K'){if(color==='w'){next.castling.K=false;next.castling.Q=false;}else{next.castling.k=false;next.castling.q=false;}}
 const rookRightAt={63:'K',56:'Q',7:'k',0:'q'};
 if(typeOf(piece)==='R'&&rookRightAt[move.from])next.castling[rookRightAt[move.from]]=false;
 if(typeOf(target)==='R'&&rookRightAt[move.to])next.castling[rookRightAt[move.to]]=false;
 next.ep=typeOf(piece)==='P'&&Math.abs(move.to-move.from)===16?(move.from+move.to)/2:-1;
 next.halfmove=(typeOf(piece)==='P'||target||move.enPassant)?0:next.halfmove+1;
 if(color==='b')next.fullmove++;
 next.turn=opposite(color);
 return next;
}
function legalMoves(state,color=state.turn){
 return pseudoMoves(state,color).filter(m=>{const next=applyMove(state,m);return !inCheck(next.board,color);});
}
function positionKey(state){
 const epLegal=state.ep>=0&&pseudoMoves(state).some(m=>m.enPassant&&!inCheck(applyMove(state,m).board,state.turn));
 const ep=epLegal?state.ep:-1;
 return state.board.flat().map(p=>p||'.').join('')+' '+state.turn+' '+['K','Q','k','q'].map(k=>state.castling[k]?'1':'0').join('')+' '+ep;
}
function insufficientMaterial(board){
 const pieces=[];for(let r=0;r<8;r++)for(let c=0;c<8;c++){const p=board[r][c];if(p&&typeOf(p)!=='K')pieces.push({type:typeOf(p),color:colorOf(p),square:r*8+c});}
 if(!pieces.length)return true;
 if(pieces.some(p=>['P','R','Q'].includes(p.type)))return false;
 if(pieces.length===1)return true;
 if(pieces.every(p=>p.type==='B')){const colors=pieces.map(p=>{const {r,c}=coords(p.square);return (r+c)%2;});return colors.every(x=>x===colors[0]);}
 return false;
}
function claimableDraw(state,reps){
 if(state.halfmove>=100)return 'claim50';
 if((reps[positionKey(state)]||0)>=3)return 'claim3';
 return null;
}
function getGameResult(state,reps){
 const moves=legalMoves(state),checked=inCheck(state.board,state.turn);
 if(!moves.length)return checked?{type:'mate',winner:opposite(state.turn)}:{type:'stalemate',winner:null};
 if(insufficientMaterial(state.board))return {type:'material',winner:null};
 if(state.halfmove>=150)return {type:'seventyFive',winner:null};
 if((reps[positionKey(state)]||0)>=5)return {type:'fivefold',winner:null};
 return null;
}
function moveToSAN(state,move,moves){
 const piece=state.board[Math.floor(move.from/8)][move.from%8],type=typeOf(piece),capture=!!state.board[Math.floor(move.to/8)][move.to%8]||move.enPassant;
 let san='';
 if(move.castle)san=(move.castle==='K'||move.castle==='k')?'O-O':'O-O-O';
 else{
  if(type!=='P'){
   san=type;
   const others=moves.filter(m=>m.from!==move.from&&m.to===move.to&&typeOf(state.board[Math.floor(m.from/8)][m.from%8])===type);
   if(others.length){const sameFile=others.some(m=>m.from%8===move.from%8),sameRank=others.some(m=>Math.floor(m.from/8)===Math.floor(move.from/8));if(!sameFile)san+=FILES[move.from%8];else if(!sameRank)san+=(8-Math.floor(move.from/8));else san+=squareName(move.from);}
  }else if(capture)san+=FILES[move.from%8];
  if(capture)san+='x';san+=squareName(move.to);if(move.promotion)san+='='+move.promotion;
 }
 const next=applyMove(state,move),nextMoves=legalMoves(next);if(!nextMoves.length&&inCheck(next.board,next.turn))san+='#';else if(inCheck(next.board,next.turn))san+='+';
 return san;
}
function evaluate(state){
 let score=0;
 for(let r=0;r<8;r++)for(let c=0;c<8;c++){
  const p=state.board[r][c];if(!p)continue;const color=colorOf(p),type=typeOf(p),sign=color==='w'?1:-1;
  let val=VALUES[type];const center=3.5-(Math.abs(3.5-r)+Math.abs(3.5-c))/2;
  if(type==='P'){const advance=color==='w'?6-r:r-1;val+=advance*7+center*3;}
  else if(type==='N')val+=center*12;
  else if(type==='B')val+=center*7;
  else if(type==='Q')val+=center*3;
  else if(type==='K'){const piecesLeft=state.board.flat().filter(x=>x&&typeOf(x)!=='K').length;if(piecesLeft<8)val+=center*8;else val-=center*5;}
  score+=sign*val;
 }
 return score;
}
function orderedMoves(state,moves){return moves.slice().sort((a,b)=>{
  const value=m=>{const victim=state.board[Math.floor(m.to/8)][m.to%8];return (victim?VALUES[typeOf(victim)]*10:0)+(m.enPassant?1000:0)+(m.promotion?VALUES[m.promotion]:0);};return value(b)-value(a);
 });}
const SEARCH_ABORT=Object.freeze({searchBudgetExceeded:true});
let activeSearchBudget=null;
function search(state,depth,alpha,beta,ply=0){
 if(activeSearchBudget){
  const budget=activeSearchBudget;budget.nodes++;
  if(budget.nodes>budget.maxNodes||((budget.nodes&127)===0&&performance.now()>=budget.deadline))throw SEARCH_ABORT;
 }
 const moves=legalMoves(state);
 if(!moves.length){if(inCheck(state.board,state.turn))return state.turn==='w'?-100000+ply:100000-ply;return 0;}
 if(depth<=0)return evaluate(state);
 const sorted=orderedMoves(state,moves);
 if(state.turn==='w'){
  let best=-Infinity;for(const m of sorted){best=Math.max(best,search(applyMove(state,m),depth-1,alpha,beta,ply+1));alpha=Math.max(alpha,best);if(beta<=alpha)break;}return best;
 }else{
  let best=Infinity;for(const m of sorted){best=Math.min(best,search(applyMove(state,m),depth-1,alpha,beta,ply+1));beta=Math.min(beta,best);if(beta<=alpha)break;}return best;
 }
}
function chooseMove(state,difficulty){
 const rootMoves=orderedMoves(state,legalMoves(state));if(!rootMoves.length)return null;
 const profile={
  easy:{depth:1,noise:.58,choices:.62,maxNodes:7000,ms:55},
  casual:{depth:2,noise:.30,choices:.38,maxNodes:14000,ms:90},
  normal:{depth:2,noise:.16,choices:.20,maxNodes:28000,ms:145},
  hard:{depth:3,noise:.06,choices:.10,maxNodes:52000,ms:220},
  expert:{depth:3,noise:.015,choices:.04,maxNodes:70000,ms:270},
  master:{depth:4,noise:0,choices:0,maxNodes:95000,ms:330},
  nightmare:{depth:5,noise:0,choices:0,maxNodes:125000,ms:390}
 }[difficulty]||{depth:2,noise:.16,choices:.20,maxNodes:28000,ms:145};
 let bestMove=rootMoves[0],lastRanked=null;
 const budget={nodes:0,maxNodes:profile.maxNodes,deadline:performance.now()+profile.ms};
 activeSearchBudget=budget;
 try{
  for(let depth=1;depth<=profile.depth;depth++){
   let alpha=-Infinity,beta=Infinity;const ranked=[];
   for(const m of rootMoves){
    const score=search(applyMove(state,m),depth-1,alpha,beta,1);
    ranked.push({m,score});
    if(state.turn==='w')alpha=Math.max(alpha,score);else beta=Math.min(beta,score);
   }
   ranked.sort((a,b)=>state.turn==='w'?b.score-a.score:a.score-b.score);
   if(ranked.length){bestMove=ranked[0].m;lastRanked=ranked;}
  }
 }catch(error){if(error!==SEARCH_ABORT)throw error;}
 finally{activeSearchBudget=null;}
 if(profile.noise>0&&lastRanked&&lastRanked.length>1&&Math.random()<profile.noise){
  const pool=lastRanked.slice(0,Math.max(2,Math.ceil(lastRanked.length*profile.choices)));
  return pool[Math.floor(Math.random()*pool.length)].m;
 }
 return bestMove;
}

module.exports = { START, cloneState, legalMoves, applyMove, inCheck, positionKey, getGameResult, claimableDraw, moveToSAN, opposite, coords, squareName, colorOf, typeOf, insufficientMaterial };
