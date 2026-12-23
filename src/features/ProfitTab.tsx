import { useEffect, useMemo, useState } from 'react'
import {
  fetchProfitData,
  type BarterInfo,
  type CraftInfo,
  type ProfitIO,
} from '../api/profit'
import { fetchAllItems, getFleaRates, type TarkovItem } from '../api/tarkov'
import { useAsyncData } from '../hooks/useAsyncData'
import { HIDEOUT_BUILT_KEY, useIdSet } from '../lib/favorites'
import { fleaFee } from '../lib/fleaFee'
import { formatRub } from '../lib/format'
import { useRoute } from '../lib/router'
import { BackButton } from './BackButton'
import { PriceStamp } from './DataNotice'
import { KeysView } from './KeysView'
import { ErrorState, TableSkeleton } from './Skeleton'
import { useSticky } from '../hooks/useSticky'

const PAGE_SIZE = 50
// 데이터 도착 직후 첫 화면은 소량만 — 행마다 재료 아이콘이 여러 개라
// 큰 레이아웃 패스 하나가 저사양에서 1초 이상으로 증폭되는 것을 실측으로 확인
const FIRST_PAINT_ROWS = 14

type Mode = 'craft' | 'barter' | 'keys'
type CraftSort = 'perHour' | 'profit'

function formatDuration(sec: number): string {
  const h = Math.floor(sec / 3600)
  const m = Math.round((sec % 3600) / 60)
  if (h >= 1) return m > 0 ? `${h}시간 ${m}분` : `${h}시간`
  return `${m}분`
}

// 산출 가치 = 플리 시세 − 등록 수수료 (실수익 기준). 시세 없으면 null
function outputValue(io: ProfitIO, item: TarkovItem | undefined): number | null {
  if (!item) return null
  const price = item.avg24hPrice ?? 0
  if (price <= 0 || item.basePrice <= 0 || item.types.includes('noFlea')) return null
  return price * io.count - fleaFee(item.basePrice, price, { count: io.count, ...getFleaRates() })
}

// 재료 비용 = 플리 시세 합 (도구는 소모 안 되므로 0). 시세 없으면 null
function inputCost(io: ProfitIO, item: TarkovItem | undefined): number | null {
  if (io.isTool) return 0
  if (!item) return null
  const price = item.avg24hPrice ?? 0
  if (price <= 0) return null
  return price * io.count
}

interface Row<T> {
  src: T
  profit: number
  cost: number
  perHour: number | null
}

// 레시피 한 줄 — 재료 아이콘 → 산출 아이콘 + 수익. 크래프트/바터 공용
function RecipeRow<T extends CraftInfo | BarterInfo>({
  row,
  items,
  badge,
  incomplete,
}: {
  row: Row<T>
  items: Map<string, TarkovItem>
  badge: string
  incomplete?: boolean // 시세 미확인 재료가 있어 수익 계산 불가 (Phase 41 필터 뷰)
}) {
  const { src, profit, cost, perHour } = row
  const out = src.outputs[0]
  const outItem = items.get(out.id)
  return (
    <li className="profit-row">
      <span className="profit-io">
        {src.inputs.filter((i) => !i.isTool).map((i) => {
          const item = items.get(i.id)
          return (
            <span key={i.id} className="profit-ing" title={item?.name}>
              {item?.iconLink && <img src={item.iconLink} alt="" loading="lazy" />}
              <span className="num">×{i.count}</span>
            </span>
          )
        })}
        {src.inputs.some((i) => i.isTool) && (
          <span className="prep-chip" title="도구 — 소모되지 않음">
            🔧
          </span>
        )}
        <span className="profit-arrow" aria-hidden>
          →
        </span>
        <span className="profit-out">
          {outItem?.iconLink && <img src={outItem.iconLink} alt="" loading="lazy" />}
          <span className="profit-out-name">
            {outItem?.name ?? '?'}
            {out.count > 1 && <span className="num"> ×{out.count}</span>}
          </span>
        </span>
      </span>
      <span className="profit-meta">
        <span className="prep-chip">{badge}</span>
        {'duration' in src && (
          <span className="dim num">{formatDuration(src.duration)}</span>
        )}
      </span>
      <span className="profit-nums num">
        {incomplete ? (
          <span className="dim">시세 일부 미확인</span>
        ) : (
          <>
            <span className="dim">재료 {formatRub(cost)}</span>
            <span className={profit >= 0 ? 'up' : 'down'}>
              {profit >= 0 ? '+' : ''}
              {formatRub(Math.abs(profit)).replace('₽ ', '₽')}
              {profit < 0 ? ' 손해' : ''}
            </span>
            {perHour != null && (
              <span className="profit-per-hour">시간당 {formatRub(perHour)}</span>
            )}
          </>
        )}
      </span>
    </li>
  )
}

