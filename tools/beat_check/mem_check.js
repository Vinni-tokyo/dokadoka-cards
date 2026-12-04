// mem.js(표현 기억 칸) 점검 — full 에서 부름 · 시험대 mem_test.html(mem.js 만 불러 씀)
//  ① 규칙 검산(가짜 저장 칸 + 가짜 시계 · DKMem.make): 옮겨 담기 · 두 번 돌려도 같음 · 다음 날 복습 · 복습 실패 · 하루 상한 5 ·
//     한자리 몰아 치기 · mash(빈 자리 탭 50%↑) · 맞힘 79% · 날짜 넘김(자정·해·달) · 다시 들를 곳 순서 · 장별 할 말 · weak · 저장 막힘
//  ② 진짜 localStorage: 기존 칸에서 옮겨 담기 → 새로고침 뒤 다시 불러도 그대로 · 기존 칸(journey·reps·clear·feel) 한 글자도 안 바뀜
//  ③ 파일 바로 열기(file://)에서도 DKMem 이 뜨나
'use strict';
const path = require('path');

// 페이지 안에서 도는 검산(직렬화되어 넘어감 · 노드 변수 쓰지 말 것)
function rules() {
  const F = [], ok = (c, m) => { if (!c) F.push(m); }, eq = (a, b, m) => { const A = JSON.stringify(a), B = JSON.stringify(b); if (A !== B) F.push(`${m}: ${A} ≠ ${B}`); };
  let N = 0; const T = (c, m) => { N++; ok(c, m); }, E = (a, b, m) => { N++; eq(a, b, m); };
  const mkStore = init => { const m = new Map(Object.entries(init || {}).map(([k, v]) => [k, JSON.parse(JSON.stringify(v))])); return { m, keys: () => [...m.keys()], get: k => m.has(k) ? JSON.parse(JSON.stringify(m.get(k))) : undefined, set: (k, v) => m.set(k, JSON.parse(JSON.stringify(v))), dump: () => JSON.stringify([...m.entries()].sort()) }; };
  const clock = s => { const c = { d: new Date(s) }; c.now = () => new Date(c.d); c.at = x => { c.d = new Date(x); }; return c; };
  const inst = (st, c) => DKMem.make({ store: st, now: c.now });
  const box = (st, id) => { const v = st.get('dkbeat.mem.' + id); return v ? v.box : -1; };

  // ── 옮겨 담기(§6-4)
  {
    const init = {
      'dkbeat.journey': { v: 2, chapter: 1, stage: 0, heart: 3, sr: { 'ja-a': { pass: 1, reps: 40 }, 'ja-b': { pass: 1, reps: 20 }, 'ja-c': { pass: 0, reps: 10 }, 'ja-d': { pass: 1, reps: 10 }, 'ja-h': { pass: 1, reps: 9 } } },
      'dkbeat.journey.log': [{ why: 'song −1', song: 'ja-c' }, { why: 'song', song: 'ja-c' }, { why: 'quiz x', song: 'ja-b' }, { why: 'bossQ −1', song: 'ja-zz' }, { why: 'song −1', song: 'ja-a' }],
      'dkbeat.reps.2026-11-20.ja-a': 10, 'dkbeat.reps.2026-11-22.ja-a': 10, 'dkbeat.reps.2026-11-22': 20,
      'dkbeat.reps.2026-12-03.ja-b': 10, 'dkbeat.reps.2026-12-01.ja-c': 10, 'dkbeat.reps.2026-11-10.ja-h': 9,
      'dkbeat.clear.ja-e': { v: 1, days: ['2026-11-01', '2026-11-03'] }, 'dkbeat.clear.ja-f': { v: 1, days: ['2026-11-05'] },
      'dkbeat.feel.cur': 'bt', 'dkbeat.feel.bt': { feelVer: 2, A: 215 },
      'dkbeat.mem.ja-h': { v: 1, box: 2, due: '2026-12-20', first: '2026-11-10', last: '2026-12-13', hist: [], weak: 0, pg: .95 }   // 이미 있는 칸(box 2) → 내리지 않음
    };
    const st = mkStore(init), c = clock('2026-12-04T10:00:00'), before = JSON.stringify(Object.keys(init).filter(k => !k.startsWith('dkbeat.mem.')).map(k => [k, st.get(k)]));
    const M = inst(st, c), mig = M.migrate();
    E(mig && mig.n, 5, '옮겨 담기 만든 칸 수(a·b·c·d·e)');
    E([box(st, 'ja-a'), box(st, 'ja-b'), box(st, 'ja-c'), box(st, 'ja-d'), box(st, 'ja-e'), box(st, 'ja-f'), box(st, 'ja-h')], [2, 1, 0, 1, 2, -1, 2], '옮겨 담기 칸(a 다른 날 2 · b 하루 · c 못 넘음 · d 날 없음 · e 익힘 · f 하루 · h 그대로)');
    const a = st.get('dkbeat.mem.ja-a'), b = st.get('dkbeat.mem.ja-b'), d = st.get('dkbeat.mem.ja-d'), cc = st.get('dkbeat.mem.ja-c');
    E([a.first, a.last, a.due], ['2026-11-20', '2026-11-22', '2026-11-29'], 'a first·last·due(+7)');
    E([b.due, b.weak], ['2026-12-04', 1], 'b due(지난날+1 → 오늘) · 점검 틀림 weak');
    E([d.due, d.last], ['2026-12-04', null], 'd 날 없음 → due 오늘');
    E([cc.due, cc.box], ['2026-12-04', 0], 'c 못 넘은 곡 → box 0 · due 오늘');
    T(!st.get('dkbeat.mem.ja-zz'), '점검 틀림만 있고 기록 없는 곡은 칸을 안 만듦');
    E(st.get('dkbeat.mem.ja-h').due, '2026-12-20', '이미 있는 칸 그대로');
    E(JSON.stringify(Object.keys(init).filter(k => !k.startsWith('dkbeat.mem.')).map(k => [k, st.get(k)])), before, '기존 칸(journey·log·reps·clear·feel) 그대로');
    const snap = st.dump();
    inst(st, c).count(); E(st.dump(), snap, '두 번째 실행(mig 있음) → 바뀜 없음');
    st.m.delete('dkbeat.mem.mig'); inst(st, c).migrate();
    const strip = s => JSON.parse(s).filter(([k]) => k !== 'dkbeat.mem.mig');
    E(strip(st.dump()), strip(snap), 'mig 지우고 다시 돌려도 칸 결과 같음');
    E(st.get('dkbeat.mem.mig').n, 0, '다시 돌림 → 새로 만든 칸 0');
    c.at('2026-12-10T10:00:00'); st.m.delete('dkbeat.mem.mig'); inst(st, c).migrate();
    E(strip(st.dump()), strip(snap), '며칠 뒤 다시 돌려도 칸 결과 같음(있는 칸은 올리기만)');
    E(M.today().ids.slice(0, 3), ['ja-c', 'ja-b', 'ja-d'].slice(0, 3), '옮겨 담은 뒤 다시 들를 곳 순서(못 넘음 → 틀림 → 그 밖)');
  }
  // ── 다음 날 복습 · 복습 실패 · 몰아 치기 · mash · 79%
  {
    const st = mkStore(), c = clock('2026-12-04T09:00:00'), M = inst(st, c);
    let r = M.pass('ja-x', .92, 'stage'); E([r.box, r.up, r.lit], [1, true, false], '처음 통과 → box 1');
    E(st.get('dkbeat.mem.ja-x').due, '2026-12-05', 'due 다음 날');
    T(!M.due().includes('ja-x'), '통과한 날에는 다시 들를 곳에 없음');
    for (let i = 0; i < 10; i++) M.pass('ja-x', 1, 'stage');
    E(box(st, 'ja-x'), 1, '같은 날 10번 더 통과(한자리 몰아 치기) → 그대로 1');
    c.at('2026-12-04T23:59:00'); M.pass('ja-x', 1, 'free'); E(box(st, 'ja-x'), 1, '같은 날 밤 → 그대로');
    c.at('2026-12-05T10:00:00'); T(M.due().includes('ja-x'), '다음 날 다시 들를 곳에 나옴');
    r = M.pass('ja-x', .85, 'due'); E([r.box, r.up, r.lit, r.review], [2, true, true, true], '다음 날 통과 → box 2(켜짐)');
    E(st.get('dkbeat.mem.ja-x').due, '2026-12-12', 'box 2 due +7(적어만 둠)');
    c.at('2026-12-13T10:00:00'); T(!M.due().includes('ja-x'), '1단계: box 2 는 7일 뒤에도 안 내밈');
    E(M.count(), { met: 1, lit: 1 }, 'count');
    // 복습 실패
    c.at('2026-12-04T09:00:00'); M.pass('ja-y', .9, 'stage');
    c.at('2026-12-05T09:00:00'); r = M.pass('ja-y', .5, 'due'); E([r.box, r.up], [1, false], '복습 못 넘음 → box 그대로');
    E(st.get('dkbeat.mem.ja-y').due, '2026-12-06', '복습 못 넘음 → due 다음 날');
    T(!M.due().includes('ja-y'), '못 넘은 날 다시 들를 곳에서 빠짐');
    r = M.pass('ja-y', 1, 'free'); E(r.box, 1, '못 넘은 같은 날 다시 쳐서 넘어도 안 오름');
    c.at('2026-12-06T09:00:00'); r = M.pass('ja-y', .8, 'due'); E(r.box, 2, '다음 날 넘음 → box 2');
    // mash · 79%
    c.at('2026-12-04T09:00:00'); M.pass('ja-w', 1, 'stage');
    c.at('2026-12-05T09:00:00'); r = M.pass('ja-w', 1, 'due', true); E(r.box, 1, '빈 자리 탭 50%↑(mash) → 떠올림 아님');
    c.at('2026-12-06T09:00:00'); r = M.pass('ja-w', .79, 'due'); E(r.box, 1, '맞힘 79% → 떠올림 아님');
    c.at('2026-12-07T09:00:00'); r = M.pass('ja-w', .8, 'due'); E(r.box, 2, '맞힘 80% → box 2');
    // 처음부터 못 넘음
    r = M.pass('ja-v', .4, 'stage'); E([r.box, r.up], [0, false], '처음 못 넘음 → box 0');
    r = M.pass('ja-v', .9, 'stage'); E([r.box, r.up], [1, true], '같은 날 넘음 → box 1(처음 통과)');
    E(M.get('ja-v').hist.length, 2, 'hist 쌓임'); for (let i = 0; i < 12; i++) M.pass('ja-v', .9, 'stage'); E(M.get('ja-v').hist.length, 8, 'hist 최근 8개');
    T(M.pass('', 1) === null && M.weak('ja-none') === null, '빈 id·처음 보는 곡 weak → null');
  }
  // ── 하루 상한 5 · 순서 · 장별
  {
    const st = mkStore(), c = clock('2026-12-04T09:00:00'), M = inst(st, c), ids = Array.from({ length: 8 }, (_, i) => 'ja-s' + i);
    ids.forEach((id, i) => M.pass(id, i === 6 ? .85 : .95, 'stage'));
    M.pass('ja-f0', .3, 'stage');
    c.at('2026-12-05T09:00:00'); M.weak('ja-s7');
    let d = M.today(); E([d.ids.length, d.total, d.done, d.max], [5, 9, 0, 5], '다음 날: 9곡 밀림 → 오늘 몫 5');
    E(d.ids.slice(0, 3), ['ja-f0', 'ja-s7', 'ja-s6'], '순서 = 못 넘음 → 점검 틀림 → 아슬 통과');
    M.pass('ja-f0', .9, 'due'); M.pass('ja-s7', .9, 'due'); M.pass('ja-s6', .3, 'due');
    d = M.today(); E([d.ids.length, d.done, d.total], [2, 3, 6], '3곡 복습 뒤 → 오늘 몫 2(5−3)');
    M.pass(d.ids[0], .9, 'due'); M.pass(d.ids[1], .9, 'due'); d = M.today(); E([d.ids.length, d.done], [0, 5], '5곡 뒤 → 0');
    M.pass(d.ids[0] || 'ja-s5', .9, 'due'); d = M.today(); T(d.ids.length === 0 && d.done >= 5, '상한 뒤 더 쳐도 오늘 몫 0');
    c.at('2026-12-06T09:00:00'); d = M.today(); T(d.done === 0 && d.ids.length >= 1 && d.ids.length <= 5, '다음 날 상한이 다시 5');
    const ch = M.chapter(['ja-s0', 'ja-s1', 'ja-s7', 'ja-f0', 'ja-new']);
    E(ch, { m: 5, lit: 3, met: 4, due: 1, open: false }, '장별 할 말(s0·s1·s7 다음 날 넘김 → 켜짐 3 · f0 는 처음 통과라 등불 · 오늘 다시 들를 차례 1)');
    T(M.chapter([]).m === 0 && M.chapter([]).open === false, '빈 장');
    const ch2 = inst(mkStore({ 'dkbeat.mem.mig': { v: 1 }, 'dkbeat.mem.p1': { v: 1, box: 2, due: '2027-01-01', hist: [], weak: 0 }, 'dkbeat.mem.p2': { v: 1, box: 2, due: '2027-01-01', hist: [], weak: 0 }, 'dkbeat.mem.p3': { v: 1, box: 1, due: '2027-01-01', hist: [], weak: 0 } }), c).chapter(['p1', 'p2', 'p3']);
    E([ch2.lit, ch2.open], [2, false], '2/3 = 67% → 말문 아직');
    E(inst(mkStore({ 'dkbeat.mem.mig': { v: 1 }, 'dkbeat.mem.p1': { v: 1, box: 2, due: '2027-01-01', hist: [], weak: 0 }, 'dkbeat.mem.p2': { v: 1, box: 2, due: '2027-01-01', hist: [], weak: 0 }, 'dkbeat.mem.p3': { v: 1, box: 2, due: '2027-01-01', hist: [], weak: 0 } }), c).chapter(['p1', 'p2', 'p3']).open, true, '3/3 → 말문 트임');
    E([M.lamp('ja-s0'), M.lamp('ja-s7'), M.lamp('ja-f0'), M.lamp('ja-s2'), M.lamp('ja-none')], [2, 2, 1, 1, 0], 'lamp');
  }
  // ── 보스 곡(약 3분)으로만 기록된 곡은 다시 들를 곳에서 빠짐 · 말 수에는 셈(12-04 웹 세션 요청)
  {
    const st = mkStore(), c = clock('2026-12-04T09:00:00'), M = inst(st, c);
    M.pass('ja-boss', .3, 'boss'); M.pass('ja-st', .3, 'stage'); M.pass('ja-bb', .95, 'boss');
    c.at('2026-12-05T09:00:00');
    T(!M.due().includes('ja-boss') && !M.due().includes('ja-bb'), '보스로만 친 곡은 다시 들를 곳에 없음');
    T(M.due().includes('ja-st'), '보통 곡은 그대로 다시 들를 곳');
    E(M.count().met, 1, '보스 곡도 말 수에는 셈(통과한 ja-bb)');
    M.pass('ja-bb', .3, 'stage'); c.at('2026-12-06T09:00:00'); T(M.due().includes('ja-bb'), '같은 곡을 보통 판에서 놓치면 다음 날 다시 들를 곳');
  }
  // ── 날짜 넘김(자정 · 해 · 달)
  {
    const st = mkStore(), c = clock('2026-12-31T23:59:30'), M = inst(st, c);
    M.pass('ja-n', .9, 'stage'); E(st.get('dkbeat.mem.ja-n').due, '2027-01-01', '12-31 밤 → due 1월 1일');
    T(!M.due().includes('ja-n'), '자정 전엔 아직 아님');
    c.at('2027-01-01T00:00:30'); T(M.due().includes('ja-n'), '자정 지나면 다시 들를 곳');
    const r = M.pass('ja-n', .9, 'due'); E([r.box, st.get('dkbeat.mem.ja-n').due], [2, '2027-01-08'], '새해 첫날 통과 → box 2 · due 1-8');
    E(st.get('dkbeat.mem.ja-n').hist[1].slice(0, 2), ['2027-01-01', 1], 'hist 띄운 일수 1');
    c.at('2027-02-28T22:00:00'); M.pass('ja-m', .9, 'stage'); E(st.get('dkbeat.mem.ja-m').due, '2027-03-01', '2월 끝 → 3월 1일');
    c.at('2027-03-01T00:00:01'); E(M.today().done, 0, '날이 바뀌면 오늘 복습 수 0부터');
  }
  // ── weak · 저장 막힘
  {
    const st = mkStore(), c = clock('2026-12-04T09:00:00'), M = inst(st, c);
    M.pass('ja-k', .9, 'stage'); c.at('2026-12-05T09:00:00'); M.pass('ja-k', .9, 'due'); E(box(st, 'ja-k'), 2, 'k box 2');
    c.at('2026-12-06T09:00:00'); M.weak('ja-k'); E([st.get('dkbeat.mem.ja-k').weak, st.get('dkbeat.mem.ja-k').due], [1, '2026-12-07'], 'weak → 다음 날');
    T(!M.due().includes('ja-k'), 'weak 은 다음 날부터'); c.at('2026-12-07T09:00:00'); T(M.due().includes('ja-k'), 'weak box 2 도 다시 들를 곳에');
    M.pass('ja-k', .9, 'due'); E([box(st, 'ja-k'), st.get('dkbeat.mem.ja-k').weak], [2, 0], '다른 날 넘으면 weak 풀림 · 칸은 안 내려감');
    c.at('2026-12-08T09:00:00'); M.pass('ja-k', .2, 'stage'); E([box(st, 'ja-k'), st.get('dkbeat.mem.ja-k').weak], [2, 1], 'box 2 못 넘음 → 칸 그대로 · weak');
    const bad = { keys() { throw new Error('막힘'); }, get() { throw new Error('막힘'); }, set() { throw new Error('막힘'); } }, B = DKMem.make({ store: bad });
    let thrown = 0; try { B.pass('ja-q', 1, 'stage'); B.weak('ja-q'); B.today(); B.due(); B.chapter(['ja-q']); B.count(); B.lamp('ja-q'); B.get('ja-q'); } catch (e) { thrown = 1; }
    E([thrown, B.due(), B.count()], [0, [], { met: 0, lit: 0 }], '저장 막힘 → 예외 없이 빈 값');
  }
  return { F, N };
}

