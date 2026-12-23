import { useEffect, useMemo, useState } from 'react'
import { fetchGuideStatus } from '../api/guides'
import {
  biName,
  fetchQuests,
  type Quest,
  type QuestItemRef,
} from '../api/quests'
import { useAsyncData } from '../hooks/useAsyncData'
import { useEscapeKey } from '../hooks/useEscapeKey'
import { ACTIVE_QUESTS_KEY, DONE_QUESTS_KEY, useIdSet } from '../lib/favorites'
import { formatNumber } from '../lib/format'
import { usePlayerLevel } from '../lib/playerLevel'
import { usePrepCounts } from '../lib/prepCounts'
import { submitObjectiveItem } from '../lib/questNeeds'
import { useSticky } from '../hooks/useSticky'
import { conditionLabel, conditionSummary, levelRank, questGate } from '../lib/questGate'
import { pickForMap } from '../lib/plannerPicks'
import { formatRoute } from '../lib/route'
import { navigate, useRoute } from '../lib/router'
import { matchesTokens, parseQuery } from '../lib/searchText'
import { BackButton } from './BackButton'
import { DoneButton } from './DoneButton'
import { ErrorState, TableSkeleton } from './Skeleton'
import { StarButton } from './StarButton'
import { StorylineView } from './StorylineView'

const PAGE_SIZE = 60
// 데이터 도착 직후 첫 화면은 소량만 그려 단일 레이아웃 패스를 짧게 유지
// (저사양 기기에서 큰 패스 하나가 수 초 프리즈로 증폭되는 것을 실측으로 확인)
const FIRST_PAINT_ROWS = 20
// 화면에 다 나열하기 힘든 "아무 의약품이나" 류 목표는 일부만 표시
const MAX_OBJECTIVE_ITEMS = 6

type SortKey = 'level' | 'trader'

// 정렬 비교마다 로케일 비교기를 생성하지 않도록 단일 인스턴스 재사용
const collator = new Intl.Collator('ko')

// ---------- 상세 화면 ----------

// 아이템 칩: 아이콘 + 한/영 이름. 클릭하면 512px 이미지 라이트박스
function ItemChip({
  item,
  onZoom,
}: {
  item: QuestItemRef
  onZoom: (item: QuestItemRef) => void
}) {
  return (
    <button
      className="item-chip"
      onClick={() => item.imageLink && onZoom(item)}
      title={item.imageLink ? '클릭하면 큰 이미지' : undefined}
    >
      {item.iconLink && <img src={item.iconLink} alt="" loading="lazy" />}
      <span>{biName(item.nameKo, item.nameEn)}</span>
    </button>
  )
}

