/* 도카도카 비트 · ⚡ 파워샷(꾹 모았다 떼기) 공통 파일 (12-03 · dokabeat-game-engineer)
   보통 스크립트(type="module" 아님) → 폴더째 복사·파일 바로 열기에서도 돈다. 게임 로직(연출·점수판·소리)은 각 게임 몫.
   판정 규칙 정본 = docs/beat_ux/POWER_SHOT_PROPOSAL.md §3 + 실험 페이지 docs/beat_ux/lab/power_lab.html 의 makeCore()·selftest()
     → 아래 makeCore·points·selftest 는 그 글을 그대로 옮겼다(판정 논리는 그대로 · 점검 도구가 실험 페이지 makeCore 와 무작위 입력 2000판으로 같은 결과인지 대조).
     덧붙인 것은 규칙과 무관한 세 가지뿐: ① 판정 이벤트의 via(누름·뗌·자동) ② fit(자동 맞춤 표본으로 써도 되나) ③ level(t)(지금 모은 양 · 그림용).
   시계: 모든 시각 t 는 게임의 판정 시계(tJ = 오디오 시계 − 출력 지연 − A · 초)를 그대로 넘긴다. setTimeout·performance.now 로 박을 세지 않는다.

   쓰는 법(게임 쪽)
     const core = DKPower.makeCore({B, winP:.06, winG:.12, winB:.2});  core.setNotes([{T, power:0|1}, …]);
     DKPower.bind({targets:[pad, stage], active:()=>playing&&!paused,
       press:src=>core.press(tJ(),src), release:src=>core.release(tJ(),src), cancel:src=>core.cancel(src)});
     매 프레임 core.tick(tJ()) → core.drain() 의 이벤트로 연출·점수.
   이벤트(core.drain())
     {k:'judge', n, j, d, power(0 작음·탭 | 1 모음 | 2 가득), c?(모은 양 0~1 · 뗌일 때), mash?, over?(너무 오래 쥠 → 자동 뗌), via:'press'|'release'|'auto', fit}
     {k:'charge', n, p, fit:false}    모으기 시작(판정 없음 · 이 누름은 freeTs 에도 넣지 말 것)
     {k:'fizzle', n, d, fit:false}    창 전에 뗌 → 판정 없음 · 공 살아 있음
     {k:'cancel', n, why, fit:false}  끊김(pointercancel·창 흐려짐·화면 숨김·다른 손가락) → 판정 없음
     {k:'free', t, why?, fit:'free'}   아무 음표도 아닌 누름(why='연타 · 모으기 안 함' 이면 「천천히!」)
   fit: true = 자동 맞춤 표본으로 써도 됨(누름으로 판정 · 연타 아님) · false = 쓰지 말 것(뗌·모으기·취소) · 'free' = 지금처럼 freeTs 로 */
