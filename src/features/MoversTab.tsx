import { useEffect, useMemo } from 'react'
import { fetchAllItems, type TarkovItem } from '../api/tarkov'
import { useAsyncData } from '../hooks/useAsyncData'
import { formatPercent, formatRub, percentClass } from '../lib/format'
import { MIN_OFFERS, MIN_PRICE, rankMovers } from '../lib/movers'
import { PriceStamp } from './DataNotice'
import { ItemCell } from './ItemRow'
import { ErrorState, TableSkeleton } from './Skeleton'

const TOP_N = 20

function MoversTable({
  rows,
  seen,
  onItem,
}: {
  rows: TarkovItem[]
  seen: ReadonlySet<string> | null
  onItem?: (name: string) => void
}) {
  if (rows.length === 0) {
    return <p className="hint movers-empty">지금은 해당하는 아이템이 없습니다.</p>
  }
  return (
    <table className="data-table card-table">
      <thead>
        <tr>
          <th>아이템</th>
          <th className="num">평균가</th>
          <th className="num">48h</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((item) => (
          <tr key={item.id} className={seen && !seen.has(item.id) ? 'pulse-new' : ''}>
            <td>
              <button
                className="item-open"
                onClick={() => onItem?.(item.name)}
                title="팔 곳·필요한 곳 보기"
              >
                <ItemCell
                  iconLink={item.iconLink}
                  name={item.name}
                  shortName={item.shortName}
                />
              </button>
            </td>
            <td className="num" data-label="평균가">{formatRub(item.avg24hPrice)}</td>
            <td className={`num ${percentClass(item.changeLast48hPercent)}`} data-label="48h 변동">
              {formatPercent(item.changeLast48hPercent)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

const SEEN_KEY = 'tc:seen-movers'

export function MoversTab({ onItem }: { onItem?: (name: string) => void }) {
  const state = useAsyncData(fetchAllItems)

  // 지난 방문 때의 급등/급락 목록 — 그때 없던 항목만 골드 펄스 1회.
  // 첫 방문(저장 없음)은 전부 "신규"라 펄스가 노이즈 → null로 두고 끔
  const seen = useMemo<ReadonlySet<string> | null>(() => {
    try {
      const raw = localStorage.getItem(SEEN_KEY)
      return raw ? new Set(JSON.parse(raw) as string[]) : null
    } catch {
      return null
    }
  }, [])

  const { risers, fallers } = useMemo(() => {
    if (state.status !== 'ready') return { risers: [], fallers: [] }
    return rankMovers(state.data, TOP_N)
  }, [state])

  // 이번에 본 목록을 다음 방문의 비교 기준으로 저장
  useEffect(() => {
    if (risers.length + fallers.length === 0) return
    try {
      localStorage.setItem(
        SEEN_KEY,
        JSON.stringify([...risers, ...fallers].map((i) => i.id)),
      )
    } catch {
      // 저장 실패 시 펄스만 못 쓸 뿐
    }
  }, [risers, fallers])

  if (state.status === 'loading') {
    return <TableSkeleton rows={8} label="아이템 데이터 불러오는 중…" />
  }
  if (state.status === 'error') {
    return <ErrorState message={state.message} onRetry={state.reload} />
  }

  return (
    <div>
      <p className="hint">
        48시간 변동률 · 평균가 ₽{MIN_PRICE.toLocaleString('ko-KR')} 이상, 매물 {MIN_OFFERS}개
        이상만 · <PriceStamp />
      </p>
      <div className="movers-grid">
        <section>
          <h2 className="up">급등 톱 {TOP_N}</h2>
          <MoversTable rows={risers} seen={seen} onItem={onItem} />
        </section>
        <section>
          <h2 className="down">급락 톱 {TOP_N}</h2>
          <MoversTable rows={fallers} seen={seen} onItem={onItem} />
        </section>
      </div>
    </div>
  )
}
