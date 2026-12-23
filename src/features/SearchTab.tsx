import { Fragment, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { usePriceAlerts } from '../lib/priceAlerts'
import {
  fetchAllItems,
  fetchPriceHistory,
  getFleaRates,
  type PricePoint,
  type TarkovItem,
} from '../api/tarkov'
import { useAsyncData } from '../hooks/useAsyncData'
import { FAV_ITEMS_KEY, useIdSet } from '../lib/favorites'
import { fleaFee } from '../lib/fleaFee'
import { navigate, useRoute } from '../lib/router'
import { matchesTokens, matchRank, parseQuery } from '../lib/searchText'
import { formatPercent, formatRub, percentClass } from '../lib/format'
import { CountUp } from './CountUp'
import { PriceStamp } from './DataNotice'
import { FeeCalc } from './FeeCalc'
import { ItemPanel } from './ItemPanel'
import { ItemCell } from './ItemRow'
import { ErrorState, TableSkeleton } from './Skeleton'
import { Sparkline } from './Sparkline'
import { StarButton } from './StarButton'

const MAX_RESULTS = 50

// 정렬 비교마다 생성하지 않도록 단일 collator 재사용
const collator = new Intl.Collator('ko')

// 실수익(시세 − 수수료). 플리 거래 불가/시세 0은 정렬 맨 아래로 가게 -Infinity
function netOf(item: TarkovItem): number {
  const price = item.avg24hPrice ?? 0
  if (price <= 0 || item.basePrice <= 0 || item.types.includes('noFlea')) {
    return -Infinity
  }
  return price - fleaFee(item.basePrice, price, getFleaRates())
}

type SortKey = 'match' | 'price' | 'net' | 'change' | 'name'

const byPrice = (a: TarkovItem, b: TarkovItem) =>
  (b.avg24hPrice ?? 0) - (a.avg24hPrice ?? 0)

const SORTS: { key: SortKey; label: string; cmp: (a: TarkovItem, b: TarkovItem) => number }[] = [
  // 관련도순: 이름이 똑같은 것 → 그 말로 시작하는 것 → 나머지 (SearchTab에서 먼저 비교)
  { key: 'match', label: '관련도순', cmp: byPrice },
  { key: 'price', label: '시세 높은순', cmp: byPrice },
  { key: 'net', label: '실수익 높은순', cmp: (a, b) => netOf(b) - netOf(a) },
  {
    key: 'change',
    label: '변동률 높은순',
    cmp: (a, b) => (b.changeLast48hPercent ?? 0) - (a.changeLast48hPercent ?? 0),
  },
  { key: 'name', label: '이름순', cmp: (a, b) => collator.compare(a.name, b.name) },
]

// 즐겨찾기 시세 카운트업은 세션당 1회만 — 검색을 지울 때마다 다시 차오르면 성가심
let favCountedUp = false

// 실수익 = 현재 시세로 팔았을 때 등록 수수료를 뺀 금액 (1개, 할인 없음 기준)
function NetCell({ item }: { item: TarkovItem }) {
  const price = item.avg24hPrice ?? 0
  if (price <= 0 || item.basePrice <= 0 || item.types.includes('noFlea')) {
    return <span className="dim">—</span>
  }
  const fee = fleaFee(item.basePrice, price, getFleaRates())
  const net = price - fee
  // 저가 아이템은 등록 수수료가 시세를 넘어 실수익이 음수가 됨 — "−₽5,000"만
  // 보이면 혼란스러우니 하락색 + 툴팁으로 "팔면 손해"를 명시
  const loss = net <= 0
  return (
    <span
      className={loss ? 'net-cell net-loss' : 'net-cell'}
      title={loss ? '등록 수수료가 시세보다 커서 플리 판매는 손해입니다' : undefined}
    >
      {formatRub(net)}
      <span className="fee-sub dim">
        {loss ? '수수료 초과' : `수수료 −${formatRub(fee)}`}
      </span>
    </span>
  )
}

// 목표가 알림 셀 — 🔔 클릭으로 인라인 편집. 즐겨찾기 모아보기에서만 노출
function AlertCell({ item }: { item: TarkovItem }) {
  const { alerts, set } = usePriceAlerts()
  const [editing, setEditing] = useState(false)
  const [dir, setDir] = useState<'above' | 'below'>('above')
  const [priceText, setPriceText] = useState('')
  const alert = alerts[item.id]

  const openEdit = () => {
    setDir(alert?.dir ?? 'above')
    setPriceText(String(alert?.price ?? item.avg24hPrice ?? ''))
    setEditing(true)
  }

  const save = () => {
    const price = Number(priceText)
    if (!price || price <= 0) return
    // 권한 요청은 사용자 클릭 안에서만 가능 — 저장 시점에 1회
    if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
      void Notification.requestPermission()
    }
    set(item.id, { dir, price }) // fired 없이 저장 = (재)무장
    setEditing(false)
  }

  if (editing) {
    return (
      <span className="alert-edit">
        <select aria-label="알림 조건" value={dir} onChange={(e) => setDir(e.target.value as 'above' | 'below')}>
          <option value="above">이상</option>
          <option value="below">이하</option>
        </select>
        <input
          className="level-input"
          type="number"
          min="1"
          placeholder="목표가"
          aria-label="목표가 (루블)"
          value={priceText}
          onChange={(e) => setPriceText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && save()}
        />
        <button className="btn-ext" onClick={save}>
          저장
        </button>
        {alert && (
          <button
            className="btn-ext"
            onClick={() => {
              set(item.id, null)
              setEditing(false)
            }}
          >
            끄기
          </button>
        )}
        <button className="btn-ext" onClick={() => setEditing(false)} aria-label="취소">
          ✕
        </button>
        {typeof Notification !== 'undefined' &&
          Notification.permission === 'denied' && (
            <span className="hint alert-denied">
              브라우저 알림이 차단되어 있습니다. 주소창 왼쪽 아이콘에서 알림을 허용하세요.
              지금은 목록의 ✅ 표시로만 확인할 수 있습니다.
            </span>
          )}
      </span>
    )
  }
  if (alert) {
    return (
      <button
        className={`alert-btn on${alert.fired ? ' fired' : ''}`}
        onClick={openEdit}
        title={alert.fired ? '알림 발동됨 — 클릭해서 재설정' : '클릭해서 수정'}
      >
        {alert.fired ? '✅' : '🔔'} {formatRub(alert.price)}{' '}
        {alert.dir === 'above' ? '↑' : '↓'}
      </button>
    )
  }
  return (
    <button
      className="alert-btn"
      onClick={openEdit}
      title="목표가 알림 설정"
      aria-label={`${item.name} 목표가 알림 설정`}
    >
      🔔
    </button>
  )
}

