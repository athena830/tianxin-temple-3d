import type { HumanDesignCenter, HumanDesignChannel, HumanDesignChart, HumanDesignInput } from './human-design-engine'

/** 完整 36 條人類圖通道拓撲（與 human-design-engine.ts 完全一致） */
const ALL_CHANNELS: HumanDesignChannel[] = [
  { gates: [64, 47], centers: ['頭頂', '邏輯'] },
  { gates: [61, 24], centers: ['頭頂', '邏輯'] },
  { gates: [63, 4], centers: ['頭頂', '邏輯'] },
  { gates: [43, 23], centers: ['邏輯', '喉嚨'] },
  { gates: [11, 56], centers: ['邏輯', '喉嚨'] },
  { gates: [17, 62], centers: ['邏輯', '喉嚨'] },
  { gates: [16, 48], centers: ['喉嚨', '脾臟'] },
  { gates: [20, 57], centers: ['喉嚨', '脾臟'] },
  { gates: [20, 10], centers: ['喉嚨', 'G 中心'] },
  { gates: [20, 34], centers: ['喉嚨', '薦骨'] },
  { gates: [12, 22], centers: ['喉嚨', '情緒'] },
  { gates: [35, 36], centers: ['喉嚨', '情緒'] },
  { gates: [21, 45], centers: ['意志力', '喉嚨'] },
  { gates: [7, 31], centers: ['G 中心', '喉嚨'] },
  { gates: [1, 8], centers: ['G 中心', '喉嚨'] },
  { gates: [13, 33], centers: ['G 中心', '喉嚨'] },
  { gates: [25, 51], centers: ['G 中心', '意志力'] },
  { gates: [2, 14], centers: ['G 中心', '薦骨'] },
  { gates: [5, 15], centers: ['G 中心', '薦骨'] },
  { gates: [29, 46], centers: ['薦骨', 'G 中心'] },
  { gates: [27, 50], centers: ['薦骨', '脾臟'] },
  { gates: [34, 57], centers: ['薦骨', '脾臟'] },
  { gates: [10, 57], centers: ['G 中心', '脾臟'] },
  { gates: [26, 44], centers: ['意志力', '脾臟'] },
  { gates: [32, 54], centers: ['脾臟', '根部'] },
  { gates: [28, 38], centers: ['脾臟', '根部'] },
  { gates: [18, 58], centers: ['脾臟', '根部'] },
  { gates: [59, 6], centers: ['薦骨', '情緒'] },
  { gates: [3, 60], centers: ['薦骨', '根部'] },
  { gates: [9, 52], centers: ['薦骨', '根部'] },
  { gates: [42, 53], centers: ['薦骨', '根部'] },
  { gates: [37, 40], centers: ['情緒', '意志力'] },
  { gates: [30, 41], centers: ['情緒', '根部'] },
  { gates: [39, 55], centers: ['根部', '情緒'] },
  { gates: [19, 49], centers: ['根部', '情緒'] },
  { gates: [34, 10], centers: ['薦骨', 'G 中心'] },
]

type CenterVisual = {
  x: number
  y: number
  shape: 'tri-up' | 'tri-down' | 'square' | 'diamond' | 'tri-small' | 'tri-right' | 'tri-left'
  fill: string
  stroke: string
  shortLabel: string
}

