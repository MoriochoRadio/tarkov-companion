import { useEffect, useState, useSyncExternalStore } from 'react'
import { getDataStatus, refreshAll, subscribeDataStatus } from '../api/jsonApi'
import { agoLabel, clockLabel } from '../lib/ago'

const useDataStatus = () => useSyncExternalStore(subscribeDataStatus, getDataStatus)

// "8분 전"이 멈춰 있지 않게 1분마다 다시 그린다
export function useMinuteTick(): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60_000)
    return () => clearInterval(t)
  }, [])
  return now
}

const OLD_MS = 6 * 3600_000 // 시세가 이보다 오래됐으면 눈에 띄게 알린다

// 새 데이터를 확인하지 못했거나 시세가 오래됐을 때만 나오는 안내
export function DataNotice() {
  const { itemsAt, failed, checking } = useDataStatus()
  const now = useMinuteTick()
  const old = itemsAt != null && now - itemsAt > OLD_MS
  if (!failed && !(old && !checking)) return null
  return (
    <div className="briefing-stale data-notice" role="status">
      <span>
        {failed
          ? '새 데이터를 확인하지 못해 전에 받아 둔 내용을 보여 줍니다.'
          : 'tarkov.dev의 시세가 한동안 갱신되지 않았습니다.'}
        {itemsAt != null && ` 시세 기준: ${agoLabel(itemsAt, now)}.`}
      </span>
      <button className="btn-ext" onClick={refreshAll} disabled={checking}>
        {checking ? '확인 중…' : '다시 확인'}
      </button>
    </div>
  )
}

// 시세가 언제 것인지 — 시세를 보여 주는 탭의 안내 줄에 붙인다
export function PriceStamp() {
  const { itemsAt, checking } = useDataStatus()
  const now = useMinuteTick()
  if (itemsAt == null) return null
  return (
    <span className="price-stamp">
      시세 기준 {clockLabel(itemsAt, now)} ({agoLabel(itemsAt, now)})
      {checking && ' · 새 시세 확인 중'}
    </span>
  )
}
