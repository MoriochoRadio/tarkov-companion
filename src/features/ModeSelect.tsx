import { useState } from 'react'
import {
  copyProgress,
  GAME_MODE,
  GAME_MODE_LABEL,
  GAME_MODES,
  hasProgress,
  modeKey,
  switchMode,
  type GameMode,
} from '../lib/gameMode'

// 게임 모드 전환 — 서버마다 시세가 몇 배씩 달라 어느 화면에서든 보이게 헤더에 둔다
export function ModeSelect() {
  return (
    <label className="mode-select">
      <span className="sr-only">게임 모드</span>
      <select
        value={GAME_MODE}
        onChange={(e) => switchMode(e.target.value as GameMode)}
        title="시세·퀘스트를 볼 서버. 진행 기록은 모드마다 따로 저장됩니다"
      >
        {GAME_MODES.map((m) => (
          <option key={m.key} value={m.key}>
            {m.label}
          </option>
        ))}
      </select>
    </label>
  )
}

const STARTED_KEY = modeKey('tc:mode-started')

function shouldAsk(): boolean {
  if (GAME_MODE === 'regular') return false
  try {
    return (
      !localStorage.getItem(STARTED_KEY) &&
      !hasProgress(localStorage, GAME_MODE) &&
      hasProgress(localStorage, 'regular')
    )
  } catch {
    return false
  }
}

// PvE·시즌을 처음 고른 사람에게: 지금까지 PvP 칸에 적어 온 기록을 그대로 쓸지 묻는다.
// 예전엔 모드 구분이 없어 PvE 이용자의 기록도 전부 PvP 칸에 들어 있다
export function ModeNotice() {
  const [open, setOpen] = useState(shouldAsk)
  if (!open) return null

  const close = () => {
    try {
      localStorage.setItem(STARTED_KEY, '1')
    } catch {
      // 저장 실패 — 다음에 한 번 더 물을 뿐
    }
    setOpen(false)
  }

  return (
    <div className="mode-notice" role="status">
      <p>
        <strong>{GAME_MODE_LABEL} 진행 기록이 비어 있습니다.</strong> 기록은 모드마다 따로
        저장됩니다. 지금까지 적어 둔 PvP 기록을 복사해 이어 쓸 수도 있습니다.
      </p>
      <div className="mode-notice-actions">
        <button
          className="btn-ext"
          onClick={() => {
            copyProgress(localStorage, 'regular', GAME_MODE)
            close()
            location.reload() // 이미 메모리에 올라온 빈 기록을 다시 읽게
          }}
        >
          PvP 기록 복사
        </button>
        <button className="btn-ext" onClick={close}>
          빈 기록으로 시작
        </button>
      </div>
    </div>
  )
}