export function ProfitTab() {
  const state = useAsyncData(async () => {
    const [items, data] = await Promise.all([fetchAllItems(), fetchProfitData()])
    return { items: new Map(items.map((i) => [i.id, i])), ...data }
  })
  const [mode, setMode] = useSticky<Mode>('profit-mode', 'craft')
  const [station, setStation] = useSticky<string>('profit-station', '')
  const [builtOnly, setBuiltOnly] = useSticky<boolean>('profit-builtOnly', false)
  const [craftSort, setCraftSort] = useSticky<CraftSort>('profit-craftSort', 'perHour')
  const [traderLevel, setTraderLevel] = useSticky<string>('profit-traderLevel', '')
  const [visible, setVisible] = useState(FIRST_PAINT_ROWS)
  // 필요템에서 "🔁 제작·바터"로 점프해 오면 그 아이템 레시피만 (Phase 41)
  const outputItem = useRoute().q.item ?? null
  const { ids: built } = useIdSet(HIDEOUT_BUILT_KEY)

  // 첫 페인트 후 한 페이지 분량으로 확장 (2단계 렌더 — 퀘스트 탭과 동일 패턴)
  useEffect(() => {
    if (state.status === 'ready' && visible < PAGE_SIZE) {
      const t = setTimeout(() => setVisible(PAGE_SIZE), 50)
      return () => clearTimeout(t)
    }
    // visible은 의도적으로 제외 — 확장은 데이터 도착 후 1회만
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.status])

  const items = state.status === 'ready' ? state.data.items : null

  const craftRows = useMemo(() => {
    if (state.status !== 'ready' || mode !== 'craft') return []
    const out: Row<CraftInfo>[] = []
    for (const c of state.data.crafts) {
      if (station && c.stationId !== station) continue
      if (builtOnly && !built.has(`${c.stationId}:${c.level}`)) continue
      let cost = 0
      let value = 0
      let incomplete = false
      for (const i of c.inputs) {
        const v = inputCost(i, state.data.items.get(i.id))
        if (v == null) incomplete = true
        else cost += v
      }
      for (const o of c.outputs) {
        const v = outputValue(o, state.data.items.get(o.id))
        if (v == null) incomplete = true
        else value += v
      }
      // 시세 없는 재료/산출(도그태그·퀘스트 전용 등)이 끼면 순위가 왜곡되므로 제외
      if (incomplete || c.outputs.length === 0) continue
      const profit = value - cost
      out.push({ src: c, profit, cost, perHour: profit / (c.duration / 3600) })
    }
    return out.sort((a, b) =>
      craftSort === 'perHour' ? b.perHour! - a.perHour! : b.profit - a.profit,
    )
  }, [state, mode, station, builtOnly, built, craftSort])

  const barterRows = useMemo(() => {
    if (state.status !== 'ready' || mode !== 'barter') return []
    const lvl = traderLevel ? Number(traderLevel) : null
    const out: Row<BarterInfo>[] = []
    for (const b of state.data.barters) {
      if (lvl != null && b.level > lvl) continue
      let cost = 0
      let value = 0
      let incomplete = false
      for (const i of b.inputs) {
        const v = inputCost(i, state.data.items.get(i.id))
        if (v == null) incomplete = true
        else cost += v
      }
      for (const o of b.outputs) {
        const v = outputValue(o, state.data.items.get(o.id))
        if (v == null) incomplete = true
        else value += v
      }
      if (incomplete || b.outputs.length === 0) continue
      out.push({ src: b, profit: value - cost, cost, perHour: null })
    }
    return out.sort((a, b) => b.profit - a.profit)
  }, [state, mode, traderLevel])

  const stations = useMemo(() => {
    if (state.status !== 'ready') return []
    const m = new Map<string, string>()
    for (const c of state.data.crafts) m.set(c.stationId, c.stationName)
    return [...m.entries()].sort((a, b) => a[1].localeCompare(b[1], 'ko'))
  }, [state])

  // "이 아이템 만들기/바꾸기" — 특정 산출 아이템의 크래프트·바터만 (필터·정렬 무시).
  // 레시피 자체가 목적이라 시세 미확인분도 보여주고 수익만 생략(incomplete)
  const outRecipes = useMemo(() => {
    if (!outputItem || state.status !== 'ready') return null
    const target = outputItem
    const items = state.data.items
    const sums = (src: CraftInfo | BarterInfo) => {
      let cost = 0
      let value = 0
      let incomplete = false
      for (const i of src.inputs) {
        const v = inputCost(i, items.get(i.id))
        if (v == null) incomplete = true
        else cost += v
      }
      for (const o of src.outputs) {
        const v = outputValue(o, items.get(o.id))
        if (v == null) incomplete = true
        else value += v
      }
      return { cost, value, incomplete }
    }
    const has = (o: ProfitIO) => o.id === target
    const crafts = state.data.crafts
      .filter((c) => c.outputs.some(has))
      .map((c) => {
        const { cost, value, incomplete } = sums(c)
        const profit = value - cost
        return { src: c, profit, cost, perHour: profit / (c.duration / 3600), incomplete }
      })
    const barters = state.data.barters
      .filter((b) => b.outputs.some(has))
      .map((b) => {
        const { cost, value, incomplete } = sums(b)
        return { src: b, profit: value - cost, cost, perHour: null, incomplete }
      })
    return { name: items.get(target)?.name ?? '이 아이템', crafts, barters }
  }, [outputItem, state])

  if (state.status === 'loading') {
    return <TableSkeleton rows={8} label="제작·물물교환 불러오는 중…" />
  }
  if (state.status === 'error') {
    return <ErrorState message={state.message} onRetry={state.reload} />
  }

  if (outRecipes) {
    const none = outRecipes.crafts.length === 0 && outRecipes.barters.length === 0
    return (
      <div>
        <div className="toolbar">
          <BackButton tab="profit" label="전체 돈벌이 보기" />
        </div>
        <p className="hint">
          <b>{outRecipes.name}</b> 얻는 법. 수익은 만든 물건을 플리에 팔아 수수료와 재룟값을
          뺀 값입니다.
        </p>
        {none && (
          <p className="hint">
            이 아이템은 제작이나 물물교환으로 얻을 수 없습니다.
          </p>
        )}
        {outRecipes.crafts.length > 0 && (
          <>
            <h3 className="profit-out-h">🏭 은신처 제작 {outRecipes.crafts.length}</h3>
            <ul className="profit-list">
              {outRecipes.crafts.map((row) => (
                <RecipeRow
                  key={row.src.id}
                  row={row}
                  items={state.data.items}
                  badge={`${row.src.stationName} ${row.src.level}레벨`}
                  incomplete={row.incomplete}
                />
              ))}
            </ul>
          </>
        )}
        {outRecipes.barters.length > 0 && (
          <>
            <h3 className="profit-out-h">🤝 물물교환 {outRecipes.barters.length}</h3>
            <ul className="profit-list">
              {outRecipes.barters.map((row) => (
                <RecipeRow
                  key={row.src.id}
                  row={row}
                  items={state.data.items}
                  badge={`${row.src.trader} LL${row.src.level}${row.src.questLocked ? ' ⚿' : ''}`}
                  incomplete={row.incomplete}
                />
              ))}
            </ul>
          </>
        )}
      </div>
    )
  }

  const total = mode === 'craft' ? craftRows.length : barterRows.length

  return (
    <div>
      <div className="toolbar">
        <nav className="mode-seg" aria-label="돈벌이 종류">
          <button
            className={mode === 'craft' ? 'active' : ''}
            onClick={() => {
              setMode('craft')
              setVisible(PAGE_SIZE)
            }}
          >
            은신처 제작
          </button>
          <button
            className={mode === 'barter' ? 'active' : ''}
            onClick={() => {
              setMode('barter')
              setVisible(PAGE_SIZE)
            }}
          >
            물물교환
          </button>
          <button
            className={mode === 'keys' ? 'active' : ''}
            onClick={() => setMode('keys')}
          >
            열쇠 가성비
          </button>
        </nav>
        {mode === 'keys' ? null : mode === 'craft' ? (
          <>
            <select
              aria-label="스테이션"
              value={station}
              onChange={(e) => {
                setStation(e.target.value)
                setVisible(PAGE_SIZE)
              }}
            >
              <option value="">전체 스테이션</option>
              {stations.map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
            <select
              aria-label="정렬"
              value={craftSort}
              onChange={(e) => setCraftSort(e.target.value as CraftSort)}
            >
              <option value="perHour">시간당 수익순</option>
              <option value="profit">총수익순</option>
            </select>
            <label className="toggle">
              <input
                type="checkbox"
                checked={builtOnly}
                onChange={(e) => {
                  setBuiltOnly(e.target.checked)
                  setVisible(PAGE_SIZE)
                }}
              />
              내 은신처에서 가능만
            </label>
          </>
        ) : (
          <select
            aria-label="상인 레벨"
            value={traderLevel}
            onChange={(e) => {
              setTraderLevel(e.target.value)
              setVisible(PAGE_SIZE)
            }}
          >
            <option value="">상인 레벨 전체</option>
            {[1, 2, 3, 4].map((n) => (
              <option key={n} value={n}>
                내 상인 LL{n} 이하
              </option>
            ))}
          </select>
        )}
      </div>
      {mode === 'keys' && <KeysView />}
      {mode !== 'keys' && (
      <p className="hint">
        {total}개 · 수익은 플리에 팔아 수수료와 재룟값을 뺀 값
        {mode === 'barter' && ' · ⚿ 퀘스트 해금 필요'} · <PriceStamp />
      </p>
      )}
      {builtOnly && total === 0 && mode === 'craft' && (
        <p className="hint">
          내 진행 → 은신처에서 지은 레벨을 “지었음”으로 표시하면 내가 돌릴 수 있는 제작만
          여기에 모입니다.
        </p>
      )}
      {mode !== 'keys' && (
      <ul className="profit-list">
        {mode === 'craft'
          ? craftRows.slice(0, visible).map((row) => (
              <RecipeRow
                key={row.src.id}
                row={row}
                items={items!}
                badge={`${row.src.stationName} ${row.src.level}레벨`}
              />
            ))
          : barterRows.slice(0, visible).map((row) => (
              <RecipeRow
                key={row.src.id}
                row={row}
                items={items!}
                badge={`${row.src.trader} LL${row.src.level}${row.src.questLocked ? ' ⚿' : ''}`}
              />
            ))}
      </ul>
      )}
      {mode !== 'keys' && total > visible && (
        <button className="load-more" onClick={() => setVisible((v) => v + PAGE_SIZE)}>
          더 보기 ({total - visible}개 남음)
        </button>
      )}
    </div>
  )
}
