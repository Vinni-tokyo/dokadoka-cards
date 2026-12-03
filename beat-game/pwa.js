/* 도카도카 비트 · 설치형 앱 도우미 (12-03 · dokabeat-game-engineer) — 게임 로직과 무관 · 실패해도 게임은 그대로
   ① 서비스 워커 등록(페이지 다 읽은 뒤 · 이 파일 옆 sw.js · lab/ 에서 불러도 같은 워커)
   ② 화면 켜 두기: dkWake(1) 판 시작·이어 하기 / dkWake(0) 끝·멈춤 · 탭이 다시 보이면 원하던 상태면 다시 요청 */
(function () {
  const here = document.currentScript ? document.currentScript.src : location.href;
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    addEventListener('load', () => navigator.serviceWorker.register(new URL('sw.js', here), {scope: new URL('./', here).pathname, updateViaCache: 'none'}).catch(() => {}));
    // 첫 방문: 워커가 페이지를 다 읽은 뒤에야 넘겨받으므로 이 페이지·JSON·들은 곡이 저장되지 않는다
    //  → 넘겨받는 순간 이미 읽은 같은 주소 파일(+글꼴)을 워커를 거쳐 한 번 더 요청해 저장(새로고침 없음 · 판에 영향 없음)
    if (!navigator.serviceWorker.controller) navigator.serviceWorker.addEventListener('controllerchange', () => {
      const ok = u => { try { const x = new URL(u); return (x.origin === location.origin && !/\/sw\.js$/.test(x.pathname)) || /^fonts\.g(oogleapis|static)\.com$/.test(x.hostname); } catch (e) { return false; } };
      const urls = [location.href.split('#')[0], ...performance.getEntriesByType('resource').map(e => e.name)].filter(ok);
      for (const u of new Set(urls)) fetch(u).catch(() => {});   // 글꼴도 cors(불투명 응답을 저장하면 글꼴 요청에 못 씀)
    }, {once: true});
  }
  let want = false, lock = null, busy = false;
  async function grab() {
    if (!want || lock || busy || !navigator.wakeLock || document.visibilityState !== 'visible') return;
    busy = true;
    try { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); if (!want) lock.release().catch(() => {}); } catch (e) { lock = null; }
    busy = false;
  }
  window.dkWake = on => { want = !!on; if (want) grab(); else if (lock) lock.release().catch(() => {}); };
  document.addEventListener('visibilitychange', grab);
})();
