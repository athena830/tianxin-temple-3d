import * as THREE from 'three'

/**
 * 純 Three.js 程式化建模角色：「招福靈犬（單尾招財版・結構級重構）」
 * - 完全不依賴外部 .glb 模型，底部貼齊 y = 0
 * - 五大結構級重構：
 *   1. 雙前爪抬起捧「招財」大金幣：從寬厚肩膀向前彎曲抬起，腹前合抱 1024×1024 浮雕「招財」立體大錢幣；拜拜時收起並雙爪合十高舉鞠躬。
 *   2. 頭部輪廓與蓬鬆腮毛重塑：上略窄、雙頰蓬鬆向外微展的柴犬臉型＋兩層流線腮毛＋加寬眉心卷雲金浮雕＋琥珀雙高光眼眸。
 *   3. 加厚編織金繩（+30%）、1.6 倍高光大金鈴鐺（含凹槽與鈴口）與立體紅色雙耳中國結＋雙流蘇＋後頸「福」字錦囊。
 *   4. 高細分（64 邊）曲面軀幹＋寬肩厚胸飽滿盤坐後大腿＋雙肩 1024×1024 編織格紋與祥雲浮雕 PBR 貼圖＋心形乳白胸毛。
 *   5. 嚴格單條大蓬鬆上卷尾＋星幣微飾，正面右後方可見蓬鬆尾尖剪影，且完全避開背部「吉」字披風與後頸。
 */

export type SpiritDogState = 'idle' | 'walk' | 'pray'

interface PBRMaps {
  colorMap: THREE.CanvasTexture
  bumpMap: THREE.CanvasTexture
  aoMap: THREE.CanvasTexture
}

interface FloatingSparkItem {
  mesh: THREE.Mesh
  basePos: THREE.Vector3
  speed: number
  phase: number
  amp: number
}

export interface FortuneSpiritDogInstance {
  readonly root: THREE.Group
  getState(): SpiritDogState
  triggerPray(durationSeconds?: number): void
  update(dt: number, time: number, speed: number, reducedMotion: boolean, bow?: number): void
  dispose(): void
}

/** 繪製 1024×1024 招福靈犬 Color + Bump + AO 三重 PBR 貼圖（含雙肩編織格紋與祥雲浮雕） */
function getSpiritDogPBRMaps(): PBRMaps {
  const S = 1024

  const cCv = document.createElement('canvas')
  cCv.width = S
  cCv.height = S
  const cCtx = cCv.getContext('2d')!

  const bCv = document.createElement('canvas')
  bCv.width = S
  bCv.height = S
  const bCtx = bCv.getContext('2d')!

  const aCv = document.createElement('canvas')
  aCv.width = S
  aCv.height = S
  const aCtx = aCv.getContext('2d')!

  // 1. Color：金黃背毛 -> 暖蜜金 -> 乳白腹毛（水平無縫）
  const grad = cCtx.createLinearGradient(0, 0, 0, S)
  grad.addColorStop(0.0, '#e49f46')
  grad.addColorStop(0.42, '#f0bc68')
  grad.addColorStop(0.76, '#fadcb0')
  grad.addColorStop(1.0, '#fff7e8')
  cCtx.fillStyle = grad
  cCtx.fillRect(0, 0, S, S)

  // 2. Bump 基底
  bCtx.fillStyle = '#808080'
  bCtx.fillRect(0, 0, S, S)

  // 雙肩與上臂區域（u 靠近左右肩側，v 在 0.16..0.44）：編織格紋與祥雲浮雕
  const shoulderCenters = [S * 0.25, S * 0.75]
  for (const scx of shoulderCenters) {
    const syTop = S * 0.15
    const syBot = S * 0.44
    const sw = S * 0.18

    // 淡金編織斜紋格紋
    cCtx.save()
    cCtx.beginPath()
    cCtx.rect(scx - sw, syTop, sw * 2, syBot - syTop)
    cCtx.clip()
    bCtx.save()
    bCtx.beginPath()
    bCtx.rect(scx - sw, syTop, sw * 2, syBot - syTop)
    bCtx.clip()

    for (let d = -sw * 2; d < sw * 3; d += 22) {
      cCtx.strokeStyle = 'rgba(255, 232, 168, 0.30)'
      cCtx.lineWidth = 3.0
      cCtx.beginPath()
      cCtx.moveTo(scx - sw + d, syTop)
      cCtx.lineTo(scx - sw + d + (syBot - syTop), syBot)
      cCtx.moveTo(scx - sw + d + (syBot - syTop), syTop)
      cCtx.lineTo(scx - sw + d, syBot)
      cCtx.stroke()

      bCtx.strokeStyle = '#ababab'
      bCtx.lineWidth = 3.2
      bCtx.beginPath()
      bCtx.moveTo(scx - sw + d, syTop)
      bCtx.lineTo(scx - sw + d + (syBot - syTop), syBot)
      bCtx.moveTo(scx - sw + d + (syBot - syTop), syTop)
      bCtx.lineTo(scx - sw + d, syBot)
      bCtx.stroke()
    }
    cCtx.restore()
    bCtx.restore()

    // 肩頭卷雲金紋浮雕
    for (const [ctx, col, lw] of [
      [cCtx, 'rgba(255, 236, 172, 0.52)', 4.5],
      [bCtx, '#d6d6d6', 5.0],
    ] as const) {
      ctx.strokeStyle = col
      ctx.lineWidth = lw
      ctx.beginPath()
      ctx.arc(scx - 24, S * 0.29, 18, Math.PI * 0.85, Math.PI * 2.1)
      ctx.arc(scx, S * 0.27, 22, Math.PI * 0.95, Math.PI * 2.05)
      ctx.arc(scx + 24, S * 0.29, 18, Math.PI * 0.9, Math.PI * 2.15)
      ctx.stroke()
    }
  }

  // 細膩方向性毛流筆觸（水平無縫環繞）
  for (let i = 0; i < 1800; i += 1) {
    const px = (i * 211 + 37) % S
    const py = (i * 331 + 19) % S
    const len = 12 + (i % 5) * 4
    const dx = ((i % 3) - 1) * 2.2
    cCtx.strokeStyle = i % 2 === 0 ? 'rgba(255, 247, 224, 0.16)' : 'rgba(182, 114, 38, 0.10)'
    cCtx.lineWidth = 2.0
    for (const ox of px < 16 ? [0, S] : px > S - 16 ? [0, -S] : [0]) {
      cCtx.beginPath()
      cCtx.moveTo(px + ox, py)
      cCtx.lineTo(px + ox + dx, py + len)
      cCtx.stroke()
    }

    const v = i % 2 === 0 ? 152 : 108
    bCtx.strokeStyle = `rgb(${v},${v},${v})`
    bCtx.lineWidth = 1.8
    for (const ox of px < 16 ? [0, S] : px > S - 16 ? [0, -S] : [0]) {
      bCtx.beginPath()
      bCtx.moveTo(px + ox, py)
      bCtx.lineTo(px + ox + dx, py + len)
      bCtx.stroke()
    }
  }

  // 3. AO：柔和環境遮蔽（避免下腹過暗色塊）
  const aoGrad = aCtx.createLinearGradient(0, 0, 0, S)
  aoGrad.addColorStop(0.0, '#e4e4e4')
  aoGrad.addColorStop(0.18, '#ffffff')
  aoGrad.addColorStop(0.84, '#f8f8f8')
  aoGrad.addColorStop(1.0, '#e2e2e2')
  aCtx.fillStyle = aoGrad
  aCtx.fillRect(0, 0, S, S)

  const colorMap = new THREE.CanvasTexture(cCv)
  colorMap.colorSpace = THREE.SRGBColorSpace
  colorMap.wrapS = THREE.RepeatWrapping
  colorMap.wrapT = THREE.ClampToEdgeWrapping

  const bumpMap = new THREE.CanvasTexture(bCv)
  bumpMap.wrapS = THREE.RepeatWrapping
  bumpMap.wrapT = THREE.ClampToEdgeWrapping

  const aoMap = new THREE.CanvasTexture(aCv)
  aoMap.wrapS = THREE.RepeatWrapping
  aoMap.wrapT = THREE.ClampToEdgeWrapping

  return { colorMap, bumpMap, aoMap }
}

