import { useEffect, type RefObject } from 'react'

// 모달이 열려 있는 동안 Tab이 뒤쪽 화면으로 새지 않게 하고,
// 닫히면 열기 전에 있던 자리로 포커스를 돌려준다
export function useFocusTrap(ref: RefObject<HTMLElement | null>, active: boolean): void {
  useEffect(() => {
    if (!active) return
    const before = document.activeElement as HTMLElement | null
    const onKey = (e: KeyboardEvent) => {
      const box = ref.current
      if (e.key !== 'Tab' || !box) return
      const stops = [
        ...box.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]):not([tabindex="-1"]), input:not([hidden]), select',
        ),
      ]
      if (stops.length === 0) return
      const first = stops[0]
      const last = stops[stops.length - 1]
      const now = document.activeElement
      if (e.shiftKey ? now === first || now === box : now === last) {
        e.preventDefault()
        ;(e.shiftKey ? last : first).focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      if (before?.isConnected) before.focus()
    }
  }, [ref, active])
}
