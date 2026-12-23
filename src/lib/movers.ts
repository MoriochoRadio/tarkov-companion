import type { TarkovItem } from '../api/tarkov'

// 급등·급락 순위 공통 기준 (티커 + 급등/급락 탭).
// 싸구려는 몇백 루블만 움직여도 수십 %가 튀고, 매물이 한두 개뿐인 아이템은
// 한 사람이 올린 값에 수천 %까지 튄다(실측 +3,503%, 매물 1개) → 둘 다 거른다
export const MIN_PRICE = 10_000
export const MIN_OFFERS = 10

export function rankMovers(
  items: readonly TarkovItem[],
  topN: number,
): { risers: TarkovItem[]; fallers: TarkovItem[] } {
  const change = (i: TarkovItem) => i.changeLast48hPercent ?? 0
  const sorted = items
    .filter(
      (i) =>
        (i.avg24hPrice ?? 0) >= MIN_PRICE && i.offerCount >= MIN_OFFERS && change(i) !== 0,
    )
    .sort((a, b) => change(b) - change(a))
  // 부호로 갈라야 함 — 끝에서 N개만 자르면 변동 아이템이 적은 날 급락에 양수가
  // 섞이고, 같은 아이템이 양쪽에 겹친다
  return {
    risers: sorted.filter((i) => change(i) > 0).slice(0, topN),
    fallers: sorted
      .filter((i) => change(i) < 0)
      .slice(-topN)
      .reverse(),
  }
}