/** 繪製 1024×1024「招財」大金幣 Color + Bump + Metalness 貼圖 */
function createZhaoCaiCoinPBR(): PBRMaps {
  const S = 1024
  const cCv = document.createElement('canvas')
  cCv.width = S
  cCv.height = S
  const cCtx = cCv.getContext('2d')!

  const bCv = document.createElement('canvas')
  bCv.width = S
  bCv.height = S
  const bCtx = bCv.getContext('2d')!

  const aCv = document.createElement('canvas')
  aCv.width = S
  aCv.height = S
  const aCtx = aCv.getContext('2d')!

  // 暖金底面漸層
  const rg = cCtx.createRadialGradient(512, 512, 60, 512, 512, 490)
  rg.addColorStop(0.0, '#ffe896')
  rg.addColorStop(0.68, '#f5c854')
  rg.addColorStop(1.0, '#c98e26')
  cCtx.fillStyle = rg
  cCtx.fillRect(0, 0, S, S)

  bCtx.fillStyle = '#707070'
  bCtx.fillRect(0, 0, S, S)

  aCtx.fillStyle = '#f2f2f2'
  aCtx.fillRect(0, 0, S, S)

  // 外圈雙層祥雲浮雕邊框
  for (const [ctx, col, lw] of [
    [cCtx, '#fff3bf', 28],
    [bCtx, '#f0f0f0', 30],
    [aCtx, '#d8d8d8', 32],
  ] as const) {
    ctx.strokeStyle = col
    ctx.lineWidth = lw
    ctx.beginPath()
    ctx.arc(512, 512, 456, 0, Math.PI * 2)
    ctx.stroke()

    ctx.lineWidth = lw * 0.45
    ctx.beginPath()
    ctx.arc(512, 512, 404, 0, Math.PI * 2)
    ctx.stroke()
  }

  // 中央方孔古錢壓紋框
  cCtx.strokeStyle = '#b97e1c'
  cCtx.lineWidth = 18
  cCtx.strokeRect(432, 432, 160, 160)
  bCtx.strokeStyle = '#383838'
  bCtx.lineWidth = 22
  bCtx.strokeRect(432, 432, 160, 160)

  // 上下「招」「財」正立清晰浮雕大字（深金陰影描邊＋亮金凸起字體，一眼辨識）
  for (const [ctx, fillCol, strokeCol, lw] of [
    [cCtx, '#fff5bf', '#7a4508', 22],
    [bCtx, '#ffffff', '#686868', 24],
    [aCtx, '#ffffff', '#888888', 24],
  ] as const) {
    ctx.save()
    ctx.font = '900 235px "Noto Serif TC", "Microsoft JhengHei", sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.lineJoin = 'round'
    ctx.lineWidth = lw
    ctx.strokeStyle = strokeCol
    ctx.fillStyle = fillCol
    ctx.strokeText('招', 512, 248)
    ctx.fillText('招', 512, 248)
    ctx.strokeText('財', 512, 776)
    ctx.fillText('財', 512, 776)
    ctx.restore()
  }

  // 左右「福」「緣」對稱襯字
  for (const [ctx, fillCol, strokeCol] of [
    [cCtx, '#ffea9a', '#8c520c'],
    [bCtx, '#e8e8e8', '#787878'],
  ] as const) {
    ctx.save()
    ctx.font = 'bold 132px "Noto Serif TC", "Microsoft JhengHei", sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.lineJoin = 'round'
    ctx.lineWidth = 14
    ctx.strokeStyle = strokeCol
    ctx.fillStyle = fillCol
    ctx.strokeText('福', 242, 514)
    ctx.fillText('福', 242, 514)
    ctx.strokeText('緣', 782, 514)
    ctx.fillText('緣', 782, 514)
    ctx.restore()
  }

  const colorMap = new THREE.CanvasTexture(cCv)
  colorMap.colorSpace = THREE.SRGBColorSpace
  const bumpMap = new THREE.CanvasTexture(bCv)
  const aoMap = new THREE.CanvasTexture(aCv)
  return { colorMap, bumpMap, aoMap }
}

/** 繪製高解析 1024×1024 背部「吉」字祥雲編織浮雕（Color + Bump + AO） */
function createBackJiMantlePBR(): PBRMaps {
  const S = 1024
  const cCv = document.createElement('canvas')
  cCv.width = S
  cCv.height = S
  const cCtx = cCv.getContext('2d')!

  const bCv = document.createElement('canvas')
  bCv.width = S
  bCv.height = S
  const bCtx = bCv.getContext('2d')!

  const aCv = document.createElement('canvas')
  aCv.width = S
  aCv.height = S
  const aCtx = aCv.getContext('2d')!

  const rg = cCtx.createRadialGradient(512, 512, 60, 512, 512, 480)
  rg.addColorStop(0.0, '#cc4036')
  rg.addColorStop(0.70, '#a82a24')
  rg.addColorStop(1.0, '#781a16')
  cCtx.fillStyle = rg
  cCtx.fillRect(0, 0, S, S)

  bCtx.fillStyle = '#727272'
  bCtx.fillRect(0, 0, S, S)

  aCtx.fillStyle = '#ffffff'
  aCtx.fillRect(0, 0, S, S)

  for (let i = -S; i < S * 2; i += 22) {
    cCtx.strokeStyle = 'rgba(255, 224, 150, 0.10)'
    cCtx.lineWidth = 3
    cCtx.beginPath()
    cCtx.moveTo(i, 0)
    cCtx.lineTo(i + S, S)
    cCtx.stroke()

    bCtx.strokeStyle = '#8e8e8e'
    bCtx.lineWidth = 3
    bCtx.beginPath()
    bCtx.moveTo(i, 0)
    bCtx.lineTo(i + S, S)
    bCtx.stroke()
  }

  for (const [ctx, col, lw] of [
    [cCtx, '#f6d47c', 22],
    [bCtx, '#ececec', 24],
    [aCtx, '#d0d0d0', 28],
  ] as const) {
    ctx.strokeStyle = col
    ctx.lineWidth = lw
    ctx.beginPath()
    ctx.arc(512, 512, 428, 0, Math.PI * 2)
    ctx.stroke()

    ctx.lineWidth = lw * 0.45
    ctx.beginPath()
    ctx.arc(512, 512, 368, 0, Math.PI * 2)
    ctx.stroke()

    for (let k = 0; k < 8; k += 1) {
      const a = (k / 8) * Math.PI * 2
      ctx.save()
      ctx.translate(512 + Math.cos(a) * 396, 512 + Math.sin(a) * 396)
      ctx.rotate(a + Math.PI / 2)
      ctx.beginPath()
      ctx.arc(-28, 0, 22, Math.PI * 0.9, Math.PI * 2.1)
      ctx.arc(0, -12, 26, Math.PI * 1.0, Math.PI * 2.0)
      ctx.arc(28, 0, 22, Math.PI * 0.9, Math.PI * 2.1)
      ctx.stroke()
      ctx.restore()
    }
  }

  for (const [ctx, fillCol, strokeCol] of [
    [cCtx, '#ffe8a2', '#b87c22'],
    [bCtx, '#ffffff', '#b8b8b8'],
    [aCtx, '#ffffff', '#989898'],
  ] as const) {
    ctx.save()
    ctx.font = 'bold 430px "Noto Serif TC", "Microsoft JhengHei", serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.lineWidth = 14
    ctx.strokeStyle = strokeCol
    ctx.strokeText('吉', 512, 532)
    ctx.fillStyle = fillCol
    ctx.fillText('吉', 512, 532)
    ctx.restore()
  }

  const colorMap = new THREE.CanvasTexture(cCv)
  colorMap.colorSpace = THREE.SRGBColorSpace
  const bumpMap = new THREE.CanvasTexture(bCv)
  const aoMap = new THREE.CanvasTexture(aCv)
  return { colorMap, bumpMap, aoMap }
}

