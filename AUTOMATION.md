# WizView 자동 갱신 런북 (예약 작업이 매 실행마다 따르는 절차)

이 저장소는 Netlify가 그대로 배포하는 정적 사이트입니다. 페이지(`index.html`, `app.js`, `style.css`, `theme.css`, `motion.js`, `timeline.js`, `timeline.css`)는 건드리지 않고
`data/*.json`만 갱신해 커밋·푸시하면 Netlify가 자동 재배포합니다.

## 원칙
1. **사실만 기록한다.** 무엇이·언제·이전치·컨센서스·발표 수치·발표일 시장 지수 변화. 전망·해석·권유 문장("우호적", "안도 랠리", "주목", "관건" 등) 금지.
2. **숫자는 출처 2개 이상으로 교차 확인한다.** 일치하지 않으면 공식 출처(BLS·BEA·연준·ISM·한국은행·기업 IR)를 우선하고, 확인이 안 되면 `est: true`(★ 예상일) 또는 "—"로 남긴다. 지어내지 않는다.
2-1. **화면에는 출처를 표시하지 않는다(2026-10-29 운영자 결정, 저작권).** 출처 링크·매체명·조사기관명·"○○ 보도/인용/집계 기준"·"N곳 일치" 같은 문구를 화면에 나오는 필드(`why`·`watch`·`result.head/note/rows`·짝 지도 `consensus.text`·`when_note`·`basis`·`bases`·`note`·`result.rows`·인물 발언 `text`·`context`)에 쓰지 않는다. 교차 확인 기록은 화면에 나오지 않는 `src`·`url` 필드와 `changelog`에만 남긴다(페이지 코드는 `src`를 렌더링하지 않음). 발언 장소(예: "CNBC 인터뷰", "블룸버그TV 인터뷰")와 기업 자신의 공시·실적 발표(10-K, 사업보고서, IR 발표)는 사실이므로 써도 된다. 컨센서스는 집계 기관명 없이 "컨센서스 x.x%(MM/DD 기준)"로 쓴다.
2-2. **증권사 목표주가 섹션 중단(2026-11-09 운영자 결정, 컴플라이언스).** 네이버 증권 리포트·PDF 자동 수집과 증권사 목표주가·리포트 제목 재게시가 약관·저작권·유사투자자문 관련 위험이 있어 화면·수집·데이터 파일(`targets.json`, `update_targets.py`)을 모두 삭제했다. 목표주가·투자의견(매수/보유/매도 수)은 화면과 `why`·`note` 등 본문에 쓰지 않는다. 다시 넣으려면 운영자 결정과 데이터 이용 계약 검토가 먼저다.
3. **날짜는 한국시간 기준.** 미국 8:30 ET 발표 = 밤 9:30(서머타임) / 밤 10:30(11/1 이후). 2:00 PM ET(FOMC) = 새벽 3시 / 4시. 장후(after-hours) 실적은 **미국 날짜 +1일**에 기록하고 `time`에 "현지 M/D 장후"를 적는다. 장전 실적은 미국 날짜 그대로.
4. **변경은 changelog에 남긴다.** 날짜 변경, 결과 추가, 일정 추가·삭제를 `events.json.changelog`에 한 줄씩(`at`, `msg`).

## 실행 시각 (하루 2회 — 2026-10-26부터)
- **미국 장 마감 +16분 = 16:16 ET** (크론 `CRON_TZ=America/New_York 16 16 * * 1-5`; KST로는 서머타임 05:16, 11월 첫째 일요일~3월 둘째 일요일 06:16) — 종가·당일 미국 지표 result(8:30/10:00/14:00 ET 발표분)·장전 실적 반영, 다음 60일 일정 교차 확인, 변경 이력 정리. 하루의 기준 갱신.
- **한국 장 마감 +16분 = 15:46 KST** (크론 `CRON_TZ=Asia/Seoul 46 15 * * 1-5`) — 코스피·코스닥·원/달러 종가, 전날 미국 장후 실적(EPS·반응은 earnings.json 자동, 매출·가이던스 사실은 `why`), 전날 미국 지표 중 비어 있는 result 보완. 60일 일정 점검은 하지 않음.
- (이전 체제: 22:40 장전·02:10 장중·07:10 장 마감 하루 3회. 2026-10-26 운영자 결정으로 2회로 축소. 02:10 작업은 비활성 상태로 남겨둠.)
- 미국 8:30 ET 지표의 result는 발표 7.5시간 뒤(미국 장 마감 갱신)에 들어가고, 16:16 ET 이후 나온 장후 실적은 다음 한국 장 마감 갱신(약 10.5시간 뒤)에 반영된다.