// 히스토리 호출은 아이템당 1회라 무거움 → 즐겨찾기한 아이템에만 미니 차트 표시
function HistoryCell({
  isFav,
  points,
}: {
  isFav: boolean
  points: PricePoint[] | undefined | null
}) {
  if (!isFav) return <span className="dim">—</span>
  if (points == null) return <span className="dim">…</span>
  return <Sparkline points={points} />
}

function ItemsTable({
  rows,
  favIds,
  onToggleFav,
  histories,
  countUp = false,
  withAlerts = false,
  openId,
  onOpen,
  onQuest,
  onProfit,
}: {
  rows: TarkovItem[]
  favIds: ReadonlySet<string>
  onToggleFav: (id: string) => void
  histories: Map<string, PricePoint[]> | null
  countUp?: boolean
  withAlerts?: boolean // 즐겨찾기 모아보기 전용 — 목표가 알림 열
  openId: string | null // 펼친 아이템
  onOpen: (id: string | null) => void
  onQuest?: (id: string) => void
  onProfit?: (id: string) => void
}) {
  // 추이 칸은 즐겨찾기에만 값이 있다 — 하나도 없으면 빈 칸 대신 열을 뺀다
  const withHistory = rows.some((r) => favIds.has(r.id))
  const cols = 5 + Number(withHistory) + Number(withAlerts)
  return (
    <table className="data-table card-table item-table">
      <thead>
        <tr>
          <th className="star-col">★</th>
          <th>아이템</th>
          <th className="num">플리 평균가 (24h)</th>
          <th className="num" title="현재 시세로 팔 때 등록 수수료를 뺀 금액">
            실수익
          </th>
          <th className="num">48시간 변동</th>
          {withHistory && <th>7일 추이</th>}
          {withAlerts && <th>가격 알림</th>}
        </tr>
      </thead>
      <tbody>
        {rows.map((item) => (
          <Fragment key={item.id}>
          <tr
            className={`item-row${openId === item.id ? ' open' : ''}`}
            onClick={(e) => {
              // 별·알림 입력 같은 안쪽 조작은 제 할 일만 한다
              if ((e.target as HTMLElement).closest('button, a, input, select')) return
              onOpen(openId === item.id ? null : item.id)
            }}
          >
            <td className="star-col">
              <StarButton
                on={favIds.has(item.id)}
                onToggle={() => onToggleFav(item.id)}
                label="즐겨찾기"
              />
            </td>
            <td>
              <button
                className="item-open"
                aria-expanded={openId === item.id}
                onClick={() => onOpen(openId === item.id ? null : item.id)}
              >
                <ItemCell
                  iconLink={item.iconLink}
                  name={item.name}
                  shortName={item.shortName}
                />
                <span className="prep-arrow" aria-hidden>
                  {openId === item.id ? '▾' : '▸'}
                </span>
              </button>
            </td>
            <td className="num" data-label="플리 평균가">
              {countUp && (item.avg24hPrice ?? 0) > 0 ? (
                <CountUp
                  value={item.avg24hPrice!}
                  duration={900}
                  format={formatRub}
                />
              ) : (
                formatRub(item.avg24hPrice)
              )}
            </td>
            <td className="num" data-label="실수익">
              <NetCell item={item} />
            </td>
            <td
              className={`num ${percentClass(item.changeLast48hPercent)}`}
              data-label="48시간 변동"
            >
              {formatPercent(item.changeLast48hPercent)}
            </td>
            {withHistory && (
              <td className="spark-cell" data-label={favIds.has(item.id) ? '7일 추이' : undefined}>
                <HistoryCell
                  isFav={favIds.has(item.id)}
                  points={histories?.get(item.id)}
                />
              </td>
            )}
            {withAlerts && (
              <td data-label="가격 알림">
                <AlertCell item={item} />
              </td>
            )}
          </tr>
          {openId === item.id && (
            <tr className="item-panel-row">
              <td colSpan={cols}>
                <ItemPanel item={item} onQuest={onQuest} onProfit={onProfit} />
              </td>
            </tr>
          )}
          </Fragment>
        ))}
      </tbody>
    </table>
  )
}