function QuestDetail({
  quest,
  byId,
  onSelect,
  onTab,
}: {
  quest: Quest
  byId: Map<string, Quest>
  onSelect: (id: string) => void
  onTab?: (tab: string, id?: string) => void
}) {
  const [zoomed, setZoomed] = useState<QuestItemRef | null>(null)
  useEscapeKey(!!zoomed, () => setZoomed(null))
  useEffect(() => {
    document.title = `${quest.nameKo} | Tarkov Companion`
  }, [quest.nameKo])
  const { ids: activeIds, toggle: toggleActive } = useIdSet(ACTIVE_QUESTS_KEY)
  const { ids: doneIds, toggle: toggleDone, set: setDone } = useIdSet(DONE_QUESTS_KEY)
  const { counts, add } = usePrepCounts()
  const guideState = useAsyncData(() => fetchGuideStatus(quest.id), [quest.id])
  const guide =
    guideState.status === 'ready' && typeof guideState.data === 'object'
      ? guideState.data
      : null
  const itemObjectives = quest.objectives.filter((o) => o.items?.length)
  const questLink = (id: string) => {
    const q = byId.get(id)
    if (!q) return null
    return (
      <button key={id} className="quest-link" onClick={() => onSelect(id)}>
        {q.displayName}
      </button>
    )
  }

  const [level] = usePlayerLevel()
  const gate = questGate(quest, doneIds, activeIds, Number(level))
  // 목표가 여러 맵에 걸친 퀘스트도 있어 목표 쪽 맵을 모두 모은다
  const goalMaps = [
    ...new Map(quest.objectives.flatMap((o) => o.maps).map((m) => [m.id, m])).values(),
  ]

  // "선행 모두 완료" — 이 퀘스트와 모든 전이적 선행을 완료로 (논리상 선행은 이미 깬 것).
  // 명시 버튼만 제공(행에서 자동 캐스케이드는 실수 위험). 해제는 개별 토글로.
  const markChainDone = () => {
    const seen = new Set<string>()
    const visit = (id: string) => {
      if (seen.has(id)) return
      seen.add(id)
      setDone(id, true)
      const q = byId.get(id)
      if (q) for (const r of q.requires) visit(r)
    }
    visit(quest.id)
  }

  return (
    <div>
      <div className="toolbar">
        <BackButton tab="quests" label="퀘스트 목록" />
        {quest.wikiLink && (
          <a className="source-link" href={quest.wikiLink} target="_blank" rel="noreferrer">
            위키 원문 ↗
          </a>
        )}
      </div>

      {/* 트레이더 초상화 + 거대 타이틀 — 상세 진입의 첫인상 */}
      <header className="quest-hero">
        {quest.trader.imageLink && (
          <img
            className="quest-hero-portrait"
            src={quest.trader.imageLink}
            alt={quest.trader.name}
            width={84}
            height={84}
          />
        )}
        <div className="quest-hero-text">
          <p className="quest-hero-meta">
            {quest.trader.name} · {quest.map?.name ?? '맵 무관'}
            {quest.minPlayerLevel > 0 && ` · 요구 레벨 ${quest.minPlayerLevel}`}
          </p>
          <h2 className="quest-title">
            {quest.displayName}
            {quest.kappaRequired && <span className="badge-kappa">κ 카파 필수</span>}
          </h2>
        </div>
      </header>

      <div className="quest-actions">
        <button
          className={`btn-ext${activeIds.has(quest.id) ? ' active' : ''}`}
          onClick={() => toggleActive(quest.id)}
        >
          {activeIds.has(quest.id) ? '★ 진행 중' : '☆ 진행 중으로 표시'}
        </button>
        <button
          className={`btn-ext btn-done${doneIds.has(quest.id) ? ' active' : ''}`}
          onClick={() => toggleDone(quest.id)}
          title="완료 처리하면 통합 체크리스트 등에서 이 퀘스트 아이템이 빠집니다"
        >
          {doneIds.has(quest.id) ? '✓ 완료함 · 취소' : '○ 완료로 표시'}
        </button>
        {goalMaps.length > 0 && goalMaps.length <= 3 &&
          goalMaps.map((m) => (
            <button
              key={m.id}
              className="btn-ext"
              onClick={() => {
                pickForMap(m.id, quest.id)
                onTab?.('planner', m.id)
              }}
            >
              🗺️ {m.name} 지도에서 보기
            </button>
          ))}
        {quest.map?.wiki && (
          <a className="btn-ext" href={quest.map.wiki} target="_blank" rel="noreferrer">
            📖 {quest.map.name} 위키
          </a>
        )}
        <a
          className="btn-ext"
          href={`https://www.youtube.com/results?search_query=${encodeURIComponent(
            `${quest.nameEn} tarkov quest`,
          )}`}
          target="_blank"
          rel="noreferrer"
        >
          ▶ 영상 공략 검색
        </a>
      </div>

      {!doneIds.has(quest.id) && (
        <p className={`quest-gate ${gate.state}`}>
          <strong>
            {gate.state === 'open' && '▶ 지금 받을 수 있습니다'}
            {gate.state === 'check' && (quest.requires.length > 0
                ? '▶ 선행 퀘스트는 끝났습니다'
                : '▶ 선행 퀘스트가 없습니다')}
            {gate.state === 'locked' && '🔒 아직 받을 수 없습니다'}
          </strong>
          {gate.missing.length > 0 && <span>남은 선행 {gate.missing.length}개</span>}
          {gate.levelShort && (
            <span>
              요구 레벨 {quest.minPlayerLevel} (내 레벨 {level})
            </span>
          )}
          {quest.conditions.length > 0 && (
            <span>상인 조건: {quest.conditions.map(conditionLabel).join(', ')}</span>
          )}
        </p>
      )}

      <section className="briefing-section">
        <h2>🎯 목표</h2>
        <ul className="quest-objectives">
          {quest.objectives.map((o) => (
            <li key={o.id}>
              <span className="dim">☐</span> {o.description || o.type}
              {o.optional && <span className="dim"> (선택)</span>}
            </li>
          ))}
        </ul>
      </section>

      {guide && (
        <section className="briefing-section">
          <h2>📖 공략</h2>
          <ol className="guide-steps">
            {guide.steps.map((step, i) => (
              // 일부 생성분에 "1단계:" 번호가 박혀 있음 — <ol>이 번호를 매기므로 제거
              <li key={i}>{step.replace(/^(?:\d+\s*단계|\d+)\s*[:.)]\s*/, '')}</li>
            ))}
          </ol>
          {guide.tips && <p className="guide-tips">💡 {guide.tips}</p>}
          {(guide.images?.length ?? 0) > 0 && (
            <ul className="story-guide-shots">
              {guide.images!.map((img, i) => (
                <li key={i}>
                  {/* 라이트박스는 아이템 칩과 공유 — 캡션을 이름 자리에 넣는다 */}
                  <button
                    onClick={() =>
                      setZoomed({
                        id: img.url,
                        nameKo: img.caption || '위치 스크린샷',
                        nameEn: '',
                        iconLink: null,
                        imageLink: img.url,
                      })
                    }
                    title="클릭하면 크게"
                  >
                    <img src={img.url} alt={img.caption} loading="lazy" />
                  </button>
                  {img.caption && <span className="dim">{img.caption}</span>}
                </li>
              ))}
            </ul>
          )}
          <p className="hint" style={{ margin: '8px 0 0' }}>
            출처:{' '}
            <a className="source-link" href={guide.sourceUrl} target="_blank" rel="noreferrer">
              EFT 위키 ({guide.license}) ↗
            </a>{' '}
            {guide.images?.length ? '· 이미지: EFT 위키 ' : ''}· AI{' '}
            {(guide.version ?? 1) >= 2 ? '번역' : '요약'}이라 틀릴 수 있습니다. 중요한 내용은
            원문을 확인하세요.
          </p>
        </section>
      )}
      {guideState.status === 'ready' && guideState.data === 'pending' && (
        <p className="hint">📖 이 퀘스트의 한국어 공략은 아직 준비 중입니다.</p>
      )}

      {itemObjectives.length > 0 && (
        <section className="briefing-section">
          <h2>📦 필요 아이템</h2>
          <p className="hint" style={{ margin: '0 0 8px' }}>
            모은 개수는 “내 진행”과 함께 쓰입니다. <span className="badge-fir">FIR</span>은
            레이드에서 직접 얻은 것만 인정됩니다.
          </p>
          <ul className="quest-objectives">
            {itemObjectives.map((o) => {
              const it = submitObjectiveItem(o)
              const reqCount = o.count ?? 1
              const got = it ? counts[it.id] ?? 0 : 0
              return (
                <li key={o.id}>
                  <span className="chip-row">
                    {(o.items ?? []).slice(0, MAX_OBJECTIVE_ITEMS).map((i) => (
                      <ItemChip key={i.id} item={i} onZoom={setZoomed} />
                    ))}
                  </span>
                  {(o.items?.length ?? 0) > MAX_OBJECTIVE_ITEMS && (
                    <span className="dim">
                      {' '}외 {(o.items?.length ?? 0) - MAX_OBJECTIVE_ITEMS}종 중
                    </span>
                  )}
                  {it ? (
                    <span
                      className="quest-item-track"
                      title="보유 개수(통합 체크리스트와 공유) · 이 퀘스트 요구량"
                    >
                      <button
                        className="prep-step"
                        onClick={() => add(it.id, -1)}
                        disabled={got === 0}
                        aria-label="보유 빼기"
                      >
                        −
                      </button>
                      <span className="num">보유 {got}</span>
                      <button
                        className="prep-step"
                        onClick={() => add(it.id, 1)}
                        aria-label="보유 더하기"
                      >
                        +
                      </button>
                      <span className={`num quest-item-need${got >= reqCount ? ' met' : ''}`}>
                        · 요구 ×{reqCount}
                        {got >= reqCount ? ' ✓' : ''}
                      </span>
                    </span>
                  ) : (
                    o.count != null && <span className="num"> × {o.count}</span>
                  )}
                  {o.foundInRaid === true && <span className="badge-fir">FIR 필수</span>}
                  {o.foundInRaid === false && <span className="dim"> (FIR 불필요)</span>}
                </li>
              )
            })}
          </ul>
        </section>
      )}

      <section className="briefing-section">
        <h2>🎁 보상</h2>
        <ul className="quest-objectives">
          {quest.experience > 0 && <li>경험치 +{formatNumber(quest.experience)}</li>}
          {quest.rewards.standing.map((s) => (
            <li key={s.trader}>
              {s.trader} 평판 {s.standing > 0 ? '+' : ''}
              {s.standing}
            </li>
          ))}
          {quest.rewards.items.map((i) => (
            <li key={i.id}>
              <span className="chip-row">
                <ItemChip item={i} onZoom={setZoomed} />
              </span>
              <span className="num"> × {i.count}</span>
            </li>
          ))}
          {quest.experience === 0 &&
            quest.rewards.standing.length === 0 &&
            quest.rewards.items.length === 0 && <li className="dim">보상 정보 없음</li>}
        </ul>
      </section>

      {(quest.requires.length > 0 ||
        quest.unlocks.length > 0 ||
        quest.branchOf.length > 0) && (
        <section className="briefing-section">
          <h2>🔗 퀘스트 체인</h2>
          {quest.requires.length > 0 && (
            <p>
              <span className="dim">선행:</span> {quest.requires.map(questLink)}
            </p>
          )}
          {quest.branchOf.length > 0 && (
            <p>
              <span className="dim">다음 퀘스트를 실패했을 때만 열립니다:</span>{' '}
              {quest.branchOf.map(questLink)}
            </p>
          )}
          {quest.requires.length > 0 && (
            <button
              className="btn-ext btn-done"
              onClick={markChainDone}
              title="이 퀘스트와 모든 선행을 완료로 표시"
            >
              ✓ 여기까지 선행 모두 완료
            </button>
          )}
          {quest.unlocks.length > 0 && (
            <p>
              <span className="dim">후행:</span> {quest.unlocks.map(questLink)}
            </p>
          )}
        </section>
      )}

      {zoomed?.imageLink && (
        <div
          className="lightbox"
          onClick={() => setZoomed(null)}
          role="dialog"
          aria-modal="true"
          aria-label={zoomed.nameKo}
        >
          <figure>
            <img src={zoomed.imageLink} alt={zoomed.nameKo} />
            <figcaption>
              {biName(zoomed.nameKo, zoomed.nameEn)}
              <span className="dim"> · 누르면 닫힘 · 이미지: tarkov.dev</span>
            </figcaption>
          </figure>
        </div>
      )}
    </div>
  )
}