## 매 실행 절차
```
bash scripts/run_numbers.sh          # 1) 시세·VIX·비트코인 관련주 / 히트맵(S&P500·코스피·ETF) / 실적 히스토리 + 청산맵(run_hourly.sh) 갱신
```
`run_numbers.sh`는 스크립트 하나가 실패해도 나머지는 진행하고 마지막에 실패 여부를 종료코드로 알립니다. 실패한 스크립트 이름을 보고에 적습니다.
(청산맵은 GitHub Actions가 매시간 `live` 브랜치에 올리므로 예약 작업의 사본 갱신은 보조용입니다.)
2) `data/events.json` 갱신 (Claude가 직접 편집)
   - **발표 완료 처리**: 오늘(KST) 이전 날짜 중 `result`가 없는 `econ`/`fomc` 이벤트 → 웹 검색으로 발표 수치 확인 → `result` 추가
     - `result` 형식: `{actual, est, prev, dir(up|down|flat), head, note, rows?[[항목,발표,예상,비고]], trend?[{l,v}]}`
     - `note`에는 수치와 구성 항목, 전월 수정치, 발표일 S&P500·나스닥·10년물 변화만 적는다.
   - **실적 이벤트**(`t:"earn"`)는 `earnings.json`이 EPS·반응을 자동 공급하므로 `result`를 쓰지 않는다. 다만 매출·가이던스 등 EPS 외 수치를 `why` 뒤에 사실로 1~2문장 추가해도 된다.
   - **일정 확인·추가**: 오늘부터 60일 치. `data/earnings.json`의 `next.date`와 `events.json`의 실적 이벤트 날짜(KST 환산)가 다르면 events를 고치고 changelog에 "TSLA 10/22 → 10/23 변경"처럼 기록. ★ 예상일(`est:true`)은 공식 일정이 확인되면 `est`를 제거.
   - 거시 일정 출처(교차 확인용): BLS 일정, BEA 일정, 연준 FOMC 캘린더, ISM, 미시간대, 한국은행 금통위 일정, NYSE·KRX 휴장일, fedratecalc.com 경제캘린더. 컨센서스는 Investing.com·Trading Economics·주요 언론 기사에서 확인하고 `why`에 "컨센서스 x.x%"로 적는다.
   - 새 용어가 필요하면 `data/terms.json`에 한 줄 정의 추가(사실 설명만).
   - `events.json.updated`를 현재 KST로 갱신.
3) 검증: `python3 -c "import json;json.load(open('data/events.json'))"`
4) 커밋·푸시:
```
git add data && git commit -m "data: YYYY-MM-DD HH:MM KST 자동 갱신 — <변경 요약>" && git push
```
5) 완료 보고(짧게): 바뀐 항목만. 바뀐 게 없으면 "변경 없음".