function createCordBumpTexture(): THREE.CanvasTexture {
  const cv = document.createElement('canvas')
  cv.width = 256
  cv.height = 64
  const ctx = cv.getContext('2d')!
  ctx.fillStyle = '#808080'
  ctx.fillRect(0, 0, 256, 64)
  for (let i = -64; i < 320; i += 8) {
    ctx.strokeStyle = i % 16 === 0 ? '#bcbcbc' : '#525252'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(i, 0)
    ctx.lineTo(i + 48, 64)
    ctx.stroke()
  }
  const tex = new THREE.CanvasTexture(cv)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(10, 2)
  return tex
}

function createInnerEarGradientTexture(): THREE.CanvasTexture {
  const cv = document.createElement('canvas')
  cv.width = 128
  cv.height = 256
  const ctx = cv.getContext('2d')!
  const grad = ctx.createLinearGradient(0, 0, 0, 256)
  grad.addColorStop(0.0, '#fff7ee')
  grad.addColorStop(0.45, '#fbdad6')
  grad.addColorStop(1.0, '#f4bebe')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 128, 256)
  const tex = new THREE.CanvasTexture(cv)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function createFuPouchTexture(): THREE.CanvasTexture {
  const cv = document.createElement('canvas')
  cv.width = 256
  cv.height = 256
  const ctx = cv.getContext('2d')!
  ctx.fillStyle = '#bd2d28'
  ctx.fillRect(0, 0, 256, 256)
  ctx.strokeStyle = '#f6d47a'
  ctx.lineWidth = 10
  ctx.strokeRect(18, 18, 220, 220)
  ctx.fillStyle = '#ffe9a4'
  ctx.font = 'bold 138px "Noto Serif TC", "Microsoft JhengHei", serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('福', 128, 134)
  const tex = new THREE.CanvasTexture(cv)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

/** 建立加寬卷雲紋眉心金色祥雲浮雕幾何 */
function createForeheadCloudReliefGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape()
  shape.moveTo(-0.056, -0.010)
  shape.bezierCurveTo(-0.062, 0.014, -0.036, 0.026, -0.018, 0.014)
  shape.bezierCurveTo(-0.012, 0.038, 0.012, 0.038, 0.018, 0.014)
  shape.bezierCurveTo(0.036, 0.026, 0.062, 0.014, 0.056, -0.010)
  shape.bezierCurveTo(0.044, -0.024, 0.022, -0.016, 0, -0.020)
  shape.bezierCurveTo(-0.022, -0.016, -0.044, -0.024, -0.056, -0.010)
  shape.closePath()
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.008,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.0035,
    bevelSegments: 2,
  })
  geo.center()
  return geo
}

function createOrganicShibaEarGeometry(scale = 1): THREE.BufferGeometry {
  const shape = new THREE.Shape()
  shape.moveTo(-0.090 * scale, 0)
  shape.bezierCurveTo(-0.098 * scale, 0.088 * scale, -0.054 * scale, 0.190 * scale, -0.012 * scale, 0.228 * scale)
  shape.quadraticCurveTo(0, 0.242 * scale, 0.014 * scale, 0.226 * scale)
  shape.bezierCurveTo(0.056 * scale, 0.188 * scale, 0.094 * scale, 0.086 * scale, 0.088 * scale, 0)
  shape.quadraticCurveTo(0, -0.014 * scale, -0.090 * scale, 0)
  shape.closePath()

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.032 * scale,
    bevelEnabled: true,
    bevelThickness: 0.015 * scale,
    bevelSize: 0.013 * scale,
    bevelSegments: 3,
  })
  geo.translate(0, 0, -0.016 * scale)
  return geo
}

/** 建立流線曲面放樣毛束幾何（用於雙頰蓬鬆腮毛） */
function createCurvedFurTuftGeometry(
  curve: THREE.CatmullRomCurve3,
  segments: number,
  maxWidth: number,
  maxThickness: number,
): THREE.BufferGeometry {
  const radialSegs = 9
  const positions: number[] = []
  const indices: number[] = []
  const frames = curve.computeFrenetFrames(segments, false)
  const pts = curve.getPoints(segments)
  const tmp = new THREE.Vector3()
  const outNormal = new THREE.Vector3()
  const sideBinormal = new THREE.Vector3()

  for (let i = 0; i <= segments; i += 1) {
    const t = i / segments
    const p = pts[i]
    const tangent = frames.tangents[i]
    outNormal.copy(p).normalize()
    sideBinormal.crossVectors(tangent, outNormal).normalize()
    if (sideBinormal.lengthSq() < 0.001) sideBinormal.set(1, 0, 0)
    outNormal.crossVectors(sideBinormal, tangent).normalize()

    const profile = Math.pow(Math.sin(t * Math.PI), 0.68) * (1 - 0.22 * t)
    const w = Math.max(0.0014, maxWidth * profile)
    const th = Math.max(0.0014, maxThickness * profile)

    for (let j = 0; j <= radialSegs; j += 1) {
      const a = (j / radialSegs) * Math.PI * 2
      tmp.copy(p)
        .addScaledVector(sideBinormal, Math.cos(a) * w)
        .addScaledVector(outNormal, Math.sin(a) * th)
      positions.push(tmp.x, tmp.y, tmp.z)
    }
  }
  const stride = radialSegs + 1
  for (let i = 0; i < segments; i += 1) {
    for (let j = 0; j < radialSegs; j += 1) {
      const a = i * stride + j
      const b = a + 1
      const c = a + stride
      const d = c + 1
      indices.push(a, c, b, b, c, d)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

/** 建立重塑柴犬頭部幾何（上略窄、雙頰蓬鬆微展、下顎柔和收斂，消除光滑圓球感） */
function createShibaHeadGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.288, 44, 34)
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i += 1) {
    let x = pos.getX(i)
    let y = pos.getY(i)
    let z = pos.getZ(i)
    const yNorm = THREE.MathUtils.clamp(y / 0.288, -1, 1)
    // 上額略收窄，雙頰（yNorm ≈ -0.25）蓬鬆向外微展
    const crownTaper = yNorm > 0 ? 1 - yNorm * 0.08 : 1
    const cheekFlare = Math.exp(-Math.pow((yNorm + 0.24) / 0.34, 2)) * 0.14
    const jawTaper = yNorm < -0.5 ? 1 - (-yNorm - 0.5) * 0.14 : 1
    x *= (1.06 * crownTaper + cheekFlare) * jawTaper
    y *= 0.96
    z *= 1.02 + (yNorm < 0 ? 0.04 : -0.02)
    pos.setXYZ(i, x, y, z)
  }
  geo.computeVertexNormals()
  return geo
}