// ---------- 목록 화면 ----------

function GateBadge({
  quest,
  gate,
  done,
}: {
  quest: Quest
  gate: ReturnType<typeof questGate>
  done: boolean
}) {
  if (done) return null
  if (gate.missing.length > 0) {
    return (
      <span className="quest-status locked" title="먼저 깨야 할 퀘스트 수">
        🔒 {gate.missing.length}
      </span>
    )
  }
  // 선행이 원래 없는 퀘스트까지 표시하면 목록이 표시로 뒤덮여 의미가 없다
  if (gate.levelShort || quest.requires.length === 0) return null
  return (
    <span className="quest-status avail" title="선행 퀘스트를 모두 끝냄">
      ▶
    </span>
  )
}

// 1.0부터 메인 스토리는 트레이더 의뢰와 별개인 "스토리 챕터" 시스템 —
// tarkov.dev tasks(510개)는 전부 트레이더 의뢰라 1.0 기준 사이드퀘스트.
// 스토리라인은 위키 기반 정적 데이터(StorylineView)로 구분해 보여준다.
type QuestMode = 'side' | 'story'

export function QuestsTab({
  onTab,
}: {
  onTab?: (tab: string, id?: string) => void
}) {
  const state = useAsyncData(fetchQuests)
  const selectedId = useRoute().id
  const [mode, setMode] = useSticky<QuestMode>('quests-mode', 'side')
  const [trader, setTrader] = useSticky<string>('quests-trader', '')
  const [map, setMap] = useSticky<string>('quests-map', '')
  // "내 레벨" — 준비물 탭과 공유·localStorage 유지 (이 레벨로 받을 수 있는 퀘스트만)
  const [maxLevel, setMaxLevel] = usePlayerLevel()
  const [query, setQuery] = useSticky<string>('quests-query', '')
  const [sortKey, setSortKey] = useSticky<SortKey>('quests-sort', 'level')
  const [activeOnly, setActiveOnly] = useSticky<boolean>('quests-active', false)
  const [hideDone, setHideDone] = useSticky<boolean>('quests-hideDone', false)
  const [availOnly, setAvailOnly] = useSticky<boolean>('quests-avail', false)
  const [visible, setVisible] = useState(FIRST_PAINT_ROWS)
  const { ids: activeIds, toggle: toggleActive } = useIdSet(ACTIVE_QUESTS_KEY)
  const { ids: doneIds, toggle: toggleDone } = useIdSet(DONE_QUESTS_KEY)
  const gateOf = (quest: Quest) => questGate(quest, doneIds, activeIds, Number(maxLevel))
  const openQuest = (id: string) => navigate({ tab: 'quests', id })

  // 첫 페인트가 끝나면 한 페이지 분량으로 확장 (2단계 렌더)
  useEffect(() => {
    if (state.status === 'ready' && visible < PAGE_SIZE) {
      const t = setTimeout(() => setVisible(PAGE_SIZE), 50)
      return () => clearTimeout(t)
    }
    // visible은 의도적으로 제외 — 확장은 데이터 도착 후 1회만
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.status])

  const quests = state.status === 'ready' ? state.data : []
  const byId = useMemo(() => new Map(quests.map((q) => [q.id, q])), [quests])

  const traders = useMemo(
    () => [...new Map(quests.map((q) => [q.trader.id, q.trader])).values()],
    [quests],
  )
  const maps = useMemo(() => {
    const m = new Map<string, { id: string; name: string }>()
    for (const q of quests) {
      if (q.map) m.set(q.map.id, q.map)
    }
    return [...m.values()]
  }, [quests])

  const filtered = useMemo(() => {
    const tokens = parseQuery(query)
    const level = Number(maxLevel)
    const result = quests.filter(
      (quest) =>
        (!activeOnly || activeIds.has(quest.id)) &&
        (!hideDone || !doneIds.has(quest.id)) &&
        (!availOnly || (!doneIds.has(quest.id) && gateOf(quest).state !== 'locked')) &&
        (!trader || quest.trader.id === trader) &&
        (!map || quest.map?.id === map) &&
        (!maxLevel || quest.minPlayerLevel <= level) &&
        matchesTokens(quest.searchKey, tokens),
    )
    return result.sort((a, b) =>
      sortKey === 'level'
        ? levelRank(a) - levelRank(b) ||
          collator.compare(a.trader.name, b.trader.name)
        : collator.compare(a.trader.name, b.trader.name) ||
          levelRank(a) - levelRank(b),
    )
  }, [quests, trader, map, maxLevel, query, sortKey, activeOnly, activeIds, hideDone, availOnly, doneIds])

  const modeSeg = (
    <div className="toolbar">
      <nav className="mode-seg" aria-label="퀘스트 구분">
        <button className={mode === 'side' ? 'active' : ''} onClick={() => setMode('side')}>
          상인 퀘스트
        </button>
        <button className={mode === 'story' ? 'active' : ''} onClick={() => setMode('story')}>
          스토리라인
        </button>
      </nav>
    </div>
  )

  // 스토리라인은 위키 기반 경량 JSON — 3MB 퀘스트 응답을 기다릴 필요 없음
  if (mode === 'story') {
    return (
      <div>
        {modeSeg}
        <StorylineView />
      </div>
    )
  }

  if (state.status === 'loading') {
    return (
      <div>
        {modeSeg}
        <TableSkeleton rows={10} label="퀘스트 데이터 불러오는 중…" />
      </div>
    )
  }
  if (state.status === 'error') {
    return (
      <div>
        {modeSeg}
        <ErrorState message={state.message} onRetry={state.reload} />
      </div>
    )
  }

  const selected = selectedId ? byId.get(selectedId) : null
  if (selected) {
    return (
      <QuestDetail
        key={selected.id}
        quest={selected}
        byId={byId}
        onSelect={openQuest}
        onTab={onTab}
      />
    )
  }
  if (selectedId) {
    return (
      <div>
        <div className="toolbar">
          <BackButton tab="quests" label="퀘스트 목록" />
        </div>
        <p className="status empty">
          이 주소의 퀘스트를 찾을 수 없습니다. 게임에서 없어졌거나 다른 모드(PvP·PvE·시즌)에만
          있는 퀘스트일 수 있습니다.
        </p>
      </div>
    )
  }

  const shown = filtered.slice(0, visible)
  const filtering = Boolean(
    query || trader || map || activeOnly || hideDone || availOnly || maxLevel,
  )
  const resetFilters = () => {
    setQuery('')
    setTrader('')
    setMap('')
    setActiveOnly(false)
    setHideDone(false)
    setAvailOnly(false)
    setMaxLevel('')
    setVisible(PAGE_SIZE)
  }

  return (
    <div>
      {modeSeg}
      <div className="toolbar">
        <input
          className="search-input"
          type="search"
          placeholder="퀘스트 이름 (한국어·영어)"
          aria-label="퀘스트 이름 검색"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setVisible(PAGE_SIZE)
          }}
        />
        <select aria-label="상인" value={trader} onChange={(e) => { setTrader(e.target.value); setVisible(PAGE_SIZE) }}>
          <option value="">전체 상인</option>
          {traders.map((t) => (
            <option key={t.id} value={t.id}>{t.name}</option>
          ))}
        </select>
        <select aria-label="맵" value={map} onChange={(e) => { setMap(e.target.value); setVisible(PAGE_SIZE) }}>
          <option value="">전체 맵</option>
          {maps.map((m) => (
            <option key={m.id} value={m.id}>{m.name}</option>
          ))}
        </select>
        <input
          className="level-input"
          type="number"
          min="1"
          max="79"
          placeholder="내 레벨"
          aria-label="내 레벨"
          value={maxLevel}
          onChange={(e) => { setMaxLevel(e.target.value); setVisible(PAGE_SIZE) }}
        />
        <select aria-label="정렬" value={sortKey} onChange={(e) => setSortKey(e.target.value as SortKey)}>
          <option value="level">레벨순</option>
          <option value="trader">상인순</option>
        </select>
        <label className="toggle">
          <input
            type="checkbox"
            checked={activeOnly}
            onChange={(e) => { setActiveOnly(e.target.checked); setVisible(PAGE_SIZE) }}
          />
          ★ 진행 중만
        </label>
        <label className="toggle">
          <input
            type="checkbox"
            checked={hideDone}
            onChange={(e) => { setHideDone(e.target.checked); setVisible(PAGE_SIZE) }}
          />
          ✓ 완료 숨기기
        </label>
        <label className="toggle">
          <input
            type="checkbox"
            checked={availOnly}
            onChange={(e) => { setAvailOnly(e.target.checked); setVisible(PAGE_SIZE) }}
          />
          ▶ 받을 수 있는 것만
        </label>
      </div>
      <p className="hint list-status">
        <span role="status">
          {filtered.length === quests.length
            ? `퀘스트 ${quests.length}개`
            : `${quests.length}개 중 ${filtered.length}개`}
        </span>
        <span>☆ 진행 중</span>
        <span>○ 완료</span>
        <span>🔒 남은 선행 수</span>
        <span>κ 카파 필수</span>
        {filtering && (
          <button className="quest-link" onClick={resetFilters}>
            조건 모두 지우기
          </button>
        )}
      </p>
      {maxLevel && (
        <p className="hint">
          레벨 {maxLevel} 이하 퀘스트만 보입니다. 요구 레벨이 데이터에 없는 퀘스트도 함께
          나옵니다.
        </p>
      )}
      {activeOnly && filtered.length === 0 && (
        <p className="hint">
          진행 중으로 표시한 퀘스트가 없습니다. 목록에서 ☆를 누르면 여기에 모입니다.
        </p>
      )}
      {!activeOnly && filtered.length === 0 && (
        <p className="status empty">조건에 맞는 퀘스트가 없습니다.</p>
      )}
      <table className="data-table quest-table card-table">
        <thead>
          <tr>
            <th>퀘스트</th>
            <th>상인</th>
            <th>맵</th>
            <th className="num">수령 조건</th>
          </tr>
        </thead>
        <tbody>
          {shown.map((q) => (
            <tr
              key={q.id}
              className={`quest-row${doneIds.has(q.id) ? ' done' : ''}`}
              onClick={() => openQuest(q.id)}
            >
              <td>
                <div className="quest-name-cell">
                  <StarButton
                    on={activeIds.has(q.id)}
                    onToggle={() => toggleActive(q.id)}
                    label="진행 중"
                  />
                  <DoneButton
                    on={doneIds.has(q.id)}
                    onToggle={() => toggleDone(q.id)}
                  />
                  {/* 행 전체가 눌리지만 키보드·새 탭 열기를 위해 이름은 진짜 링크 */}
                  <a
                    className="quest-name-text"
                    href={formatRoute({ tab: 'quests', id: q.id })}
                    onClick={(e) => {
                      e.stopPropagation()
                      if (e.ctrlKey || e.metaKey || e.shiftKey) return
                      e.preventDefault()
                      openQuest(q.id)
                    }}
                  >
                    {q.displayName}
                  </a>
                  <GateBadge quest={q} gate={gateOf(q)} done={doneIds.has(q.id)} />
                  {q.kappaRequired && <span className="badge-kappa">κ</span>}
                  {q.wikiLink && (
                    // 상세로 들어가지 않고 행에서 바로 위키 공략으로 (행 클릭과 분리)
                    <a
                      className="wiki-mini"
                      href={q.wikiLink}
                      target="_blank"
                      rel="noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      title="위키에서 공략 보기"
                    >
                      위키 ↗
                    </a>
                  )}
                </div>
              </td>
              <td data-label="상인">
                <span className="trader-cell">
                  {q.trader.imageLink && (
                    <img
                      className="trader-avatar"
                      src={q.trader.imageLink}
                      alt=""
                      width={22}
                      height={22}
                      loading="lazy"
                    />
                  )}
                  {q.trader.name}
                </span>
              </td>
              <td className="dim" data-label="맵">{q.map?.name ?? '무관'}</td>
              <td data-label="수령 조건">
                {conditionSummary(q)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {filtered.length > visible && (
        <button className="load-more" onClick={() => setVisible((v) => v + PAGE_SIZE)}>
          더 보기 ({filtered.length - visible}개 남음)
        </button>
      )}
    </div>
  )
}
