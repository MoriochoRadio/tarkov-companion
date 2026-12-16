// 작은 선 아이콘 세트 (16px 격자, 1.6 스트로크, 각진 끝) — 이모지 대신 쓰는 UI 아이콘.
// 색은 currentColor라 글자색을 따라감. 장식용이라 기본 aria-hidden
const PATHS = {
  // 공식 소식·패치노트 — 접힌 문서
  news: 'M3.5 1.5h6l3 3v10h-9z M9.5 1.5v3h3 M5.5 7.5h5 M5.5 10h5 M5.5 12.5h3',
  // 공략·팁 — 조준점
  tips: 'M8 1.5v3 M8 11.5v3 M1.5 8h3 M11.5 8h3 M8 4.5a3.5 3.5 0 1 0 0 7a3.5 3.5 0 1 0 0-7',
  // 커뮤니티 — 말풍선
  community: 'M1.5 2.5h13v8.5h-7l-3.5 3v-3h-2.5z',
  // 버그·주의 — 경고 삼각형
  warning: 'M8 1.8 14.8 14H1.2z M8 6v4 M8 11.8v.4',
  // 영상 — 재생 프레임
  videos: 'M1.5 3h13v10h-13z M6.5 5.8v4.4l3.8-2.2z',
  // 이어 실은 옛 수집분 — 되감기 시계
  history: 'M2.5 8a5.5 5.5 0 1 0 1.6-3.9 M2 2v3.5h3.5 M8 5v3.2l2.2 1.4',
  // 외부 링크
  external: 'M9.5 2.5h4v4 M13.5 2.5 7.5 8.5 M11.5 9.5v4h-9v-9h4',
  // 이전/다음
  prev: 'M10 3 5 8l5 5',
  next: 'M6 3l5 5-5 5',
} as const

export type IconName = keyof typeof PATHS

export function Icon({
  name,
  className = '',
  label,
}: {
  name: IconName
  className?: string
  label?: string
}) {
  return (
    <svg
      className={`ico${className ? ` ${className}` : ''}`}
      viewBox="0 0 16 16"
      aria-hidden={label ? undefined : true}
      role={label ? 'img' : undefined}
      aria-label={label}
    >
      <path d={PATHS[name]} />
    </svg>
  )
}
