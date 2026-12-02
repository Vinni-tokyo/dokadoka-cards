// dyn.js — 도카도카 비트 「역동」 층 (도트 아티스트 · 12-02 시안)
// game.html 의 전역 BODY·CH·NPC·theme 를 「호출 시점에」 읽는다. 그리기는 전부 넘겨받은 g 로(전역 P 안 씀).
// 계약: window.DYN = {player, npc, stage, block, judge, fx, camera}
(function(){
'use strict';
const K='#2b1d2e';
const FW=18,FH=20,OX=3,OY=2;   // 프레임 격자(캐릭터 12×18 을 (3,2)에 놓고 팔·다리 나갈 여백)
const TOP=46;                  // 무대 위쪽 1/3 은 비워 둔다(효과 입자는 이 위로 못 감)
const now=()=>performance.now()/1000;
const rnd=(a,b)=>a+Math.random()*(b-a);
function rgb(h){h=h.replace('#','');return [0,2,4].map(i=>parseInt(h.slice(i,i+2),16))}
function mix(a,b,k){const A=rgb(a),B=rgb(b);return '#'+A.map((v,i)=>Math.round(v+(B[i]-v)*k).toString(16).padStart(2,'0')).join('')}
function px(g,c,x,y,w=1,h=1){g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),w,h)}
function line(g,c,x0,y0,x1,y1,s=1){const n=Math.max(1,Math.ceil(Math.max(Math.abs(x1-x0),Math.abs(y1-y0))));
  for(let i=0;i<=n;i++)px(g,c,x0+(x1-x0)*i/n-(s>>1),y0+(y1-y0)*i/n-(s>>1),s,s)}
function disc(g,cx,cy,r,c,dither){for(let y=-r;y<=r;y++){const w=Math.floor(Math.sqrt(r*r-y*y));
  if(!dither){px(g,c,cx-w,cy+y,2*w+1,1);continue}
  for(let x=-w;x<=w;x++)if(((x+y)&1)===0)px(g,c,cx+x,cy+y)}}
function ring(g,cx,cy,r,ry,c,s){const n=Math.max(12,Math.round(r*1.6));
  for(let i=0;i<n;i++){const a=i/n*6.2832;px(g,c,cx+Math.cos(a)*r,cy+Math.sin(a)*r*ry,s,s)}}

// ───────── 캐릭터 프레임(격자 수정으로 만든다) ─────────
const LEGS_TUCK=["..kddddddk..","..kbbkkbbk..","..kkk..kkk..","............"];
const LEGS_WIDE=[".kddddddddk.",".kddk..kddk.",".kbbk..kbbk.",".kkkk..kkkk."];
const POSES=['idleL','idleR','tap','nod','jump','vpose','star','brace','dizzy','bow'];
const NPOSES=['idle','windup','throw'];
function rowsOf(c){return c.top.concat(BODY.map((r,i)=>(c.edit&&c.edit[i])||r)).map(r=>r.split(''))}
function build(c,pose,mouth){
  let R=rowsOf(c);
  const shiftHead=dx=>{for(let j=0;j<=10;j++)R[j]=dx>0?['.'].concat(R[j].slice(0,11)):R[j].slice(1).concat(['.'])};
  if(pose==='idleL')shiftHead(-1);
  if(pose==='idleR'||pose==='dizzy')shiftHead(1);
  if(pose==='jump')for(let j=0;j<4;j++)R[14+j]=LEGS_TUCK[j].split('');
  if(pose==='brace'||pose==='star')for(let j=0;j<4;j++)R[14+j]=LEGS_WIDE[j].split('');
  if(pose==='bow'){const H=R.slice(0,11),B=R.slice(11),e='............'.split('');
    R=[e,e,H[0],H[1],H[2],H[3],H[4],H[4],H[5],H[6],"...kkkkkk...".split('')].concat(B);
    R[13]=".kcccsscccK.".replace('K','k').split('')}
  const G=[];for(let j=0;j<FH;j++)G.push(Array(FW).fill('.'));
  R.forEach((row,j)=>row.forEach((ch,i)=>{G[j+OY][i+OX]=ch}));
  const added=[];
  const set=(i,j,ch)=>{const a=i+OX,b=j+OY;if(a>=0&&b>=0&&a<FW&&b<FH)G[b][a]=ch};
  const add=(i,j,ch)=>{set(i,j,ch);added.push([i+OX,j+OY])};
  const handsIn=()=>{set(2,13,'c');set(9,13,'c')};
  const armL_up=()=>{add(0,12,'c');add(-1,11,'c');add(-1,10,'s')};
  const armR_up=()=>{add(11,12,'c');add(12,11,'c');add(12,10,'s')};
  const happy=()=>{for(const e of [3,8]){set(e,7,'s');set(e-1,7,'e');set(e+1,7,'e');set(e,6,'e')}};
  const xeyes=()=>{for(const e of [3,8]){set(e-1,6,'e');set(e+1,6,'e');set(e,7,'e');set(e-1,8,'e');set(e+1,8,'e')}};
  const fierce=()=>{set(2,6,'e');set(2,8,'e');set(9,6,'e');set(9,8,'e')};
  const smile=()=>{set(5,9,'e');set(6,9,'e')};
  switch(pose){
    case 'tap':handsIn();add(11,12,'c');add(11,11,'c');add(11,10,'s');smile();break;
    case 'nod':happy();smile();break;
    case 'jump':handsIn();armL_up();armR_up();smile();break;
    case 'vpose':handsIn();armL_up();armR_up();happy();smile();break;
    case 'star':handsIn();add(0,12,'c');add(-1,12,'c');add(-2,12,'s');add(11,12,'c');add(12,12,'c');add(13,12,'s');happy();smile();break;
    case 'brace':handsIn();add(0,13,'s');add(11,13,'s');fierce();smile();break;
    case 'dizzy':handsIn();add(0,13,'s');add(11,13,'s');xeyes();set(5,9,'e');break;
    case 'windup':set(9,13,'c');armR_up();break;
    case 'throw':set(2,13,'c');add(0,12,'c');add(-1,12,'c');add(-2,12,'s');break;
  }
  if(mouth){set(5,9,'e');set(6,9,'e');set(5,8,'e');set(6,8,'e')}
  // 새로 붙인 팔·손에만 자동 외곽선(굵은 어두운 선 유지)
  for(const [a,b] of added){if(G[b][a]==='k'||G[b][a]==='.')continue;
    for(const [u,v] of [[1,0],[-1,0],[0,1],[0,-1]]){const x=a+u,y=b+v;if(x>=0&&y>=0&&x<FW&&y<FH&&G[y][x]==='.')G[y][x]='k'}}
  return G}
