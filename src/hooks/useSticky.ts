import { useCallback, useState } from 'react'

// 필터·정렬처럼 "탭을 오가도 그대로 있어야 하는" 화면 상태.
// 이 창(세션)에서만 기억한다 — 어제 걸어 둔 필터 때문에 오늘 목록이 비어 보이면
// 고장으로 오해하기 쉬워서 영구 저장은 하지 않는다. 진행 기록이 아니라 백업 대상도 아님
const PREFIX = 'tc:view:'

export function useSticky<T extends string | boolean>(
  key: string,
  initial: T,
): [T, (value: T) => void] {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = sessionStorage.getItem(PREFIX + key)
      if (raw == null) return initial
      const parsed = JSON.parse(raw) as unknown
      return typeof parsed === typeof initial ? (parsed as T) : initial
    } catch {
      return initial
    }
  })
  const set = useCallback(
    (next: T) => {
      setValue(next)
      try {
        sessionStorage.setItem(PREFIX + key, JSON.stringify(next))
      } catch {
        // 저장 불가 — 이 화면에 있는 동안만 유지
      }
    },
    [key],
  )
  return [value, set]
}
