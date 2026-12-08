import { Body, EclipticLongitude, NextMoonNode, SearchMoonNode, SearchSunLongitude, SunPosition } from 'astronomy-engine'
import { validateCalendarDate } from './birth-date-validation'

export type HumanDesignInput = {
  alias?: string
  date: string
  time?: string
  timeUnknown: boolean
  country: string
  city: string
  /** IANA time zone selected for the reported birth place, for example Asia/Taipei. */
  timeZone: string
  /** Optional disambiguation offset (minutes east of UTC) when DST fall-back creates two matching instants. */
  utcOffsetMinutes?: number
}

export type HumanDesignCenter = '頭頂' | '邏輯' | '喉嚨' | 'G 中心' | '意志力' | '情緒' | '薦骨' | '脾臟' | '根部'
export type HumanDesignActivation = { body: string; gate: number; line: number; longitude: number }
export type HumanDesignChannel = { gates: [number, number]; centers: [HumanDesignCenter, HumanDesignCenter] }

export type HumanDesignChart = {
  engine: {
    name: 'local-human-design-engine'
    astronomyEngineVersion: '2.1.19'
    validation: 'pending-authorized-reference-checks'
  }
  birthInstant: string
  designInstant: string
  adoptedLocalDate?: string
  adoptedLocalTime?: string
  utcOffsetLabel?: string
  utcOffsetMinutes?: number
  timeZone: string
  timeUncertain: boolean
  timeZoneAmbiguous: boolean
  precisionNotice?: string
  type: string
  strategy: string
  authority: string
  profile: string
  centers: { name: HumanDesignCenter; defined: boolean }[]
  channels: HumanDesignChannel[]
  gates: number[]
  personality: HumanDesignActivation[]
  design: HumanDesignActivation[]
}

const SENSITIVE_ALIAS = /(?:\d[\s-]?){8,}|身分證|身份證|地址|電話|手機/i
const GATE_ORDER = [41, 19, 13, 49, 30, 55, 37, 63, 22, 36, 25, 17, 21, 51, 42, 3, 27, 24, 2, 23, 8, 20, 16, 35, 45, 12, 15, 52, 39, 53, 62, 56, 31, 33, 7, 4, 29, 59, 40, 64, 47, 6, 46, 18, 48, 57, 32, 50, 28, 44, 1, 43, 14, 34, 9, 5, 26, 11, 10, 58, 38, 54, 61, 60] as const
const CENTERS: HumanDesignCenter[] = ['頭頂', '邏輯', '喉嚨', 'G 中心', '意志力', '情緒', '薦骨', '脾臟', '根部']

const CHANNELS: HumanDesignChannel[] = [
  { gates: [64, 47], centers: ['頭頂', '邏輯'] }, { gates: [61, 24], centers: ['頭頂', '邏輯'] }, { gates: [63, 4], centers: ['頭頂', '邏輯'] },
  { gates: [43, 23], centers: ['邏輯', '喉嚨'] }, { gates: [11, 56], centers: ['邏輯', '喉嚨'] }, { gates: [17, 62], centers: ['邏輯', '喉嚨'] },
  { gates: [16, 48], centers: ['喉嚨', '脾臟'] }, { gates: [20, 57], centers: ['喉嚨', '脾臟'] }, { gates: [20, 10], centers: ['喉嚨', 'G 中心'] },
  { gates: [20, 34], centers: ['喉嚨', '薦骨'] }, { gates: [12, 22], centers: ['喉嚨', '情緒'] }, { gates: [35, 36], centers: ['喉嚨', '情緒'] },
  { gates: [21, 45], centers: ['意志力', '喉嚨'] }, { gates: [7, 31], centers: ['G 中心', '喉嚨'] }, { gates: [1, 8], centers: ['G 中心', '喉嚨'] },
  { gates: [13, 33], centers: ['G 中心', '喉嚨'] }, { gates: [25, 51], centers: ['G 中心', '意志力'] }, { gates: [2, 14], centers: ['G 中心', '薦骨'] },
  { gates: [5, 15], centers: ['G 中心', '薦骨'] }, { gates: [29, 46], centers: ['薦骨', 'G 中心'] }, { gates: [27, 50], centers: ['薦骨', '脾臟'] },
  { gates: [34, 57], centers: ['薦骨', '脾臟'] }, { gates: [10, 57], centers: ['G 中心', '脾臟'] }, { gates: [26, 44], centers: ['意志力', '脾臟'] },
  { gates: [32, 54], centers: ['脾臟', '根部'] }, { gates: [28, 38], centers: ['脾臟', '根部'] }, { gates: [18, 58], centers: ['脾臟', '根部'] },
  { gates: [59, 6], centers: ['薦骨', '情緒'] }, { gates: [3, 60], centers: ['薦骨', '根部'] }, { gates: [9, 52], centers: ['薦骨', '根部'] },
  { gates: [42, 53], centers: ['薦骨', '根部'] }, { gates: [37, 40], centers: ['情緒', '意志力'] }, { gates: [30, 41], centers: ['情緒', '根部'] },
  { gates: [39, 55], centers: ['根部', '情緒'] }, { gates: [19, 49], centers: ['根部', '情緒'] }, { gates: [34, 10], centers: ['薦骨', 'G 中心'] },
]

