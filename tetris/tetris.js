// Minimal Tetris with zone bias for Playing Forever approximation
const COLS=10, ROWS=20;
const canvas=document.getElementById('game');
const ctx=canvas.getContext('2d');
const cell=30;
let board=Array.from({length:ROWS},()=>Array(COLS).fill(0));
let lines=0, mode='auto', paused=false;
const pieces={
I:[[1,1,1,1]],
O:[[1,1],[1,1]],
T:[[0,1,0],[1,1,1]],
S:[[0,1,1],[1,1,0]],
Z:[[1,1,0],[0,1,1]],
J:[[1,0,0],[1,1,1]],
L:[[0,0,1],[1,1,1]]
};
const colors={I:'#00f0f0',O:'#f0f000',T:'#a000f0',S:'#00f000',Z:'#f00000',J:'#0000f0',L:'#f0a000'};
let bag=[], current=null, shape=null, x=0,y=0,over=false;
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function refillBag(){bag=shuffle(['I','O','T','S','Z','J','L']);}
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
const pauseBtn=document.getElementById('pause');
function setPaused(p){paused=p;pauseBtn.textContent=over?'New game':p?'Resume':'Pause';dirty=true;}
function spawn(){if(bag.length===0)refillBag();current=bag.pop();shape=pieces[current];x=3;y=0;if(collide()){over=true;setPaused(true);}}
function togglePause(){if(over){board=Array.from({length:ROWS},()=>Array(COLS).fill(0));lines=0;bag=[];over=false;spawn();}setPaused(!paused);}
function collide(px=x,py=y,p=shape){for(let r=0;r<p.length;r++)for(let c=0;c<p[r].length;c++)if(p[r][c]&&(py+r>=ROWS||px+c<0||px+c>=COLS||board[py+r][px+c]))return true;return false;}
function merge(){const p=shape;for(let r=0;r<p.length;r++)for(let c=0;c<p[r].length;c++)if(p[r][c])board[y+r][x+c]=current;}
function clearLines(){let cleared=0;for(let r=ROWS-1;r>=0;r--){if(board[r].every(c=>c)){board.splice(r,1);board.unshift(Array(COLS).fill(0));cleared++;r++;}}lines+=cleared;}
function hardDrop(){while(!collide(x,y+1))y++;merge();clearLines();spawn();}
function zoneBonus(type,col){const left=['S','T','Z'], mid=['I'], right=['L','J','O'];if(left.includes(type)&&col<4)return 50;if(mid.includes(type)&&col>=4&&col<=5)return 50;if(right.includes(type)&&col>5)return 50;return 0;}
const turn=p=>p[0].map((_,c)=>p.map(row=>row[c]).reverse());
// Try every rotation and legal column; score the settled board, zone preference breaks near-ties.
function aiMove(){let best=-Infinity,bx=x,bp=shape,p=shape;for(let r=0;r<4;r++,p=turn(p))for(let cx=0;cx<=COLS-p[0].length;cx++){if(collide(cx,0,p))continue;let cy=0;while(!collide(cx,cy+1,p))cy++;
const settled=board.map(row=>row.slice());p.forEach((row,rr)=>row.forEach((on,c)=>{if(on)settled[cy+rr][cx+c]=current;}));
const kept=settled.filter(row=>!row.every(Boolean));let height=0,holes=0,bump=0,prev=null;
for(let c=0;c<COLS;c++){const top=kept.findIndex(row=>row[c]);const h=top<0?0:kept.length-top;if(top>=0)for(let rr=top;rr<kept.length;rr++)if(!kept[rr][c])holes++;height+=h;if(prev!==null)bump+=Math.abs(h-prev);prev=h;}
const sc=-0.51*height+0.76*(ROWS-kept.length)-0.72*holes-0.18*bump+zoneBonus(current,cx)*0.002;if(sc>best){best=sc;bx=cx;bp=p;}}x=bx;shape=bp;hardDrop();}
function draw(){ctx.fillStyle='#061014';ctx.fillRect(0,0,300,600);for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++)if(board[r][c]){ctx.fillStyle=colors[board[r][c]];ctx.fillRect(c*cell,r*cell,cell-1,cell-1);}if(current){const p=shape;ctx.fillStyle=colors[current];for(let r=0;r<p.length;r++)for(let c=0;c<p[r].length;c++)if(p[r][c])ctx.fillRect((x+c)*cell,(y+r)*cell,cell-1,cell-1);}}
let dirty=true;
function loop(){if(!paused&&mode==='auto'){aiMove();dirty=true;}if(dirty){draw();document.getElementById('lines').textContent=lines;document.getElementById('status').textContent=over?'top out':mode;dirty=false;}requestAnimationFrame(loop);}
spawn();setPaused(reducedMotion);loop();
document.getElementById('mode').onclick=()=>{mode=mode==='auto'?'manual':'auto';dirty=true;};
pauseBtn.onclick=togglePause;
document.addEventListener('keydown',e=>{if(e.key==='p')togglePause();});
document.addEventListener('keydown',e=>{if(e.key==='g'){mode=mode==='auto'?'manual':'auto';dirty=true;}if(mode==='manual'&&!paused&&!(e.key===' '&&e.target.tagName==='BUTTON')){if(e.key===' '||e.key.startsWith('Arrow'))e.preventDefault();if(e.key==='ArrowLeft'&&!collide(x-1,y)){x--;dirty=true;}if(e.key==='ArrowRight'&&!collide(x+1,y)){x++;dirty=true;}if(e.key==='ArrowDown'&&!collide(x,y+1)){y++;dirty=true;}if(e.key===' '){hardDrop();dirty=true;}}});
