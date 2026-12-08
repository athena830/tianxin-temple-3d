import { astro, version as iztroVersion } from 'iztro'
import { validateCalendarDate } from './birth-date-validation'

export type ZiweiGender = 'female' | 'male'

export type ZiweiInput = {
  alias?: string
  date: string
  time?: string
  timeIndex?: number
  timeUnknown: boolean
  country: string
  city: string
  gender: ZiweiGender
  isDemo?: boolean
}

export type ZiweiMutagenItem = {
  star: string
  kind: string
  palace: string
  transitPalace?: string
}

export type ZiweiPalace = {
  index: number
  name: string
  heavenlyStem: string
  earthlyBranch: string
  isBodyPalace: boolean
  majorStars: string[]
  minorStars: string[]
  mutagens: ZiweiMutagenItem[]
}

export type TransitScopeData = {
  scope: 'yearly' | 'monthly' | 'daily'
  name: string
  label: string
  stemBranch: string
  lifePalaceName: string
  lifePalaceBranch: string
  mutagens: ZiweiMutagenItem[]
  reading: {
    tone: string
    advice: string
    caution: string
  }
}

export type ZiweiTransit = {
  queryDate: string
  lunarDate: string
  yearly: TransitScopeData
  monthly: TransitScopeData
  daily: TransitScopeData
}

export type PalaceDetailReading = {
  palaceName: string
  stemBranch: string
  isBodyPalace: boolean
  majorStars: string[]
  minorStars: string[]
  mutagens: ZiweiMutagenItem[]
  domainIntro: string
  starAnalysis: string
  mutagenAnalysis: string
  mindfulAdvice: string
}

export type ZiweiChart = {
  engine: { name: 'iztro'; version: string }
  solarDate: string
  lunarDate: string
  timeLabel: string
  timeRange: string
  timeIndex: number
  timeUncertain: boolean
  precisionNotice?: string
  soul: string
  body: string
  fiveElementsClass: string
  palaces: ZiweiPalace[]
  transformations: ZiweiMutagenItem[]
  reflection: string
  transit?: ZiweiTransit
}

const sensitiveAlias = /(?:\d[\s-]?){8,}|身分證|身份證|住址|地址/i

export const ZIWEI_TIME_OPTIONS = [
  { index: 0, label: '00:00 - 00:59 早子時', name: '早子時', defaultTime: '00:30' },
  { index: 1, label: '01:00 - 02:59 丑時', name: '丑時', defaultTime: '02:00' },
  { index: 2, label: '03:00 - 04:59 寅時', name: '寅時', defaultTime: '04:00' },
  { index: 3, label: '05:00 - 06:59 卯時', name: '卯時', defaultTime: '06:00' },
  { index: 4, label: '07:00 - 08:59 辰時', name: '辰時', defaultTime: '08:00' },
  { index: 5, label: '09:00 - 10:59 巳時', name: '巳時', defaultTime: '10:00' },
  { index: 6, label: '11:00 - 12:59 午時', name: '午時', defaultTime: '12:00' },
  { index: 7, label: '13:00 - 14:59 未時', name: '未時', defaultTime: '14:00' },
  { index: 8, label: '15:00 - 16:59 申時', name: '申時', defaultTime: '16:00' },
  { index: 9, label: '17:00 - 18:59 酉時', name: '酉時', defaultTime: '18:00' },
  { index: 10, label: '19:00 - 20:59 戌時', name: '戌時', defaultTime: '20:00' },
  { index: 11, label: '21:00 - 22:59 亥時', name: '亥時', defaultTime: '22:00' },
  { index: 12, label: '23:00 - 23:59 晚子時', name: '晚子時', defaultTime: '23:30' },
] as const

export const ZIWEI_PRESETS = [
  {
    key: 'preset-yang-male',
    label: '經典陽男・機月同梁',
    data: {
      alias: '陽男機月',
      date: '1995-06-15',
      time: '12:00',
      timeIndex: 6,
      gender: 'male' as ZiweiGender,
      country: '台灣',
      city: '台北市',
    },
  },
  {
    key: 'preset-yin-female',
    label: '靈性陰女・殺破狼局',
    data: {
      alias: '陰女殺破狼',
      date: '2000-08-16',
      time: '04:30',
      timeIndex: 2,
      gender: 'female' as ZiweiGender,
      country: '台灣',
      city: '台中市',
    },
  },
  {
    key: 'preset-early-rat',
    label: '早子時案例（00:30）',
    data: {
      alias: '早子時盤',
      date: '1998-03-22',
      time: '00:30',
      timeIndex: 0,
      gender: 'male' as ZiweiGender,
      country: '台灣',
      city: '新北市',
    },
  },
  {
    key: 'preset-late-rat',
    label: '晚子時案例（23:45）',
    data: {
      alias: '晚子時盤',
      date: '1992-11-08',
      time: '23:45',
      timeIndex: 12,
      gender: 'female' as ZiweiGender,
      country: '台灣',
      city: '高雄市',
    },
  },
] as const