function createSoftStarGeometry(outerR: number, innerR: number, depth: number): THREE.BufferGeometry {
  const shape = new THREE.Shape()
  for (let i = 0; i < 10; i += 1) {
    const a = (i * Math.PI) / 5 + Math.PI / 2
    const r = i % 2 === 0 ? outerR : innerR
    const x = Math.cos(a) * r
    const y = Math.sin(a) * r
    if (i === 0) shape.moveTo(x, y)
    else shape.lineTo(x, y)
  }
  shape.closePath()
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: depth * 0.5,
    bevelSize: outerR * 0.14,
    bevelSegments: 2,
  })
  geo.center()
  return geo
}

function createHelicalGoldCollar(
  rx: number,
  rz: number,
  waves: number,
  tubeR: number,
  matA: THREE.Material,
  matB: THREE.Material,
): THREE.Group {
  const grp = new THREE.Group()
  grp.name = 'Gold_Braided_Collar'
  const steps = 108
  for (let s = 0; s < 2; s += 1) {
    const phase = s * Math.PI
    const pts: THREE.Vector3[] = []
    for (let i = 0; i < steps; i += 1) {
      const a = (i / steps) * Math.PI * 2
      const rOff = Math.sin(a * waves + phase) * 0.015
      const yOff = Math.cos(a * waves + phase) * 0.015
      pts.push(new THREE.Vector3(Math.cos(a) * (rx + rOff), yOff, Math.sin(a) * (rz + rOff)))
    }
    const curve = new THREE.CatmullRomCurve3(pts, true)
    grp.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 128, tubeR, 10, true), s === 0 ? matA : matB))
  }
  return grp
}

