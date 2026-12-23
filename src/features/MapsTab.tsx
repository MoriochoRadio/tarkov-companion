import { fetchMapLinks, fetchMaps, type MapExtract, type TarkovMap } from '../api/maps'
import { useEffect, useMemo } from 'react'
import { useAsyncData } from '../hooks/useAsyncData'
import { useTilt } from '../hooks/useTilt'
import { agoLabel } from '../lib/ago'
import { fetchMapMeta, metaForNormalizedName } from '../lib/mapProject'
import { formatRoute } from '../lib/route'
import { navigate, useRoute } from '../lib/router'
import { BackButton } from './BackButton'
import { useMinuteTick } from './DataNotice'
import { MapViewer, type ExtractMarker } from './MapViewer'
import { ErrorState, TableSkeleton } from './Skeleton'

const FACTION_LABELS: Record<MapExtract['faction'], string> = {
  pmc: 'PMC 전용',
  shared: '공용',
  scav: '스캐브 전용',
}

// 탈출구 목록 — 진영별로 묶어 접이식으로 (카드 기본 높이를 지키기 위해)
function ExtractList({ extracts }: { extracts: MapExtract[] }) {
  if (extracts.length === 0) return null
  const groups = (['pmc', 'shared', 'scav'] as const)
    .map((f) => ({ f, list: extracts.filter((e) => e.faction === f) }))
    .filter((g) => g.list.length > 0)
  const pmcCount = extracts.filter((e) => e.faction !== 'scav').length
  return (
    <details className="map-extracts">
      <summary>
        🚪 탈출구 {extracts.length}개{' '}
        <span className="dim">(PMC 이용 가능 {pmcCount})</span>
      </summary>
      {groups.map((g) => (
        <p key={g.f} className="map-extract-group">
          <span className={`extract-tag extract-${g.f}`}>{FACTION_LABELS[g.f]}</span>
          {g.list.map((e) => e.name).join(' · ')}
        </p>
      ))}
    </details>
  )
}

function bossLabel(map: TarkovMap): string {
  if (map.bosses.length === 0) return '보스 없음'
  // 같은 보스가 스폰 지점별로 중복 — 이름 기준으로 합치고 최고 확률 표시
  const byName = new Map<string, number>()
  for (const b of map.bosses) {
    byName.set(b.name, Math.max(byName.get(b.name) ?? 0, b.spawnChance))
  }
  return [...byName.entries()]
    .map(([name, chance]) => `${name} ${Math.round(chance * 100)}%`)
    .join(' · ')
}

// 배너에 올릴 보스 초상화 — 이름 기준 중복 제거, 최대 3명
function bossPortraits(map: TarkovMap): { name: string; src: string }[] {
  const seen = new Set<string>()
  const out: { name: string; src: string }[] = []
  for (const b of map.bosses) {
    if (!b.portrait || seen.has(b.name)) continue
    seen.add(b.name)
    out.push({ name: b.name, src: b.portrait })
    if (out.length >= 3) break
  }
  return out
}

function MapFacts({ map }: { map: TarkovMap }) {
  const now = useMinuteTick()
  // 제보가 하루 넘게 지났으면 지금 어디 있는지 알려 주지 못한다
  const goons =
    map.goonsSeenAt != null && now - map.goonsSeenAt < 24 * 3600_000 ? map.goonsSeenAt : null
  return (
    <dl className="map-facts">
      <div>
        <dt>레이드</dt>
        <dd className="num">{map.raidDuration ? `${map.raidDuration}분` : '—'}</dd>
      </div>
      <div>
        <dt>인원</dt>
        <dd className="num">{map.players ?? '—'}</dd>
      </div>
      <div>
        <dt>보스</dt>
        <dd>{bossLabel(map)}</dd>
      </div>
      {goons != null && (
        <div>
          <dt>군스</dt>
          <dd>{agoLabel(goons, now)} 목격 제보</dd>
        </div>
      )}
      {map.accessKeys.length > 0 && (
        <div>
          <dt>요구</dt>
          <dd>
            {map.accessKeys.join(', ')}
            {(map.accessKeysMinPlayerLevel ?? 0) > 0 &&
              ` (레벨 ${map.accessKeysMinPlayerLevel} 이상)`}
          </dd>
        </div>
      )}
    </dl>
  )
}

function MapCard({
  map,
  links,
  hasMap,
  onPlan,
}: {
  map: TarkovMap
  links: { label: string; url: string }[]
  hasMap: boolean // 이 사이트에 지도가 실려 있나
  onPlan: () => void
}) {
  const tilt = useTilt<HTMLElement>()
  const portraits = bossPortraits(map)
  return (
    <section
      className="map-card"
      ref={tilt.ref}
      onMouseMove={tilt.onMove}
      onMouseLeave={tilt.onLeave}
    >
      {/* 보스 초상화 배너 + 초대형 맵 이름 — 이미지 출처는 아이템 아이콘과 동일(tarkov.dev) */}
      <div className="map-banner">
        {portraits.length > 0 && (
          <div className="map-banner-bosses" aria-hidden>
            {portraits.map((p) => (
              <img key={p.name} src={p.src} alt="" loading="lazy" title={p.name} />
            ))}
          </div>
        )}
        {/* 코드·이름을 한 칸에 쌓아 긴 이름이 줄바꿈돼도 코드·초상화와 겹치지 않게 */}
        <div className="map-titles">
          <span className="map-code">{map.normalizedName}</span>
          <h2 className="map-name">{map.name}</h2>
        </div>
      </div>
      <MapFacts map={map} />
      <ExtractList extracts={map.extracts} />
      <div className="quest-actions">
        {hasMap && (
          <a
            className="btn-ext map-open"
            href={formatRoute({ tab: 'maps', id: map.normalizedName })}
            onClick={(e) => {
              if (e.ctrlKey || e.metaKey || e.shiftKey) return
              e.preventDefault()
              navigate({ tab: 'maps', id: map.normalizedName })
            }}
          >
            지도·탈출구 보기
          </a>
        )}
        <button className="btn-ext" onClick={onPlan}>
          퀘스트 계획
        </button>
        <a
          className="btn-ext"
          href={`https://tarkov.dev/map/${map.normalizedName}`}
          target="_blank"
          rel="noreferrer"
        >
          tarkov.dev ↗
        </a>
        {map.wiki && (
          <a className="btn-ext" href={map.wiki} target="_blank" rel="noreferrer">
            위키 ↗
          </a>
        )}
        {links.map((l) => (
          <a key={l.url} className="btn-ext" href={l.url} target="_blank" rel="noreferrer">
            {l.label}
          </a>
        ))}
      </div>
    </section>
  )
}

