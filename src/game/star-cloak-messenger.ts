import * as THREE from 'three'

/**
 * 獨立角色模組：「星光斗篷使者（粉紅系盲盒公仔版）」
 * - 介面：create() / update() / triggerInteract() / dispose()
 * - 視覺：櫻花粉⇄玫瑰粉⇄淺蜜桃粉 1024px PBR 漸層星月斗篷與包覆式兜帽、暖金與珍珠白星紋、
 *   草莓牛奶粉流線瀏海與連續螺旋雙麻花辮、暖杏白金紋內袍與寬袖無縫銜接水滴合十雙手捧三柱纖細線香、
 *   柔和暖金微光與嫋嫋輕煙、淡粉／暖白／暖金外圍安全半徑星光粒子。
 * - 原點對齊：底部貼齊 y = 0。
 */

interface StarlightCloakPBRMaps {
  colorMap: THREE.CanvasTexture
  bumpMap: THREE.CanvasTexture
  aoMap: THREE.CanvasTexture
}

interface FloatingParticleItem {
  mesh: THREE.Mesh
  basePos: THREE.Vector3
  speed: number
  phase: number
  amp: number
}

interface IncenseSmokePuff {
  mesh: THREE.Mesh
  mat: THREE.MeshBasicMaterial
  phase: number
  speed: number
  driftX: number
  driftZ: number
}

export interface StarCloakMessengerInstance {
  readonly root: THREE.Group
  update(dt: number, time: number, speed: number, reducedMotion: boolean, bow?: number): void
  triggerInteract(): void
  dispose(): void
}