const CENTER_LAYOUT: Record<HumanDesignCenter, CenterVisual> = {
  頭頂: { x: 250, y: 62, shape: 'tri-up', fill: '#f2c96b', stroke: '#ffe7a8', shortLabel: '頭頂' },
  邏輯: { x: 250, y: 144, shape: 'tri-down', fill: '#52b788', stroke: '#95e0bd', shortLabel: '邏輯' },
  喉嚨: { x: 250, y: 228, shape: 'square', fill: '#c88d55', stroke: '#f2c694', shortLabel: '喉嚨' },
  'G 中心': { x: 250, y: 320, shape: 'diamond', fill: '#f0c446', stroke: '#ffea9c', shortLabel: 'G' },
  意志力: { x: 334, y: 356, shape: 'tri-small', fill: '#e05a6d', stroke: '#ff9eab', shortLabel: '意志' },
  脾臟: { x: 112, y: 410, shape: 'tri-right', fill: '#b8834b', stroke: '#eab984', shortLabel: '脾臟' },
  情緒: { x: 388, y: 410, shape: 'tri-left', fill: '#d69049', stroke: '#ffc685', shortLabel: '情緒' },
  薦骨: { x: 250, y: 426, shape: 'square', fill: '#d9534f', stroke: '#ff9692', shortLabel: '薦骨' },
  根部: { x: 250, y: 512, shape: 'square', fill: '#a66b46', stroke: '#dfb08e', shortLabel: '根部' },
}

export type HumanDesignExportResult = {
  filename: string
  dataUrl: string
  blobSize: number
  width: number
  height: number
  isMobileLike: boolean
}

export function buildHumanDesignFilename(now = new Date()): string {
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `人類圖設計藍圖_${y}${m}${d}.png`
}

/** 偵測是否為手機瀏覽器或 LINE / App 內建 WebView（<a download> 常受限） */
export function isMobileOrInAppBrowser(): boolean {
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent || ''
  const inApp = /Line\/|FBAN|FBAV|Instagram|MicroMessenger|wv\)|WebView/i.test(ua)
  const isIOS = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const isAndroidMobile = /Android/i.test(ua) && /Mobile/i.test(ua)
  const isNarrowTouch =
    typeof window !== 'undefined' &&
    window.innerWidth <= 768 &&
    (typeof window.matchMedia === 'function' ? window.matchMedia('(pointer: coarse)').matches : false)
  return inApp || isIOS || isAndroidMobile || isNarrowTouch
}

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const radius = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.arcTo(x + w, y, x + w, y + h, radius)
  ctx.arcTo(x + w, y + h, x, y + h, radius)
  ctx.arcTo(x, y + h, x, y, radius)
  ctx.arcTo(x, y, x + w, y, radius)
  ctx.closePath()
}

function channelKey(gates: [number, number]): string {
  return gates[0] < gates[1] ? `${gates[0]}-${gates[1]}` : `${gates[1]}-${gates[0]}`
}