// 맵 한 장 — 지도 위에 탈출구, 아래에 진영별 탈출구 이름
function MapDetail({
  map,
  onTab,
}: {
  map: TarkovMap
  onTab?: (tab: string, id?: string) => void
}) {
  const metaState = useAsyncData(fetchMapMeta)
  useEffect(() => {
    document.title = `${map.name} 지도 | Tarkov Companion`
  }, [map.name])
  const meta =
    metaState.status === 'ready'
      ? metaForNormalizedName(metaState.data, map.normalizedName)
      : null
  const markers = useMemo<ExtractMarker[]>(
    () =>
      map.extracts.flatMap((e, i) =>
        e.position
          ? [
              {
                key: e.id || `ext-${i}`,
                x: e.position.x,
                z: e.position.z,
                name: e.name,
                faction: e.faction,
              },
            ]
          : [],
      ),
    [map],
  )
  const groups = (['pmc', 'shared', 'scav'] as const)
    .map((f) => ({ f, list: map.extracts.filter((e) => e.faction === f) }))
    .filter((g) => g.list.length > 0)

  return (
    <div>
      <div className="toolbar">
        <BackButton tab="maps" label="맵 목록" />
        <button className="btn-ext" onClick={() => onTab?.('planner', map.id)}>
          퀘스트 계획
        </button>
        <a
          className="btn-ext"
          href={`https://tarkov.dev/map/${map.normalizedName}`}
          target="_blank"
          rel="noreferrer"
        >
          tarkov.dev ↗
        </a>
      </div>
      <header className="map-detail-head">
        <span className="map-code">{map.normalizedName}</span>
        <h2 className="map-name">{map.name}</h2>
      </header>
      {metaState.status === 'loading' && <p className="hint">지도 불러오는 중…</p>}
      {metaState.status === 'error' && (
        <ErrorState message={metaState.message} onRetry={metaState.reload} />
      )}
      {metaState.status === 'ready' && !meta && (
        <p className="status empty">
          이 맵의 지도는 아직 이 사이트에 없습니다. 위의 tarkov.dev 링크에서 볼 수 있습니다.
        </p>
      )}
      {meta && (
        <MapViewer
          key={map.id}
          meta={meta}
          svgUrl={`${import.meta.env.BASE_URL}maps/${meta.svg}`}
          markers={[]}
          extracts={markers}
        />
      )}
      <div className="map-detail-cols">
        <section className="briefing-section">
          <h2>탈출구</h2>
          {groups.length === 0 && <p className="hint">탈출구 정보가 없습니다.</p>}
          {groups.map((g) => (
            <div key={g.f} className="map-extract-list">
              <span className={`extract-tag extract-${g.f}`}>{FACTION_LABELS[g.f]}</span>
              <ul>
                {g.list.map((e) => (
                  <li key={e.id || e.name}>{e.name}</li>
                ))}
              </ul>
            </div>
          ))}
        </section>
        <section className="briefing-section">
          <h2>정보</h2>
          <MapFacts map={map} />
        </section>
      </div>
    </div>
  )
}

export function MapsTab({
  onTab,
}: {
  onTab?: (tab: string, id?: string) => void
}) {
  const id = useRoute().id
  const metaState = useAsyncData(fetchMapMeta)
  const mapsState = useAsyncData(fetchMaps)
  const linksState = useAsyncData(fetchMapLinks)

  if (mapsState.status === 'loading') {
    return <TableSkeleton rows={6} label="맵 데이터 불러오는 중…" />
  }
  if (mapsState.status === 'error') {
    return <ErrorState message={mapsState.message} onRetry={mapsState.reload} />
  }

  const links = linksState.status === 'ready' ? linksState.data : {}
  const picked = id ? mapsState.data.find((m) => m.normalizedName === id) : null
  if (picked) return <MapDetail key={picked.id} map={picked} onTab={onTab} />

  return (
    <div>
      {id && <p className="status empty">“{id}” 맵을 찾을 수 없습니다. 아래에서 골라 주세요.</p>}
      {mapsState.data.length === 0 ? (
        <p className="hint">표시할 맵이 없습니다. 잠시 뒤 다시 열어 주세요.</p>
      ) : (
        <div className="maps-grid">
          {mapsState.data.map((m) => (
            <MapCard
              key={m.id}
              map={m}
              links={links[m.normalizedName] ?? []}
              hasMap={
                metaState.status === 'ready' &&
                metaForNormalizedName(metaState.data, m.normalizedName) != null
              }
              onPlan={() => onTab?.('planner', m.id)}
            />
          ))}
        </div>
      )}
    </div>
  )
}
