// 도카도카 비트 자동 점검 — run.sh 가 부른다(PORT · OUT 환경 변수). 사용: node check.js quick|full
// quick: 쪽마다 오류·가로 넘침·서비스 워커 + 9개 크기 × 장면(고르기·듣기·치기+판정 팝·결과) 겹침·잘림·칸 넘침 + 장면 고정(?shot=) 겹침 화면
// full : quick + 판정 오차(합성 탭) + 늦은 탭(자동 맞춤) + 판 도중 높이 바꾸기 + 길게 누르기(뗌 판정·경계·진짜 터치) + ⚡ power.js(power_check.js) + 표현 기억 칸 mem.js(mem_check.js)
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = process.env.ROOT || path.join(__dirname, '../..');
const ALL = require('./pages.js'), SIZES = ALL.SIZES;
const PAGES = ALL.filter(p => fs.existsSync(path.join(ROOT, p.file))), SKIP = ALL.filter(p => !PAGES.includes(p)).map(p => p.name);   // 아직 공개 안 된 페이지는 생략
const MODE = process.argv[2] || 'quick', PORT = process.env.PORT, OUT = process.env.OUT || path.join(__dirname, 'out');
const BASE = `http://127.0.0.1:${PORT}/`;
const LIM = { judgeMs: 10 };   // 판정 오차 한계(팀 규칙 §5: ≤ 10ms)
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) {
  console.log('Playwright 를 못 찾았어요. NODE_PATH=/home/kim-h/openclaw/node_modules 로 실행하거나 그 폴더에서 npm i playwright 하세요.'); process.exit(2);
}
fs.mkdirSync(OUT, { recursive: true });
const R = [];   // {check,page,ok,info,fails[],shot}
const add = (check, page, fails, info, shot) => { R.push({ check, page, ok: !fails.length, info: info || '', fails, shot }); };
let shotN = 0;
async function shot(p, name) { if (shotN >= 12) return ''; shotN++; const f = path.join(OUT, name.replace(/[^\w.-]+/g, '_') + '.png'); try { await p.screenshot({ path: f }); return f; } catch (e) { return ''; } }

// 「Blocked call to navigator.vibrate」= 시험 브라우저가 탭 전 진동을 막았다는 알림(실제 판에선 탭 뒤라 안 생김) → 오류로 안 셈
function watchErrors(p) {
  const errs = [];
  p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  p.on('console', m => { if (m.type() !== 'error') return; const u = (m.location() || {}).url || ''; if (u && !u.startsWith(BASE)) return; if (/fonts\.(googleapis|gstatic)/.test(m.text())) return; if (/Blocked call to navigator\.vibrate/.test(m.text())) return; errs.push('console: ' + m.text()); });
  return errs;
}
const ctxOpt = (w, h, sw) => ({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, ...(sw ? {} : { serviceWorkers: 'block' }) });
async function openGame(br, pg, w, h, q = '') {
  const ctx = await br.newContext(ctxOpt(w, h));
  await ctx.addInitScript(() => { localStorage.setItem('dkbeat.feel.cur', '"bt"'); localStorage.setItem('dkbeat.feel.bt', JSON.stringify({ feelVer: 2, A: 0, autoFit: 0, Asrc: 'manual' })); });
  const p = await ctx.newPage(); const errs = watchErrors(p);
  await p.goto(BASE + pg.file + q);
  if (pg.game !== false) await p.waitForFunction(() => typeof SONGS !== 'undefined' && SONGS.length > 0 && typeof info === 'function', null, { timeout: 20000 });   // 판이 없는 페이지(홈)는 곡 목록을 안 기다림
  if (pg.pre) { await p.evaluate(ex => (0, eval)(ex), pg.pre); await p.waitForFunction(() => SONGS.length > 0, null, { timeout: 20000 }); }   // 열자마자 돌릴 식(언어 고르기 등)
  await p.waitForTimeout(300);
  return { ctx, p, errs };
}
const pickSong = (p, q) => p.evaluate(q => { const i = q ? SONGS.findIndex(s => s.id === q || (info(s).ko || '').includes(q)) : -1; if (i >= 0) si = i; if (typeof pickUI === 'function') pickUI(); return S().id; }, q || '');
const startPlay = async p => { await p.evaluate(() => { askedCal = true; showPlay(); start(); }); await p.waitForFunction(() => playing, null, { timeout: 20000 }); };
const waitBeat = (p, b) => p.evaluate(async b => { const s = S(); while (playing && sNow() < b * s.B) await new Promise(r => setTimeout(r, 5)); }, b);
const songT = p => p.evaluate(() => { const s = S(); return { intro: s.intro, P: s.P, B: s.B }; });

