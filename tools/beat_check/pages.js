// 점검할 페이지 목록 — 새 페이지가 생기면 여기 한 곳만 고친다.
// game:true  = 판(고르기 → 듣기 → 치기 → 결과)을 돌려 패드 글 겹침·표현 칸 넘침까지 본다
// pad        = 패드 안 글 상자(서로 겹치면 안 되고 패드 밖으로 잘리면 안 됨)
// board      = 위 표현 칸 글(칸 너비를 넘으면 안 됨)
// pop        = 판정 팝을 띄울 때 pop() 에 넘길 값(가장 큰 팝)
// song       = 시험 곡(곡 id 또는 뜻 한국어에 들어 있는 낱말 · 없으면 첫 곡) — 4덩어리 긴 곡이 가장 빡빡하다
// late       = 늦은 탭 시험(full · 본편 엔진 판 · 늦음 300/480ms 에 두 반복 뒤 모두 perfect · 지연 보정이 늦음 근처로)
// hold       = 길게→떼기 음표 시험(?dev=1 의 test-offbeat 곡)
// sw         = 서비스 워커가 붙어야 하는 페이지
// live       = 판 도중 계속 커져야 하는 값(효과 시계 등 · 페이지 안 전역 식) — 멈추면 실패
// stageMin   = [무대 상자, 화면 높이 비율] 판 화면에서 무대가 이보다 작으면 실패(12-04 야구 무대가 200px 로 줄었던 고장)
// pre        = 페이지를 연 뒤 먼저 돌릴 식(예: 언어 고르기 setLang('en'))
// popVisual  = 판정 팝이 패드 크기에 맞춰 줄어 그려지는 페이지(겹침을 그려진 상자로 잼 · 아니면 레이아웃 상자)
// shots      = ?shot= 장면 고정 주소로 띄워 잴 화면 [{ q: 주소 값, root: 화면 상자, play: 판 화면이면 패드·표현 칸도, qs: 이 장면만 쓸 덧붙일 주소, warn: 알리기만, ready: SHOT_READY 기다림, ignore: 뺄 겹침(정규식) }]
// shotQs     = 장면마다 바꿔 볼 덧붙일 주소(빈 값 = 기본 · 'set=…' · 'song=…') · shotReady = window.SHOT_READY===1 을 기다린 뒤 잼 · shotWarn = 장면 문제를 경고로만(시험판)
module.exports = [
  { name: 'beat',     file: 'beat-game/index.html',    game: true, sw: true, hold: true, late: true,
    pad: ['#pop', '#popc', '#padSay', '#padJp', '#padHint', '#go'],
    board: ['#mean', '#lchunks .cj', '#lchunks .cs', '#lchunks .ck'],
    pop: ['perfect', 'PERFECT', '12 COMBO'], popVisual: true, song: '반납구' },   // 팝을 패드 높이 32% 로 눌러 그림 → 그려진 상자로 잼
  { name: 'baseball', file: 'beat-game/baseball.html', game: true, sw: true,
    pad: ['#pop', '#popc', '#say', '#sayjp', '#hint', '#go'],
    board: ['#bmean', '.cell .jp', '.cell .ks', '.cell .ko'],
    pop: ['perfect', '홈런!', '12 COMBO'], song: '반납구', live: 'FX', stageMin: ['#stagew', 0.33] },   // FX = 효과 시계(히트스톱·슬로·조각)
  { name: 'brush',    file: 'beat-game/brush.html',    game: true, sw: true,
    pad: ['#pop', '#lamps', '#padk', '#padh', '#go'],
    board: ['#mean'],
    pop: ['perfect', 'PERFECT'], song: '반납구' },
  { name: 'stage',    file: 'beat-game/stage.html',    game: true, sw: true, hold: true, late: true,   // 스테이지 모드(웹 세션 · 본편 엔진) — 공개 전엔 파일이 없어 생략됨
    pad: ['#pop', '#popc', '#padSay', '#padJp', '#padHint', '#go'],
    board: ['#mean', '#lchunks .cj', '#lchunks .cs', '#lchunks .ck'],
    pop: ['perfect', 'PERFECT', '12 COMBO'], popVisual: true, song: '반납구',
    shots: [{ q: 'inter', root: '#inter' }, { q: 'inter2', root: '#inter' }, { q: 'stageend', root: '#sres' },   // 막간(결과 1.15초·예고 0.9초) · 스테이지 결과
      // 여정(st2): 지도 · 중간 점검 문제 · 보스 · 하트 0 · 막간 실패 — 12-04 첫 판 경고 0 이라 막는 점검 · 점검 팝 #cPop 이 흐려진 보기(.copt)를 덮는 것은 의도
      ...[['map', '#map'], ['check1', '#chk'], ['check1ok', '#chk'], ['check2no', '#chk'], ['check3', '#chk'], ['checkend', '#chk'], ['bossq', '#chk'], ['boss', '#bossIn'], ['bossre', '#bossIn'], ['bossclear', '#bossEnd'], ['heart0', '#h0'], ['heart0boss', '#h0'], ['interfail', '#inter']]
        .map(([q, root]) => ({ q, root, ready: true, qs: [''], ignore: ['겹침 .*#cPop×\\.copt', '겹침 .*\\.copt×#cPop'] })),
      // 개인 여정 1단계(st2e · mem.js): 장 간판 · 간판 전체 · 다시 들를 곳 없음/있음 · 복습 판 · 복습 끝 · 스테이지 결과 말 · 간판 가장 긴 것
      ...[['sign', '#map'], ['signall', '#jSign'], ['due0', '#map'], ['duepl', '#inter'], ['duerun', '#playv'], ['dueend', '#bossEnd'], ['sres', '#sres'], ['signmax', '#map']]
        .map(([q, root]) => ({ q, root, ready: true, qs: [''] }))],
    shotQs: ['', 'set=n4-gr-inyou'] },   // 기본(유키와 보낸 토요일) · 10곡 세트
  { name: 'v10',      file: 'beat-game/v10.html',      game: true, sw: true, hold: true, late: true,   // 새 판 시험(웹 세션 · 4막) — 상자 id 는 본편과 같음 · 4막 장면 고정 주소는 아직 없음
    pad: ['#pop', '#popc', '#padSay', '#padJp', '#padHint', '#go'],
    board: ['#mean', '#lchunks .cj', '#lchunks .cs', '#lchunks .ck'],
    pop: ['perfect', 'PERFECT', '12 COMBO'], popVisual: true, song: '반납구',
    shotReady: true, shotWarn: true,   // 시험판이라 장면 겹침은 경고만 · ?shot= 장면은 가짜 시계 · window.SHOT_READY===1 뒤 잼 · 판정 팝은 글자 말고 상자 자리로
    shots: [{ q: 'act2', root: '#playv', play: true, qs: ['', 'song=ja-n5-sit-shokudou-02', 'song=ja-n5-top-mainichi-06', 'song=ja-n5-sit-hajimete-05', 'run=0'] },
            { q: 'act3', root: '#playv', play: true }, { q: 'act4', root: '#playv', play: true },
            { q: 'actchg', root: '#playv', play: true }, { q: 'star', root: '#playv', play: true },
            { q: 'v10end', root: '#result' }],   // 막 2·3·파이널 첫 치기 마디 · 막 바뀜 · ★ 팝 · 결과
    shotQs: ['', 'song=ja-n5-sit-shokudou-02', 'song=ja-n5-top-mainichi-06', 'song=ja-n5-sit-hajimete-05'] },   // 기본(토요일 영화) · 160BPM 막 4 · 가장 긴 일본어 막 3 · 합치기 막 3
  { name: 'v10_4막',  file: 'beat-game/v10.html',      game: true, hold: false,   // 같은 판 · 4막 음원이 있는 곡(act_audio/) — 막마다 음표가 달라지는 판
    pad: ['#pop', '#popc', '#padSay', '#padJp', '#padHint', '#go'],
    board: ['#mean', '#lchunks .cj', '#lchunks .cs', '#lchunks .ck'],
    pop: ['perfect', 'PERFECT', '12 COMBO'], popVisual: true, song: 'ja-n5-story-doyoubi-01' },
  { name: 'ml_ja',    file: 'beat-game/ml.html',       game: true, sw: true, late: true, pre: "setLang('ja')",   // 다국어 샘플(웹 세션 · 본편 엔진) — 언어마다 첫 곡
    pad: ['#pop', '#popc', '#padSay', '#padJp', '#padHint', '#go'],
    board: ['#mean', '#lchunks .cj', '#lchunks .cs', '#lchunks .ck'],
    pop: ['perfect', 'PERFECT', '12 COMBO'], popVisual: true },
  { name: 'ml_en',    file: 'beat-game/ml.html',       game: true, pre: "setLang('en')",   // 다국어 샘플(웹 세션 · 본편 엔진) — 언어마다 첫 곡
    pad: ['#pop', '#popc', '#padSay', '#padJp', '#padHint', '#go'],
    board: ['#mean', '#lchunks .cj', '#lchunks .cs', '#lchunks .ck'],
    pop: ['perfect', 'PERFECT', '12 COMBO'], popVisual: true },
  { name: 'ml_zh',    file: 'beat-game/ml.html',       game: true, pre: "setLang('zh')",   // 다국어 샘플(웹 세션 · 본편 엔진) — 언어마다 첫 곡
    pad: ['#pop', '#popc', '#padSay', '#padJp', '#padHint', '#go'],
    board: ['#mean', '#lchunks .cj', '#lchunks .cs', '#lchunks .ck'],
    pop: ['perfect', 'PERFECT', '12 COMBO'], popVisual: true },
  { name: 'ml_ko',    file: 'beat-game/ml.html',       game: true, pre: "setLang('ko')",   // 다국어 샘플(웹 세션 · 본편 엔진) — 언어마다 첫 곡
    pad: ['#pop', '#popc', '#padSay', '#padJp', '#padHint', '#go'],
    board: ['#mean', '#lchunks .cj', '#lchunks .cs', '#lchunks .ck'],
    pop: ['perfect', 'PERFECT', '12 COMBO'], popVisual: true },
  { name: 'feel_lab', file: 'beat-game/lab/feel_lab.html', game: false, sw: true },
  { name: 'home',     file: 'beat-game/home.html',     game: false, sw: true,   // 타이틀 + 홈 1단계(앱 세션 · HOME_SPEC_v1) — 판 없음 · 장면 고정 ?shot= 은 가짜 기록·움직임 멈춤
    shots: [['title', '#title'], ['empty', '#home'], ['mid', '#home'], ['done', '#home'], ['broken', '#home'], ['last', '#home'], ['set', '#set'], ['help', '#help'],
            ['first1', '#first'], ['first2', '#first'], ['first3', '#first'], ['say', '#home']]
      .map(([q, root]) => ({ q, root, ready: true })) },   // 첫날 · 진행 중 · 달성(도장) · 끊김+인터넷 없음 띠 · 여정 안 한 사람 · 설정 · 도움말 · 첫 실행 세 물음(12-04 개인 여정) · 「할 수 있는 말 21」
];
// 폰 화면 크기(CSS px · 주소창·시스템 바를 뺀 높이). 앞의 것이 처음 여는 크기.
module.exports.SIZES = [[360,560],[360,640],[375,600],[390,664],[393,700],[412,732],[412,760],[412,800],[390,844]];
