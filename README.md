<img src="docs/readme/banner.png" width="100%" alt="tarkov-companion — 게임 타르코프의 한국어 시세 · 퀘스트 · 지도와 매일 브리핑. 1인 · 2026.06 ~ 12 · AI 코딩 도구로 제작 · 비공식 팬 프로젝트. 브리핑 196일치(06-11 ~ 12-23, 빠진 날 없음), 탭 12개(브리핑 · 퀘스트 · 시세 · 모딩 · 맵), 테스트 55개 통과(npm test, 2026-12-24 실행). 오른쪽은 아이템 검색 결과 화면">

<div align="center">

[![Deploy](https://github.com/MoriochoRadio/tarkov-companion/actions/workflows/deploy.yml/badge.svg)](https://github.com/MoriochoRadio/tarkov-companion/actions/workflows/deploy.yml) [![Daily Briefing](https://github.com/MoriochoRadio/tarkov-companion/actions/workflows/daily-briefing.yml/badge.svg)](https://github.com/MoriochoRadio/tarkov-companion/actions/workflows/daily-briefing.yml) ![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black) ![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white) ![Vite](https://img.shields.io/badge/Vite-7-646CFF?logo=vite&logoColor=white)

**바로 보기 → [moriochoradio.github.io/tarkov-companion](https://moriochoradio.github.io/tarkov-companion/)**

**한국어** | [English](README.en.md)

</div>

> [!IMPORTANT]
> 온라인 게임 Escape From Tarkov(타르코프) 플레이어를 위한 한국어 웹 도구이고, 혼자 운영하는 비공식 팬 프로젝트입니다. Battlestate Games와 관련 · 제휴가 없으며 광고 · 유료 기능이 없습니다. 코드는 AI 코딩 도구(Claude Code)로 만들었고, 내가 한 일과 AI가 한 일은 [아래](#ai와-나눈-일)에 나눠 적었습니다.

## 한눈에 보기

<table>
<tr><th width="110" align="left">기획 의도</th><td>타르코프의 게임 안 아이템 시세 · 퀘스트 · 지도는 한국어로, 그날 게임 소식은 한 곳에 모아, 서버와 운영비 없이 보여 주자</td></tr>
<tr><th align="left">기간 · 인원</th><td>2026.06 ~ 12 · 1인 · 개인 팬 프로젝트 (봇 커밋을 뺀 151개 중 117개가 첫 열흘, 이후는 장애 대응 · 수집 품질 정리 · 사용성 개편)</td></tr>
<tr><th align="left">기술</th><td>React 19 · TypeScript · Vite · three.js(첫 방문 화면의 무기 3D 보기) · GitHub Actions · GitHub Pages · tarkov.dev 공개 API</td></tr>
<tr><th align="left">내 역할</th><td><b>"전부 무료 · 서버 없음" 제약을 정해 AI 코딩 도구에 맡기고, 기능 요구와 친구의 피드백을 전달, 결과를 보고 고치거나 되돌리는 결정</b></td></tr>
<tr><th align="left">주요 결과</th><td>일일 브리핑 <b>196일치</b>, 빠진 날 없음 (2026-06-11 ~ 12-23)<br>탭 <b>12개</b>를 5개 묶음(브리핑 · 퀘스트 도구 · 시세 도구 · 모딩(총기 부품 조합) · 맵)으로 나눠 GitHub Pages에 배포<br>브리핑 규칙 · 화면 로직 테스트 <b>55개</b> 통과 (2026-12-24 실행)</td></tr>
</table>

<p align="center">
<a href="#1-왜-만들었나">왜 만들었나</a> ·
<a href="#2-무엇을-하나">무엇을 하나</a> ·
<a href="#3-어떻게-만들었나">어떻게 만들었나</a> ·
<a href="#4-결과와-한계">결과와 한계</a> ·
<a href="#5-리뷰">리뷰</a> ·
<a href="#코드와-실행">코드와 실행</a>
</p>

## 1. 왜 만들었나

Escape From Tarkov 플레이어가 보는 시세 · 퀘스트 도구는 영어 중심이고, 패치와 커뮤니티 소식은 위키 · Reddit · 영상 채널에 흩어져 있습니다. 한국어로 한 곳에서 볼 수 있어야 했고, 혼자 운영하므로 돈과 관리가 들지 않아야 했습니다.

| 문제 | 지금은 | 이 프로젝트는 |
|---|---|---|
| **언어** | 시세 · 퀘스트 도구와 위키가 영어 중심 | 아이템 · 퀘스트 이름을 한국어로 보여 주고 한글 · 영어 · 별명으로 검색 |
| **흩어진&nbsp;소식** | 패치노트 · 버그 제보 · 새 영상이 위키 · Reddit · YouTube · Steam에 따로 있음 | 하루 한 번 모아 규칙으로 분류하고 중복을 걸러 한 화면에 실음 |
| **운영비** | 서버나 유료 API를 쓰면 비용과 관리할 것이 생김 | 방문자 브라우저가 공개 API를 직접 부르고 GitHub Pages · Actions만 써서 서버 없이 운영 |

## 2. 무엇을 하나

사이트를 열면 방문자 브라우저가 tarkov.dev 공개 API에서 시세 · 퀘스트 · 탈출구(레이드를 끝내고 빠져나가는 지점) 좌표 같은 데이터를 받아 탭 12개로 보여 주고(지도 그림 10장은 저장소에 들어 있음), 첫 화면에는 GitHub Actions가 그날 모아 둔 브리핑이 나옵니다. 진행 기록은 로그인 없이 브라우저에 저장됩니다.

<img src="docs/readme/screens.png" width="100%" alt="실제 화면 세 장(폰 너비, 2026-12-24 캡처). 1 레이드 전 확인: 게임 서버 상태, 진행 중 퀘스트, 관심 시세, 상인별 재입고까지 남은 시간. 2 아이템 검색: 살레와를 검색하면 Salewa 응급 치료 키트의 플리 평균가 38,769루블, 수수료를 뺀 실수익 35,052루블, 플리가 상인보다 27,357루블 더 받는다는 안내. 3 맵: 세관 지도 위에 진영별(PMC · 스캐브 · 공용) 탈출구 표시">

<p align="center"><sub>2026-12-23 커밋을 로컬에서 프로덕션 빌드해 폰 너비(360px)로 연 화면입니다. 시세는 캡처 시점 값입니다.</sub></p>

| 쓰는 사람 | 할 수 있는 일 |
|---|---|
| **레이드(게임&nbsp;한&nbsp;판)를&nbsp;앞둔&nbsp;플레이어** | 서버 상태 · 상인 재입고 시간 · 그날 브리핑 확인, 아이템을 플리마켓(플레이어끼리 거래하는 시장)과 상인 중 어디에 팔지 확인, 탄약 관통 비교 |
| **퀘스트를&nbsp;미는&nbsp;플레이어** | 수령 조건과 선행 퀘스트 확인, 한 맵에서 같이 할 퀘스트를 골라 지도 위 마커 · 탈출구로 보기, 필요한 아이템 개수 추적 |
| **PvE · 시즌&nbsp;플레이어** | 위쪽에서 게임 모드(PvP · PvE · 시즌 서버)를 바꾸면 그 서버의 시세 · 퀘스트로 바뀌고 진행 기록도 따로 저장 |

## 3. 어떻게 만들었나

서버가 없습니다. 시세 · 퀘스트 · 지도 좌표는 방문자 브라우저가 공개 API에서 직접 받고, 브리핑은 GitHub Actions가 하루 한 번 파일로 만들어 저장소에 커밋하면 사이트는 그 파일을 읽기만 합니다. 예약 실행이 통째로 빠지는 날이 있어 실행 시각을 하루 6개로 나눠 두고, 그날 파일이 이미 있으면 건너뜁니다(받지 못한 출처가 있는 날은 건너뛰지 않고 다시 수집).

```mermaid
flowchart LR
    G[제약 · 요구 정하기<br/>전부 무료 · 서버 없음] --> A
    S[위키 · Reddit · YouTube · Steam<br/>공개 피드] --> A[매일 수집 · 규칙 분류<br/>GitHub Actions]
    A --> J[브리핑 JSON<br/>저장소에 커밋]
    J --> P[빌드 · 배포<br/>GitHub Pages]
    P --> B[방문자 브라우저<br/>React 화면 12탭]
    T[tarkov.dev 공개 API<br/>시세 · 퀘스트 · 좌표] --> B
    B --> L[진행 기록<br/>브라우저에 저장]
    B --> R[써 보고 결정<br/>고침 · 되돌림]
    classDef mine fill:#FFFFFF,stroke:#C8322B,stroke-width:3px,color:#C8322B
    classDef plain fill:#FFFFFF,stroke:#9AA0A8,stroke-width:1px,color:#2B3038
    class G,R mine
    class S,A,J,P,B,T,L plain
```

<p align="center"><sub>빨간 굵은 테두리 = 내가 정하고 결정한 단계 · 회색 = AI 코딩 도구로 만든 자동 단계와 외부 공개 데이터</sub></p>

### AI와 나눈 일

| | 맡은 일 |
|---|---|
| **AI&nbsp;코딩&nbsp;도구** | 화면 · 수집 스크립트 · 워크플로 · 테스트 코드 작성, 장애 원인 조사와 대안 비교, 저사양 조건 성능 측정, 단계별 설계 기록(`docs/DESIGN.md`) |
| **나** | "전부 무료 · 서버 없음" 제약을 정해 맡김(`CLAUDE.md`에 적혀 있음), 기능 요구를 정하고 사이트를 쓰는 친구의 피드백을 전달, 결과를 보고 결정(화면 질감 효과 제거 · 디자인 리뉴얼 되돌림 · 실패 알림은 장애당 한 번) |

<table>
<tr><th width="70" align="left">상황</th><td>2026-11-19부터 Reddit이 로그인 없이 받던 글 목록(RSS)을 막아(HTTP 404) 수집이 28일 동안 매번 실패했는데, 워크플로 실행은 "성공"으로 표시돼(28일 동안 실패는 배포 호출 단계에서 난 1건뿐) 알아차리지 못했습니다. 화면에는 11-18에 모은 글이 "수집 실패" 표시와 함께 계속 걸려 있었습니다.</td></tr>
<tr><th align="left">한 일</th><td>2026-12-16에 AI 코딩 도구로 실행 로그와 저장된 브리핑을 대조해 원인을 찾았습니다. 옛 글을 이어 싣는 것은 한 번만 하게 하고, 주소 후보를 차례로 시도하게 하고, 연속 실패 3일째에 실행을 <b>"실패"로 끝내 메일이 오게 하는 검사 단계</b>를 넣었습니다.</td></tr>
<tr><th align="left">결과</th><td>브리핑의 Reddit 칸에는 옛 글 대신 <b>수집 실패 안내</b>가 나가고, 이 규칙들은 테스트로 고정했습니다(당시 33개, 지금 55개 통과). 알림 단계는 테스트로만 확인했고, 넣은 날 이미 3일을 넘긴 장애라 실제로 울린 적은 없습니다. Reddit 수집 자체는 <b>아직 복구되지 않았습니다</b>(2026-12-23까지 35일).</td></tr>
</table>

## 4. 결과와 한계

| 항목 | 결과 |
|---|---|
| 일일&nbsp;브리핑 | **196일치**, 빠진 날 없음 (2026-06-11 ~ 12-23, 첫날분은 AI 도구로 만들어 직접 커밋 · 195일은 워크플로가 자동 발행) · 날짜별로 실린 항목 합계 1,944건(같은 글이 여러 날 실린 것 포함, 고유 링크 1,338개) |
| 자동&nbsp;실행 | 브리핑 워크플로 전체 1,159회 실행 중 **1,157회 성공** · 실패 2회, 배포 워크플로 407회 중 403회 성공 (GitHub 실행 기록, 2026-12-24 확인) |
| 화면 | 탭 12개 · 게임 모드 3종(PvP · PvE · 시즌) · 지도 10장 · AI 번역 퀘스트 공략 470개 |
| 테스트&nbsp;·&nbsp;빌드 | `npm test` **55개 통과** · `npm run build` 통과 (2026-12-24 로컬 실행) |

> [!WARNING]
> **한계** — 방문 기록을 수집하지 않아 실제로 얼마나 쓰이는지는 알 수 없습니다. 실행 "성공"에는 그날 브리핑이 이미 있어 건너뛴 예비 실행, 빠진 출처를 다시 받으려다 또 받지 못한 실행, 일부 출처가 빠진 채 발행된 날이 들어 있습니다: Reddit은 2026-11-19부터 받지 못하고 있고(12-23까지 35일), 2026-07-31 ~ 08-19의 20일은 쓰던 AI 요약 서비스가 끊겨 요약 없이 원문 묶음만 실렸습니다. 브리핑 발췌는 영어 원문 그대로이며, AI로 번역해 둔 퀘스트 공략은 새 퀘스트에 추가되지 않습니다. 시세는 tarkov.dev가 제공한 시점의 값이라 게임 안 가격과 다를 수 있습니다.

## 5. 리뷰

운영하는 동안 기대던 외부 서비스 세 곳이 사라지거나 막혔고(AI 요약에 쓰던 GitHub Models 폐지 · tarkov.dev의 예전 API 장애 · Reddit 글 목록 차단), AI 요약이 끊겼을 때는 다른 무료 AI 서비스로 옮기는 대신 **외부 계정과 키 없이 저장소 안에서 끝나는 규칙 기반 분류**로 바꿨습니다. Reddit 수집이 28일 동안 실패했는데 실행은 "성공"으로 찍힌 일을 겪고 실행 결과가 아니라 실린 내용을 검사하는 단계를 넣었으며, Reddit을 앱 등록(OAuth)으로 다시 받을지는 아직 정하지 않았습니다.

**다시 한다면** 출처마다 "오늘 실제로 받았는가"를 첫날부터 검사하고, 며칠째 비면 바로 알리게 만들겠습니다.

## 코드와 실행

| 위치 | 내용 |
|---|---|
| [`src/features/`](src/features/) | 탭별 화면 (브리핑 · 퀘스트 · 플래너 · 시세 · 모딩 · 맵) |
| [`src/api/`](src/api/) · [`src/lib/`](src/lib/) | tarkov.dev JSON API 클라이언트 · 주소 처리 · 검색 · 저장 같은 화면 밖 로직 |
| [`scripts/`](scripts/) | 브리핑 수집 · 분류 · 주간 리포트 · 검증 스크립트, 테스트는 [`scripts/tests/`](scripts/tests/) |
| [`.github/workflows/`](.github/workflows/) | 일일 브리핑 · 주간 리포트 · Pages 배포 · 퀘스트 공략 · 스토리 공략 생성(이 둘은 수동 실행 전용, AI 요약 서비스 폐지 뒤 멈춤) |
| [`public/data/`](public/data/) | 발행된 브리핑 · 주간 리포트 · 퀘스트 공략 JSON |

```bash
npm ci
npm run dev     # 개발 서버 (http://localhost:5173/tarkov-companion/)
npm test        # 브리핑 규칙 · 화면 로직 테스트 (네트워크 없음)
npm run build   # 타입 검사 + 프로덕션 빌드
```

Node.js 22 이상(테스트는 22.18 이상)이 필요하고 API 키는 필요 없습니다. 2026-12-24에 Node 24.19로 네 명령을 모두 실행해 확인했습니다.

## 더 보기

| 문서 | 내용 |
|---|---|
| [프로젝트&nbsp;기록&nbsp;전체](docs/프로젝트_기록.md) | 이전 README 전체 (탭별 기능 설명 · 기술 선택 Q&A · 데이터 출처 · 면책 · 라이선스) |
| [설계&nbsp;기록](docs/DESIGN.md) | 50단계에 걸친 결정 · 장애 · 측정 기록 |
| [브리핑&nbsp;데이터&nbsp;형식](docs/briefing-schema.md) | 브리핑 · 주간 리포트 JSON 구조 |
| [에이전트&nbsp;지침](CLAUDE.md) | AI 코딩 도구가 따르는 제약과 작업 규칙 |
| [지도&nbsp;라이선스](public/maps/LICENSE.md) | 지도 SVG 출처와 비상업 조건 |

<sub>데이터 [tarkov.dev](https://tarkov.dev/) · 패치노트 [EFT Wiki](https://escapefromtarkov.fandom.com/wiki/Changelog) (CC BY-SA) · 지도 [tarkov-dev-svg-maps](https://github.com/the-hideout/tarkov-dev-svg-maps) (CC BY-NC-SA 4.0) · 코드 [MIT](LICENSE) · Battlestate Games와 무관한 비공식 · 비상업 팬 프로젝트</sub>
