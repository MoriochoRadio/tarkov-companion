// "이 퀘스트를 지금 받을 수 있나" 판단.
// tarkov.dev는 퀘스트 절반 이상(2026-12-23 기준 506개 중 268개)의 요구 레벨을 0으로 준다.
// '제한 없음'이 아니라 상인 로열티나 게임 내부 진행 값 같은 다른 조건이 따로 오는 것이라,
// 아는 조건만 판단하고 확인할 수 없는 조건은 있다고 그대로 알려 준다

export type QuestCondition =
  | { kind: 'loyalty' | 'reputation'; trader: string; compare: string; value: number }
  | { kind: 'progress'; trader: string }

export interface GateInput {
  id: string
  minPlayerLevel: number
  requires: readonly string[]
  startable: readonly string[]
  conditions: readonly QuestCondition[]
}

export interface Gate {
  missing: string[] // 아직 못 끝낸 선행 퀘스트 id
  levelShort: boolean // 내 레벨을 적었고, 요구 레벨보다 낮음
  // locked: 받을 수 없음이 확실 · check: 선행은 끝났지만 상인 조건은 직접 확인 · open: 받을 수 있음
  state: 'locked' | 'check' | 'open'
}

export function questGate(
  quest: GateInput,
  doneIds: ReadonlySet<string>,
  activeIds: ReadonlySet<string>,
  myLevel: number, // 0 = 안 적음
): Gate {
  const missing = quest.requires.filter(
    (id) => !doneIds.has(id) && !(quest.startable.includes(id) && activeIds.has(id)),
  )
  const levelShort = myLevel > 0 && quest.minPlayerLevel > myLevel
  const state =
    missing.length > 0 || levelShort
      ? 'locked'
      : quest.conditions.length > 0
        ? 'check'
        : 'open'
  return { missing, levelShort, state }
}

export function conditionLabel(c: QuestCondition): string {
  if (c.kind === 'progress') return `${c.trader} 의뢰 진행도`
  if (c.kind === 'loyalty') return `${c.trader} LL${c.value}`
  const word = { '<': '미만', '<=': '이하', '>': '초과' }[c.compare] ?? '이상'
  return `${c.trader} 평판 ${c.value} ${word}`
}

// 목록의 조건 칸에 들어갈 짧은 말
export function conditionSummary(q: GateInput): string {
  const parts: string[] = []
  if (q.minPlayerLevel > 0) parts.push(`레벨 ${q.minPlayerLevel}`)
  for (const c of q.conditions) {
    parts.push(
      c.kind === 'loyalty' ? `LL${c.value}` : c.kind === 'reputation' ? '평판' : '진행도',
    )
  }
  return [...new Set(parts)].join(' · ') || '—'
}

// 레벨순 정렬 값 — 레벨을 모르는 퀘스트(0)는 뒤로. 예전엔 0이 맨 앞이라
// 후반 등대지기 의뢰가 목록 첫 줄에 나왔다
export const levelRank = (q: { minPlayerLevel: number }): number =>
  q.minPlayerLevel > 0 ? q.minPlayerLevel : Number.MAX_SAFE_INTEGER