const BODIES: Array<[string, Body]> = [
  ['太陽', Body.Sun], ['月亮', Body.Moon], ['水星', Body.Mercury], ['金星', Body.Venus], ['火星', Body.Mars], ['木星', Body.Jupiter], ['土星', Body.Saturn], ['天王星', Body.Uranus], ['海王星', Body.Neptune], ['冥王星', Body.Pluto],
]

type LocalDateTime = { year: number; month: number; day: number; hour: number; minute: number }

function normalize(value: number): number { return ((value % 360) + 360) % 360 }

function localParts(date: Date, timeZone: string): LocalDateTime {
  const formatter = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
  const fields = Object.fromEntries(formatter.formatToParts(date).filter(part => part.type !== 'literal').map(part => [part.type, Number(part.value)]))
  return { year: fields.year, month: fields.month, day: fields.day, hour: fields.hour, minute: fields.minute }
}

function sameLocal(left: LocalDateTime, right: LocalDateTime): boolean {
  return left.year === right.year && left.month === right.month && left.day === right.day && left.hour === right.hour && left.minute === right.minute
}

function parseLocal(date: string, time: string): LocalDateTime {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
  const timeMatch = /^(\d{2}):(\d{2})$/.exec(time)
  if (!match || !timeMatch) throw new Error('請輸入有效的出生日期與當地時間。')
  const result = { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]), hour: Number(timeMatch[1]), minute: Number(timeMatch[2]) }
  const normalized = new Date(Date.UTC(result.year, result.month - 1, result.day))
  if (normalized.getUTCFullYear() !== result.year || normalized.getUTCMonth() !== result.month - 1 || normalized.getUTCDate() !== result.day || result.hour > 23 || result.minute > 59) throw new Error('請輸入有效的出生日期與當地時間。')
  return result
}

const CITY_TIMEZONE_MAP: Array<[RegExp, string]> = [
  [/台北|臺北|taipei|新北|基隆|桃園|新竹|台中|臺中|彰化|南投|雲林|嘉義|台南|臺南|高雄|屏東|宜蘭|花蓮|台東|臺東|澎湖|金門|馬祖|台灣|臺灣|taiwan/i, 'Asia/Taipei'],
  [/紐約|new\s*york|nyc|manhattan|brooklyn/i, 'America/New_York'],
  [/洛杉磯|los\s*angeles|la\b|舊金山|三藩市|san\s*francisco|西雅圖|seattle/i, 'America/Los_Angeles'],
  [/芝加哥|chicago/i, 'America/Chicago'],
  [/丹佛|denver/i, 'America/Denver'],
  [/多倫多|toronto|蒙特婁|montreal|渥太華|ottawa/i, 'America/Toronto'],
  [/溫哥華|vancouver/i, 'America/Vancouver'],
  [/倫敦|london|曼徹斯特|manchester|愛丁堡|edinburgh|英國|uk\b/i, 'Europe/London'],
  [/巴黎|paris|法國|france/i, 'Europe/Paris'],
  [/柏林|berlin|慕尼黑|munich|法蘭克福|frankfurt|德國|germany/i, 'Europe/Berlin'],
  [/阿姆斯特丹|amsterdam/i, 'Europe/Amsterdam'],
  [/蘇黎世|zurich|日內瓦|geneva/i, 'Europe/Zurich'],
  [/羅馬|rome|米蘭|milan/i, 'Europe/Rome'],
  [/馬德里|madrid|巴塞隆納|barcelona/i, 'Europe/Madrid'],
  [/東京|tokyo|大阪|osaka|京都|kyoto|橫濱|yokohama|札幌|sapporo|福岡|fukuoka|日本|japan/i, 'Asia/Tokyo'],
  [/首爾|seoul|釜山|busan|韓國|korea/i, 'Asia/Seoul'],
  [/香港|hong\s*kong/i, 'Asia/Hong_Kong'],
  [/澳門|macau|macao/i, 'Asia/Macau'],
  [/北京|beijing|上海|shanghai|廣州|guangzhou|深圳|shenzhen|成都|chengdu|杭州|hangzhou/i, 'Asia/Shanghai'],
  [/新加坡|singapore/i, 'Asia/Singapore'],
  [/吉隆坡|kuala\s*lumpur|馬來西亞|malaysia/i, 'Asia/Kuala_Lumpur'],
  [/曼谷|bangkok|泰國|thailand/i, 'Asia/Bangkok'],
  [/胡志明|ho\s*chi\s*minh|河內|hanoi|越南|vietnam/i, 'Asia/Ho_Chi_Minh'],
  [/雅加達|jakarta/i, 'Asia/Jakarta'],
  [/馬尼拉|manila/i, 'Asia/Manila'],
  [/雪梨|悉尼|sydney|墨爾本|melbourne/i, 'Australia/Sydney'],
  [/奧克蘭|auckland|紐西蘭|new\s*zealand/i, 'Pacific/Auckland'],
]

