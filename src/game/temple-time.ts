export type TimeOfDay = 'day' | 'dawn' | 'dusk' | 'night'
export type TimeSetting = 'auto' | TimeOfDay

export interface LunarPhaseInfo {
  phase: number // 0..1 (0: New Moon, 0.25: First Quarter, 0.5: Full Moon, 0.75: Last Quarter)
  cycleDay: number // 0..29.53
  illumination: number // 0..1
  name: string // 朔月, 娥眉月, 上弦月, 滿月, etc.
  description: string
  isMidAutumnFullMoon: boolean
  lunarMonth: number
  lunarDay: number
}

export function getLunarPhaseInfo(date = new Date()): LunarPhaseInfo {
  // Astronomical synodic month calculation (~29.530588 days)
  // Reference known new moon: 2000-01-06 18:14 UTC (timestamp: 947182440000)
  const diffDays = (date.getTime() - 947182440000) / 86400000
  const cycleDay = ((diffDays % 29.530588) + 29.530588) % 29.530588
  const phase = cycleDay / 29.530588
  const illumination = (1 - Math.cos(phase * 2 * Math.PI)) / 2

  let lunarMonth = 0
  let lunarDay = 0
  try {
    const parts = new Intl.DateTimeFormat('zh-u-ca-chinese', { month: 'numeric', day: 'numeric' }).formatToParts(date)
    for (const p of parts) {
      if (p.type === 'month') lunarMonth = parseInt(p.value, 10) || 0
      if (p.type === 'day') lunarDay = parseInt(p.value, 10) || 0
    }
  } catch {
    // Graceful fallback if Intl unsupported
  }

  const isMidAutumn = (lunarMonth === 8 && (lunarDay === 15 || lunarDay === 16))

  let name = ''
  let description = ''

  if (isMidAutumn) {
    name = '中秋滿月'
    description = '農曆八月十五中秋佳節・皎潔金桂皓月，銀輝遍照深山'
  } else if (cycleDay < 1.0 || cycleDay >= 28.5) {
    name = '新月（朔月）'
    description = '月華初隱，深山萬籟俱寂，繁星銀河極致璀璨'
  } else if (cycleDay < 6.8) {
    name = '娥眉月'
    description = '新月如鉤，清冷澄澈，如古琴初泛'
  } else if (cycleDay < 8.5) {
    name = '上弦月'
    description = '半輪明月，清輝照夜，山林含霜'
  } else if (cycleDay < 13.8) {
    name = '盈凸月'
    description = '月漸盈滿，清光大盛，古剎清幽'
  } else if (cycleDay < 16.0) {
    name = '滿月（望月）'
    description = '明月高懸，皎潔銀輝灑落古寺古山'
  } else if (cycleDay < 21.8) {
    name = '虧凸月'
    description = '月華漸斂，夜色清寧，山嵐如霧'
  } else if (cycleDay < 23.5) {
    name = '下弦月'
    description = '下弦半月，清輝照古殿，晨星微芒'
  } else {
    name = '殘月'
    description = '殘月伴曉星，群山靜謐，天將明矣'
  }

  return {
    phase,
    cycleDay,
    illumination,
    name,
    description,
    isMidAutumnFullMoon: isMidAutumn,
    lunarMonth,
    lunarDay,
  }
}

export function getRealWorldTimeOfDay(date = new Date()): { mode: TimeOfDay; hourFraction: number } {
  const h = date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600
  let mode: TimeOfDay = 'night'
  if (h >= 5.0 && h < 7.0) {
    mode = 'dawn'
  } else if (h >= 7.0 && h < 17.0) {
    mode = 'day'
  } else if (h >= 17.0 && h < 19.0) {
    mode = 'dusk'
  } else {
    mode = 'night'
  }
  return { mode, hourFraction: h }
}