/** 繪製高解析 1024×1024 粉紅系星光斗篷三重 PBR 貼圖（櫻花粉⇄玫瑰粉⇄蜜桃粉漸層＋暖金／珍珠白星月＋Bump/AO 褶皺） */
function createPinkCloakPBRMaps(): StarlightCloakPBRMaps {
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

  // 櫻花粉 (#f6c6d8) -> 柔粉紫玫瑰 (#e9a8c4) -> 淺蜜桃粉 (#ffdbe8) -> 溫柔玫瑰粉 (#e099b8)
  const grad = cCtx.createLinearGradient(0, 0, S * 0.42, S)
  grad.addColorStop(0.0, '#f6c6d8')
  grad.addColorStop(0.36, '#e9a8c4')
  grad.addColorStop(0.72, '#f2b8cf')
  grad.addColorStop(1.0, '#df96b6')
  cCtx.fillStyle = grad
  cCtx.fillRect(0, 0, S, S)

  // 柔和蜜桃粉與櫻花霧星雲光暈斑塊
  const nebulae = [
    { x: 220, y: 260, r: 240, c: 'rgba(255, 224, 236, 0.38)' },
    { x: 740, y: 420, r: 280, c: 'rgba(255, 219, 232, 0.34)' },
    { x: 480, y: 760, r: 300, c: 'rgba(233, 168, 196, 0.34)' },
  ]
  for (const nb of nebulae) {
    const rg = cCtx.createRadialGradient(nb.x, nb.y, 20, nb.x, nb.y, nb.r)
    rg.addColorStop(0, nb.c)
    rg.addColorStop(1, 'rgba(255,255,255,0)')
    cCtx.fillStyle = rg
    cCtx.fillRect(0, 0, S, S)
  }

  bCtx.fillStyle = '#808080'
  bCtx.fillRect(0, 0, S, S)
  aCtx.fillStyle = '#ffffff'
  aCtx.fillRect(0, 0, S, S)

  // 同步 8 瓣垂墜波浪褶皺（Bump 脊谷 + AO 凹槽）
  for (let x = 0; x < S; x += 2) {
    const u = (x / S) * Math.PI * 2
    const fold = Math.cos(u * 8) + Math.sin(u * 4 + 0.5) * 0.2
    const norm = THREE.MathUtils.clamp(fold / 1.2, -1, 1)

    const bVal = Math.round(128 + norm * 52)
    const bvGrad = bCtx.createLinearGradient(0, 180, 0, S)
    bvGrad.addColorStop(0, 'rgba(128,128,128,0)')
    bvGrad.addColorStop(0.4, `rgba(${bVal},${bVal},${bVal},0.75)`)
    bvGrad.addColorStop(1, `rgba(${bVal},${bVal},${bVal},1)`)
    bCtx.fillStyle = bvGrad
    bCtx.fillRect(x, 180, 2, S - 180)

    if (norm < 0) {
      const aoAlpha = -norm * 0.36
      const avGrad = aCtx.createLinearGradient(0, 180, 0, S)
      avGrad.addColorStop(0, 'rgba(92,56,74,0)')
      avGrad.addColorStop(0.45, `rgba(92,56,74,${aoAlpha * 0.7})`)
      avGrad.addColorStop(1, `rgba(92,56,74,${aoAlpha})`)
      aCtx.fillStyle = avGrad
      aCtx.fillRect(x, 180, 2, S - 180)
    }
  }

  // 下緣柔和奶油粉與暖金細滾邊
  cCtx.strokeStyle = '#fff0f4'
  cCtx.lineWidth = 14
  cCtx.beginPath()
  cCtx.moveTo(0, S - 16)
  cCtx.lineTo(S, S - 16)
  cCtx.stroke()

  cCtx.strokeStyle = 'rgba(248, 213, 126, 0.94)'
  cCtx.lineWidth = 4.2
  cCtx.beginPath()
  cCtx.moveTo(0, S - 30)
  cCtx.lineTo(S, S - 30)
  cCtx.stroke()

  bCtx.strokeStyle = '#ececec'
  bCtx.lineWidth = 14
  bCtx.beginPath()
  bCtx.moveTo(0, S - 16)
  bCtx.lineTo(S, S - 16)
  bCtx.stroke()

  // 暖金與珍珠白星座連線虛線
  cCtx.strokeStyle = 'rgba(255, 247, 250, 0.68)'
  cCtx.lineWidth = 2.6
  cCtx.setLineDash([7, 9])
  const constellations = [
    [[140, 620], [230, 560], [300, 645], [385, 595]],
    [[610, 665], [705, 610], [790, 685], [865, 635]],
    [[340, 280], [455, 220], [565, 265], [660, 195]],
    [[120, 380], [210, 330], [295, 365]],
  ]
  for (const pts of constellations) {
    cCtx.beginPath()
    pts.forEach(([px, py], idx) => (idx === 0 ? cCtx.moveTo(px, py) : cCtx.lineTo(px, py)))
    cCtx.stroke()
  }
  cCtx.setLineDash([])

  const drawStar = (ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string) => {
    ctx.save()
    ctx.translate(cx, cy)
    ctx.fillStyle = color
    ctx.shadowColor = '#f8d57e'
    ctx.shadowBlur = 10
    ctx.beginPath()
    for (let i = 0; i < 10; i += 1) {
      const a = (i * Math.PI) / 5 - Math.PI / 2
      const rad = i % 2 === 0 ? r : r * 0.44
      const x = Math.cos(a) * rad
      const y = Math.sin(a) * rad
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.closePath()
    ctx.fill()
    ctx.restore()
  }

  const drawMoon = (ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string) => {
    ctx.save()
    ctx.translate(cx, cy)
    ctx.fillStyle = color
    ctx.shadowColor = '#f8d57e'
    ctx.shadowBlur = 8
    ctx.beginPath()
    ctx.arc(0, 0, r, 0.25 * Math.PI, 1.75 * Math.PI, false)
    ctx.arc(r * 0.42, -r * 0.08, r * 0.78, 1.65 * Math.PI, 0.35 * Math.PI, true)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
  }

  const starPts: [number, number, number, string][] = [
    [140, 620, 16, '#f8d57e'], [300, 645, 13, '#fff7fa'], [385, 595, 15, '#f8d57e'],
    [610, 665, 15, '#fff7fa'], [790, 685, 17, '#f8d57e'], [340, 280, 13, '#fff7fa'],
    [565, 265, 15, '#f8d57e'], [170, 390, 12, '#fff7fa'], [840, 420, 14, '#f8d57e'],
    [500, 520, 14, '#fff7fa'], [240, 820, 16, '#f8d57e'], [680, 835, 16, '#fff7fa'],
    [910, 760, 12, '#f8d57e'], [90, 770, 12, '#fff7fa'], [490, 865, 14, '#f8d57e'],
  ]
  for (const [x, y, r, col] of starPts) {
    drawStar(cCtx, x, y, r, col)
    drawStar(bCtx, x, y, r, '#f0f0f0')
  }
  for (const [x, y, r, col] of [
    [250, 495, 21, '#f8d57e'],
    [750, 540, 21, '#fff7fa'],
    [490, 175, 19, '#f8d57e'],
    [160, 850, 18, '#fff7fa'],
    [840, 860, 18, '#f8d57e'],
  ] as const) {
    drawMoon(cCtx, x, y, r, col)
    drawMoon(bCtx, x, y, r, '#efefef')
  }

  // 暖金與珍珠白細碎星塵
  for (let i = 0; i < 120; i += 1) {
    const px = ((i * 193 + 37) % (S - 24)) + 12
    const py = ((i * 271 + 53) % (S - 64)) + 16
    const pr = 1.6 + (i % 3) * 1.3
    cCtx.fillStyle = i % 2 === 0 ? 'rgba(255, 247, 250, 0.90)' : 'rgba(248, 213, 126, 0.88)'
    cCtx.beginPath()
    cCtx.arc(px, py, pr, 0, Math.PI * 2)
    cCtx.fill()
  }

  const colorMap = new THREE.CanvasTexture(cCv)
  colorMap.colorSpace = THREE.SRGBColorSpace
  colorMap.wrapS = THREE.RepeatWrapping
  colorMap.wrapT = THREE.ClampToEdgeWrapping
  colorMap.needsUpdate = true

  const bumpMap = new THREE.CanvasTexture(bCv)
  bumpMap.wrapS = THREE.RepeatWrapping
  bumpMap.wrapT = THREE.ClampToEdgeWrapping
  bumpMap.needsUpdate = true

  const aoMap = new THREE.CanvasTexture(aCv)
  aoMap.wrapS = THREE.RepeatWrapping
  aoMap.wrapT = THREE.ClampToEdgeWrapping
  aoMap.needsUpdate = true

  return { colorMap, bumpMap, aoMap }
}

/** 繪製高解析 512×512 Q 版臉部貼圖（暖蜜桃粉膚色、柔和粉紅腮紅、水汪汪星光大眼與細緻微笑） */
function createPinkFaceTexture(): THREE.CanvasTexture {
  const S = 512
  const cv = document.createElement('canvas')
  cv.width = S
  cv.height = S
  const ctx = cv.getContext('2d')!

  ctx.fillStyle = '#ffe5d8'
  ctx.fillRect(0, 0, S, S)

  // 經緯球面水平 0.5x 比例補償，確保 3D 球面呈現飽滿圓潤大眼與柔嫩腮紅
  for (const side of [-1, 1] as const) {
    const bx = 256 + side * 44
    const by = 294
    const rg = ctx.createRadialGradient(bx, by, 2, bx, by, 20)
    rg.addColorStop(0.0, 'rgba(246, 134, 152, 0.62)')
    rg.addColorStop(0.6, 'rgba(248, 156, 170, 0.28)')
    rg.addColorStop(1.0, 'rgba(248, 156, 170, 0)')
    ctx.fillStyle = rg
    ctx.beginPath()
    ctx.ellipse(bx, by, 20, 22, 0, 0, Math.PI * 2)
    ctx.fill()
  }

  for (const side of [-1, 1] as const) {
    const ex = 256 + side * 32
    const ey = 266

    ctx.strokeStyle = 'rgba(136, 96, 112, 0.66)'
    ctx.lineWidth = 3.0
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.ellipse(ex, ey - 28, 8, 5, 0, Math.PI * 1.15, Math.PI * 1.85)
    ctx.stroke()

    ctx.fillStyle = '#442f3e'
    ctx.beginPath()
    ctx.ellipse(ex, ey, 9.5, 20.5, 0, 0, Math.PI * 2)
    ctx.fill()

    // 柔和玫瑰棕虹膜微光漸層
    const irisGrad = ctx.createRadialGradient(ex, ey + 8, 1, ex, ey + 6, 13)
    irisGrad.addColorStop(0, '#c0829c')
    irisGrad.addColorStop(1, 'rgba(68, 47, 62, 0)')
    ctx.fillStyle = irisGrad
    ctx.beginPath()
    ctx.ellipse(ex, ey + 5, 7.2, 12.5, 0, 0, Math.PI * 2)
    ctx.fill()

    ctx.strokeStyle = '#442f3e'
    ctx.lineWidth = 2.8
    ctx.beginPath()
    ctx.moveTo(ex + side * 7.5, ey - 10)
    ctx.quadraticCurveTo(ex + side * 11, ey - 14, ex + side * 13, ey - 17)
    ctx.stroke()

    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.ellipse(ex - 2.6, ey - 7.5, 3.0, 5.8, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.ellipse(ex + 3.0, ey + 6.5, 1.5, 2.8, 0, 0, Math.PI * 2)
    ctx.fill()
  }

  const noseGrad = ctx.createRadialGradient(256, 286, 1, 256, 286, 6)
  noseGrad.addColorStop(0, 'rgba(235, 146, 136, 0.52)')
  noseGrad.addColorStop(1, 'rgba(235, 146, 136, 0)')
  ctx.fillStyle = noseGrad
  ctx.beginPath()
  ctx.ellipse(256, 286, 4.5, 6.5, 0, 0, Math.PI * 2)
  ctx.fill()

  ctx.strokeStyle = '#c86c76'
  ctx.lineWidth = 3.2
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.ellipse(256, 300, 7.2, 10.5, 0, Math.PI * 0.14, Math.PI * 0.86)
  ctx.stroke()

  const tex = new THREE.CanvasTexture(cv)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

/** 繪製 1024×1024 米白長裙三重 PBR 貼圖（Color 淡金星月刺繡 + Bump 立體褶皺浮雕 + AO 凹槽遮蔽） */
function createCreamRobePBRMaps(): StarlightCloakPBRMaps {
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

  const grad = cCtx.createLinearGradient(0, 0, 0, S)
  grad.addColorStop(0.0, '#fff7f0')
  grad.addColorStop(0.55, '#fdf0e4')
  grad.addColorStop(1.0, '#f7e5d6')
  cCtx.fillStyle = grad
  cCtx.fillRect(0, 0, S, S)

  bCtx.fillStyle = '#808080'
  bCtx.fillRect(0, 0, S, S)
  aCtx.fillStyle = '#ffffff'
  aCtx.fillRect(0, 0, S, S)

  // 10 瓣立體垂墜褶皺（Color 柔光＋Bump 脊谷＋AO 凹槽遮蔽）
  for (let x = 0; x < S; x += 2) {
    const u = (x / S) * Math.PI * 2
    const fold = Math.cos(u * 10) + Math.sin(u * 5 + 0.6) * 0.18
    const norm = THREE.MathUtils.clamp(fold / 1.18, -1, 1)

    const bVal = Math.round(128 + norm * 54)
    const bvGrad = bCtx.createLinearGradient(0, 220, 0, S)
    bvGrad.addColorStop(0, 'rgba(128,128,128,0)')
    bvGrad.addColorStop(0.35, `rgba(${bVal},${bVal},${bVal},0.78)`)
    bvGrad.addColorStop(1, `rgba(${bVal},${bVal},${bVal},1)`)
    bCtx.fillStyle = bvGrad
    bCtx.fillRect(x, 220, 2, S - 220)

    if (norm < 0) {
      const aoAlpha = -norm * 0.40
      const avGrad = aCtx.createLinearGradient(0, 220, 0, S)
      avGrad.addColorStop(0, 'rgba(110,88,76,0)')
      avGrad.addColorStop(0.45, `rgba(110,88,76,${aoAlpha * 0.7})`)
      avGrad.addColorStop(1, `rgba(110,88,76,${aoAlpha})`)
      aCtx.fillStyle = avGrad
      aCtx.fillRect(x, 220, 2, S - 220)
    }
  }

  // 下擺淡金與玫瑰粉細滾邊（Color + Bump 同步）
  for (const [ctx, lw, col] of [
    [cCtx, 5.2, 'rgba(240, 198, 122, 0.92)'],
    [bCtx, 6.0, '#ececec'],
  ] as const) {
    ctx.strokeStyle = col
    ctx.lineWidth = lw
    ctx.beginPath()
    ctx.moveTo(0, 944)
    ctx.lineTo(S, 944)
    ctx.stroke()
  }
  cCtx.strokeStyle = 'rgba(234, 166, 192, 0.78)'
  cCtx.lineWidth = 3.2
  cCtx.beginPath()
  cCtx.moveTo(0, 922)
  cCtx.lineTo(S, 922)
  cCtx.stroke()

  // 下擺淡金星月刺繡圖樣
  const drawEmbroideredStar = (ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, col: string) => {
    ctx.save()
    ctx.translate(cx, cy)
    ctx.fillStyle = col
    ctx.beginPath()
    for (let i = 0; i < 8; i += 1) {
      const a = (i * Math.PI) / 4
      const rad = i % 2 === 0 ? r : r * 0.34
      const px = Math.cos(a) * rad
      const py = Math.sin(a) * rad
      if (i === 0) ctx.moveTo(px, py)
      else ctx.lineTo(px, py)
    }
    ctx.closePath()
    ctx.fill()
    ctx.restore()
  }

  for (let i = 0; i < 10; i += 1) {
    const cx = 52 + i * 102.4
    for (const [ctx, col] of [[cCtx, 'rgba(236, 196, 124, 0.88)'], [bCtx, '#eaeaea']] as const) {
      ctx.strokeStyle = col
      ctx.lineWidth = 4.2
      ctx.beginPath()
      ctx.arc(cx - 18, 882, 18, Math.PI * 0.9, Math.PI * 2.05)
      ctx.arc(cx + 16, 882, 15, Math.PI * 1.0, Math.PI * 2.15)
      ctx.stroke()
    }
    drawEmbroideredStar(cCtx, cx, 818, 12, '#f4d082')
    drawEmbroideredStar(bCtx, cx, 818, 12, '#efefef')

    if (i % 2 === 0) {
      for (const [ctx, col] of [[cCtx, '#f2ca7a'], [bCtx, '#ededed']] as const) {
        ctx.save()
        ctx.translate(cx + 42, 838)
        ctx.fillStyle = col
        ctx.beginPath()
        ctx.arc(0, 0, 10, 0.25 * Math.PI, 1.75 * Math.PI, false)
        ctx.arc(4.6, -0.7, 8, 1.65 * Math.PI, 0.35 * Math.PI, true)
        ctx.closePath()
        ctx.fill()
        ctx.restore()
      }
    }
  }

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

function createSoftStarGeometry(outerR: number, innerR: number, depth: number): THREE.BufferGeometry {
  const shape = new THREE.Shape()
  const points = 5
  for (let i = 0; i < points * 2; i += 1) {
    const angle = (i * Math.PI) / points + Math.PI / 2
    const r = i % 2 === 0 ? outerR : innerR
    const x = Math.cos(angle) * r
    const y = Math.sin(angle) * r
    if (i === 0) shape.moveTo(x, y)
    else shape.lineTo(x, y)
  }
  shape.closePath()
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: depth * 0.55,
    bevelSize: outerR * 0.14,
    bevelSegments: 3,
  })
  geo.center()
  return geo
}

function createCrescentMoonGeometry(radius: number, depth: number): THREE.BufferGeometry {
  const shape = new THREE.Shape()
  const outerSteps = 22
  const innerSteps = 18
  for (let i = 0; i <= outerSteps; i += 1) {
    const a = THREE.MathUtils.lerp(Math.PI * 0.18, Math.PI * 1.82, i / outerSteps)
    const x = Math.cos(a) * radius
    const y = Math.sin(a) * radius
    if (i === 0) shape.moveTo(x, y)
    else shape.lineTo(x, y)
  }
  const innerR = radius * 0.78
  const ox = radius * 0.38
  for (let i = 0; i <= innerSteps; i += 1) {
    const a = THREE.MathUtils.lerp(Math.PI * 1.66, Math.PI * 0.34, i / innerSteps)
    const x = ox + Math.cos(a) * innerR
    const y = Math.sin(a) * innerR
    shape.lineTo(x, y)
  }
  shape.closePath()
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: depth * 0.5,
    bevelSize: radius * 0.08,
    bevelSegments: 3,
  })
  geo.center()
  return geo
}

