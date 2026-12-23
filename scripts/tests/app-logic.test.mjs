// 화면 쪽 규칙 테스트 — 검색, 주소, 게임 모드 저장, 퀘스트 수령 조건, 판매 비교, 브리핑 정리.
// src/lib의 순수 함수만 부른다 (Node가 타입 표기를 지우고 .ts를 바로 읽는다 — Node 22.18+)
import assert from 'node:assert/strict'
import test from 'node:test'
import { agoLabel, untilLabel } from '../../src/lib/ago.ts'
import { briefingView } from '../../src/lib/briefingView.ts'
import {
  copyProgress,
  hasProgress,
  parseMode,
  PROGRESS_KEYS,
  scopedKey,
} from '../../src/lib/gameMode.ts'
import { MIN_OFFERS, rankMovers } from '../../src/lib/movers.ts'
import {
  conditionLabel,
  conditionSummary,
  levelRank,
  questGate,
} from '../../src/lib/questGate.ts'
import { formatRoute, parseRoute } from '../../src/lib/route.ts'
import {
  makeSearchKey,
  matchesQuery,
  matchRank,
  parseQuery,
} from '../../src/lib/searchText.ts'
import { sellAdvice } from '../../src/lib/sellAdvice.ts'

// ---------- 검색 ----------

const gpu = makeSearchKey('그래픽 카드', 'Graphics card', 'GPU')
const ledx = makeSearchKey('LEDX 피부 투조기', 'LEDX Skin Transilluminator', 'LEDX')
const salewa = makeSearchKey('Salewa 구급 키트', 'Salewa first aid kit', 'Salewa')

test('검색: 영어 이름·붙여쓰기·대소문자·약칭으로 모두 찾는다', () => {
  for (const q of ['그래픽 카드', '그래픽카드', 'graphics card', 'GRAPHICSCARD', 'gpu']) {
    assert.ok(matchesQuery(gpu, q), q)
  }
})

test('검색: 낱말 순서가 달라도 찾고, 하나라도 없으면 안 찾는다', () => {
  assert.ok(matchesQuery(gpu, 'card graphics'))
  assert.ok(!matchesQuery(gpu, 'card salewa'))
})

test('검색: 데이터에 없는 한국어 별명', () => {
  assert.ok(matchesQuery(salewa, '살레와'))
  assert.ok(matchesQuery(ledx, '레덱스'))
  assert.ok(matchesQuery(gpu, '글카'))
  assert.ok(!matchesQuery(gpu, '살레와'))
})

test('검색: 서로 다른 이름의 끝과 처음이 붙어 걸리지 않는다', () => {
  // '그래픽카드'+'graphicscard' 경계를 건너는 말
  assert.ok(!matchesQuery(gpu, '카드graphics'))
})

test('검색: 똑같은 이름 → 시작 → 포함 순', () => {
  const t = parseQuery('ledx')
  assert.equal(matchRank(ledx, t), 0)
  assert.equal(matchRank(makeSearchKey('LEDX 케이스'), t), 1)
  assert.equal(matchRank(makeSearchKey('빈 LEDX 상자'), t), 2)
})

test('검색: 빈 검색어는 전부 통과, 기호만 있는 검색어도 오류 없음', () => {
  assert.ok(matchesQuery(gpu, ''))
  assert.deepEqual(parseQuery('  -- ( '), [])
})

// ---------- 주소 ----------

test('주소: 만들고 다시 읽으면 같다 (한글·기호 포함)', () => {
  const route = { tab: 'search', id: null, q: { q: '그래픽 카드 & 5.56', item: 'none' } }
  assert.deepEqual(parseRoute(formatRoute(route)), route)
  assert.deepEqual(parseRoute('#/quests/abc'), { tab: 'quests', id: 'abc', q: {} })
})

test('주소: 빈 값·깨진 값도 오류 없이 읽는다', () => {
  assert.deepEqual(parseRoute(''), { tab: '', id: null, q: {} })
  assert.equal(parseRoute('#/%E0%A4%A').tab, '%E0%A4%A')
  assert.equal(formatRoute({ tab: 'search', q: { q: '' } }), '#/search')
})

