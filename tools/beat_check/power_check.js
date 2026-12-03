// ⚡ power.js 점검(full 에서 부름) — 게임 파일과 떼어 시험대 power_test.html 로 잰다
//  ① 규칙 자체 검산 11개(power.js 안 selftest = 실험 페이지 selftest 그대로)
//  ② 실험 페이지 makeCore 와 무작위 입력 2000판 대조(같은 이벤트가 나와야 = 「그대로 옮김」 증명 · 실험 페이지가 없으면 생략)
//  ③ 파일 바로 열기(file://)에서도 DKPower 가 뜨나(폴더째 복사)
//  ④ 실제 입력 경로(합성 포인터·키 · 오디오 시계 목표 시각): 뗌 오프셋별 등급 · 뗌 판정 오차 · 키 자동 반복 무시 ·
//     창 전 뗌 = 취소 · pointercancel/lostpointercapture/blur/화면 숨김 = 취소 · 오래 쥠 = 자동 뗌 BAD · 연타 앞 모으기 금지 ·
//     다른 손가락 · 경계(−210 취소 / −190 BAD) · 자동 맞춤 표본 신호(fit) · contextmenu 막힘 · 버튼 위 누름 무시
//  ⑤ 진짜 터치(CDP)로 T−1박 누름 → T 뗌
'use strict';
const path = require('path');
module.exports = async function power(br, { BASE, add, watchErrors, ctxOpt, LIM }) {
  const f1 = [], URL = BASE + 'tools/beat_check/power_test.html';
  // ── ①·③
  {
    const ctx = await br.newContext(ctxOpt(390, 800)); const p = await ctx.newPage(); const errs = watchErrors(p);
    const res = await p.goto(URL);
    if (!res || !res.ok()) { add('power', 'selftest', [`시험대 없음 ${URL} (${res && res.status()})`]); await ctx.close(); return; }
    const st = await p.evaluate(() => DKPower.selftest());
    st.filter(x => !x.ok).forEach(x => f1.push(`검산 불통과 ${x.name} · ${x.got}`));
    errs.forEach(x => f1.push(x));
    add('power', 'selftest', f1, `규칙 검산 ${st.filter(x => x.ok).length}/${st.length}`); await ctx.close();
    const ctx2 = await br.newContext(ctxOpt(390, 800)); const p2 = await ctx2.newPage(); const e2 = watchErrors(p2), f3 = [];
    await p2.goto('file://' + path.join(__dirname, 'power_test.html')); await p2.waitForTimeout(200);
    const fo = await p2.evaluate(() => typeof DKPower === 'object' && DKPower.selftest().every(x => x.ok));
    if (!fo) f3.push('file:// 로 열면 DKPower 없음 또는 검산 실패'); e2.forEach(x => f3.push(x));
    add('power', 'file://', f3, fo ? 'DKPower 로드 · 검산 통과' : ''); await ctx2.close();
  }
  // ── ② 실험 페이지 makeCore 와 대조
  {
    const ctx = await br.newContext(ctxOpt(390, 844)); const p = await ctx.newPage(); const errs = watchErrors(p), f = [];
    const res = await p.goto(BASE + 'docs/beat_ux/lab/power_lab.html');
    if (!res || !res.ok()) { add('power', 'lab대조', [], '실험 페이지 없음 → 생략'); await ctx.close(); }
    else {
      await p.addScriptTag({ url: BASE + 'beat-game/power.js' });
      const r = await p.evaluate(() => {
        let seed = 12345; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
        const sig = c => c.drain().map(e => [e.k, e.j, e.power, e.n ? e.n.i : '', e.d != null ? Math.round(e.d * 1e6) : '', e.c != null ? Math.round(e.c * 1e6) : '', e.why || '', e.mash ? 1 : 0, e.over ? 1 : 0].join(':')).join('|');
        let diff = 0, evN = 0, first = null; const kinds = {};
        for (let g = 0; g < 2000; g++) {
          const b = .4 + rnd() * .4, opt = { B: b }, A = PW.makeCore(opt), Bc = DKPower.makeCore(opt), L = [];
          let T = 2 * b; for (let i = 0; i < 6; i++) { L.push({ T, power: rnd() < .5 ? 1 : 0 }); T += b * (rnd() < .5 ? 1 : 2); }
          A.setNotes(L); Bc.setNotes(L);
          let t = .5 * b; const srcs = ['f', 'g', 'p1'];
          for (let s = 0; s < 40 && t < T + 1; s++) {
            t += rnd() * .35; const r = rnd(), src = srcs[Math.floor(rnd() * 3)];
            const act = r < .4 ? 'press' : r < .75 ? 'release' : r < .85 ? 'cancel' : 'tick';
            const cs = act === 'cancel' && rnd() < .3 ? null : src; for (const c of [A, Bc]) { if (act === 'cancel') c.cancel(cs); else c[act](t, src); }
            const sa = sig(A), sb = sig(Bc); if (sa) sa.split('|').forEach(x => { const k = x.split(':')[0]; kinds[k] = (kinds[k] || 0) + 1; evN++; });
            if (sa !== sb) { diff++; if (!first) first = { g, s, act, sa, sb }; }
          }
        }
        return { diff, evN, first, kinds };
      });
      if (r.diff) f.push(`실험 페이지와 다름 ${r.diff}곳 · 첫 차이 ${JSON.stringify(r.first)}`);
      errs.forEach(x => f.push(x));
      add('power', 'lab대조', f, `무작위 2000판 · 이벤트 ${r.evN}개 같음(${Object.entries(r.kinds).map(([k, v]) => k + ' ' + v).join(' · ')})`); await ctx.close();
    }
  }
  // ── ④·⑤ 실제 입력 경로
  {
    const ctx = await br.newContext(ctxOpt(390, 800)); const p = await ctx.newPage(); const errs = watchErrors(p), f = [];
    await p.goto(URL); await p.evaluate(() => H.start()); await p.waitForFunction(() => H.tJ() > -1);
    const r = await p.evaluate(async () => {
      const { B, INTRO } = H, pad = document.getElementById('pad'), btn = document.getElementById('btn'), R = pad.getBoundingClientRect();
      const Tn = c => (INTRO + 3 * c) * B, Tp = c => (INTRO + 3 * c + 2) * B;
      const po = id => ({ pointerId: id, pointerType: 'touch', isPrimary: true, clientX: R.left + R.width / 2, clientY: R.top + R.height / 2, bubbles: true, cancelable: true });
      const DO = {
        pd: id => pad.dispatchEvent(new PointerEvent('pointerdown', po(id))), pu: id => dispatchEvent(new PointerEvent('pointerup', po(id))),
        pc: id => dispatchEvent(new PointerEvent('pointercancel', po(id))), lpc: id => pad.dispatchEvent(new PointerEvent('lostpointercapture', po(id))),
        kd: () => dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyF', bubbles: true, cancelable: true })), ku: () => dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyF', bubbles: true, cancelable: true })),
        krep: () => dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyF', repeat: true, bubbles: true, cancelable: true })),
        blur: () => dispatchEvent(new Event('blur')),
        hide: () => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); delete document.hidden; },
      };
      const OFF = [0, -30, 30, -90, 90, -150, 150], A = [], rel = {};
      const at = (t, k, id, c, tag) => A.push({ t, k, id, c, tag });
      for (let c = 0; c < 17; c++) { at(Tn(c), 'pd', 50 + c, c, 'tap'); at(Tn(c) + .06, 'pu', 50 + c, c); }   // 보통 공은 박에 탭(탭 오차 표본)
      for (let c = 0; c < 7; c++) { const T = Tp(c), key = c % 2 === 0, off = OFF[c] / 1000;
        if (key) { at(T - B, 'kd', 0, c); at(T - B / 2, 'krep', 0, c); at(T + off, 'ku', 0, c, 'rel'); } else { at(T - B, 'pd', c, c); at(T + off, 'pu', c, c, 'rel'); } }
      { const c = 7, T = Tp(c); at(T - B, 'pd', 7, c); at(T - .35, 'pu', 7, c); at(T + .05, 'pd', 60, c); at(T + .11, 'pu', 60, c); }
      { const c = 8, T = Tp(c); at(T - B, 'pd', 8, c); at(T - B / 2, 'pc', 8, c); at(T, 'pu', 8, c); }
      { const c = 9, T = Tp(c); at(T - B, 'pd', 9, c); at(T - B / 2, 'lpc', 9, c); at(T, 'pu', 9, c); }
      { const c = 10, T = Tp(c); at(T - B, 'kd', 0, c); at(T - B / 2, 'blur', 0, c); at(T, 'ku', 0, c); }
      { const c = 11, T = Tp(c); at(T - B, 'pd', 11, c); at(T - B / 2, 'hide', 0, c); at(T, 'pu', 11, c); }
      { const c = 12, T = Tp(c); at(T - B, 'pd', 12, c); at(T + .5, 'pu', 12, c); }
      { const c = 13, T = Tp(c); at(T - B - .25, 'pd', 70, c); at(T - B - .21, 'pu', 70, c); at(T - B - .12, 'pd', 71, c); at(T - B - .08, 'pu', 71, c); at(T - B, 'pd', 13, c); at(T, 'pu', 13, c); }
      { const c = 14, T = Tp(c); at(T - B, 'pd', 14, c); at(T, 'pd', 72, c); at(T + .06, 'pu', 72, c); at(T + .1, 'pu', 14, c); }
      { const c = 15, T = Tp(c); at(T - B, 'pd', 15, c); at(T - .21, 'pu', 15, c, 'rel'); }
      { const c = 16, T = Tp(c); at(T - B, 'pd', 16, c); at(T - .19, 'pu', 16, c, 'rel'); }
      A.sort((a, b) => a.t - b.t);
      // contextmenu · 버튼 위 누름(판이 도는 중)
      const cmBlocked = !pad.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
      const n0 = H.core.S.presses.length; btn.dispatchEvent(new PointerEvent('pointerdown', po(99))); const btnIgnored = H.core.S.presses.length === n0;
      const wait = async tgt => { for (;;) { const r = tgt - H.tJ(); if (r <= 0) return; if (r > .03) await new Promise(o => setTimeout(o, (r - .02) * 1000)); else await new Promise(o => setTimeout(o, 0)); } };
      const tapFire = {};
      for (const a of A) { await wait(a.t); const fire = H.tJ(); DO[a.k](a.id); if (a.tag === 'rel') rel[a.c] = { fire, want: a.t }; if (a.tag === 'tap') tapFire[a.c] = fire; }
      await wait(Tp(16) + .4);
      return { EV: H.EV.slice(), rel, tapFire, cmBlocked, btnIgnored, B, INTRO };
    });
    const { EV, rel, B, INTRO } = r, isPow = T => Math.abs(((T / B - INTRO) % 3) - 2) < 1e-6;
    const evOf = c => EV.filter(e => e.T != null && isPow(e.T) && Math.round((e.T / B - INTRO - 2) / 3) === c);
    const sig = c => evOf(c).map(e => e.k + (e.j ? ':' + e.j : '') + (e.power != null ? '/p' + e.power : '') + (e.via ? '@' + e.via : '')).join(' ');
    const cuts = EV.filter(e => e.k === 'cut');
    // 뗌 오프셋별
    const WANT = [['perfect', 2], ['perfect', 2], ['perfect', 2], ['good', 2], ['good', 2], ['bad', 0], ['bad', 0]], eng = [], tgt = [], rows = [];
    for (let c = 0; c < 7; c++) { const s = evOf(c), j = s.find(e => e.k === 'judge'), ch = s.filter(e => e.k === 'charge').length;
      if (ch !== 1) f.push(`c${c} 모으기 시작 ${ch}번(키 자동 반복이 새 누름이 됨?) · ${sig(c)}`);
      if (!j || j.via !== 'release' || j.j !== WANT[c][0] || j.power !== WANT[c][1]) { f.push(`c${c} 뗌 ${[0, -30, 30, -90, 90, -150, 150][c]}ms → ${sig(c)} (원함 ${WANT[c].join('/p')}@release)`); continue; }
      const jt = j.T + j.d; eng.push((jt - rel[c].fire) * 1000); tgt.push((jt - rel[c].want) * 1000); rows.push(`${[0, -30, 30, -90, 90, -150, 150][c]}→${j.j}/p${j.power}`); }
    const exp = { 7: 'charge fizzle judge:perfect/p0@press', 8: 'charge cancel judge:miss/p0@auto', 9: 'charge cancel judge:miss/p0@auto', 10: 'charge cancel judge:miss/p0@auto', 11: 'charge cancel judge:miss/p0@auto',
      12: 'charge judge:bad/p0@auto', 13: 'charge fizzle judge:miss/p0@auto', 14: 'charge cancel judge:perfect/p0@press', 15: 'charge fizzle judge:miss/p0@auto', 16: 'charge judge:bad/p0@release' };
    for (const [c, w] of Object.entries(exp)) if (sig(+c) !== w) f.push(`c${c} ${sig(+c)} (원함 ${w})`);
    const whys = ['pointercancel', 'lostpointercapture', 'blur', 'hidden']; whys.forEach(w => { if (!cuts.some(x => x.why === w)) f.push(`끊김 ${w} 가 취소로 안 옴`); });
    if (cuts.some(x => !whys.includes(x.why))) f.push(`예상 밖 끊김 ${JSON.stringify(cuts.map(x => x.why))}`);
    const over = evOf(12).find(e => e.k === 'judge'); if (over && !over.over) f.push('c12 자동 뗌에 over 표시 없음');
    const mashFree = EV.find(e => e.k === 'free' && e.why === '연타 · 모으기 안 함'); if (!mashFree) f.push('c13 연타 뒤 꾹이 「천천히」(free·연타)로 안 옴');
    // 자동 맞춤 신호: 뗌·자동·모으기·취소·일찍 뗌 = false · 누름 판정(연타 아님) = true
    const badFit = EV.filter(e => (e.k === 'judge' && (e.via === 'press' ? e.fit !== !e.mash : e.fit !== false)) || (['charge', 'fizzle', 'cancel'].includes(e.k) && e.fit !== false));
    if (badFit.length) f.push(`fit 신호 틀림 ${badFit.length}개 ${JSON.stringify(badFit[0])}`);
    const relN = EV.filter(e => e.k === 'judge' && e.via === 'release').length, fitN = EV.filter(e => e.fit === true).length;
    // 보통 공 탭 오차
    const tapE = []; for (let c = 0; c < 17; c++) { const j = EV.find(e => e.k === 'judge' && e.via === 'press' && e.T != null && Math.abs(e.T / B - INTRO - 3 * c) < 1e-6); if (j && r.tapFire[c] != null) tapE.push((j.T + j.d - r.tapFire[c]) * 1000); }
    if (!r.cmBlocked) f.push('판 도중 contextmenu 가 안 막힘'); if (!r.btnIgnored) f.push('버튼 위 누름이 입력으로 들어감');
    const st = a => a.length ? `최대 ${Math.max(...a.map(Math.abs)).toFixed(1)} 평균 ${(a.reduce((x, y) => x + y, 0) / a.length).toFixed(1)}ms` : '-';
    if (eng.length && Math.max(...eng.map(Math.abs)) > LIM.judgeMs) f.push(`뗌 판정 오차 ${st(eng)} > ${LIM.judgeMs}`);
    if (tapE.length && Math.max(...tapE.map(Math.abs)) > LIM.judgeMs) f.push(`탭 판정 오차 ${st(tapE)} > ${LIM.judgeMs}`);
    // ⑤ 진짜 터치(CDP): c17 = T−1박 누름 → T 뗌
    const T17 = (INTRO + 3 * 17 + 2) * B, cdp = await ctx.newCDPSession(p), pt = await p.evaluate(() => { const r = document.getElementById('pad').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height * .7 }; });
    const until = t => p.evaluate(async t => { while (H.tJ() < t) await new Promise(o => setTimeout(o, 0)); return H.tJ(); }, t);
    const ts = await until(T17 - B); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [pt] });
    const te = await until(T17); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await p.waitForTimeout(400);
    const tj = await p.evaluate(T => H.EV.filter(e => e.T != null && Math.abs(e.T - T) < 1e-6).map(e => ({ k: e.k, j: e.j, power: e.power, via: e.via, d: e.d, at: e.at })), T17);
    const cj = tj.find(e => e.k === 'judge'), cdpTxt = tj.map(e => e.k + (e.j ? ':' + e.j + '/p' + e.power + '@' + e.via + ' ' + Math.round(e.d * 1000) + 'ms' : '')).join(' ');
    if (!tj.some(e => e.k === 'charge') || !cj || cj.via !== 'release' || cj.j === 'bad' || cj.j === 'miss') f.push(`진짜 터치 꾹→뗌 ${cdpTxt || '이벤트 없음'}`);
    errs.forEach(x => f.push(x));
    add('power', 'input', f, `뗌 ${eng.length}개 ${rows.join(' ')} · 뗌 엔진 오차 ${st(eng)} · 목표 대비 ${st(tgt)} · 보통 탭 ${tapE.length}개 ${st(tapE)} · 경계 10종 · 끊김 ${cuts.map(x => x.why).join('/')} · fit 참 ${fitN}개 · 뗌 판정 ${relN}개 모두 fit 거짓 · 진짜 터치 ${cdpTxt}`);
    await ctx.close();
  }
};