const cache=new Map();
function frame(key,c,pose,mouth){const ck=key+'|'+pose+'|'+(mouth?1:0);let cv=cache.get(ck);if(cv)return cv;
  const G=build(c,pose,mouth);cv=document.createElement('canvas');cv.width=FW;cv.height=FH;const x=cv.getContext('2d');
  G.forEach((row,j)=>row.forEach((ch,i)=>{if(ch==='.')return;x.fillStyle=ch==='k'?K:(c.pal[ch]||'#f0f');x.fillRect(i,j,1,1)}));
  cache.set(ck,cv);return cv}
const tints=new WeakMap();
function tint(cv,col){let m=tints.get(cv);if(!m){m=new Map();tints.set(cv,m)}let t=m.get(col);if(t)return t;
  t=document.createElement('canvas');t.width=cv.width;t.height=cv.height;const x=t.getContext('2d');
  x.drawImage(cv,0,0);x.globalCompositeOperation='source-in';x.fillStyle=col;x.fillRect(0,0,t.width,t.height);m.set(col,t);return t}
// cx = 몸 가운데 x, fy = 발바닥 y. 2배 크기. rot 은 90° 단위만(픽셀 정렬 유지)
function blit(g,cv,cx,fy,sx=1,sy=1,rot=0,alpha=1){const w=Math.max(2,Math.round(FW*2*sx)),h=Math.max(2,Math.round(FH*2*sy));
  g.save();g.imageSmoothingEnabled=false;if(alpha<1)g.globalAlpha=alpha;
  if(rot){g.translate(Math.round(cx),Math.round(fy-18));g.rotate(rot);g.drawImage(cv,-w/2,18-h,w,h)}
  else g.drawImage(cv,Math.round(cx-w/2),Math.round(fy-h),w,h);
  g.restore()}
function shadow(g,cx,fy,w){w=Math.max(8,Math.round(w));px(g,'rgba(0,0,0,.22)',cx-w/2,fy,w,3);px(g,'rgba(0,0,0,.22)',cx-w/2+2,fy+3,w-4,1)}
function star5(g,x,y,c){px(g,c,x-1,y,3,1);px(g,c,x,y-1,1,3)}

