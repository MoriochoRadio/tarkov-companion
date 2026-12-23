// tarkov.dev JSON API(json.tarkov.dev) 클라이언트 — 데이터셋 1회 로드 + 로케일 병합
//
// 왜 GraphQL을 버렸나: api.tarkov.dev/graphql이 2026-08-02부터 계속 죽어 있다
// (upstream the-hideout/tarkov-api#474, 응답 422 "GraphQL server unavailable").
// tarkov.dev 본 사이트도 GraphQL이 아니라 이 JSON API를 쓰고 있어서 살아 있다.
// 무료·키 불필요·브라우저 직접 호출이라는 제약은 그대로 만족한다.
//
// GraphQL과 다른 점 3가지 (아래 모든 api 모듈이 이 차이를 흡수한다):
//  1. 필드 선택 불가 — 데이터셋을 통째로 받는다 (items는 gzip 약 1.9MB)
//  2. 참조가 전부 id — 아이템·트레이더·맵·스테이션은 id만 오고, 데이터셋끼리 조인해야 함
//  3. 이름이 본문에 없음 — 본문엔 "<id> Name" 같은 로케일 키가 들어 있고,
//     `<데이터셋>_<lang>` 사전을 따로 받아 치환한다. 한/영 병기라 ko·en 둘 다 받음
import { GAME_MODE } from '../lib/gameMode'

const BASE = 'https://json.tarkov.dev'

export type Locale = Record<string, string>

export interface Dataset<T> {
  data: T
  ko: Locale
  en: Locale
}

// 로케일 사전이 없는 데이터셋 (endpoints의 translations: false)
const NO_LOCALE = new Set(['barters', 'crafts'])

export type DatasetName =
  | 'items'
  | 'tasks'
  | 'maps'
  | 'hideout'
  | 'traders'
  | 'barters'
  | 'crafts'

// ---------- 받아 둔 것 먼저, 새것은 뒤에서 ----------
// json.tarkov.dev는 Cache-Control: max-age=691200(8일)을 붙여 준다. 예전엔 그 때문에
// 옛 시세를 볼까 봐 매번 서버에 확인하고 나서야(no-cache) 화면을 그렸는데, 아이템이
// 1.8MB라 재방문도 몇 초씩 기다렸고 연결이 끊기면 받아 둔 데이터가 있어도 전부 오류였다.
//  1) 브라우저에 남은 사본으로 바로 그린다 (force-cache, 없으면 그냥 네트워크)
//  2) 곧바로 서버에 새것이 있는지 확인하고, 있으면 바꿔 끼운 뒤 화면에 알린다
//  3) 확인에 실패하면 '언제 받은 데이터인지'를 화면에 밝힌다 (dataStatus)
const STALE_OK: RequestInit = { cache: 'force-cache' }
const FRESH: RequestInit = { cache: 'no-cache' }

interface Loaded {
  set: Dataset<unknown>
  stamp: string // 파일들의 Last-Modified — 같으면 내용도 같다
  modified: number | null // 본문이 만들어진 시각 (epoch ms)
}

const pathsOf = (name: DatasetName): string[] => {
  const path = `${GAME_MODE}/${name}`
  return NO_LOCALE.has(name) ? [path] : [path, `${path}_ko`, `${path}_en`]
}

// known과 같은 판이면 본문을 읽지 않고 null (아이템은 풀면 17MB라 다시 해석하지 않는 게 이득)
async function fetchSet(
  name: DatasetName,
  init: RequestInit,
  known?: string,
): Promise<Loaded | null> {
  const responses = await Promise.all(
    pathsOf(name).map((p) => fetch(`${BASE}/${p}`, init)),
  )
  const bad = responses.find((r) => !r.ok)
  if (bad) throw new Error(`tarkov.dev 응답 오류 (HTTP ${bad.status})`)
  const times = responses.map((r) => r.headers.get('last-modified'))
  const stamp = times.join('|')
  if (known !== undefined && times[0] && stamp === known) {
    for (const r of responses) void r.body?.cancel().catch(() => {})
    return null
  }
  const [body, ko, en] = (await Promise.all(responses.map((r) => r.json()))) as {
    data: unknown
  }[]
  const modified = times[0] ? Date.parse(times[0]) : NaN
  return {
    set: {
      data: body.data,
      ko: (ko?.data ?? {}) as Locale,
      en: (en?.data ?? {}) as Locale,
    },
    stamp,
    modified: Number.isNaN(modified) ? null : modified,
  }
}

// 데이터셋별 1회 로드 캐시 — 여러 탭이 같은 데이터셋(특히 items)을 공유한다.
// 실패한 약속은 지워 다음 시도 때 다시 받게 한다
const cache = new Map<DatasetName, Promise<Loaded>>()
const checking = new Set<DatasetName>()