## 운영자가 채팅으로 전달하는 것 (Claude가 즉시 반영)
- **투쓰의 한마디**: 페이지의 카드는 https://us-insight.com/club/67/contents?type=all 로 연결되는 링크일 뿐이며 본문은 사이트에 두지 않는다. 링크 주소를 바꾸라고 하면 `index.html`의 `#tooth` href만 수정.
- **주요 인물의 한마디(2026년 발언 아카이브, 수동)**: 자동 수집하지 않는다. 운영자가 인물·날짜·발언·출처를 주면 `data/voices.json.items`에 `{"id":<md5 10자>,"person":"<people.json id>","date":"YYYY-MM-DD","text":"한국어 요약 1~2문장('~라고 말했다')","quote":"원문 짧은 인용(25단어 이내, 없으면 \"\")","context":"발언 장소·형식","src":"매체","url":"...","topic":"주제"}`를 추가하고 `updated`·`people[].n/latest`를 갱신. 발언 요약은 보도 내용 그대로, 평가·해석을 덧붙이지 않는다. `src`·`url`은 계속 기록하되 2026-10-21부터 화면에는 출처를 표시하지 않는다(app.js에서 제거). 새 인물은 `data/people.json`에 `{id,name,en,role,wiki,x}` 추가 후 `photos.yml` 워크플로(수동 실행)로 사진을 받는다. 이창용은 2026-04-20 퇴임(후임 신현송), 팀 쿡은 2026-09-01부로 이사회 의장(후임 CEO 존 터너스) — 역할 문구는 `people.json.role`.
- 둘 다 `python3 -c "import json;json.load(open(...))"` 검증 후 바로 커밋·푸시(Netlify 자동 배포). changelog에는 적지 않는다(일정 변경이 아님).

## 기간 한정: 실적 위크 짝 지도 (2026-10-27 ~ 2026-11-05 KST, 이후 삭제)
- 파일: `pairmap.js`·`pairmap.css`·`data/pairmap.json` + `index.html`의 pairmap 두 줄(주석 "실적 위크 짝 지도"). 노출 기간은 `pairmap.js` 맨 위 `PM_START`·`PM_END`이고, 기간 밖에서는 스크립트가 아무 일도 하지 않는다(섹션·메뉴·데이터 요청 없음). 페이지 코드는 예약 작업이 수정하지 않는다.
- 미국 기업의 EPS·예상·다음 거래일 반응은 `earnings.json`에서 자동으로 읽는다. 별도 입력 없음.
- 한국 기업 종가 반응은 `market.json`의 `spark`에서 자동 계산한다(발표일 종가 ÷ 전 거래일 종가). 입력하지 않는다.
- **한국 장 마감 갱신(15:46 KST)이 할 일**: `data/pairmap.json`의 `companies` 중 `mkt:"kr"`이고 `when` 날짜가 오늘 이전·오늘이며 `result`가 없는 기업 → 발표 수치를 공시(DART)·IR 1곳 + 언론 1곳, 또는 언론 2곳으로 교차 확인해 아래 형식으로 입력. 확인이 안 되면 비워 둔다(화면에는 "발표 완료"로 남음).
  ```
  "result": {"rows": [["영업이익", "x조 x,xxx억 원", "전년비 +x.x% · 컨센 x조 x,xxx억"], ["매출", "...", "..."], ["사업부/항목", "...", "..."]],
             "src": [{"name": "매체·기관", "date": "YYYY-MM-DD", "url": "..."}]}
  ```
  행은 2~4개, `checks`에 적힌 항목을 우선. 비교 칸에는 전년비·전분기비·컨센서스 같은 숫자만(매체·집계 기관명은 쓰지 않고 `src`에만). "어닝쇼크", "서프라이즈", "호조", "부진" 같은 평가 단어는 쓰지 않는다.
- **미국 장 마감 갱신(05:16/06:16 KST)이 할 일(선택)**: 전날·당일 발표한 미국 기업에 매출·가이던스 등 EPS 외 사실을 같은 `result.rows` 형식으로 1~3행 추가할 수 있다(EPS 행은 자동이므로 넣지 않음).
- 발표 시각이 바뀌면 `companies[티커].when`(ISO, `+09:00`)을 고친다. 짝(`groups[].edges`)과 연결 근거(`basis`·`src`)는 운영자 확인 없이 바꾸지 않는다.
- `pairmap.json`을 바꿨으면 `updated`를 현재 KST로. 검증: `python3 -c "import json;json.load(open('data/pairmap.json'))"`.
- **종료 후 삭제(운영자 요청 시 — 정기 갱신 작업은 페이지 코드를 건드리지 않으므로 삭제하지 않는다)**: `git rm pairmap.js pairmap.css data/pairmap.json` + `index.html`의 pairmap 두 줄 삭제 + 이 절 삭제 → 커밋 "remove: 실적 위크 짝 지도(기간 종료)". 기간이 지나면 화면에서는 이미 사라진 상태이므로 급하지 않다.