export function isValidIanaTimeZone(tz: string): boolean {
  const cleaned = tz.trim()
  if (!cleaned || (!cleaned.includes('/') && !/^(UTC|GMT)$/i.test(cleaned))) return false
  try {
    new Intl.DateTimeFormat('en', { timeZone: cleaned }).format()
    return true
  } catch {
    return false
  }
}

/** 依出生城市與國家／地區嘗試對應 IANA 時區；無法判定時回傳 null，不靜默沿用台北。 */
export function resolveCityTimeZone(country: string, city: string): string | null {
  const cityText = city.trim()
  const countryText = country.trim()
  if (!cityText) return null
  if (/mars|olympus|火星|奧林帕斯/i.test(`${countryText} ${cityText}`)) return null
  for (const [pattern, tz] of CITY_TIMEZONE_MAP) {
    if (pattern.test(cityText)) return tz
  }
  if (countryText) {
    for (const [pattern, tz] of CITY_TIMEZONE_MAP) {
      if (pattern.test(countryText)) return tz
    }
  }
  return null
}

/** 計算指定瞬間在 IANA 時區的 UTC 偏移分鐘數（東正西負）與顯示字串（如 UTC+08:00）。 */
export function getUtcOffsetInfo(instant: Date, timeZone: string): { offsetMinutes: number; offsetLabel: string } {
  const lp = localParts(instant, timeZone)
  const localAsUtc = Date.UTC(lp.year, lp.month - 1, lp.day, lp.hour, lp.minute)
  const utcMinuteAligned = Math.floor(instant.getTime() / 60_000) * 60_000
  const offsetMinutes = Math.round((localAsUtc - utcMinuteAligned) / 60_000)
  const sign = offsetMinutes >= 0 ? '+' : '-'
  const abs = Math.abs(offsetMinutes)
  const hh = String(Math.floor(abs / 60)).padStart(2, '0')
  const mm = String(abs % 60).padStart(2, '0')
  return { offsetMinutes, offsetLabel: `UTC${sign}${hh}:${mm}` }
}

export type ZonedCandidate = {
  instant: Date
  offsetMinutes: number
  offsetLabel: string
  utcIso: string
}

/** 列出指定當地時間在 IANA 時區所有對應的 UTC 瞬間（0 筆＝DST 跳過不存在；2 筆＝DST 回撥重複）。 */
export function getZonedCandidates(date: string, time: string, timeZone: string): ZonedCandidate[] {
  const target = parseLocal(date, time)
  if (!isValidIanaTimeZone(timeZone)) {
    throw new Error('請確認或選擇有效的 IANA 時區，例如 Asia/Taipei 或 America/New_York。')
  }
  const naive = Date.UTC(target.year, target.month - 1, target.day, target.hour, target.minute)
  const candidates: ZonedCandidate[] = []
  const seenOffsets = new Set<number>()
  for (let minutes = -1_440; minutes <= 1_440; minutes += 15) {
    const candidate = new Date(naive + minutes * 60_000)
    if (sameLocal(localParts(candidate, timeZone), target)) {
      const { offsetMinutes, offsetLabel } = getUtcOffsetInfo(candidate, timeZone)
      if (!seenOffsets.has(offsetMinutes)) {
        seenOffsets.add(offsetMinutes)
        candidates.push({
          instant: candidate,
          offsetMinutes,
          offsetLabel,
          utcIso: candidate.toISOString(),
        })
      }
    }
  }
  candidates.sort((a, b) => a.instant.getTime() - b.instant.getTime())
  return candidates
}

