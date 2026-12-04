// run_art.js v2 — 비트 모드 「달리기」 도트 (도트 아티스트 · 12-03 · RUN_SCROLL_SPEC_v1 §3·§4·§5·§6·§12-2 에 맞춤)
// 계약: window.RUN. 무대 논리 256×144. 그리는 쪽은 정수배(또는 명세 §11 의 2배 캔버스) 확대 + imageSmoothingEnabled=false.
// 그리는 순서: drawBg(L0 하늘 · L1 먼 산 · L2 중간 · L3 길) → post(말뚝) → cart → log·barrel → runner → dust·dashLines → drawFore(L4 앞 풀)
// 위치·시계(땅 거리 G · 통 x · 발 위상 · 점프 높이)는 엔진이 계산해 넘긴다. 여기 함수는 넘겨받은 값의 순수 함수(무작위 없음).
(function(){
'use strict';
const K='#2b1d2e',W=256,H=144;
const GROUND=131;           // 발바닥(신발 외곽선) 줄 = 명세 바닥 y 131
const HORIZON=104;          // 길(L3)이 시작하는 줄
const BODY_X=71,FRONT=94,BACK=52,XDROP=221.5;   // 명세 §9 고정 기하(참고용 · 엔진 값이 정본)
const SPEED={sky:0,far:.1,mid:.35,near:1,fore:1.6};
const BAND={far:[50,54],mid:[62,42],near:[104,40],fore:[137,7]};   // [y, 높이]
const TILE={far:128,mid:96,near:85,fore:170};   // near = 1박 = v(엔진이 v 를 바꾸면 opt.v 로 넘김)
const BCOL=['#f29a4a','#5ac8c8','#b98ae0','#7cd67c'];   // 덩어리 색(game.html BCOL 과 같은 순서)
const BARREL=14;
const R=Math.round,frac=v=>v-Math.floor(v),mod=(a,n)=>((a%n)+n)%n;
function P(g,c,x,y,w=1,h=1){g.fillStyle=c;g.fillRect(R(x),R(y),w,h)}
function disc(g,cx,cy,r,c){cx=R(cx);cy=R(cy);for(let y=-Math.floor(r);y<=Math.floor(r);y++){const w=Math.floor(Math.sqrt(r*r-y*y));P(g,c,cx-w,cy+y,2*w+1,1)}}
function rgb(h){h=h.replace('#','');return [0,2,4].map(i=>parseInt(h.slice(i,i+2),16))}
function mix(a,b,k){const A=rgb(a),B=rgb(b);return '#'+A.map((v,i)=>Math.round(v+(B[i]-v)*k).toString(16).padStart(2,'0')).join('')}
function hash(i){const x=Math.sin(i*127.1+311.7)*43758.5453;return x-Math.floor(x)}
function cv(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');x.imageSmoothingEnabled=false;return [c,x]}
// 타일 폭 TW 안의 소품은 x−TW · x · x+TW 세 번 그려 가장자리를 잇는다 · 능선은 주기 TW 의 정수 배 사인만
function wrap(TW,fn){for(const o of [-TW,0,TW])fn(o)}
function ridge(TW,x,base,parts){let y=base;for(const [n,a,ph] of parts)y-=a*Math.sin(2*Math.PI*n*x/TW+ph);return R(y)}

// ───────── 소품 ─────────
function tree(g,x,y,s,cs,trunk){P(g,K,x-3,y,7,R(s*1.6)+1);P(g,trunk,x-2,y,5,R(s*1.6));
  disc(g,x,y-s*.2,s+1,K);disc(g,x-s*.7,y+s*.2,s*.7+1,K);disc(g,x+s*.7,y+s*.1,s*.75+1,K);
  disc(g,x,y-s*.2,s,cs[0]);disc(g,x-s*.7,y+s*.2,s*.7,cs[0]);disc(g,x+s*.7,y+s*.1,s*.75,cs[0]);
  disc(g,x-s*.2,y-s*.45,s*.65,cs[1]);disc(g,x+s*.45,y-s*.1,s*.45,cs[1]);disc(g,x-s*.35,y-s*.7,s*.3,cs[2])}
function torii(g,x,y,Rr,bot){   // 폭 40 · 기둥 아래 = bot
  P(g,K,x-20,y,41,4);P(g,Rr,x-19,y+1,39,2);P(g,K,x-16,y+7,33,3);P(g,Rr,x-15,y+8,31,1);
  for(const px of [x-13,x+8]){P(g,K,px,y+4,6,bot-y-4);P(g,Rr,px+1,y+4,4,bot-y-4)}P(g,K,x-2,y+4,5,4);P(g,'#ffd27a',x-1,y+5,3,2)}
function lantern(g,x,y){const S='#8a8a92';   // 석등 · 회색 1톤 + 불빛(신사 중간 층 8색 맞춤 12-03)
  P(g,K,x-6,y,13,3);P(g,S,x-5,y+1,11,1);P(g,K,x-4,y+3,9,7);P(g,S,x-3,y+3,7,6);P(g,'#ffd27a',x-2,y+4,5,3);
  P(g,K,x-3,y+10,7,8);P(g,S,x-2,y+10,5,8);P(g,K,x-6,y+17,13,4);P(g,S,x-5,y+18,11,2)}
function stallSil(g,x,y,c,bot){P(g,c,x-20,y,40,bot-y);for(let i=0;i<38;i+=8)P(g,c,x-19+i,y-2,4,2);P(g,'#ffcf6a',x-15,y+6,30,5);P(g,'#ffe9a8',x-15,y+6,30,1)}

// ───────── 테마 ─────────
// 숲 = 이번 판 정본. 신사·밤 = 같은 기하로 옮긴 초안(리드 결정: 숲 먼저)
const TH={
 forest:{
   sky(g){const S=['#7fc8f8','#9fd8fb','#bfe6fd','#dff3ff'];bandsY(g,S,0,104);disc(g,206,30,12,'#f5c46a');disc(g,206,30,10,'#ffe9a8');
     for(const [x,y,s] of [[22,16,6],[112,10,5],[160,28,4]]){disc(g,x,y,s,'#e3eef7');disc(g,x+s*1.1,y-2,s*1.1,'#e3eef7');disc(g,x+s*2.2,y,s*.9,'#e3eef7');disc(g,x,y-1,s-1,'#fff');disc(g,x+s*1.1,y-3,s*1.1-1,'#fff');disc(g,x+s*2.2,y-1,s*.9-1,'#fff')}},
   far(g,TW){for(let x=0;x<TW;x++){const y1=ridge(TW,x,64,[[1,8,.3],[3,4,1.3]]),y2=ridge(TW,x,80,[[2,5,.7],[5,2,2]]);   // 2톤
       P(g,'#a9d4c0',x,y1-50,1,104-y1);P(g,'#8cc4a3',x,y2-50,1,104-y2)}},
   mid(g,TW){const T=['#4a8f3f','#6db152','#9ad673'];   // 나무 3그루/타일 · 줄기 아래 = 104
     wrap(TW,o=>{tree(g,14+o,82-62,13,T,'#6b4a32');tree(g,50+o,88-62,9,T,'#6b4a32');tree(g,78+o,84-62,11,T,'#6b4a32')});
     for(let x=0;x<TW+8;x+=8)disc(g,x,101-62,4,x%16?'#4f9a44':'#5aa84c')},
   near(g,w){P(g,'#7cc35b',0,0,w,5);P(g,'#5a9a47',0,5,w,1);P(g,'#b8915f',0,6,w,1);P(g,'#d9b58a',0,7,w,33);P(g,'#c9a274',0,37,w,3);   // 풀 띠 → 흙길
     wrap(w,o=>{P(g,'#6db152',R(w*.12)+o,2,3,1);P(g,'#6db152',R(w*.62)+o,3,2,1);                                                    // 풀
       P(g,'#c9a274',R(w*.2)+o,14,10,1);P(g,'#c9a274',R(w*.66)+o,24,7,1);P(g,'#c9a274',R(w*.4)+o,32,5,1);                             // 바퀴 자국(조각)
       P(g,'#e8cfa6',R(w*.85)+o,18,2,1);P(g,'#b8915f',R(w*.05)+o,28,3,2);P(g,'#e8cfa6',R(w*.05)+o,28,2,1)})},                         // 자갈
   fore(g,TW){wrap(TW,o=>{for(const [x,s] of [[26,7],[96,5],[140,6]]){const X=x+o;disc(g,X,7,s+1,K);disc(g,X,7,s,'#3f7a34');disc(g,X-1,6,s-2,'#5a9a47');P(g,'#7cc35b',X-2,7-s+1,2,1)}})},
   post:'#6b4a32',dust:'#efe2c4',lines:'#ffffff',hoop:'#4a3a4a',rim:false},
 shrine:{
   sky(g){bandsY(g,['#f07a6a','#ff9e7a','#ffbd8a','#ffdca8'],0,104);disc(g,60,58,16,'#ffe0a0');disc(g,60,58,14,'#fff2cc')},
   far(g,TW){for(let x=0;x<TW;x++){const y1=ridge(TW,x,64,[[1,8,.4],[2,4,2.1]]),y2=ridge(TW,x,82,[[2,5,1],[4,2,0]]);P(g,'#d88a8a',x,y1-50,1,104-y1);P(g,'#bf7484',x,y2-50,1,104-y2)}
     wrap(TW,o=>{const x=96+o,c='#bf7484';for(let k=0;k<4;k++){P(g,c,x-9+k*2,62-50+k*5,19-k*4,2);P(g,c,x-6+k*2,64-50+k*5,13-k*4,3)}P(g,c,x,6,1,6)})},
   mid(g,TW){const M=['#b5452c','#e2683c','#ffd27a'];/* 8색: K·주홍·회색·불빛·단풍 2·줄기·울타리 */wrap(TW,o=>{torii(g,30+o,64-62,'#d9473b',42);lantern(g,64+o,83-62);tree(g,84+o,88-62,8,M,'#5a3a2a')});
     for(let x=0;x<TW+8;x+=8)disc(g,x,102-62,3,'#a8813a')},
   near(g,w){P(g,'#d9b58a',0,0,w,40);P(g,'#b8915f',0,0,w,2);const n=Math.max(1,R(w/17)),st=w/n;
     for(let r=0;r<4;r++){const y=4+r*9,sh=r%2?st/2:0;for(let i=-1;i<=n;i++){const x=R(i*st+sh);P(g,'#c9a274',x,y,R(st)-2,7);P(g,'#e3c49a',x,y,R(st)-2,1)}}P(g,'#b8915f',0,37,w,3)},
   fore(g,TW){wrap(TW,o=>{for(const [x,c] of [[30,'#e2683c'],[100,'#f6a55a'],[150,'#b5452c']]){const X=x+o;P(g,K,X-3,4,7,3);P(g,c,X-2,5,5,1);P(g,K,X,3,1,1)}})},
   post:'#5a3a2a',dust:'#f4dcb0',lines:'#fff2cc',hoop:'#5a3a2a',rim:false},
 night:{
   sky(g){bandsY(g,['#141838','#1b1f4b','#252a63','#2f3577'],0,104);for(let i=0;i<40;i++){const x=(i*53)%W,y=(i*29)%48;P(g,i%5?'#cfd6ff':'#fff',x,y)}disc(g,40,24,9,'#fff4c8');disc(g,44,21,8,'#252a63')},
   far(g,TW){for(let x=0;x<TW;x++){const y1=ridge(TW,x,76,[[2,6,.3],[5,2,1]]);P(g,'#1e2350',x,y1-50,1,104-y1)}for(let i=0;i<8;i++)P(g,i%3?'#ffcf6a':'#ff9e5a',R(hash(i+3)*TW),36+R(hash(i+11)*14))},
   mid(g,TW){const S='#171a3c';wrap(TW,o=>{stallSil(g,28+o,80-62,S,42);stallSil(g,76+o,84-62,S,42)});   // 실루엣 1톤 + 불빛
     for(let x=0;x<TW;x+=16){const y=ridge(TW,x,66,[[1,3,0]])-62;wrap(TW,o=>{P(g,K,x+o,y-3,1,3);disc(g,x+o,y+2,3,'#ff6a3a');P(g,'#ffd27a',x+o-1,y+1,2,2)})}
     for(let x=0;x<TW;x++)P(g,K,x,ridge(TW,x,66,[[1,3,0]])-62-3)},
   near(g,w){P(g,'#3a3354',0,0,w,40);P(g,'#4d4470',0,0,w,2);wrap(w,o=>{P(g,'#453d63',R(w*.15)+o,6,5,2);P(g,'#453d63',R(w*.6)+o,20,6,2);P(g,'#57507a',R(w*.35)+o,28,3,1)});P(g,'#2b2440',0,37,w,3)},
   fore(g,TW){wrap(TW,o=>{for(const [x,s] of [[40,6],[120,5]]){const X=x+o;disc(g,X,7,s+1,'#0e1028');disc(g,X,7,s,'#1e2350')}})},
   post:'#4a3a5a',dust:'#8a80b0',lines:'#9be7ff',hoop:'#2b1d2e',rim:true},
};
function bandsY(g,cols,y0,y1){const h=(y1-y0)/cols.length;cols.forEach((c,i)=>{P(g,c,0,y0+i*h,W,Math.ceil(h)+1);if(i)for(let x=i%2;x<W;x+=2)P(g,cols[i-1],x,R(y0+i*h))})}

// ───────── 층 캐시: 타일을 「화면 폭 + 타일 폭」 이상 길이의 띠로 미리 이어 붙여 둔다 → 층마다 drawImage 1회 ─────────
const strips=new Map();
function tileCv(theme,layer,TW){const [c,g]=cv(TW,BAND[layer][1]);TH[theme][layer](g,TW);return c}
function strip(theme,layer,TW){const ck=theme+layer+TW;let s=strips.get(ck);if(s)return s;const t=tileCv(theme,layer,TW),n=Math.ceil((W+TW)/TW)+1;
  const [c,g]=cv(TW*n,BAND[layer][1]);for(let i=0;i<n;i++)g.drawImage(t,i*TW,0);s={c,TW};strips.set(ck,s);return s}
const skies=new Map();
function sky(theme){let c=skies.get(theme);if(c)return c;const [cc,g]=cv(W,104);TH[theme].sky(g);skies.set(theme,cc);return cc}
// 층 하나: off = 그 층이 움직인 거리(도트 · 0.5 단위로 내림 = 2배 캔버스에서 0.76px 계단)
function drawLayer(g,layer,off,theme,opt){opt=opt||{};const th=TH[theme]?theme:'forest',TW=layer==='near'?(opt.v||TILE.near):TILE[layer],s=strip(th,layer,TW),[y,h]=BAND[layer];
  const o=Math.floor(mod(off,TW)*2)/2;g.drawImage(s.c,o,0,W,h,0,y,W,h)}
// drawBg(g, dist, theme, opt) · dist = 땅 거리(도트 · 엔진 G×v) · opt: {v(길 타일 폭 = 1박) · surge(PERFECT 앞당김 도트 · 산 ×0.3 · 나무 ×1) · reduce(움직임 줄이기: 산·나무 정지)}
// drawImage 4회(하늘 1 + 산 1 + 나무 1 + 길 1). 앞 풀은 drawFore 로 따로(캐릭터 앞)
function drawBg(g,dist,theme,opt){opt=opt||{};const th=TH[theme]?theme:'forest',d=dist||0,sg=opt.surge||0;g.save();g.imageSmoothingEnabled=false;
  g.drawImage(sky(th),0,0);
  drawLayer(g,'far',opt.reduce?0:d*SPEED.far+sg*.3,th);drawLayer(g,'mid',opt.reduce?0:d*SPEED.mid+sg,th);drawLayer(g,'near',d,th,opt);g.restore()}
function drawFore(g,dist,theme,opt){opt=opt||{};if(opt.reduce)return;const th=TH[theme]?theme:'forest';g.save();g.imageSmoothingEnabled=false;drawLayer(g,'fore',(dist||0)*SPEED.fore,th);g.restore()}
// 말뚝 3×7(박 표시) · x = 가운데 · 위 끝 y 100(길 경계에 꽂힘)
function post(g,x,theme){const th=TH[theme]||TH.forest;x=Math.floor(x*2)/2;P(g,K,x-1,100,3,7);g.fillStyle=th.post;g.fillRect(x,101,1,6);P(g,mix(th.post,'#ffffff',.3),x-1+1,101,1,1)}

// ───────── 통 14×14 · 덩어리 색 4종 · 띠 2줄이 땅 4도트마다 1도트 내려감(주기 7 → 7장) ─────────
const PROF=[4,2,1,1,0,0,0,0,0,0,1,1,2,4];   // 줄마다 좌우 들여쓰기(불룩한 통)
const bcache=new Map();
function barrelCv(color,hoop,f){const ck=color+hoop+f;let c=bcache.get(ck);if(c)return c;const [cc,g]=cv(BARREL,BARREL);
  const dark=mix(color,K,.3),lite=mix(color,'#ffffff',.4),seam=mix(color,K,.15);
  for(let y=0;y<BARREL;y++){const i=PROF[y],x0=i,x1=BARREL-1-i;P(g,K,x0,y,x1-x0+1,1);if(y===0||y===BARREL-1)continue;
    P(g,dark,x0+1,y,x1-x0-1,1);P(g,color,x0+3,y,Math.max(0,x1-x0-4),1);P(g,lite,x0+3,y,1,1);
    for(const sx of [6,9])if(sx>x0+3&&sx<x1-1)P(g,seam,sx,y,1,1)}
  for(let k=0;k<2;k++){const y=1+mod(f+k*7,12);if(y<1||y>12)continue;const i=PROF[y];P(g,hoop,i+1,y,BARREL-2-2*i,1);P(g,mix(hoop,'#ffffff',.35),i+4,y,2,1)}
  bcache.set(ck,cc);return cc}
// barrel(g, x, y, roll, opt) · x = 왼쪽 끝(명세: 발끝 FRONT 94 에 닿는 쪽) · y = 바닥 줄 · roll = 굴러온 땅 거리(도트)
// opt: {ci: 덩어리 번호(0~3) 또는 color · theme · reduce(띠 멈춤)}
function barrel(g,x,y,roll,opt){opt=opt||{};const th=TH[opt.theme]||TH.forest,col=opt.color||BCOL[mod(opt.ci||0,4)],f=opt.reduce?0:mod(Math.floor((roll||0)/4),7);
  const c=barrelCv(col,th.hoop,f);g.save();g.imageSmoothingEnabled=false;x=Math.floor(x*2)/2;
  if(th.rim){g.fillStyle='#8a7fc4';g.fillRect(x-1,y-BARREL+2,1,BARREL-4);g.fillRect(x+BARREL,y-BARREL+2,1,BARREL-4);g.fillRect(x+3,y-BARREL,BARREL-6,1)}
  g.drawImage(c,x,y-BARREL+1);g.restore();return {frame:f}}
// 통나무(홀드) · 몸통 8×8 반복 + 끝 마개 4×8 ×2 · x = 왼쪽 끝 · y = 바닥 줄 · len = 전체 길이(도트)
let logBody=null,logCap=null;
function logParts(){if(logBody)return;let g;[logBody,g]=cv(8,8);P(g,K,0,0,8,8);P(g,'#8a5a3a',0,1,8,6);P(g,'#a8723f',0,1,8,2);P(g,'#c48a4a',0,1,8,1);
  P(g,'#6b4a32',2,4,3,1);P(g,'#6b4a32',6,5,2,1);P(g,'#6b4a32',0,6,1,1);
  [logCap,g]=cv(4,8);P(g,K,0,0,4,8);P(g,'#d9a86a',0,1,3,6);P(g,'#b8854a',1,2,1,4);P(g,'#f0c98a',0,1,3,1)}
function log(g,x,y,len,opt){logParts();g.save();g.imageSmoothingEnabled=false;x=Math.floor(x*2)/2;const L=Math.max(8,R(len));
  for(let i=4;i<L-4;i+=8)g.drawImage(logBody,0,0,Math.min(8,L-4-i),8,x+i,y-7,Math.min(8,L-4-i),8);
  g.save();g.translate(x+4,y-7);g.scale(-1,1);g.drawImage(logCap,0,0);g.restore();g.drawImage(logCap,x+L-4,y-7);g.restore()}

// ───────── 캐릭터(game.html 의 BODY·CH 격자 · 12×18 → 다리 2줄 더해 12×20 · 2배로 그림 = 24×40 도트) ─────────
const BODYR=["...kkkkkk...","..khhhhhhk..",".khhhhhhhhk.",".khhshhshhk.",".kssssssssk.",".ksessssesk.",
 ".kssssssssk.","..kpsssspk..","...kkkkkk...","..kccaacck..",".kcccccccck.",".ksccccccsk.",
 "..kddddddk..","..kddkkddk..","..kbbkkbbk..","..kkk..kkk.."];
const CH={
 haru:{top:["............","............"],edit:{3:".kaaaaaaaak."},pal:{h:'#3a3a5a',s:'#f3c9a0',e:'#2b1d2e',p:'#f29a9a',c:'#3f5f8f',a:'#d94b4b',d:'#2e3f66',b:'#5a3b2b'}},
 tama:{top:[".kk......kk.",".khk....khk."],edit:{},pal:{h:'#f2a65a',s:'#f9dcb5',e:'#2b1d2e',p:'#f29a9a',c:'#6bb36b',a:'#ffffff',d:'#4a8a4a',b:'#f2a65a'}},
 yuki:{top:["............","....kaak...."],edit:{11:".kwccccccwk."},pal:{h:'#2b2238',s:'#f6d2b5',e:'#2b1d2e',p:'#f29a9a',c:'#ffffff',a:'#d94b4b',d:'#d94b4b',b:'#f0e6d0',w:'#f6d2b5'}},
 aka:{top:["...y....y...","..kyk..kyk.."],edit:{},pal:{h:'#3b2a22',s:'#ef8a7a',e:'#2b1d2e',p:'#d9473b',c:'#f2c94c',a:'#2b1d2e',d:'#f2c94c',b:'#7a4a2a',y:'#fff1b0'}},
};
const NPC={top:["..kkkkkkkk..",".kaaaaaaaak."],edit:{2:".kaaaaaaaak."},pal:{h:'#cfcfcf',s:'#f0c8a0',e:'#2b1d2e',p:'#f2a0a0',c:'#7a5a9a',a:'#8a5a3a',d:'#5a3f7a',b:'#4a3428',m:'#8a3a4a'}};   // m = 벌린 입 속(어두운 장미색 · 턱선과 구분)
const FW=18,FH=20;   // 프레임 격자(캐릭터 12 칸을 3 칸 여백 사이에) · 엉덩이 16 · 신발 18 · 바닥 외곽선 19
// 다리 [엉덩이, 발] · 팔 손 위치 · dy = 몸 전체 세로(무대 도트 · 명세 「내려앉음 1도트 ↓」) · lean = 머리 앞(+)/뒤(−) · down = 몸 격자 1칸 내림(착지)
const LEG={
 run0:{b:[[6,17],[4,18]],f:[[11,17],[13,18]],ab:[14,12],af:[3,14]},                // 오른발 닿음
 run1:{b:[[6,17],[4,16]],f:[[11,17],[11,18]],ab:[13,13],af:[4,13],dy:1},          // 내려앉음
 run2:{b:[[8,16],[9,16]],f:[[10,17],[9,18]],ab:[11,14],af:[6,14]},                // 지나감
 run3:{b:[[7,17],[12,18]],f:[[10,17],[4,17]],ab:[3,14],af:[14,12]},               // 왼발 닿음
 run4:{b:[[7,17],[10,18]],f:[[10,17],[5,16]],ab:[4,13],af:[13,13],dy:1},          // 내려앉음
 run5:{b:[[8,17],[8,18]],f:[[11,16],[11,16]],ab:[6,14],af:[11,14]},               // 지나감
 crouch:{b:[[7,16],[5,16]],f:[[11,16],[12,16]],ab:[2,10],af:[15,10]},             // 웅크림(공중 · 누른 프레임)
 land:{b:[[6,18],[4,18]],f:[[11,18],[13,18]],ab:[2,15],af:[15,15],down:1},        // 착지(몸 1칸 ↓ · 다리 벌림 · 팔 아래로)
 // ── 통 넘기 연속 장(12-04 · opt.air/opt.lt 를 넘길 때만 씀 · 안 넘기면 예전처럼 crouch 1장) ──
 jPush:{b:[[6,18],[4,18]],f:[[11,18],[12,18]],ab:[3,16],af:[14,16],down:1,lean:1}, // 박차기 웅크림(땅 · 누른 프레임 · 히트스톱 동안 = 도약 준비)
 jUp:{b:[[8,17],[7,18]],f:[[9,17],[10,18]],ab:[2,8],af:[15,8]},                    // 솟음(두 다리 모아 쭉 · 팔 위로 V)
 jTuck:{b:[[7,17],[5,17]],f:[[10,17],[12,16]],ab:[3,10],af:[16,13],lean:1},        // 정점(무릎 접어 올림 · 뒷팔 위 · 앞팔 앞으로 · 몸 앞으로)
 jDown:{b:[[7,17],[6,18]],f:[[10,17],[13,18]],ab:[2,10],af:[15,9],lean:-1},        // 내려옴(다리 펴서 땅 찾기 · 팔 들어 균형 · 몸 살짝 뒤로)
 landR:{b:[[6,17],[5,18]],f:[[11,17],[12,18]],ab:[3,15],af:[14,15],dy:1},          // 착지 뒤 일어섬(반 웅크림 · 1도트 내림)
 stA:{b:[[7,17],[6,18]],f:[[10,17],[13,16]],ab:[1,11],af:[16,10],lean:-1},        // 비틀 A(뒤로 · 팔 양쪽)
 stB:{b:[[7,17],[4,16]],f:[[10,17],[11,18]],ab:[1,10],af:[16,11],lean:1},         // 비틀 B(앞으로)
};
for(let i=0;i<6;i++)LEG['dash'+i]=Object.assign({},LEG['run'+i],{lean:1});        // 대시(선택) = 달리기 + 머리 앞으로
function grid(c,name){const F=LEG[name]||LEG.run0,G=Array.from({length:FH},()=>Array(FW).fill('.')),neu=new Set();
  const rowsC=c.top.concat(BODYR.map((r,i)=>(c.edit&&c.edit[i])||r)),dn=F.down?1:0;
  rowsC.forEach((row,j)=>{if(j>=15)return;for(let i=0;i<12;i++)G[j+2+dn][i+3]=row[i]});
  const at=(x,y)=>(y>=0&&y<FH&&x>=0&&x<FW)?G[y][x]:'#',set=(x,y,ch)=>{if(y<0||y>=FH||x<0||x>=FW)return;G[y][x]=ch;neu.add(y*FW+x)};
  if(F.lean)for(let j=2;j<=12+dn;j++){const r=G[j];G[j]=F.lean>0?['.'].concat(r.slice(0,FW-1)):r.slice(1).concat(['.'])}
  if(G[15+dn][5]==='s')G[15+dn][5]='c';if(G[15+dn][12]==='s')G[15+dn][12]='c';
  for(let x=6;x<=11;x++)neu.add((16+dn)*FW+x);
  for(const [hip,foot] of [F.b,F.f]){const n=Math.max(Math.abs(foot[0]-hip[0]),Math.abs(foot[1]-hip[1]),1);
    for(let i=0;i<=n;i++){const x=R(hip[0]+(foot[0]-hip[0])*i/n),y=R(hip[1]+(foot[1]-hip[1])*i/n),ch=i===n?'b':'d';set(x,y,ch);set(x+1,y,ch)}}
  for(const [sh,hd] of [[[5,13+dn],F.ab],[[12,13+dn],F.af]]){const n=Math.max(Math.abs(hd[0]-sh[0]),Math.abs(hd[1]-sh[1]),1);
    for(let i=1;i<=n;i++){const x=R(sh[0]+(hd[0]-sh[0])*i/n),y=R(sh[1]+(hd[1]-sh[1])*i/n);if(i<n&&at(x,y)!=='.'&&at(x,y)!=='k')continue;set(x,y,i===n?'s':'c')}}
  for(const id of [...neu]){const x=id%FW,y=(id/FW)|0;if(G[y][x]==='k')continue;for(const [u,v] of [[1,0],[-1,0],[0,1],[0,-1]])if(at(x+u,y+v)==='.')G[y+v][x+u]='k'}
  return G}
const fcache=new Map();
function frameCv(ck,c,name){const key=ck+'|'+name;let f=fcache.get(key);if(f)return f;const G=grid(c,name);const [cc,g]=cv(FW,FH);
  for(let y=0;y<FH;y++)for(let x=0;x<FW;x++){const ch=G[y][x];if(ch==='.')continue;P(g,ch==='k'?K:(c.pal[ch]||'#f0f'),x,y)}fcache.set(key,cc);return cc}
const tints=new Map();
function tint(src,col){const key=src.__id||(src.__id=Math.random().toString(36).slice(2)),ck=key+col;let t=tints.get(ck);if(t)return t;
  const [c,g]=cv(src.width,src.height);g.drawImage(src,0,0);g.globalCompositeOperation='source-in';g.fillStyle=col;g.fillRect(0,0,c.width,c.height);tints.set(ck,c);return c}
// 통 넘기 장 고르기(12-04): opt.air = {t: 이륙 뒤 초(세계 시계) · up: 정점까지 초 · fall: 내림 시작 초 · T: 착지까지 초} · h = 지금 높이(도트)
//   땅 가까이(h<4)·오르는 중 = jPush(히트스톱 동안 t 가 멈춰 그대로 = 도약 준비) → 오름 jUp → 정점·떠 있음 jTuck → 내림 뒤쪽 55% jDown
//   opt.lt = 착지 뒤 초: 0~50ms land(찌그러짐) · 50~100ms landR(일어섬). air·lt 를 안 넘기면 예전 그대로(crouch 1장 · land 1장)
const LAND1=.05,LAND2=.10;
function airFrame(a,h){if(!a||!(a.T>0))return 'crouch';const t=a.t||0,up=a.up||0,fl=Math.max(up,a.fall!=null?a.fall:up);
  if(t<up)return h<4?'jPush':'jUp';return t<fl+(a.T-fl)*.45?'jTuck':'jDown'}
function runnerFrame(state,phase,opt){phase=frac(phase||0);opt=opt||{};
  switch(state){
    case 'jump':case 'crouch':return airFrame(opt.air,opt.h||0);
    case 'land':return opt.lt!=null&&opt.lt>=LAND1?'landR':'land';
    case 'stumble':return phase<.5?'stA':'stB';
    case 'dash':return 'dash'+Math.floor(phase*6)%6;
    default:return 'run'+Math.floor(phase*6)%6;}}
// runner(g, state, phase, opt)
//   state: run(6장) · jump(opt.air 있으면 jPush·jUp·jTuck·jDown · 없으면 웅크림 1장) · land(opt.lt 있으면 land 50ms → landR 50ms · 없으면 1장) · stumble(비틀 2장 · phase 0~1 = 300ms) · dash(선택 · 달리기 + 앞으로 숙임)
//   phase: run·dash = 발 위상(명세 §5-1 · (G−G0)×걸음/박 의 소수부) · stumble = 진행 · 나머지는 안 씀
//   opt: {x: 몸 가운데(기본 71) · y: 발바닥 줄(기본 131 · 점프 높이는 엔진이 뺀다) · groundY: 그림자 줄 · char: 키 또는 {top,edit,pal}
//         band: 머리띠 색(판 대표색 · pal.a 를 바꿈) · theme · star: PERFECT 공중 별(t 와 함께) · t: 효과 시계(초) · rim(밤 기본 켬)
//         air: {t,up,fall,T} 통 넘기 시계(위 airFrame) · lt: 착지 뒤 초}
function runner(g,state,phase,opt){opt=opt||{};const s=2;let c=typeof opt.char==='object'?opt.char:(CH[opt.char]||CH.haru);
  let ck=typeof opt.char==='string'?opt.char:'obj'+JSON.stringify(c).length;
  if(opt.band){c=Object.assign({},c,{pal:Object.assign({},c.pal,{a:opt.band})});ck+='/'+opt.band}
  const X=opt.x!=null?opt.x:BODY_X,Y=R(opt.y!=null?opt.y:GROUND),GY=opt.groundY!=null?opt.groundY:GROUND;
  const th=TH[opt.theme]||TH.forest,name=runnerFrame(state,phase,{air:opt.air,lt:opt.lt,h:GY-Y}),F=LEG[name],t=opt.t||0;
  const fr=frameCv(ck,c,name),x0=Math.floor((X-9*s)*2)/2,y0=Y+1-FH*s+(F.dy||0);
  g.save();g.imageSmoothingEnabled=false;
  const h=Math.max(0,GY-Y),sw=Math.max(4,R(16-h/2));g.fillStyle='rgba(0,0,0,.2)';g.fillRect(R(X-sw/2),GY,sw,2);   // 그림자 16 − h/2 · 높이 2 · 검정 20%
  if(opt.rim!=null?opt.rim:th.rim){const tr=tint(fr,'#8a7fc4');for(const [u,v] of [[1,0],[-1,0],[0,-1]])g.drawImage(tr,x0+u,y0+v,FW*s,FH*s)}
  g.drawImage(fr,x0,y0,FW*s,FH*s);
  if(state==='stumble'){const q=frac(phase*2);for(const [dx,dy] of [[-1,6],[20,4]]){const yy=y0+dy+R(q*3);P(g,K,x0+dx*s/2+6,yy,3,4);P(g,'#9be7ff',x0+dx*s/2+7,yy+1,1,2)}}   // 땀 2방울(하늘색)
  if(opt.star&&state!=='run'){const k=Math.floor(t*1000/60)%4,ox=[30,12,-4,12][k],oy=[12,-4,12,30][k];P(g,K,x0+ox-1,y0+oy-1,4,4);P(g,'#fff6a0',x0+ox,y0+oy,2,2)}
  g.restore();return {frame:name}}
// 먼지 2×2 / 3×3 · 3장(age 0~1) · x,y = 가운데
function dust(g,x,y,age,theme){const th=TH[theme]||TH.forest,f=Math.min(2,Math.floor((age||0)*3)),c=th.dust;x=R(x);y=R(y);
  if(f===0){P(g,c,x-1,y-1,3,3)}else if(f===1){P(g,c,x-1,y-1,3,1);P(g,c,x-1,y+1,3,1);P(g,c,x-1,y,1,1);P(g,c,x+1,y,1,1)}else P(g,mix(c,'#ffffff',.3),x,y,2,2)}
// 대시 줄 7개 · 흰 1도트 · 길이 8~26 × k(1 → 0 으로 1박 동안 줄어듦) · t = 효과 시계(초)
function dashLines(g,t,k,theme){if(k<=0)return;const th=TH[theme]||TH.forest;g.fillStyle=th.lines;
  for(let i=0;i<7;i++){const y=60+(i*17)%60,len=R((8+(i*7)%19)*k),x=W-mod(t*400+i*61,W+40);if(len>0)g.fillRect(R(x),y,len,1)}}

// ───────── 수레 36×18 + 외치는 사람(NPC 격자 2배 = 24×36) ─────────
// cart(g, x, y, opt) · x = 수레 왼쪽(명세 220) · y = 수레 바닥판 줄(명세 96) · opt: {call: 외치는 중 · t · bump(0/1 · 반 박 들썩) · ci: 짐 통 색 첫 번호}
function cart(g,x,y,opt){opt=opt||{};const b=opt.bump?1:0,Y=y-b;g.save();g.imageSmoothingEnabled=false;
  // 사람(수레 위 · 뒤쪽)
  const talk=!!opt.call&&frac((opt.t||0)*2)<.5,ck='npc'+(talk?'T':''),c=talk?Object.assign({},NPC,{edit:Object.assign({},NPC.edit,{7:"..kpsmmspk.."})}):NPC;
  let fr=fcache.get(ck);if(!fr){const [cc,gg]=cv(12,18);const rows=c.top.concat(BODYR.map((r,i)=>(c.edit&&c.edit[i])||r));
    rows.forEach((row,j)=>{for(let i=0;i<12;i++){const ch=row[i];if(ch==='.')continue;P(gg,ch==='k'?K:(c.pal[ch]||'#f0f'),i,j)}});fcache.set(ck,cc);fr=cc}
  g.drawImage(fr,x+12,Y-36+2,24,36);
  if(talk){for(let k=0;k<2;k++){const hx=x+6-k*5,hy=Y-28,pts=[[1,0],[0,1],[0,2],[0,3],[1,4]];   // 「((」 소리 물결 → 왼쪽(주인공 쪽)
    for(const [u,v] of pts)P(g,K,hx+u-1,hy+v-1,3,3);for(const [u,v] of pts)P(g,'#fff4e0',hx+u,hy+v,1,1)}}
  // 수레: 바닥판 · 옆판 · 바퀴 2
  P(g,K,x,Y,36,10);P(g,'#8a5a3a',x+1,Y+1,34,8);P(g,'#a8723f',x+1,Y+1,34,2);for(let i=6;i<36;i+=8)P(g,'#6b4a32',x+i,Y+3,1,6);
  for(const wx of [x+7,x+28]){disc(g,wx,Y+12,5,K);disc(g,wx,Y+12,4,'#6b4a32');disc(g,wx,Y+12,1,'#c48a4a')}
  // 짐 통 2개(앞쪽 · 떨어질 통이 여기서 나옴)
  for(let i=0;i<2;i++){const cc=barrelCv(BCOL[mod((opt.ci||0)+i,4)],'#4a3a4a',0);g.drawImage(cc,x+1+i*9,Y-BARREL+1,10,14)}
  g.restore()}

window.RUN={W,H,GROUND,HORIZON,BODY_X,FRONT,BACK,XDROP,SPEED,BAND,TILE,BCOL,BARREL,THEMES:Object.keys(TH),CHARS:Object.keys(CH),FRAMES:Object.keys(LEG),
  drawBg,drawLayer,drawFore,post,barrel,log,runner,dust,dashLines,cart,
  _runnerFrame:runnerFrame,LAND:[LAND1,LAND2],_frameCv:(ch,name)=>frameCv(ch,CH[ch]||CH.haru,name),_tile:(th,L,TW)=>tileCv(th,L,TW||TILE[L]),_strip:strip,_sky:sky};
})();
