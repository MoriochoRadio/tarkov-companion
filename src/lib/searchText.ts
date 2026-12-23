// 이름 검색 공통 규칙 — 모든 검색창이 같은 방식으로 찾도록 한 곳에 모음.
//  - 띄어쓰기·대소문자·기호를 무시한다: "그래픽카드" = "그래픽 카드", "m4a1" = "M4A1"
//  - 여러 낱말은 순서와 상관없이 전부 들어 있으면 찾는다: "card graphics"
//  - 데이터에 없는 한국어 별명은 영어 이름으로 바꿔서도 찾는다: "살레와" → Salewa

// 찾기용 글자 묶음을 만든다. 낱말이 서로 붙어 엉뚱하게 걸리지 않게 이름 사이는 '|'로 나눔
export function squash(text: string): string {
  return text.toLowerCase().replace(/[^\p{L}\p{N}|]+/gu, '')
}

export function makeSearchKey(...names: (string | null | undefined)[]): string {
  const parts = new Set<string>()
  for (const n of names) {
    const s = n ? squash(n.replace(/\|/g, ' ')) : ''
    if (s) parts.add(s)
  }
  return [...parts].join('|')
}

// 한국 이용자가 부르는 이름 → 데이터에 있는 이름. 실제로 0건이 나오던 것만 넣는다
const ALIASES: Record<string, string> = {
  살레와: 'salewa',
  레덱스: 'ledx',
  그리즐리: 'grizzly',
  글카: '그래픽카드',
  비코: '비트코인',
  버텍스: 'virtex',
  알틴: 'altyn',
  슬릭: 'slick',
  모신: 'mosin',
  돈케이스: '돈가방',
  인텔: 'intelligence',
}

export function parseQuery(query: string): string[] {
  return query
    .split(/\s+/)
    .map(squash)
    .filter(Boolean)
}

export function matchesQuery(searchKey: string, query: string): boolean {
  return matchesTokens(searchKey, parseQuery(query))
}

// 목록을 거를 때는 parseQuery를 한 번만 하고 이 함수를 돌린다
export function matchesTokens(searchKey: string, tokens: readonly string[]): boolean {
  return tokens.every(
    (t) => searchKey.includes(t) || (ALIASES[t] != null && searchKey.includes(ALIASES[t])),
  )
}

// 낮을수록 앞: 0 이름이 똑같음 · 1 이름이 그 말로 시작 · 2 중간에 들어 있음
export function matchRank(searchKey: string, tokens: readonly string[]): number {
  const joined = tokens.map((t) => ALIASES[t] ?? t).join('')
  if (!joined) return 2
  let best = 2
  for (const part of searchKey.split('|')) {
    if (part === joined) return 0
    if (part.startsWith(joined)) best = 1
  }
  return best
}