// ───────── 효과 입자 ─────────
let parts=[];
const shake={amp:0,t0:-9,dur:.3,ax:1,ay:1};
function addShake(amp,dur,ax,ay){Object.assign(shake,{amp,dur,ax,ay,t0:now()})}
function dust(x,y,n,c){for(let i=0;i<n;i++){const s=i%2?1:-1;
  parts.push({ty:'puff',x:x+s*rnd(3,9),y:y-1,vx:s*rnd(.3,.9),vy:-rnd(.05,.25),r0:1,r1:rnd(2,4),life:18,max:18,c:c||'#fff4e0'})}}

// ───────── 플레이어 ─────────
const ps={rj:0,pj:0,jk:null,landT:-9,vUntil:-9,beatN:0,pph:0,hist:[],air:0,airPose:'jump'};
const AIR_BIG=['vpose','star','jump'],AIR_SMALL=['tap','nod'];
function player(g,key,x,y,st){st=st||{};
  const c=CH[key]||CH[Object.keys(CH)[0]];
  const t=st.t||0,ph=st.beatPh||0,amp=st.amp||0,bonk=st.bonk||0,fever=st.fever||0;
  // st.jy 가 오면 개발자가 높이(물리 점프·박 출렁임)를 이미 y 에 넣은 것 → 여기서는 세로 이동을 더하지 않는다
  const ext=typeof st.jy==='number',air=ext?st.jy>0:(st.jump||0)>0;
  const jump=ext?(air?Math.max(st.jump||0,.001):0):(st.jump||0);
  const cx0=x+12,fy0=y+36;
  // 사건 감지: 새 점프(값이 다시 올라감) · 착지(0 으로 떨어짐) · 박 넘어감
  const fresh=(st.jump||0)>ps.rj+0.02;ps.rj=st.jump||0;
  if(fresh){
    const again=ps.pj>0;ps.jk=st.kind||null;ps.amp=amp;
    if(ps.jk==='free'){const L=amp>=9?AIR_BIG:AIR_SMALL;ps.air=again?ps.air+1:(Math.random()*L.length|0);ps.airPose=L[ps.air%L.length]}
    if(!again)dust(cx0,fy0,ps.jk==='perfect'?6:amp>=9?4:2);
    else for(let i=0;i<4;i++)parts.push({ty:'star',x:cx0+rnd(-8,8),y:fy0-18+rnd(-6,6),vx:rnd(-.6,.6),vy:rnd(-.6,.3),gr:.03,life:14,max:14,c:'#fff6a0'})}
  if(jump<=0&&ps.pj>0){ps.landT=t;dust(cx0,fy0+(ext?st.jy:0),ps.amp>=9?4:2);if(ps.jk==='perfect'||ps.jk==='hold')ps.vUntil=t+.4}
  ps.pj=jump;
  if(ph<ps.pph-.5)ps.beatN++;ps.pph=ph;
  let pose,sx=1,sy=1,rot=0,dx=0,dy=0,jy=0,mouth=false;
  const kind=jump>0?ps.jk:null;
  // MISS(부드러운 실패 · FEEL P6): 빨강·떨림 없이 「꽥」 찌그러짐 → 느린 비틀 · 눈 X · 땀방울
  if(bonk>0){pose='dizzy';dx=-Math.round(4*bonk)+Math.round(Math.sin(t*9)*bonk);
    if(bonk>.85){sx=1.25;sy=.8}else if(bonk>.7){sx=.92;sy=1.08}}
  else if(st.hold){pose='brace';dx=((t*30|0)%2);sx=1.08;sy=.92}
  else if(jump>0){const p=1-Math.min(1,st.jump||0);jy=ext?st.jy:Math.round(Math.sin(p*Math.PI)*amp);dy=ext?0:-jy;
    pose=kind==='whiff'?'tap':kind==='free'?ps.airPose:kind==='hold'?'star':'jump';
    if(kind==='perfect'&&p>.08&&p<.92){rot=((Math.floor((p-.08)/.84*4)+1)%4)*Math.PI/2;pose='jump';
      const a=t*30;for(let i=0;i<2;i++)parts.push({ty:'px',x:cx0+Math.cos(a+i*3.1)*16,y:fy0-18+dy+Math.sin(a+i*3.1)*16,vx:0,vy:0,gr:0,life:10,max:10,s:2,c:i?'#fff':'#ffe066'})}
    if(kind==='free'&&ps.airPose==='star')rot=0;
    if(!rot){if(p<.12){sx=.78;sy=1.28}else if(p<.5){sx=.9;sy=1.12}else{sx=.95;sy=1.05}}}
  else if(t<ps.vUntil)pose='vpose';
  else if(st.bow>0)pose='bow';
  else{pose=ps.beatN%2?'idleL':'idleR';const hop=fever>0?3:2;
    if(ph<.1){sx=1.1;sy=.9}else if(!ext)dy=-Math.round(hop*Math.sin(Math.PI*(ph-.1)/.9))}
  const lk=1-(t-ps.landT)/.14;
  if(jump<=0&&!bonk&&lk>0&&lk<=1){sx=1+.32*lk;sy=1-.28*lk;if(!ext)dy=0}
  const cv=frame(key,c,pose,mouth),cx=cx0+dx,fy=fy0+dy;
  if(!ext)shadow(g,cx0+dx,fy0,22*(sx)-jy/2);   // ext 면 그림자는 개발자 쪽
  // FEVER 잔상(무지개 실루엣)
  ps.hist.unshift({cv,cx,fy,sx,sy,rot});if(ps.hist.length>10)ps.hist.length=10;
  if(fever>0)[[3,.4],[6,.22]].forEach(([i,a])=>{const h=ps.hist[i];if(!h)return;
    const hue=Math.round(((t*2+i/9)%1)*12)*30;blit(g,tint(h.cv,`hsl(${hue},90%,65%)`),h.cx-i,h.fy,h.sx,h.sy,h.rot,a*Math.min(1,fever*1.5))});
  // 밤 테마: 어두운 땅에 외곽선이 묻히지 않게 림 라이트
  const th=typeof theme!=='undefined'?theme:'';
  if(th==='night'){const r=tint(cv,'#8a7fc4');for(const [u,v] of [[2,0],[-2,0],[0,-2]])blit(g,r,cx+u,fy+v,sx,sy,rot)}
  // 길게 누르기: 빛나는 기(2px 외곽 발광 + 솟는 불씨)
  if(st.hold){const col=(t*12|0)%2?'#fff6a0':'#ffb84a',a=tint(cv,col);
    for(const [u,v] of [[2,0],[-2,0],[0,2],[0,-2],[2,-2],[-2,-2]])blit(g,a,cx+u,fy+v,sx,sy);
    if(Math.random()<.6)parts.push({ty:'px',x:cx0+rnd(-12,12),y:fy0-rnd(0,8),vx:0,vy:-rnd(.8,1.6),gr:0,life:22,max:22,s:(Math.random()<.3?2:1),c:Math.random()<.5?'#ffe066':'#fff'})}
  blit(g,cv,cx,fy,sx,sy,rot);
  // 위에 얹는 것
  if(bonk>0){for(let i=0;i<3;i++){const a=t*7+i*2.094;star5(g,cx+Math.cos(a)*10,y+2+dy+Math.sin(a)*3-2,i%2?'#fff':'#ffe066')}
    const sw=Math.round((1-bonk)*6),hx=cx+13,hy=y+8+dy+sw;px(g,K,hx-1,hy-1,4,6);px(g,'#9be7ff',hx,hy,2,4);px(g,'#ffffff',hx,hy,1,1)}   // 큰 땀방울(흘러내림)
  if(kind==='bad'){px(g,K,cx+11,y+3+dy,3,5);px(g,'#9be7ff',cx+12,y+4+dy,1,3)}
  if(st.hold){const s=(t*8|0)%2?3:2;star5(g,cx0+14,fy0-30+((t*6|0)%3),'#fff');if(s===3)star5(g,cx0-14,fy0-24,'#ffe066')}
}

