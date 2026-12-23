import { useEffect, useState } from 'react'
import { loadServerStatus, loadTraders, trKo } from '../api/jsonApi'
import { fetchQuests } from '../api/quests'
import { fetchAllItems } from '../api/tarkov'
import { useAsyncData } from '../hooks/useAsyncData'
import { untilLabel } from '../lib/ago'
import { ACTIVE_QUESTS_KEY, DONE_QUESTS_KEY, FAV_ITEMS_KEY, useIdSet } from '../lib/favorites'
import { formatPercent, formatRub, percentClass } from '../lib/format'
import { usePrepCounts } from '../lib/prepCounts'
import { questSubmitNeeds } from '../lib/questNeeds'
import { useMinuteTick } from './DataNotice'

// 레이드 전 확인 — 첫 화면에서 바로 이어 할 일. 서버 상태 · 상인 재입고 ·
// 진행 중 퀘스트 · 관심 시세를 한 번에. 뉴스보다 매번 다시 보게 되는 정보라 위에 둔다

const MAX_ROWS = 5

// 목록이 도착하기 전에 잡아 둘 높이 (.desk-row 한 줄 = 41px)
const rowsHeight = (count: number) => Math.min(count, MAX_ROWS) * 41

// 재입고를 기다려 물건을 사는 상인만 (펜스·등대지기 같은 특수 상인은 뺀다)
const SHOP_TRADERS = [
  'prapor',
  'therapist',
  'skier',
  'peacekeeper',
  'mechanic',
  'ragman',
  'jaeger',
  'ref',
]

function ServerLine() {
  const state = useAsyncData(loadServerStatus)
  if (state.status !== 'ready' || !state.data) return null
  const { code, message } = state.data
  return (
    <p className={`desk-server${code === 0 ? ' ok' : ' bad'}`}>
      <span aria-hidden>●</span>{' '}
      {code === 0 ? '게임 서버 정상' : `게임 서버 이상${message ? `: ${message}` : ''}`} ·{' '}
      <a
        className="source-link"
        href="https://status.escapefromtarkov.com/"
        target="_blank"
        rel="noreferrer"
      >
        공식 상태 ↗
      </a>
    </p>
  )
}

