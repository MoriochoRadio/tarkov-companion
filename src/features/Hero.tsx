import { useEffect, useRef, useState } from 'react'
import { fetchBriefingDates } from '../api/briefings'
import { fetchCounts } from '../api/tarkov'
import { useAsyncData } from '../hooks/useAsyncData'
import { startHeroCanvas } from '../lib/heroCanvas'
import { HeroWeapon } from './WeaponShowcase'

// 풀스크린 히어로 인트로 — 첫 방문자 전용 (게이트는 App.tsx의 shouldShowHero).
// 절대 원칙: 매일 쓰는 사람을 방해하지 않는다 — 재방문/PWA에선 아예 안 뜸

export function Hero({ onEnter }: { onEnter: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [leaving, setLeaving] = useState(false)
  const leavingRef = useRef(false) // 이벤트 리스너의 stale closure 방지

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  const statsState = useAsyncData(async () => {
    const [counts, dates] = await Promise.all([fetchCounts(), fetchBriefingDates()])
    return { ...counts, briefings: dates.length }
  })
  const stats = statsState.status === 'ready' ? statsState.data : null

  function beginLeave() {
    if (leavingRef.current) return
    leavingRef.current = true
    if (reduced) {
      onEnter() // 즉시 입장 — 페이드 생략
      return
    }
    setLeaving(true) // CSS opacity 전환 → onTransitionEnd에서 onEnter
  }

  // 배경 canvas (reduced-motion이면 정적 한 프레임)
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    return startHeroCanvas(canvas, { staticFrame: reduced }).stop
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // 스크롤(휠/터치)·키보드로도 입장 + 히어로 떠 있는 동안 본문 스크롤 잠금
  useEffect(() => {
    const go = () => beginLeave()
    const onKey = (e: KeyboardEvent) => {
      if (['Enter', ' ', 'ArrowDown', 'Escape'].includes(e.key)) beginLeave()
    }
    window.addEventListener('wheel', go, { passive: true })
    window.addEventListener('touchmove', go, { passive: true })
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('wheel', go)
      window.removeEventListener('touchmove', go)
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <section
      className={`hero${leaving ? ' leaving' : ''}`}
      aria-label="Tarkov Companion 소개"
      onTransitionEnd={(e) => {
        if (e.target === e.currentTarget && leaving) onEnter()
      }}
    >
      <canvas ref={canvasRef} className="hero-canvas" aria-hidden />
      <div className="hero-content">
        <h1 className="hero-logo">
          <svg className="hero-mark" viewBox="0 0 64 64" aria-hidden>
            <path d="M2 2H50L62 14V62H2Z" />
            <rect x="13" y="15" width="38" height="9" />
            <rect x="27.5" y="27" width="9" height="23" />
          </svg>
          <span>
            TARKOV <span className="logo-accent">COMPANION</span>
          </span>
        </h1>
        <p className="hero-sub">
          타르코프 한국어 컴패니언 — 플리마켓 시세, 퀘스트·은신처 진행, 매일 아침 자동 브리핑
        </p>
        <HeroWeapon />
        {/* 라이브 수치는 큰 숫자 카드 대신 한 줄 기록으로 */}
        <p className="hero-stats num" aria-live="polite">
          {stats
            ? `아이템 ${stats.items.toLocaleString('ko-KR')} · 퀘스트 ${stats.quests.toLocaleString('ko-KR')} · 브리핑 ${stats.briefings.toLocaleString('ko-KR')}회`
            : '데이터 확인 중…'}
        </p>
        <button className="hero-enter" onClick={beginLeave} autoFocus>
          입장하기
        </button>
        <p className="hero-hint">스크롤하거나 Enter를 눌러도 들어갑니다</p>
      </div>
    </section>
  )
}