export function loadDataset<T>(name: DatasetName): Promise<Dataset<T>> {
  let hit = cache.get(name)
  if (!hit) {
    hit = fetchSet(name, STALE_OK) as Promise<Loaded>
    cache.set(name, hit)
    hit.then(
      (first) => {
        markLoaded(name, first.modified)
        void refresh(name)
      },
      () => cache.delete(name),
    )
  }
  return hit.then((l) => l.set as Dataset<T>)
}

async function refresh(name: DatasetName): Promise<void> {
  const current = cache.get(name)
  if (!current || checking.has(name)) return
  checking.add(name)
  setStatus({ checking: true })
  try {
    const next = await fetchSet(name, FRESH, (await current).stamp)
    if (next) {
      cache.set(name, Promise.resolve(next))
      markLoaded(name, next.modified)
      announce()
    }
    failed.delete(name)
  } catch {
    failed.add(name) // 받아 둔 데이터로 계속 보여 주고, 확인 못 했다는 사실만 알린다
  } finally {
    checking.delete(name)
    lastCheck = Date.now()
    setStatus({ checking: checking.size > 0, failed: failed.size > 0 })
  }
}

// 이미 불러온 데이터셋 전부 다시 확인 ("다시 확인" 버튼, 오래 켜 둔 화면)
export function refreshAll(): void {
  for (const name of cache.keys()) void refresh(name)
}

// ---------- 화면에 알리는 상태 ----------

export interface DataStatus {
  itemsAt: number | null // 지금 보이는 시세가 만들어진 시각
  checking: boolean // 새 데이터 확인 중
  failed: boolean // 마지막 확인 실패 — 받아 둔 데이터를 보여 주는 중
}

let status: DataStatus = { itemsAt: null, checking: false, failed: false }
const failed = new Set<DatasetName>()
let lastCheck = 0
const statusListeners = new Set<() => void>()

function setStatus(patch: Partial<DataStatus>) {
  const next = { ...status, ...patch }
  if (
    next.itemsAt === status.itemsAt &&
    next.checking === status.checking &&
    next.failed === status.failed
  ) {
    return
  }
  status = next
  statusListeners.forEach((l) => l())
}

function markLoaded(name: DatasetName, modified: number | null) {
  if (name === 'items') setStatus({ itemsAt: modified })
}

export const getDataStatus = (): DataStatus => status

export function subscribeDataStatus(listener: () => void): () => void {
  statusListeners.add(listener)
  return () => {
    statusListeners.delete(listener)
  }
}

// 데이터가 바뀌면 (1) 가공해 둔 목록들을 비우고 (2) 화면에 다시 읽으라고 알린다.
// 데이터셋이 잇따라 바뀌면 한 번으로 묶는다 — 목록을 여러 번 다시 만들지 않게
let version = 0
const resets: (() => void)[] = []
const versionListeners = new Set<() => void>()
let announceTimer: ReturnType<typeof setTimeout> | undefined

export function onDataReset(reset: () => void): void {
  resets.push(reset)
}

function announce() {
  clearTimeout(announceTimer)
  announceTimer = setTimeout(() => {
    resets.forEach((r) => r())
    version++
    versionListeners.forEach((l) => l())
  }, 400)
}

export const getDataVersion = (): number => version

export function subscribeDataVersion(listener: () => void): () => void {
  versionListeners.add(listener)
  return () => {
    versionListeners.delete(listener)
  }
}

// 게임 옆에 하루 종일 켜 두는 화면 — 다시 볼 때 10분이 지났으면 새 시세를 확인한다
const RECHECK_MS = 10 * 60 * 1000
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && Date.now() - lastCheck > RECHECK_MS) {
      refreshAll()
    }
  })
  window.addEventListener('online', refreshAll)
}

// 로케일 치환 — 사전에 없으면 영어, 그것도 없으면 키 그대로 (upstream tarkov-dev와 같은 정책).
// 키가 그대로 노출되는 건 미번역 신규 아이템 정도이며 화면은 계속 동작한다
// 원본 사전 몇 곳에 보이지 않는 제어 문자가 섞여 있다 ("CPU \bfan 쿨러") → 네모로 보여서 뺀다
const clean = (s: string) => s.replace(/[\u0000-\u001f\u007f]/g, (c) => (c === '\n' ? c : '')).trim()

export function trKo(d: Dataset<unknown>, key: string | null | undefined): string {
  if (!key) return ''
  return clean(d.ko[key] ?? d.en[key] ?? key)
}