// ───────── 부르는 역(할아버지) ─────────
function npc(g,x,y,st){st=st||{};
  const thr=st.throwT||0,ph=st.beatPh||0,calling=!!st.calling,t=st.t||0;
  let pose='idle',sx=1,sy=1,dx=0,dy=0;
  if(thr>.5)pose='throw';else if(calling&&ph>.72)pose='windup';
  const mouth=calling&&ph<.45;
  // 세로 들썩(박·던질 때 뜀)과 그림자는 개발자가 y 에 넣는다. 여기서는 자세·찌그러짐만
  if(thr>.8){sx=1.12;sy=.9;dx=-2}
  else if(pose==='windup'){sx=.92;sy=1.08;dx=1}
  else if(ph<.1){sx=1.08;sy=.92}
  const cx=x+12+dx,fy=y+36+dy;
  const th=typeof theme!=='undefined'?theme:'',cv=frame('npc',NPC,pose,mouth);
  if(th==='night'){const r=tint(cv,'#8a7fc4');for(const [u,v] of [[2,0],[-2,0],[0,-2]])blit(g,r,cx+u,fy+v,sx,sy)}
  blit(g,cv,cx,fy,sx,sy);
  if(mouth){const f=(t*10|0)%2,c='#fff4e0',hx=x-3,hy=y+16+dy;   // 소리 물결 「((」
    for(let k=0;k<2;k++){const ox=hx-k*4-f;px(g,c,ox,hy-2,1,1);px(g,c,ox-1,hy-1,1,3);px(g,c,ox,hy+2,1,1)}}
}