## 매시간 자동 갱신 (GitHub Actions, 사람 개입 없음)
- `.github/workflows/hourly.yml` → `scripts/run_hourly.sh`(`update_liq.py`) → `live` 브랜치에 orphan 커밋으로 force-push. main 은 건드리지 않으므로 Netlify 배포가 일어나지 않고, 페이지(`app.js`)는 `https://raw.githubusercontent.com/gong-you-na/market-calendar/live/data/*.json` 을 먼저 읽고 실패하면 배포본 `data/` 를 쓴다.
- (뉴스 헤드라인 수집·데일리 브리핑·인물 발언 자동 수집은 2026-10-20 운영자 결정으로 폐지. 인물 발언은 수동 아카이브.)
- 청산맵: OKX(캔들·OI 히스토리·공개 청산 체결·롱숏비율)·Bitget·Hyperliquid·Kraken(캔들·OI·펀딩). Binance·Bybit는 미국 IP 차단(451/403)이라 자동 제외되며 코드엔 남아 있어 접근 가능한 환경에서 실행하면 합산된다. 레버리지 10·25·50·100배 청산가에 신규 포지션 추정치를 누적하는 자체 추정이며 Coinglass 수치와 다르다.
- 사진: `.github/workflows/photos.yml`(수동 실행)이 Wikimedia Commons 공개 라이선스 사진을 `assets/people/`에 받아 main 에 커밋. 예약 작업 환경(공유 IP)에서는 Wikimedia API가 429를 돌려줄 수 있다.

## 이벤트 스키마 (`events.json.days["YYYY-MM-DD"]` 배열의 원소)
```
{ "t": "econ|fomc|earn|hol|mkt", "n": "이름", "imp": 1|2|3, "time": "밤 9시 30분",
  "tier": 1|2|3 (earn만), "ticker": "TSLA" (earn만), "est": true (예상일일 때만),
  "why": "무엇이 발표되나(사실)", "watch": "발표 항목", "stocks": [["테슬라",1],["금융 섹터",0]],
  "src": [{"name":"BLS","url":"..."}], "result": {...} }
```
`{{용어}}` 표기는 `terms.json`의 키와 일치할 때 클릭형 풀이가 됩니다.