module.exports = async function mem(br, { BASE, add, watchErrors, ctxOpt }) {
  const URL = BASE + 'tools/beat_check/mem_test.html';
  // ── ① 규칙 검산
  {
    const ctx = await br.newContext(ctxOpt(390, 800)); const p = await ctx.newPage(); const errs = watchErrors(p);
    const res = await p.goto(URL);
    if (!res || !res.ok()) { add('mem', 'rules', [`시험대 없음 ${URL}`]); await ctx.close(); return; }
    const r = await p.evaluate(`(${rules.toString()})()`);
    add('mem', 'rules', [...r.F, ...errs], `규칙 검산 ${r.N - r.F.length}/${r.N}`); await ctx.close();
  }
  // ── ② 진짜 localStorage 옮겨 담기 · 새로고침 · 기존 칸 그대로
  {
    const ctx = await br.newContext(ctxOpt(390, 800)); const p = await ctx.newPage(); const errs = watchErrors(p), f = [];
    await p.goto(URL);
    const seed = { 'dkbeat.journey': JSON.stringify({ v: 2, chapter: 0, stage: 1, heart: 4, sr: { 'ja-r1': { pass: 1, reps: 21 }, 'ja-r2': { pass: 1, reps: 21 } } }),
      'dkbeat.journey.log': JSON.stringify([{ why: 'quiz x', song: 'ja-r2' }]), 'dkbeat.reps.2026-11-01.ja-r1': '10', 'dkbeat.reps.2026-11-02.ja-r1': '11', 'dkbeat.reps.2026-11-02': '21',
      'dkbeat.feel.cur': '"bt"', 'dkbeat.feel.bt': JSON.stringify({ feelVer: 2, A: 215 }), 'dkbeat.set': JSON.stringify({ goal: 100 }) };
    await p.evaluate(s => { localStorage.clear(); for (const k in s) localStorage.setItem(k, s[k]); }, seed);
    await p.reload();
    const a = await p.evaluate(() => ({ c: DKMem.count(), d: DKMem.due(), mig: localStorage.getItem('dkbeat.mem.mig'), mem: Object.keys(localStorage).filter(k => k.startsWith('dkbeat.mem.')).sort().map(k => [k, localStorage.getItem(k)]) }));
    await p.reload();
    const b = await p.evaluate(() => ({ c: DKMem.count(), mem: Object.keys(localStorage).filter(k => k.startsWith('dkbeat.mem.')).sort().map(k => [k, localStorage.getItem(k)]) }));
    const rest = await p.evaluate(keys => keys.map(k => localStorage.getItem(k)), Object.keys(seed));
    if (a.c.met !== 2 || a.c.lit !== 1) f.push(`옮겨 담기 count ${JSON.stringify(a.c)} (기대 met 2 · lit 1)`);
    if (!a.d.includes('ja-r2')) f.push(`점검 틀림 곡이 다시 들를 곳에 없음 ${JSON.stringify(a.d)}`);
    if (!a.mig) f.push('dkbeat.mem.mig 없음');
    if (JSON.stringify(a.mem) !== JSON.stringify(b.mem)) f.push('새로고침 뒤 dkbeat.mem.* 가 바뀜');
    Object.keys(seed).forEach((k, i) => { if (rest[i] !== seed[k]) f.push(`기존 칸이 바뀜 ${k}`); });
    errs.forEach(x => f.push(x));
    add('mem', 'storage', f, `localStorage 옮겨 담기 met ${a.c.met} · lit ${a.c.lit} · 다시 들를 곳 ${a.d.join(',')} · 새로고침 뒤 같음 · 기존 칸 ${Object.keys(seed).length}개 그대로`); await ctx.close();
  }
  // ── ③ file://
  {
    const ctx = await br.newContext(ctxOpt(390, 800)); const p = await ctx.newPage(); const errs = watchErrors(p), f = [];
    await p.goto('file://' + path.join(__dirname, 'mem_test.html')); await p.waitForTimeout(150);
    const ok = await p.evaluate(() => typeof DKMem === 'object' && typeof DKMem.pass === 'function' && Array.isArray(DKMem.due()));
    if (!ok) f.push('file:// 로 열면 DKMem 없음'); errs.forEach(x => f.push(x));
    add('mem', 'file://', f, ok ? 'DKMem 로드' : ''); await ctx.close();
  }
};