export function trEn(d: Dataset<unknown>, key: string | null | undefined): string {
  if (!key) return ''
  return clean(d.en[key] ?? d.ko[key] ?? key)
}

// 슬롯 이름은 본문에 nameId(mod_pistol_grip)로만 오고, 사전 키는 대문자(MOD_PISTOL_GRIP)
export function slotKey(nameId: string | null | undefined): string {
  return (nameId ?? '').toUpperCase()
}

// 플리 시세 히스토리 — 아이템 단위 별도 엔드포인트. 전 구간을 주므로 호출부에서 자른다.
// 플리 미거래 아이템(루블 등)은 404 → 빈 배열
export interface RawPricePoint {
  price: number
  priceMin: number
  timestamp: number
}

export async function loadPriceHistory(id: string): Promise<RawPricePoint[]> {
  const res = await fetch(`${BASE}/${GAME_MODE}/prices/${encodeURIComponent(id)}`, FRESH)
  if (res.status === 404) return []
  if (!res.ok) throw new Error(`tarkov.dev 시세 응답 오류 (HTTP ${res.status})`)
  const body = (await res.json()) as { data?: RawPricePoint[] }
  return body.data ?? []
}

// ---------- items 데이터셋 원본 타입 ----------
// 여러 탭(시세·열쇠·모딩·빌드·돈벌이·FIR)이 이 한 벌을 공유한다.
// 필요한 필드만 선언 — 실제 응답엔 이보다 훨씬 많은 필드가 들어 있다

export interface RawTraderOffer {
  trader: string // 트레이더 id
  priceRUB: number
  minTraderLevel: number | null
  taskUnlock: string | null // 퀘스트 id
}

export interface RawItemProperties {
  propertiesType?: string
  // 무기
  caliber?: string | null
  ergonomics?: number | null
  recoilVertical?: number | null
  recoilHorizontal?: number | null
  fireRate?: number | null
  defaultPreset?: string | null // 아이템 id
  // 모드
  recoilModifier?: number | null
  capacity?: number | null
  // 열쇠
  uses?: number | null
  // 탄약
  damage?: number
  penetrationPower?: number
  armorDamage?: number
  fragmentationChance?: number | null
  projectileCount?: number | null
  // 무기·모드 공통
  slots?: RawSlot[]
}

export interface RawSlot {
  id: string
  nameId: string
  required: boolean | null
  filters: { allowedItems: string[] } | null // 아이템 id 배열
}

export interface RawItem {
  id: string
  name: string // 로케일 키
  shortName: string // 로케일 키
  normalizedName: string
  basePrice: number
  avg24hPrice: number | null
  changeLast48hPercent: number | null
  width: number
  height: number
  weight: number | null
  types: string[]
  iconLink: string | null
  image512pxLink: string | null
  categories: string[] // 카테고리 id — [0]이 가장 구체적인 분류
  properties: RawItemProperties | null
  buyFromTrader: RawTraderOffer[]
  sellToTrader?: { trader: string; priceRUB: number }[]
  lastOfferCount?: number | null // 마지막 확인 때 플리에 올라와 있던 매물 수
  low24hPrice?: number | null
  high24hPrice?: number | null
  minLevelForFlea?: number | null
  wikiLink?: string | null
}

export interface RawCategory {
  id: string
  name: string // 로케일 키
  normalizedName: string
}

export interface RawItemsData {
  items: Record<string, RawItem>
  itemCategories: Record<string, RawCategory>
  fleaMarket: { sellOfferFeeRate: number; sellRequirementFeeRate: number }
}

export function loadItems(): Promise<Dataset<RawItemsData>> {
  return loadDataset<RawItemsData>('items')
}

// 트레이더는 이름 조인용으로만 쓰여 아주 가볍다 (약 50KB)
export interface RawTrader {
  id: string
  name: string // 로케일 키
  normalizedName: string
  imageLink: string | null
  resetTime?: string | null // 다음 재입고 시각 (ISO)
}

export function loadTraders(): Promise<Dataset<Record<string, RawTrader>>> {
  return loadDataset<Record<string, RawTrader>>('traders')
}

// ---------- 게임 서버 상태 ----------

export interface ServerStatus {
  code: number // 0 정상 · 그 밖은 점검·불안정·중단
  message: string
}

interface RawStatus {
  data?: { generalStatus?: { status?: number; message?: string } | null } | null
}

export async function loadServerStatus(): Promise<ServerStatus | null> {
  const res = await fetch(`${BASE}/status`, FRESH)
  if (!res.ok) return null
  const g = ((await res.json()) as RawStatus).data?.generalStatus
  if (g?.status == null) return null
  return { code: g.status, message: g.message ?? '' }
}