/** Converts a reported civil time using an IANA zone, never a fixed UTC offset. */
export function zonedLocalToUtc(
  date: string,
  time: string,
  timeZone: string,
  preferredOffsetMinutes?: number,
): { instant: Date; ambiguous: boolean; offsetMinutes: number; offsetLabel: string } {
  const candidates = getZonedCandidates(date, time, timeZone)
  if (!candidates.length) {
    throw new Error('此當地時間因夏令時間調整而不存在（被跳過），請確認出生時間與時區。')
  }
  if (candidates.length > 1) {
    const matched = preferredOffsetMinutes !== undefined
      ? candidates.find(c => c.offsetMinutes === preferredOffsetMinutes)
      : undefined
    if (!matched) {
      const labels = candidates.map(c => c.offsetLabel).join(' 或 ')
      throw new Error(`此當地時間落在夏令時間重複時段（同時存在 ${labels}），請先選擇實際的 UTC 偏移量。`)
    }
    return {
      instant: matched.instant,
      ambiguous: true,
      offsetMinutes: matched.offsetMinutes,
      offsetLabel: matched.offsetLabel,
    }
  }
  return {
    instant: candidates[0].instant,
    ambiguous: false,
    offsetMinutes: candidates[0].offsetMinutes,
    offsetLabel: candidates[0].offsetLabel,
  }
}

export function validateHumanDesignInput(input: HumanDesignInput): void {
  const alias = input.alias?.trim() ?? ''
  if (alias.length > 20) throw new Error('識別名稱最多 20 字，請改用暱稱、代號或留白。')
  if (SENSITIVE_ALIAS.test(alias)) throw new Error('識別名稱不可填入電話、身分證號或地址等敏感資料。')
  const dateCheck = validateCalendarDate(input.date, { minYear: 1800, maxYear: 2200, allowFuture: false })
  if (!dateCheck.ok) throw new Error(dateCheck.message)
  if (!input.country.trim() || !input.city.trim()) throw new Error('請填寫出生國家／地區與城市。')
  if (!input.timeUnknown && !input.time) throw new Error('請填寫出生時間，或勾選出生時間不確定。')
  zonedLocalToUtc(input.date, input.timeUnknown ? '12:00' : input.time!, input.timeZone, input.utcOffsetMinutes)
}

function gateAt(longitude: number): { gate: number; line: number } {
  // Gate 41 begins at 2° Aquarius (302° ecliptic longitude). The +58° shift converts from Aries-zero to that boundary.
  const position = normalize(longitude + 58) / 360
  const gate = GATE_ORDER[Math.floor(position * GATE_ORDER.length)]
  const line = Math.floor((position * 384) % 6) + 1
  return { gate, line }
}

function lunarNodeLongitude(date: Date): number {
  let node = SearchMoonNode(new Date(date.getTime() - 15 * 86_400_000))
  let previous = node
  while (node.time.date.getTime() <= date.getTime()) {
    previous = node
    node = NextMoonNode(node)
  }
  const before = EclipticLongitude(Body.Moon, previous.time)
  const after = EclipticLongitude(Body.Moon, node.time)
  const ratio = (date.getTime() - previous.time.date.getTime()) / (node.time.date.getTime() - previous.time.date.getTime())
  const delta = ((after - before + 540) % 360) - 180
  return normalize(before + delta * ratio)
}

function activationsAt(date: Date): HumanDesignActivation[] {
  const activations = BODIES.map(([body, planet]) => {
    const longitude = planet === Body.Sun ? SunPosition(date).elon : EclipticLongitude(planet, date)
    const substructure = gateAt(longitude)
    return { body, longitude, ...substructure }
  })
  const sun = activations.find(item => item.body === '太陽')!
  const northLongitude = lunarNodeLongitude(date)
  const north = gateAt(northLongitude)
  const south = gateAt(normalize(northLongitude + 180))
  return [
    sun,
    { body: '地球', longitude: normalize(sun.longitude + 180), ...gateAt(normalize(sun.longitude + 180)) },
    ...activations.filter(item => item.body !== '太陽'),
    { body: '北交點', longitude: northLongitude, ...north },
    { body: '南交點', longitude: normalize(northLongitude + 180), ...south },
  ]
}

function linkedCenters(channels: HumanDesignChannel[]): Map<HumanDesignCenter, Set<HumanDesignCenter>> {
  const map = new Map(CENTERS.map(center => [center, new Set<HumanDesignCenter>()]))
  for (const channel of channels) {
    map.get(channel.centers[0])!.add(channel.centers[1])
    map.get(channel.centers[1])!.add(channel.centers[0])
  }
  return map
}

