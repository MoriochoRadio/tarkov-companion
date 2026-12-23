import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './index.css'

// 탭 코드를 필요할 때 받게 나눴기 때문에, 화면을 켜 둔 사이 새 버전이 배포되면
// 옛 파일 이름을 찾다 실패할 수 있다 → 한 번만 새로고침해 새 버전으로 넘어간다
// (오프라인이거나 방금 새로고침했으면 반복하지 않음)
window.addEventListener('vite:preloadError', (event) => {
  const KEY = 'tc:reloaded-at'
  try {
    const last = Number(sessionStorage.getItem(KEY) ?? 0)
    if (!navigator.onLine || Date.now() - last < 60_000) return
    sessionStorage.setItem(KEY, String(Date.now()))
  } catch {
    return
  }
  event.preventDefault()
  location.reload()
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// PWA: 프로덕션에서만 서비스워커 등록 (개발 서버가 캐시되면 디버깅이 꼬임)
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register(`${import.meta.env.BASE_URL}sw.js`)
      .catch((err: unknown) => console.warn('서비스워커 등록 실패:', err))
  })
}
