import { useEffect, useMemo, useState } from 'react'
import { fetchAmmo, fetchGuns, type AmmoInfo } from '../api/tarkov'
import { useAsyncData } from '../hooks/useAsyncData'
import { useSticky } from '../hooks/useSticky'
import { formatRub } from '../lib/format'
import { makeSearchKey, matchesTokens, matchRank, parseQuery } from '../lib/searchText'
import { PriceStamp } from './DataNotice'
import { ItemCell } from './ItemRow'
import { ErrorState, TableSkeleton } from './Skeleton'

// API의 구경 코드("Caliber556x45NATO")를 사람이 읽는 이름으로
const CALIBER_NAMES: Record<string, string> = {
  Caliber545x39: '5.45x39',
  Caliber556x45NATO: '5.56x45 NATO',
  Caliber762x39: '7.62x39',
  Caliber762x51: '7.62x51 NATO',
  Caliber762x54R: '7.62x54R',
  Caliber9x18PM: '9x18 마카로프',
  Caliber9x19PARA: '9x19 파라벨럼',
  Caliber9x21: '9x21',
  Caliber9x39: '9x39',
  Caliber1143x23ACP: '.45 ACP',
  Caliber46x30: '4.6x30',
  Caliber57x28: '5.7x28',
  Caliber366TKM: '.366 TKM',
  Caliber127x55: '12.7x55',
  Caliber86x70: '.338 라푸아',
  Caliber762x35: '.300 블랙아웃',
  Caliber68x51: '6.8x51',
  Caliber762x25TT: '7.62x25 TT',
  Caliber9x33R: '.357 매그넘',
  Caliber12g: '12게이지',
  Caliber20g: '20게이지',
  Caliber23x75: '23x75',
  Caliber127x33: '.50 AE',
  Caliber127x99: '.50 BMG',
  Caliber93x64: '9.3x64',
  Caliber58x42: '5.8x42',
  Caliber784x49: '.308 ME',
  Caliber40x46: '40x46 유탄',
  Caliber40mmRU: '40mm VOG 유탄',
  Caliber26x75: '26x75 신호탄',
  Caliber20x1mm: '20x1mm (장난감 총)',
}

function caliberLabel(caliber: string | null): string {
  if (!caliber) return '기타'
  return CALIBER_NAMES[caliber] ?? caliber.replace(/^Caliber/, '')
}

// 플리와 상인 중 싼 값. 둘 다 없으면 null (제작이나 레이드에서만)
function cheapest(ammo: AmmoInfo): number | null {
  const prices = [ammo.item.avg24hPrice ?? 0, ammo.offers[0]?.price ?? 0].filter((v) => v > 0)
  return prices.length ? Math.min(...prices) : null
}

// 어디서 사나 — 플리 시세만 쓰면 플리 금지 탄이 전부 "—"가 되어
// 상인이 파는데도 못 구하는 탄처럼 보인다
function SourceCell({ ammo }: { ammo: AmmoInfo }) {
  const flea = ammo.item.avg24hPrice ?? 0
  const offer = ammo.offers[0]
  if (flea <= 0 && !offer) return <span className="dim">판매 없음</span>
  return (
    <span className="ammo-source">
      {flea > 0 && (
        <span>
          {formatRub(flea)} <span className="dim">플리</span>
        </span>
      )}
      {offer && (
        <span>
          {formatRub(offer.price)}{' '}
          <span className="dim">
            {offer.trader} LL{offer.level}
            {offer.questLocked && ' · 퀘스트 해금'}
          </span>
        </span>
      )}
    </span>
  )
}

// 첫 화면은 조금만 — 200줄을 한 번에 그리면 느린 기기에서 오래 멈춘다
const FIRST_PAINT_ROWS = 24

type SortKey = 'damage' | 'penetrationPower' | 'armorDamage' | 'price'

function sortValue(ammo: AmmoInfo, key: SortKey): number {
  if (key === 'price') return cheapest(ammo) ?? 0
  if (key === 'damage') return totalDamage(ammo)
  return ammo[key]
}

// 산탄은 펠릿당 데미지라 총 데미지로 환산해서 표시
function totalDamage(ammo: AmmoInfo): number {
  return ammo.damage * (ammo.projectileCount ?? 1)
}

// 방어구 클래스별 관통 효율 0~6 (커뮤니티 탄약 차트 방식의 근사식).
// 클래스 c의 기준 방어력을 c×10으로 보고, 관통력이 기준+15면 확실(6),
// 기준-15면 무력(0), 사이는 선형. 실전은 내구도·명중 각도에 따라 달라짐
function armorRating(pen: number, cls: number): number {
  return Math.max(0, Math.min(6, Math.round((pen - (cls * 10 - 15)) / 5)))
}