(function () {
  'use strict';
  /* ════════ 판정 심장(실험 페이지 makeCore 그대로 · 시간은 인자) ════════
   음표 = {T, power, st, d, ch}  · 파워 공은 앞 1박에서 누른 채 T에 떼면 파워 판정, T 창 안의 탭이면 보통 판정 */
  function makeCore(opt){
   const o=Object.assign({B:.63178,winP:.06,winG:.12,winB:.2,chFull:.85,chMid:.5},opt);
   const S={notes:[],charge:null,presses:[],ev:[]};
   const emit=(k,x)=>{const e=Object.assign({k},x);if(e.fit===undefined)e.fit=k==='judge'?(e.via==='press'&&!e.mash):k==='free'?'free':false;S.ev.push(e)};
   function setNotes(list){S.notes=list.map((n,i)=>Object.assign({i,st:null,d:0,ch:0},n));S.notes.forEach((n,i)=>{const p=S.notes[i-1],q=S.notes[i+1];
     n.wE=p?Math.min(o.winB,(n.T-p.T)/2):o.winB;n.wL=q?Math.min(o.winB,(q.T-n.T)/2):o.winB})}
   const grade=a=>a<=o.winP?'perfect':a<=o.winG?'good':'bad';
   function pick(t){for(const n of S.notes){if(n.st)continue;const d=t-n.T;if(d>n.wL)continue;return d>=-n.wE?n:null}return null}
   // 모으기 창: [T − 1.25박, T − wE) · 그 사이에 열린(미판정) 다른 공의 창이 없을 것
   function chargeTarget(t){for(const n of S.notes){if(n.st||!n.power)continue;if(t>=n.T-1.25*o.B&&t<n.T-n.wE)return n}return null}
   function mash(t){const L=S.presses.filter(x=>x>t-2*o.winB);return L.length>=3}
   function press(t,src){S.presses.push(t);if(S.presses.length>16)S.presses.shift();
    if(S.charge&&S.charge.src!==src){emit('cancel',{n:S.charge.n,why:'다른 누름'});S.charge=null}
    const n=pick(t);if(n){let j=grade(Math.abs(t-n.T));const m=mash(t);if(m&&j==='perfect')j='good';n.st=j;n.d=t-n.T;emit('judge',{n,j,d:n.d,power:0,mash:m,via:'press'});return}
    const c=chargeTarget(t);if(c){if(mash(t)){emit('free',{t,why:'연타 · 모으기 안 함'});return}S.charge={n:c,p:t,src};emit('charge',{n:c,p:t});return}
    emit('free',{t})}
   function release(t,src){const C=S.charge;if(!C||C.src!==src)return;S.charge=null;const n=C.n,d=t-n.T;
    if(d<-n.wE){emit('fizzle',{n,d});return}   // 너무 일찍 뗌 → 판정 없음 · 공은 살아 있음(탭으로 칠 수 있음)
    const j=grade(Math.abs(d)),c=Math.min(1,(t-C.p)/o.B),tier=c>=o.chFull?2:c>=o.chMid?1:0;n.st=j;n.d=d;n.ch=c;emit('judge',{n,j,d,power:j==='bad'?0:tier,c,via:'release'})}
   function cancel(src){if(S.charge&&(src==null||S.charge.src===src)){emit('cancel',{n:S.charge.n,why:'끊김'});S.charge=null}}
   function tick(t){const C=S.charge;if(C&&t>C.n.T+C.n.wL){const n=C.n;S.charge=null;n.st='bad';n.d=t-n.T;emit('judge',{n,j:'bad',d:n.d,power:0,over:1,c:Math.min(1,(t-C.p)/o.B),via:'auto'})}   // 너무 오래 쥠 → BAD(늦게) · 콤보 유지
    for(const n of S.notes){if(n.st)continue;if(S.charge&&S.charge.n===n)continue;if(t>n.T+n.wL){n.st='miss';emit('judge',{n,j:'miss',d:0,power:0,via:'auto'})}else break}}
   // 덧붙임(규칙 무관 · 그림용): 지금 모은 양 c = min(1,(t − 누른 시각)/1박) · 단계 0 작음 · 1 모음 · 2 가득
   function level(t){const C=S.charge;if(!C)return null;const c=Math.max(0,Math.min(1,(t-C.p)/o.B));return {n:C.n,src:C.src,p:C.p,c,tier:c>=o.chFull?2:c>=o.chMid?1:0}}
   return {S,o,setNotes,press,release,cancel,tick,level,drain(){const e=S.ev;S.ev=[];return e}};
  }
  /* 점수(G22 + 파워 배수 · 실험 페이지 그대로) */
  const PTS={perfect:300,good:150,bad:50,miss:0},PMUL={perfect:[1,1.5,2],good:[1,1.25,1.5],bad:[1,1,1],miss:[0,0,0]};
  const points=(j,tier,combo)=>Math.round(PTS[j]*PMUL[j][tier]*(1+Math.min(combo,40)/40));
  /* 규칙 자체 검산(실험 페이지 selftest 그대로 · 95BPM · 시간을 직접 넣음) */
  function selftest(){const out=[],b=.63178;
   const mk=()=>{const c=makeCore({B:b});c.setNotes([{T:2*b,power:0},{T:4*b,power:1}]);return c};
   const T=4*b,ev=c=>c.drain().map(e=>e.k+(e.j?':'+e.j:'')+(e.power!=null?'/p'+e.power:'')).join(' ');
   const t=(name,f,want)=>{const got=f();out.push({name,ok:got===want,got:got+(got===want?'':' (원함 '+want+')')})};
   t('① 박에 꾹(T−1박) → T에 뗌 = PERFECT 가득',()=>{const c=mk();c.press(2*b,'x');c.drain();c.press(T-b,'f');c.release(T+.01,'f');return ev(c)},'charge judge:perfect/p2');
   t('② 파워 공을 그냥 탭(T) = 보통 PERFECT(손해 없음)',()=>{const c=mk();c.press(2*b,'x');c.drain();c.press(T+.02,'f');c.release(T+.08,'f');return ev(c)},'judge:perfect/p0');
   t('③ 일찍 뗌(T−0.35s) → 판정 없음 → 그 뒤 탭 = 보통 GOOD',()=>{const c=mk();c.press(2*b,'x');c.drain();c.press(T-b,'f');c.release(T-.35,'f');c.press(T+.09,'f');return ev(c)},'charge fizzle judge:good/p0');
   t('④ 너무 오래 쥠(T+wL 지남) → BAD(늦게) · 콤보 유지 쪽',()=>{const c=mk();c.press(2*b,'x');c.drain();c.press(T-b,'f');c.tick(T+.21);return ev(c)},'charge judge:bad/p0');
   t('⑤ 늦게 꾹(T−0.45박) → 뗌 PERFECT 작음(보너스 없음)',()=>{const c=mk();c.press(2*b,'x');c.drain();c.press(T-.45*b,'f');c.release(T,'f');return ev(c)},'charge judge:perfect/p0');
   t('⑥ 조금 늦게 꾹(T−0.7박) → 모음',()=>{const c=mk();c.press(2*b,'x');c.drain();c.press(T-.7*b,'f');c.release(T,'f');return ev(c)},'charge judge:perfect/p1');
   t('⑦ 끊김(pointercancel) → 판정 없음 · 공 살아 있음',()=>{const c=mk();c.press(2*b,'x');c.drain();c.press(T-b,'f');c.cancel('f');c.tick(T);return ev(c)},'charge cancel');
   t('⑧ 연타 3번 뒤 꾹 → 모으기 안 함',()=>{const c=mk();c.press(2*b,'x');c.drain();c.press(T-1.2*b,'a');c.press(T-1.1*b,'b');c.press(T-b,'f');c.release(T,'f');return ev(c)},'charge cancel charge cancel free');
   t('⑨ 보통 공(파워 아님) 앞 박 꾹 → 모으기 없음',()=>{const c=makeCore({B:b});c.setNotes([{T:2*b,power:0}]);c.press(b,'f');c.release(2*b,'f');return ev(c)},'free');
   t('⑩ 모으는 중 다른 손가락 탭(T) → 모으기 끊고 보통 판정',()=>{const c=mk();c.press(2*b,'x');c.drain();c.press(T-b,'f');c.press(T,'g');return ev(c)},'charge cancel judge:perfect/p0');
   t('⑪ 점수: PERFECT 가득 콤보0 = 600 · GOOD 모음 = 188 · BAD = 50',()=>[points('perfect',2,0),points('good',1,0),points('bad',2,0)].join(','),'600,188,50');
   return out}

  /* ════════ 입력 연결 도우미: 누름·뗌·끊김 · 길게 누름 방해 막기 ════════
   opt = {targets:[요소…], keys?:['KeyF',…], active:()=>bool(판 화면이 보이나), press(src,e), release(src,e), cancel(src,why)}
   - 누름: targets 의 pointerdown(버튼 위는 무시 · preventDefault · setPointerCapture) · 키 keydown(자동 반복·이미 눌린 키 무시)
   - 뗌: 창 전체 pointerup · keyup — 「누른 기록이 있는 손」만(누른 적 없는 뗌은 버림)
   - 끊김(판정 없음): pointercancel · pointerup 없이 온 lostpointercapture · 창 blur · 화면 숨김(visibilitychange)
   - 막기: 판 화면에서 contextmenu(길게 누름 메뉴) · targets 에 touch-action/user-select/-webkit-touch-callout 없음 */
  const KEYS_DEF=['KeyF','KeyD','KeyS','KeyA','Space'];
  function guard(el){const s=el.style;s.touchAction='none';s.userSelect='none';s.webkitUserSelect='none';s.webkitTouchCallout='none'}
  function bind(opt){
   const keys=new Set(opt.keys||KEYS_DEF),active=opt.active||(()=>true),down=new Map(),L=[];
   const on=(el,k,f,o)=>{el.addEventListener(k,f,o);L.push([el,k,f,o])};
   const cut=(src,why)=>{if(!down.has(src))return;down.delete(src);opt.cancel&&opt.cancel(src,why)};
   (opt.targets||[]).forEach(el=>{guard(el);on(el,'pointerdown',e=>{if(e.target.closest&&e.target.closest('button'))return;e.preventDefault();
     const src='p'+e.pointerId;try{e.target.setPointerCapture(e.pointerId)}catch(_){}down.set(src,1);opt.press&&opt.press(src,e)},{passive:false})});
   on(window,'pointerup',e=>{const src='p'+e.pointerId;if(!down.has(src))return;down.delete(src);opt.release&&opt.release(src,e)});
   on(window,'pointercancel',e=>cut('p'+e.pointerId,'pointercancel'));
   on(document,'lostpointercapture',e=>cut('p'+e.pointerId,'lostpointercapture'),true);   // pointerup 뒤에 오는 것은 이미 지워져 있어 무시됨
   on(window,'keydown',e=>{if(!keys.has(e.code)||!active())return;e.preventDefault();if(e.repeat||down.has(e.code))return;down.set(e.code,1);opt.press&&opt.press(e.code,e)});
   on(window,'keyup',e=>{if(!down.has(e.code))return;down.delete(e.code);opt.release&&opt.release(e.code,e)});
   const all=why=>[...down.keys()].forEach(s=>cut(s,why));
   on(window,'blur',()=>all('blur'));
   on(document,'visibilitychange',()=>{if(document.hidden)all('hidden')});
   on(window,'contextmenu',e=>{if(active())e.preventDefault()});
   return {down,cancelAll:all,unbind(){L.forEach(([el,k,f,o])=>el.removeEventListener(k,f,o));L.length=0;down.clear()}}}

  window.DKPower={makeCore,points,selftest,bind,guard,KEYS:KEYS_DEF,VER:'1'};
})();
