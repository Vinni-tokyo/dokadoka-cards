// 2026-12-04 도카도카 비트는 새 주소(https://vinni-tokyo.github.io/dokadoka-beat/)로 옮겼다.
// 옛 주소에 깔린 서비스 워커를 이 판으로 바꿔 끼워, 옛 캐시(dkbeat-)를 지우고 스스로 해제한 뒤 열린 화면을 새 주소로 보낸다.
const NEW = 'https://vinni-tokyo.github.io/dokadoka-beat/beat-game/';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  const keys = await caches.keys();
  await Promise.all(keys.filter(k => k.startsWith('dkbeat-')).map(k => caches.delete(k)));
  await self.registration.unregister();
  const list = await self.clients.matchAll({ type: 'window' });
  for (const c of list) {
    const u = new URL(c.url), i = u.pathname.indexOf('/beat-game/');
    const rest = (i < 0 ? '' : u.pathname.slice(i + 11)) || 'home.html';
    try { await c.navigate(NEW + rest + u.search + u.hash); } catch (err) {}
  }
})()));