export function timeIndexFromHourOrString(time?: string, fallbackIndex?: number): number {
  if (fallbackIndex !== undefined && fallbackIndex >= 0 && fallbackIndex <= 12) return fallbackIndex
  if (!time) return 0
  const hour = Number(time.split(':')[0])
  if (!Number.isInteger(hour) || hour < 0 || hour > 23) throw new Error('請輸入有效的出生時間。')
  if (hour === 0) return 0
  if (hour === 23) return 12
  return Math.ceil(hour / 2)
}

export function validateZiweiInput(input: ZiweiInput): void {
  const alias = input.alias?.trim() ?? ''
  if (alias.length > 20) throw new Error('識別名稱最多 20 字，可留白或使用暱稱、代號。')
  if (sensitiveAlias.test(alias)) throw new Error('識別名稱不可填電話、身分證號、地址等敏感資料。')
  const dateCheck = validateCalendarDate(input.date, {
    minYear: 1900,
    maxYear: 2100,
    allowFuture: false,
  })
  if (!dateCheck.ok) throw new Error(dateCheck.message)
  if (!input.timeUnknown && !input.time && input.timeIndex === undefined) {
    throw new Error('請輸入出生時間或時辰，或勾選「出生時間不確定」。')
  }
  if (!input.country.trim() || !input.city.trim()) throw new Error('請填寫出生地的國家／地區與城市。')
}

export function validateZiweiTransitDate(queryDate: string): string {
  const check = validateCalendarDate(queryDate, {
    minYear: 1900,
    maxYear: 2100,
    allowFuture: true,
    emptyMessage: '請輸入流運查詢日期',
  })
  if (!check.ok) throw new Error(check.message)
  return check.date
}

const PALACE_DOMAIN_INFOS: Record<string, string> = {
  命宮: '本命核心特質、自我形象與生命底色，代表行事風格與直覺反應的起點。',
  兄弟: '同儕、手足、密友與核心協力夥伴關係，亦為現金周轉與互助情誼之徵兆。',
  夫妻: '親密關係、伴侶互動模式、擇偶傾向與情感契合期待。',
  子女: '子女緣分、晚輩傳承、才華創意表現與生活桃花機遇。',
  財帛: '金錢流向、正財獲取方式、理財態度與物質價值的具體展現。',
  疾厄: '身心健康、深層潛意識、身體體質弱點與情緒壓力承受度。',
  遷移: '對外人際、出外遠行、社會機遇、公眾形象與環境變遷適應力。',
  僕役: '社交圈層、部屬團隊、泛泛之交、大眾支持度與外圍人脈互動。',
  官祿: '事業企圖、職涯軌跡、工作執行方式、社會地位與專業成就追尋。',
  田宅: '不動產運勢、家庭居所環境、安全感根基與家族資產積蓄。',
  福德: '精神世界、內在心靈安寧、精神享受、業力福報與晚年安詳度。',
  父母: '長輩緣分、父母教養印記、師長提攜、法規制度與功名考核關係。',
}

const STAR_CHARACTER_INFOS: Record<string, string> = {
  紫微: '帝王星・具尊貴格局、領導風範與自我期許高，重面子與全局視野。',
  天機: '智慧星・機變靈活、善於策劃、思慮周延但易多慮焦慮，善於借力使力。',
  太陽: '光明星・博愛熱情、大公無私、具博施濟眾與奉獻精神，宜防過勞消耗。',
  武曲: '將星財星・剛毅果決、講求實效、執行力強，為正財主與開創高手。',
  天同: '福星・性情溫和、隨遇而安、樂觀重視情趣，順境舒適但需警惕怠惰。',
  廉貞: '次桃花公關星・兼具原則與外交手腕、傲氣敏銳，具強烈專注與執著。',
  天府: '令星庫星・穩重內斂、善於守成積累、具包容厚重感，偏愛穩定掌控。',
  太陰: '月曜富星・細膩柔和、善於觀察儲蓄、重家庭情感，靈感豐富深沉。',
  貪狼: '慾望才藝星・熱情多才、交際圓融、喜探索新知，為靈活機巧之大星。',
  巨門: '暗星是非星・善於辯論、洞察細節、分析深刻，直言直爽宜修口德。',
  天相: '印星宰相星・端莊正直、注重協調平衡、善於幕僚輔助與服務他人。',
  天梁: '蔭星壽星・長者風度、慈悲正直、逢凶化吉，具說教引導與化解力。',
  七殺: '將星・孤勇剛烈、敢作敢當、行動迅猛果斷，具開疆闢土之大破大立。',
  破軍: '耗星・破舊立新、勇於改革、打破常規，在變化與顛覆中找尋生機。',
}

