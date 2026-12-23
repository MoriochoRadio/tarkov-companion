// 시각 표시 공통 — "15:10 (8분 전)", "12월 22일 23:40 (9시간 전)"
export function agoLabel(ms: number, now = Date.now()): string {
  const min = Math.max(0, Math.floor((now - ms) / 60_000))
  if (min < 1) return '방금'
  if (min < 60) return `${min}분 전`
  const h = Math.floor(min / 60)
  if (h < 48) return `${h}시간 전`
  return `${Math.floor(h / 24)}일 전`
}

export function clockLabel(ms: number, now = Date.now()): string {
  const d = new Date(ms)
  const time = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  return d.toDateString() === new Date(now).toDateString()
    ? time
    : `${d.getMonth() + 1}월 ${d.getDate()}일 ${time}`
}

// 앞으로 남은 시간 — "1시간 5분", "3분"
export function untilLabel(ms: number, now = Date.now()): string {
  const min = Math.ceil((ms - now) / 60_000)
  if (min <= 0) return '곧'
  return min < 60 ? `${min}분` : `${Math.floor(min / 60)}시간 ${min % 60}분`
}