// ───────── 음표 블록 ─────────
function blockSrc(color){const lt=mix(color,'#ffffff',.45),dk=mix(color,K,.3),A=[];
  for(let j=0;j<10;j++){A.push([]);for(let i=0;i<10;i++){let c=color;
    if(i===0||j===0||i===9||j===9)c=K;else if(j===1)c=lt;else if(j===8)c=dk;A[j].push(c)}}
  [[5,2],[5,3],[5,4],[5,5],[5,6],[6,2],[7,3],[3,6],[4,6],[3,7],[4,7]].forEach(([i,j])=>A[j][i]='#fff4e0');
  return A}
const bcache=new Map();
function blockRot(color,step){const ck=color+step;let cv=bcache.get(ck);if(cv)return cv;
  const A=blockSrc(color),a=step*Math.PI/8,co=Math.cos(a),si=Math.sin(a);
  cv=document.createElement('canvas');cv.width=16;cv.height=16;const x=cv.getContext('2d');
  for(let j=0;j<16;j++)for(let i=0;i<16;i++){const rx=i+.5-8,ry=j+.5-8,sx=rx*co+ry*si,sy=-rx*si+ry*co,u=Math.floor(sx+5),v=Math.floor(sy+5);
    if(u>=0&&v>=0&&u<10&&v<10){x.fillStyle=A[v][u];x.fillRect(i,j,1,1)}}
  bcache.set(ck,cv);return cv}
function block(g,x,y,color,st){st=st||{};const t=st.t||0,u=st.u||0;
  if(st.type==='hold')return holdBar(g,x,y,color,st.px!=null?st.px:(st.len||40),t,!!st.holding);
  // 굴러가는 정육면체: 10px 갈 때 90° (미끄러짐 없음) · 모서리로 설 때 중심이 올라간다
  const step=((Math.round(x/10*4)%16)+16)%16,a=step*Math.PI/8,cy=y-5*(Math.abs(Math.cos(a))+Math.abs(Math.sin(a)));
  g.save();g.imageSmoothingEnabled=false;
  [[12,.15,2],[6,.35,1]].forEach(([o,al,s])=>{g.globalAlpha=al;g.drawImage(blockRot(color,(step+s)%16),Math.round(x-8+o),Math.round(cy-8))});
  g.globalAlpha=1;const cv=blockRot(color,step);
  if(u>.86&&u<=1.02&&(t*30|0)%2){const w=tint(cv,'#ffffff');for(const [p,q] of [[1,0],[-1,0],[0,1],[0,-1]])g.drawImage(w,Math.round(x-8+p),Math.round(cy-8+q))}
  g.drawImage(cv,Math.round(x-8),Math.round(cy-8));g.restore();
  if(Math.random()<.12)parts.push({ty:'px',x:x+4,y:y-1,vx:rnd(.2,.6),vy:-rnd(0,.2),gr:0,life:12,max:12,s:1,c:'#fff4e0'})}
function holdBar(g,x,y,color,len,t,holding){const L=Math.max(holding?1:12,Math.round(len)),x0=Math.round(x),yt=Math.round(y-9),lt=mix(color,'#ffffff',.5),hi=mix(color,'#ffffff',.8);
  // 막대 몸통 + 흐르는 빗살
  px(g,K,x0,yt,L+2,9);px(g,lt,x0+1,yt+1,L,7);
  const o=(t*30|0);for(let j=0;j<7;j++)for(let i=0;i<L;i++)if(((i+j+o)%8)<3)px(g,color,x0+1+i,yt+1+j);
  // 막대 전체가 끝까지 빛난다: 위아래 테두리 반짝 + 머리→꼬리 빛 띠
  const fl=(t*16|0)%2;px(g,fl?'#fff':hi,x0+1,yt-1,L,1);px(g,fl?hi:'#fff',x0+1,yt+9,L,1);
  const s=Math.round((t*110)%(L+16))-8;for(let k=0;k<4;k++){const i=s+k;if(i>=0&&i<L)px(g,'#ffffff',x0+1+i,yt+1,1,7)}
  // 꼬리 끝 별
  const tx=x0+L+2,sz=(t*10|0)%2?3:2;px(g,'#fff',tx-sz,yt+4,2*sz+1,1);px(g,'#fff',tx,yt+4-sz,1,2*sz+1);
  if(holding){if(Math.random()<.7)parts.push({ty:'star',x:x0+rnd(0,6),y:yt+rnd(0,8),vx:-rnd(.2,.8),vy:-rnd(.4,1.2),gr:.04,life:14,max:14,c:Math.random()<.5?'#fff':lt});return}
  // 머리(서 있는 블록)
  const cv=blockRot(color,0),wob=Math.round(Math.sin(t*20));
  g.save();g.imageSmoothingEnabled=false;g.drawImage(cv,x0-8,Math.round(y-13)+wob);g.restore()}