const MUTAGEN_EFFECT_INFOS: Record<string, string> = {
  祿: '【化祿】帶來機緣、福氣、輕鬆順暢與貴人相助，為資源主動匯聚之象。',
  權: '【化權】賦予掌控力、企圖心、堅定意志與果決執行，代表權力與爭取。',
  科: '【化科】展現聲譽、明智洞察、考核順利、名望與遇難呈祥的柔和智慧。',
  忌: '【化忌】為執著糾葛、考驗、情緒盲點或精力耗損處，宜修心沉澱轉為精進基石。',
}

export function getPalaceDetailReading(palace: ZiweiPalace, chart: ZiweiChart): PalaceDetailReading {
  const stemBranch = `${palace.heavenlyStem}${palace.earthlyBranch}`
  const domainIntro = PALACE_DOMAIN_INFOS[palace.name] || '本命十二宮之一，反映該人生面向之能量配置。'

  // Star analysis
  let starAnalysis = ''
  if (palace.majorStars.length > 0) {
    starAnalysis = palace.majorStars
      .map(starName => {
        const desc = STAR_CHARACTER_INFOS[starName] || '主星入宮，為該宮主要心性動能。'
        return `✦ ${starName}：${desc}`
      })
      .join('\n')
  } else {
    // 借對宮主星
    const oppositeIndex = (palace.index + 6) % 12
    const opposite = chart.palaces.find(p => p.index === oppositeIndex)
    const oppositeStars = opposite?.majorStars.join('、') || '亦無十四主星'
    starAnalysis = `✦ 本宮無十四主星（空宮）：受對宮【${opposite?.name || '對宮'}（${oppositeStars}）】星曜引照。空宮適應力與彈性極高，受外界人事物牽引較大，宜自我定錨核心信念。`
  }

  // Mutagen analysis
  let mutagenAnalysis = ''
  if (palace.mutagens.length > 0) {
    mutagenAnalysis = palace.mutagens
      .map(m => {
        const effect = MUTAGEN_EFFECT_INFOS[m.kind] || '四化引動。'
        return `✦ ${m.star}化${m.kind}：進駐${palace.name}。${effect}`
      })
      .join('\n')
  } else {
    mutagenAnalysis = '✦ 本宮無生年四化直接進駐，星曜能量發揮平穩，不易有極端起伏或強烈執著。'
  }

  // Body palace note
  let bodyNote = ''
  if (palace.isBodyPalace) {
    bodyNote = '【身宮同度】：此宮位同時為身宮，代表後天人生重心的扎根點與三十歲後自我實現的重要舞台，愈到成熟期愈具影響力。'
  }

  // Mindful advice
  let mindfulAdvice = ''
  if (palace.mutagens.some(m => m.kind === '忌')) {
    mindfulAdvice = `留意在${palace.name}領域容易有過度執著、要求過甚或得失心較重的傾向。接納不完美、保持彈性，多給彼此與事情轉圜的呼吸空間。`
  } else if (palace.mutagens.some(m => m.kind === '祿')) {
    mindfulAdvice = `${palace.name}具有豐盛順遂的機緣引動。善加珍惜此處的好人緣與資源，樂於分享回饋，能使福澤長流延續。`
  } else if (palace.isBodyPalace) {
    mindfulAdvice = `後天可多投入心力於${palace.name}相關領域（如修養、事業、家庭或人際），這是您生命後半程安身立命的穩定基石。`
  } else {
    mindfulAdvice = `以持平中正的心態經營${palace.name}，觀察星曜帶來的日常啟發，順勢而為即可安穩前行。`
  }

  if (bodyNote) {
    mindfulAdvice = `${bodyNote}\n${mindfulAdvice}`
  }

  return {
    palaceName: palace.name,
    stemBranch,
    isBodyPalace: palace.isBodyPalace,
    majorStars: palace.majorStars,
    minorStars: palace.minorStars,
    mutagens: palace.mutagens,
    domainIntro,
    starAnalysis,
    mutagenAnalysis,
    mindfulAdvice,
  }
}

