/* 도카도카 비트 · 표현 기억 칸 공통 파일 mem.js (12-04 · dokabeat-game-engineer · 앱 세션 파일)
   정본: docs/beat_ux/design/JOURNEY_PERSONAL_v1.md §6-1 A-P1 · §6-4(옮겨 담기) · §3-1(다시 들를 곳 순서) · §7-1(1단계 수치)
   보통 스크립트(type="module" 아님) → 폴더째 복사·파일 바로 열기(file://)에서도 돈다. 그림·소리 없음 · 시계 안 씀(날짜만).

   ── 부르는 법(웹 세션 stage.html) ─────────────────────────────────────────
   불러오기: <script src="mem.js?v=1"></script>   (stage 의 주 스크립트보다 앞 · 못 읽어도 페이지는 돈다)
   가드 한 줄: 모든 부름을 `window.DKMem&&DKMem.x(…)` 로. 읽는 곳은 `const M=window.DKMem; const c=M?M.chapter(ids):null; if(c){…}`
     → mem.js 가 없거나(오프라인 첫 실행·읽기 실패) 저장이 막혀도 stage 는 지금처럼 돈다. 함수는 예외를 밖으로 던지지 않는다.

   함수(모두 「오늘」 = 폰 날짜 toLocaleDateString('sv') · 반복 수 dkbeat.reps.<날> 과 같은 기준)
     DKMem.pass(id, pg, kind, mash)  판 끝 기록 — 곡 하나가 끝날 때(jSongEnd) 한 번.
         id = 곡 id · pg = 맞힘 비율 0~1((P+G)/음표) · kind = 'stage'|'boss'|'due'(다시 들를 곳 판)|'free' 등 글(기록용)
         · 'boss' 로만 기록된 곡은 today()/due() 에 안 나옴(말 수에는 셈)
         mash = 빈 자리 탭이 음표 수의 50% 를 넘었나(st2 의 별 ★1 상한과 같은 잣대 · r.extra>.5*r.n) → 참이면 떠올림으로 안 침
         → {box, lit, up, review}  box 0~2 · lit = box≥2(할 수 있는 말) · up = 이번에 칸이 올랐나(등 켜짐 연출용) · review = 다시 들를 차례였던 곡인가
           (id 가 없으면 null)
     DKMem.weak(id)            점검·보스 문제에서 그 곡 말을 틀림 → 다음 날 다시 들를 곳 앞쪽에 섬(♥·별·동전과 무관) → 같은 모양 {box,…} 또는 null(처음 보는 곡)
     DKMem.today()             오늘 다시 들를 곳 → {ids:[곡 id…](오늘 몫 · 최대 5 − 오늘 이미 한 수), total(밀린 곡 전체), done(오늘 이미 복습한 곡 수), max:5}
                                순서 = ① 못 넘은 곡(box 0) ② 점검에서 틀린 말(weak) ③ 아슬 통과(맞힘 80~89%) ④ 다시 만날 날이 된 곡 · 같은 묶음 안에서는 오래 밀린 것 → 칸 낮은 것
     DKMem.due()               today().ids 만(배열 · 최대 5)
     DKMem.chapter(ids)        장별 「할 말 N/M」 — ids = 그 장 곡 id 목록(stage 가 이미 아는 곡 목록 그대로)
                                → {m: 곡 수, lit: 켜짐(2칸↑) 수, met: 만난(1칸↑) 수, due: 그 장에서 다시 들를 차례인 곡 수, open: lit/m ≥ 70%(말문 트임)}
                                칩 글 「이 장에서 할 말 lit/m」 · 접힌 장 「말 lit/m」 · 등에 하늘 점선 = due>0
     DKMem.count()             전체 → {met, lit} · 홈·지도 머리 「할 수 있는 말 lit」
     DKMem.lamp(id)            간판 등 하나 → 0 아직 · 1 등불(통과) · 2 켜짐(다른 날 다시 통과)
     DKMem.get(id)             칸 하나 복사본 또는 null(시험·간판 「×반복」 옆 정보용)
     DKMem.migrate()           옮겨 담기를 지금 돌림(보통은 필요 없음 · 어느 함수든 처음 불릴 때 한 번 저절로) → dkbeat.mem.mig 값
     DKMem.make({store, now})  따로 쓰는 판(시험·장면 고정용) · store = {keys(), get(k), set(k,v)} · now = () => Date
     DKMem.MAX = 5 · DKMem.PASS = 0.8 · DKMem.OPEN = 0.7 · DKMem.VER

   ── 저장 칸 ─────────────────────────────────────────────────────────────
     dkbeat.mem.<곡 id> = {v:1, box:0~2, due:'YYYY-MM-DD', first, last, miss?, hist:[[날, 띄운 일수, 맞음 0/1, kind]] 최근 8개, weak:0/1, pg}
       box 0 = 못 넘음 · 1 = 등불(통과) · 2 = 켜짐(다른 날 다시 통과 · 「할 수 있는 말」)  — 1단계는 2칸까지(7일 뒤 칸은 2단계 mem.js 2판)
       last = 마지막으로 넘은 날 · miss = 마지막으로 못 넘은 날 · pg = 마지막 맞힘 비율
     dkbeat.mem.day = {d:'오늘', ids:[오늘 복습한 곡]}  하루 상한(5)을 세는 칸
     dkbeat.mem.mig = {v:1, at, n}  옮겨 담기를 했다는 표시(있으면 다시 안 함)
     이 파일은 dkbeat.mem.* 만 쓴다. dkbeat.journey · dkbeat.journey.log · dkbeat.reps.* · dkbeat.clear.* 는 읽기만 · dkbeat.feel.* 는 건드리지 않는다.

   ── 1단계 칸 규칙(S1c · 통과 = 맞힘 80% 이상이고 mash 아님) ─────────────────────
     처음 통과 → box 1 · due 다음 날              처음인데 못 넘음 → box 0 · due 다음 날
     다른 날 다시 통과(box 1) → box 2 · due +7(1단계에서는 내밀지 않고 적어만 둠)
     같은 날 다시 통과 → 그대로                    다시 들를 곳 못 넘음 → box 그대로 · due 다음 날 · (box 2 였으면 weak)
     칸은 내려가지 않는다(밀려도 · 틀려도). 다시 들를 곳 = (box ≤1 이거나 weak) 이고 due ≤ 오늘 · 하루 최대 5곡.

   ── 「연타·한자리 몰아 치기로는 켜짐(box 2)이 안 된다」가 지켜지는 곳 ──────────────
     ① 한자리 몰아 치기: pass() 의 `sameDay` — box 1→2 는 「마지막으로 넘은 날(last)보다 뒤의 날」에 넘을 때만.
        같은 날 몇 번을 넘어도 box 는 그대로다. 그날 이미 못 넘은 복습(miss = 오늘)을 같은 날 다시 쳐서 넘어도 안 오른다(다음 날 다시).
     ② 연타: 엔진의 연타 규칙(판정 탭 앞 2×winB 안 3탭 → 최대 GOOD · 규칙 6-1)이 맞힘 비율을 깎고(v2 실측 연타 통과 0~1%),
        여기서 `ok = pg ≥ PASS && !mash` — 빈 자리 탭이 음표 수 50% 를 넘은 판(mash)은 맞힘이 80% 여도 떠올림으로 안 친다.
     ③ 날짜는 폰 날짜 기준이다. 자정 바로 앞뒤 두 판은 「다른 날」로 센다(설계서 G1 의 「날」 = 달력 날 · 시간 간격 하한 없음).
   검산: tools/beat_check/mem_check.js(run.sh full) — 옮겨 담기 · 두 번 돌려도 같음 · 다음 날 복습 · 하루 상한 · 몰아 치기 · mash · 날짜 넘김 · file:// */