// ───────── 판정 효과 ─────────
function judge(kind,x,y){
  const sy=y-6;
  if(kind==='perfect'){addShake(3,.28,1,1);
    parts.push({ty:'disc',x,y:sy,life:6,max:6,c:'#fff'});
    parts.push({ty:'ring',x,y:y-2,r0:4,r1:34,ry:.45,life:16,max:16,c:'#fff6a0'});
    parts.push({ty:'ring',x,y:y-2,r0:2,r1:22,ry:.45,life:12,max:12,c:'#ffffff',delay:4});
    parts.push({ty:'rays',x,y:sy,life:12,max:12,c:'#ffe066'});
    for(let i=0;i<10;i++){const a=-Math.PI*(i/9);parts.push({ty:'star',x,y:sy,vx:Math.cos(a)*rnd(1.4,2.6),vy:Math.sin(a)*rnd(1.6,2.8),gr:.09,life:34,max:34,c:['#fff6a0','#ffe066','#ffffff','#ffb84a'][i%4]})}
    for(let i=0;i<10;i++){const a=rnd(0,6.28);parts.push({ty:'px',x,y:sy,vx:Math.cos(a)*rnd(1,2.2),vy:Math.sin(a)*rnd(1,2)-1,gr:.07,life:26,max:26,s:2,c:['#7cf0ff','#ff8ad8','#fff'][i%3]})}}
  else if(kind==='good'){addShake(1,.12,0,1);
    parts.push({ty:'ring',x,y:y-2,r0:3,r1:20,ry:.45,life:12,max:12,c:'#9be7ff'});
    for(let i=0;i<6;i++){const a=-Math.PI*(i+.5)/6;parts.push({ty:'star',x:x+Math.cos(a)*8,y:sy+Math.sin(a)*8,vx:Math.cos(a)*.6,vy:Math.sin(a)*.6-.3,gr:0,life:20,max:20,c:i%2?'#fff':'#9be7ff'})}}
  else if(kind==='hold'){addShake(2,.2,1,1);
    parts.push({ty:'ring',x,y:y-2,r0:4,r1:30,ry:.45,life:14,max:14,c:'#9bffb0'});
    for(let i=0;i<14;i++){const a=-Math.PI*(i/13);parts.push({ty:i%2?'star':'px',x,y:sy,vx:Math.cos(a)*rnd(1,2.4),vy:Math.sin(a)*rnd(1.4,2.6),gr:.08,life:30,max:30,s:2,c:['#9bffb0','#fff','#ffe066'][i%3]})}}
  else if(kind==='bad'){
    for(let i=0;i<5;i++)parts.push({ty:'puff',x:x+rnd(-8,8),y:sy+rnd(-2,4),vx:rnd(-.3,.3),vy:-rnd(.2,.5),r0:2,r1:rnd(4,6),life:30,max:30,c:i%2?'#9a8aa8':'#c9b6d9'})}
  else if(kind==='miss'){   // 흔들림 없음(FEEL P6)
    parts.push({ty:'impact',x:x+10,y:sy,life:10,max:10});
    for(let i=0;i<2;i++)parts.push({ty:'sweat',x:x-6+i*14,y:y-30,vx:i?1:-1,vy:-1.2,gr:.12,life:22,max:22});
    for(let i=0;i<6;i++){const a=rnd(-2.6,-.4);parts.push({ty:'px',x:x+10,y:sy,vx:Math.cos(a)*2,vy:Math.sin(a)*2,gr:.1,life:18,max:18,s:2,c:i%2?'#9be7ff':'#fff'})}}
}
function fx(g,dt){const k=Math.min(3,(dt||1/60)*60);
  parts=parts.filter(p=>{if(p.delay>0){p.delay-=k;return true}p.life-=k;return p.life>0});
  for(const p of parts){if(p.delay>0)continue;const q=1-p.life/p.max;
    if(p.vx!==undefined){p.x+=p.vx*k;p.y+=p.vy*k;p.vy+=(p.gr||0)*k;if(p.y<TOP){p.life=0;continue}}
    switch(p.ty){
      case 'px':px(g,p.c,p.x,p.y,p.s||1,p.s||1);break;
      case 'star':{if((p.life|0)%7===0)break;const L=q<.6?2:1;px(g,p.c,p.x-L,p.y,2*L+1,1);px(g,p.c,p.x,p.y-L,1,2*L+1);px(g,'#fff',p.x,p.y);break}
      case 'puff':disc(g,Math.round(p.x),Math.round(p.y),Math.round(p.r0+(p.r1-p.r0)*q),p.c,q>.5);break;
      case 'ring':ring(g,p.x,p.y,p.r0+(p.r1-p.r0)*Math.sqrt(q),p.ry,p.c,q<.5?2:1);break;
      case 'disc':disc(g,p.x,p.y,Math.round(10*(1-q))+2,p.c,q>.5);break;
      case 'rays':for(let i=0;i<8;i++){const a=i*Math.PI/4+Math.PI/8,r0=6+q*26,r1=r0+8*(1-q)+2;
        line(g,i%2?'#fff':p.c,p.x+Math.cos(a)*r0,p.y+Math.sin(a)*r0,p.x+Math.cos(a)*r1,p.y+Math.sin(a)*r1,2)}break;
      case 'impact':{const R=Math.round(4+8*Math.min(1,q*3));for(let i=0;i<8;i++){const a=i*Math.PI/4,r=i%2?R*.55:R;
        line(g,'#e7a0b4',p.x,p.y,p.x+Math.cos(a)*r,p.y+Math.sin(a)*r,2)}disc(g,p.x,p.y,Math.round(R*.35),'#fff');break}
      case 'sweat':px(g,K,p.x-1,p.y-1,4,5);px(g,'#9be7ff',p.x,p.y,2,3);break;
    }}}