function hasPath(graph: Map<HumanDesignCenter, Set<HumanDesignCenter>>, start: HumanDesignCenter, end: HumanDesignCenter): boolean {
  const queue = [start]
  const visited = new Set<HumanDesignCenter>()
  while (queue.length) {
    const current = queue.shift()!
    if (current === end) return true
    if (visited.has(current)) continue
    visited.add(current)
    for (const next of graph.get(current) ?? []) queue.push(next)
  }
  return false
}

function classify(defined: Set<HumanDesignCenter>, channels: HumanDesignChannel[], personality: HumanDesignActivation[], design: HumanDesignActivation[]): Pick<HumanDesignChart, 'type' | 'strategy' | 'authority' | 'profile'> {
  const graph = linkedCenters(channels)
  const sacral = defined.has('薦骨')
  const motorCenters: HumanDesignCenter[] = ['薦骨', '意志力', '情緒', '根部']
  const motorToThroat = motorCenters.some(center => defined.has(center) && hasPath(graph, center, '喉嚨'))
  const type = sacral ? (motorToThroat ? '顯示生產者' : '生產者') : motorToThroat ? '顯示者' : defined.size === 0 ? '反映者' : '投射者'
  const strategy = type === '生產者' || type === '顯示生產者' ? '等待回應' : type === '顯示者' ? '行動前告知' : type === '投射者' ? '等待邀請' : '等待月亮週期'
  const authority = defined.has('情緒') ? '情緒權威' : defined.has('薦骨') ? '薦骨權威' : defined.has('脾臟') ? '脾臟權威' : defined.has('意志力') ? '意志力權威' : defined.has('G 中心') ? '自我投射權威' : defined.size === 0 ? '月亮權威' : '環境／外在權威'
  const personalitySun = personality.find(item => item.body === '太陽')!
  const designSun = design.find(item => item.body === '太陽')!
  return { type, strategy, authority, profile: `${personalitySun.line}/${designSun.line}` }
}

/**
 * Local-only, provisional calculator. It deliberately labels every output as
 * awaiting authorized-reference validation; it is not a claim of official or
 * professionally certified Human Design accuracy.
 */
export function createHumanDesignChart(input: HumanDesignInput): HumanDesignChart {
  validateHumanDesignInput(input)
  const adoptedLocalTime = input.timeUnknown ? '12:00' : input.time!
  const converted = zonedLocalToUtc(input.date, adoptedLocalTime, input.timeZone, input.utcOffsetMinutes)
  const birthInstant = converted.instant
  const birthSun = SunPosition(birthInstant).elon
  const designTime = SearchSunLongitude(normalize(birthSun - 88), new Date(birthInstant.getTime() - 120 * 86_400_000), 120)
  if (!designTime) throw new Error('無法建立設計時間，請確認出生資料後再試。')
  const personality = activationsAt(birthInstant)
  const design = activationsAt(designTime.date)
  const gates = [...new Set([...personality, ...design].map(item => item.gate))].sort((a, b) => a - b)
  const channels = CHANNELS.filter(channel => gates.includes(channel.gates[0]) && gates.includes(channel.gates[1]))
  const defined = new Set(channels.flatMap(channel => channel.centers))
  const summary = classify(defined, channels, personality, design)
  const timeUncertain = input.timeUnknown || converted.ambiguous
  return {
    engine: { name: 'local-human-design-engine', astronomyEngineVersion: '2.1.19', validation: 'pending-authorized-reference-checks' },
    birthInstant: birthInstant.toISOString(),
    designInstant: designTime.date.toISOString(),
    adoptedLocalDate: input.date,
    adoptedLocalTime,
    utcOffsetLabel: converted.offsetLabel,
    utcOffsetMinutes: converted.offsetMinutes,
    timeZone: input.timeZone,
    timeUncertain,
    timeZoneAmbiguous: converted.ambiguous,
    precisionNotice: timeUncertain ? (input.timeUnknown ? '出生時間不確定：此圖以出生地當日 12:00 暫定時刻作技術參考（低精度提醒），僅供自我探索。' : `此出生時間落在夏令時間重複時段；已依您選擇的 ${converted.offsetLabel} 計算。`) : undefined,
    ...summary,
    centers: CENTERS.map(name => ({ name, defined: defined.has(name) })),
    channels,
    gates,
    personality,
    design,
  }
}

export const HUMAN_DESIGN_VALIDATION_STATUS = {
  requiredAuthorizedReferenceCases: 10,
  approvedReferenceCases: 0,
  status: 'pending' as const,
}
