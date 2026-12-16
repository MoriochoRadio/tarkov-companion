import { useState } from 'react'
import {
  fetchBriefing,
  fetchBriefingDates,
  fetchWeeklyDates,
  fetchWeeklyReport,
  type BriefingItem,
  type BriefingSection,
} from '../api/briefings'
import { useAsyncData } from '../hooks/useAsyncData'
import { Icon, type IconName } from './Icon'
import { ErrorState, TableSkeleton } from './Skeleton'

// 섹션 타입별 아이콘 (warning·carried는 CSS에서 강조)
const SECTION_ICONS: Record<string, IconName> = {
  news: 'news',
  tips: 'tips',
  community: 'community',
  warning: 'warning',
  videos: 'videos',
}

// degraded 소스 키 → 화면 이름
const SOURCE_NAMES: Record<string, string> = {
  reddit: 'Reddit',
  youtube: 'YouTube',
  steam: 'Steam 뉴스',
  wikiChangelog: '위키 패치노트',
}

function formatDate(date: string): string {
  const d = new Date(`${date}T00:00:00`)
  if (Number.isNaN(d.getTime())) return date
  const weekday = ['일', '월', '화', '수', '목', '금', '토'][d.getDay()]
  return `${date} (${weekday})`
}

// "2026-11-18" → "11/18"
function shortDate(date: string): string {
  const [, m, d] = date.split('-')
  return m && d ? `${Number(m)}/${Number(d)}` : date
}

// 두 YYYY-MM-DD 사이 일수 (b − a)
function daysBetween(a: string, b: string): number {
  const ms = Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)
  return Number.isFinite(ms) ? Math.round(ms / 86400000) : 0
}

// 브리핑 파일은 KST 날짜로 명명되므로(collect-briefing.mjs), 방문자 로컬 타임존과
// 무관하게 KST 기준 오늘을 구해 "최신 = 오늘"인지 판정한다
function kstToday(): string {
  return new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10)
}