// ───────── 화면 ─────────
function camera(st){st=st||{};const n=now(),k=Math.max(0,1-(n-shake.t0)/shake.dur);let dx=0,dy=0;
  if(k>0){dx=Math.round(Math.sin(n*97)*shake.amp*k*shake.ax);dy=Math.round(Math.cos(n*83)*shake.amp*k*shake.ay)}
  if((st.beatPh||0)<.08)dy+=(st.fever||0)>0?2:1;
  return {dx,dy}}

// ───────── 무대(배경 위 · 캐릭터 아래) ─────────
function tree(g,x,y,s,cs,trunk){const P=(c,a,b,w=1,h=1)=>{g.fillStyle=c;g.fillRect(a|0,b|0,w,h)};
  const D=(cx,cy,r,c)=>{for(let j=-r;j<=r;j++){const w=Math.floor(Math.sqrt(r*r-j*j));P(c,cx-w,cy+j,2*w+1,1)}};
  P(trunk,x-2,y,5,s*1.6);P(K,x-3,y,1,s*1.6);
  D(x,y-s*.2,s,cs[0]);D(x-s*.7,y+s*.2,s*.7,cs[0]);D(x+s*.7,y+s*.1,s*.75,cs[0]);
  D(x-s*.2,y-s*.45,s*.65,cs[1]);D(x+s*.45,y-s*.1,s*.45,cs[1]);D(x-s*.35,y-s*.7,s*.3,cs[2])}