(function () {
  'use strict';
  const PFX = 'dkbeat.mem.', MIG = PFX + 'mig', DAY = PFX + 'day', MAX = 5, PASS = 0.8, OPEN = 0.7, HIST = 8, VER = 'm1';
  const dstr = d => d.toLocaleDateString('sv');
  const addD = (s, n) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return dstr(d); };
  const gapD = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
  const lsStore = {
    keys() { const a = []; try { for (let i = 0; i < localStorage.length; i++) a.push(localStorage.key(i)); } catch (e) {} return a; },
    get(k) { try { const v = localStorage.getItem(k); return v === null ? undefined : JSON.parse(v); } catch (e) { return undefined; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };

  function make(opt) {
    const S = (opt && opt.store) || lsStore, now = (opt && opt.now) || (() => new Date());
    let migDone = false;
    const today = () => dstr(now());
    const isE = v => v && v.v === 1 && typeof v.box === 'number';
    const getE = id => { const v = S.get(PFX + id); return isE(v) ? v : null; };
    const putE = (id, e) => S.set(PFX + id, e);
    const all = () => { const out = []; for (const k of S.keys()) { if (!k || k.indexOf(PFX) !== 0 || k === MIG || k === DAY) continue; const v = S.get(k); if (isE(v)) out.push([k.slice(PFX.length), v]); } return out; };
    const safe = (f, d) => function () { try { return f.apply(null, arguments); } catch (e) { return d; } };

    /* §6-4 옮겨 담기 — 기존 칸은 읽기만 · 있는 칸은 box 를 올리기만 */
    function migrate() {
      const done = S.get(MIG); if (done && done.v === 1) { migDone = true; return done; }
      const t = today(), J = S.get('dkbeat.journey'), sr = (J && J.v === 2 && J.sr) || {}, log = S.get('dkbeat.journey.log');
      const L = Array.isArray(log) ? log : [], days = {}, B = {};
      for (const k of S.keys()) { const m = /^dkbeat\.reps\.(\d{4}-\d\d-\d\d)\.(.+)$/.exec(k || ''); if (m) (days[m[2]] = days[m[2]] || new Set()).add(m[1]); }
      const span = id => { const ds = [...(days[id] || [])].sort(); return { n: ds.length, first: ds[0] || null, last: ds[ds.length - 1] || null }; };
      for (const id in sr) if (sr[id] && sr[id].pass) { const s = span(id); B[id] = { box: s.n >= 2 ? 2 : 1, first: s.first, last: s.last, weak: 0 }; }   // 1 · 2
      for (const k of S.keys()) { const m = /^dkbeat\.clear\.(.+)$/.exec(k || ''); if (!m) continue; const c = S.get(k);   // 7
        if (c && Array.isArray(c.days) && new Set(c.days).size >= 2) { const s = span(m[1]), ds = c.days.slice().sort(), b = B[m[1]];
          if (b) b.box = 2; else B[m[1]] = { box: 2, first: s.first || ds[0], last: s.last || ds[ds.length - 1], weak: 0 }; } }
      for (const r of L) if (r && r.song && r.why === 'song −1' && !(sr[r.song] && sr[r.song].pass) && !B[r.song]) { B[r.song] = { box: 0, first: null, last: null, weak: 0 }; }   // 6
      for (const r of L) if (r && r.song && (r.why === 'quiz x' || r.why === 'bossQ −1') && B[r.song]) B[r.song].weak = 1;   // 5
      let n = 0;
      for (const id in B) {
        const b = B[id], dueOf = x => x.box === 0 || x.weak ? t : x.box === 1 ? (x.last && addD(x.last, 1) > t ? addD(x.last, 1) : t) : addD(x.last || t, 7);   // 3 · 4
        const e = getE(id);
        if (!e) { putE(id, { v: 1, box: b.box, due: dueOf(b), first: b.first, last: b.last, hist: [], weak: b.weak, pg: null, mig: 1 }); n++; continue; }
        let ch = false;
        if (b.box > e.box) { e.box = b.box; e.due = dueOf(b); ch = true; }
        if (b.weak && !e.weak) { e.weak = 1; if (e.due > t) e.due = t; ch = true; }
        if (b.first && (!e.first || b.first < e.first)) { e.first = b.first; ch = true; }
        if (b.last && e.box > 0 && (!e.last || b.last > e.last)) { e.last = b.last; ch = true; }
        if (ch) putE(id, e);
      }
      const rec = { v: 1, at: t, n }; S.set(MIG, rec); migDone = true; return rec;
    }
    const ready = () => { if (!migDone) migrate(); };

    function pass(id, pg, kind, mash) {
      if (!id) return null; ready();
      const t = today(), ok = +pg >= PASS && !mash; let e = getE(id);
      const fresh = !e, wasDue = !!e && e.due <= t && (e.box <= 1 || !!e.weak), box0 = e ? e.box : -1, prevLast = e ? e.last : null;
      if (!e) e = { v: 1, box: 0, due: addD(t, 1), first: null, last: null, hist: [], weak: 0, pg: null };
      if (ok) {
        const sameDay = !e.last || e.last >= t || e.miss === t;   // ① 한자리 몰아 치기 막기
        if (e.box === 0) { e.box = 1; e.due = addD(t, 1); }
        else if (!sameDay) { if (e.box < 2) e.box = 2; e.due = addD(t, 7); e.weak = 0; }
        else if (!e.last) e.due = addD(t, 1);
        if (!e.first) e.first = t; e.last = t;
      } else {
        e.miss = t; e.due = addD(t, 1); if (e.box >= 2) e.weak = 1;
      }
      e.pg = Math.round(+pg * 1000) / 1000 || 0;
      e.hist = (Array.isArray(e.hist) ? e.hist : []).concat([[t, prevLast ? gapD(prevLast, t) : 0, ok ? 1 : 0, String(kind || '')]]).slice(-HIST);
      putE(id, e);
      if (wasDue) { const d = S.get(DAY), D = d && d.d === t && Array.isArray(d.ids) ? d : { d: t, ids: [] }; if (D.ids.indexOf(id) < 0) { D.ids.push(id); S.set(DAY, D); } }
      return { box: e.box, lit: e.box >= 2, up: e.box > box0 && !(fresh && e.box === 0), review: wasDue };
    }
    function weak(id) {
      if (!id) return null; ready();
      const t = today(), e = getE(id); if (!e) return null;
      e.weak = 1; if (e.due > addD(t, 1)) e.due = addD(t, 1); putE(id, e);
      return { box: e.box, lit: e.box >= 2, up: false, review: false };
    }
    function dueAll(t) {
      const grp = e => e.box === 0 ? 0 : e.weak ? 1 : e.pg != null && e.pg < 0.9 ? 2 : 3;
      // 보스 곡(약 3분)으로만 기록된 곡은 다시 들를 곳에서 뺀다 — 「1분 복습」 유지(12-04 웹 세션 요청) · 말 수(count·chapter lit)에는 그대로 셈
      const bossOnly = e => Array.isArray(e.hist) && e.hist.length > 0 && e.hist.every(h => h && h[3] === 'boss');
      return all().filter(([, e]) => (e.box <= 1 || e.weak) && e.due <= t && !bossOnly(e))
        .sort((a, b) => grp(a[1]) - grp(b[1]) || (a[1].due < b[1].due ? -1 : a[1].due > b[1].due ? 1 : 0) || a[1].box - b[1].box || (a[0] < b[0] ? -1 : 1));
    }
    function todayInfo() {
      ready(); const t = today(), d = S.get(DAY), doneIds = d && d.d === t && Array.isArray(d.ids) ? d.ids : [];
      const L = dueAll(t).map(x => x[0]).filter(id => doneIds.indexOf(id) < 0);
      return { ids: L.slice(0, Math.max(0, MAX - doneIds.length)), total: L.length, done: doneIds.length, max: MAX };
    }
    function chapter(ids) {
      ready(); const L = Array.isArray(ids) ? ids : [], t = today(), D = new Set(dueAll(t).map(x => x[0])); let lit = 0, met = 0, due = 0;
      for (const id of L) { const e = getE(id); if (e && e.box >= 1) met++; if (e && e.box >= 2) lit++; if (D.has(id)) due++; }
      return { m: L.length, lit, met, due, open: L.length > 0 && lit / L.length >= OPEN };
    }
    function count() { ready(); let met = 0, lit = 0; for (const [, e] of all()) { if (e.box >= 1) met++; if (e.box >= 2) lit++; } return { met, lit }; }
    function lamp(id) { ready(); const e = getE(id); return e ? Math.min(2, Math.max(0, e.box)) : 0; }
    function get(id) { ready(); const e = getE(id); return e ? JSON.parse(JSON.stringify(e)) : null; }

    return {
      VER, MAX, PASS, OPEN, make,
      pass: safe(pass, null), weak: safe(weak, null),
      today: safe(todayInfo, { ids: [], total: 0, done: 0, max: MAX }), due: safe(() => todayInfo().ids, []),
      chapter: safe(chapter, null), count: safe(count, { met: 0, lit: 0 }), lamp: safe(lamp, 0), get: safe(get, null),
      migrate: safe(migrate, null)
    };
  }
  window.DKMem = make();
})();