function videoIdFrom(url?: string): string | null {
  if (!url) return null
  const m = url.match(
    /(?:youtube\.com\/watch\?[^#]*v=|youtu\.be\/|youtube\.com\/shorts\/)([\w-]{6,})/,
  )
  return m?.[1] ?? null
}

function NewTag() {
  return <span className="badge-new">NEW</span>
}

// 글 한 건 — 제목 자체가 원문 링크(손가락 타깃이 큼), 아래 줄에 출처
function ListItem({ item }: { item: BriefingItem }) {
  // 링크가 영상이면 우측에 미리보기 썸네일 — 글 카드에도 비주얼 한 점
  const vid = videoIdFrom(item.url)
  const title = item.url ? (
    <a className="briefing-item-title" href={item.url} target="_blank" rel="noreferrer">
      {item.title}
    </a>
  ) : (
    <span className="briefing-item-title">{item.title}</span>
  )
  return (
    <li className={`briefing-item${vid ? ' has-thumb' : ''}`}>
      <div className="briefing-item-body">
        <h3>{title}</h3>
        {item.summary && <p>{item.summary}</p>}
        <p className="briefing-item-meta">
          {item.isNew && <NewTag />}
          {item.url ? (
            <a className="source-link" href={item.url} target="_blank" rel="noreferrer">
              {item.source ?? '출처'}
              <Icon name="external" />
            </a>
          ) : (
            item.source && <span>{item.source}</span>
          )}
        </p>
      </div>
      {vid && (
        <a
          className="briefing-item-thumb"
          href={item.url}
          target="_blank"
          rel="noreferrer"
          tabIndex={-1}
          aria-hidden
        >
          <img
            src={`https://i.ytimg.com/vi/${vid}/mqdefault.jpg`}
            alt=""
            loading="lazy"
          />
        </a>
      )}
    </li>
  )
}

// 영상 섹션은 유튜브 썸네일 카드로 (id를 못 읽는 항목은 일반 목록으로 폴백)
function VideoGrid({ items }: { items: BriefingItem[] }) {
  const cards = items.filter((i) => videoIdFrom(i.url))
  const plain = items.filter((i) => !videoIdFrom(i.url))
  return (
    <>
      {cards.length > 0 && (
        <ul className="video-grid">
          {cards.map((item, i) => (
            <li key={i}>
              <a
                className="video-card"
                href={item.url}
                target="_blank"
                rel="noreferrer"
              >
                <span className="video-thumb">
                  <img
                    className="video-bg"
                    src={`https://i.ytimg.com/vi/${videoIdFrom(item.url)}/hqdefault.jpg`}
                    alt=""
                    loading="lazy"
                  />
                </span>
                <span className="video-title">{item.title}</span>
                <span className="video-src">
                  {item.isNew && <NewTag />}
                  {item.source ?? 'YouTube'}
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
      {plain.length > 0 && (
        <ul className="briefing-list">
          {plain.map((item, i) => (
            <ListItem key={i} item={item} />
          ))}
        </ul>
      )}
    </>
  )
}

function Section({ section, docDate }: { section: BriefingSection; docDate: string }) {
  const isWarning = section.type === 'warning'
  const isVideos = section.type === 'videos'
  const carried = section.carriedFrom
  const title = carried && section.baseTitle ? section.baseTitle : section.title
  const age = carried ? daysBetween(carried, docDate) : 0
  const cls = [
    'briefing-section',
    isWarning && 'warning',
    isVideos && 'videos',
    carried && 'carried',
  ]
    .filter(Boolean)
    .join(' ')
  return (
    <section className={cls}>
      <header className="bsec-head">
        <Icon name={SECTION_ICONS[section.type] ?? 'news'} className="bsec-icon" />
        <h2>{title}</h2>
        <span className="bsec-count num">{section.items.length}건</span>
      </header>
      {carried && (
        <p className="bsec-carried">
          <Icon name="history" />
          <span>
            수집 실패 — <b>{shortDate(carried)}</b>에 모은 글을 이어 싣습니다
            {age > 0 && ` (${age}일 전)`}
          </span>
        </p>
      )}
      {isVideos ? (
        <VideoGrid items={section.items} />
      ) : (
        <ul className={`briefing-list${section.items.length >= 3 ? ' cols' : ''}`}>
          {section.items.map((item, i) => (
            <ListItem key={i} item={item} />
          ))}
        </ul>
      )}
    </section>
  )
}

// 섹션 표시 순서: 오늘의 주의사항 → 오늘 수집분 → 이어 실은 옛 수집분 → 영상
function rank(section: BriefingSection): number {
  if (section.type === 'videos') return 3
  if (section.carriedFrom) return 2
  if (section.type === 'warning') return 0
  return 1
}

// 선택값 인코딩: "d:날짜" = 일일 브리핑, "w:날짜" = 주간 리포트
type DocKey = `d:${string}` | `w:${string}`

export function BriefingTab() {
  const datesState = useAsyncData(fetchBriefingDates)
  const weeklyState = useAsyncData(fetchWeeklyDates)
  const [selected, setSelected] = useState<DocKey | null>(null)

  const dailyDates = datesState.status === 'ready' ? datesState.data : []
  const weeklyDates = weeklyState.status === 'ready' ? weeklyState.data : []

  // 선택 전 기본값: 최신 일일 브리핑
  const key: DocKey | null =
    selected ?? (dailyDates[0] ? `d:${dailyDates[0]}` : null)
  const isWeekly = key?.startsWith('w:') ?? false
  const date = key?.slice(2) ?? null

  const briefingState = useAsyncData(
    () =>
      date
        ? isWeekly
          ? fetchWeeklyReport(date)
          : fetchBriefing(date)
        : Promise.reject(new Error('브리핑 없음')),
    [key],
  )

  if (datesState.status === 'loading') {
    return <TableSkeleton rows={4} label="브리핑 목록 불러오는 중…" />
  }
  if (datesState.status === 'error') {
    return <ErrorState message={datesState.message} onRetry={datesState.reload} />
  }
  if (!date) {
    return (
      <p className="status">
        아직 발행된 브리핑이 없습니다. 매일 오전 9시에 생성됩니다.
      </p>
    )
  }

  // 같은 종류(일일/주간) 안에서 이전·다음 날짜로 이동.
  // 날짜 목록은 최신순이라 "이전(과거)" = 인덱스 +1
  const kindDates = isWeekly ? weeklyDates : dailyDates
  const prefix = isWeekly ? 'w:' : 'd:'
  const cursor = date ? kindDates.indexOf(date) : -1
  const older =
    cursor >= 0 && cursor < kindDates.length - 1
      ? (`${prefix}${kindDates[cursor + 1]}` as DocKey)
      : null
  const newer =
    cursor > 0 ? (`${prefix}${kindDates[cursor - 1]}` as DocKey) : null

  // schedule 누락으로 오늘 브리핑이 아직 안 생긴 경우 — 빈 화면으로 오해하지 않게 안내.
  // 백업 cron이 오전 중 따라잡으면 자동으로 사라진다.
  const briefingStale = dailyDates[0] != null && dailyDates[0] !== kstToday()

  return (
    <div>
      {briefingStale && (
        <p className="briefing-stale" role="status">
          오늘 브리핑이 아직 생성되지 않았습니다 — 자동 갱신 대기 중입니다. 아래는 가장 최근
          브리핑입니다.
        </p>
      )}
      <div className="briefing-nav">
        <label className="sr-only" htmlFor="briefing-date">
          브리핑 날짜
        </label>
        <div className="briefing-stepper">
          <button
            className="briefing-step"
            disabled={!older}
            onClick={() => older && setSelected(older)}
            aria-label="이전 날짜"
            title="이전 날짜"
          >
            <Icon name="prev" />
          </button>
          <select
            id="briefing-date"
            value={key ?? ''}
            onChange={(e) => setSelected(e.target.value as DocKey)}
          >
            <optgroup label="일일 브리핑">
              {dailyDates.map((d) => (
                <option key={`d:${d}`} value={`d:${d}`}>
                  {formatDate(d)}
                  {d === dailyDates[0] ? ' — 최신' : ''}
                </option>
              ))}
            </optgroup>
            {weeklyDates.length > 0 && (
              <optgroup label="주간 메타 리포트">
                {weeklyDates.map((d) => (
                  <option key={`w:${d}`} value={`w:${d}`}>
                    {formatDate(d)} 주간 정리
                  </option>
                ))}
              </optgroup>
            )}
          </select>
          <button
            className="briefing-step"
            disabled={!newer}
            onClick={() => newer && setSelected(newer)}
            aria-label="다음 날짜"
            title="다음 날짜"
          >
            <Icon name="next" />
          </button>
        </div>
        <span className="hint">
          {isWeekly
            ? '매주 월요일 발행 — 지난 7일 브리핑을 묶은 정리'
            : '매일 오전 9시(KST) 자동 수집 · 원문 발췌, 번역 없음'}
        </span>
      </div>

      {briefingState.status === 'loading' && (
        <TableSkeleton rows={4} label="브리핑 불러오는 중…" />
      )}
      {briefingState.status === 'error' && (
        <ErrorState message={briefingState.message} onRetry={briefingState.reload} />
      )}
      {briefingState.status === 'ready' && (
        <article className="briefing-doc">
          <p className="briefing-headline">
            {briefingState.data.headline}
            {briefingState.data.period && (
              <span className="briefing-period num">
                {shortDate(briefingState.data.period.from)}–
                {shortDate(briefingState.data.period.to)} 집계
              </span>
            )}
          </p>
          {(briefingState.data.degraded?.length ?? 0) > 0 && (
            <p className="briefing-degraded" role="status">
              <Icon name="warning" />
              <span>
                수집에 실패한 소스:{' '}
                <b>
                  {briefingState.data
                    .degraded!.map((k) => SOURCE_NAMES[k] ?? k)
                    .join(', ')}
                </b>{' '}
                {date === kstToday()
                  ? '— 오늘 중 자동으로 다시 시도합니다.'
                  : '— 이 날은 끝내 수집하지 못했습니다.'}
              </span>
            </p>
          )}
          {/* 주의사항을 항상 맨 위로 — 손해 보기 전에 봐야 하는 정보라서.
              이어 실은 옛 수집분은 오늘 것 뒤로, 영상은 맨 끝 */}
          <div className="briefing-feed">
            {[...briefingState.data.sections]
              .map((section, i) => ({ section, i }))
              .sort((a, b) => rank(a.section) - rank(b.section) || a.i - b.i)
              .map(({ section, i }) => (
                <Section key={i} section={section} docDate={date} />
              ))}
          </div>
        </article>
      )}
    </div>
  )
}