const pulse=ph=>ph<.15?2:ph<.3?1:0;
const PROPS={
  forest(g,ph,beat){const b=pulse(ph),G=['#4a8f3f','#6db152','#9ad673'];
    if(b){tree(g,28,58-b,22,G,'#6b4a32');tree(g,222,52-b,26,G,'#6b4a32')}   // 나무가 박에 맞춰 기지개
    [[10,'#f28ab2'],[30,'#ffe066'],[112,'#ffffff'],[134,'#f28ab2'],[150,'#ffe066'],[216,'#ffffff'],[240,'#f28ab2']].forEach(([fx0,c],i)=>{
      const up=((i+beat)%2===0&&ph<.25)?2:0,yb=110,yh=yb-5-up;
      px(g,'#3f7a34',fx0,yh+2,1,yb-yh-1);px(g,'#3f7a34',fx0+1,yb-2,1,1);
      px(g,K,fx0-2,yh-2,5,5);px(g,c,fx0-1,yh-1,3,3);px(g,'#ffcf3a',fx0,yh,1,1)})},
  shrine(g,ph,beat){const b=pulse(ph);
    [[60,86],[196,86]].forEach(([x,y])=>{px(g,b?'#fffbe0':'#ffd27a',x-2,y+4,5,3);if(b)ring(g,x,y+5,b===2?8:6,.8,'#ffe9a8',1)});  // 석등 불빛
    const sw=ph<.3?(beat%2?1:-1):0;[117,139].forEach(x=>{                                                                     // 시데(종이 장식) 흔들림
      [[0,0],[0,1],[1,2],[1,3],[0,4],[0,5],[1,6]].forEach(([i,j])=>{const o=j>2?sw:0;px(g,K,x+i+o-1,56+j,3,1);px(g,'#fff4e0',x+i+o,56+j,1,1)})})},
  night(g,ph,beat){const on=beat%4,b=pulse(ph);                                                                               // 노점 불빛이 박마다 차례로
    [[20,74],[92,70],[170,72],[234,74]].forEach(([x,y],i)=>{if(i!==on||!b)return;
      px(g,'#fff3b0',x-14,y+10,28,6);px(g,'#ffe08a',x-16,y+16,32,1);if(b===2)for(let k=0;k<5;k++)px(g,'#ffe08a',x-12+k*6,y+18,2,1)})},
};
const RIP={forest:'#b5ec8d',shrine:'#f2dcb4',night:'#7468a8'};
let rayCv=null,rayAng=null;const RAYC=[[255,246,160],[255,170,220],[160,240,255]];
function feverBack(g,t,f){const hue=Math.round(t*120)%360;
  g.save();g.globalAlpha=.14*f;g.fillStyle=`hsl(${hue},100%,60%)`;g.fillRect(0,0,256,102);g.restore();
  if(!rayCv){rayCv=document.createElement('canvas');rayCv.width=128;rayCv.height=72;rayAng=new Float32Array(128*72);
    for(let y=0;y<72;y++)for(let x=0;x<128;x++)rayAng[y*128+x]=Math.atan2(y-62,x-64)}
  const x=rayCv.getContext('2d'),im=x.createImageData(128,72),d=im.data;
  for(let y=22;y<51;y++){const fade=Math.min(1,(y-22)/10);for(let i=0;i<128;i++){const a=rayAng[y*128+i]/(2*Math.PI)*16+t*.8;
    const w=((Math.floor(a)%2)+2)%2;if(w===0){const o=(y*128+i)*4,c=RAYC[((Math.floor(a/2)%3)+3)%3];d[o]=c[0];d[o+1]=c[1];d[o+2]=c[2];d[o+3]=Math.round(120*f*fade)}}}
  x.putImageData(im,0,0);g.save();g.imageSmoothingEnabled=false;g.drawImage(rayCv,0,0,256,144);g.restore()}
function speedLines(g,t,f){g.save();g.globalAlpha=.6*Math.min(1,f*1.5);
  for(let i=0;i<9;i++){const y=52+(i*37)%46,sp=300+(i*53)%200,len=10+(i*7)%20,x=256+40-((t*sp+i*131)%(256+80));px(g,'#ffffff',x,y,len,1)}g.restore()}
function stage(g,st){st=st||{};const th=st.theme||(typeof theme!=='undefined'?theme:'forest'),ph=st.beatPh||0,t=st.t||0,f=st.fever||0,beat=st.beat|0;
  if(f>0)feverBack(g,t,f);
  if(PROPS[th])PROPS[th](g,ph,beat,t,f);
  if(ph<.55){const r=ph*170;                                                                                                    // 땅의 박 물결
    const n=Math.max(16,Math.round(r*1.4));for(let i=0;i<n;i++){const a=i/n*6.2832,yy=124+Math.sin(a)*r*.22;if(yy<104)continue;
      px(g,f>0?`hsl(${(i*30+t*200)%360|0},90%,70%)`:(RIP[th]||'#fff'),128+Math.cos(a)*r,yy,2,1)}
    if(f>0&&r>20)ring(g,128,124,r*.6,.22,'#ffffff',1)}
  if(f>0)speedLines(g,t,f)}

window.DYN={player,npc,stage,block,judge,fx,camera,
  _frame:(key,pose,mouth)=>frame(key,key==='npc'?NPC:CH[key],pose,mouth),_poses:POSES,_nposes:NPOSES,
  _reset:()=>{parts=[];Object.assign(ps,{rj:0,pj:0,jk:null,landT:-9,vUntil:-9,beatN:0,pph:0,hist:[],air:0});shake.t0=-9}};
})();