function Restocks() {
  const state = useAsyncData(loadTraders)
  const now = useMinuteTick()
  if (state.status === 'error') return null
  if (state.status === 'loading') {
    // 자리를 먼저 잡아 둬야 늦게 도착해도 아래 뉴스가 밀리지 않는다
    return (
      <section className="desk-block desk-restock">
        <h3>상인 재입고까지</h3>
        <p className="hint desk-restock-wait">불러오는 중…</p>
      </section>
    )
  }
  const d = state.data
  const rows = Object.values(d.data)
    .filter((t) => SHOP_TRADERS.includes(t.normalizedName) && t.resetTime)
    .map((t) => ({
      id: t.id,
      name: trKo(d, t.name),
      image: t.imageLink,
      at: Date.parse(t.resetTime!),
    }))
    // 지난 시각은 받아 둔 옛 데이터 — 새 시각이 오기 전에는 보여 주지 않는다
    .filter((t) => t.at > now)
    .sort((a, b) => a.at - b.at)
  if (rows.length === 0) return null
  return (
    <section className="desk-block desk-restock">
      <h3>상인 재입고까지</h3>
      <ul>
        {rows.map((t) => (
          <li key={t.id}>
            {t.image && (
              <img
                className="trader-avatar"
                src={t.image}
                alt=""
                width={22}
                height={22}
                loading="lazy"
              />
            )}
            {t.name} <span className="num">{untilLabel(t.at, now)}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

function ActiveQuests({
  ids,
  onQuest,
}: {
  ids: readonly string[]
  onQuest?: (id: string) => void
}) {
  const state = useAsyncData(fetchQuests)
  const { counts } = usePrepCounts()
  if (state.status === 'loading') return <p className="hint">불러오는 중…</p>
  if (state.status === 'error') {
    return (
      <p className="hint">
        퀘스트를 불러오지 못했습니다.{' '}
        <button className="quest-link" onClick={state.reload}>
          다시 시도
        </button>
      </p>
    )
  }
  const quests = state.data.filter((q) => ids.includes(q.id))
  return (
    <ul className="desk-rows">
      {quests.slice(0, MAX_ROWS).map((q) => {
        const needs = questSubmitNeeds(q)
        const need = needs.reduce((s, n) => s + n.count, 0)
        const got = needs.reduce((s, n) => s + Math.min(counts[n.item.id] ?? 0, n.count), 0)
        return (
          <li key={q.id}>
            <button className="desk-row" onClick={() => onQuest?.(q.id)}>
              <span className="desk-row-main">{q.nameKo}</span>
              <span className="dim">
                {q.map?.name ?? '맵 무관'}
                {need > 0 && ` · 제출 ${got}/${need}`}
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

function FavPrices({
  ids,
  onItem,
}: {
  ids: ReadonlySet<string>
  onItem?: (name: string) => void
}) {
  const state = useAsyncData(fetchAllItems)
  if (state.status === 'loading') return <p className="hint">불러오는 중…</p>
  if (state.status === 'error') {
    return (
      <p className="hint">
        시세를 불러오지 못했습니다.{' '}
        <button className="quest-link" onClick={state.reload}>
          다시 시도
        </button>
      </p>
    )
  }
  const items = state.data
    .filter((i) => ids.has(i.id))
    .sort((a, b) => (b.avg24hPrice ?? 0) - (a.avg24hPrice ?? 0))
  return (
    <ul className="desk-rows">
      {items.slice(0, MAX_ROWS).map((i) => (
        <li key={i.id}>
          <button className="desk-row" onClick={() => onItem?.(i.name)}>
            <span className="desk-row-main">{i.name}</span>
            <span className="num">
              {formatRub(i.avg24hPrice)}{' '}
              <span className={percentClass(i.changeLast48hPercent)}>
                {formatPercent(i.changeLast48hPercent)}
              </span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}

export function RaidDesk({
  onQuest,
  onItem,
  onTab,
}: {
  onQuest?: (id: string) => void
  onItem?: (name: string) => void
  onTab?: (tab: string, id?: string) => void
}) {
  const { ids: activeIds } = useIdSet(ACTIVE_QUESTS_KEY)
  const { ids: doneIds } = useIdSet(DONE_QUESTS_KEY)
  const { ids: favIds } = useIdSet(FAV_ITEMS_KEY)
  // 큰 데이터(퀘스트·시세)는 첫 화면이 그려진 뒤에 받는다
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setReady(true), 300)
    return () => clearTimeout(t)
  }, [])

  const active = [...activeIds].filter((id) => !doneIds.has(id))

  return (
    <section className="briefing-section raid-desk" aria-label="레이드 전 확인">
      <div className="desk-head">
        <h2>레이드 전 확인</h2>
        <ServerLine />
      </div>
      <div className="desk-grid">
        <section className="desk-block">
          <h3>
            진행 중 퀘스트{active.length > 0 && <span className="num"> {active.length}</span>}
          </h3>
          {active.length === 0 ? (
            <p className="hint">
              퀘스트에서 ☆를 누르면 여기에 모입니다.{' '}
              <button className="quest-link" onClick={() => onTab?.('quests')}>
                퀘스트 고르기
              </button>
            </p>
          ) : (
            <>
              <div style={{ minHeight: rowsHeight(active.length) }}>
                {ready && <ActiveQuests ids={active} onQuest={onQuest} />}
              </div>
              <button className="quest-link" onClick={() => onTab?.('planner')}>
                맵별로 묶어 계획하기
              </button>
            </>
          )}
        </section>
        <section className="desk-block">
          <h3>
            관심 시세{favIds.size > 0 && <span className="num"> {favIds.size}</span>}
          </h3>
          {favIds.size === 0 ? (
            <p className="hint">
              아이템에서 ★를 누르면 여기에 시세가 모입니다.{' '}
              <button className="quest-link" onClick={() => onTab?.('search')}>
                아이템 찾기
              </button>
            </p>
          ) : (
            <>
              <div style={{ minHeight: rowsHeight(favIds.size) }}>
                {ready && <FavPrices ids={favIds} onItem={onItem} />}
              </div>
              {favIds.size > MAX_ROWS && (
                <button className="quest-link" onClick={() => onTab?.('search')}>
                  전체 보기
                </button>
              )}
            </>
          )}
        </section>
        <Restocks />
      </div>
    </section>
  )
}
