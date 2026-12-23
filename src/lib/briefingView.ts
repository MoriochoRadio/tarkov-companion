import type { BriefingSection } from '../api/briefings'

// 브리핑 파일(봇이 매일 커밋)을 화면용으로 정리. 파일 자체는 고치지 않는다.
// Reddit은 비로그인 접근을 막아 거의 매일 "수집 실패"가 맨 위 카드와 제목을 차지했다.
// 이용자에게 쓸모 있는 건 실제 소식이라, 내용 없는 실패 카드는 맨 아래 한 줄로 내린다

export interface BriefingView {
  headline: string
  sections: BriefingSection[]
  missing: string[] // 오늘 못 받아 온 곳
}

const isEmptyFailure = (s: BriefingSection): boolean =>
  /수집 실패/.test(s.title) && s.items.every((i) => !i.url)

export function briefingView(doc: {
  headline: string
  sections: BriefingSection[]
}): BriefingView {
  const failed = doc.sections.filter(isEmptyFailure)
  return {
    headline: doc.headline
      .split(' · ')
      .filter((part) => !/수집 실패$/.test(part))
      .join(' · '),
    sections: doc.sections.filter((s) => !isEmptyFailure(s)),
    missing: failed.map((s) => s.title.replace(/\s*\(.*\)\s*$/, '')),
  }
}