function buildTransitReading(
  scope: 'yearly' | 'monthly' | 'daily',
  _label: string,
  stemBranch: string,
  lifePalaceName: string,
  mutagens: ZiweiMutagenItem[]
): { tone: string; advice: string; caution: string } {
  const lu = mutagens.find(m => m.kind === '祿')
  const quan = mutagens.find(m => m.kind === '權')
  const ke = mutagens.find(m => m.kind === '科')
  const ji = mutagens.find(m => m.kind === '忌')

  const scopeName = scope === 'yearly' ? '流年' : scope === 'monthly' ? '流月' : '流日'
  const timeDesc = scope === 'yearly' ? '此年度' : scope === 'monthly' ? '本月' : '今日'

  const formatP = (name?: string) => {
    if (!name || name === '未知') return name || ''
    return name.endsWith('宮') ? name : `${name}宮`
  }

  const normLifePalace = formatP(lifePalaceName)
  const tone = `${timeDesc}${scopeName}（${stemBranch}）命宮坐落於本命【${normLifePalace}】。整體能量重心引導您聚焦於「${normLifePalace}」的生活面向，是自我調整與向外展現的重要節奏點。`

  const luPart = lu ? `【${lu.star}化祿】進駐本命${formatP(lu.palace)}／${scopeName}${formatP(lu.transitPalace)}` : ''
  const quanPart = quan ? `配合【${quan.star}化權】進駐本命${formatP(quan.palace)}／${scopeName}${formatP(quan.transitPalace)}` : ''
  const kePart = ke ? `與【${ke.star}化科】的智慧貴人相助` : ''

  const advice = [luPart, quanPart, kePart].filter(Boolean).length > 0
    ? `順勢建議：善用${[luPart, quanPart, kePart].filter(Boolean).join('，')}之勢，主動規劃出擊，在人際或工作上積極爭取資源與開展新機。`
    : `順勢建議：保持穩定前進節奏，沉澱思緒，按部就班處理當前待辦要務。`

  const caution = ji
    ? `留意提醒：【${ji.star}化忌】落入本命${formatP(ji.palace)}／${scopeName}${formatP(ji.transitPalace)}，在該領域容易思慮過度或遇小阻礙，切莫急於在情緒波瀾時做決定，以退為進最為安妥。`
    : `留意提醒：各方星曜平穩流轉，注意日常作息規律與情緒平衡，順其自然。`

  return { tone, advice, caution }
}