// 한 장면 재기: 패드 글 겹침 · 패드 밖 잘림 · 글 가로 넘침 · 표현 칸 넘침 · 화면 가로 넘침 · 패드가 화면 밖
function measure(p, pg) {
  return p.evaluate(({ PS, BS, PV, ST }) => {
    const $ = q => document.querySelector(q), W = innerWidth, H = innerHeight, out = [];
    const pv = $('#playv'), playOn = pv && !pv.hidden;
    const pad = $('#pad'), pr = playOn && pad ? pad.getBoundingClientRect() : null;
    const vis = e => { if (!e) return false; const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0 || e.closest('[hidden]')) return false; const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0 && (e.tagName === 'BUTTON' || e.id === 'lamps' || (e.textContent || '').trim() !== ''); };
    // 판정 팝은 애니메이션 크기 말고 제 칸(레이아웃 상자)으로
    const lbox = e => { const op = e.offsetParent; const ob = op.getBoundingClientRect(); const top = ob.top + op.clientTop + e.offsetTop; return { top, bottom: top + e.offsetHeight, left: pr.left, right: pr.right }; };
    // 그려진 팝은 크기는 살리고 기울기(popRot ±6° 무작위)만 빼고 잰다 — 기울면 바깥 상자가 커져 0~4px 겹침이 들쭉날쭉(12-04)
    const flat = e => { const t = getComputedStyle(e).transform; if (t === 'none') return e.getBoundingClientRect(); const m = new DOMMatrix(t), sc = Math.hypot(m.a, m.b), o = e.style.transform; e.style.transform = `matrix(${sc},0,0,${sc},${m.e},${m.f})`; const b = e.getBoundingClientRect(); e.style.transform = o; return b; };
    if (pr && pr.height) {
      const it = PS.map(q => [q, $(q)]).filter(([q, e]) => vis(e)).map(([q, e]) => { const b = /pop/.test(q) && !(PV && q === '#pop') ? lbox(e) : PV && q === '#pop' ? flat(e) : e.getBoundingClientRect(); return { q, top: b.top, bot: b.bottom, l: b.left, r: b.right, sw: e.scrollWidth > e.clientWidth + 1 }; });
      for (let i = 0; i < it.length; i++) for (let j = i + 1; j < it.length; j++) { const a = it[i], c = it[j]; const dy = Math.min(a.bot, c.bot) - Math.max(a.top, c.top), dx = Math.min(a.r, c.r) - Math.max(a.l, c.l); if (dy > .5 && dx > .5) out.push(`겹침 ${a.q}×${c.q} ${dy.toFixed(1)}px`); }
      it.forEach(a => { if (a.top < pr.top - .5 || a.bot > pr.bottom + .5) out.push(`패드 밖 잘림 ${a.q}`); if (a.sw) out.push(`글 넘침 ${a.q}`); });
      if (pr.bottom > H + .5) out.push(`패드가 화면 밖 ${Math.round(pr.bottom)}>${H}`);
      const se = ST && $(ST[0]), sh = se ? Math.round(se.getBoundingClientRect().height) : null;
      if (se && sh < ST[1] * H) out.push(`무대가 작음 ${ST[0]} ${sh}px < 화면의 ${Math.round(ST[1] * 100)}%(${Math.round(ST[1] * H)}px)`);
      BS.forEach(q => document.querySelectorAll(q).forEach(e => { if (vis(e) && e.scrollWidth > e.clientWidth + 1) out.push(`칸 넘침 ${q} 「${(e.textContent || '').slice(0, 12)}」 ${e.scrollWidth}>${e.clientWidth}`); }));
    }
    if (document.documentElement.scrollWidth > W + .5) out.push(`화면 가로 넘침 ${document.documentElement.scrollWidth}>${W}`);
    const hx = new Set(); document.querySelectorAll('body *').forEach(e => { if (e.closest('[hidden]')) return; if (e.closest('.ov') && !e.closest('.ov.on')) return; const cs = getComputedStyle(e); if (cs.display === 'none' || cs.position === 'fixed' && cs.visibility === 'hidden') return; const b = e.getBoundingClientRect(); if (!b.width || !b.height) return; if (b.right <= W + .5 && b.left >= -.5) return; for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) { const ox = getComputedStyle(a).overflowX; if (ox !== 'visible') { const ab = a.getBoundingClientRect(); if (ab.right <= W + .5 && ab.left >= -.5) return; } } hx.add(e.id || e.className || e.tagName); });   // 잘라 내는 부모(overflow) 안이면 화면 밖으로 안 나감
    [...hx].slice(0, 4).forEach(x => out.push(`가로 넘침 ${x}`));
    return { out, padH: pr && pr.height ? Math.round(pr.height) : null, stH: ST && pr && pr.height && $(ST[0]) ? Math.round($(ST[0]).getBoundingClientRect().height) : null };
  }, { PS: pg.pad || [], BS: pg.board || [], PV: !!pg.popVisual, ST: pg.stageMin || null });
}

