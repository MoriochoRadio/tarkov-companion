// 화면 주소 — "#/탭/항목?조건=값" 꼴. 해시를 쓰는 이유: GitHub Pages는 서버 규칙을
// 둘 수 없어 /quests 같은 진짜 경로는 새로고침하면 404가 된다.
//   #/quests                      퀘스트 목록
//   #/quests/5936d90786f7742b…    퀘스트 상세
//   #/maps/customs                세관 지도
//   #/search?q=salewa             아이템 검색 결과

export interface Route {
  tab: string
  id: string | null
  q: Record<string, string>
}

const safeDecode = (s: string): string => {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}

export function parseRoute(hash: string): Route {
  const body = hash.replace(/^#\/?/, '')
  const cut = body.indexOf('?')
  const path = cut < 0 ? body : body.slice(0, cut)
  const [tab = '', id = ''] = path.split('/')
  const q: Record<string, string> = {}
  if (cut >= 0) {
    for (const [k, v] of new URLSearchParams(body.slice(cut + 1))) if (v) q[k] = v
  }
  return { tab: safeDecode(tab), id: id ? safeDecode(id) : null, q }
}

export function formatRoute(route: {
  tab: string
  id?: string | null
  q?: Record<string, string | null | undefined>
}): string {
  const params = new URLSearchParams()
  for (const [k, v] of Object.entries(route.q ?? {})) if (v) params.set(k, v)
  const qs = params.toString()
  return `#/${encodeURIComponent(route.tab)}${
    route.id ? `/${encodeURIComponent(route.id)}` : ''
  }${qs ? `?${qs}` : ''}`
}
