// 게임 모드(PvP / PvE / 시즌) — 서버마다 시세·퀘스트·진행 기록이 전부 다르다.
// 같은 날 그래픽 카드가 PvP 18만 / PvE 58만 / 시즌 8만 루블인 식이라(2026-12-23 실측)
// PvP 시세만 보여 주면 다른 모드 이용자에게는 틀린 정보가 된다.
//
// 저장 규칙: PvP는 예전부터 쓰던 키 그대로(tc:done-quests) — 기존 기록을 건드리지 않는다.
// 다른 모드는 앞에 모드 이름을 붙인 새 키(tc:pve:done-quests)에 따로 쌓는다.
// 모드를 바꾸면 페이지를 다시 읽는다: 데이터 캐시·저장소를 한꺼번에 갈아 끼우는 가장 안전한 방법

export type GameMode = 'regular' | 'pve' | 'pvp-season'

export const GAME_MODES: { key: GameMode; label: string }[] = [
  { key: 'regular', label: 'PvP' },
  { key: 'pve', label: 'PvE' },
  { key: 'pvp-season', label: '시즌' },
]

export const MODE_KEY = 'tc:mode'

// 모드별로 따로 쌓이는 진행 기록. 새 기록 키를 만들면 여기에 넣어야
// 백업·복원·초기화·모드 간 복사에 자동으로 포함된다
export const PROGRESS_KEYS = [
  'tc:active-quests',
  'tc:done-quests',
  'tc:prep-counts',
  'tc:hideout-built',
  'tc:my-level',
  'tc:price-alerts',
  'tc:quest-item-marks',
  'tc:story-done',
  'tc:planner-picks',
  'tc:planner-hidden',
  'tc:planner-done',
] as const

// 모드와 상관없이 하나만 두는 값 (관심 아이템 목록, 화면 취향)
export const SHARED_KEYS = ['tc:fav-items', 'tc:planner-extracts'] as const

export function parseMode(raw: string | null | undefined): GameMode {
  return GAME_MODES.some((m) => m.key === raw) ? (raw as GameMode) : 'regular'
}

export function scopedKey(mode: GameMode, key: string): string {
  return mode === 'regular' ? key : key.replace(/^tc:/, `tc:${mode}:`)
}

function readMode(): GameMode {
  try {
    return parseMode(localStorage.getItem(MODE_KEY))
  } catch {
    return 'regular' // 저장소 접근 불가(시크릿 모드 등)
  }
}

export const GAME_MODE: GameMode = readMode()
export const GAME_MODE_LABEL = GAME_MODES.find((m) => m.key === GAME_MODE)!.label

// 지금 모드의 저장 키
export const modeKey = (key: string): string => scopedKey(GAME_MODE, key)

export function switchMode(mode: GameMode): void {
  try {
    localStorage.setItem(MODE_KEY, mode)
  } catch {
    return
  }
  location.reload()
}

type KV = Pick<Storage, 'getItem' | 'setItem'>

export function hasProgress(store: KV, mode: GameMode): boolean {
  return PROGRESS_KEYS.some((k) => {
    const v = store.getItem(scopedKey(mode, k))
    return v != null && v !== '' && v !== '[]' && v !== '{}'
  })
}

// PvP에 적어 둔 기록을 다른 모드로 복사. 가격 알림은 시세가 달라 의미가 없어 뺀다.
// 이미 값이 있는 칸은 덮어쓰지 않는다
export function copyProgress(store: KV, from: GameMode, to: GameMode): number {
  let n = 0
  for (const k of PROGRESS_KEYS) {
    if (k === 'tc:price-alerts') continue
    const v = store.getItem(scopedKey(from, k))
    if (v == null || store.getItem(scopedKey(to, k)) != null) continue
    store.setItem(scopedKey(to, k), v)
    n++
  }
  return n
}
