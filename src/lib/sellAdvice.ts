import { fleaFee, type FleaFeeOptions } from './fleaFee.ts'

// "이걸 어디에 팔까" — 플리에 24시간 평균가로 올렸을 때 수수료를 뺀 금액과
// 상인 최고 매입가를 비교한다. 1개 기준, 인텔리전스 센터 할인은 넣지 않음

export interface SellInput {
  basePrice: number
  fleaPrice: number | null
  noFlea: boolean
  bestTrader: { trader: string; price: number } | null
}

export interface SellAdvice {
  fleaNet: number | null // 플리에 팔아 손에 쥐는 돈 (팔 수 없으면 null)
  fee: number | null
  best: 'flea' | 'trader' | 'none'
  gap: number // 두 곳의 차이 (한쪽만 가능하면 0)
}

export function sellAdvice(input: SellInput, rates: FleaFeeOptions): SellAdvice {
  const price = input.fleaPrice ?? 0
  const canFlea = price > 0 && input.basePrice > 0 && !input.noFlea
  const fee = canFlea ? fleaFee(input.basePrice, price, rates) : null
  const fleaNet = fee == null ? null : price - fee
  const trader = input.bestTrader?.price ?? null
  if (fleaNet == null) {
    return { fleaNet, fee, best: trader == null ? 'none' : 'trader', gap: 0 }
  }
  if (trader == null) {
    // 수수료가 시세보다 크면 플리에 올려도 손해 — 권하지 않는다
    return { fleaNet, fee, best: fleaNet > 0 ? 'flea' : 'none', gap: 0 }
  }
  return {
    fleaNet,
    fee,
    best: fleaNet > trader ? 'flea' : 'trader',
    gap: Math.abs(fleaNet - trader),
  }
}