// ── quick ① 4쪽 연기 시험(오류 · 가로 넘침 · 서비스 워커)
async function smoke(br, pg) {
  const ctx = await br.newContext(ctxOpt(390, 844, true)); const p = await ctx.newPage(); const errs = watchErrors(p); const f = [];
  await p.goto(BASE + pg.file); await p.waitForTimeout(1200);
  const sw = await p.evaluate(() => Promise.race([navigator.serviceWorker ? navigator.serviceWorker.ready.then(r => r.active ? r.active.state : 'none') : 'none', new Promise(r => setTimeout(() => r('none'), 4000))]));
  const w = await p.evaluate(() => document.documentElement.scrollWidth);
  if (w > 390) f.push(`가로 넘침 ${w}>390`);
  if (pg.sw && sw === 'none') f.push('서비스 워커 안 붙음');
  errs.forEach(e => f.push(e));
  add('smoke', pg.name, f, `sw=${sw}`, f.length ? await shot(p, `smoke_${pg.name}`) : '');
  await ctx.close();
}
// ── quick ② 9개 크기 × 장면: 처음 크기로 연 뒤 창 크기를 바꿔 가며(바꿀 때 다시 맞추는 길도 함께 시험)
async function layout(br, pg) {
  const [w0, h0] = SIZES[0]; const { ctx, p, errs } = await openGame(br, pg, w0, h0); const f = [], padH = {}, stH = {};
  const song = await pickSong(p, pg.song);
  const sweep = async (scene, before) => { for (const [w, h] of SIZES) { await p.setViewportSize({ width: w, height: h }); if (before) await before(); await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))); await p.waitForTimeout(60);
    const m = await measure(p, pg); if (scene === 'call') { padH[w + 'x' + h] = m.padH; if (m.stH !== null) stH[w + 'x' + h] = m.stH; }
    if (m.out.length) { const s = await shot(p, `layout_${pg.name}_${scene}_${w}x${h}`); m.out.forEach(x => f.push(`${scene} ${w}x${h} ${x}${s ? ' → ' + s : ''}`)); } } };
  await sweep('pick');
  await p.setViewportSize({ width: w0, height: h0 }); await startPlay(p); const T = await songT(p);
  await waitBeat(p, T.intro + 1.0);
  if (pg.live) { const v = await p.evaluate(async ex => { const g = () => (0, eval)(ex); const a = g(); await new Promise(r => setTimeout(r, 250)); return [a, g()]; }, pg.live); if (!(v[1] > v[0])) f.push(`효과 시계가 멈춤 ${pg.live} ${v[0]}→${v[1]}(판 도중 0.25초 동안 안 감 · 히트스톱·팝·조각이 모두 멈춘 상태)`); }
  await waitBeat(p, T.intro + 1.3); await p.evaluate(() => pauseSong()); await sweep('call');
  await p.setViewportSize({ width: w0, height: h0 }); await p.evaluate(() => resumeSong()); await waitBeat(p, T.intro + T.P + .3); await p.evaluate(() => pauseSong());
  // 크기마다 판정 팝을 새로 띄우고(보이는 동안) 잰다
  // 팝은 처음 ~140ms 동안 크게 시작해 줄어드는 중(popScale 2.3 → 되튐) → 160ms 기다려 제 크기(머무름 구간)에서 잰다 · 바쁜 기계에서 3~4px 겹침이 들쭉날쭉하던 것(12-04)
  await sweep('hit', () => p.evaluate(a => pop(...a), pg.pop).then(() => p.waitForTimeout(160)));
  await p.evaluate(() => finish()); await p.waitForTimeout(1500); await sweep('result');   // 판정 팝이 사라진 뒤(실제 판도 마지막 공 뒤 2박 넘어 끝남)
  errs.forEach(e => f.push(e));
  add('layout', pg.name, f, `곡 ${song} · 패드 높이(듣기) ${Object.entries(padH).map(([k, v]) => k + ':' + v).join(' ')}${Object.keys(stH).length ? ` · 무대 높이(듣기) ${Object.entries(stH).map(([k, v]) => k + ':' + v).join(' ')}` : ''}`);
  await ctx.close();
}
// ── quick ③ 장면 고정(?shot=) × 9개 크기: 겹침 화면 안 글끼리 겹침 · 글 넘침 · 버튼이 화면 밖 · 가로 넘침
//   pages.js 의 shots: [{ q, root, play?, qs? }] · shotQs: ['', 'set=…', 'song=…'] (덧붙일 주소 · 장면별 qs 가 있으면 그것) · shotReady: SHOT_READY===1 기다림
function measureShot(p, root, skip) {
  return p.evaluate(({ root, skip }) => {
    const W = innerWidth, H = innerHeight, out = [], R = document.querySelector(root);
    if (!R || getComputedStyle(R).display === 'none') return ['장면이 안 뜸 ' + root];
    const shown = e => { const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0 || e.closest('[hidden]')) return false; const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0; };
    const own = e => [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
    const scroller = e => { for (let a = e.parentElement; a && a !== R.parentElement; a = a.parentElement) { const oy = getComputedStyle(a).overflowY; if (oy === 'auto' || oy === 'scroll') return a; } return null; };
    const SK = skip && document.querySelector(skip);
    const L = [...R.querySelectorAll('*')].filter(e => ((own(e) || e.tagName === 'BUTTON') && shown(e) && !e.closest('button:not(:scope)') || e.tagName === 'BUTTON' && shown(e)) && !e.closest('rt') && !(SK && SK.contains(e)));   // 후리가나(rt)는 글자 위에 얹는 것 · skip(패드)은 measure() 가 잼
    // 기울인 도장·커졌다 작아지는 팝 같은 transform 은 돌림·크기만 빼고 잼(돌린 상자의 모서리는 실제 그림이 아님) · 자리 옮김(가운데 맞춤 translate)은 둠
    const box = e => { const tf = []; for (let a = e; a && a !== R; a = a.parentElement) { const t = getComputedStyle(a).transform; if (t !== 'none') { const m = new DOMMatrix(t); tf.push([a, a.style.transform]); a.style.transform = `translate(${m.e}px,${m.f}px)`; } } const b = e.getBoundingClientRect(); tf.forEach(([a, t]) => a.style.transform = t); return { top: b.top, bottom: b.bottom, left: b.left, right: b.right }; };
    // 스크롤 칸 안 글은 칸이 보여 주는 부분만(칸 밖으로 스크롤된 줄은 가려져 있음)
    const clip = (b, sc) => { if (!sc) return b; const s = sc.getBoundingClientRect(); return { top: Math.max(b.top, s.top), bottom: Math.min(b.bottom, s.bottom), left: b.left, right: b.right }; };
    const it = [...new Set(L)].map(e => { const sc = scroller(e); return { e, n: e.id ? '#' + e.id : e.className ? '.' + String(e.className).split(' ')[0] : e.tagName.toLowerCase(), b: clip(box(e), sc), sc }; }).filter(a => a.b.bottom - a.b.top > 0);
    // 큰 글씨 안의 글 조각(inline)은 글자 상자가 줄 높이보다 커서 이웃 줄과 거짓으로 겹침 → 부모 줄을 이미 재면 뺌
    for (let k = it.length - 1; k >= 0; k--) { const e = it[k].e; if (getComputedStyle(e).display === 'inline' && it.some(o => o.e === e.parentElement)) it.splice(k, 1); }
    const fixedOf = e => { for (let a = e; a && a !== document.body; a = a.parentElement) if (getComputedStyle(a).position === 'fixed' && a !== R) return a; return null; };
    it.forEach(a => a.fx = fixedOf(a.e));
    for (let i = 0; i < it.length; i++) for (let j = i + 1; j < it.length; j++) { const a = it[i], c = it[j]; if (a.e.contains(c.e) || c.e.contains(a.e)) continue;
      if ((a.sc && c.fx && !c.fx.contains(a.sc)) || (c.sc && a.fx && !a.fx.contains(c.sc))) continue;   // 스크롤 줄이 고정 막대 밑으로 지나감 → 아래 「끝까지 내려도 가려짐」으로 봄
      const dy = Math.min(a.b.bottom, c.b.bottom) - Math.max(a.b.top, c.b.top), dx = Math.min(a.b.right, c.b.right) - Math.max(a.b.left, c.b.left);
      const hmin = Math.min(a.b.bottom - a.b.top, c.b.bottom - c.b.top);   // 아주 큰 글씨는 글자 상자가 줄 높이를 몇 px 넘음 → 3px 넘게 · 작은 상자 높이의 8% 넘게 겹칠 때만
      if (dy > Math.max(3, hmin * .08) && dx > 2) out.push(`겹침 ${a.n}×${c.n} ${dy.toFixed(0)}×${dx.toFixed(0)}px`); }
    // 고정 막대(버튼 줄) 밑으로 지나가는 스크롤 칸: 끝까지 내렸을 때 마지막 줄이 막대 위로 올라오는지
    new Set(it.filter(a => a.sc).map(a => a.sc)).forEach(sc => { const bars = it.filter(a => a.fx && !a.fx.contains(sc)).map(a => a.fx); if (!bars.length) return;
      const top = Math.min(...bars.map(b => b.getBoundingClientRect().top)), y0 = sc.scrollTop; sc.scrollTop = sc.scrollHeight;
      const bot = Math.max(...it.filter(a => a.sc === sc && !a.fx).map(a => a.e.getBoundingClientRect().bottom)); sc.scrollTop = y0;
      if (bot > top + 2) out.push(`끝까지 내려도 버튼 줄에 가려짐 ${sc.id ? '#' + sc.id : sc.className} ${Math.round(bot - top)}px`); });
    it.forEach(a => { const e = a.e, cs = getComputedStyle(e); if (e.scrollWidth > e.clientWidth + 1 && cs.overflowX !== 'visible' && cs.textOverflow !== 'ellipsis') out.push(`글 넘침 ${a.n} 「${(e.textContent || '').trim().slice(0, 10)}」`);
      if (a.b.left < -.5 || a.b.right > W + .5) out.push(`화면 밖(가로) ${a.n}`);
      if (!a.sc && (a.b.top < -.5 || a.b.bottom > H + .5)) out.push(`화면 밖(세로) ${a.n} ${Math.round(a.b.top)}~${Math.round(a.b.bottom)}/${H}`);
      if (a.sc) { const sb = a.sc.getBoundingClientRect(); if (sb.bottom > H + .5) out.push(`스크롤 칸이 화면 밖 ${a.sc.id ? '#' + a.sc.id : a.sc.className}`); } });
    if (document.documentElement.scrollWidth > W + .5) out.push(`화면 가로 넘침 ${document.documentElement.scrollWidth}>${W}`);
    return [...new Set(out)];
  }, { root, skip: skip || null });
}
async function shots(br, pg) {
  const f = [], wn = []; let n = 0; const qsAll = pg.shotQs || [''];
  for (const s of pg.shots) for (const qx of s.qs || qsAll) {
    const tag = `${s.q}${qx ? '(' + qx + ')' : ''}`;
    const [w0, h0] = SIZES[0]; const { ctx, p, errs } = await openGame(br, pg, w0, h0, `?shot=${s.q}${qx ? '&' + qx : ''}`);
    const F = s.warn || pg.shotWarn ? wn : f, ign = (s.ignore || []).map(x => new RegExp(x));   // 장면별 warn = 알리기만 · ignore = 뺄 겹침(정규식)
    if (s.ready || pg.shotReady) { const ok = await p.waitForFunction(() => window.SHOT_READY === 1, null, { timeout: 15000 }).then(() => 1, () => 0); if (!ok) { f.push(`${tag} 준비 신호(SHOT_READY) 안 옴`); await ctx.close(); continue; } }
    else await p.waitForTimeout(400);
    for (const [w, h] of SIZES) { await p.setViewportSize({ width: w, height: h }); await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))); await p.waitForTimeout(60); n++;
      const m = await measureShot(p, s.root, s.play ? '#pad' : null); if (s.play) m.push(...(await measure(p, pg)).out);   // 판 화면 장면: 패드 글·표현 칸 점검도 함께
      const mm = [...new Set(m)].filter(x => !ign.some(r => r.test(x)));
      if (mm.length) { const sh = await shot(p, `shot_${pg.name}_${s.q}_${(qx || 'def').replace(/\W+/g, '_')}_${w}x${h}`); mm.forEach(x => F.push(`${tag} ${w}x${h} ${x}${sh ? ' → ' + sh : ''}`)); } }
    errs.forEach(e => f.push(`${tag} ${e}`)); await ctx.close();
  }
  const info = `${pg.shots.map(s => s.q).join('·')} × ${qsAll.map(x => x || '기본').join('·')} × 9크기 = ${n}화면`;
  add('shots', pg.name, f, info + (wn.length ? ` · 경고 ${wn.length}개(막지 않음)` : '')); if (wn.length) R[R.length - 1].warns = wn;   // 경고 장면의 문제는 알리기만(오류·장면 안 뜸은 막음)
}
// ── full ① 판정 오차: 지연 보정 0 · 음표 시각에 합성 탭 → (엔진 판정 오차 − 실제로 쏜 늦음)
async function timing(br, pg) {
  const { ctx, p, errs } = await openGame(br, pg, 390, 844); const f = [];
  const song = await pickSong(p, pg.song);
  const r = await p.evaluate(async name => {
    V.A = 0; V.autoFit = 0; askedCal = true; showPlay(); start(); while (!playing) await new Promise(r => setTimeout(r, 10));
    const yieldT = () => new Promise(r => setTimeout(r, 0));
    const waitCt = async tgt => { const w = (tgt - actx.currentTime) * 1000 - 20; if (w > 0) await new Promise(r => setTimeout(r, w)); while (actx.currentTime < tgt) await yieldT(); };
    const tap = () => document.getElementById('pad').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'touch' }));
    const isB = typeof balls !== 'undefined' && Array.isArray(balls) && balls.length, L = isB ? balls : notes;
    const T = n => n.T !== undefined ? n.T : n.t, D = n => n.d !== undefined && n.T !== undefined ? n.d : n.jt - n.t;
    const list = L.slice().sort((a, b) => T(a) - T(b)).filter(n => !n.type || n.type === 'tap').slice(0, 8); const out = [];
    for (const n of list) { const tgt = t0 + latP + T(n); await waitCt(tgt); const late = (actx.currentTime - tgt) * 1000; tap(); await new Promise(r => setTimeout(r, 30)); out.push({ st: n.st, e: n.st ? D(n) * 1000 - late : null }); }
    finish(); return out;
  }, pg.name);
  const e = r.filter(x => x.e !== null).map(x => Math.abs(x.e)), mx = e.length ? Math.max(...e) : NaN, mean = e.reduce((a, b) => a + b, 0) / (e.length || 1);
  if (e.length !== r.length) f.push(`판정 안 된 탭 ${r.length - e.length}/${r.length}`);
  if (!(mx <= LIM.judgeMs)) f.push(`판정 오차 최대 ${mx.toFixed(1)}ms > ${LIM.judgeMs}`);
  errs.forEach(x => f.push(x));
  add('timing', pg.name, f, `곡 ${song} · 탭 ${r.length} · 오차 최대 ${mx.toFixed(1)} 평균 ${mean.toFixed(1)}ms · ${r.map(x => x.st || '-').join(',')}`);
  await ctx.close(); return mx;
}
// ── full ①-2 늦은 탭(12-04 · 웹 세션 late.cjs 방식): 사람이 「들린 박」에 일정하게 늦게 침(지연 보정 A=0 · 자동 맞춤 켬)
//   → 두 반복 안에 A 가 늦음 근처로 옮겨지고, 그 뒤 반복은 놓친 칸 없이 · 마지막 반복은 모두 perfect 여야(늦은 탭이 다음 음표에 붙어 칸이 한 칸씩 밀리던 고장)
async function lateTap(br, pg, LATE) {
  const ctx = await br.newContext(ctxOpt(390, 844));
  await ctx.addInitScript(() => { localStorage.setItem('dkbeat.feel.cur', '"bt"'); localStorage.setItem('dkbeat.feel.bt', JSON.stringify({ feelVer: 2, A: 0, autoFit: 1, Asrc: 'manual' })); });
  const p = await ctx.newPage(); const errs = watchErrors(p); const f = [];
  await p.goto(BASE + pg.file);
  await p.waitForFunction(() => typeof SONGS !== 'undefined' && SONGS.length > 0 && typeof info === 'function', null, { timeout: 20000 });
  if (pg.pre) { await p.evaluate(ex => (0, eval)(ex), pg.pre); await p.waitForFunction(() => SONGS.length > 0, null, { timeout: 20000 }); }
  await p.waitForTimeout(300);
  const song = await pickSong(p, pg.song);
  const r = await p.evaluate(async ([LATE, CY]) => {
    askedCal = true; showPlay(); start(); while (!playing) await new Promise(r => setTimeout(r, 10));
    const tap = async tg => { while (sNow() < tg - .02) await new Promise(r => setTimeout(r, 5)); while (sNow() < tg) await new Promise(r => setTimeout(r, 0)); press('p1', 100, 100); setTimeout(() => { try { release('p1'); } catch (e) {} }, 30); };
    const NS = notes.filter(n => n.c < CY).sort((a, b) => a.t - b.t);
    for (const n of NS) await tap(n.t + LATE / 1000);
    const endT = NS[NS.length - 1].te + 1.3; while (sNow() < endT) await new Promise(r => setTimeout(r, 20));
    const cyc = []; for (let c = 0; c < CY; c++) cyc.push(notes.filter(n => n.c === c).sort((a, b) => a.t - b.t).map(n => (n.st || '-')[0]).join(''));
    const A1 = V.A; stopSong(); return { cyc, A1 };
  }, [LATE, 4]);
  const tail = r.cyc.slice(2), last = r.cyc[r.cyc.length - 1];
  if (!tail.every(c => /^[pg]+$/.test(c))) f.push(`두 반복 뒤에도 놓친 칸 ${tail.join(' ')}`);
  if (!/^p+$/.test(last)) f.push(`마지막 반복이 모두 perfect 가 아님 ${last}`);
  if (!(r.A1 >= LATE - 40 && r.A1 <= LATE + 40)) f.push(`지연 보정이 늦음 근처로 안 옮겨짐 A=${Math.round(r.A1)}(늦음 ${LATE})`);
  errs.forEach(x => f.push(x));
  add('late', pg.name, f, `곡 ${song} · 늦음 ${LATE}ms · 칸판정 ${r.cyc.join(' ')} · A 0→${Math.round(r.A1)}`);
  await ctx.close();
}
// ── full ② 판 도중 높이 바꾸기(주소창이 나타났다 사라짐)
async function resizePlay(br, pg) {
  const { ctx, p, errs } = await openGame(br, pg, 412, 800); const f = [];
  await pickSong(p, pg.song); await startPlay(p); const T = await songT(p); await waitBeat(p, T.intro + .5);
  for (const h of [700, 560, 732, 800]) { await p.setViewportSize({ width: 412, height: h }); await p.waitForTimeout(350); const m = await measure(p, pg); if (m.out.length) { const s = await shot(p, `resize_${pg.name}_412x${h}`); m.out.forEach(x => f.push(`412x${h} ${x}${s ? ' → ' + s : ''}`)); } }
  errs.forEach(x => f.push(x)); add('resize', pg.name, f, '412×800→700→560→732→800'); await ctx.close();
}
// ── full ③ 길게→떼기: 뗌 판정 오차(키·포인터 번갈아 · 뗌 0/−30/+30/−90 ms) · 키 자동 반복 무시 (scratchpad/power/hold_rel.js)
async function hold(br, pg) {
  const { ctx, p, errs } = await openGame(br, pg, 390, 800, '?dev=1'); const f = [];
  const ok = await p.evaluate(() => { si = SONGS.findIndex(s => s.id === 'test-offbeat'); return si >= 0; });
  if (!ok) { add('hold', pg.name, ['?dev=1 시험 곡 test-offbeat 없음']); await ctx.close(); return; }
  await p.evaluate(() => { showPlay(); start(); }); await p.waitForFunction(() => playing && notes.length > 0);
  const res = await p.evaluate(async () => {
    const L = [], REL = [0, -30, 30, -90];
    const wait = async tgt => { for (;;) { const r = tgt - tJ(); if (r <= 0) return; if (r > .03) await new Promise(o => setTimeout(o, (r - .02) * 1000)); else await new Promise(o => setTimeout(o, 0)); } };
    const ev = []; notes.filter(n => n.c < 4).forEach(n => { const usePtr = n.c % 2 === 1;
      if (n.type === 'tap') { ev.push({ at: n.t, k: 'down', n, usePtr }); ev.push({ at: n.t + .08, k: 'up', n, usePtr }); }
      else { const off = REL[n.c % REL.length] / 1000; ev.push({ at: n.t, k: 'down', n, usePtr }); ev.push({ at: n.t + .3, k: 'repeat', n, usePtr }); ev.push({ at: n.te + off, k: 'up', n, usePtr, off }); } });
    ev.sort((a, b) => a.at - b.at); const pad = document.getElementById('pad');
    for (const e of ev) { await wait(e.at); const fire = tJ();
      if (e.k === 'repeat') { if (!e.usePtr) dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyF', repeat: true, bubbles: true })); continue; }
      if (e.usePtr) { const r = pad.getBoundingClientRect(), o = { pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, bubbles: true, cancelable: true };
        if (e.k === 'down') pad.dispatchEvent(new PointerEvent('pointerdown', o)); else dispatchEvent(new PointerEvent('pointerup', o)); }
      else dispatchEvent(new KeyboardEvent(e.k === 'down' ? 'keydown' : 'keyup', { code: 'KeyF', bubbles: true, cancelable: true }));
      if (e.n.type === 'hold' && e.k === 'up') { const n = e.n; L.push({ hold: 1, st: n.st, e: n.st ? (n.te + (n.jt - n.t) - fire) * 1000 : null }); }
      if (e.n.type === 'tap' && e.k === 'down') L.push({ st: e.n.st, e: e.n.st ? (e.n.jt - fire) * 1000 : null }); }
    finish(); return L;
  });
  const H = res.filter(x => x.hold), Tp = res.filter(x => !x.hold), mx = a => Math.max(...a.filter(x => x.e !== null).map(x => Math.abs(x.e)));
  if (!H.length) f.push('hold 음표 없음');
  if (res.some(x => x.e === null)) f.push(`판정 안 됨 ${res.filter(x => x.e === null).length}/${res.length}`);
  if (!(mx(H) <= LIM.judgeMs)) f.push(`뗌 판정 오차 최대 ${mx(H).toFixed(1)}ms`);
  if (Tp.length && !(mx(Tp) <= LIM.judgeMs)) f.push(`탭 판정 오차 최대 ${mx(Tp).toFixed(1)}ms`);
  errs.forEach(x => f.push(x));
  add('hold', pg.name, f, `뗌 ${H.length}개 최대 ${mx(H).toFixed(1)}ms · 탭 ${Tp.length}개 최대 ${Tp.length ? mx(Tp).toFixed(1) : '-'}ms`); await ctx.close();
}
// ── full ④ 길게 누르기 경계: 누르는 도중 pointercancel · 너무 일찍 뗌 → 둘 다 판정이 끝나야(멈춘 hold 없음) (scratchpad/power/edge.js)
async function holdEdge(br, pg) {
  const { ctx, p, errs } = await openGame(br, pg, 390, 800, '?dev=1'); const f = [];
  await p.evaluate(() => { si = SONGS.findIndex(s => s.id === 'test-offbeat'); showPlay(); start(); }); await p.waitForFunction(() => playing && notes.length > 0);
  const r = await p.evaluate(async () => {
    const wait = async tgt => { for (;;) { const r = tgt - tJ(); if (r <= 0) return; if (r > .03) await new Promise(o => setTimeout(o, (r - .02) * 1000)); else await new Promise(o => setTimeout(o, 0)); } };
    const pad = document.getElementById('pad'), R = pad.getBoundingClientRect(), o = id => ({ pointerId: id, pointerType: 'touch', isPrimary: true, clientX: R.left + R.width / 2, clientY: R.top + R.height / 2, bubbles: true, cancelable: true });
    const H = notes.filter(n => n.type === 'hold'), out = {};
    await wait(H[0].t); pad.dispatchEvent(new PointerEvent('pointerdown', o(3))); await wait((H[0].t + H[0].te) / 2); dispatchEvent(new PointerEvent('pointercancel', o(3))); await wait(H[0].te + .3);
    out.cancel = { st: H[0].st, hold: H[0].hold };
    await wait(H[1].t); pad.dispatchEvent(new PointerEvent('pointerdown', o(4))); await wait(H[1].te - .4); dispatchEvent(new PointerEvent('pointerup', o(4))); await wait(H[1].te + .3);
    out.early = { st: H[1].st, hold: H[1].hold }; finish(); return out;
  });
  if (!r.cancel.st || r.cancel.hold === 'on') f.push(`pointercancel 뒤 hold 가 안 끝남 ${JSON.stringify(r.cancel)}`);
  if (!r.early.st || r.early.st === 'perfect') f.push(`일찍 뗌이 PERFECT 거나 판정 없음 ${JSON.stringify(r.early)}`);
  errs.forEach(x => f.push(x)); add('holdEdge', pg.name, f, `취소 ${r.cancel.st}/${r.cancel.hold} · 일찍 뗌 ${r.early.st}/${r.early.hold}`); await ctx.close();
}
// ── full ⑤ 진짜 터치 1.2초 길게 누르기(CDP): 메뉴·글자 선택·pointercancel 이 없어야 (scratchpad/power/longpress.js)
async function longpress(br, pg) {
  const { ctx, p, errs } = await openGame(br, pg, 390, 800); const f = [];
  await p.evaluate(() => { showPlay(); window.__EV = []; for (const k of ['pointerdown', 'pointerup', 'pointercancel', 'contextmenu', 'selectstart', 'touchcancel']) addEventListener(k, () => __EV.push(k), { capture: true }); });
  const b = await p.evaluate(() => { const r = document.getElementById('pad').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height * .7 }; });
  const c = await ctx.newCDPSession(p);
  await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: b.x, y: b.y }] }); await p.waitForTimeout(1200);
  await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.waitForTimeout(300);
  const ev = await p.evaluate(() => __EV), sel = await p.evaluate(() => String(getSelection()));
  for (const k of ['contextmenu', 'selectstart', 'pointercancel', 'touchcancel']) if (ev.includes(k)) f.push(`길게 누르기에 ${k}`);
  if (!ev.includes('pointerdown') || !ev.includes('pointerup')) f.push(`누름/뗌 이벤트 부족 ${ev.join(',')}`);
  if (sel) f.push(`글자가 선택됨 「${sel.slice(0, 12)}」`);
  errs.forEach(x => f.push(x)); add('longpress', pg.name, f, ev.join(',')); await ctx.close();
}

