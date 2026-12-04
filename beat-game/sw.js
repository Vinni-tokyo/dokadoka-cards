/* 도카도카 비트 · 설치형 앱(PWA) 서비스 워커 (12-03 · dokabeat-game-engineer)
   원칙: 옛 판이 남으면 안 된다 · 오디오 바이트·타이밍에 손대지 않는다.
   - HTML·JS·JSON·manifest: 네트워크 먼저(HTTP 캐시도 건너뛰고 서버에 확인 · cache:'no-cache')
       → 성공하면 오프라인용으로 한 벌 저장(같은 경로의 다른 ?v= 판은 지움) · 실패(오프라인)일 때만 저장본.
   - mp3: 캐시 먼저 · 없으면 받아서 저장(한 번 들은 곡만 · 미리 받기 없음). Range 요청은 손대지 않는다(네트워크 그대로).
       파일 이름이 곧 판(…_97bpm_long.mp3)이라 같은 이름은 같은 바이트로 본다.
       같은 이름의 mp3 를 다시 만들어 덮어쓸 때는 AUDIO 이름의 숫자를 올린다(그래야 옛 소리가 안 남음).
   - 글꼴(Google Fonts CSS·woff2): 캐시 먼저 저장.
   - skipWaiting + clients.claim: 새 워커가 판 도중 넘겨받아도 바뀌는 것은 「다음 요청을 어디서 주나」뿐이다
       (해독한 음원은 페이지 메모리에 있음 · HTML/JSON 은 어차피 네트워크 먼저) → 바로 넘겨받아 고친 워커가 곧장 적용되게.
       판을 끊지 않도록 controllerchange 로 새로고침하지 않는다. */
const CORE = 'dkbeat-core-v2', AUDIO = 'dkbeat-audio-v1', FONT = 'dkbeat-font-v1';
const KEEP = [CORE, AUDIO, FONT];
// 미리 받기(12-04 · 홈 1단계): 설치 때 홈과 그 딸린 파일을 받아 두어 처음부터 오프라인에서도 홈이 뜨게.
//   옛 core 캐시(v1)에 있던 저장본은 v2 로 옮겨 담는다(판 번호를 올려도 오프라인 페이지가 사라지지 않게).
const PRE = ['home.html', 'pwa.js', 'mem.js', 'manifest.webmanifest', 'journey_map.json'];   // mem.js = 표현 기억 칸(홈·여정이 같이 씀 · 12-04)

self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil((async () => {
  const c = await caches.open(CORE);
  if (await caches.has('dkbeat-core-v1')) try { const old = await caches.open('dkbeat-core-v1'); for (const r of await old.keys()) if (!(await c.match(r))) await c.put(r, await old.match(r)); } catch (err) {}
  await Promise.all(PRE.map(u => fetch(new Request(u, {cache: 'no-cache'})).then(r => r.ok ? c.put(u, r) : 0).catch(() => {})));   // 하나가 실패해도 설치는 막지 않음
})()); });
self.addEventListener('activate', e => e.waitUntil((async () => {
  // 같은 주소(github.io)의 다른 앱 캐시는 건드리지 않는다 → dkbeat- 로 시작하는 옛 캐시만 지움
  for (const k of await caches.keys()) if (k.startsWith('dkbeat-') && !KEEP.includes(k)) await caches.delete(k);
  await self.clients.claim();
})()));

const isCore = (u, req) => req.mode === 'navigate' || /\/$|\.(html|js|json|webmanifest)$/.test(u.pathname);

async function netFirst(req) {
  const c = await caches.open(CORE);
  try {
    const res = await fetch(req, {cache: 'no-cache'});
    if (res.ok && res.type === 'basic') {
      const copy = res.clone();
      c.delete(req, {ignoreSearch: true}).then(() => c.put(req, copy)).catch(() => {});
    }
    return res;
  } catch (err) {   // 오프라인 · 같은 ?v= 가 없으면 같은 경로의 마지막 저장본
    const hit = (await c.match(req)) || (await c.match(req, {ignoreSearch: true}));
    if (hit) return hit;
    throw err;
  }
}

async function cacheFirst(req, name, okRes) {
  const c = await caches.open(name);
  const hit = await c.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (okRes(res)) c.put(req, res.clone()).catch(() => {});
  return res;
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.origin === location.origin) {
    if (!u.pathname.startsWith(new URL('./', self.registration.scope).pathname)) return;
    if (u.pathname.endsWith('/sw.js')) return;
    if (u.pathname.endsWith('.mp3')) {
      if (req.headers.has('range')) return;   // 부분 요청은 네트워크 그대로(저장본은 전체 200 만)
      e.respondWith(cacheFirst(req, AUDIO, r => r.status === 200 && r.type === 'basic'));
    } else if (isCore(u, req)) e.respondWith(netFirst(req));
  } else if (u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com') {
    e.respondWith(cacheFirst(req, FONT, r => r.ok || r.type === 'opaque'));
  }
});