// ---------- 게임 모드와 진행 기록 ----------

const memory = (init = {}) => {
  const m = new Map(Object.entries(init))
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => void m.set(k, v),
    dump: () => Object.fromEntries(m),
  }
}

test('모드: PvP는 예전 저장 키를 그대로 쓴다 (기존 기록 보존)', () => {
  for (const k of PROGRESS_KEYS) assert.equal(scopedKey('regular', k), k)
  assert.equal(scopedKey('pve', 'tc:done-quests'), 'tc:pve:done-quests')
  assert.equal(parseMode(null), 'regular')
  assert.equal(parseMode('이상한값'), 'regular')
})

test('모드: 기록 복사는 원본을 건드리지 않고, 이미 있는 값도 덮지 않는다', () => {
  const store = memory({
    'tc:done-quests': '["a","b"]',
    'tc:my-level': '30',
    'tc:price-alerts': '{"x":{"dir":"above","price":1}}',
    'tc:pve:my-level': '12',
  })
  assert.equal(copyProgress(store, 'regular', 'pve'), 1)
  const after = store.dump()
  assert.equal(after['tc:done-quests'], '["a","b"]')
  assert.equal(after['tc:pve:done-quests'], '["a","b"]')
  assert.equal(after['tc:pve:my-level'], '12')
  // 시세가 다른 서버의 목표가는 뜻이 없어 복사하지 않는다
  assert.equal(after['tc:pve:price-alerts'], undefined)
})

test('모드: 빈 배열·빈 객체는 기록이 없는 것으로 본다', () => {
  assert.equal(hasProgress(memory({ 'tc:done-quests': '[]', 'tc:prep-counts': '{}' }), 'regular'), false)
  assert.equal(hasProgress(memory({ 'tc:done-quests': '["a"]' }), 'regular'), true)
})

// ---------- 퀘스트 수령 조건 ----------

const quest = (over = {}) => ({
  id: 'q',
  minPlayerLevel: 0,
  requires: [],
  startable: [],
  conditions: [],
  ...over,
})
const none = new Set()

test('수령: 선행을 다 깨야 열린다', () => {
  const q = quest({ requires: ['a', 'b'] })
  assert.deepEqual(questGate(q, new Set(['a']), none, 0).missing, ['b'])
  assert.equal(questGate(q, new Set(['a', 'b']), none, 0).state, 'open')
})

test('수령: "받아 두기만" 하면 되는 선행은 진행 중이면 충분하다', () => {
  const q = quest({ requires: ['a'], startable: ['a'] })
  assert.equal(questGate(q, none, new Set(['a']), 0).state, 'open')
  assert.equal(questGate(q, none, none, 0).state, 'locked')
  // 완료까지 필요한 선행은 진행 중만으로 안 열린다
  assert.equal(questGate(quest({ requires: ['a'] }), none, new Set(['a']), 0).state, 'locked')
})

test('수령: 레벨은 내 레벨을 적었을 때만 따진다', () => {
  const q = quest({ minPlayerLevel: 20 })
  assert.equal(questGate(q, none, none, 0).state, 'open')
  assert.equal(questGate(q, none, none, 19).state, 'locked')
  assert.equal(questGate(q, none, none, 20).state, 'open')
})

test('수령: 확인할 수 없는 상인 조건이 있으면 "받을 수 있음"이라고 말하지 않는다', () => {
  const loyalty = { kind: 'loyalty', trader: '프라퍼', compare: '>=', value: 2 }
  const q = quest({ conditions: [loyalty, { kind: 'progress', trader: '프라퍼' }] })
  assert.equal(questGate(q, none, none, 0).state, 'check')
  assert.equal(conditionLabel(loyalty), '프라퍼 LL2')
  assert.equal(conditionSummary(q), 'LL2 · 진행도')
  assert.equal(conditionSummary(quest()), '—')
  assert.equal(
    conditionLabel({ kind: 'reputation', trader: '펜스', compare: '<', value: 0 }),
    '펜스 평판 0 미만',
  )
})

