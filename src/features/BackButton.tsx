import { cameFromApp, goBack } from '../lib/router'

// 상세 화면의 뒤로 버튼 — 사이트 안에서 왔으면 보던 자리로, 링크로 바로
// 들어왔으면 목록으로 보낸다
export function BackButton({ tab, label }: { tab: string; label: string }) {
  return (
    <button className="quest-back" onClick={() => goBack({ tab })}>
      ← {cameFromApp() ? '뒤로' : label}
    </button>
  )
}