## 데이터 파일 역할
- `events.json` 일정·결과(Claude가 편집) · `earnings.json` 8분기 실적·반응 · `market.json` 체온계·VIX
- `heatmap.json` S&P500 전 종목 + 코스피 상위 60 (1D/1W/1M, 시총, 섹터). 유니버스 캐시 `cache/universe_*.json`은 7일마다 자동 갱신(`--refresh-universe`로 강제).
- `heatmap.json.etf` ETF 79종(finviz ETF 맵 그룹 + 해외 EWY·EWT·EWJ·EWZ·FXI·INDA·EEM·EFA + 레버리지 SOXS·SOXL·TQQQ·SQQQ·TSLL + 원자재·코인). 타일 크기는 운용자산(AUM) 제곱근, 캐시 `cache/universe_etf.json` 7일.
- `market.json` 항목: 미국 탭(S&P500·나스닥·VIX·공포·탐욕·하이일드 스프레드·10년물·달러·금·WTI) / 한국 탭(코스피·코스닥·원/달러·비트코인+업비트 원화·김치프리미엄). 순서·탭은 `config.json.market[].tab`.
- `voices.json`(수동 아카이브) / `liq.json`(매시간) / `people.json` / `market.json.btc_stocks`(청산맵 옆 비트코인 관련주, `config.json.btc_stocks`) — 위 "매시간 자동 갱신"·"운영자가 채팅으로 전달하는 것" 참고.
- 페이지 순서: 투쓰의 한마디(링크) → 체온계 → 히트맵 → 마켓 캘린더(다음 7일·달력) → 청산맵 → 실적 → 인물의 한마디. (변경 이력 섹션은 2026-10-21 페이지에서 제거. `events.json.changelog`는 작업 기록용으로 계속 기록하되 화면에는 표시하지 않는다.) 각 섹션 머리에 갱신 주기를 표시하므로 주기를 바꾸면 `index.html`의 `.sec-cad` 문구도 같이 고친다.
- (2026-11-09 운영자 결정, 컴플라이언스) 브라우저 실시간 보정과 Netlify 중계 서버(`netlify/functions/yf.js`, Yahoo·CBOE 재배포 구조)를 삭제했다. 페이지는 배포본 `data/*.json`(하루 2회 스냅샷)과 매시간 `live` 브랜치 청산맵만 읽는다. 중계 서버를 다시 만들지 않는다.

## 학습기업 추가·변경
`data/config.json`의 `companies`에 `{ticker, name, en, tier, theme, rt(pre|post)}`를 추가하고 `run_numbers.sh`를 실행하면 히스토리가 자동 수집됩니다. 히트맵 테두리는 tier로, 관심종목은 `update_heatmap.py`의 `WATCH`로 관리합니다.
- 2026-11-03부터 학습기업은 "미래를 바꿀 기업들" 2026.10.31 업데이트 이미지의 개별 기업 36종목 + 2026-11-04 운영자 추가 NEE(탐색) = 37종목(ETF·현금성 자산 제외). 역할은 `tier` 1=주도(포트 중심·성장), 2=방어(금융·헬스케어), 3=탐색(소액 가능성)이고 화면 표기는 `config.json.tiers.label`. `theme`은 이미지의 섹터 9개(반도체 / 빅테크·하이퍼스케일러 / AI 소프트웨어·보안 / 전력·에너지 인프라 / AI 인프라·통신 / 피지컬 AI·모빌리티 / 우주·방산 / 금융·핀테크 / 헬스케어). 실적 이벤트 `why`는 "주도 · 반도체." 형식으로 시작. 한국 종목은 `{ticker:"005930", mkt:"kr", yf:"005930.KS"}`처럼 6자리 코드를 ticker로 쓰고 `rt`는 생략. 실적 히스토리는 Nasdaq 데이터라 미국 상장 기업만 수집되며, 한국 종목 카드는 현재가·50일선만 표시한다.
- 학습기업 목록이 바뀌면 `update_earnings.py`가 Nasdaq 캘린더 캐시(`cache/nasdaq_calendar.json`)를 비우고 최근 2년치를 병렬로 다시 받는다(한 번만 3~5분 소요). Nasdaq `earnings-surprise` API가 비어 있어도 캘린더를 분기 간격으로 거슬러 8분기를 채운다.
- Nasdaq 캘린더 날짜가 회사 IR 공지와 다르면 `config.json` 해당 기업에 `next_date:"YYYY-MM-DD"`(미국 날짜)를 넣어 IR 공지를 우선시킨다(지난 날짜면 다음 발표일 미확정 처리). Nasdaq이 갱신되면 제거.
- 새 학습기업의 실적 일정은 `earnings.json.next`(Nasdaq)를 보고 `events.json`에 `t:"earn"` 이벤트로 추가한다. Nasdaq `time`이 `time-not-supplied`인 날짜는 `est:true`로 두고 회사 IR 공지가 확인되면 제거한다.
- `market.json`의 `fg`(공포·탐욕)·`hy`(하이일드 스프레드)는 `scripts/sentiment.py`가 만든다(`src` 필드가 있어 브라우저 5분 실시간 보정 대상이 아님).
  - `hy`: FRED `BAMLH0A0HYM2`(ICE BofA US High Yield OAS, %), 하루 늦게 공표되어 기준일이 미국 종가보다 하루 이를 수 있다. FRED는 브라우저 UA를 거절하므로 `WizView-data-updater/1.0` UA로 받는다.
  - `fg`: 위즈뷰 자체 산출(CNN 지수 아님 — CNN은 자동 수집을 막고 있어 쓰지 않는다). 모멘텀(S&P500÷125일선)·변동성(VIX÷50일 평균, 뒤집음)·정크본드(하이일드 스프레드, 뒤집음)·안전자산(S&P500−IEF 20일 수익률 차) 4개를 최근 252거래일 백분위(0~100)로 바꿔 평균. 구간: <25 극단적 공포 · <45 공포 · <55 중립 · <75 탐욕 · 그 이상 극단적 탐욕.
