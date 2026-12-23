import { fetchHideoutRequirements } from '../api/hideout'
import { craftBarterOutputIds, fetchProfitData } from '../api/profit'
import { fetchQuests } from '../api/quests'
import {
  fetchItemDetail,
  fetchPriceHistory,
  getFleaRates,
  type TarkovItem,
} from '../api/tarkov'
import { useAsyncData } from '../hooks/useAsyncData'
import { DONE_QUESTS_KEY, HIDEOUT_BUILT_KEY, useIdSet } from '../lib/favorites'
import { formatRub } from '../lib/format'
import { itemNeeds } from '../lib/itemNeeds'
import { usePrepCounts } from '../lib/prepCounts'
import { sellAdvice } from '../lib/sellAdvice'
import { Sparkline } from './Sparkline'

const MAX_LINKS = 6

// 아이템 한 개 펼친 칸 — 레이드 뒤 정리할 때의 세 가지 질문에 답한다.
// "어디에 팔까 / 어디서 살까 / 나한테 필요한가"
export function ItemPanel({
  item,
  onQuest,
  onProfit,
}: {
  item: TarkovItem
  onQuest?: (id: string) => void
  onProfit?: (id: string) => void
}) {
  const detail = useAsyncData(() => fetchItemDetail(item.id), [item.id])
  const needsState = useAsyncData(
    () => Promise.all([fetchQuests(), fetchHideoutRequirements()]),
    [],
  )
  const profit = useAsyncData(fetchProfitData)
  const history = useAsyncData(() => fetchPriceHistory([item.id]), [item.id])
  const { ids: doneIds } = useIdSet(DONE_QUESTS_KEY)
  const { ids: built } = useIdSet(HIDEOUT_BUILT_KEY)
  const { counts, add } = usePrepCounts()

  if (detail.status !== 'ready') {
    return (
      <div className="item-panel">
        <p className="hint" role="status">
          {detail.status === 'error' ? '아이템 정보를 불러오지 못했습니다.' : '불러오는 중…'}
        </p>
      </div>
    )
  }
  const d = detail.data
  if (!d) return null

  const noFlea = item.types.includes('noFlea')
  const top = d.sellTo[0] ?? null
  const advice = sellAdvice(
    { basePrice: item.basePrice, fleaPrice: item.avg24hPrice, noFlea, bestTrader: top },
    getFleaRates(),
  )
  const slots = item.width * item.height
  const points = history.status === 'ready' ? history.data.get(item.id) : undefined

  return (
    <div className="item-panel">
      <section>
        <h3>팔 때</h3>
        <p className="item-verdict">
          {advice.best === 'flea' &&
            (top ? (
              <>
                <strong>플리가 {formatRub(advice.gap)} 더 받습니다</strong>
              </>
            ) : (
              <strong>플리에서만 팔 수 있습니다</strong>
            ))}
          {advice.best === 'trader' &&
            (advice.fleaNet == null ? (
              <strong>{top!.trader}에게 파세요</strong>
            ) : (
              <strong>
                {top!.trader}에게 파는 편이 {formatRub(advice.gap)} 낫습니다
              </strong>
            ))}
          {advice.best === 'none' && <strong>지금은 팔아서 남는 곳이 없습니다</strong>}
        </p>
        <dl className="item-facts">
          <div>
            <dt>플리 실수익</dt>
            <dd className="num">
              {advice.fleaNet == null ? (
                noFlea ? (
                  '플리 등록 불가'
                ) : (
                  '시세 없음'
                )
              ) : advice.fleaNet <= 0 ? (
                '수수료가 시세보다 큼'
              ) : (
                <>
                  {formatRub(advice.fleaNet)}{' '}
                  <span className="dim">수수료 {formatRub(advice.fee)} 뺀 값</span>
                </>
              )}
            </dd>
          </div>
          <div>
            <dt>상인</dt>
            <dd className="num">
              {top ? (
                <>
                  {formatRub(top.price)} <span className="dim">{top.trader}</span>
                </>
              ) : (
                '사 주는 상인 없음'
              )}
            </dd>
          </div>
          {slots > 1 && (advice.fleaNet ?? top?.price ?? 0) > 0 && (
            <div>
              <dt>한 칸당</dt>
              <dd className="num">
                {formatRub(Math.max(advice.fleaNet ?? 0, top?.price ?? 0) / slots)}{' '}
                <span className="dim">
                  {item.width}×{item.height}
                </span>
              </dd>
            </div>
          )}
          {!noFlea && (d.fleaLevel ?? 0) > 0 && (
            <div>
              <dt>플리 조건</dt>
              <dd>레벨 {d.fleaLevel} 이상</dd>
            </div>
          )}
        </dl>
      </section>

      <section>
        <h3>살 때</h3>
        <dl className="item-facts">
          {!noFlea && (
            <div>
              <dt>플리</dt>
              <dd className="num">
                {formatRub(item.avg24hPrice)}
              </dd>
            </div>
          )}
          {d.low24h != null && d.high24h != null && d.low24h > 0 && (
            <div>
              <dt>24시간</dt>
              <dd className="num">
                {formatRub(d.low24h)} ~ {formatRub(d.high24h)}
              </dd>
            </div>
          )}
          {!noFlea && (
            <div>
              <dt>매물</dt>
              <dd className="num">
                {d.offerCount.toLocaleString('ko-KR')}개
                {d.offerCount > 0 && d.offerCount < 10 && (
                  <span className="dim"> 매물이 적어 시세가 크게 흔들릴 수 있음</span>
                )}
              </dd>
            </div>
          )}
          {d.buyFrom.map((o, i) => (
            <div key={i}>
              <dt>{o.trader}</dt>
              <dd className="num">
                {formatRub(o.price)}{' '}
                <span className="dim">
                  LL{o.level}
                  {o.questLocked && ' · 퀘스트 해금'}
                </span>
              </dd>
            </div>
          ))}
          {noFlea && d.buyFrom.length === 0 && (
            <div>
              <dt>구매</dt>
              <dd>플리·상인 판매 없음</dd>
            </div>
          )}
        </dl>
        {points && points.length > 1 && (
          <p className="item-panel-spark">
            <Sparkline points={points} /> <span className="dim">7일 추이</span>
          </p>
        )}
      </section>

      <section className="item-panel-needs">
        <h3>필요한 곳</h3>
        {needsState.status === 'loading' && <p className="hint">확인하는 중…</p>}
        {needsState.status === 'error' && (
          <p className="hint">
            퀘스트 정보를 불러오지 못했습니다.{' '}
            <button className="quest-link" onClick={needsState.reload}>
              다시 시도
            </button>
          </p>
        )}
        {needsState.status === 'ready' &&
          (() => {
            const n = itemNeeds(item.id, needsState.data[0], needsState.data[1])
            const quests = n.quests.filter((u) => !doneIds.has(u.quest.id))
            const hideout = n.hideout.filter((h) => !built.has(`${h.stationId}:${h.level}`))
            const oneOf = n.oneOf.filter((q) => !doneIds.has(q.id))
            const opens = n.opens.filter((q) => !doneIds.has(q.id))
            const total =
              quests.reduce((s, u) => s + u.count, 0) +
              hideout.reduce((s, h) => s + h.count, 0)
            const finished =
              n.quests.length + n.hideout.length + n.oneOf.length + n.opens.length > 0
            const got = counts[item.id] ?? 0
            if (total === 0 && oneOf.length === 0 && opens.length === 0) {
              return (
                <p className="item-verdict">
                  {finished
                    ? '이미 끝낸 곳에만 쓰였습니다. 이제 필요 없습니다.'
                    : '퀘스트 제출이나 은신처 건설에 쓰이지 않습니다.'}
                </p>
              )
            }
            const links = (list: typeof opens) => (
              <>
                {list.slice(0, MAX_LINKS).map((q) => (
                  <button key={q.id} className="quest-link" onClick={() => onQuest?.(q.id)}>
                    {q.nameKo}
                  </button>
                ))}
                {list.length > MAX_LINKS && (
                  <span className="dim"> 외 {list.length - MAX_LINKS}개</span>
                )}
              </>
            )
            return (
              <>
                {total > 0 && (
                  <p className="item-verdict item-got">
                    <strong>
                      {got >= total ? `${total}개 다 모았습니다` : `${total - got}개 더 필요합니다`}
                    </strong>
                    <span className="prep-counter">
                      <button
                        className="prep-step"
                        onClick={() => add(item.id, -1)}
                        disabled={got === 0}
                        aria-label={`${item.name} 모은 개수 빼기`}
                      >
                        −
                      </button>
                      <span className="num prep-progress-num">
                        {got}
                        <span className="dim">/{total}</span>
                      </span>
                      <button
                        className="prep-step"
                        onClick={() => add(item.id, 1)}
                        aria-label={`${item.name} 모은 개수 더하기`}
                      >
                        +
                      </button>
                    </span>
                  </p>
                )}
                {total > 0 && (
                  <ul className="prep-needs">
                    {quests.map((u, i) => (
                      <li key={`q${i}`}>
                        <button
                          className="prep-need-link"
                          onClick={() => onQuest?.(u.quest.id)}
                        >
                          <span className="prep-need-body">
                            <span className="prep-kind quest">퀘스트</span>
                            {u.quest.displayName}
                            <span className="num"> × {u.count}</span>
                            {u.fir && <span className="badge-fir">FIR</span>}
                          </span>
                          <span className="prep-need-go" aria-hidden>
                            →
                          </span>
                        </button>
                      </li>
                    ))}
                    {hideout.map((h) => (
                      <li key={`${h.stationId}:${h.level}`}>
                        <span className="prep-kind">은신처</span>
                        {h.stationName} {h.level}레벨
                        <span className="num"> × {h.count}</span>
                        {h.fir && <span className="badge-fir">FIR</span>}
                      </li>
                    ))}
                  </ul>
                )}
                {opens.length > 0 && (
                  <p className="item-panel-links">
                    <span className="dim">이 열쇠를 쓰는 퀘스트:</span> {links(opens)}
                  </p>
                )}
                {oneOf.length > 0 && (
                  <p className="item-panel-links">
                    <span className="dim">여러 아이템 중 하나로 낼 수 있는 퀘스트:</span>{' '}
                    {links(oneOf)}
                  </p>
                )}
              </>
            )
          })()}
      </section>

      <div className="item-panel-actions">
        {profit.status === 'ready' &&
          craftBarterOutputIds(profit.data).has(item.id) &&
          onProfit && (
            <button className="btn-ext" onClick={() => onProfit(item.id)}>
              제작·물물교환으로 얻기
            </button>
          )}
        {d.wikiLink && (
          <a className="btn-ext" href={d.wikiLink} target="_blank" rel="noreferrer">
            위키 ↗
          </a>
        )}
      </div>
    </div>
  )
}
