// baseball_art.js — 「말의 타석」 도트 그림 (도트 아티스트 · 12-02 시안)
// 계약: window.BB. 무대 논리 해상도 130×160. 그리는 쪽은 ctx.setTransform(S,0,0,S,0,0) (S = 정수배, 390 폭이면 3)
//       + imageSmoothingEnabled=false 로 두고 논리 좌표로 부른다. 글자(공·전광판)만 벡터라 확대해도 선명하다.
// 그리는 순서 권장: drawStage → fxDraw(섬광·폭죽은 캐릭터 뒤) → pitcher → batter → ball. 화면 흔들림은 shake(t) 로 전체를 옮긴다.
// 모든 움직임은 넘겨받은 phase·t·beat 의 순수 함수다(무작위도 시드 고정) → 시계를 멈추면(히트스톱) 그림도 그대로 멈춘다.
(function(){
'use strict';
const K='#2b1d2e',W=130,H=160;
const SWING_CONTACT=.375;  // swing phase 중 배트가 공에 닿는 순간(sw2 프레임 한가운데)
const LAY={BAT_X:28,BAT_Y:152,PIT_X:114,PIT_Y:134};   // 타자·투수 발 기준점(무대 좌표)
const R=Math.round;
function P(g,c,x,y,w=1,h=1){g.fillStyle=c;g.fillRect(R(x),R(y),w,h)}
function hw(r,dy){const v=r*r-dy*dy;return v<0?-1:Math.floor(Math.sqrt(v)+.35)}
function disc(g,cx,cy,r,c){cx=R(cx);cy=R(cy);const n=Math.floor(r);g.fillStyle=c;
  for(let y=-n;y<=n;y++){const w=hw(r,y);if(w>=0)g.fillRect(cx-w,cy+y,2*w+1,1)}}
function ell(g,cx,cy,rx,ry,c){cx=R(cx);cy=R(cy);const n=Math.floor(ry);g.fillStyle=c;
  for(let y=-n;y<=n;y++){const k=1-(y*y)/(ry*ry);if(k<0)continue;const w=Math.floor(rx*Math.sqrt(k)+.35);g.fillRect(cx-w,cy+y,2*w+1,1)}}
function seg(g,x0,y0,x1,y1,r,c){const n=Math.max(1,Math.ceil(Math.hypot(x1-x0,y1-y0)));for(let i=0;i<=n;i++)disc(g,x0+(x1-x0)*i/n,y0+(y1-y0)*i/n,r,c)}
function hash(i){const x=Math.sin(i*127.1+311.7)*43758.5453;return x-Math.floor(x)}
function rgb(h){h=h.replace('#','');return [0,2,4].map(i=>parseInt(h.slice(i,i+2),16))}
function mix(a,b,k){const A=rgb(a),B=rgb(b);return '#'+A.map((v,i)=>Math.round(v+(B[i]-v)*k).toString(16).padStart(2,'0')).join('')}
const lerp=(a,b,u)=>a+(b-a)*u, frac=v=>v-Math.floor(v), clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
// 3×5 픽셀 글자(전광판 B·S·O 와 가슴 마크)
const GLY={B:['110','101','110','101','110'],S:['011','100','010','001','110'],O:['010','101','101','101','010'],D:['110','101','101','101','110']};
function glyph(g,ch,x,y,c){const G=GLY[ch];if(!G)return;for(let j=0;j<5;j++)for(let i=0;i<3;i++)if(G[j][i]==='1')P(g,c,x+i,y+j)}

// ───────── 팔레트 ─────────
const PAL_B={skin:'#f3c9a0',skinS:'#d9a07a',shirt:'#f6f1e4',shirtS:'#cbbfd0',shirtL:'#ffffff',pipe:'#3f5f8f',belt:'#3f5f8f',
  pants:'#f6f1e4',pantsS:'#cbbfd0',sock:'#3f5f8f',sockS:'#2e3f66',shoe:'#5a3b2b',glove:'#ffffff',gloveS:'#cfd6e6',
  helm:'#d94b4b',helmS:'#a8323a',helmL:'#ff8a7a',wood:'#e2b071',woodS:'#b07a3c',woodL:'#f7d49a',cheek:'#f29a9a',mouth:'#d9473b'};
const PAL_P={skin:'#f0c8a0',skinS:'#d39a78',shirt:'#7a5a9a',shirtS:'#5a3f7a',shirtL:'#9a7aba',pipe:'#f2c94c',belt:'#f2c94c',
  pants:'#ece4f0',pantsS:'#bfb2c9',sock:'#7a5a9a',sockS:'#5a3f7a',shoe:'#4a3428',mitt:'#b0703f',mittS:'#7a4a2a',
  cap:'#5a3f7a',capS:'#3f2b5a',capL:'#8a6aaa',hair:'#f6f6f6',hairS:'#cfcfd8',cheek:'#f2a0a0',mouth:'#d9473b'};
const RIM='#8a7fc4';

// ───────── 부품 ─────────
function smear(g,s){const [cx,cy,rx,ry,a0,a1]=s,n=Math.max(8,Math.ceil(Math.abs(a1-a0)/4));
  for(let i=0;i<=n;i++){const u=i/n,a=(a0+(a1-a0)*u)*Math.PI/180,th=.6+1.4*u;      // 배트 쪽(끝)으로 갈수록 굵게
    disc(g,cx+Math.cos(a)*rx,cy+Math.sin(a)*ry,th,u>.25?'#ffffff':'#fff6c8');
    if(i%2===0)disc(g,cx+Math.cos(a)*rx*.78,cy+Math.sin(a)*ry*.78,.6,'#fff6c8')}}
// [A3 12-03] bend: 배트 끝이 휘는 양(도트, +면 진행 반대쪽 = 시계 방향 수직). 0 이면 예전과 같은 곧은 배트
function bat(g,hx,hy,adeg,len,p,bend){const a=adeg*Math.PI/180,dx=Math.cos(a),dy=Math.sin(a),n=Math.ceil(len),b=bend||0;
  const rr=i=>.9+1.7*Math.pow(i/len,1.4),bx=i=>hx+dx*i-dy*b*Math.pow(i/len,2),by=i=>hy+dy*i+dx*b*Math.pow(i/len,2);
  disc(g,hx-dx*3,hy-dy*3,2.2,K);for(let i=0;i<=n;i++)disc(g,bx(i),by(i),rr(i)+1,K);
  disc(g,hx-dx*3,hy-dy*3,1.2,p.woodS);for(let i=0;i<=n;i++)disc(g,bx(i),by(i),rr(i),p.woodS);
  for(let i=0;i<=n;i++)disc(g,bx(i)-dy*.6,by(i)+dx*-.6,Math.max(.5,rr(i)-.8),p.wood);
  for(let i=R(n*.45);i<n-2;i+=1)P(g,p.woodL,bx(i)-dy*1.4,by(i)-dx*1.4)}
// [A3 12-03] sw2 전용 굵은 번짐: 배트가 지나온 띠(겉 흰 · 안 크림) + 꼬리 속도선. 한 장에 「휙」을 다 담는다
//   front=1: 몸 앞으로 다시 한 번(u≥.5 · 바깥 외곽선 K) — 흰 유니폼 위에서도 띠가 보이게
function smearBold(g,s,front){const [cx,cy,rx,ry,a0,a1]=s,n=Math.max(16,Math.ceil(Math.abs(a1-a0)/3));
  if(front){for(let i=0;i<=n;i++){const u=i/n;if(u<.5)continue;const a=(a0+(a1-a0)*u)*Math.PI/180,th=.8+3.2*u*u;
      disc(g,cx+Math.cos(a)*rx,cy+Math.sin(a)*ry+1,th+1,K)}
    for(let i=0;i<=n;i++){const u=i/n;if(u<.5)continue;const a=(a0+(a1-a0)*u)*Math.PI/180,th=.8+3.2*u*u;
      disc(g,cx+Math.cos(a)*rx,cy+Math.sin(a)*ry,th,u>.8?'#ffffff':'#fff6c8')}return}
  for(let i=0;i<=n;i++){const u=i/n,a=(a0+(a1-a0)*u)*Math.PI/180,th=.8+3.2*u*u;
    disc(g,cx+Math.cos(a)*rx,cy+Math.sin(a)*ry,th+1,u>.55?'#fff6c8':'#fffbe8');
    disc(g,cx+Math.cos(a)*rx,cy+Math.sin(a)*ry,th,'#ffffff');
    if(u>.3)disc(g,cx+Math.cos(a)*rx*.74,cy+Math.sin(a)*ry*.74,.4+1.2*u,'#fff6c8')}
  for(const [k,o] of [[.42,-3],[.6,0],[.78,3]]){const a=(a0+(a1-a0)*k)*Math.PI/180,x=cx+Math.cos(a)*(rx+3),y=cy+Math.sin(a)*(ry+3)+o;
    for(let i=0;i<7;i++)if(i%3!==2)P(g,'#ffffff',x-i,y)}}
function limb(g,pts,r,cU,cL,cS,split){   // 위 색 cU, 아래(손목·발목 쪽) 색 cL, 그림자 cS
  for(let i=0;i<pts.length-1;i++)seg(g,pts[i][0],pts[i][1],pts[i+1][0],pts[i+1][1],r+1,K);
  const [a,b,c]=pts,m=[lerp(b[0],c[0],split),lerp(b[1],c[1],split)];
  seg(g,a[0],a[1],b[0],b[1],r,cS);seg(g,b[0],b[1],m[0],m[1],r,cS);seg(g,m[0],m[1],c[0],c[1],r,mix(cL,K,.25));
  const sh=r>=2?1:0;
  seg(g,a[0]+sh,a[1]-sh,b[0]+sh,b[1]-sh,r-sh,cU);seg(g,b[0]+sh,b[1]-sh,m[0]+sh,m[1]-sh,r-sh,cU);seg(g,m[0]+sh,m[1]-sh,c[0]+sh,c[1]-sh,r-sh,cL)}
function shoe(g,f,kind,p){const [x,y]=f;
  if(kind==='toe'){ell(g,x+1,y+2,3,4,K);ell(g,x+1,y+2,2,3,p.shoe);P(g,'#ffffff',x,y+4,2,1);return}
  if(kind==='up'){ell(g,x+2,y-1,3,5,K);ell(g,x+2,y-1,2,4,p.shoe);P(g,mix(p.shoe,'#ffffff',.5),x+2,y-4,1,6);return}
  ell(g,x+2,y+2,5,3,K);ell(g,x+2,y+2,4,2,p.shoe);P(g,'#ffffff',x-1,y+3,7,1)}
function torso(g,c,rx,ry,p,mark){const [cx0,cy0]=[R(c[0]),R(c[1])],belt=cy0+R(ry*.45);
  ell(g,cx0,cy0,rx+1,ry+1,K);
  for(let y=-Math.floor(ry);y<=Math.floor(ry);y++){const k=1-(y*y)/(ry*ry);if(k<0)continue;const w=Math.floor(rx*Math.sqrt(k)+.35),yy=cy0+y;
    const base=yy<belt?p.shirt:yy<=belt+1?p.belt:p.pants,sh=yy<belt?p.shirtS:yy<=belt+1?mix(p.belt,K,.3):p.pantsS;
    P(g,sh,cx0-w,yy,2*w+1,1);P(g,base,cx0-w+3,yy,Math.max(0,2*w-3),1);
    if(yy<belt&&y<-ry+5&&y>-ry+1&&p.shirtL)P(g,p.shirtL,cx0+w-4,yy,2,1)}
  if(p.pipe&&mark)for(let y=cy0-ry+3;y<belt;y++)P(g,p.pipe,cx0+3,y);
  if(mark)glyph(g,mark,cx0-4,cy0-5,p.pipe)}
function hand(g,h,p,kind){const [x,y]=h;
  if(kind==='mitt'){ell(g,x,y,5,5,K);ell(g,x,y,4,4,p.mittS);ell(g,x+1,y-1,3,3,p.mitt);P(g,p.mittS,x-2,y-1,1,3);return}
  if(kind==='ball'){disc(g,x,y,3,K);disc(g,x,y,2,p.skin);disc(g,x+1,y-2,2,K);disc(g,x+1,y-2,1.2,'#fbf7ee');return}
  disc(g,x,y,3,K);disc(g,x,y,2.2,kind==='glove'?p.gloveS:p.skinS);disc(g,x+.6,y-.6,1.4,kind==='glove'?p.glove:p.skin)}

// ───────── 얼굴 ─────────
function eyesN(g,x,y){P(g,K,x,y,2,4);P(g,'#ffffff',x,y)}
function face(g,cx,cy,e,p,who){
  const ex1=cx+(who==='B'?3:3),ex2=cx+(who==='B'?10:10),ey=cy+(who==='B'?3:2),my=cy+(who==='B'?10:9);
  const cheek=()=>{P(g,p.cheek,cx-1,ey+5,3,1);P(g,p.cheek,cx+12,ey+5,2,1)};
  switch(e){
    case 'normal':eyesN(g,ex1,ey);eyesN(g,ex2,ey);cheek();if(who==='B')P(g,K,cx+7,my,3,1);break;
    case 'focus':P(g,K,ex1-1,ey,2,1);P(g,K,ex1+1,ey+1,2,1);P(g,K,ex2+1,ey,2,1);P(g,K,ex2-1,ey+1,2,1);
      P(g,K,ex1-1,ey+3,4,2);P(g,K,ex2-1,ey+3,4,2);cheek();
      if(who==='B'){P(g,K,cx+5,my-1,6,4);P(g,'#ffffff',cx+6,my,4,2);P(g,K,cx+8,my,1,2)}break;
    case 'shout':P(g,K,ex1-1,ey+2,4,2);P(g,K,ex2-1,ey+2,4,2);cheek();
      P(g,K,cx+5,my-1,7,6);P(g,p.mouth,cx+6,my,5,4);P(g,'#f29a9a',cx+7,my+2,3,2);break;
    case 'joy':for(const x of [ex1-1,ex2-1]){P(g,K,x,ey+3);P(g,K,x+1,ey+2,2,1);P(g,K,x+3,ey+3)}cheek();
      P(g,K,cx+4,my-1,8,6);P(g,p.mouth,cx+5,my,6,4);P(g,'#f29a9a',cx+6,my+2,4,2);break;
    case 'proud':P(g,K,ex1-1,ey+3,4,1);P(g,K,ex1-1,ey+2);P(g,K,ex2-1,ey+3,4,1);P(g,K,ex2+2,ey+2);cheek();
      P(g,K,cx+6,my,5,1);P(g,K,cx+11,my-1);P(g,K,cx+5,my-1);break;
    case 'oops':for(const x of [ex1-1,ex2-1]){P(g,K,x,ey,5,5);P(g,'#ffffff',x+1,ey+1,3,3);P(g,K,x+2,ey+2)}
      P(g,K,cx+7,my,3,3);P(g,p.mouth,cx+8,my+1);break;
    case 'panic':for(const x of [ex1-1,ex2-1]){P(g,K,x,ey-1,5,6);P(g,'#ffffff',x+1,ey,3,4);P(g,K,x+3,ey+1)}
      for(let i=0;i<7;i++)P(g,K,cx+4+i,my+(i%2));break;
    case 'dizzy':for(let i=0;i<7;i++)P(g,K,cx+4+i,my+(i%2));P(g,p.cheek,cx-1,my-2,3,1);P(g,p.cheek,cx+12,my-2,2,1);break;
    case 'shock':for(const x of [ex1-2,ex2-1]){P(g,K,x,ey-2,5,6);P(g,'#ffffff',x+1,ey-1,3,4);P(g,K,x+2,ey+1)}
      P(g,K,cx+6,my+1,6,6);P(g,p.mouth,cx+7,my+2,4,4);break;
    case 'smug':P(g,K,ex1-1,ey+2,4,1);P(g,K,ex1+2,ey+1);P(g,K,ex2-1,ey+2,4,1);P(g,K,ex2+2,ey+1);cheek();break;
    // [A4 12-03] 안 친 스트라이크: 지나간 공(뒤 = 왼쪽 아래)을 눈으로 좇는 얼굴 · 동그란 입 「오?」
    case 'look':for(const x of [ex1-1,ex2-1]){P(g,K,x,ey,4,5);P(g,'#ffffff',x+1,ey+1,2,3);P(g,K,x,ey+2,2,2)}
      P(g,p.cheek,cx-1,ey+6,3,1);P(g,K,cx+7,my,3,3);P(g,p.mouth,cx+8,my+1);break;
    case 'closed':P(g,K,ex1-1,ey+3,3,1);P(g,K,ex2-1,ey+3,3,1);cheek();if(who==='B')P(g,K,cx+7,my,3,1);break;
  }}
function headB(g,c,r,e,p,gear){const [cx,cy]=[R(c[0]),R(c[1])];
  disc(g,cx,cy,r+1,K);disc(g,cx,cy,r,p.skinS);disc(g,cx+1,cy-1,r-1.2,p.skin);
  disc(g,cx-5,cy+3,3,K);disc(g,cx-5,cy+3,2,p.skinS);           // 귀
  face(g,cx,cy,e,p,'B');
  if(gear==='none')return;
  const oy=gear==='askew'?6:0,ox=gear==='askew'?2:0,hx=cx+ox,hy=cy+oy;     // askew = 헬멧이 눈까지 흘러내림
  for(let y=-r-3;y<=1;y++){const w=hw(r+3,y);if(w>=0)P(g,K,hx-w,hy+y,2*w+1,1)}
  for(let y=-r-2;y<=0;y++){const w=hw(r+2,y);if(w<0)continue;P(g,p.helmS,hx-w,hy+y,2*w+1,1);P(g,p.helm,hx-w+4,hy+y,Math.max(0,2*w-4),1)}
  P(g,K,hx+r-3,hy-2,13,4);P(g,p.helmS,hx+r-2,hy-1,11,2);P(g,p.helm,hx+r-2,hy-1,11,1);   // 챙
  disc(g,hx-5,hy+2,6,K);disc(g,hx-5,hy+2,5,p.helmS);disc(g,hx-4,hy+1,3.5,p.helm);       // 귀덮개
  P(g,p.helmL,hx+3,hy-r,5,2);P(g,p.helmL,hx+8,hy-r+2,2,2);
  glyph(g,'D',hx+1,hy-r+5,'#ffffff')}
function headP(g,c,r,e,p,cap){const [cx,cy]=[R(c[0]),R(c[1])];
  ell(g,cx-10,cy+2,4,5,K);ell(g,cx-10,cy+2,3,4,p.hairS);P(g,p.hair,cx-11,cy,2,3);     // 뒷머리(흰)
  disc(g,cx,cy,r+1,K);disc(g,cx,cy,r,p.skinS);disc(g,cx+1,cy-1,r-1.2,p.skin);
  ell(g,cx-9,cy+3,3,4,K);ell(g,cx-9,cy+3,2,3,p.hair);                                 // 옆머리
  disc(g,cx-3,cy+3,3,K);disc(g,cx-3,cy+3,2,p.skinS);                                  // 귀
  // 눈썹(흰 덥수룩) · 코 · 콧수염
  const bh=e==='shock'?-4:e==='focus'||e==='shout'?0:-1;
  for(const x of [cx+2,cx+9]){P(g,p.hair,x-1,cy+bh,5,1);P(g,p.hair,x,cy+bh-1,3,1);P(g,p.hairS,x-1,cy+bh+1,5,1)}
  face(g,cx,cy,e,p,'P');
  disc(g,cx+12,cy+5,3,K);disc(g,cx+12,cy+5,2,p.skinS);P(g,p.skin,cx+12,cy+4,2,1);
  ell(g,cx+8,cy+8,6,3,K);ell(g,cx+8,cy+8,5,2,p.hairS);P(g,p.hair,cx+5,cy+7,7,1);
  if(cap){for(let y=-r-2;y<=-2;y++){const w=hw(r+2,y);if(w>=0)P(g,K,cx-w,cy+y,2*w+1,1)}
    for(let y=-r-1;y<=-3;y++){const w=hw(r+1,y);if(w<0)continue;P(g,p.capS,cx-w,cy+y,2*w+1,1);P(g,p.cap,cx-w+3,cy+y,Math.max(0,2*w-3),1)}
    P(g,K,cx+r-4,cy-5,12,4);P(g,p.capS,cx+r-3,cy-4,10,2);P(g,p.capL,cx+2,cy-r,4,1);
    P(g,K,cx+1,cy-9,4,4);P(g,p.pipe,cx+2,cy-8,2,2)}
  else{P(g,'#ffffff',cx+3,cy-r+2,3,1);P(g,'#ffffff',cx+6,cy-r+3);                    // 대머리 반짝 + 머리카락 세 가닥
    for(const [x,h] of [[-2,3],[1,4],[4,3]]){P(g,K,cx+x,cy-r-h,1,h);P(g,K,cx+x+1,cy-r-h)}}}

// ───────── 프레임 표(설계 좌표: 타자 땅 y=92 · 투수 땅 y=80 · 몸 가운데 x=40) ─────────
const BF={
 idleA:{legB:[[36,70],[31,80],[29,86]],legF:[[44,70],[49,80],[51,86]],torso:[40,61],head:[41,36],
   armB:[[33,54],[25,60],[27,52]],armF:[[46,54],[37,62],[29,53]],bat:{h:[28,52],a:-115},face:'normal'},
 idleB:{legB:[[36,73],[29,81],[29,86]],legF:[[44,73],[51,81],[51,86]],torso:[40,64],head:[41,39],
   armB:[[33,57],[25,63],[27,55]],armF:[[46,57],[37,65],[29,56]],bat:{h:[28,55],a:-118},face:'normal'},
 take:{legB:[[35,70],[30,80],[28,86]],legF:[[43,70],[52,73],[50,82],'toe'],torso:[38,61],head:[39,36],
   armB:[[31,54],[22,57],[24,48]],armF:[[44,54],[33,58],[25,49]],bat:{h:[25,49],a:-125},face:'focus'},
 // [A5 12-03] 테이크백 까딱 2장: take(−125°) ↔ takeB(−119°) 를 반 박마다. 몸은 같고 배트만 ±3°
 takeB:{legB:[[35,70],[30,80],[28,86]],legF:[[43,70],[52,73],[50,82],'toe'],torso:[38,61],head:[39,36],
   armB:[[31,54],[22,57],[24,48]],armF:[[44,54],[33,58],[25,49]],bat:{h:[25,49],a:-119},face:'focus'},
 sw1:{legB:[[36,70],[31,80],[28,86]],legF:[[45,70],[55,79],[60,86]],torso:[42,61],head:[44,36],
   armB:[[35,55],[30,62],[33,61]],armF:[[48,55],[42,63],[34,61]],bat:{h:[33,61],a:180},face:'focus',
   smear:[40,61,34,8,-125,-180]},
 sw2:{legB:[[37,70],[36,80],[30,86],'toe'],legF:[[46,70],[55,79],[60,86]],torso:[43,61],rx:11,head:[46,36],
   armB:[[36,55],[43,62],[50,64]],armF:[[50,55],[53,60],[51,64]],bat:{h:[51,64],a:0,front:1,bend:4},face:'shout',
   smear:[44,64,32,9,180,8],smearBold:1},   // [A3 12-03] 히트스톱 동안 멈춰 보이는 한 장 → 굵은 번짐 + 배트 휨 4도트
 sw3:{legB:[[38,70],[38,80],[32,86],'toe'],legF:[[47,70],[55,79],[60,86]],torso:[44,61],rx:11,head:[47,36],
   armB:[[37,55],[47,56],[54,50]],armF:[[50,55],[56,54],[55,49]],bat:{h:[55,49],a:-60,front:1},face:'shout',
   smear:[50,58,30,30,2,-58]},
 sw4:{legB:[[39,70],[40,80],[34,85],'toe'],legF:[[47,70],[55,79],[60,86]],torso:[45,61],head:[48,36],
   armB:[[38,55],[48,52],[52,44]],armF:[[51,55],[54,50],[53,43]],bat:{h:[53,44],a:160},face:'focus',
   smear:[48,48,28,24,-62,-195]},
 follow:{legB:[[39,70],[40,80],[34,85],'toe'],legF:[[47,70],[55,79],[60,86]],torso:[45,61],head:[48,36],
   armB:[[38,55],[48,52],[52,44]],armF:[[51,55],[54,50],[53,43]],bat:{h:[53,44],a:160},face:'proud'},
 wh1:{legB:[[40,70],[42,80],[36,85],'toe'],legF:[[47,70],[57,75],[62,80],'up'],torso:[46,62],head:[50,38],
   armB:[[40,56],[48,60],[44,66]],armF:[[52,56],[51,63],[45,66]],bat:{h:[45,66],a:150},face:'oops',
   smear:[44,60,36,14,10,-320]},
 wh2:{legB:[[37,72],[33,80],[30,86]],legF:[[43,72],[52,70],[58,73],'up'],torso:[35,63],head:[30,40],
   armB:[[29,56],[20,50],[16,42]],armF:[[41,55],[48,45],[51,37]],bat:{h:[16,42],a:-65},face:'panic'},
 wh3:{legB:[[38,84],[48,87],[56,86]],legF:[[44,83],[52,76],[60,78],'up'],torso:[37,76],head:[34,53],gear:'askew',
   armB:[[31,70],[25,79],[23,87]],armF:[[43,70],[50,75],[51,80]],bat:{h:[64,89],a:2,front:1,loose:1},face:'dizzy'},
 hr1:{legB:[[37,70],[34,80],[31,86]],legF:[[44,70],[49,80],[52,86]],torso:[40,61],head:[41,36],
   armB:[[34,55],[30,63],[33,68]],armF:[[46,55],[54,46],[60,38]],face:'proud'},
 hr2a:{legB:[[37,70],[35,79],[35,84],'toe'],legF:[[43,70],[46,79],[46,84],'toe'],torso:[40,61],head:[40,36],
   armB:[[33,53],[27,44],[24,34]],armF:[[47,53],[53,44],[56,34]],face:'joy'},
 hr2b:{legB:[[36,71],[31,80],[29,86]],legF:[[44,71],[49,80],[51,86]],torso:[40,62],head:[40,37],
   armB:[[33,55],[25,52],[27,44]],armF:[[47,55],[55,52],[53,44]],face:'joy'},
 bow:{legB:[[38,70],[37,80],[36,86]],legF:[[42,70],[43,80],[44,86]],torso:[43,62],rx:9,head:[52,52],
   armB:[[37,57],[32,62],[30,62]],armF:[[47,58],[48,66],[47,72]],bat:{h:[30,62],a:100},face:'closed'},
};
const PF={
 idleA:{legB:[[36,64],[34,70],[33,74]],legF:[[44,64],[47,70],[48,74]],torso:[40,54],head:[42,33],
   armB:[[31,48],[30,56],[40,58]],armF:[[49,48],[53,54],[47,58]],face:'normal'},
 idleB:{legB:[[36,66],[32,71],[33,74]],legF:[[44,66],[49,71],[48,74]],torso:[40,56],head:[42,35],
   armB:[[31,50],[30,58],[40,60]],armF:[[49,50],[53,56],[47,60]],face:'normal'},
 wu1:{legB:[[36,64],[34,70],[33,74]],legF:[[44,64],[47,70],[48,74]],torso:[40,54],head:[41,33],
   armB:[[31,47],[27,34],[37,17]],armF:[[49,47],[53,34],[44,17]],face:'focus'},
 wu2:{legB:[[36,64],[37,70],[37,74]],legF:[[44,64],[55,55],[53,66],'toe'],torso:[38,54],head:[39,33],
   armB:[[30,48],[32,56],[42,52]],armF:[[47,48],[51,54],[45,52]],face:'focus'},
 wu3:{legB:[[35,64],[30,70],[28,74]],legF:[[45,64],[55,68],[61,74]],torso:[40,55],head:[42,34],
   armB:[[32,48],[22,46],[12,40],'ball'],armF:[[49,48],[58,46],[64,44]],face:'focus'},
 throw:{legB:[[37,66],[28,72],[20,74],'toe'],legF:[[47,66],[57,70],[63,74]],torso:[46,57],head:[51,37],
   armB:[[42,50],[54,36],[66,40]],armF:[[52,50],[51,58],[45,56]],face:'shout'},
 after:{legB:[[42,66],[30,62],[20,57],'up'],legF:[[50,66],[56,71],[60,74]],torso:[50,60],head:[58,42],
   armB:[[46,54],[56,64],[54,74]],armF:[[56,54],[53,61],[47,59]],face:'focus'},
 shockA:{legB:[[36,64],[28,69],[24,72]],legF:[[44,64],[52,69],[56,72]],torso:[40,54],head:[40,33],cap:0,
   armB:[[31,48],[22,40],[20,30]],armF:[[49,48],[58,40],[60,30]],face:'shock'},
 shockB:{legB:[[36,64],[28,69],[24,72]],legF:[[44,64],[52,69],[56,72]],torso:[40,54],head:[40,32],cap:0,
   armB:[[31,48],[20,46],[14,40]],armF:[[49,48],[60,46],[66,40]],face:'shock'},
 shrugA:{legB:[[36,64],[34,70],[33,74]],legF:[[44,64],[47,70],[48,74]],torso:[40,54],head:[42,36],
   armB:[[30,47],[22,52],[17,44]],armF:[[50,47],[58,52],[63,44]],face:'smug'},
 shrugB:{legB:[[36,64],[34,70],[33,74]],legF:[[44,64],[47,70],[48,74]],torso:[40,55],head:[42,34],
   armB:[[30,48],[22,55],[18,49]],armF:[[50,48],[58,55],[62,49]],face:'smug'},
 bow:{legB:[[38,64],[38,70],[38,74]],legF:[[42,64],[43,70],[44,74]],torso:[44,56],head:[53,44],cap:0,
   armB:[[38,50],[40,58],[42,64]],armF:[[48,50],[51,57],[52,61],'cap'],face:'closed'},
};

// 몸 그리기(설계 좌표 그대로)
function drawBatterF(g,F,p,face){
  if(F.smear)(F.smearBold?smearBold:smear)(g,F.smear);
  if(F.bat&&!F.bat.front)bat(g,F.bat.h[0],F.bat.h[1],F.bat.a,30,p,F.bat.bend);
  const far=Object.assign({},p,{shirt:p.shirtS,pants:p.pantsS,sock:p.sockS,skin:p.skinS});
  limb(g,F.armB.slice(0,3),2,far.shirt,far.skin,mix(p.shirtS,K,.2),.15);hand(g,F.armB[2],p,'glove');
  limb(g,F.legB.slice(0,3),2.5,far.pants,far.sock,mix(p.pantsS,K,.2),.35);shoe(g,F.legB[2],F.legB[3],p);
  limb(g,F.legF.slice(0,3),2.5,p.pants,p.sock,p.pantsS,.35);shoe(g,F.legF[2],F.legF[3],p);
  torso(g,F.torso,F.rx||10,10,p,'D');
  if(F.smearBold)smearBold(g,F.smear,1);
  headB(g,F.head,16,face||F.face,p,F.gear||'helmet');
  limb(g,F.armF.slice(0,3),2,p.shirt,p.skin,p.shirtS,.15);hand(g,F.armF[2],p,'glove');
  if(F.bat&&F.bat.front){bat(g,F.bat.h[0],F.bat.h[1],F.bat.a,30,p,F.bat.bend);
    if(!F.bat.loose){hand(g,F.armB[2],p,'glove');hand(g,F.armF[2],p,'glove')}}}
function drawCap(g,x,y,p,rot){g.save();g.translate(R(x),R(y));if(rot)g.rotate(rot*Math.PI/2);
  for(let yy=-7;yy<=0;yy++){const w=hw(8,yy);if(w>=0)P(g,K,-w,yy,2*w+1,1)}
  for(let yy=-6;yy<=-1;yy++){const w=hw(7,yy);if(w>=0){P(g,p.capS,-w,yy,2*w+1,1);P(g,p.cap,-w+2,yy,Math.max(0,2*w-2),1)}}
  P(g,K,4,-2,9,3);P(g,p.capS,5,-1,7,1);P(g,K,-1,-5,4,4);P(g,p.pipe,0,-4,2,2);g.restore()}
function drawPitcherF(g,F,p,face){
  const far=Object.assign({},p,{shirt:p.shirtS,pants:p.pantsS,sock:p.sockS,skin:p.skinS});
  limb(g,F.armB.slice(0,3),2,far.shirt,far.skin,mix(p.shirtS,K,.25),.1);
  limb(g,F.legB.slice(0,3),3,far.pants,far.sock,mix(p.pantsS,K,.2),.4);shoe(g,F.legB[2],F.legB[3],p);
  limb(g,F.legF.slice(0,3),3,p.pants,p.sock,p.pantsS,.4);shoe(g,F.legF[2],F.legF[3],p);
  torso(g,F.torso,12,11,p,null);
  // 배 앞 단추줄 + 등번호 대신 가슴 줄무늬
  P(g,p.pipe,R(F.torso[0])+4,R(F.torso[1])-9,1,12);
  hand(g,F.armB[2],p,F.armB[3]==='ball'?'ball':'skin');
  headP(g,F.head,13,face||F.face,p,F.cap!==0);
  limb(g,F.armF.slice(0,3),2,p.shirt,p.skin,p.shirtS,.1);
  if(F.armF[3]==='cap')drawCap(g,F.armF[2][0]+1,F.armF[2][1]+2,p,0);else hand(g,F.armF[2],p,'mitt')}

// ───────── 프레임 캐시 ─────────
const OX=6,OY=6,cache=new Map(),tints=new WeakMap();
function frameCv(who,name,face,pal){const ck=who+name+'|'+(face||'')+'|'+(pal===PAL_B||pal===PAL_P?'':JSON.stringify(pal));
  let cv=cache.get(ck);if(cv)return cv;cv=document.createElement('canvas');
  cv.width=who==='B'?110:84;cv.height=who==='B'?100:90;const x=cv.getContext('2d');x.translate(OX,OY);
  if(who==='B')drawBatterF(x,BF[name],pal,face);else drawPitcherF(x,PF[name],pal,face);cache.set(ck,cv);return cv}
function tint(cv,col){let m=tints.get(cv);if(!m){m=new Map();tints.set(cv,m)}let t=m.get(col);if(t)return t;
  t=document.createElement('canvas');t.width=cv.width;t.height=cv.height;const x=t.getContext('2d');
  x.drawImage(cv,0,0);x.globalCompositeOperation='source-in';x.fillStyle=col;x.fillRect(0,0,t.width,t.height);m.set(col,t);return t}
// 설계 좌표계로 옮겨 그린다: 발 기준점(X,Y) · 투수는 좌우 반전(왼쪽을 본다)
function local(g,X,Y,mirror,ground,fn){g.save();g.imageSmoothingEnabled=false;g.translate(R(X),R(Y));if(mirror)g.scale(-1,1);g.translate(-40,-ground);fn(g);g.restore()}
function put(g,cv,rim){g.imageSmoothingEnabled=false;
  if(rim){const t=tint(cv,RIM);for(const [u,v] of [[1,0],[-1,0],[0,-1]])g.drawImage(t,-OX+u,-OY+v)}
  g.drawImage(cv,-OX,-OY)}
function shadowAt(g,x,y,w){P(g,'rgba(43,29,46,.28)',x-w/2,y-1,w,2);P(g,'rgba(43,29,46,.28)',x-w/2+2,y+1,w-4,1)}
function sparkle(g,x,y,s,c){P(g,c,x-s,y,2*s+1,1);P(g,c,x,y-s,1,2*s+1);P(g,'#ffffff',x,y)}

// ───────── 타자 ─────────
// state: idle · takeback · swing · follow · whiff · homer · bow · look(12-03 안 친 스트라이크 700ms)   phase: 0~1(그 상태 안 진행)
// opt: {beat: 박 위상 0~1(idle 들썩) · theme · x · y · pal}
// [A5 12-03] takeback 은 beat(박 위상)의 반 박마다 take ↔ takeB · [A4] look = idle 몸 + 'look' 얼굴 + 「?」(batter 에서)
function batterFrame(state,phase,beat){phase=clamp(phase||0,0,1);
  switch(state){
    case 'takeback':return frac(beat||0)<.5?'take':'takeB';
    case 'swing':return ['sw1','sw2','sw3','sw4'][Math.min(3,Math.floor(phase*4))];
    case 'follow':return 'follow';
    case 'whiff':return phase<.18?'wh1':phase<.42?'wh2':'wh3';
    case 'homer':if(phase<.3)return 'hr1';return Math.abs(Math.sin((phase-.3)/.7*Math.PI*3))>.45?'hr2a':'hr2b';
    case 'bow':return 'bow';
    default:return (beat||0)<.3?'idleB':'idleA';}}
function batter(g,state,phase,opt){opt=opt||{};phase=clamp(phase||0,0,1);
  const name=batterFrame(state,phase,opt.beat),X=opt.x!=null?opt.x:LAY.BAT_X,Y=opt.y!=null?opt.y:LAY.BAT_Y;
  const pal=opt.pal||PAL_B,cv=frameCv('B',name,state==='look'?'look':null,pal);
  let dy=0;if(name==='hr2a')dy=-R(6*Math.abs(Math.sin((phase-.3)/.7*Math.PI*3)));
  shadowAt(g,X+(name==='wh3'?12:4),Y,name==='wh3'?40:30);
  local(g,X,Y+dy,false,92,g=>{put(g,cv,!!opt.rim);
    if(name==='wh2'){P(g,K,24,26,4,5);P(g,'#9be7ff',25,27,2,3);P(g,K,58,30,4,5);P(g,'#9be7ff',59,31,2,3)}
    if(name==='wh3'){for(let i=0;i<3;i++){const a=phase*14+i*2.094;sparkle(g,R(36+Math.cos(a)*14),R(30+Math.sin(a)*4),i===1?2:1,i%2?'#ffffff':'#ffe066')}}
    if(state==='look'){   // [A4 12-03] 「?」 말풍선 14×11 · 앞 80ms(700ms 중 phase .115) 동안 6×5 → 10×8 → 14×11 로 커짐
      const sz=phase<.04?[6,5]:phase<.115?[10,8]:[14,11],w=sz[0],h=sz[1],bx=31-(w>>1),by=17-h;
      P(g,K,bx+1,by,w-2,h);P(g,K,bx,by+1,w,h-2);P(g,'#ffffff',bx+1,by+1,w-2,h-2);
      P(g,K,bx+w-5,by+h,3,2);P(g,'#ffffff',bx+w-4,by+h-1,1,2);P(g,K,bx+w-4,by+h+2,1,1);            // 꼬리(머리 쪽)
      if(w===14){const qx=bx+5,qy=by+2,Q='#5a3f7a';                                                   // 「?」 4×7 · 짙은 보라
        P(g,Q,qx+1,qy,2,1);P(g,Q,qx,qy+1,1,1);P(g,Q,qx+3,qy+1,1,2);P(g,Q,qx+2,qy+3,1,1);P(g,Q,qx+1,qy+4,1,1);P(g,Q,qx+1,qy+6,1,1)}
      else if(w===10)P(g,'#5a3f7a',bx+4,by+3,2,2);
      if(phase>.115){const k=Math.floor(phase*14)%2;P(g,K,19,27+k,3,4);P(g,'#9be7ff',20,28+k,1,2)}}   // 땀 한 방울(뒤통수 쪽)
    if(state==='homer'){const q=phase,bx=60-80*q,by=38-120*q+95*q*q;   // 배트 던지기(빙글빙글)
      if(by<100)bat(g,bx,by,-60+q*1080,30,pal)}});
  return {frame:name}}

// ───────── 투수 ─────────
// state: idle · windup · throw · after · shock · shrug · bow   opt: {beat · talk(입 벌림+소리 물결) · t(물결용 시계) · theme · x · y}
function pitcherFrame(state,phase,beat){phase=clamp(phase||0,0,1);
  switch(state){
    case 'windup':return phase<.34?'wu1':phase<.67?'wu2':'wu3';
    case 'throw':return 'throw';
    case 'after':return 'after';
    case 'shock':return Math.floor(phase*8)%2?'shockB':'shockA';
    case 'shrug':return Math.floor(phase*4)%2?'shrugB':'shrugA';
    case 'bow':return 'bow';
    default:return (beat||0)<.3?'idleB':'idleA';}}
function pitcher(g,state,phase,opt){opt=opt||{};phase=clamp(phase||0,0,1);
  const name=pitcherFrame(state,phase,opt.beat),X=opt.x!=null?opt.x:LAY.PIT_X,Y=opt.y!=null?opt.y:LAY.PIT_Y;
  const talk=!!opt.talk&&!/^shock|^shrug|^bow/.test(name),cv=frameCv('P',name,talk?'shout':null,opt.pal||PAL_P),pal=opt.pal||PAL_P;
  let dy=0;if(state==='shock')dy=-R(5*Math.sin(Math.min(1,phase*2)*Math.PI));
  shadowAt(g,X,Y,30);
  local(g,X,Y+dy,true,80,g=>{put(g,cv,!!opt.rim);const F=PF[name];
    if(talk){const f=Math.floor((opt.t||0)*8)%2,hx=F.head[0]+20+f,hy=F.head[1]+8;          // 소리 물결 「))」
      for(let k=0;k<2;k++){const x=hx+k*4;P(g,K,x-1,hy-4,3,9);P(g,'#fff4e0',x,hy-3,1,1);P(g,'#fff4e0',x+1,hy-2,1,5);P(g,'#fff4e0',x,hy+2,1,1)}}
    if(state==='shock'){const q=phase,cx=F.head[0]-6-30*q,cy=F.head[1]-16-50*q+70*q*q;drawCap(g,cx,cy,pal,Math.floor(q*10)%4);
      P(g,K,F.head[0]+16,F.head[1]-8,4,5);P(g,'#9be7ff',F.head[0]+17,F.head[1]-7,2,3)}
    if(state==='shrug'&&name==='shrugA'){P(g,'#ffffff',F.head[0]+16,F.head[1]+4,3,1);P(g,'#ffffff',F.head[0]+17,F.head[1]+6,3,1)}});
  return {frame:name}}

// ───────── 공 ─────────
// 기준점: 투구 손(릴리스) → 배트 스윗스폿(컨택트). 프레임 표에서 계산한다.
const RELEASE={x:LAY.PIT_X-(PF.throw.armB[2][0]-40),y:LAY.PIT_Y-(80-PF.throw.armB[2][1])};
const CONTACT={x:LAY.BAT_X+(BF.sw2.bat.h[0]+22-40),y:LAY.BAT_Y-(92-BF.sw2.bat.h[1])};
// [A2 12-03] opt.arc = 포물선 꼭짓점 높이(도트, u=0.5) · 기본 30. 바깥에서 −arc·sin(πu) 를 따로 더하지 말 것(두 번 뜬다)
//            vy 는 이제 궤적 접선(꼬리 방향이 포물선을 따른다)
function pitchPath(kind,u,opt){const a=RELEASE,b=CONTACT,dx=b.x-a.x,dy=b.y-a.y,arc=opt&&opt.arc!=null?opt.arc:30;let x,y,spin,vy=dy;
  if(u<=1){const s=Math.sin(Math.PI*u);vy=dy-arc*Math.PI*Math.cos(Math.PI*u);
    if(kind==='change'){x=a.x+dx*u+1.5*Math.sin(u*Math.PI*6);y=a.y+dy*u-arc*s+1.5*Math.sin(u*Math.PI*8);spin=u*2.5}
    else{x=a.x+dx*u;y=a.y+dy*u-arc*s;spin=u*14}}
  else{const v=u-1;x=b.x+dx*1.6*v;y=b.y+dy*.35*v;spin=u*(kind==='change'?2.5:14)}
  const r=5+4*clamp(u,0,1);return {x,y,r,spin,vx:dx,vy,trail:kind==='change'?'flutter':'speed'}}
function hitPath(kind,u){const b=CONTACT;let x,y,r,vx,vy;
  if(kind==='homer'){x=b.x+46*u;y=b.y-166*u+44*u*u;r=9-6.5*u;vx=46;vy=-166+88*u}
  else if(kind==='foul'){x=b.x-90*u;y=b.y-150*u+50*u*u;r=9-3*u;vx=-90;vy=-150+100*u}
  else{x=b.x+80*u;y=b.y-30*u+22*u*u;r=9-2*u;vx=80;vy=-30+44*u}
  return {x,y,r,spin:u*24,vx,vy,trail:'streak'}}
function ball(g,x,y,label,kind,opt){opt=opt||{};const r=Math.max(2,R(opt.r||9)),spin=opt.spin||0;x=R(x);y=R(y);
  const L=Math.hypot(opt.vx||0,opt.vy||0)||1,ux=-(opt.vx||0)/L,uy=-(opt.vy||0)/L;   // 꼬리 방향(진행 반대)
  if(opt.trail==='speed'||opt.trail==='streak'){const col=opt.trail==='streak'?'#fff6a0':'#ffffff';
    for(const o of [-r*.55,0,r*.55]){const sx=x+ux*(r+2)-uy*o,sy=y+uy*(r+2)+ux*o,len=r*(o?1:1.6);
      for(let i=0;i<len;i+=1)if(i%3!==2)P(g,col,sx+ux*i,sy+uy*i,opt.trail==='streak'?2:1,opt.trail==='streak'?2:1)}}
  if(opt.trail==='flutter')for(let i=1;i<=3;i++){const s=Math.sin(spin*3+i)*2;P(g,'#ffffff',x+ux*(r+i*4)-uy*s,y+uy*(r+i*4)+ux*s,2,2)}
  disc(g,x,y,r+1,K);disc(g,x,y,r,'#d8d0c8');disc(g,x-1,y-1,r-1,'#fbf7ee');P(g,'#ffffff',x-R(r*.55),y-R(r*.55),2,2);
  // 실밥: 테두리 가까이 두 줄(가운데 글자를 비운다) · 회전하면 좌우로 흐른다
  const sh=Math.sin(spin)*r*.35;
  for(const s of [-1,1]){const cx=x+s*r*1.35+sh,rad=r*.95;
    for(let k=-6;k<=6;k++){const a=(s>0?Math.PI:0)+k*.12,px=cx+Math.cos(a)*rad,py=y+Math.sin(a)*rad;
      if(Math.hypot(px-x,py-y)<r-1)P(g,(k&1)?'#d94b4b':'#a8323a',px,py)}}
  if(kind==='change'){P(g,'#ff8ad8',x-r-1,y-r+1,2,1)}
  if(label){const s=String(label),n=[...s].length,lines=n>3?[[...s].slice(0,Math.ceil(n/2)).join(''),[...s].slice(Math.ceil(n/2)).join('')]:[s];
    const mx=Math.max(...lines.map(l=>[...l].length)),fs=Math.min(r*1.05,(2*r*.86)/mx,(2*r*.9)/lines.length);
    g.save();g.font=`900 ${fs.toFixed(2)}px "Hiragino Sans","Noto Sans CJK JP","Noto Sans JP","Yu Gothic","Malgun Gothic",sans-serif`;
    g.textAlign='center';g.textBaseline='middle';g.fillStyle=K;
    lines.forEach((l,i)=>g.fillText(l,x+.5,y+.5+(i-(lines.length-1)/2)*fs*1.02));g.restore()}}

// ───────── 효과(시계 t 의 순수 함수) ─────────
let FX=[];
function fx(kind,x,y,t0,opt){FX.push({kind,x,y,t0,seed:(opt&&opt.seed)||FX.length+1,opt:opt||{}});return FX.length}
const DUR={whack:.42,dust:.45,mitt:.32,fireworks:2.6,twinkle:.6,ding:.35};
const starC=new Map();
function starCv(Ro,Ri,n,rot,c1,c2){const ck=[Ro,Ri,n,rot,c1,c2].join();let cv=starC.get(ck);if(cv)return cv;
  const S=2*Ro+3;cv=document.createElement('canvas');cv.width=cv.height=S;const x=cv.getContext('2d'),c=Ro+1;
  const lim=(a,r0)=>{const t=frac((a+rot)/(2*Math.PI)*n),k=Math.abs(t-.5)*2;return r0*.42+(r0-r0*.42)*k*k};
  for(let j=0;j<S;j++)for(let i=0;i<S;i++){const dx=i-c+.5,dy=j-c+.5,d=Math.hypot(dx,dy),a=Math.atan2(dy,dx);
    if(d<=lim(a,Ro)+.5){x.fillStyle=d<=lim(a,Ro)-1.5?(d<=lim(a,Ri)?c2:c1):K;x.fillRect(i,j,1,1)}}
  starC.set(ck,cv);return cv}
function drawFx(g,e,age){const {x,y}=e,a=age/DUR[e.kind];
  switch(e.kind){
    case 'whack':{   // 「딱」: 화면 1/3 크기 섬광 별 → 줄며 빛살·고리
      if(age<.05){g.save();g.globalAlpha=.4;g.fillStyle='#ffffff';g.fillRect(-6,-6,W+12,H+12);g.restore()}
      const s=age<.07?1:Math.max(0,1-(age-.07)/.3),Ro=Math.max(3,R(23*s)),rot=age<.07?0:Math.PI/8;
      if(s>0){const cv=starCv(Ro,Math.max(2,R(Ro*.62)),8,rot,'#ffe066','#ffffff');g.drawImage(cv,R(x-Ro-1),R(y-Ro-1))}
      const rr=8+46*Math.sqrt(a);for(let i=0;i<28;i++){if((i+R(age*30))%2)continue;const t=i/28*6.283;P(g,'#fff6a0',x+Math.cos(t)*rr,y+Math.sin(t)*rr,2,2)}
      for(let i=0;i<8;i++){const t=i*Math.PI/4+Math.PI/8,r0=14+50*a,r1=r0+10*(1-a);
        seg(g,x+Math.cos(t)*r0,y+Math.sin(t)*r0,x+Math.cos(t)*r1,y+Math.sin(t)*r1,.6,i%2?'#ffffff':'#ffe066')}break}
    case 'dust':for(let i=0;i<6;i++){const s=i%2?1:-1,d=(3+22*a)*(1+i*.15),rr=1+3.5*a;
      const cx=x+s*d,cy=y-1-R(4*a*(i%3));if(a>.55&&(i+R(age*20))%2)continue;disc(g,cx,cy,rr,'#f4e6cc')}break;
    case 'mitt':{const rr=3+9*Math.min(1,a*3);for(let i=0;i<8;i++){const t=i*Math.PI/4,r1=i%2?rr*.6:rr;
      seg(g,x,y,x+Math.cos(t)*r1,y+Math.sin(t)*r1,.6,i%2?'#ffffff':'#e7a0b4')}disc(g,x,y,R(rr*.35),'#ffffff');break}
    case 'twinkle':{const s=R(5*Math.sin(Math.PI*a));if(s>0){sparkle(g,x,y,s,'#ffe066');sparkle(g,x,y,Math.max(1,s-2),'#ffffff')}break}
    case 'ding':{const rr=4+14*a;for(let i=0;i<16;i++){if(i%2)continue;const t=i/16*6.283;P(g,'#9be7ff',x+Math.cos(t)*rr,y+Math.sin(t)*rr*.6,2,1)}break}
    case 'fireworks':{const pal=[['#ff8ad8','#ffffff'],['#ffe066','#ff9a4a'],['#7cf0ff','#ffffff'],['#9bffb0','#ffe066'],['#ff6a6a','#ffe066']];
      for(let b=0;b<5;b++){const d=b*.3,bx=e.x+8+hash(e.seed*13+b)*34,by=e.y+8+hash(e.seed*7+b+9)*22,q=age-d;
        if(q<-.3||q>1.4)continue;
        if(q<0){P(g,'#fff6a0',bx,lerp(72,by,(q+.3)/.3),1,2);continue}
        const C=pal[(b+e.seed)%5];
        for(let k=0;k<16;k++){const t=k/16*6.283+hash(b*31+k)*.3,sp=15+hash(b*17+k)*6,px=bx+Math.cos(t)*sp*q,py=by+Math.sin(t)*sp*q+16*q*q;
          if(q>.9&&(k+R(age*24))%2)continue;const s=q<.5?2:1;P(g,k%2?C[0]:C[1],px,py,s,s);if(q<.6)P(g,C[0],px-Math.cos(t)*3,py-Math.sin(t)*3)}}
      break}
  }}
function fxDraw(g,t){FX=FX.filter(e=>t-e.t0<(DUR[e.kind]||1)+2||t<e.t0);g.save();g.imageSmoothingEnabled=false;
  for(const e of FX){const age=t-e.t0;if(age<0||age>DUR[e.kind])continue;drawFx(g,e,age)}g.restore()}
function fxClear(){FX=[]}
function shake(t){let dx=0,dy=0;for(const e of FX){const age=t-e.t0;
  const amp=e.kind==='whack'&&age>=0&&age<.28?3*(1-age/.28):e.kind==='mitt'&&age>=0&&age<.15?1.5*(1-age/.15):0;
  if(amp){dx+=Math.sin(age*95+1)*amp;dy+=Math.cos(age*83)*amp}}return {dx:R(dx),dy:R(dy)}}

// ───────── 무대 ─────────
const THEMES={
 day:{sky:['#7fc3ea','#93d0f0','#a8ddf7','#c3eaf7'],stand:'#6a5a8a',step:'#584878',roof:'#4a3d63',crowdMix:.3,
   wall:'#3f8a6a',wallS:'#2f6a52',grass:['#86c96a','#78bb5e'],dirt:'#d9a86a',dirtS:'#b98a52',chalk:'#ffffff'},
 dusk:{sky:['#4a3f7a','#8a5a9a','#d9768a','#f7a77a','#ffd38a'],stand:'#5a4060',step:'#4a3252',roof:'#3a2846',crowdMix:.45,
   wall:'#4a8a6c',wallS:'#36684f',grass:['#7cab5a','#6e9c50'],dirt:'#d0915e',dirtS:'#a8703f',chalk:'#fff1dc'},
 night:{sky:['#120e2a','#19143a','#221b4a','#2c2358'],stand:'#2c2348',step:'#221b3a',roof:'#1a1430',crowdMix:.55,
   wall:'#4a8a70',wallS:'#356852',grass:['#5aa864','#4f9a59'],dirt:'#c08a5a',dirtS:'#98683f',chalk:'#f4f4ff'},
};
const BOARD={x:56,y:3,w:70,h:35},BOARD_TEXT={x:59,y:6,w:64,h:22};
const CROWD=['#e8615a','#f2c94c','#5aa0e0','#f6f1e4','#9a7aba','#ff9a4a','#6bc48a','#f29ac2'];
function sky(g,th,t){const n=th.sky.length,h=46/n;th.sky.forEach((c,i)=>{P(g,c,-6,R(i*h),W+12,R(h)+1);
  if(i)for(let x=i%2-6;x<W+6;x+=2)P(g,th.sky[i-1],x,R(i*h))})}
function stage(g,t,beat,theme,opt){opt=opt||{};const th=THEMES[theme]||THEMES.day,name=THEMES[theme]?theme:'day';
  t=t||0;beat=beat||0;const ph=frac(beat),bn=Math.floor(beat);
  g.save();g.imageSmoothingEnabled=false;
  sky(g,th,t);
  // [A1 12-03] opt.board===false: 전광판을 그리지 않는 판(전광판은 HTML 이 맡고 무대는 25~160행만 보일 때).
  //   하늘 소품을 25행 아래로 내리고, 전광판 자리에 조명탑 3개(낮 꺼짐 · 노을 은은 · 밤 켜짐)를 세운다.
  const noB=opt.board===false,top=noB?22:0;
  if(name==='day'){for(const [bx,by,s] of [[18,12,1],[90,22,.8],[150,8,1.1]]){const cx=((bx+t*1.5)%170)-20,cy=noB?27+(by%3)*3:by;   // 구름(천천히 흐름)
    ell(g,cx,cy,9*s,3*s,'#ffffff');ell(g,cx-6*s,cy+1,5*s,3*s,'#ffffff');ell(g,cx+6*s,cy+1,6*s,2.5*s,'#eef8ff')}}
  if(name==='dusk'){disc(g,26,40,11,'#ffe9a8');disc(g,26,40,9,'#fff4d0');for(const [y,w] of [[18,30],[24,22]])P(g,'#f7b88a',8,y+(noB?8:0),w,1)}
  if(name==='night'){for(let i=0;i<22;i++){const sx=R(hash(i)*W),sy=R(top+hash(i+40)*(36-top*.8));if((i+bn)%5)P(g,'#fff4d0',sx,sy);}
    if(!noB)for(const lx of [10,40]){P(g,K,lx+5,8,2,36);P(g,K,lx-1,3,14,8);const on='#fffbe0';P(g,on,lx,4,12,6);
      for(let k=0;k<4;k++)P(g,'#ffe08a',lx+1+k*3,5,2,2);for(let i=0;i<30;i++){if(i%2)continue;const a=i/30*6.283;P(g,'#3a3266',lx+6+Math.cos(a)*11,7+Math.sin(a)*7)}}}
  if(noB){const lit=name==='night'?2:name==='dusk'?1:0;
    for(const lx of [8,58,104]){const ty=27;
      if(lit===2)for(let i=0;i<36;i++){if(i%2)continue;const a=i/36*6.283;P(g,'#3a3266',lx+7+Math.cos(a)*13,ty+4+Math.sin(a)*8)}   // 밤 빛무리(점선 고리)
      P(g,K,lx+6,ty+8,3,10);P(g,mix(K,'#ffffff',.18),lx+7,ty+8,1,10);                       // 기둥(관중석 지붕 뒤로 들어감)
      P(g,K,lx-1,ty-1,17,10);P(g,lit?'#5e4a76':'#4a3a5e',lx,ty,15,8);                     // 등판
      for(let r=0;r<2;r++)for(let k=0;k<4;k++){const x=lx+1+k*4,y=ty+1+r*4;
        P(g,lit===2?'#fffbe0':lit===1?'#ffe9a8':'#cfc6dc',x,y,3,3);if(lit===2)P(g,'#ffe08a',x+2,y+2);if(!lit)P(g,'#ffffff',x,y)}}}
  // 전광판(다리는 관중석 뒤)
  if(!noB){const B=BOARD;P(g,K,B.x+12,B.y+B.h,4,8);P(g,K,B.x+B.w-16,B.y+B.h,4,8);
  P(g,K,B.x,B.y,B.w,B.h);P(g,'#4a3a5e',B.x+1,B.y+1,B.w-2,B.h-2);P(g,'#5e4a76',B.x+1,B.y+1,B.w-2,1);P(g,'#1a1424',B.x+3,B.y+3,B.w-6,B.h-11);
  for(let i=0;i<B.w-6;i+=2)P(g,'#221a30',B.x+3+i,B.y+3,1,B.h-11);      // LED 결
  const bso=opt.bso||{b:0,s:0,o:0},ly=B.y+B.h-7;let lx=B.x+4;
  for(const [L,n,on,c] of [['B',3,bso.b,'#6bd46b'],['S',2,bso.s,'#ffd34a'],['O',2,bso.o,'#ff5a5a']]){glyph(g,L,lx,ly,'#e8e0f0');lx+=5;
    for(let i=0;i<n;i++){P(g,K,lx,ly,5,5);P(g,i<on?c:'#2e2440',lx+1,ly+1,3,3);if(i<on)P(g,'#ffffff',lx+1,ly+1);lx+=6}lx+=3}
  if(opt.board&&opt.board.length){const T=BOARD_TEXT,ls=opt.board.slice(0,2);
    const mx=Math.max(...ls.map(l=>[...String(l)].length),1),fs=Math.min(9,T.h/ls.length*.86,T.w/mx*.96);
    g.font=`900 ${fs.toFixed(2)}px "Hiragino Sans","Noto Sans CJK JP","Noto Sans JP","Malgun Gothic",sans-serif`;g.textAlign='center';g.textBaseline='middle';
    g.fillStyle=opt.boardColor||'#ffe066';ls.forEach((l,i)=>g.fillText(String(l),T.x+T.w/2,T.y+T.h/2+(i-(ls.length-1)/2)*fs*1.08))}}
  // 관중석
  P(g,th.roof,-6,41,W+12,3);
  for(let i=0;i<13;i++){const fx0=i*10+3,sw=(bn+i)%2;P(g,'#ece4f0',fx0,38,1,4);P(g,CROWD[i%8],fx0+1,38+(sw?1:0),4,2);P(g,CROWD[i%8],fx0+1,40+(sw?1:0),2,1)}  // 깃발(박마다 흔들)
  P(g,th.stand,-6,44,W+12,28);
  const roar=opt.roar!=null&&opt.roar>=0&&opt.roar<4;
  [[49,0],[57,2],[65,1]].forEach(([ry,off],row)=>{P(g,th.step,-6,ry+5,W+12,1);
    for(let x=-2+off;x<W;x+=5){const id=row*40+((x+10)/5|0),c=mix(CROWD[R(hash(id)*7)],th.stand,th.crowdMix),skin=mix(['#f3c9a0','#d9a07a','#f6d2b5'][id%3],th.stand,th.crowdMix);
      const lp=frac(ph-x/W*.5+1);let u=lp<.12?2:lp<.22?1:0;if(roar)u=3+((Math.floor(t*8)+id)%2);
      P(g,c,x,ry-u+1,4,4-(u>1?0:0)+(u>1?u:0));P(g,skin,x+1,ry-2-u,2,2);
      if(roar){const k=(Math.floor(t*8)+id)%2;P(g,c,x-1,ry-4-u-k,1,3);P(g,c,x+4,ry-4-u-k,1,3);P(g,skin,x-1,ry-5-u-k);P(g,skin,x+4,ry-5-u-k)}}});
  // 펜스
  P(g,K,-6,72,W+12,1);P(g,'#f2c94c',-6,73,W+12,1);P(g,th.wall,-6,74,W+12,6);P(g,th.wallS,-6,79,W+12,1);
  for(let x=6;x<W;x+=24)P(g,mix(th.wall,'#ffffff',.25),x,75,10,3);
  // 잔디(깎은 줄)
  for(let y=80,i=0;y<H;i++){const h=4+i*2;P(g,th.grass[i%2],-6,y,W+12,h+6);y+=h}
  // 마운드
  ell(g,114,137,26,6,th.dirtS);ell(g,114,136,25,5,th.dirt);P(g,th.dirt,92,134,46,2);P(g,'#ffffff',109,133,10,1);
  // 타석 흙 · 분필 · 홈플레이트
  P(g,th.dirtS,-6,141,88,1);P(g,th.dirt,-6,142,86,H-136);ell(g,80,151,6,9,th.dirt);
  P(g,th.chalk,6,145,60,1);P(g,th.chalk,4,157,62,1);P(g,th.chalk,6,145,1,12);P(g,th.chalk,66,145,1,12);
  P(g,th.chalk,70,150,8,2);P(g,'#c8c8d8',70,152,8,1);
  g.restore()}

window.BB={W,H,LAY,SWING_CONTACT,RELEASE,CONTACT,BOARD,BOARD_TEXT,THEMES:Object.keys(THEMES),
  drawStage:stage,batter,pitcher,ball,pitchPath,hitPath,fx,fxDraw,fxClear,shake,
  scaleFor:(cssW)=>Math.max(1,Math.floor(cssW/W)),
  _bf:BF,_pf:PF,_frameCv:frameCv,_batterFrame:batterFrame,_pitcherFrame:pitcherFrame,PAL_B,PAL_P};
})();