(async () => {
  const t0 = Date.now();
  const br = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--audio-buffer-size=128'] });
  const games = PAGES.filter(p => p.game);
  // 레이아웃·연기 시험은 함께(시계와 무관) · 판정 시험은 하나씩(부하가 오차를 거짓으로 키움)
  await Promise.all([...PAGES.map(pg => smoke(br, pg)), ...games.map(pg => layout(br, pg)), ...(process.env.NOSHOT ? [] : PAGES.filter(p => p.shots).map(pg => shots(br, pg)))]);   // noshot = 장면 고정 뺌(작업 중 빠른 확인)
  let jmax = null;
  if (MODE === 'full') {
    for (const pg of games) { const m = await timing(br, pg); jmax = Math.max(jmax || 0, m); }
    await Promise.all(games.filter(g => g.late).flatMap(pg => [300, 480].map(L => lateTap(br, pg, L))));   // 늦음 허용 폭이 커서(±수십 ms) 함께 돌려도 됨
    for (const pg of games.filter(g => g.hold)) { await hold(br, pg); await holdEdge(br, pg); }
    await Promise.all([...games.map(pg => resizePlay(br, pg)), ...games.map(pg => longpress(br, pg))]);
    await require('./power_check.js')(br, { BASE, add, watchErrors, ctxOpt, LIM });   // ⚡ power.js(게임 파일과 떼어 시험대로)
    await require('./mem_check.js')(br, { BASE, add, watchErrors, ctxOpt });   // 표현 기억 칸 mem.js(시험대 mem_test.html · 가짜 시계)
  }
  await br.close();
  if (SKIP.length) console.log(`생략   파일 없음: ${SKIP.join(' · ')}`);
  if (process.env.NOSHOT) console.log(`생략   장면 고정(noshot): ${PAGES.filter(p => p.shots).map(p => p.name).join(' · ')} — 공개 전에는 noshot 없이 돌리세요`);
  const sec = ((Date.now() - t0) / 1000).toFixed(0), bad = R.filter(r => !r.ok), nf = R.reduce((a, r) => a + r.fails.length, 0);
  for (const r of R) { console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${r.check.padEnd(9)} ${r.page.padEnd(9)} ${r.info}`); r.fails.slice(0, +(process.env.SHOW || 8)).forEach(x => console.log('       - ' + x)); (r.warns || []).slice(0, +(process.env.SHOW || 8)).forEach(x => console.log('       ! ' + x)); if (r.fails.length > +(process.env.SHOW || 8)) console.log(`       … 외 ${r.fails.length - +(process.env.SHOW || 8)}개`); if (r.shot) console.log('       스크린샷 ' + r.shot); }
  const cnt = re => R.reduce((a, r) => a + r.fails.filter(x => re.test(x)).length, 0);
  console.log(`${bad.length ? 'FAIL' : 'PASS'} ${MODE}${process.env.NOSHOT ? '(noshot)' : ''} · 시험 ${R.length - bad.length}/${R.length} 통과 · 겹침 ${cnt(/겹침/)} · 넘침 ${cnt(/넘침|화면 밖|잘림/)} · 오류 ${cnt(/^(pageerror|console)|pageerror:|console:/)}${jmax !== null ? ` · 판정 오차 최대 ${jmax.toFixed(1)}ms` : ''} · ${sec}초${bad.length ? ` · 스크린샷 ${OUT}` : ''}`);
  process.exit(bad.length ? 1 : 0);
})().catch(e => { console.log('FAIL 점검 도구 자체 오류: ' + (e && e.stack || e)); process.exit(3); });