export function SearchTab({
  onQuest,
  onProfit,
}: {
  onQuest?: (id: string) => void
  onProfit?: (id: string) => void
}) {
  const state = useAsyncData(fetchAllItems)
  const route = useRoute()
  // 검색어와 펼친 아이템은 주소에 남긴다 — 새로고침·뒤로가기·링크 공유가 되게
  const routeQuery = route.q.q ?? ''
  const [query, setQuery] = useState(routeQuery)
  const written = useRef(routeQuery)
  const [sortKey, setSortKey] = useState<SortKey>('match')
  const { ids: favIds, toggle: toggleFav } = useIdSet(FAV_ITEMS_KEY)

  // 티커·빠른 검색에서 이 탭 안으로 다시 들어온 경우 — 주소가 바뀌었으면 검색창도 맞춘다
  useEffect(() => {
    if (routeQuery === written.current) return
    written.current = routeQuery
    setQuery(routeQuery)
  }, [routeQuery])

  // 글자마다 주소를 바꾸면 느리고 기록이 지저분해져서, 잠깐 멈췄을 때 한 번만
  useEffect(() => {
    const text = query.trim()
    if (text === written.current) return
    const t = setTimeout(() => {
      written.current = text
      navigate({ tab: 'search', q: { q: text } }, { replace: true })
    }, 350)
    return () => clearTimeout(t)
  }, [query])

  const typed = useDeferredValue(query) // 느린 기기에서 글자 입력이 목록 그리기에 밀리지 않게
  const tokens = useMemo(() => parseQuery(typed), [typed])
  const searching = tokens.join('').length >= 2

  const { results, matched } = useMemo(() => {
    if (state.status !== 'ready' || !searching) return { results: [], matched: 0 }
    const cmp = (SORTS.find((s) => s.key === sortKey) ?? SORTS[0]).cmp
    // 정렬 전에 MAX_RESULTS로 자르면 "시세 상위 50" 안에서만 재정렬돼 의미가 어긋남
    // → 전체 매칭을 정렬한 뒤 자른다 (매칭 수가 많아도 비교는 가벼움)
    const all = state.data
      .filter((item) => matchesTokens(item.searchKey, tokens))
      .map((item) => ({
        item,
        rank: sortKey === 'match' ? matchRank(item.searchKey, tokens) : 0,
      }))
      .sort((a, b) => a.rank - b.rank || cmp(a.item, b.item))
    return {
      results: all.slice(0, MAX_RESULTS).map((r) => r.item),
      matched: all.length,
    }
  }, [state, tokens, searching, sortKey])

  // 펼친 아이템: 주소에 적힌 것 → 없으면, 이름이 정확히 맞거나 결과가 하나뿐일 때 자동으로
  const picked = route.q.item
  const auto =
    searching &&
    results.length > 0 &&
    (results.length === 1 || matchRank(results[0].searchKey, tokens) === 0)
      ? results[0].id
      : null
  const openId = picked === 'none' ? null : (picked ?? auto)
  const setOpen = (id: string | null) =>
    navigate(
      { tab: 'search', q: { q: query.trim(), item: id ?? (auto ? 'none' : null) } },
      { replace: true },
    )

  // 검색하지 않을 때는 즐겨찾기 모아보기 — "내 관심 아이템 시세 한눈에"
  const favorites = useMemo(() => {
    if (state.status !== 'ready') return []
    return state.data
      .filter((item) => favIds.has(item.id))
      .sort((a, b) => (b.avg24hPrice ?? 0) - (a.avg24hPrice ?? 0))
  }, [state, favIds])

  // 즐겨찾기 아이템의 7일 가격 히스토리 (아이템별 캐시 — 새로 추가된 것만 받음)
  const favKey = [...favIds].sort().join(',')
  const histState = useAsyncData(
    () =>
      favIds.size > 0
        ? fetchPriceHistory([...favIds])
        : Promise.resolve(new Map<string, PricePoint[]>()),
    [favKey],
  )
  const histories = histState.status === 'ready' ? histState.data : null

  const showingFavs = !searching && favorites.length > 0

  // 즐겨찾기 모아보기가 한 번 표시되면 이후로는 카운트업 안 함.
  // 훅은 아래 early return보다 먼저 와야 함 (호출 순서 고정)
  useEffect(() => {
    if (showingFavs) favCountedUp = true
  }, [showingFavs])

  if (state.status === 'loading') {
    return <TableSkeleton label="아이템 데이터 불러오는 중…" />
  }
  if (state.status === 'error') {
    return <ErrorState message={state.message} onRetry={state.reload} />
  }

  return (
    <div>
      <div className="toolbar">
        <input
          className="search-input"
          type="search"
          placeholder="아이템 이름 (한국어·영어·약칭)"
          aria-label="아이템 이름 검색"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          // 폰에서는 열자마자 자판이 올라와 화면을 가리므로 마우스 기기에서만
          autoFocus={window.matchMedia('(hover: hover)').matches}
        />
        {searching && (
          <select
            className="sort-select"
            value={sortKey}
            onChange={(e) => setSortKey(e.target.value as SortKey)}
            aria-label="정렬 기준"
          >
            {SORTS.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
              </option>
            ))}
          </select>
        )}
      </div>
      {searching && results.length === 0 && (
        <p className="status empty">
          “{typed.trim()}”에 맞는 아이템이 없습니다. 한국어 이름, 영어 이름, 약칭(예: LEDX)으로
          찾을 수 있습니다.
        </p>
      )}
      {searching && results.length > 0 && (
        <>
          <p className="hint">
            <span role="status">
              {matched > MAX_RESULTS
                ? `${matched}개 중 ${MAX_RESULTS}개`
                : `${matched}개`}
            </span>{' '}
            · 실수익은 등록 수수료를 뺀 1개 값 · <PriceStamp />
          </p>
          <ItemsTable
            rows={results}
            favIds={favIds}
            onToggleFav={toggleFav}
            histories={histories}
            openId={openId}
            onOpen={setOpen}
            onQuest={onQuest}
            onProfit={onProfit}
          />
        </>
      )}
      {!searching && favorites.length > 0 && (
        <>
          <h2 className="fav-heading">★ 즐겨찾기 ({favorites.length})</h2>
          <p className="hint">
            🔔는 목표가 알림입니다. 이 사이트를 열어 둔 동안 15분마다 확인합니다. ·{' '}
            <PriceStamp />
          </p>
          <ItemsTable
            rows={favorites}
            favIds={favIds}
            onToggleFav={toggleFav}
            histories={histories}
            openId={openId}
            onOpen={setOpen}
            onQuest={onQuest}
            onProfit={onProfit}
            countUp={!favCountedUp}
            withAlerts
          />
        </>
      )}
      {!searching && favorites.length === 0 && (
        <p className="hint">
          자주 보는 아이템은 ★를 눌러 두면 여기에 시세가 모입니다.
        </p>
      )}
      <FeeCalc items={state.data} />
    </div>
  )
}