function pairKey(a: HumanDesignCenter, b: HumanDesignCenter): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`
}

function drawCenterShape(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  visual: CenterVisual,
  defined: boolean,
): void {
  ctx.save()
  ctx.beginPath()
  switch (visual.shape) {
    case 'tri-up':
      ctx.moveTo(cx, cy - 30)
      ctx.lineTo(cx + 34, cy + 22)
      ctx.lineTo(cx - 34, cy + 22)
      ctx.closePath()
      break
    case 'tri-down':
      ctx.moveTo(cx - 34, cy - 22)
      ctx.lineTo(cx + 34, cy - 22)
      ctx.lineTo(cx, cy + 30)
      ctx.closePath()
      break
    case 'square':
      roundRectPath(ctx, cx - 28, cy - 26, 56, 52, 6)
      break
    case 'diamond':
      ctx.moveTo(cx, cy - 34)
      ctx.lineTo(cx + 34, cy)
      ctx.lineTo(cx, cy + 34)
      ctx.lineTo(cx - 34, cy)
      ctx.closePath()
      break
    case 'tri-small':
      ctx.moveTo(cx - 22, cy - 16)
      ctx.lineTo(cx + 26, cy + 2)
      ctx.lineTo(cx - 10, cy + 24)
      ctx.closePath()
      break
    case 'tri-right':
      ctx.moveTo(cx - 26, cy - 32)
      ctx.lineTo(cx + 30, cy)
      ctx.lineTo(cx - 26, cy + 32)
      ctx.closePath()
      break
    case 'tri-left':
      ctx.moveTo(cx + 26, cy - 32)
      ctx.lineTo(cx - 30, cy)
      ctx.lineTo(cx + 26, cy + 32)
      ctx.closePath()
      break
  }

  if (defined) {
    ctx.shadowColor = visual.fill
    ctx.shadowBlur = 14
    ctx.fillStyle = visual.fill
    ctx.fill()
    ctx.shadowBlur = 0
    ctx.lineWidth = 2.4
    ctx.strokeStyle = visual.stroke
    ctx.stroke()
  } else {
    ctx.fillStyle = 'rgba(20, 14, 42, 0.92)'
    ctx.fill()
    ctx.lineWidth = 2
    ctx.strokeStyle = 'rgba(226, 192, 128, 0.52)'
    ctx.stroke()
  }

  ctx.font = '700 13px "Microsoft JhengHei", "Noto Sans TC", sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = defined ? '#160d24' : '#e6d8b8'
  const textY = visual.shape === 'tri-up' ? cy + 6 : visual.shape === 'tri-down' ? cy - 6 : cy
  const textX = visual.shape === 'tri-right' ? cx - 6 : visual.shape === 'tri-left' ? cx + 6 : cx
  ctx.fillText(visual.shortLabel, textX, textY)
  ctx.restore()
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
): number {
  let line = ''
  let curY = y
  for (const ch of text) {
    const test = line + ch
    if (ctx.measureText(test).width > maxWidth && line.length > 0) {
      ctx.fillText(line, x, curY)
      line = ch
      curY += lineHeight
    } else {
      line = test
    }
  }
  if (line) {
    ctx.fillText(line, x, curY)
    curY += lineHeight
  }
  return curY
}

/** 產生 2x 高解析度人類圖設計藍圖 Canvas（實體解析度 1920 × 3080 px） */
export function renderHumanDesignBlueprintCanvas(
  input: HumanDesignInput,
  chart: HumanDesignChart,
): HTMLCanvasElement {
  const logicalW = 960
  const logicalH = 1540
  const scale = 2

  const canvas = document.createElement('canvas')
  canvas.width = logicalW * scale
  canvas.height = logicalH * scale
  const ctx = canvas.getContext('2d')!
  ctx.scale(scale, scale)

  // 1. 深邃星夜漸層底色與金色雙框
  const bgGrad = ctx.createLinearGradient(0, 0, logicalW, logicalH)
  bgGrad.addColorStop(0, '#0d0920')
  bgGrad.addColorStop(0.45, '#191138')
  bgGrad.addColorStop(1, '#0c081d')
  ctx.fillStyle = bgGrad
  ctx.fillRect(0, 0, logicalW, logicalH)

  // 柔和星光光暈
  const topGlow = ctx.createRadialGradient(logicalW / 2, 140, 20, logicalW / 2, 140, 420)
  topGlow.addColorStop(0, 'rgba(102, 217, 255, 0.14)')
  topGlow.addColorStop(0.6, 'rgba(198, 140, 255, 0.06)')
  topGlow.addColorStop(1, 'rgba(0, 0, 0, 0)')
  ctx.fillStyle = topGlow
  ctx.fillRect(0, 0, logicalW, 600)

  // 外框與內細框
  roundRectPath(ctx, 20, 20, logicalW - 40, logicalH - 40, 24)
  ctx.strokeStyle = 'rgba(232, 196, 122, 0.55)'
  ctx.lineWidth = 2
  ctx.stroke()

  roundRectPath(ctx, 30, 30, logicalW - 60, logicalH - 60, 18)
  ctx.strokeStyle = 'rgba(102, 217, 255, 0.25)'
  ctx.lineWidth = 1
  ctx.stroke()

  // 2. 頁首標題與個人資訊
  ctx.textAlign = 'center'
  ctx.fillStyle = '#8ce2ff'
  ctx.font = '600 14px "Microsoft JhengHei", "Noto Sans TC", sans-serif'
  ctx.fillText('✦  天心靈光市集・人類圖身心探索館  ✦', logicalW / 2, 68)

  ctx.fillStyle = '#fae19c'
  ctx.font = '700 34px "Microsoft JhengHei", "Noto Sans TC", serif'
  ctx.fillText('人類圖設計藍圖', logicalW / 2, 112)

  const aliasText = input.alias?.trim() ? `識別名稱：${input.alias.trim()}　｜　` : ''
  const timeText = input.timeUnknown ? '時間不確定（中午 12:00 參考）' : (input.time || '12:00')
  const metaLine = `${aliasText}出生：${input.date} ${timeText}　｜　${input.country} ${input.city}（${chart.timeZone}）`
  ctx.fillStyle = '#d7cae8'
  ctx.font = '500 13.5px "Microsoft JhengHei", "Noto Sans TC", sans-serif'
  const maxMetaW = logicalW - 80
  if (ctx.measureText(metaLine).width > maxMetaW) {
    ctx.font = '500 12px "Microsoft JhengHei", "Noto Sans TC", sans-serif'
  }
  ctx.fillText(metaLine, logicalW / 2, 144)

  // 3. 四大核心摘要卡片
  const cards = [
    { label: '能量類型', val: chart.type },
    { label: '人生策略', val: chart.strategy },
    { label: '內在權威', val: chart.authority },
    { label: '人生角色', val: chart.profile },
  ]
  const cardGap = 14
  const cardW = (logicalW - 96 - cardGap * 3) / 4
  const cardY = 168
  const cardH = 82
  cards.forEach((c, idx) => {
    const cx = 48 + idx * (cardW + cardGap)
    roundRectPath(ctx, cx, cardY, cardW, cardH, 14)
    ctx.fillStyle = 'rgba(26, 18, 56, 0.92)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(232, 196, 122, 0.42)'
    ctx.lineWidth = 1.2
    ctx.stroke()

    ctx.textAlign = 'center'
    ctx.fillStyle = '#a89cc2'
    ctx.font = '600 13px "Microsoft JhengHei", "Noto Sans TC", sans-serif'
    ctx.fillText(c.label, cx + cardW / 2, cardY + 28)

    ctx.fillStyle = '#fff3d4'
    ctx.font = '700 20px "Microsoft JhengHei", "Noto Sans TC", sans-serif'
    ctx.fillText(c.val, cx + cardW / 2, cardY + 58)
  })

  // 4. 中段左右雙欄：左側 9 大能量中心 × 36 條通道 Bodygraph；右側 行星活化表（個性 vs 設計）
  const midY = 270
  const midH = 626
  const leftPanelX = 48
  const leftPanelW = 500
  const rightPanelX = leftPanelX + leftPanelW + 18
  const rightPanelW = logicalW - 48 - rightPanelX

  // 左側 Bodygraph 外框
  roundRectPath(ctx, leftPanelX, midY, leftPanelW, midH, 16)
  ctx.fillStyle = 'rgba(16, 11, 36, 0.88)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(102, 217, 255, 0.34)'
  ctx.lineWidth = 1.2
  ctx.stroke()

  ctx.textAlign = 'left'
  ctx.fillStyle = '#8ce2ff'
  ctx.font = '700 16px "Microsoft JhengHei", "Noto Sans TC", sans-serif'
  ctx.fillText(`九大能量中心與 36 條通道圖（已接通 ${chart.channels.length} / 36）`, leftPanelX + 18, midY + 30)

  // 繪製 36 條通道（依同對中心分軌偏移，避免重疊）
  const activeChannelKeys = new Set(chart.channels.map(ch => channelKey(ch.gates)))
  const activeGateSet = new Set(chart.gates)
  const pairGroups = new Map<string, HumanDesignChannel[]>()
  for (const ch of ALL_CHANNELS) {
    const pk = pairKey(ch.centers[0], ch.centers[1])
    const arr = pairGroups.get(pk) ?? []
    arr.push(ch)
    pairGroups.set(pk, arr)
  }

  const originX = leftPanelX
  const originY = midY + 16

  type GateBadge = {
    x: number
    y: number
    gate: number
    state: 'active' | 'hanging' | 'inactive'
  }
  const gateBadges: GateBadge[] = []

  for (const ch of ALL_CHANNELS) {
    const cA = CENTER_LAYOUT[ch.centers[0]]
    const cB = CENTER_LAYOUT[ch.centers[1]]
    const pk = pairKey(ch.centers[0], ch.centers[1])
    const siblings = pairGroups.get(pk) ?? [ch]
    const idx = siblings.indexOf(ch)
    const offsetIndex = idx - (siblings.length - 1) / 2

    const ax = originX + cA.x
    const ay = originY + cA.y
    const bx = originX + cB.x
    const by = originY + cB.y
    const dx = bx - ax
    const dy = by - ay
    const len = Math.hypot(dx, dy) || 1
    const nx = -dy / len
    const ny = dx / len
    const laneOffset = offsetIndex * 11

    const x1 = ax + nx * laneOffset
    const y1 = ay + ny * laneOffset
    const x2 = bx + nx * laneOffset
    const y2 = by + ny * laneOffset

    const isFullActive = activeChannelKeys.has(channelKey(ch.gates))
    const g1Active = activeGateSet.has(ch.gates[0])
    const g2Active = activeGateSet.has(ch.gates[1])

    ctx.save()
    ctx.beginPath()
    ctx.moveTo(x1, y1)
    ctx.lineTo(x2, y2)
    if (isFullActive) {
      ctx.shadowColor = '#ffd56e'
      ctx.shadowBlur = 9
      ctx.strokeStyle = '#ffd56e'
      ctx.lineWidth = 4.2
      ctx.stroke()
    } else if (g1Active || g2Active) {
      ctx.strokeStyle = 'rgba(86, 204, 242, 0.45)'
      ctx.lineWidth = 2.4
      ctx.stroke()
    } else {
      ctx.strokeStyle = 'rgba(180, 170, 215, 0.22)'
      ctx.lineWidth = 1.4
      ctx.stroke()
    }
    ctx.restore()

    // 收集兩端閘門指示點座標
    const t = 0.17
    const gx1 = x1 + (x2 - x1) * t
    const gy1 = y1 + (y2 - y1) * t
    const gx2 = x2 + (x1 - x2) * t
    const gy2 = y2 + (y1 - y2) * t

    gateBadges.push({
      x: gx1,
      y: gy1,
      gate: ch.gates[0],
      state: isFullActive ? 'active' : g1Active ? 'hanging' : 'inactive',
    })
    gateBadges.push({
      x: gx2,
      y: gy2,
      gate: ch.gates[1],
      state: isFullActive ? 'active' : g2Active ? 'hanging' : 'inactive',
    })
  }

  // 繪製閘門指示標籤（已啟動閘門標記編號，未啟動顯示細緻微點）
  for (const b of gateBadges) {
    if (b.state === 'inactive') {
      ctx.beginPath()
      ctx.arc(b.x, b.y, 2.2, 0, Math.PI * 2)
      ctx.fillStyle = 'rgba(180, 170, 215, 0.35)'
      ctx.fill()
    } else {
      ctx.save()
      ctx.beginPath()
      ctx.arc(b.x, b.y, 8.5, 0, Math.PI * 2)
      if (b.state === 'active') {
        ctx.shadowColor = '#ffd56e'
        ctx.shadowBlur = 6
        ctx.fillStyle = '#ffd56e'
        ctx.fill()
        ctx.lineWidth = 1.2
        ctx.strokeStyle = '#ffffff'
        ctx.stroke()
        ctx.fillStyle = '#160c2b'
      } else {
        ctx.shadowColor = '#56ccf2'
        ctx.shadowBlur = 6
        ctx.fillStyle = '#56ccf2'
        ctx.fill()
        ctx.lineWidth = 1.2
        ctx.strokeStyle = '#ffffff'
        ctx.stroke()
        ctx.fillStyle = '#061726'
      }
      ctx.font = '700 9.5px "Microsoft JhengHei", "Noto Sans TC", sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(String(b.gate), b.x, b.y + 0.5)
      ctx.restore()
    }
  }

  // 繪製 9 大能量中心
  const definedMap = new Map(chart.centers.map(c => [c.name, c.defined]))
  for (const [name, visual] of Object.entries(CENTER_LAYOUT) as [HumanDesignCenter, CenterVisual][]) {
    drawCenterShape(ctx, originX + visual.x, originY + visual.y, visual, definedMap.get(name) === true)
  }

  // Bodygraph 高對比圖例 Bar
  const legY = midY + midH - 26
  const legBarW = leftPanelW - 36
  const legBarX = leftPanelX + 18
  roundRectPath(ctx, legBarX, legY - 14, legBarW, 30, 8)
  ctx.fillStyle = 'rgba(25, 18, 52, 0.92)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(102, 217, 255, 0.35)'
  ctx.lineWidth = 1
  ctx.stroke()

  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.font = '600 12px "Microsoft JhengHei", "Noto Sans TC", sans-serif'

  // 1. 已接通通道
  ctx.fillStyle = '#ffd56e'
  ctx.fillRect(legBarX + 14, legY - 2, 14, 4)
  ctx.beginPath()
  ctx.arc(legBarX + 34, legY, 5, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#fff4dc'
  ctx.fillText('已接通通道', legBarX + 46, legY)

  // 2. 單側啟動閘門
  ctx.fillStyle = '#56ccf2'
  ctx.fillRect(legBarX + 148, legY - 2, 14, 3)
  ctx.beginPath()
  ctx.arc(legBarX + 168, legY, 5, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#daf4ff'
  ctx.fillText('單側閘門（掛門）', legBarX + 180, legY)

  // 3. 未啟動通道
  ctx.fillStyle = 'rgba(195, 188, 225, 0.6)'
  ctx.fillRect(legBarX + 316, legY - 2, 14, 2)
  ctx.beginPath()
  ctx.arc(legBarX + 336, legY, 3, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#e2daf5'
  ctx.fillText('未啟動通道', legBarX + 346, legY)

  // 右側：行星活化對照（個性黑 vs 設計紅）
  roundRectPath(ctx, rightPanelX, midY, rightPanelW, midH, 16)
  ctx.fillStyle = 'rgba(16, 11, 36, 0.88)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(232, 196, 122, 0.34)'
  ctx.lineWidth = 1.2
  ctx.stroke()

  ctx.textAlign = 'left'
  ctx.fillStyle = '#f8da94'
  ctx.font = '700 16px "Microsoft JhengHei", "Noto Sans TC", sans-serif'
  ctx.fillText('行星活化對照（個性 vs 設計）', rightPanelX + 18, midY + 30)

  const colW = (rightPanelW - 44) / 2
  const pColX = rightPanelX + 18
  const dColX = pColX + colW + 8

  // 欄標頭
  roundRectPath(ctx, pColX, midY + 46, colW, 30, 8)
  ctx.fillStyle = 'rgba(120, 110, 170, 0.28)'
  ctx.fill()
  ctx.fillStyle = '#e8e2ff'
  ctx.font = '700 13px "Microsoft JhengHei", "Noto Sans TC", sans-serif'
  ctx.fillText('個性（意識／黑）', pColX + 10, midY + 66)

  roundRectPath(ctx, dColX, midY + 46, colW, 30, 8)
  ctx.fillStyle = 'rgba(224, 92, 108, 0.26)'
  ctx.fill()
  ctx.fillStyle = '#ffc4cc'
  ctx.fillText('設計（潛意識／紅）', dColX + 10, midY + 66)

  const rowStartY = midY + 98
  const rowStep = 38
  chart.personality.forEach((p, idx) => {
    const ry = rowStartY + idx * rowStep
    const d = chart.design[idx]
    if (idx % 2 === 0) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.03)'
      ctx.fillRect(rightPanelX + 14, ry - 15, rightPanelW - 28, 30)
    }
    ctx.font = '600 13px "Microsoft JhengHei", "Noto Sans TC", sans-serif'
    ctx.fillStyle = '#c5badc'
    ctx.textAlign = 'left'
    ctx.fillText(p.body, pColX + 8, ry + 4)
    ctx.fillStyle = '#ffffff'
    ctx.textAlign = 'right'
    ctx.fillText(`${p.gate}.${p.line}`, pColX + colW - 8, ry + 4)

    if (d) {
      ctx.fillStyle = '#e8b6be'
      ctx.textAlign = 'left'
      ctx.fillText(d.body, dColX + 8, ry + 4)
      ctx.fillStyle = '#ff9aa8'
      ctx.textAlign = 'right'
      ctx.fillText(`${d.gate}.${d.line}`, dColX + colW - 8, ry + 4)
    }
  })

  // 5. 九大能量中心狀態清單（3×3）
  const sec1Y = midY + midH + 18
  roundRectPath(ctx, 48, sec1Y, logicalW - 96, 174, 16)
  ctx.fillStyle = 'rgba(18, 12, 40, 0.88)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(232, 196, 122, 0.3)'
  ctx.lineWidth = 1.2
  ctx.stroke()

  ctx.textAlign = 'left'
  ctx.fillStyle = '#f8da94'
  ctx.font = '700 16px "Microsoft JhengHei", "Noto Sans TC", sans-serif'
  ctx.fillText('九大能量中心狀態', 68, sec1Y + 30)

  const pillCols = 3
  const pillGapX = 12
  const pillGapY = 10
  const pillW = (logicalW - 136 - pillGapX * 2) / pillCols
  const pillH = 34
  chart.centers.forEach((c, idx) => {
    const col = idx % pillCols
    const row = Math.floor(idx / pillCols)
    const px = 68 + col * (pillW + pillGapX)
    const py = sec1Y + 46 + row * (pillH + pillGapY)
    roundRectPath(ctx, px, py, pillW, pillH, 9)
    ctx.fillStyle = c.defined ? 'rgba(242, 201, 107, 0.16)' : 'rgba(255, 255, 255, 0.04)'
    ctx.fill()
    ctx.strokeStyle = c.defined ? 'rgba(242, 201, 107, 0.6)' : 'rgba(180, 170, 210, 0.22)'
    ctx.lineWidth = 1
    ctx.stroke()

    ctx.beginPath()
    ctx.arc(px + 16, py + pillH / 2, 5, 0, Math.PI * 2)
    ctx.fillStyle = c.defined ? '#f6d27a' : '#6c6386'
    ctx.fill()

    ctx.textAlign = 'left'
    ctx.fillStyle = c.defined ? '#fff3d4' : '#beb4d6'
    ctx.font = '700 14px "Microsoft JhengHei", "Noto Sans TC", sans-serif'
    ctx.fillText(c.name, px + 30, py + 22)

    ctx.textAlign = 'right'
    ctx.fillStyle = c.defined ? '#ffd56e' : '#8c83a6'
    ctx.font = '500 12px "Microsoft JhengHei", "Noto Sans TC", sans-serif'
    ctx.fillText(c.defined ? '已定義' : '開放／未定義', px + pillW - 12, py + 22)
  })

  // 6. 已接通通道與啟動閘門總覽
  const sec2Y = sec1Y + 190
  roundRectPath(ctx, 48, sec2Y, logicalW - 96, 266, 16)
  ctx.fillStyle = 'rgba(18, 12, 40, 0.88)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(102, 217, 255, 0.3)'
  ctx.lineWidth = 1.2
  ctx.stroke()

  ctx.textAlign = 'left'
  ctx.fillStyle = '#8ce2ff'
  ctx.font = '700 16px "Microsoft JhengHei", "Noto Sans TC", sans-serif'
  ctx.fillText(`已接通通道（共 ${chart.channels.length} 條）`, 68, sec2Y + 30)

  const chText =
    chart.channels.length > 0
      ? chart.channels.map(ch => `通道 ${ch.gates[0]}-${ch.gates[1]}（${ch.centers[0]}↔${ch.centers[1]}）`).join('　｜　')
      : '無完全接通之通道（屬純開放能量流動型態）'
  ctx.fillStyle = '#f3e8d2'
  ctx.font = '500 14px "Microsoft JhengHei", "Noto Sans TC", sans-serif'
  const afterChY = drawWrappedText(ctx, chText, 68, sec2Y + 58, logicalW - 136, 22)

  const gatesHeaderY = Math.max(afterChY + 16, sec2Y + 128)
  ctx.fillStyle = '#f8da94'
  ctx.font = '700 16px "Microsoft JhengHei", "Noto Sans TC", sans-serif'
  ctx.fillText(`啟動閘門總覽（共 ${chart.gates.length} 個）`, 68, gatesHeaderY)

  const gatesText = chart.gates.map(g => `閘門 ${g}`).join('  ・  ')
  ctx.fillStyle = '#d7cae8'
  ctx.font = '500 14px "Microsoft JhengHei", "Noto Sans TC", sans-serif'
  drawWrappedText(ctx, gatesText, 68, gatesHeaderY + 26, logicalW - 136, 22)

  // 7. 核心指引與頁尾浮水印
  const sec3Y = sec2Y + 282
  roundRectPath(ctx, 48, sec3Y, logicalW - 96, 98, 14)
  ctx.fillStyle = 'rgba(242, 201, 107, 0.1)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(242, 201, 107, 0.4)'
  ctx.lineWidth = 1
  ctx.stroke()

  ctx.textAlign = 'left'
  ctx.fillStyle = '#ffe299'
  ctx.font = '700 15px "Microsoft JhengHei", "Noto Sans TC", sans-serif'
  ctx.fillText('💡 核心指引', 68, sec3Y + 30)
  ctx.fillStyle = '#f3e8d2'
  ctx.font = '500 14px "Microsoft JhengHei", "Noto Sans TC", sans-serif'
  drawWrappedText(
    ctx,
    `遵循你的「${chart.strategy}」人生策略，並以「${chart.authority}」做重大決定，允許自己回歸自然的身體節奏，放下外在期待的制約。`,
    68,
    sec3Y + 56,
    logicalW - 136,
    22,
  )

  ctx.textAlign = 'center'
  ctx.fillStyle = '#8b80a6'
  ctx.font = '500 12px "Microsoft JhengHei", "Noto Sans TC", sans-serif'
  ctx.fillText(
    `天心靈光市集・本機天文演算法（astronomy-engine ${chart.engine.astronomyEngineVersion}）即時產生・僅供自我覺察參考`,
    logicalW / 2,
    logicalH - 42,
  )

  return canvas
}

/** 產出 2x 高解析度 PNG 並觸發瀏覽器下載，同時回傳 dataUrl 供手機／LINE 內建瀏覽器長按儲存 */
export async function exportHumanDesignPng(
  input: HumanDesignInput,
  chart: HumanDesignChart,
): Promise<HumanDesignExportResult> {
  const filename = buildHumanDesignFilename()
  const canvas = renderHumanDesignBlueprintCanvas(input, chart)
  const dataUrl = canvas.toDataURL('image/png')

  const blob = await new Promise<Blob | null>(resolve => {
    canvas.toBlob(b => resolve(b), 'image/png')
  })

  if (blob) {
    const objectUrl = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = objectUrl
    link.download = filename
    link.rel = 'noopener'
    link.style.display = 'none'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 10_000)
  } else {
    const link = document.createElement('a')
    link.href = dataUrl
    link.download = filename
    link.style.display = 'none'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  return {
    filename,
    dataUrl,
    blobSize: blob?.size ?? Math.round((dataUrl.length * 3) / 4),
    width: canvas.width,
    height: canvas.height,
    isMobileLike: isMobileOrInAppBrowser(),
  }
}