- `timeline.json` AI 반도체 수출통제 기록부 — **2026-11-30 19:2x 운영자 결정으로 페이지에서 내림(대기)**. 파일(`timeline.js`·`timeline.css`·`data/timeline.json`)은 저장소에 그대로 두고 index.html에서 연결만 뺐다. 다시 켜려면 커밋 97a1052의 index.html 연결 4곳(timeline.css 링크·섹션 내비·`#sec-timeline` 섹션·timeline.js 스크립트)을 되살린다. 단독 프리뷰: https://claude.ai/artifact/3g2NfhiNbcMZLZUjeTte4y (투쓰의 한마디 바로 아래 섹션, 2026-11-30 신설 · 같은 날 코스피 급락 진료 기록부 `crash.*`는 운영자 결정으로 삭제). **전부 수동**: `events[]`(d·lane us|nv|kr|mk·t·s·n·key·tag·src), `upcoming[]`(d 현지 날짜·kd 한국 날짜·kst 표시 문구·open 공개 여부·est 확정 전), `pending[]`, `chain[]`(연결 지도 4칸), `facts[]`(상단 숫자 4개). 주가 비교 선은 `market.json`의 `spark`(코스피·NVDA·005930·000660)를 페이지가 직접 읽으므로 별도 수집 없음. 빨간 '사용 가이드' 버튼(8단계 안내, 문구는 `timeline.js` 안 `steps[]`)은 화면 구성이 바뀔 때만 손본다.
  - 정기 갱신 작업은 이 파일을 바꾸지 않는다. 새 사건·일정은 운영자 요청 시 Claude가 추가한다. 원칙은 다른 섹션과 같다: 사실만(전망·평가 단어 금지), 숫자 2곳 교차 확인, 출처는 화면에 안 나오는 `src`에만, 매체명·"보도" 문구를 `t`·`s`에 쓰지 않는다(발언 장소·기업 공시·정부 기관명은 가능).
  - 인물 관련 서술은 공시·본인 발언·정부 기관 조치 위주로 적고, 수사·조사 중인 내용은 `tag:"의혹·미확인"`으로 표시한다. 결론이 나면 문장을 고치고 태그를 뗀다.
  - 지난 일정은 `upcoming`에서 `events`로 옮기고(결과를 `s`에 사실로), `facts`의 D-day 문구와 `updated`를 함께 고친다. `key:true`인 사건은 차트에 번호 마커로 표시되므로 10개 안팎을 유지한다.
  - 2026-12 예정: 12/1 하원 3개 위원회 비공개 면담 · 12/2 테터 법무총괄 면담 · 12/3 상원 은행위 공개 청문회(KST 12/4 00:00) · 12/10 러트닉 증언(확정 전) · 12/21 원격접근 규칙 운송 중 물량 구제 마감 · 연내 NDAA(수출통제 3법) · 2027-01-19 의견 제출 마감. 이 중 청문회 2건은 `events.json`에도 `t:"mkt"`로 넣어 마켓 캘린더에 보인다.