export function getZiweiTransit(input: ZiweiInput, queryDateInput?: string | Date): ZiweiTransit {
  validateZiweiInput(input)
  const index = input.timeUnknown ? 0 : timeIndexFromHourOrString(input.time, input.timeIndex)
  const astrolabe = astro.bySolar(input.date, index, input.gender === 'female' ? '女' : '男', true, 'zh-TW')

  let dateObj: Date
  if (typeof queryDateInput === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(queryDateInput)) {
    dateObj = new Date(queryDateInput + 'T12:00:00')
  } else if (queryDateInput instanceof Date && !isNaN(queryDateInput.getTime())) {
    dateObj = queryDateInput
  } else {
    dateObj = new Date()
  }

  const queryDateStr = dateObj.toISOString().slice(0, 10)
  const horoscope = astrolabe.horoscope(dateObj)

  const kinds = ['祿', '權', '科', '忌'] as const

  const parseScope = (
    scopeObj: {
      heavenlyStem: string
      earthlyBranch: string
      index: number
      mutagen: readonly string[] | string[]
      palaceNames: readonly string[] | string[]
    },
    scopeType: 'yearly' | 'monthly' | 'daily',
    scopeTitle: string,
    label: string
  ): TransitScopeData => {
    const stemBranch = `${scopeObj.heavenlyStem}${scopeObj.earthlyBranch}`
    const lifePalace = astrolabe.palaces[scopeObj.index]
    const lifePalaceName = lifePalace ? lifePalace.name : '未知'
    const lifePalaceBranch = lifePalace ? lifePalace.earthlyBranch : scopeObj.earthlyBranch

    const mutagens: ZiweiMutagenItem[] = scopeObj.mutagen.map((starName, idx) => {
      const natalPalace = astrolabe.palaces.find(p =>
        [...p.majorStars, ...p.minorStars].some(s => s.name === starName)
      )
      const transitPalaceName = natalPalace ? scopeObj.palaceNames[natalPalace.index] : '未知'
      return {
        star: starName,
        kind: kinds[idx],
        palace: natalPalace?.name || '未知',
        transitPalace: transitPalaceName,
      }
    })

    const reading = buildTransitReading(scopeType, label, stemBranch, lifePalaceName, mutagens)

    return {
      scope: scopeType,
      name: scopeTitle,
      label,
      stemBranch,
      lifePalaceName,
      lifePalaceBranch,
      mutagens,
      reading,
    }
  }

  const yearlyYear = dateObj.getFullYear()
  const monthlyMonth = dateObj.getMonth() + 1
  const yearly = parseScope(
    horoscope.yearly,
    'yearly',
    '流年',
    `${yearlyYear}年（${horoscope.yearly.heavenlyStem}${horoscope.yearly.earthlyBranch}年）`
  )
  const monthly = parseScope(
    horoscope.monthly,
    'monthly',
    '流月',
    `${yearlyYear}年${monthlyMonth}月（${horoscope.monthly.heavenlyStem}${horoscope.monthly.earthlyBranch}月）`
  )
  const daily = parseScope(
    horoscope.daily,
    'daily',
    '流日',
    `${queryDateStr}（${horoscope.daily.heavenlyStem}${horoscope.daily.earthlyBranch}日）`
  )

  return {
    queryDate: queryDateStr,
    lunarDate: horoscope.lunarDate,
    yearly,
    monthly,
    daily,
  }
}

/**
 * Pure local charting adapter. It exposes only the data needed by the UI and
 * keeps iztro's specific classes out of forms, storage, and view rendering.
 */
export function createZiweiChart(input: ZiweiInput, queryDateInput?: string | Date): ZiweiChart {
  validateZiweiInput(input)
  const index = input.timeUnknown ? 0 : timeIndexFromHourOrString(input.time, input.timeIndex)
  const astrolabe = astro.bySolar(input.date, index, input.gender === 'female' ? '女' : '男', true, 'zh-TW')

  const transformations: ZiweiMutagenItem[] = []

  const palaces: ZiweiPalace[] = astrolabe.palaces.map(palace => {
    const palaceMutagens: ZiweiMutagenItem[] = []
    for (const star of [...palace.majorStars, ...palace.minorStars]) {
      if (star.mutagen) {
        const item: ZiweiMutagenItem = {
          star: star.name,
          kind: star.mutagen,
          palace: palace.name,
        }
        palaceMutagens.push(item)
        transformations.push(item)
      }
    }
    return {
      index: palace.index,
      name: palace.name,
      heavenlyStem: palace.heavenlyStem,
      earthlyBranch: palace.earthlyBranch,
      isBodyPalace: palace.isBodyPalace,
      majorStars: palace.majorStars.map(star => star.name),
      minorStars: palace.minorStars.map(star => star.name),
      mutagens: palaceMutagens,
    }
  })

  const lifePalace = palaces.find(palace => palace.name === '命宮')
  const lifeStars = lifePalace?.majorStars.join('、') || '未列主星'

  const transit = getZiweiTransit(input, queryDateInput)

  return {
    engine: { name: 'iztro', version: iztroVersion },
    solarDate: astrolabe.solarDate,
    lunarDate: astrolabe.lunarDate,
    timeLabel: astrolabe.time,
    timeRange: astrolabe.timeRange,
    timeIndex: index,
    timeUncertain: input.timeUnknown,
    precisionNotice: input.timeUnknown
      ? '你標示出生時間不確定：本盤暫以早子時作為技術參考，命宮、身宮與星曜位置可能不同，請勿作精準判讀。'
      : undefined,
    soul: astrolabe.soul,
    body: astrolabe.body,
    fiveElementsClass: astrolabe.fiveElementsClass,
    palaces,
    transformations,
    reflection: `命宮主星為「${lifeStars}」，宮干位在「${lifePalace ? lifePalace.heavenlyStem + lifePalace.earthlyBranch : '本位'}」。這是自我觀察與覺察的起點，非宿命定論。`,
    transit,
  }
}
