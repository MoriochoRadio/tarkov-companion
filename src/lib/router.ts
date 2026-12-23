import { useSyncExternalStore } from 'react'
import { formatRoute, parseRoute, type Route } from './route'

// 주소 ↔ 화면 연결 + 스크롤 위치 기억.
// 새 화면으로 가면 맨 위에서 시작하고, 뒤로 가면 보던 자리로 돌아온다

type RouteInput = Parameters<typeof formatRoute>[0]

const SCROLL_KEY = 'tc:scroll' // 세션 저장소 — 새로고침해도 보던 자리 유지
let seq = 0
const newKey = () => `${Date.now().toString(36)}-${seq++}`

let route: Route = parseRoute(location.hash)
let entry: string = (history.state as { k?: string } | null)?.k ?? newKey()

const positions = new Map<string, number>()
try {
  for (const [k, y] of JSON.parse(sessionStorage.getItem(SCROLL_KEY) ?? '[]') as [
    string,
    number,
  ][]) {
    positions.set(k, y)
  }
} catch {
  // 저장된 위치가 없거나 깨짐 — 맨 위에서 시작
}

history.scrollRestoration = 'manual'
history.replaceState({ ...(history.state as object | null), k: entry }, '')

const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

const rememberScroll = () => positions.set(entry, Math.round(window.scrollY))

window.addEventListener('pagehide', () => {
  rememberScroll()
  try {
    sessionStorage.setItem(SCROLL_KEY, JSON.stringify([...positions].slice(-50)))
  } catch {
    // 저장 실패 — 위치만 못 되살릴 뿐
  }
})

// 목록이 다 그려져야 내려갈 수 있어서, 높이가 찰 때까지 잠깐 기다리며 맞춘다.
// 그사이 사용자가 직접 움직이면 바로 멈춘다
function restoreScroll(y: number) {
  let stop = false
  const cancel = () => {
    stop = true
  }
  const opts = { once: true, passive: true } as const
  for (const ev of ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const) {
    window.addEventListener(ev, cancel, opts)
  }
  const until = performance.now() + 8000
  const tick = () => {
    if (stop) return
    const max = document.documentElement.scrollHeight - window.innerHeight
    if (max >= y || performance.now() > until) {
      window.scrollTo(0, Math.min(y, max))
      return
    }
    setTimeout(tick, 60)
  }
  requestAnimationFrame(tick)
}

window.addEventListener('popstate', (e) => {
  rememberScroll()
  route = parseRoute(location.hash)
  const known = (e.state as { k?: string } | null)?.k
  entry = known ?? newKey()
  if (!known) history.replaceState({ k: entry }, '')
  emit()
  restoreScroll(positions.get(entry) ?? 0)
})

// 새로고침으로 다시 열렸을 때
if (positions.has(entry)) restoreScroll(positions.get(entry)!)

export function navigate(to: RouteInput, opts: { replace?: boolean } = {}): void {
  const hash = formatRoute(to)
  if (opts.replace) {
    history.replaceState({ ...(history.state as object | null), k: entry }, '', hash)
    route = parseRoute(hash)
    emit()
    return
  }
  if (hash === formatRoute(route)) return
  rememberScroll()
  entry = newKey()
  history.pushState({ k: entry, inApp: true }, '', hash)
  route = parseRoute(hash)
  emit()
  window.scrollTo(0, 0)
}

// 이 화면에 사이트 안에서 이동해 왔는가 — 링크로 바로 들어온 사람에게 뒤로가기를
// 시키면 사이트 밖으로 나가 버리므로 그때는 정해 둔 화면으로 보낸다
export const cameFromApp = (): boolean =>
  (history.state as { inApp?: boolean } | null)?.inApp === true

export function goBack(fallback: RouteInput): void {
  if (cameFromApp()) history.back()
  else navigate(fallback)
}

export function getRoute(): Route {
  return route
}

export function useRoute(): Route {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => {
        listeners.delete(l)
      }
    },
    () => route,
  )
}