test('정렬: 요구 레벨을 모르는 퀘스트는 레벨순 맨 뒤', () => {
  const list = [0, 12, 1].map((minPlayerLevel) => ({ minPlayerLevel }))
  list.sort((a, b) => levelRank(a) - levelRank(b))
  assert.deepEqual(list.map((q) => q.minPlayerLevel), [1, 12, 0])
})

// ---------- 어디에 팔까 ----------

const rates = { offerRate: 0.05, requirementRate: 0.05 }

test('판매: 수수료를 뺀 플리와 상인 매입가를 비교한다', () => {
  const base = { basePrice: 10_000, fleaPrice: 20_000, noFlea: false }
  const flea = sellAdvice({ ...base, bestTrader: { trader: 'T', price: 6_000 } }, rates)
  assert.equal(flea.best, 'flea')
  assert.equal(flea.fleaNet, 20_000 - flea.fee)
  assert.equal(flea.gap, flea.fleaNet - 6_000)
  assert.equal(sellAdvice({ ...base, bestTrader: { trader: 'T', price: 19_900 } }, rates).best, 'trader')
})

test('판매: 플리 불가·시세 없음·살 사람 없음', () => {
  const t = { trader: 'T', price: 100 }
  assert.equal(sellAdvice({ basePrice: 1, fleaPrice: 9_999, noFlea: true, bestTrader: t }, rates).best, 'trader')
  assert.equal(sellAdvice({ basePrice: 1, fleaPrice: null, noFlea: false, bestTrader: null }, rates).best, 'none')
})

// ---------- 급등·급락 ----------

test('급등락: 매물이 적거나 싼 아이템은 빼고, 부호로 나눈다', () => {
  const item = (id, changeLast48hPercent, offerCount = 50, avg24hPrice = 50_000) => ({
    id,
    changeLast48hPercent,
    offerCount,
    avg24hPrice,
  })
  const { risers, fallers } = rankMovers(
    [item('튐', 3503, 1), item('싼것', 900, 50, 500), item('오름', 40), item('내림', -20), item('그대로', 0), item('경계', 10, MIN_OFFERS)],
    5,
  )
  assert.deepEqual(risers.map((i) => i.id), ['오름', '경계'])
  assert.deepEqual(fallers.map((i) => i.id), ['내림'])
})

// ---------- 브리핑 정리 ----------

test('브리핑: 내용 없는 수집 실패 카드는 빼고 어디였는지만 남긴다', () => {
  const v = briefingView({
    headline: '오늘의 소식 — 신규 영상 3건 · Reddit 수집 실패',
    sections: [
      { type: 'community', title: 'Reddit (오늘 수집 실패)', items: [{ title: '가져오지 못했습니다' }] },
      { type: 'videos', title: '신규 영상', items: [{ title: 'a', url: 'https://x' }] },
    ],
  })
  assert.equal(v.headline, '오늘의 소식 — 신규 영상 3건')
  assert.deepEqual(v.sections.map((s) => s.title), ['신규 영상'])
  assert.deepEqual(v.missing, ['Reddit'])
})

test('브리핑: 실패했어도 지난 글이 들어 있으면 그대로 보여 준다', () => {
  const sections = [
    { type: 'community', title: '인기 글 (Reddit) — 11/18 수집분 (오늘 수집 실패)', items: [{ title: 'a', url: 'https://x' }] },
  ]
  assert.equal(briefingView({ headline: '제목', sections }).sections.length, 1)
})

// ---------- 시각 ----------

test('시각 표시', () => {
  const now = Date.UTC(2026, 11, 23, 3, 0)
  assert.equal(agoLabel(now - 20_000, now), '방금')
  assert.equal(agoLabel(now - 8 * 60_000, now), '8분 전')
  assert.equal(agoLabel(now - 9 * 3600_000, now), '9시간 전')
  assert.equal(untilLabel(now + 65 * 60_000, now), '1시간 5분')
  assert.equal(untilLabel(now - 1, now), '곧')
})