// C2~C6 한 줄 칩 — 데스크톱 표·모바일 카드 양쪽에서 같은 마크업 사용
function ArmorCells({ pen }: { pen: number }) {
  return (
    <span className="ammo-armor">
      {[2, 3, 4, 5, 6].map((cls) => {
        const r = armorRating(pen, cls)
        return (
          <span
            key={cls}
            className={`ammo-r ammo-r${r}`}
            title={`클래스 ${cls} 방어구 — 효율 ${r}/6`}
          >
            {r}
          </span>
        )
      })}
    </span>
  )
}

export function AmmoTab() {
  const state = useAsyncData(() => Promise.all([fetchAmmo(), fetchGuns()]))
  const [caliber, setCaliber] = useSticky<string>('ammo-caliber', '')
  const [query, setQuery] = useSticky<string>('ammo-query', '')
  const [sortKey, setSortKey] = useSticky<SortKey>('ammo-sort', 'penetrationPower')
  const [ascending, setAscending] = useSticky<boolean>('ammo-asc', false)
  const [visible, setVisible] = useState(FIRST_PAINT_ROWS)

  useEffect(() => {
    if (state.status !== 'ready') return
    const t = setTimeout(() => setVisible(Infinity), 80)
    return () => clearTimeout(t)
  }, [state.status])

  const ammoList = state.status === 'ready' ? state.data[0] : null
  const guns = state.status === 'ready' ? state.data[1] : null

  const calibers = useMemo(() => {
    if (!ammoList) return []
    const unique = [...new Set(ammoList.map((a) => a.caliber ?? ''))]
    return unique
      .map((c) => ({ value: c, label: caliberLabel(c || null) }))
      .sort((a, b) => a.label.localeCompare(b.label, 'ko'))
  }, [ammoList])

  // 검색: 총 이름이 정확히 맞으면 그 총의 구경 → 탄 이름 → 총 이름 일부 순으로 해석
  const { rows, gunNote } = useMemo(() => {
    if (!ammoList || !guns) return { rows: [], gunNote: null }
    const tokens = parseQuery(query)
    let list = caliber ? ammoList.filter((a) => (a.caliber ?? '') === caliber) : ammoList
    let gunNote: string | null = null
    if (tokens.length > 0) {
      const gunHits = guns.filter((g) => matchesTokens(g.searchKey, tokens))
      const exact = gunHits.filter((g) => matchRank(g.searchKey, tokens) === 0)
      const ammoHits = list.filter(
        (a) =>
          matchesTokens(a.searchKey, tokens) ||
          matchesTokens(makeSearchKey(caliberLabel(a.caliber)), tokens),
      )
      const use = exact.length > 0 ? exact : ammoHits.length > 0 ? [] : gunHits
      if (use.length > 0) {
        const set = new Set(use.map((g) => g.caliber))
        list = list.filter((a) => a.caliber != null && set.has(a.caliber))
        const names = [...new Set(use.map((g) => g.name))]
        gunNote = `${names.slice(0, 4).join(', ')}${
          names.length > 4 ? ` 외 ${names.length - 4}종` : ''
        } → ${[...set].map((c) => caliberLabel(c)).join(', ')}`
      } else {
        list = ammoHits
      }
    }
    const dir = ascending ? -1 : 1
    const sorted = [...list].sort((a, b) => {
      // 값을 모르는 탄(판매 없음)은 어느 방향이든 맨 뒤
      if (sortKey === 'price') {
        const pa = cheapest(a)
        const pb = cheapest(b)
        if (pa == null || pb == null) return Number(pa == null) - Number(pb == null)
      }
      return (sortValue(b, sortKey) - sortValue(a, sortKey)) * dir
    })
    return { rows: sorted, gunNote }
  }, [ammoList, guns, caliber, query, sortKey, ascending])

  if (state.status === 'loading') {
    return <TableSkeleton rows={8} label="탄약 데이터 불러오는 중…" />
  }
  if (state.status === 'error') {
    return <ErrorState message={state.message} onRetry={state.reload} />
  }

  const sortBy = (key: SortKey) => {
    if (sortKey === key) setAscending(!ascending)
    else {
      setSortKey(key)
      setAscending(key === 'price') // 값은 싼 것부터, 성능은 높은 것부터
    }
  }
  const sortableHeader = (key: SortKey, label: string) => (
    <th
      className="num sortable"
      aria-sort={sortKey === key ? (ascending ? 'ascending' : 'descending') : undefined}
    >
      <button onClick={() => sortBy(key)}>
        {label}
        <span aria-hidden>{sortKey === key ? (ascending ? ' ▴' : ' ▾') : ''}</span>
      </button>
    </th>
  )

  return (
    <div>
      <div className="toolbar">
        <input
          className="search-input"
          type="search"
          placeholder="총 또는 탄 이름 (예: M4A1, M855A1)"
          aria-label="총 또는 탄 이름 검색"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select
          aria-label="구경"
          value={caliber}
          onChange={(e) => setCaliber(e.target.value)}
        >
          <option value="">전체 구경</option>
          {calibers.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
        {/* 폰에서는 표 제목 줄이 없어 정렬을 여기서 고른다 */}
        <select
          className="card-only"
          aria-label="정렬"
          value={`${sortKey}:${ascending ? 'asc' : 'desc'}`}
          onChange={(e) => {
            const [k, dir] = e.target.value.split(':')
            setSortKey(k as SortKey)
            setAscending(dir === 'asc')
          }}
        >
          <option value="penetrationPower:desc">관통 높은순</option>
          <option value="damage:desc">데미지 높은순</option>
          <option value="armorDamage:desc">방어구 손상 높은순</option>
          <option value="price:asc">싼 순</option>
          <option value="price:desc">비싼 순</option>
          <option value="penetrationPower:asc" hidden>
            관통 낮은순
          </option>
          <option value="damage:asc" hidden>
            데미지 낮은순
          </option>
          <option value="armorDamage:asc" hidden>
            방어구 손상 낮은순
          </option>
        </select>
      </div>
      {gunNote && <p className="ammo-gun-note">{gunNote}</p>}
      <p className="hint">
        <span role="status">{rows.length}종</span> · <PriceStamp />
        <br />
        <span className="ammo-legend">
          C2~C6 = 방어구 등급별 관통{' '}
          <span className="ammo-r ammo-r6">6</span>확실{' '}
          <span className="ammo-r ammo-r4">4</span>양호{' '}
          <span className="ammo-r ammo-r2">2</span>불안정{' '}
          <span className="ammo-r ammo-r0">0</span>튕김
        </span>{' '}
        (관통력으로 어림한 등급)
      </p>
      {rows.length === 0 && (
        <p className="status empty">
          맞는 탄약이 없습니다.{' '}
          <button
            className="quest-link"
            onClick={() => {
              setQuery('')
              setCaliber('')
            }}
          >
            조건 지우기
          </button>
        </p>
      )}
      <table className="data-table card-table ammo-table">
        <thead>
          <tr>
            <th>탄약</th>
            <th>구경</th>
            {sortableHeader('damage', '데미지')}
            {sortableHeader('penetrationPower', '관통')}
            <th>방어구 효율 C2~C6</th>
            {sortableHeader('armorDamage', '방어구 손상')}
            {sortableHeader('price', '구하는 곳')}
          </tr>
        </thead>
        <tbody>
          {rows.slice(0, visible).map((ammo) => (
            <tr key={ammo.item.id}>
              <td>
                <ItemCell
                  iconLink={ammo.item.iconLink}
                  name={ammo.item.name}
                  shortName={ammo.item.shortName}
                />
              </td>
              <td className="dim" data-label="구경">{caliberLabel(ammo.caliber)}</td>
              <td className="num" data-label="데미지">
                <span className="ammo-stat">
                  {totalDamage(ammo)}
                  {(ammo.projectileCount ?? 1) > 1 && (
                    <span className="dim"> ({ammo.damage}×{ammo.projectileCount})</span>
                  )}
                  <span
                    className="ammo-bar"
                    style={{ width: `${Math.min(100, totalDamage(ammo) / 1.8)}%` }}
                    aria-hidden
                  />
                </span>
              </td>
              <td className="num" data-label="관통">
                <span className="ammo-stat">
                  {ammo.penetrationPower}
                  <span
                    className="ammo-bar pen"
                    style={{ width: `${Math.min(100, ammo.penetrationPower / 0.75)}%` }}
                    aria-hidden
                  />
                </span>
              </td>
              <td data-label="방어구 효율">
                <ArmorCells pen={ammo.penetrationPower} />
              </td>
              <td className="num" data-label="방어구 손상">{ammo.armorDamage}</td>
              <td className="num" data-label="구하는 곳">
                <SourceCell ammo={ammo} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
