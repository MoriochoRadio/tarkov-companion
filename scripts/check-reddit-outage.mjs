// 일일 브리핑 마지막 단계: Reddit 장기 수집 실패 알림 (네트워크 없음, 저장된 브리핑 파일만 읽음)
//
// Reddit이 REDDIT_ALERT_STREAK_DAYS(3일) 이상 연속으로 실패했으면 exit 1로 끝나
// 워크플로우 실행이 "실패"로 표시된다 → GitHub가 저장소 주인에게 실패 메일을 보낸다(사람 조치 필요).
// 2026-11-19부터 4주 동안 Reddit이 매일 실패했는데 실행은 늘 "성공"이라 아무도 몰랐던 일의 재발 방지.
// 1~2일짜리 일시 장애는 백업 cron·이어 싣기로 버티므로 알리지 않는다.
// 알림은 장애 한 번당 '정확히 3일째' 한 번만 — Reddit이 몇 주씩 막혀 있어도 매일 실패 메일이 쌓이지 않게(주인이 원치 않음).
//
// 사용법: node scripts/check-reddit-outage.mjs [YYYY-MM-DD]   (날짜 생략 시 오늘 KST)
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { REDDIT_ALERT_STREAK_DAYS, redditOutageStreak } from './briefing-rules.mjs'

const DIR = process.env.OUTPUT_DIR ?? 'public/data/briefings'
const today =
  process.argv[2] ?? new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10)

function load(date) {
  try {
    return JSON.parse(readFileSync(path.join(DIR, `${date}.json`), 'utf8'))
  } catch {
    return null
  }
}

const streak = redditOutageStreak(today, load)
if (streak === REDDIT_ALERT_STREAK_DAYS) {
  // ::error:: — Actions 실행 요약 화면에 빨간 주석으로 뜬다
  console.log(
    `::error title=Reddit ${streak}일 연속 수집 실패 — 사람 조치 필요::` +
      `${today}까지 ${streak}일째 Reddit 글을 받지 못했습니다. 브리핑·사이트 배포는 정상 진행됐고 ` +
      'Reddit 칸에는 실패 안내가 나갑니다. "소스 수집" 스텝 로그의 HTTP 상태를 보고 ' +
      'scripts/collect-briefing.mjs의 REDDIT_FEEDS 주소를 점검하세요.',
  )
  process.exit(1)
}
console.log(
  streak > REDDIT_ALERT_STREAK_DAYS
    ? `Reddit 연속 실패 ${streak}일 — ${REDDIT_ALERT_STREAK_DAYS}일째에 이미 알림, 매일 다시 알리지 않음`
    : `Reddit 연속 실패 ${streak}일 — 알림 기준(${REDDIT_ALERT_STREAK_DAYS}일) 미만`,
)