/** 建立「單條」大蓬鬆上卷尾（正面右後方可見明顯蓬鬆尾尖剪影，且避開背部「吉」字披風） */
function createSingleCurledTailGeometry(): THREE.BufferGeometry {
  const segs = 40
  const radialSegs = 16
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.0, 0.0, 0.0),
    new THREE.Vector3(0.05, 0.08, -0.15),
    new THREE.Vector3(0.14, 0.25, -0.24),
    new THREE.Vector3(0.24, 0.42, -0.16),
    new THREE.Vector3(0.27, 0.46, -0.05),
    new THREE.Vector3(0.24, 0.39, 0.01),
  ])
  const pts = curve.getPoints(segs)
  const frames = curve.computeFrenetFrames(segs, false)
  const positions: number[] = []
  const colors: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  const tmp = new THREE.Vector3()
  const goldCol = new THREE.Color('#f0bc6a')
  const creamCol = new THREE.Color('#fff6e4')
  const mixedCol = new THREE.Color()

  for (let i = 0; i <= segs; i += 1) {
    const t = i / segs
    const p = pts[i]
    const endCap = t > 0.89 ? Math.cos(((t - 0.89) / 0.11) * (Math.PI * 0.47)) : 1.0
    const radius = Math.max(0.005, 0.118 * Math.sin(Math.pow(t, 0.62) * Math.PI * 0.88 + 0.22) * endCap)
    const tipBlend = THREE.MathUtils.smoothstep(t, 0.60, 0.90)
    mixedCol.copy(goldCol).lerp(creamCol, tipBlend)

    const N = frames.normals[i]
    const B = frames.binormals[i]
    for (let j = 0; j <= radialSegs; j += 1) {
      const a = (j / radialSegs) * Math.PI * 2
      tmp.copy(p).addScaledVector(N, Math.cos(a) * radius).addScaledVector(B, Math.sin(a) * radius * 0.95)
      positions.push(tmp.x, tmp.y, tmp.z)
      colors.push(mixedCol.r, mixedCol.g, mixedCol.b)
      uvs.push(j / radialSegs, t)
    }
  }

  const stride = radialSegs + 1
  for (let i = 0; i < segs; i += 1) {
    for (let j = 0; j < radialSegs; j += 1) {
      const a = i * stride + j
      const b = a + 1
      const c = a + stride
      const d = c + 1
      indices.push(a, c, b, b, c, d)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

/** 建立結構級重構「招福靈犬（單尾招財版）」 */
export function createFortuneSpiritDog(): FortuneSpiritDogInstance {
  const root = new THREE.Group()
  root.name = 'fortune-spirit-dog'

  const textures: THREE.Texture[] = []
  const furPBR = getSpiritDogPBRMaps()
  const coinPBR = createZhaoCaiCoinPBR()
  const backJiPBR = createBackJiMantlePBR()
  const cordBump = createCordBumpTexture()
  const innerEarTex = createInnerEarGradientTexture()
  const fuPouchTex = createFuPouchTexture()
  textures.push(
    furPBR.colorMap,
    furPBR.bumpMap,
    furPBR.aoMap,
    coinPBR.colorMap,
    coinPBR.bumpMap,
    coinPBR.aoMap,
    backJiPBR.colorMap,
    backJiPBR.bumpMap,
    backJiPBR.aoMap,
    cordBump,
    innerEarTex,
    fuPouchTex,
  )

  const matFurGold = new THREE.MeshStandardMaterial({
    map: furPBR.colorMap,
    bumpMap: furPBR.bumpMap,
    bumpScale: 0.020,
    aoMap: furPBR.aoMap,
    aoMapIntensity: 0.48,
    emissive: new THREE.Color('#c88232'),
    emissiveIntensity: 0.14,
    roughness: 0.72,
    metalness: 0.02,
  })
  const matFurCream = new THREE.MeshStandardMaterial({
    color: '#fff4e0',
    bumpMap: furPBR.bumpMap,
    bumpScale: 0.010,
    emissive: new THREE.Color('#dfcaa8'),
    emissiveIntensity: 0.08,
    roughness: 0.86,
    metalness: 0.0,
  })
  const matFurTail = new THREE.MeshStandardMaterial({
    vertexColors: true,
    bumpMap: furPBR.bumpMap,
    bumpScale: 0.016,
    emissive: new THREE.Color('#c88232'),
    emissiveIntensity: 0.12,
    roughness: 0.78,
    metalness: 0.0,
  })
  const matInnerEar = new THREE.MeshStandardMaterial({
    map: innerEarTex,
    emissive: new THREE.Color('#d8a6a6'),
    emissiveIntensity: 0.14,
    roughness: 0.78,
  })
  const matNose = new THREE.MeshStandardMaterial({
    color: '#2b1e1a',
    roughness: 0.28,
    metalness: 0.08,
  })
  const matAmberIris = new THREE.MeshStandardMaterial({
    color: '#9c5218',
    emissive: new THREE.Color('#db8424'),
    emissiveIntensity: 0.34,
    roughness: 0.16,
  })
  const matPupil = new THREE.MeshStandardMaterial({ color: '#22140d', roughness: 0.15 })
  const matWhite = new THREE.MeshBasicMaterial({ color: '#ffffff' })
  const matBlush = new THREE.MeshBasicMaterial({ color: '#f8a09c', transparent: true, opacity: 0.46 })

  const matBellMetal = new THREE.MeshStandardMaterial({
    color: '#ffdf78',
    emissive: new THREE.Color('#d49c24'),
    emissiveIntensity: 0.26,
    metalness: 0.82,
    roughness: 0.20,
  })
  const matZhaoCaiCoin = new THREE.MeshStandardMaterial({
    map: coinPBR.colorMap,
    bumpMap: coinPBR.bumpMap,
    bumpScale: 0.026,
    aoMap: coinPBR.aoMap,
    aoMapIntensity: 0.40,
    emissive: new THREE.Color('#cfa032'),
    emissiveIntensity: 0.24,
    metalness: 0.80,
    roughness: 0.22,
  })
  const matGoldRopeA = new THREE.MeshStandardMaterial({
    color: '#f7d16c',
    bumpMap: cordBump,
    bumpScale: 0.014,
    emissive: new THREE.Color('#d49e32'),
    emissiveIntensity: 0.30,
    roughness: 0.35,
    metalness: 0.40,
  })
  const matGoldRopeB = new THREE.MeshStandardMaterial({
    color: '#dfaa3e',
    bumpMap: cordBump,
    bumpScale: 0.014,
    emissive: new THREE.Color('#ba8222'),
    emissiveIntensity: 0.24,
    roughness: 0.39,
    metalness: 0.36,
  })
  const matRedKnot = new THREE.MeshStandardMaterial({
    color: '#d42e26',
    emissive: new THREE.Color('#9e1b16'),
    emissiveIntensity: 0.22,
    roughness: 0.48,
  })
  const matBlueStar = new THREE.MeshStandardMaterial({
    color: '#9ad4ff',
    emissive: new THREE.Color('#78c0ff'),
    emissiveIntensity: 0.52,
    roughness: 0.34,
  })
  const matBackMantle = new THREE.MeshStandardMaterial({
    map: backJiPBR.colorMap,
    bumpMap: backJiPBR.bumpMap,
    bumpScale: 0.024,
    aoMap: backJiPBR.aoMap,
    aoMapIntensity: 0.55,
    emissive: new THREE.Color('#8e261f'),
    emissiveIntensity: 0.22,
    roughness: 0.50,
    metalness: 0.14,
    side: THREE.DoubleSide,
  })
  const matFuPouch = new THREE.MeshStandardMaterial({
    map: fuPouchTex,
    emissive: new THREE.Color('#82201b'),
    emissiveIntensity: 0.18,
    roughness: 0.58,
  })

  const bodyPivot = new THREE.Group()
  bodyPivot.name = 'Dog_Body_Pivot'
  root.add(bodyPivot)

  // 1. 高細分（64 邊）曲面軀幹：寬肩、厚胸、穩重飽滿端坐曲線（消除低面數折角）
  const torsoPts = [
    new THREE.Vector2(0.01, 0.075),
    new THREE.Vector2(0.245, 0.095),
    new THREE.Vector2(0.302, 0.19),
    new THREE.Vector2(0.295, 0.30),
    new THREE.Vector2(0.270, 0.42),
    new THREE.Vector2(0.280, 0.54),
    new THREE.Vector2(0.265, 0.65),
    new THREE.Vector2(0.220, 0.74),
    new THREE.Vector2(0.155, 0.80),
  ]
  const torsoGeo = new THREE.LatheGeometry(torsoPts, 64, Math.PI, Math.PI * 2)
  const tPos = torsoGeo.attributes.position
  for (let i = 0; i < tPos.count; i += 1) {
    const x = tPos.getX(i)
    const y = tPos.getY(i)
    const z = tPos.getZ(i)
    const hNorm = THREE.MathUtils.clamp((y - 0.095) / 0.705, 0, 1)
    const zStretch = 1.12
    const chestPush = Math.sin(hNorm * Math.PI) * 0.038
    const hipBack = (1 - hNorm) * -0.025
    tPos.setXYZ(i, x * 1.02, y, z * zStretch + chestPush + hipBack)
  }
  torsoGeo.computeVertexNormals()
  torsoGeo.setAttribute('uv1', torsoGeo.attributes.uv)
  torsoGeo.setAttribute('uv2', torsoGeo.attributes.uv)
  const torso = new THREE.Mesh(torsoGeo, matFurGold)
  torso.name = 'Dog_Torso'
  bodyPivot.add(torso)

  // 柔和絨毛邊緣的乳白色心形胸腹毛區（平順向下收斂至下腹，消除金幣後方色塊接縫）
  const chestBibPts = [
    new THREE.Vector2(0.004, -0.320),
    new THREE.Vector2(0.095, -0.250),
    new THREE.Vector2(0.155, -0.100),
    new THREE.Vector2(0.184, 0.045),
    new THREE.Vector2(0.162, 0.145),
    new THREE.Vector2(0.098, 0.195),
    new THREE.Vector2(0.004, 0.215),
  ]
  const chestBibGeo = new THREE.LatheGeometry(chestBibPts, 36, Math.PI, Math.PI * 2)
  const chestFluff = new THREE.Mesh(chestBibGeo, matFurCream)
  chestFluff.name = 'Chest_Cream_Bib'
  chestFluff.scale.set(0.98, 1.0, 0.56)
  chestFluff.position.set(0, 0.525, 0.244)
  bodyPivot.add(chestFluff)

  for (const side of [-1, 1] as const) {
    const chestTuft = new THREE.Mesh(new THREE.SphereGeometry(0.080, 16, 12), matFurCream)
    chestTuft.scale.set(0.95, 1.15, 0.52)
    chestTuft.position.set(side * 0.088, 0.610, 0.252)
    chestTuft.rotation.z = side * -0.26
    bodyPivot.add(chestTuft)
  }

  // 飽滿盤坐後大腿弧線＋後腳三趾乳白爪掌（穩固貼地 y = 0）
  for (const side of [-1, 1] as const) {
    const haunch = new THREE.Mesh(new THREE.SphereGeometry(0.165, 28, 20), matFurGold)
    haunch.scale.set(0.92, 1.08, 1.24)
    haunch.position.set(side * 0.235, 0.225, -0.045)
    haunch.rotation.set(0.15, side * -0.18, 0)
    bodyPivot.add(haunch)
  }

  const makeHindLeg = (name: string): THREE.Group => {
    const leg = new THREE.Group()
    leg.name = name
    const limbPts = [
      new THREE.Vector2(0.064, 0.02),
      new THREE.Vector2(0.058, -0.05),
      new THREE.Vector2(0.048, -0.12),
      new THREE.Vector2(0.024, -0.175),
    ]
    leg.add(new THREE.Mesh(new THREE.LatheGeometry(limbPts, 20), matFurGold))

    const pawGroup = new THREE.Group()
    pawGroup.position.set(0, -0.178, 0.015)
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.058, 14, 12), matFurCream)
    palm.scale.set(1.02, 0.68, 1.16)
    pawGroup.add(palm)
    for (const toeIdx of [-1, 0, 1] as const) {
      const toe = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), matFurCream)
      toe.scale.set(0.88, 0.72, 1.25)
      toe.position.set(toeIdx * 0.025, -0.008, 0.046 - Math.abs(toeIdx) * 0.006)
      pawGroup.add(toe)
    }
    leg.add(pawGroup)
    return leg
  }

  const legBL = makeHindLeg('Leg_BL')
  legBL.position.set(-0.225, 0.20, -0.095)
  const legBR = makeHindLeg('Leg_BR')
  legBR.position.set(0.225, 0.20, -0.095)
  bodyPivot.add(legBL, legBR)

  // 背部 1024px 「吉」字祥雲編織浮雕背飾
  const backMantleGeo = new THREE.SphereGeometry(0.295, 32, 20, Math.PI * 1.18, Math.PI * 0.64, Math.PI * 0.19, Math.PI * 0.53)
  backMantleGeo.setAttribute('uv1', backMantleGeo.attributes.uv)
  backMantleGeo.setAttribute('uv2', backMantleGeo.attributes.uv)
  const backMantle = new THREE.Mesh(backMantleGeo, matBackMantle)
  backMantle.name = 'Back_Ji_Emblem'
  backMantle.scale.set(0.98, 1.12, 1.12)
  backMantle.position.set(0, 0.430, -0.025)
  bodyPivot.add(backMantle)

  // 2. 雙前爪抬起捧「招財」大金幣（取消垂地直筒前腿，改為寬肩向前彎曲抬起合抱金幣）
  const prayerPawsPivot = new THREE.Group()
  prayerPawsPivot.name = 'prayerPawsPivot'
  prayerPawsPivot.position.set(0, 0.56, 0.08)
  bodyPivot.add(prayerPawsPivot)

  const makeCurvedFrontArm = (side: -1 | 1): THREE.Group => {
    const armGrp = new THREE.Group()
    armGrp.name = side < 0 ? 'Arm_Left' : 'Arm_Right'

    // 流線彎曲抬起前臂（起點柔和融入肩側，無突出球狀關節，雙爪托住金幣兩側下緣）
    const armCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.190, 0.035, -0.025),
      new THREE.Vector3(side * 0.232, -0.070, 0.085),
      new THREE.Vector3(side * 0.182, -0.195, 0.205),
      new THREE.Vector3(side * 0.118, -0.258, 0.275),
    ])
    const armTube = new THREE.Mesh(new THREE.TubeGeometry(armCurve, 24, 0.058, 16, false), matFurGold)
    armGrp.add(armTube)

    // 乳白蓬鬆腕毛＋托幣爪掌＋柔順三趾（自然托住金幣兩側下緣）
    const paw = new THREE.Group()
    paw.position.set(side * 0.105, -0.268, 0.285)
    paw.rotation.set(-0.22, side * -0.34, side * 0.58)

    const wristCuff = new THREE.Mesh(new THREE.SphereGeometry(0.052, 14, 12), matFurCream)
    wristCuff.scale.set(0.96, 0.85, 0.96)
    wristCuff.position.set(0, -0.015, -0.022)
    paw.add(wristCuff)

    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.056, 14, 12), matFurCream)
    palm.scale.set(1.06, 0.72, 1.14)
    paw.add(palm)

    for (const toeIdx of [-1, 0, 1] as const) {
      const toe = new THREE.Mesh(new THREE.CapsuleGeometry(0.015, 0.024, 6, 10), matFurCream)
      toe.rotation.x = Math.PI / 2 - 0.18
      toe.position.set(toeIdx * 0.022, 0.008, 0.044 - Math.abs(toeIdx) * 0.005)
      paw.add(toe)
    }
    armGrp.add(paw)
    return armGrp
  }

  const armL = makeCurvedFrontArm(-1)
  const armR = makeCurvedFrontArm(1)
  prayerPawsPivot.add(armL, armR)

  // 立體浮雕金色「招財」大錢幣（正面採用平面 CircleGeometry 確保「招」「財」正立無旋轉）
  const coinGroup = new THREE.Group()
  coinGroup.name = 'Fortune_Coin_Prop'
  coinGroup.position.set(0, -0.185, 0.286)
  coinGroup.rotation.x = -0.16

  const coinBody = new THREE.Mesh(new THREE.CylinderGeometry(0.144, 0.144, 0.028, 48), matBellMetal)
  coinBody.rotation.x = Math.PI / 2
  const coinFaceGeo = new THREE.CircleGeometry(0.143, 48)
  coinFaceGeo.setAttribute('uv1', coinFaceGeo.attributes.uv)
  coinFaceGeo.setAttribute('uv2', coinFaceGeo.attributes.uv)
  const coinDisc = new THREE.Mesh(coinFaceGeo, matZhaoCaiCoin)
  coinDisc.position.z = 0.0155
  const coinDiscBack = new THREE.Mesh(coinFaceGeo, matZhaoCaiCoin)
  coinDiscBack.rotation.y = Math.PI
  coinDiscBack.position.z = -0.0155
  const coinRim = new THREE.Mesh(new THREE.TorusGeometry(0.144, 0.014, 12, 48), matBellMetal)
  coinGroup.add(coinBody, coinDisc, coinDiscBack, coinRim)
  prayerPawsPivot.add(coinGroup)

  // 3. 嚴格單條大蓬鬆上卷尾＋星幣微飾（正面右後方可見清晰尾尖剪影）
  const tailPivot = new THREE.Group()
  tailPivot.name = 'Single_Curled_Tail'
  tailPivot.position.set(0.04, 0.20, -0.27)
  const tailMesh = new THREE.Mesh(createSingleCurledTailGeometry(), matFurTail)
  tailPivot.add(tailMesh)

  const tailCoin = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.009, 18), matBellMetal)
  tailCoin.rotation.x = Math.PI / 2
  tailCoin.position.set(0.27, 0.45, -0.05)
  tailPivot.add(tailCoin)

  const tailStarGold = new THREE.Mesh(createSoftStarGeometry(0.028, 0.013, 0.009), matBellMetal)
  tailStarGold.position.set(0.08, 0.34, -0.19)
  tailPivot.add(tailStarGold)

  const tailStarBlue = new THREE.Mesh(createSoftStarGeometry(0.026, 0.012, 0.009), matBlueStar)
  tailStarBlue.position.set(0.21, 0.26, -0.22)
  tailPivot.add(tailStarBlue)

  bodyPivot.add(tailPivot)

  // 4. 加厚 30% 編織金繩＋1.6 倍大金鈴鐺＋立體紅色雙耳中國結與雙流蘇＋後頸「福」字錦囊
  const collarPivot = new THREE.Group()
  collarPivot.position.set(0, 0.745, 0.058)
  collarPivot.rotation.x = 0.16
  bodyPivot.add(collarPivot)

  collarPivot.add(createHelicalGoldCollar(0.222, 0.232, 12, 0.0225, matGoldRopeA, matGoldRopeB))

  const bellPivot = new THREE.Group()
  bellPivot.name = 'Bell_Tassel_Pivot'
  bellPivot.position.set(0, -0.015, 0.248)

  // 立體飽滿紅色雙耳中國結
  const knotCore = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.044, 0.028), matRedKnot)
  knotCore.rotation.z = Math.PI / 4
  knotCore.position.set(0, 0.044, 0.008)
  const knotEarL = new THREE.Mesh(new THREE.TorusGeometry(0.030, 0.0095, 10, 16), matRedKnot)
  knotEarL.position.set(-0.044, 0.048, 0.006)
  const knotEarR = new THREE.Mesh(new THREE.TorusGeometry(0.030, 0.0095, 10, 16), matRedKnot)
  knotEarR.position.set(0.044, 0.048, 0.006)
  bellPivot.add(knotCore, knotEarL, knotEarR)

  // 1.6 倍高光大金鈴鐺＋中央凹槽＋清晰底口
  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.082, 24, 18), matBellMetal)
  bell.position.y = -0.036
  const bellGroove = new THREE.Mesh(new THREE.TorusGeometry(0.081, 0.0085, 10, 28), matGoldRopeB)
  bellGroove.rotation.x = Math.PI / 2
  bellGroove.position.y = -0.036
  const bellMouth = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.026, 0.020, 12), matNose)
  bellMouth.position.set(0, -0.108, 0.018)
  bellPivot.add(bell, bellGroove, bellMouth)

  // 雙條紅色垂墜流蘇
  for (const side of [-1, 1] as const) {
    const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.020, 0.105, 12), matRedKnot)
    tassel.position.set(side * 0.034, -0.150, 0.006)
    tassel.rotation.z = side * 0.15
    bellPivot.add(tassel)
  }
  collarPivot.add(bellPivot)

  const fuPouch = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.098, 0.036), matFuPouch)
  fuPouch.name = 'Fu_Pouch'
  fuPouch.position.set(0.195, -0.045, -0.135)
  fuPouch.rotation.set(0.18, 2.35, -0.15)
  collarPivot.add(fuPouch)

  // 5. 頭部輪廓與蓬鬆腮毛重塑（上略窄、雙頰蓬鬆外展柴犬臉型）
  const headPivot = new THREE.Group()
  headPivot.name = 'Head_Group'
  headPivot.position.set(0, 1.035, 0.075)
  bodyPivot.add(headPivot)

  const skull = new THREE.Mesh(createShibaHeadGeometry(), matFurGold)
  headPivot.add(skull)

  // 乳白下半臉過渡
  const lowerFace = new THREE.Mesh(new THREE.SphereGeometry(0.246, 26, 18), matFurCream)
  lowerFace.scale.set(1.16, 0.72, 0.94)
  lowerFace.position.set(0, -0.082, 0.072)
  headPivot.add(lowerFace)

  // 上窄下圓立體吻部＋圓潤下巴
  const muzzlePts = [
    new THREE.Vector2(0.002, -0.064),
    new THREE.Vector2(0.074, -0.056),
    new THREE.Vector2(0.106, -0.022),
    new THREE.Vector2(0.098, 0.022),
    new THREE.Vector2(0.062, 0.052),
    new THREE.Vector2(0.002, 0.064),
  ]
  const muzzleGeo = new THREE.LatheGeometry(muzzlePts, 24, Math.PI, Math.PI * 2)
  const muzzle = new THREE.Mesh(muzzleGeo, matFurCream)
  muzzle.name = 'Shiba_Muzzle'
  muzzle.scale.set(1.12, 0.88, 1.06)
  muzzle.position.set(0, -0.066, 0.222)
  headPivot.add(muzzle)

  const chin = new THREE.Mesh(new THREE.SphereGeometry(0.066, 16, 12), matFurCream)
  chin.scale.set(1.08, 0.62, 0.92)
  chin.position.set(0, -0.116, 0.230)
  headPivot.add(chin)

  // 左右臉頰兩層蓬鬆外展腮毛（柔和貼合臉部輪廓，毛流細膩不零碎）
  for (const side of [-1, 1] as const) {
    const cheekUpper = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.215, -0.022, 0.142),
      new THREE.Vector3(side * 0.288, -0.052, 0.086),
      new THREE.Vector3(side * 0.308, -0.078, 0.018),
    ])
    headPivot.add(new THREE.Mesh(createCurvedFurTuftGeometry(cheekUpper, 18, 0.034, 0.021), matFurCream))

    const cheekLower = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.212, -0.060, 0.148),
      new THREE.Vector3(side * 0.280, -0.092, 0.090),
      new THREE.Vector3(side * 0.298, -0.118, 0.022),
    ])
    headPivot.add(new THREE.Mesh(createCurvedFurTuftGeometry(cheekLower, 18, 0.030, 0.018), matFurGold))
  }

  // 有機外弧立體柴犬耳（圓潤耳尖＋淡粉米白漸層內耳）
  const outerEarGeo = createOrganicShibaEarGeometry(1.02)
  const innerEarGeo = createOrganicShibaEarGeometry(0.65)
  const makeEar = (side: -1 | 1): THREE.Group => {
    const earGrp = new THREE.Group()
    earGrp.name = side < 0 ? 'Ear_Left' : 'Ear_Right'
    earGrp.position.set(side * 0.205, 0.205, -0.01)
    earGrp.rotation.set(0.14, side * -0.22, side * -0.34)
    const outer = new THREE.Mesh(outerEarGeo, matFurGold)
    const inner = new THREE.Mesh(innerEarGeo, matInnerEar)
    inner.position.set(0, 0.025, 0.018)
    earGrp.add(outer, inner)
    return earGrp
  }
  const earL = makeEar(-1)
  const earR = makeEar(1)
  headPivot.add(earL, earR)

  // 加寬眉心卷雲金色祥雲浮雕
  const foreheadCloud = new THREE.Mesh(createForeheadCloudReliefGeometry(), matBellMetal)
  foreheadCloud.name = 'Forehead_Cloud_Mark'
  foreheadCloud.position.set(0, 0.105, 0.285)
  foreheadCloud.rotation.x = -0.22
  headPivot.add(foreheadCloud)

  // 柴犬招牌圓豆乳白眉毛
  for (const side of [-1, 1] as const) {
    const browDot = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 10), matFurCream)
    browDot.scale.set(1.25, 0.85, 0.45)
    browDot.position.set(side * 0.112, 0.082, 0.270)
    headPivot.add(browDot)
  }

  // 雙態五官：琥珀雙高光眼眸＋立體眼眶弧線 / 拜拜彎月閉眼微笑
  const eyesOpenGroup = new THREE.Group()
  eyesOpenGroup.name = 'Eyes_Open'
  const eyesPrayGroup = new THREE.Group()
  eyesPrayGroup.name = 'Eyes_Pray'
  eyesPrayGroup.visible = false

  for (const side of [-1, 1] as const) {
    const rimCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.095, 0.028, 0.278),
      new THREE.Vector3(side * 0.132, 0.044, 0.274),
      new THREE.Vector3(side * 0.168, 0.026, 0.256),
    ])
    eyesOpenGroup.add(new THREE.Mesh(new THREE.TubeGeometry(rimCurve, 12, 0.0058, 6, false), matNose))

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.045, 18, 14), matAmberIris)
    iris.scale.set(0.95, 1.08, 0.55)
    iris.position.set(side * 0.132, 0.008, 0.268)
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.026, 14, 12), matPupil)
    pupil.scale.set(0.95, 1.05, 0.52)
    pupil.position.set(side * 0.132, 0.010, 0.281)
    const hi1 = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), matWhite)
    hi1.position.set(side * 0.122, 0.024, 0.292)
    const hi2 = new THREE.Mesh(new THREE.SphereGeometry(0.006, 8, 6), matWhite)
    hi2.position.set(side * 0.144, -0.005, 0.292)
    eyesOpenGroup.add(iris, pupil, hi1, hi2)

    const arcCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.088, 0.006, 0.278),
      new THREE.Vector3(side * 0.132, 0.028, 0.276),
      new THREE.Vector3(side * 0.175, 0.004, 0.254),
    ])
    eyesPrayGroup.add(new THREE.Mesh(new THREE.TubeGeometry(arcCurve, 14, 0.0084, 8, false), matNose))

    const blush = new THREE.Mesh(new THREE.SphereGeometry(0.048, 14, 10), matBlush)
    blush.scale.set(1.25, 0.68, 0.30)
    blush.position.set(side * 0.195, -0.048, 0.242)
    blush.rotation.y = side * 0.45
    headPivot.add(blush)
  }
  headPivot.add(eyesOpenGroup, eyesPrayGroup)

  // 立體鼻頭與溫潤「ω」微笑嘴線
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.034, 16, 12), matNose)
  nose.scale.set(1.18, 0.84, 0.86)
  nose.position.set(0, -0.032, 0.336)
  headPivot.add(nose)

  const philtrum = new THREE.Mesh(new THREE.CylinderGeometry(0.0044, 0.0044, 0.032, 6), matNose)
  philtrum.position.set(0, -0.056, 0.330)
  headPivot.add(philtrum)

  const omegaCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.054, -0.064, 0.308),
    new THREE.Vector3(-0.028, -0.086, 0.323),
    new THREE.Vector3(0.0, -0.072, 0.328),
    new THREE.Vector3(0.028, -0.086, 0.323),
    new THREE.Vector3(0.054, -0.064, 0.308),
  ])
  headPivot.add(new THREE.Mesh(new THREE.TubeGeometry(omegaCurve, 20, 0.0046, 6, false), matNose))

  // 局部柔光補光＋祈願金色光暈
  const prayGlowLight = new THREE.PointLight('#ffe5a4', 0.24, 2.3, 1.8)
  prayGlowLight.position.set(0, 0.80, 0.58)
  bodyPivot.add(prayGlowLight)

  const prayHaloMat = new THREE.MeshBasicMaterial({
    color: '#ffd875',
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide,
    depthWrite: false,
  })
  const prayHalo = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.56, 36), prayHaloMat)
  prayHalo.rotation.x = -Math.PI / 2
  prayHalo.position.y = 0.015
  root.add(prayHalo)

  // 6. 外圍安全半徑 8 顆金色與星藍星塵微粒
  const particleParent = new THREE.Group()
  particleParent.name = 'Floating_Particles'
  root.add(particleParent)
  const particles: FloatingSparkItem[] = []
  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * Math.PI * 2 + 0.35
    const radius = 0.68 + (i % 3) * 0.075
    const py = 0.22 + ((i * 0.19) % 0.72)
    const pr = 0.014 + (i % 3) * 0.0035
    const pMat = i % 3 === 0 ? matBellMetal : i % 3 === 1 ? matWhite : matBlueStar
    const pMesh = new THREE.Mesh(new THREE.SphereGeometry(pr, 8, 6), pMat)
    const basePos = new THREE.Vector3(Math.cos(angle) * radius, py, Math.sin(angle) * radius)
    pMesh.position.copy(basePos)
    particleParent.add(pMesh)
    particles.push({
      mesh: pMesh,
      basePos,
      speed: 1.2 + (i % 4) * 0.25,
      phase: i * 0.85,
      amp: 0.032 + (i % 3) * 0.010,
    })
  }

  root.traverse(obj => {
    if (obj instanceof THREE.Mesh && obj !== prayHalo) {
      obj.castShadow = obj === torso || obj === skull || obj === tailMesh
      obj.receiveShadow = obj === torso
    }
  })

  let walkBlend = 0
  let prayBlend = 0
  let prayTimer = 0
  let gaitPhase = 0
  let currentState: SpiritDogState = 'idle'

  return {
    root,
    getState: () => currentState,
    triggerPray(durationSeconds = 2.6) {
      prayTimer = Math.max(prayTimer, durationSeconds)
    },
    update(dt: number, time: number, speed: number, reducedMotion: boolean, bow = 0) {
      const motion = reducedMotion ? 0.35 : 1
      if (prayTimer > 0) {
        prayTimer = Math.max(0, prayTimer - dt)
      }

      const isPraying = bow > 0.01 || prayTimer > 0.01
      const targetWalk = isPraying ? 0 : THREE.MathUtils.clamp(speed / 2.6, 0, 1)
      const targetPray = isPraying ? 1 : 0

      walkBlend = THREE.MathUtils.damp(walkBlend, targetWalk, 10, dt)
      prayBlend = THREE.MathUtils.damp(prayBlend, targetPray, 9, dt)
      gaitPhase += dt * (5.2 + speed * 3.4)

      currentState = prayBlend > 0.35 ? 'pray' : walkBlend > 0.15 ? 'walk' : 'idle'

      const showClosedEyes = prayBlend > 0.35
      eyesOpenGroup.visible = !showClosedEyes
      eyesPrayGroup.visible = showClosedEyes

      const breathe = Math.sin(time * 2.2) * 0.014 * (1 - walkBlend) * motion
      const trotHop = Math.abs(Math.sin(gaitPhase)) * 0.048 * walkBlend * motion
      const prayCycle = isPraying ? Math.sin(time * 5.2) * 0.5 + 0.5 : 0
      const prayBowAngle = (reducedMotion ? 0.14 : 0.24) * prayCycle * prayBlend

      bodyPivot.position.y = trotHop + Math.max(0, Math.sin(time * 2.0) * 0.008 * (1 - walkBlend) * motion)
      bodyPivot.rotation.x = THREE.MathUtils.lerp(0.0, 0.20, walkBlend) + prayBowAngle * 0.42
      bodyPivot.rotation.z = Math.sin(gaitPhase * 0.5) * 0.042 * walkBlend * motion
      bodyPivot.scale.set(1, 1 + breathe, 1)

      headPivot.rotation.x =
        -0.12 * walkBlend +
        prayBowAngle * 0.70 +
        Math.sin(time * 2.0 - 0.25) * 0.024 * (1 - walkBlend) * motion

      earL.rotation.z = 0.34 + Math.sin(time * 2.6) * 0.05 * motion + 0.08 * walkBlend
      earR.rotation.z = -0.34 - Math.sin(time * 2.6 + 0.4) * 0.05 * motion - 0.08 * walkBlend

      const tailFreq = THREE.MathUtils.lerp(3.2, 8.5, walkBlend)
      const tailAmp = THREE.MathUtils.lerp(0.14, 0.34, walkBlend) * motion
      tailPivot.rotation.z = Math.sin(time * tailFreq - 0.3) * tailAmp

      bellPivot.rotation.z = Math.sin(time * 2.8) * 0.07 * motion + Math.sin(gaitPhase) * 0.18 * walkBlend

      const stride = Math.sin(gaitPhase) * 0.55 * walkBlend * motion
      legBL.rotation.x = THREE.MathUtils.lerp(-0.36, stride, walkBlend)
      legBR.rotation.x = THREE.MathUtils.lerp(-0.36, -stride, walkBlend)

      // 雙前臂捧「招財」大金幣微動；祈願拜拜時收起金幣並雙爪合十高舉微傾
      prayerPawsPivot.rotation.x =
        THREE.MathUtils.lerp(Math.sin(time * 2.1 - 0.15) * 0.028 * motion, -0.46, prayBlend) + prayBowAngle * 0.45
      armL.position.set(THREE.MathUtils.lerp(0, 0.065, prayBlend), THREE.MathUtils.lerp(0, 0.06, prayBlend), 0)
      armR.position.set(THREE.MathUtils.lerp(0, -0.065, prayBlend), THREE.MathUtils.lerp(0, 0.06, prayBlend), 0)
      armL.rotation.y = THREE.MathUtils.lerp(0, -0.24, prayBlend)
      armR.rotation.y = THREE.MathUtils.lerp(0, 0.24, prayBlend)

      const coinScale = Math.max(0.01, 1 - prayBlend * 1.35)
      coinGroup.visible = coinScale > 0.08
      coinGroup.scale.setScalar(coinScale)
      coinGroup.rotation.z = Math.sin(time * 1.8) * 0.03 * (1 - prayBlend) * motion

      prayGlowLight.intensity = 0.24 + Math.sin(time * 2.6) * 0.04 * motion + 0.48 * prayBlend
      prayHaloMat.opacity = prayBlend * (0.45 + Math.sin(time * 5.0) * 0.12)
      prayHalo.scale.setScalar(1 + prayBlend * 0.12 + Math.sin(time * 4.0) * 0.04 * prayBlend)

      const orbitAngle = time * 0.28 * motion
      particleParent.rotation.y = orbitAngle
      const cosA = Math.cos(orbitAngle)
      const sinA = Math.sin(orbitAngle)
      for (const p of particles) {
        const py = p.basePos.y + Math.sin(time * p.speed + p.phase) * p.amp * motion
        p.mesh.position.y = py
        const lx = p.basePos.x * cosA + p.basePos.z * sinA
        const lz = -p.basePos.x * sinA + p.basePos.z * cosA
        p.mesh.visible = !(lz > 0.18 && Math.abs(lx) < 0.52 && py > 0.40)
      }
    },
    dispose() {
      const disposedGeo = new Set<THREE.BufferGeometry>()
      const disposedMat = new Set<THREE.Material>()
      root.traverse(obj => {
        if (obj instanceof THREE.Mesh) {
          if (obj.geometry && !disposedGeo.has(obj.geometry)) {
            obj.geometry.dispose()
            disposedGeo.add(obj.geometry)
          }
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
          for (const m of mats) {
            if (m && !disposedMat.has(m)) {
              m.dispose()
              disposedMat.add(m)
            }
          }
        }
      })
      for (const tex of textures) tex.dispose()
      textures.length = 0
    },
  }
}
