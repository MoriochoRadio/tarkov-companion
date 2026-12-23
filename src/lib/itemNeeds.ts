import type { HideoutRequirement } from '../api/hideout'
import type { Quest } from '../api/quests'
import { questSubmitNeeds } from './questNeeds'

// 아이템 하나를 "어디에 쓰나" — 아이템 검색의 상세 칸용.
// 통합 체크리스트(PrepTab)와 같은 기준(questSubmitNeeds)으로 세고,
// 체크리스트가 빼는 '여러 아이템 중 하나' 목표와 열쇠 용도까지 함께 알려 준다.
// 안 그러면 "필요한 퀘스트 없음"이라고 잘못 말하게 된다

export interface QuestUse {
  quest: Quest
  count: number
  fir: boolean
}

export interface ItemNeeds {
  quests: QuestUse[] // 이 아이템을 콕 집어 내는 퀘스트
  hideout: HideoutRequirement[]
  oneOf: Quest[] // 여러 아이템 중 하나로 낼 수 있는 퀘스트
  opens: Quest[] // 이 열쇠로 여는 목표가 있는 퀘스트
}

export function itemNeeds(
  itemId: string,
  quests: readonly Quest[],
  hideout: readonly HideoutRequirement[],
): ItemNeeds {
  const out: ItemNeeds = { quests: [], hideout: [], oneOf: [], opens: [] }
  for (const quest of quests) {
    let exact = false
    for (const n of questSubmitNeeds(quest)) {
      if (n.item.id !== itemId) continue
      out.quests.push({ quest, count: n.count, fir: n.fir })
      exact = true
    }
    if (
      !exact &&
      quest.objectives.some(
        (o) =>
          o.type === 'giveItem' &&
          (o.items?.length ?? 0) > 1 &&
          o.items!.some((i) => i.id === itemId),
      )
    ) {
      out.oneOf.push(quest)
    }
    if (
      quest.objectives.some((o) =>
        o.requiredKeys?.some((group) => group.some((k) => k.id === itemId)),
      )
    ) {
      out.opens.push(quest)
    }
  }
  out.hideout = hideout.filter((h) => h.item.id === itemId)
  return out
}