function createCurvedHairLockGeometry(
  curve: THREE.CatmullRomCurve3,
  segments: number,
  maxWidth: number,
  maxThickness: number,
): THREE.BufferGeometry {
  const radialSegs = 8
  const positions: number[] = []
  const uvs: number[] = []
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

    const profile = Math.pow(Math.sin(t * Math.PI), 0.72) * (1 - 0.22 * t)
    const w = Math.max(0.0012, maxWidth * profile)
    const th = Math.max(0.0012, maxThickness * profile)

    for (let j = 0; j <= radialSegs; j += 1) {
      const a = (j / radialSegs) * Math.PI * 2
      const ca = Math.cos(a)
      const sa = Math.sin(a)
      tmp.copy(p)
        .addScaledVector(sideBinormal, ca * w)
        .addScaledVector(outNormal, sa * th * (sa > 0 ? 1.15 : 0.75))
      positions.push(tmp.x, tmp.y, tmp.z)
      uvs.push(j / radialSegs, t)
    }
  }

  const ringStride = radialSegs + 1
  for (let i = 0; i < segments; i += 1) {
    for (let j = 0; j < radialSegs; j += 1) {
      const a = i * ringStride + j
      const b = a + 1
      const c = a + ringStride
      const d = c + 1
      indices.push(a, c, b, b, c, d)
    }
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

function createTaperedHelixBraidStrand(side: -1 | 1, phaseOffset: number): THREE.BufferGeometry {
  const segs = 28
  const radialSegs = 6
  const pts: THREE.Vector3[] = []
  for (let i = 0; i <= segs; i += 1) {
    const t = i / segs
    const taper = 1 - t * 0.42
    const twist = t * Math.PI * 5.5 + phaseOffset
    pts.push(
      new THREE.Vector3(
        side * t * 0.028 + Math.cos(twist) * 0.011 * taper,
        -t * 0.225,
        t * 0.044 + Math.sin(twist) * 0.009 * taper,
      ),
    )
  }
  const curve = new THREE.CatmullRomCurve3(pts)
  const frames = curve.computeFrenetFrames(segs, false)
  const positions: number[] = []
  const indices: number[] = []
  const tmp = new THREE.Vector3()

  for (let i = 0; i <= segs; i += 1) {
    const t = i / segs
    const p = pts[i]
    const r = THREE.MathUtils.lerp(0.0185, 0.0105, t)
    const N = frames.normals[i]
    const B = frames.binormals[i]
    for (let j = 0; j <= radialSegs; j += 1) {
      const a = (j / radialSegs) * Math.PI * 2
      tmp.copy(p).addScaledVector(N, Math.cos(a) * r).addScaledVector(B, Math.sin(a) * r)
      positions.push(tmp.x, tmp.y, tmp.z)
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
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

/** 建立獨立粉紅系「星光斗篷使者」實例（支援 create / update / triggerInteract / dispose） */
export function createStarCloakMessenger(): StarCloakMessengerInstance {
  const root = new THREE.Group()
  root.name = 'star-cloak-messenger'

  const body = new THREE.Group()
  body.position.set(0, 0, 0)
  root.add(body)

  const head = new THREE.Group()
  const prayerArmsPivot = new THREE.Group()
  const particleParent = new THREE.Group()
  const particles: FloatingParticleItem[] = []
  const smokePuffs: IncenseSmokePuff[] = []

  // 追蹤動態建立的貼圖以便 dispose() 完整釋放
  const textures: THREE.Texture[] = []
  const cloakPBR = createPinkCloakPBRMaps()
  const faceTex = createPinkFaceTexture()
  const creamRobePBR = createCreamRobePBRMaps()
  textures.push(
    cloakPBR.colorMap,
    cloakPBR.bumpMap,
    cloakPBR.aoMap,
    faceTex,
    creamRobePBR.colorMap,
    creamRobePBR.bumpMap,
    creamRobePBR.aoMap,
  )

  // 粉紅系盲盒質感材質群組
  const matCloak = new THREE.MeshStandardMaterial({
    map: cloakPBR.colorMap,
    bumpMap: cloakPBR.bumpMap,
    bumpScale: 0.022,
    aoMap: cloakPBR.aoMap,
    aoMapIntensity: 0.54,
    emissive: new THREE.Color('#c8789c'),
    emissiveIntensity: 0.14,
    roughness: 0.56,
    metalness: 0.04,
    side: THREE.DoubleSide,
  })
  const matHoodInner = new THREE.MeshStandardMaterial({
    color: '#ffeef3', // 明亮柔嫩淺櫻白內襯，與外層櫻花玫瑰粉斗篷拉出立體層次
    emissive: new THREE.Color('#e2b8c6'),
    emissiveIntensity: 0.16,
    roughness: 0.72,
  })
  const matCreamRobe = new THREE.MeshStandardMaterial({
    map: creamRobePBR.colorMap,
    bumpMap: creamRobePBR.bumpMap,
    bumpScale: 0.020,
    aoMap: creamRobePBR.aoMap,
    aoMapIntensity: 0.56,
    emissive: new THREE.Color('#e0ccb8'),
    emissiveIntensity: 0.12,
    roughness: 0.58,
    metalness: 0.03,
    side: THREE.DoubleSide,
  })
  const matSleeve = new THREE.MeshStandardMaterial({
    color: '#fff6ee', // 溫潤奶油米白／暖杏白寬袖
    emissive: new THREE.Color('#decab6'),
    emissiveIntensity: 0.12,
    roughness: 0.64,
    side: THREE.DoubleSide,
  })
  const matSleeveInner = new THREE.MeshStandardMaterial({
    color: '#e0b8c4', // 淡玫瑰粉袖裡，呼應粉紅斗篷
    emissive: new THREE.Color('#b88c9a'),
    emissiveIntensity: 0.10,
    roughness: 0.72,
    side: THREE.DoubleSide,
  })
  const matTrimCreamPink = new THREE.MeshStandardMaterial({
    color: '#fff0f4', // 柔和奶油粉滾邊
    emissive: new THREE.Color('#e8ccd4'),
    emissiveIntensity: 0.18,
    roughness: 0.55,
  })
  const matGold = new THREE.MeshStandardMaterial({
    color: '#f8d57e', // 暖金星芒與飾邊
    emissive: new THREE.Color('#ffdf8a'),
    emissiveIntensity: 0.42,
    roughness: 0.34,
    metalness: 0.28,
  })
  const matPearlWhite = new THREE.MeshStandardMaterial({
    color: '#fff7fa', // 珍珠白星芒與光點
    emissive: new THREE.Color('#ffeef4'),
    emissiveIntensity: 0.46,
    roughness: 0.36,
  })
  const matSoftPinkStar = new THREE.MeshStandardMaterial({
    color: '#ffc6da', // 淡粉柔光粒子與星飾
    emissive: new THREE.Color('#ffaec9'),
    emissiveIntensity: 0.48,
    roughness: 0.38,
  })
  const matSkin = new THREE.MeshStandardMaterial({
    color: '#ffe5d8', // 暖蜜桃粉膚色（臉部與合十雙手統一）
    emissive: new THREE.Color('#f4baa4'),
    emissiveIntensity: 0.14,
    roughness: 0.72,
  })
  const matFace = new THREE.MeshStandardMaterial({
    map: faceTex,
    emissive: new THREE.Color('#f4baa4'),
    emissiveIntensity: 0.06,
    roughness: 0.74,
  })
  // 草莓牛奶粉／淺蜜桃粉髮色（較斗篷更明亮柔和，拉出清晰明度層次）
  const matHairLight = new THREE.MeshStandardMaterial({
    color: '#fce2e8', // 明亮草莓牛奶粉主瀏海
    emissive: new THREE.Color('#dfb2be'),
    emissiveIntensity: 0.18,
    roughness: 0.74,
  })
  const matHairSoft = new THREE.MeshStandardMaterial({
    color: '#f7c5d2', // 淺蜜桃粉底層髮束與螺旋辮層次
    emissive: new THREE.Color('#d299aa'),
    emissiveIntensity: 0.16,
    roughness: 0.76,
  })
  const matIncense = new THREE.MeshStandardMaterial({
    color: '#9c6646',
    roughness: 0.80,
  })
  const matAsh = new THREE.MeshStandardMaterial({
    color: '#d4cec8',
    roughness: 0.90,
  })
  const matEmber = new THREE.MeshStandardMaterial({
    color: '#ff9e52',
    emissive: new THREE.Color('#ff7b29'),
    emissiveIntensity: 1.65,
    roughness: 0.28,
  })

  // 1. 底部圓潤小鞋（穩穩貼齊地面 y = 0）
  for (const side of [-1, 1] as const) {
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.082, 14, 10), matTrimCreamPink)
    foot.scale.set(0.95, 0.52, 1.15)
    foot.position.set(side * 0.092, 0.042, 0.02)
    body.add(foot)
  }

  // 2. 1024px PBR 立體褶皺米白長裙（10 瓣柔順波浪皺褶，消除素面圓錐感）
  const innerPts = [
    new THREE.Vector2(0.01, 0.070),
    new THREE.Vector2(0.285, 0.072),
    new THREE.Vector2(0.315, 0.125),
    new THREE.Vector2(0.290, 0.270),
    new THREE.Vector2(0.248, 0.450),
    new THREE.Vector2(0.205, 0.610),
    new THREE.Vector2(0.155, 0.720),
  ]
  const innerRobeGeo = new THREE.LatheGeometry(innerPts, 44)
  const irPos = innerRobeGeo.attributes.position
  for (let i = 0; i < irPos.count; i += 1) {
    const x = irPos.getX(i)
    const y = irPos.getY(i)
    const z = irPos.getZ(i)
    const wf = THREE.MathUtils.clamp((0.52 - y) / 0.46, 0, 1)
    if (wf > 0.001) {
      const ang = Math.atan2(z, x)
      const wave = 1 + Math.cos(ang * 10) * 0.055 * wf * wf
      const lift = Math.cos(ang * 10) * 0.010 * wf * wf
      irPos.setXYZ(i, x * wave, Math.max(0.065, y + lift), z * wave)
    }
  }
  innerRobeGeo.computeVertexNormals()
  innerRobeGeo.setAttribute('uv1', innerRobeGeo.attributes.uv)
  innerRobeGeo.setAttribute('uv2', innerRobeGeo.attributes.uv)
  const innerRobe = new THREE.Mesh(innerRobeGeo, matCreamRobe)
  innerRobe.name = 'Inner_Cream_Robe'
  body.add(innerRobe)

  // 3. 一體流線垂墜連帽披風（無縫肩領過渡＋細緻金邊滾邊＋褶皺凹凸貼圖）
  const cloakPts = [
    new THREE.Vector2(0.475, 0.020),
    new THREE.Vector2(0.490, 0.052),
    new THREE.Vector2(0.435, 0.155),
    new THREE.Vector2(0.370, 0.320),
    new THREE.Vector2(0.308, 0.500),
    new THREE.Vector2(0.258, 0.648),
    new THREE.Vector2(0.215, 0.748),
    new THREE.Vector2(0.245, 0.805), // 向上柔順延伸銜接兜帽頸部，消除肩頸接縫
  ]
  const cloakGeo = new THREE.LatheGeometry(cloakPts, 44, Math.PI * 0.24, Math.PI * 1.52)
  const cPos = cloakGeo.attributes.position
  for (let i = 0; i < cPos.count; i += 1) {
    const x = cPos.getX(i)
    const y = cPos.getY(i)
    const z = cPos.getZ(i)
    const wf = THREE.MathUtils.clamp((0.50 - y) / 0.48, 0, 1)
    if (wf > 0.001) {
      const ang = Math.atan2(x, z)
      const wave = 1 + Math.cos(ang * 8) * 0.052 * wf * wf
      const lift = Math.cos(ang * 8) * 0.012 * wf * wf
      cPos.setXYZ(i, x * wave, Math.max(0.014, y + lift), z * wave)
    }
  }
  cloakGeo.computeVertexNormals()
  cloakGeo.setAttribute('uv1', cloakGeo.attributes.uv)
  cloakGeo.setAttribute('uv2', cloakGeo.attributes.uv)
  const cloakMesh = new THREE.Mesh(cloakGeo, matCloak)
  cloakMesh.name = 'Starlight_Cloak'
  body.add(cloakMesh)

  // 肩頸一體垂墜披肩領圈（柔化粉紅頭圈與披風領口、雙肩的過渡銜接）
  const shoulderDrapePts = [
    new THREE.Vector2(0.320, 0.625),
    new THREE.Vector2(0.305, 0.695),
    new THREE.Vector2(0.278, 0.765),
    new THREE.Vector2(0.246, 0.838),
  ]
  const shoulderDrape = new THREE.Mesh(
    new THREE.LatheGeometry(shoulderDrapePts, 36, Math.PI * 0.20, Math.PI * 1.60),
    matCloak,
  )
  shoulderDrape.name = 'Cloak_Shoulder_Drape'
  body.add(shoulderDrape)

  // 前緣立體滾條＋細緻金邊飾線
  for (const side of [-1, 1] as const) {
    const edgeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.140, 0.742, 0.149),
      new THREE.Vector3(side * 0.211, 0.500, 0.225),
      new THREE.Vector3(side * 0.254, 0.320, 0.270),
      new THREE.Vector3(side * 0.328, 0.052, 0.350),
    ])
    body.add(new THREE.Mesh(new THREE.TubeGeometry(edgeCurve, 20, 0.024, 10, false), matCloak))

    const goldPipeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.130, 0.738, 0.168),
      new THREE.Vector3(side * 0.200, 0.500, 0.244),
      new THREE.Vector3(side * 0.242, 0.320, 0.289),
      new THREE.Vector3(side * 0.315, 0.052, 0.368),
    ])
    body.add(new THREE.Mesh(new THREE.TubeGeometry(goldPipeCurve, 20, 0.0055, 6, false), matGold))
  }

  const hemArc = new THREE.Mesh(
    new THREE.TorusGeometry(0.478, 0.015, 10, 38, Math.PI * 1.52),
    matTrimCreamPink,
  )
  hemArc.rotation.set(Math.PI / 2, 0, Math.PI * 0.74)
  hemArc.position.y = 0.024
  body.add(hemArc)

  const hemGoldArc = new THREE.Mesh(
    new THREE.TorusGeometry(0.484, 0.0052, 8, 38, Math.PI * 1.52),
    matGold,
  )
  hemGoldArc.rotation.set(Math.PI / 2, 0, Math.PI * 0.74)
  hemGoldArc.position.y = 0.036
  body.add(hemGoldArc)

  const claspStar = new THREE.Mesh(createSoftStarGeometry(0.058, 0.028, 0.018), matGold)
  claspStar.name = 'Clasp_Star'
  claspStar.position.set(0, 0.675, 0.215)
  claspStar.rotation.x = -0.18
  body.add(claspStar)

  // 4. 統一動作群組 prayerArmsPivot：寬袖、淡玫瑰袖裡、暖金袖口、腕部、水滴合十雙手與三柱纖細線香無縫連動
  prayerArmsPivot.name = 'prayerArmsPivot'
  prayerArmsPivot.position.set(0, 0.610, 0.068)
  body.add(prayerArmsPivot)

  const sleevePts = [
    new THREE.Vector2(0.055, 0.0),
    new THREE.Vector2(0.068, 0.055),
    new THREE.Vector2(0.084, 0.145),
    new THREE.Vector2(0.092, 0.220),
    new THREE.Vector2(0.088, 0.246),
  ]
  const sleeveGeo = new THREE.LatheGeometry(sleevePts, 20)

  const handTeardropPts = [
    new THREE.Vector2(0.002, -0.050),
    new THREE.Vector2(0.030, -0.042),
    new THREE.Vector2(0.042, -0.012),
    new THREE.Vector2(0.038, 0.022),
    new THREE.Vector2(0.024, 0.054),
    new THREE.Vector2(0.009, 0.075),
    new THREE.Vector2(0.001, 0.082),
  ]
  const handGeo = new THREE.LatheGeometry(handTeardropPts, 16)
  const upVec = new THREE.Vector3(0, 1, 0)

  for (const side of [-1, 1] as const) {
    const shoulderPos = new THREE.Vector3(side * 0.156, 0.030, 0.006)
    const wristPos = new THREE.Vector3(side * 0.044, -0.052, 0.212)
    const dir = new THREE.Vector3().subVectors(wristPos, shoulderPos).normalize()

    const sleeveGroup = new THREE.Group()
    sleeveGroup.name = side < 0 ? 'Sleeve_Left' : 'Sleeve_Right'
    sleeveGroup.position.copy(shoulderPos)
    sleeveGroup.quaternion.setFromUnitVectors(upVec, dir)

    sleeveGroup.add(new THREE.Mesh(new THREE.SphereGeometry(0.060, 12, 10), matSleeve))

    const sleeveOuter = new THREE.Mesh(sleeveGeo, matSleeve)
    sleeveOuter.scale.set(0.94, 1.0, 1.14)
    sleeveGroup.add(sleeveOuter)

    const sleeveLining = new THREE.Mesh(
      new THREE.CylinderGeometry(0.074, 0.040, 0.070, 14, 1, true),
      matSleeveInner,
    )
    sleeveLining.scale.set(0.92, 1.0, 1.10)
    sleeveLining.position.y = 0.210
    sleeveGroup.add(sleeveLining)

    const sleeveCuff = new THREE.Mesh(new THREE.TorusGeometry(0.086, 0.0052, 8, 22), matGold)
    sleeveCuff.rotation.x = Math.PI / 2
    sleeveCuff.scale.set(0.94, 1.14, 1.0)
    sleeveCuff.position.y = 0.242
    sleeveGroup.add(sleeveCuff)

    const wristBridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.025, 0.050, 6, 10), matSkin)
    wristBridge.position.y = 0.232
    sleeveGroup.add(wristBridge)

    prayerArmsPivot.add(sleeveGroup)

    const hand = new THREE.Mesh(handGeo, matSkin)
    hand.name = side < 0 ? 'Hand_Left' : 'Hand_Right'
    hand.scale.set(0.74, 1.04, 1.04)
    hand.position.set(side * 0.021, -0.026, 0.232)
    hand.rotation.set(0.14, side * -0.10, side * 0.13)
    prayerArmsPivot.add(hand)
  }

  // 三柱纖細線香
  const incenseGroup = new THREE.Group()
  incenseGroup.name = 'Incense_Sticks'
  incenseGroup.position.set(0, -0.020, 0.244)
  const incenseOffsets: [number, number, number][] = [
    [-0.013, 0.0, -0.005],
    [0.0, 0.012, 0.003],
    [0.013, 0.004, -0.004],
  ]
  for (const [ix, iy, iz] of incenseOffsets) {
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.0048, 0.0052, 0.21, 8), matIncense)
    stick.position.set(ix, 0.068 + iy, iz)
    stick.rotation.x = 0.12
    stick.rotation.z = -ix * 3.0
    incenseGroup.add(stick)

    const ash = new THREE.Mesh(new THREE.CylinderGeometry(0.0050, 0.0048, 0.020, 8), matAsh)
    ash.position.set(ix * 1.12, 0.175 + iy, 0.014 + iz)
    ash.rotation.x = 0.12
    incenseGroup.add(ash)

    const ember = new THREE.Mesh(new THREE.SphereGeometry(0.0068, 8, 6), matEmber)
    ember.position.set(ix * 1.12, 0.185 + iy, 0.015 + iz)
    incenseGroup.add(ember)
  }
  prayerArmsPivot.add(incenseGroup)

  // 香火頂端克制暖金微光
  const glowLight = new THREE.PointLight('#ffebd4', 0.36, 2.1, 1.8)
  glowLight.position.set(0, 0.20, 0.36)
  prayerArmsPivot.add(glowLight)

  // 香火縷縷輕煙（6 團半透明柔白細煙）
  for (let i = 0; i < 6; i += 1) {
    const smMat = new THREE.MeshBasicMaterial({
      color: '#fff6f8',
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    })
    const smMesh = new THREE.Mesh(new THREE.SphereGeometry(0.015 + (i % 3) * 0.005, 8, 6), smMat)
    smMesh.position.set(0, 0.18, 0.26)
    prayerArmsPivot.add(smMesh)
    smokePuffs.push({
      mesh: smMesh,
      mat: smMat,
      phase: (i / 6) * Math.PI * 2,
      speed: 0.50 + (i % 3) * 0.08,
      driftX: 0.032 + (i % 2) * 0.018,
      driftZ: 0.015,
    })
  }

  // 5. Q 版圓潤頭部（暖蜜桃臉部貼圖＋草莓牛奶粉流線瀏海＋雙麻花辮＋櫻花粉包覆式星光兜帽）
  head.name = 'Head_Ball'
  head.position.set(0, 0.995, 0)
  body.add(head)

  const face = new THREE.Mesh(new THREE.SphereGeometry(0.305, 28, 22), matFace)
  face.name = 'Face_Skin'
  face.scale.set(1.05, 0.96, 0.98)
  face.rotation.y = -Math.PI / 2
  head.add(face)

  const faceFill = new THREE.PointLight('#fff4f0', 0.10, 1.4, 1.9)
  faceFill.position.set(0, 0.04, 0.52)
  head.add(faceFill)

  for (const side of [-1, 1] as const) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.060, 12, 10), matSkin)
    ear.scale.set(0.72, 0.92, 0.70)
    ear.position.set(side * 0.302, -0.02, 0.02)
    head.add(ear)
  }

  // 明亮草莓牛奶粉／淺蜜桃粉髮冠與 3D 流線雕塑瀏海（與玫瑰櫻花粉兜帽拉出清晰明度層次）
  const hairCrown = new THREE.Mesh(
    new THREE.SphereGeometry(0.318, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.50),
    matHairSoft,
  )
  hairCrown.rotation.x = -0.26
  hairCrown.position.set(0, 0.018, -0.018)
  head.add(hairCrown)

  for (const side of [-1, 1] as const) {
    const mainCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.015, 0.270, 0.160),
      new THREE.Vector3(side * 0.095, 0.212, 0.246),
      new THREE.Vector3(side * 0.188, 0.118, 0.248),
      new THREE.Vector3(side * 0.246, 0.018, 0.205),
    ])
    head.add(new THREE.Mesh(createCurvedHairLockGeometry(mainCurve, 14, 0.068, 0.030), matHairLight))

    const midCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.030, 0.278, 0.135),
      new THREE.Vector3(side * 0.145, 0.200, 0.224),
      new THREE.Vector3(side * 0.242, 0.092, 0.198),
      new THREE.Vector3(side * 0.278, -0.032, 0.132),
    ])
    head.add(new THREE.Mesh(createCurvedHairLockGeometry(midCurve, 14, 0.064, 0.028), matHairSoft))
  }

  // 瀏海上的暖金與珍珠白小星星髮飾
  const bangStars: [number, number, number, number, THREE.Material][] = [
    [0.145, 0.165, 0.285, 0.036, matGold],
    [0.205, 0.188, 0.258, 0.026, matPearlWhite],
    [0.218, 0.138, 0.265, 0.023, matSoftPinkStar],
    [-0.198, 0.158, 0.262, 0.032, matGold],
    [-0.168, 0.200, 0.266, 0.022, matPearlWhite],
  ]
  for (const [sx, sy, sz, sr, smat] of bangStars) {
    const s = new THREE.Mesh(createSoftStarGeometry(sr, sr * 0.46, 0.012), smat)
    s.position.set(sx, sy, sz)
    s.rotation.y = sx * 1.4
    head.add(s)
  }

  // 兩側垂墜連續雙股螺旋漸細草莓牛奶粉麻花辮
  for (const side of [-1, 1] as const) {
    const sideBraid = new THREE.Group()
    sideBraid.name = side < 0 ? 'Side_Braid_Left' : 'Side_Braid_Right'
    sideBraid.position.set(side * 0.255, -0.088, 0.112)
    sideBraid.add(
      new THREE.Mesh(createTaperedHelixBraidStrand(side, 0), matHairLight),
      new THREE.Mesh(createTaperedHelixBraidStrand(side, Math.PI), matHairSoft),
    )
    const tie = new THREE.Mesh(
      new THREE.TorusGeometry(0.018, 0.0055, 8, 14),
      side < 0 ? matGold : matPearlWhite,
    )
    tie.rotation.x = Math.PI / 2
    tie.position.set(side * 0.028, -0.222, 0.044)
    sideBraid.add(tie)
    head.add(sideBraid)
  }

  // 包覆式圓潤粉紅星光兜帽
  const hoodOuter = new THREE.Mesh(
    new THREE.SphereGeometry(0.415, 32, 22, Math.PI * 0.84, Math.PI * 1.32, 0, Math.PI * 0.86),
    matCloak,
  )
  hoodOuter.name = 'Starlight_Hood'
  hoodOuter.scale.set(1.04, 1.03, 1.06)
  hoodOuter.position.set(0, 0.010, -0.020)
  head.add(hoodOuter)

  const hoodCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.412, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.18),
    matCloak,
  )
  hoodCap.scale.set(1.03, 1.02, 1.05)
  hoodCap.rotation.x = -0.10
  hoodCap.position.set(0, 0.012, -0.020)
  head.add(hoodCap)

  const hoodRim = new THREE.Mesh(new THREE.TorusGeometry(0.366, 0.038, 14, 38), matCloak)
  hoodRim.scale.set(1.02, 1.00, 0.88)
  hoodRim.position.set(0, -0.012, 0.145)
  head.add(hoodRim)

  const hoodLiner = new THREE.Mesh(new THREE.TorusGeometry(0.344, 0.020, 10, 34), matHoodInner)
  hoodLiner.scale.set(1.01, 0.99, 0.84)
  hoodLiner.position.set(0, -0.012, 0.124)
  head.add(hoodLiner)

  // 兜帽帽緣暖金彎月與珍珠白小星飾
  const hoodMoon = new THREE.Mesh(createCrescentMoonGeometry(0.056, 0.014), matGold)
  hoodMoon.name = 'Hood_Moon'
  hoodMoon.position.set(0.24, 0.315, 0.215)
  hoodMoon.rotation.set(-0.25, 0.42, -0.30)
  head.add(hoodMoon)

  const hoodTopStar = new THREE.Mesh(createSoftStarGeometry(0.040, 0.019, 0.014), matPearlWhite)
  hoodTopStar.position.set(-0.22, 0.325, 0.210)
  hoodTopStar.rotation.set(-0.20, -0.38, 0.20)
  head.add(hoodTopStar)

  // 6. 外圍安全半徑 8 顆淡粉、暖白與柔和暖金浮動星光粒子（不遮擋五官與雙手）
  particleParent.name = 'Floating_Particles'
  root.add(particleParent)
  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * Math.PI * 2 + 0.40
    const radius = 0.68 + (i % 3) * 0.075
    const py = 0.24 + ((i * 0.19) % 0.72)
    const pr = 0.013 + (i % 3) * 0.0035
    const pMat = i % 3 === 0 ? matGold : i % 3 === 1 ? matPearlWhite : matSoftPinkStar
    const pMesh = new THREE.Mesh(new THREE.SphereGeometry(pr, 8, 6), pMat)
    const basePos = new THREE.Vector3(Math.cos(angle) * radius, py, Math.sin(angle) * radius)
    pMesh.position.copy(basePos)
    particleParent.add(pMesh)
    particles.push({
      mesh: pMesh,
      basePos,
      speed: 1.15 + (i % 4) * 0.24,
      phase: i * 0.85,
      amp: 0.032 + (i % 3) * 0.010,
    })
  }

  root.traverse(obj => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = obj === cloakMesh || obj === hoodOuter
      obj.receiveShadow = obj === cloakMesh
    }
  })

  let walk = 0
  let phase = 0
  let bowBlend = 0
  let interactTimer = 0

  return {
    root,
    triggerInteract() {
      interactTimer = 1.0
    },
    update(dt: number, time: number, speed: number, reducedMotion: boolean, bow = 0) {
      const target = THREE.MathUtils.clamp(speed / 3.0, 0, 1)
      walk = THREE.MathUtils.damp(walk, target, 11, dt)
      phase += dt * (4.2 + speed * 2.8)
      const motion = reducedMotion ? 0.35 : 1
      const breathe = Math.sin(time * 2.1) * 0.014 * (1 - walk) * motion
      const hop = Math.abs(Math.sin(phase)) * 0.048 * walk * motion

      if (interactTimer > 0) {
        interactTimer = Math.max(0, interactTimer - dt * 1.1)
      }
      const effectiveBow = Math.max(bow, interactTimer)
      bowBlend = THREE.MathUtils.damp(bowBlend, effectiveBow > 0 ? 1 : 0, 8, dt)
      const k = bowBlend
      const dip = effectiveBow > 0 ? Math.max(0, Math.sin(effectiveBow * Math.PI * 4 - Math.PI / 2) * 0.5 + 0.5) : 0
      const bowTilt = (reducedMotion ? 0.14 : 0.28) * dip * k

      body.position.y = hop + Math.max(0, Math.sin(time * 1.9) * 0.008 * (1 - walk) * motion)
      body.rotation.x = bowTilt * 0.52
      body.rotation.z = Math.sin(phase * 0.5) * 0.032 * walk * motion
      body.scale.set(1, 1 + breathe, 1)

      head.rotation.x = bowTilt * 0.82 + Math.sin(time * 1.9 - 0.26) * 0.022 * (1 - walk) * motion
      prayerArmsPivot.rotation.x = -0.24 * k + Math.sin(time * 1.9 - 0.14) * 0.024 * (1 - walk) * motion
      glowLight.intensity = 0.36 + Math.sin(time * 2.8) * 0.06 * motion + 0.26 * k

      for (const puff of smokePuffs) {
        const t = ((time * puff.speed + puff.phase) % (Math.PI * 2)) / (Math.PI * 2)
        puff.mesh.position.set(
          Math.sin(t * Math.PI * 2 + puff.phase) * puff.driftX * (0.35 + t),
          0.175 + t * 0.32,
          0.258 + Math.cos(t * Math.PI * 1.5) * puff.driftZ * t,
        )
        puff.mesh.scale.setScalar(0.65 + t * 1.55)
        puff.mat.opacity = Math.sin(t * Math.PI) * 0.24 * (reducedMotion ? 0.6 : 1)
      }

      const orbitAngle = time * 0.26 * motion
      particleParent.rotation.y = orbitAngle
      const cosA = Math.cos(orbitAngle)
      const sinA = Math.sin(orbitAngle)
      for (const p of particles) {
        const py = p.basePos.y + Math.sin(time * p.speed + p.phase) * p.amp * motion
        p.mesh.position.y = py
        const lx = p.basePos.x * cosA + p.basePos.z * sinA
        const lz = -p.basePos.x * sinA + p.basePos.z * cosA
        p.mesh.visible = !(lz > 0.18 && Math.abs(lx) < 0.52 && py > 0.42)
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
      for (const tex of textures) {
        tex.dispose()
      }
      textures.length = 0
    },
  }
}
