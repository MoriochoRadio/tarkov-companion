<img src="docs/readme/banner_en.png" width="100%" alt="tarkov-companion — Korean prices · quests · maps and a daily briefing for the game Tarkov. Solo · Jun – Dec 2026 · built with AI coding tools · unofficial fan project. 196 daily briefings (Jun 11 – Dec 23, no day missed), 12 tabs (briefing · quests · prices · modding · maps), 55 tests pass (npm test, run 2026-12-24). On the right: an item search result screen">

<div align="center">

[![Deploy](https://github.com/MoriochoRadio/tarkov-companion/actions/workflows/deploy.yml/badge.svg)](https://github.com/MoriochoRadio/tarkov-companion/actions/workflows/deploy.yml) [![Daily Briefing](https://github.com/MoriochoRadio/tarkov-companion/actions/workflows/daily-briefing.yml/badge.svg)](https://github.com/MoriochoRadio/tarkov-companion/actions/workflows/daily-briefing.yml) ![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black) ![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white) ![Vite](https://img.shields.io/badge/Vite-7-646CFF?logo=vite&logoColor=white)

**Live site → [moriochoradio.github.io/tarkov-companion](https://moriochoradio.github.io/tarkov-companion/)**

[한국어](README.md) | **English**

</div>

> [!IMPORTANT]
> A Korean-language web tool for players of the online game Escape From Tarkov, run by one person as an unofficial fan project. It has no relationship or affiliation with Battlestate Games, and has no ads or paid features. The code was made with an AI coding tool (Claude Code); what I did and what AI did are listed [below](#work-split-with-ai).

## At a glance

<table>
<tr><th width="130" align="left">Intent</th><td>Show Tarkov's in-game item prices · quests · maps in Korean and gather the day's game news in one place, with no server and no running cost</td></tr>
<tr><th align="left">Period · Team</th><td>Jun – Dec 2026 · solo · personal fan project (117 of the 151 non-bot commits fall in the first ten days; the rest is outage response · collection quality cleanup · a usability rework)</td></tr>
<tr><th align="left">Stack</th><td>React 19 · TypeScript · Vite · three.js (3D weapon viewer on the first-visit screen) · GitHub Actions · GitHub Pages · tarkov.dev public API</td></tr>
<tr><th align="left">My role</th><td><b>Set the "everything free · no server" constraint and handed the work to an AI coding tool, passed on feature requests and a friend's feedback, and decided what to fix or roll back after seeing the results</b></td></tr>
<tr><th align="left">Key results</th><td><b>196 daily briefings</b> with no day missed (2026-06-11 – 12-23)<br><b>12 tabs</b> in 5 groups (briefing · quest tools · price tools · modding (combining gun parts) · maps) deployed on GitHub Pages<br><b>55 tests</b> for briefing rules and screen logic pass (run 2026-12-24)</td></tr>
</table>

<p align="center">
<a href="#1-why-i-built-it">Why I built it</a> ·
<a href="#2-what-it-does">What it does</a> ·
<a href="#3-how-i-built-it">How I built it</a> ·
<a href="#4-results-and-limits">Results and limits</a> ·
<a href="#5-review">Review</a> ·
<a href="#code-and-running-it">Code and running it</a>
</p>

## 1. Why I built it

The price and quest tools that Escape From Tarkov players use are mostly in English, and patch and community news is spread across the wiki, Reddit and video channels. It had to be readable in Korean in one place, and since one person runs it, it had to cost no money and need no upkeep.

| Problem | Today | This project |
|---|---|---|
| **Language** | Price · quest tools and the wiki are mostly in English | Shows item · quest names in Korean and searches by Korean, English or nickname |
| **Scattered&nbsp;news** | Patch notes · bug reports · new videos sit separately on the wiki · Reddit · YouTube · Steam | Collects them once a day, sorts them by rules, removes duplicates and puts them on one screen |
| **Running&nbsp;cost** | A server or a paid API brings cost and things to manage | The visitor's browser calls a public API directly, and only GitHub Pages · Actions are used, so there is no server |

## 2. What it does

When the site opens, the visitor's browser fetches data such as prices · quests · extract (the point where a player leaves a raid) coordinates from the tarkov.dev public API and shows it in 12 tabs (the 10 map drawings are stored in the repository), and the first screen shows the briefing that GitHub Actions collected that day. Progress is saved in the browser without a login.

<img src="docs/readme/screens_en.png" width="100%" alt="Three real screens (phone width, captured 2026-12-24; the screens themselves are in Korean). 1 Before the raid: game server status, active quests, watched prices and time left until each trader restocks. 2 Item search: searching the Korean nickname for Salewa shows the Salewa first aid kit with a flea market average of 38,769 roubles, 35,052 roubles net after the fee, and a note that the flea market pays 27,357 roubles more than a trader. 3 Map: extracts marked by faction (PMC · Scav · shared) on the Customs map">

<p align="center"><sub>The 2026-12-23 commit, built locally for production and opened at phone width (360px). Prices are the values at capture time.</sub></p>

| User | What they can do |
|---|---|
| **Player&nbsp;about&nbsp;to&nbsp;start&nbsp;a&nbsp;raid&nbsp;(one&nbsp;match)** | Check server status · trader restock times · the day's briefing, see whether to sell an item on the flea market (the player-to-player market) or to a trader, compare ammo penetration |
| **Player&nbsp;doing&nbsp;quests** | Check the conditions and prerequisite quests, pick quests to do together on one map and see their markers · extracts on the map, track how many items are still needed |
| **PvE · season&nbsp;player** | Switching the game mode (PvP · PvE · season server) at the top changes prices · quests to that server and keeps progress separately |

## 3. How I built it

There is no server. The visitor's browser fetches prices · quests · map coordinates straight from a public API, and GitHub Actions builds the briefing as a file once a day and commits it to the repository, which the site only reads. Scheduled runs are sometimes dropped for a whole day, so the run is spread over 6 times a day and skipped when the day's file already exists (on a day when a source failed it is not skipped and collects again).

```mermaid
flowchart LR
    G[Set constraints · requests<br/>everything free · no server] --> A
    S[Wiki · Reddit · YouTube · Steam<br/>public feeds] --> A[Daily collection · rule sorting<br/>GitHub Actions]
    A --> J[Briefing JSON<br/>committed to the repo]
    J --> P[Build · deploy<br/>GitHub Pages]
    P --> B[Visitor's browser<br/>React screens, 12 tabs]
    T[tarkov.dev public API<br/>prices · quests · coordinates] --> B
    B --> L[Progress<br/>saved in the browser]
    B --> R[Use it and decide<br/>fix · roll back]
    classDef mine fill:#FFFFFF,stroke:#C8322B,stroke-width:3px,color:#C8322B
    classDef plain fill:#FFFFFF,stroke:#9AA0A8,stroke-width:1px,color:#2B3038
    class G,R mine
    class S,A,J,P,B,T,L plain
```

<p align="center"><sub>Thick red border = steps I set and decided · gray = automated steps built with an AI coding tool, and outside public data</sub></p>

### Work split with AI

| | Work |
|---|---|
| **AI&nbsp;coding&nbsp;tools** | Writing the screens · collection scripts · workflows · tests, investigating outages and comparing alternatives, measuring performance under low-end conditions, keeping the step-by-step design log (`docs/DESIGN.md`) |
| **Me** | Setting the "everything free · no server" constraint and handing the work over (it is written in `CLAUDE.md`), setting the feature requirements and passing on feedback from a friend who uses the site, deciding after seeing the results (removing a screen texture effect · rolling back a redesign · one failure alert per outage) |

<table>
<tr><th width="90" align="left">Situation</th><td>From 2026-11-19 Reddit blocked its post feeds (RSS) for clients without a login (HTTP 404), so collection failed on every run for 28 days, but the workflow runs showed "success" (the only failure in those 28 days came from the deploy-trigger step) and it went unnoticed. The screen kept showing posts collected on 11-18 with a "collection failed" label.</td></tr>
<tr><th align="left">Action</th><td>On 2026-12-16 the cause was found with the AI coding tool by comparing run logs with the stored briefings. Old posts are now carried over only once, candidate addresses are tried in turn, and a check step now <b>ends the run as "failed" on the third straight day of failure so that an email is sent</b>.</td></tr>
<tr><th align="left">Result</th><td>The Reddit slot of the briefing now shows a <b>collection-failed notice</b> instead of old posts, and these rules are fixed by tests (33 then, 55 passing now). The alert step has only been checked by tests; the outage was already past day 3 when it was added, so it has never fired. Reddit collection itself <b>has not been restored</b> (35 days as of 2026-12-23).</td></tr>
</table>

## 4. Results and limits

| Item | Result |
|---|---|
| Daily&nbsp;briefing | **196 days**, no day missed (2026-06-11 – 12-23; day one was generated with an AI tool and committed manually · 195 days published automatically by the workflow) · 1,944 item slots summed over days (repeats included; 1,338 unique links) |
| Automated&nbsp;runs | **1,157 of all 1,159** briefing workflow runs succeeded · 2 failed, and 403 of 407 deploy workflow runs succeeded (GitHub run records, checked 2026-12-24) |
| Screens | 12 tabs · 3 game modes (PvP · PvE · season) · 10 maps · 470 AI-translated quest guides |
| Tests&nbsp;·&nbsp;build | `npm test` **55 pass** · `npm run build` passes (run locally 2026-12-24) |

> [!WARNING]
> **Limits** — No visit data is collected, so how much the site is actually used is unknown. A "successful" run includes backup runs skipped because the day's briefing already existed, runs that retried a missing source and failed to get it again, and days published with a source missing: Reddit has not been collected since 2026-11-19 (35 days as of 12-23), and for the 20 days of 2026-07-31 – 08-19 the AI summary service then in use was gone and only grouped original excerpts were published, without a summary. Briefing excerpts stay in the original English, and the AI-translated quest guides are not extended to new quests. Prices are the values tarkov.dev provided at that moment and can differ from in-game prices.

## 5. Review

Three outside services this project relied on went away or were blocked during operation (GitHub Models, used for AI summaries, retired · the older tarkov.dev API went down · Reddit post feeds blocked); when AI summaries stopped, the briefing moved to **rule-based sorting that runs entirely inside the repository, with no outside account or key** instead of another free AI service. After Reddit collection failed for 28 days while runs were marked "success", a step was added that checks the published content instead of the run result; whether to get Reddit back by registering an app (OAuth) is still undecided.

**If I did it again**, I would check from day one whether each source was actually received today, and raise an alert as soon as one stays empty for a few days.

## Code and running it

| Location | Contents |
|---|---|
| [`src/features/`](src/features/) | Screens per tab (briefing · quests · planner · prices · modding · maps) |
| [`src/api/`](src/api/) · [`src/lib/`](src/lib/) | tarkov.dev JSON API client · logic outside the screens such as routing · search · storage |
| [`scripts/`](scripts/) | Briefing collection · sorting · weekly report · validation scripts; tests are in [`scripts/tests/`](scripts/tests/) |
| [`.github/workflows/`](.github/workflows/) | Daily briefing · weekly report · Pages deploy · quest guide · story guide generation (these two are manual-run only and stopped after the AI summary service was retired) |
| [`public/data/`](public/data/) | Published briefings · weekly reports · quest guides as JSON |

```bash
npm ci
npm run dev     # dev server (http://localhost:5173/tarkov-companion/)
npm test        # briefing rule · screen logic tests (no network)
npm run build   # type check + production build
```

Needs Node.js 22 or later (22.18 or later for the tests) and no API key. All four commands were run with Node 24.19 on 2026-12-24.

## More

| Document | Contents |
|---|---|
| [Full&nbsp;project&nbsp;notes](docs/프로젝트_기록.md) | The entire previous README (features per tab · technical choices Q&A · data sources · disclaimer · license, in Korean) |
| [Design&nbsp;log](docs/DESIGN.md) | Decisions · outages · measurements over 50 phases (in Korean) |
| [Briefing&nbsp;data&nbsp;format](docs/briefing-schema.md) | JSON structure of the briefing · weekly report (in Korean) |
| [Agent&nbsp;instructions](CLAUDE.md) | Constraints and working rules the AI coding tool follows (in Korean) |
| [Map&nbsp;license](public/maps/LICENSE.md) | Source of the map SVGs and the non-commercial condition |

<sub>Data [tarkov.dev](https://tarkov.dev/) · patch notes [EFT Wiki](https://escapefromtarkov.fandom.com/wiki/Changelog) (CC BY-SA) · maps [tarkov-dev-svg-maps](https://github.com/the-hideout/tarkov-dev-svg-maps) (CC BY-NC-SA 4.0) · code [MIT](LICENSE) · unofficial, non-commercial fan project unrelated to Battlestate Games</sub>
