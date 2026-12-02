import * as THREE from 'three'

/**
 * 純 Three.js 程式化建模角色：「清雅男信眾（束髮金邊長袍款）」
 * - 完全不依賴外部 .glb 模型，底部貼齊 y = 0
 * - 肩膀與身上不附帶任何寵物或小動物掛件，呈現沉穩清雅的青年信眾形象
 * - 關鍵設計：
 *   1. 微鵝蛋臉型＋柔和下顎線、深棕平眉、溫和閉目祈願神情、立體鼻樑與平靜微笑唇線。
 *   2. 整齊額前髮際線、深棕束髮向上盤成圓潤立體古風髮髻，根部環繞淡金色束髮帶，雙耳自然貼合頭側。
 *   3. 1024×1024 Color + Bump + AO 三重 PBR 貼圖：米白交領中衣＋米杏色交領長袍＋寬幅淡霧金滾邊。
 *   4. 寬大垂袖（袖口內側深陰影＋淡霧金滾邊）、胸前雙手合十祈願（prayerArmsPivot）、淡霧金寬腰帶與右側（畫面左側）垂直金色垂帶。
 *   5. 支援 idle（呼吸／微動）、walk（步伐與衣擺垂帶擺動）、pray（虔誠合十鞠躬與金色祈願光暈）。
 */

export interface MalePrayerDevoteeInstance {
  readonly root: THREE.Group
  triggerInteract(): void
  update(dt: number, time: number, speed: number, reducedMotion: boolean, bow?: number): void
  dispose(): void
}

interface PBRMaps {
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

/** 繪製 512×512 清雅男信眾溫潤閉目祈願臉部貼圖 */
function createMaleFaceTexture(): THREE.CanvasTexture {
  const S = 512
  const cv = document.createElement('canvas')
  cv.width = S
  cv.height = S
  const ctx = cv.getContext('2d')!

  // 柔和暖膚色漸層
  const skinGrad = ctx.createRadialGradient(S * 0.5, S * 0.48, 30, S * 0.5, S * 0.5, S * 0.52)
  skinGrad.addColorStop(0.0, '#ffece0')
  skinGrad.addColorStop(0.62, '#fae0cf')
  skinGrad.addColorStop(1.0, '#f0cbb6')
  ctx.fillStyle = skinGrad
  ctx.fillRect(0, 0, S, S)

  // 極淡自然血色（沉穩清雅，不過度粉紅）
  for (const cx of [196, 316]) {
    const blushGrad = ctx.createRadialGradient(cx, 294, 4, cx, 294, 34)
    blushGrad.addColorStop(0, 'rgba(232, 164, 146, 0.24)')
    blushGrad.addColorStop(1, 'rgba(232, 164, 146, 0.0)')
    ctx.fillStyle = blushGrad
    ctx.beginPath()
    ctx.arc(cx, 294, 34, 0, Math.PI * 2)
    ctx.fill()
  }

  // 英挺柔和的深棕平眉
  ctx.strokeStyle = '#4a3328'
  ctx.lineCap = 'round'
  ctx.lineWidth = 6.2
  for (const side of [-1, 1] as const) {
    const bx = 256 + side * 42
    ctx.beginPath()
    ctx.moveTo(bx - side * 22, 232)
    ctx.quadraticCurveTo(bx, 226, bx + side * 20, 234)
    ctx.stroke()
  }

  // 雙眼溫和閉合（虔誠祈願弧線＋細緻眼尾）
  ctx.strokeStyle = '#3b2820'
  ctx.lineWidth = 5.4
  for (const side of [-1, 1] as const) {
    const ex = 256 + side * 42
    ctx.beginPath()
    ctx.moveTo(ex - 20, 266)
    ctx.quadraticCurveTo(ex, 278, ex + 20, 266)
    ctx.stroke()

    // 柔和上眼皮陰影
    ctx.strokeStyle = 'rgba(176, 128, 108, 0.35)'
    ctx.lineWidth = 2.6
    ctx.beginPath()
    ctx.moveTo(ex - 16, 259)
    ctx.quadraticCurveTo(ex, 266, ex + 16, 259)
    ctx.stroke()
    ctx.strokeStyle = '#3b2820'
    ctx.lineWidth = 5.4
  }

  // 平靜微笑唇線＋淡雅下唇陰影
  ctx.strokeStyle = '#b9786a'
  ctx.lineWidth = 4.2
  ctx.beginPath()
  ctx.moveTo(238, 340)
  ctx.quadraticCurveTo(256, 351, 274, 340)
  ctx.stroke()

  ctx.strokeStyle = 'rgba(185, 120, 106, 0.30)'
  ctx.lineWidth = 2.4
  ctx.beginPath()
  ctx.moveTo(246, 353)
  ctx.quadraticCurveTo(256, 357, 266, 353)
  ctx.stroke()

  const tex = new THREE.CanvasTexture(cv)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

/** 繪製 1024×1024 米杏色交領長袍 Color + Bump + AO 三重 PBR 貼圖 */
function createMaleRobePBRMaps(): PBRMaps {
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

  // 1. Color：溫潤米杏色長袍漸層
  const cGrad = cCtx.createLinearGradient(0, 0, 0, S)
  cGrad.addColorStop(0.0, '#f3e7d5')
  cGrad.addColorStop(0.45, '#ebd9c1')
  cGrad.addColorStop(0.85, '#e2ceb2')
  cGrad.addColorStop(1.0, '#d8c0a0')
  cCtx.fillStyle = cGrad
  cCtx.fillRect(0, 0, S, S)

  // 2. Bump：細膩布料經緯紋＋垂直垂墜微褶皺
  bCtx.fillStyle = '#808080'
  bCtx.fillRect(0, 0, S, S)

  for (let y = 0; y < S; y += 6) {
    cCtx.fillStyle = y % 12 === 0 ? 'rgba(255, 250, 242, 0.09)' : 'rgba(166, 138, 106, 0.05)'
    cCtx.fillRect(0, y, S, 2)
    bCtx.fillStyle = y % 12 === 0 ? '#8c8c8c' : '#747474'
    bCtx.fillRect(0, y, S, 2)
  }

  for (let x = 0; x < S; x += 64) {
    const foldGrad = bCtx.createLinearGradient(x, 0, x + 64, 0)
    foldGrad.addColorStop(0.0, '#727272')
    foldGrad.addColorStop(0.5, '#969696')
    foldGrad.addColorStop(1.0, '#727272')
    bCtx.fillStyle = foldGrad
    bCtx.globalAlpha = 0.42
    bCtx.fillRect(x, S * 0.38, 64, S * 0.62)
    bCtx.globalAlpha = 1.0
  }

  // 3. AO：腰帶下方與下擺柔和陰影
  const aoGrad = aCtx.createLinearGradient(0, 0, 0, S)
  aoGrad.addColorStop(0.0, '#e6e6e6')
  aoGrad.addColorStop(0.22, '#ffffff')
  aoGrad.addColorStop(0.52, '#dcdcdc')
  aoGrad.addColorStop(0.70, '#f8f8f8')
  aoGrad.addColorStop(1.0, '#c8c8c8')
  aCtx.fillStyle = aoGrad
  aCtx.fillRect(0, 0, S, S)

  // 下擺寬幅淡霧金滾邊（Color + Bump 同步）
  cCtx.fillStyle = '#dfc07a'
  cCtx.fillRect(0, 928, S, 68)
  cCtx.fillStyle = '#f3dca4'
  cCtx.fillRect(0, 924, S, 6)

  bCtx.fillStyle = '#c4c4c4'
  bCtx.fillRect(0, 928, S, 68)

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

/** 繪製 512×512 深棕柔順髮絲 Bump 貼圖 */
function createHairBumpTexture(): THREE.CanvasTexture {
  const S = 512
  const cv = document.createElement('canvas')
  cv.width = S
  cv.height = S
  const ctx = cv.getContext('2d')!
  ctx.fillStyle = '#808080'
  ctx.fillRect(0, 0, S, S)
  for (let i = 0; i < 640; i += 1) {
    const x = (i * 137 + 19) % S
    const v = i % 2 === 0 ? 156 : 104
    ctx.strokeStyle = `rgb(${v},${v},${v})`
    ctx.lineWidth = 2.0
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x + ((i % 3) - 1) * 4, S)
    ctx.stroke()
  }
  const tex = new THREE.CanvasTexture(cv)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  return tex
}

/** 建立微鵝蛋臉型幾何（修長穩重＋柔和下顎線，消除 Q 版圓球感） */
function createOvalFaceGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.292, 32, 24)
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i += 1) {
    let x = pos.getX(i)
    let y = pos.getY(i)
    let z = pos.getZ(i)
    // 下半臉柔和收窄下顎線，上半額頭微圓潤
    const lowerFactor = y < 0 ? THREE.MathUtils.clamp(-y / 0.292, 0, 1) : 0
    const jawTaper = 1 - lowerFactor * 0.19
    x *= 0.92 * jawTaper
    y *= 1.09
    z *= 0.95 * (1 - lowerFactor * 0.08)
    pos.setXYZ(i, x, y, z)
  }
  geo.computeVertexNormals()
  return geo
}

/** 建立純 Three.js 程式化「清雅男信眾（束髮金邊長袍款）」 */
export function createMalePrayerDevotee(): MalePrayerDevoteeInstance {
  const root = new THREE.Group()
  root.name = 'male-prayer-devotee'

  const textures: THREE.Texture[] = []
  const faceTex = createMaleFaceTexture()
  const robePBR = createMaleRobePBRMaps()
  const hairBump = createHairBumpTexture()
  textures.push(faceTex, robePBR.colorMap, robePBR.bumpMap, robePBR.aoMap, hairBump)

  // 材質群
  const matRobe = new THREE.MeshStandardMaterial({
    map: robePBR.colorMap,
    bumpMap: robePBR.bumpMap,
    bumpScale: 0.014,
    aoMap: robePBR.aoMap,
    aoMapIntensity: 0.48,
    emissive: new THREE.Color('#c8b294'),
    emissiveIntensity: 0.10,
    roughness: 0.64,
    metalness: 0.04,
  })
  const matUnderRobe = new THREE.MeshStandardMaterial({
    color: '#fbf7ef', // 素雅米白交領中衣
    emissive: new THREE.Color('#dfd5c4'),
    emissiveIntensity: 0.12,
    roughness: 0.68,
  })
  const matSoftGold = new THREE.MeshStandardMaterial({
    color: '#dfc07a', // 寬幅淡霧金滾邊／腰帶／束髮帶
    emissive: new THREE.Color('#c49e52'),
    emissiveIntensity: 0.22,
    roughness: 0.38,
    metalness: 0.34,
  })
  const matSleeveShadow = new THREE.MeshStandardMaterial({
    color: '#b7a086', // 寬袖內側柔和陰影深度
    emissive: new THREE.Color('#846e58'),
    emissiveIntensity: 0.08,
    roughness: 0.78,
    side: THREE.DoubleSide,
  })
  const matSkin = new THREE.MeshStandardMaterial({
    color: '#fce0ce', // 暖膚色（雙手與雙耳）
    emissive: new THREE.Color('#dfb098'),
    emissiveIntensity: 0.10,
    roughness: 0.72,
  })
  const matFace = new THREE.MeshStandardMaterial({
    map: faceTex,
    emissive: new THREE.Color('#dfb098'),
    emissiveIntensity: 0.06,
    roughness: 0.74,
  })
  const matHair = new THREE.MeshStandardMaterial({
    color: '#3d2a21', // 深棕褐色柔順髮絲
    bumpMap: hairBump,
    bumpScale: 0.012,
    emissive: new THREE.Color('#281a14'),
    emissiveIntensity: 0.12,
    roughness: 0.66,
    metalness: 0.04,
  })
  const matShoe = new THREE.MeshStandardMaterial({
    color: '#382a24',
    roughness: 0.76,
  })
  const matGoldSpark = new THREE.MeshStandardMaterial({
    color: '#ffe394',
    emissive: new THREE.Color('#ffcf68'),
    emissiveIntensity: 0.55,
    roughness: 0.32,
  })
  const matPearlSpark = new THREE.MeshStandardMaterial({
    color: '#fffaf0',
    emissive: new THREE.Color('#fff2d8'),
    emissiveIntensity: 0.45,
    roughness: 0.38,
  })

  const body = new THREE.Group()
  body.name = 'Devotee_Body'
  root.add(body)

  // 1. 底部素雅布鞋（穩固貼齊 y = 0）
  for (const side of [-1, 1] as const) {
    const shoe = new THREE.Mesh(new THREE.SphereGeometry(0.078, 14, 10), matShoe)
    shoe.scale.set(0.88, 0.50, 1.24)
    shoe.position.set(side * 0.092, 0.039, 0.035)
    body.add(shoe)
  }

  // 2. 1024px PBR 米杏色交領長袍主體（帶溫和 8 瓣垂墜裙褶）
  const robePts = [
    new THREE.Vector2(0.01, 0.042),
    new THREE.Vector2(0.328, 0.046),
    new THREE.Vector2(0.340, 0.075),
    new THREE.Vector2(0.310, 0.220),
    new THREE.Vector2(0.268, 0.400),
    new THREE.Vector2(0.225, 0.540),
    new THREE.Vector2(0.212, 0.690),
    new THREE.Vector2(0.188, 0.790),
    new THREE.Vector2(0.115, 0.835),
  ]
  const robeGeo = new THREE.LatheGeometry(robePts, 40, Math.PI, Math.PI * 2)
  const rPos = robeGeo.attributes.position
  for (let i = 0; i < rPos.count; i += 1) {
    const x = rPos.getX(i)
    const y = rPos.getY(i)
    const z = rPos.getZ(i)
    const wf = THREE.MathUtils.clamp((0.48 - y) / 0.43, 0, 1)
    if (wf > 0.001) {
      const ang = Math.atan2(z, x)
      const wave = 1 + Math.cos(ang * 8) * 0.042 * wf * wf
      const lift = Math.cos(ang * 8) * 0.008 * wf * wf
      rPos.setXYZ(i, x * wave, Math.max(0.040, y + lift), z * wave * 0.96)
    } else {
      rPos.setXYZ(i, x, y, z * 0.94)
    }
  }
  robeGeo.computeVertexNormals()
  robeGeo.setAttribute('uv1', robeGeo.attributes.uv)
  robeGeo.setAttribute('uv2', robeGeo.attributes.uv)
  const robeMesh = new THREE.Mesh(robeGeo, matRobe)
  robeMesh.name = 'Main_Robe'
  body.add(robeMesh)

  // 雙層交領設計：內層米白中衣領＋外層寬幅淡霧金交領滾邊
  const underCollarCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.105, 0.815, 0.105),
    new THREE.Vector3(-0.045, 0.755, 0.175),
    new THREE.Vector3(0.0, 0.715, 0.194),
    new THREE.Vector3(0.045, 0.755, 0.175),
    new THREE.Vector3(0.105, 0.815, 0.105),
  ])
  body.add(new THREE.Mesh(new THREE.TubeGeometry(underCollarCurve, 20, 0.022, 8, false), matUnderRobe))

  // 外層交領左襟壓右襟＋寬幅淡霧金滾邊
  const lapelLeft = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.128, 0.812, 0.095),
    new THREE.Vector3(-0.042, 0.728, 0.192),
    new THREE.Vector3(0.048, 0.642, 0.214),
    new THREE.Vector3(0.068, 0.535, 0.222),
  ])
  body.add(new THREE.Mesh(new THREE.TubeGeometry(lapelLeft, 22, 0.021, 8, false), matSoftGold))

  const lapelRight = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.128, 0.812, 0.095),
    new THREE.Vector3(0.052, 0.735, 0.186),
    new THREE.Vector3(0.006, 0.688, 0.204),
  ])
  body.add(new THREE.Mesh(new THREE.TubeGeometry(lapelRight, 16, 0.020, 8, false), matSoftGold))

  // 前襟下擺垂直金邊飾線
  const frontPlacket = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.068, 0.515, 0.228),
    new THREE.Vector3(0.072, 0.340, 0.268),
    new THREE.Vector3(0.076, 0.160, 0.305),
    new THREE.Vector3(0.078, 0.052, 0.324),
  ])
  body.add(new THREE.Mesh(new THREE.TubeGeometry(frontPlacket, 16, 0.013, 7, false), matSoftGold))

  // 淡霧金寬腰帶＋正面結飾
  const waistSash = new THREE.Mesh(new THREE.CylinderGeometry(0.242, 0.252, 0.088, 32), matSoftGold)
  waistSash.scale.set(1.0, 1.0, 0.94)
  waistSash.position.set(0, 0.515, 0)
  body.add(waistSash)

  const sashKnot = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 10), matSoftGold)
  sashKnot.scale.set(1.25, 0.85, 0.72)
  sashKnot.position.set(-0.08, 0.515, 0.232)
  body.add(sashKnot)

  // 右側（畫面左側 x < 0）垂直金色長袍垂帶
  const verticalSashPivot = new THREE.Group()
  verticalSashPivot.name = 'Vertical_Pendant_Sash'
  verticalSashPivot.position.set(-0.115, 0.510, 0.215)
  const sashRibbonCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(-0.012, -0.14, 0.036),
    new THREE.Vector3(-0.018, -0.30, 0.068),
    new THREE.Vector3(-0.020, -0.43, 0.086),
  ])
  const sashRibbonGeo = new THREE.TubeGeometry(sashRibbonCurve, 18, 0.024, 6, false)
  sashRibbonGeo.scale(1.25, 1.0, 0.42)
  verticalSashPivot.add(new THREE.Mesh(sashRibbonGeo, matSoftGold))
  body.add(verticalSashPivot)

  // 3. 寬大垂袖與胸前合十雙手（prayerArmsPivot）
  const prayerArmsPivot = new THREE.Group()
  prayerArmsPivot.name = 'prayerArmsPivot'
  prayerArmsPivot.position.set(0, 0.715, 0.035)
  body.add(prayerArmsPivot)

  // 寬大垂墜長袖幾何（肩部圓潤、袖擺寬鬆垂落）
  const sleevePts = [
    new THREE.Vector2(0.068, 0.0),
    new THREE.Vector2(0.092, 0.065),
    new THREE.Vector2(0.118, 0.145),
    new THREE.Vector2(0.126, 0.220),
    new THREE.Vector2(0.114, 0.248),
  ]
  const sleeveGeo = new THREE.LatheGeometry(sleevePts, 22)

  // 合十手掌水滴幾何
  const handPts = [
    new THREE.Vector2(0.002, -0.052),
    new THREE.Vector2(0.028, -0.044),
    new THREE.Vector2(0.040, -0.012),
    new THREE.Vector2(0.036, 0.024),
    new THREE.Vector2(0.022, 0.056),
    new THREE.Vector2(0.009, 0.076),
    new THREE.Vector2(0.001, 0.084),
  ]
  const handGeo = new THREE.LatheGeometry(handPts, 16)
  const upVec = new THREE.Vector3(0, 1, 0)

  for (const side of [-1, 1] as const) {
    const shoulderPos = new THREE.Vector3(side * 0.188, 0.032, 0.005)
    const wristPos = new THREE.Vector3(side * 0.046, -0.092, 0.208)
    const dir = new THREE.Vector3().subVectors(wristPos, shoulderPos).normalize()

    const sleeveGroup = new THREE.Group()
    sleeveGroup.name = side < 0 ? 'Sleeve_Left' : 'Sleeve_Right'
    sleeveGroup.position.copy(shoulderPos)
    sleeveGroup.quaternion.setFromUnitVectors(upVec, dir)

    // 肩頭圓潤過渡
    sleeveGroup.add(new THREE.Mesh(new THREE.SphereGeometry(0.072, 12, 10), matRobe))

    // 寬大袖身
    const sleeveOuter = new THREE.Mesh(sleeveGeo, matRobe)
    sleeveOuter.scale.set(0.95, 1.0, 1.24)
    sleeveGroup.add(sleeveOuter)

    // 袖擺內側陰影深度
    const sleeveInner = new THREE.Mesh(
      new THREE.CylinderGeometry(0.098, 0.052, 0.085, 16, 1, true),
      matSleeveShadow,
    )
    sleeveInner.scale.set(0.92, 1.0, 1.18)
    sleeveInner.position.y = 0.205
    sleeveGroup.add(sleeveInner)

    // 袖口淡霧金寬滾邊
    const cuffTrim = new THREE.Mesh(new THREE.TorusGeometry(0.114, 0.011, 8, 24), matSoftGold)
    cuffTrim.rotation.x = Math.PI / 2
    cuffTrim.scale.set(0.95, 1.24, 1.0)
    cuffTrim.position.y = 0.244
    sleeveGroup.add(cuffTrim)

    // 手腕過渡自然收入寬袖
    const wrist = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.055, 6, 10), matSkin)
    wrist.position.y = 0.228
    sleeveGroup.add(wrist)

    prayerArmsPivot.add(sleeveGroup)

    // 合十雙手（掌心貼合）
    const hand = new THREE.Mesh(handGeo, matSkin)
    hand.name = side < 0 ? 'Hand_Left' : 'Hand_Right'
    hand.scale.set(0.68, 1.04, 1.02)
    hand.position.set(side * 0.017, -0.058, 0.238)
    hand.rotation.set(0.16, side * -0.06, side * 0.08)
    prayerArmsPivot.add(hand)
  }

  // 4. 頭部：微鵝蛋臉型＋整齊髮際線＋道風束髮髮髻＋淡金束髮帶
  const head = new THREE.Group()
  head.name = 'Head_Group'
  head.position.set(0, 1.085, 0.012)
  body.add(head)

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.095, 0.14, 16), matSkin)
  neck.position.set(0, -0.22, -0.005)
  head.add(neck)

  const face = new THREE.Mesh(createOvalFaceGeometry(), matFace)
  face.name = 'Face_Skin'
  face.rotation.y = -Math.PI / 2
  head.add(face)

  // 立體微挺鼻樑（搭配微鵝蛋臉型呈現沉穩青年氣質）
  const nose = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.030, 6, 8), matSkin)
  nose.scale.set(0.88, 1.0, 0.78)
  nose.position.set(0, -0.022, 0.275)
  nose.rotation.x = -0.18
  head.add(nose)

  // 雙耳自然貼合頭側
  for (const side of [-1, 1] as const) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 10), matSkin)
    ear.scale.set(0.55, 0.95, 0.65)
    ear.position.set(side * 0.262, -0.018, 0.012)
    head.add(ear)
  }

  // 深棕柔順髮冠（半徑略大於臉部 0.304，徹底消除額前穿模與 z-fighting，呈現整齊乾淨髮際線）
  const hairCapGeo = new THREE.SphereGeometry(0.304, 32, 22, 0, Math.PI * 2, 0, Math.PI * 0.52)
  const hcPos = hairCapGeo.attributes.position
  for (let i = 0; i < hcPos.count; i += 1) {
    const x = hcPos.getX(i)
    const y = hcPos.getY(i)
    const z = hcPos.getZ(i)
    hcPos.setXYZ(i, x * 0.94, y * 1.09, z * 0.98)
  }
  hairCapGeo.computeVertexNormals()
  const hairCap = new THREE.Mesh(hairCapGeo, matHair)
  hairCap.rotation.x = -0.40
  hairCap.position.set(0, 0.022, -0.012)
  head.add(hairCap)

  // 兩側鬢角柔順貼合耳前
  for (const side of [-1, 1] as const) {
    const templeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.175, 0.195, 0.145),
      new THREE.Vector3(side * 0.246, 0.092, 0.095),
      new THREE.Vector3(side * 0.256, -0.028, 0.048),
    ])
    head.add(new THREE.Mesh(new THREE.TubeGeometry(templeCurve, 12, 0.026, 8, false), matHair))
  }

  // 後腦勺對稱包覆髮層（以 phi = 1.5π 正後方為中心對稱覆蓋，消除側面缺口）
  const backHair = new THREE.Mesh(
    new THREE.SphereGeometry(0.300, 28, 18, Math.PI * 1.08, Math.PI * 0.84, Math.PI * 0.24, Math.PI * 0.58),
    matHair,
  )
  backHair.scale.set(0.94, 1.09, 0.98)
  backHair.position.set(0, 0.010, -0.012)
  head.add(backHair)

  // 頭頂正上方圓潤立體束髮髮髻（Topknot）＋淡金色束髮帶
  const topknotGroup = new THREE.Group()
  topknotGroup.name = 'Hair_Topknot'
  topknotGroup.position.set(0, 0.345, -0.022)

  const knotBase = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.078, 0.065, 20), matHair)
  knotBase.position.y = -0.025
  const knotBun = new THREE.Mesh(new THREE.SphereGeometry(0.105, 22, 16), matHair)
  knotBun.scale.set(1.0, 0.92, 1.0)
  knotBun.position.y = 0.048
  const goldHairband = new THREE.Mesh(new THREE.TorusGeometry(0.074, 0.014, 10, 26), matSoftGold)
  goldHairband.rotation.x = Math.PI / 2
  goldHairband.position.y = -0.008
  topknotGroup.add(knotBase, knotBun, goldHairband)
  head.add(topknotGroup)

  // 5. 祈願柔光＋地面金色光暈＋外圍安全星塵粒子
  const prayGlowLight = new THREE.PointLight('#ffe8b6', 0.26, 2.2, 1.8)
  prayGlowLight.position.set(0, 0.85, 0.48)
  body.add(prayGlowLight)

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

  const particleParent = new THREE.Group()
  particleParent.name = 'Floating_Particles'
  root.add(particleParent)
  const particles: FloatingParticleItem[] = []
  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * Math.PI * 2 + 0.38
    const radius = 0.68 + (i % 3) * 0.075
    const py = 0.24 + ((i * 0.19) % 0.78)
    const pr = 0.012 + (i % 3) * 0.003
    const pMat = i % 2 === 0 ? matGoldSpark : matPearlSpark
    const pMesh = new THREE.Mesh(new THREE.SphereGeometry(pr, 8, 6), pMat)
    const basePos = new THREE.Vector3(Math.cos(angle) * radius, py, Math.sin(angle) * radius)
    pMesh.position.copy(basePos)
    particleParent.add(pMesh)
    particles.push({
      mesh: pMesh,
      basePos,
      speed: 1.1 + (i % 4) * 0.24,
      phase: i * 0.85,
      amp: 0.030 + (i % 3) * 0.010,
    })
  }

  root.traverse(obj => {
    if (obj instanceof THREE.Mesh && obj !== prayHalo) {
      obj.castShadow = obj === robeMesh || obj === hairCap || obj === knotBun
      obj.receiveShadow = obj === robeMesh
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
      phase += dt * (4.4 + speed * 2.9)
      const motion = reducedMotion ? 0.35 : 1

      if (interactTimer > 0) {
        interactTimer = Math.max(0, interactTimer - dt * 1.1)
      }
      const effectiveBow = Math.max(bow, interactTimer)
      const isPraying = effectiveBow > 0.01
      bowBlend = THREE.MathUtils.damp(bowBlend, isPraying ? 1 : 0, 8, dt)
      const k = bowBlend
      const dip = isPraying ? Math.max(0, Math.sin(effectiveBow * Math.PI * 4 - Math.PI / 2) * 0.5 + 0.5) : 0
      const bowTilt = (reducedMotion ? 0.14 : 0.28) * dip * k

      const breathe = Math.sin(time * 2.0) * 0.012 * (1 - walk) * motion
      const stepHop = Math.abs(Math.sin(phase)) * 0.042 * walk * motion

      body.position.y = stepHop + Math.max(0, Math.sin(time * 1.8) * 0.006 * (1 - walk) * motion)
      body.rotation.x = bowTilt * 0.48 + 0.04 * walk
      body.rotation.z = Math.sin(phase * 0.5) * 0.028 * walk * motion
      body.scale.set(1, 1 + breathe, 1)

      // 頭部微幅相位延遲點頭＋鞠躬同步
      head.rotation.x = bowTilt * 0.78 + Math.sin(time * 1.8 - 0.28) * 0.020 * (1 - walk) * motion

      // 胸前合十雙手微動＋祈願微微上提
      prayerArmsPivot.rotation.x = -0.22 * k + Math.sin(time * 1.8 - 0.14) * 0.022 * (1 - walk) * motion

      // 垂直金色垂帶隨步伐與呼吸輕微擺動
      verticalSashPivot.rotation.x = -0.06 * walk + Math.sin(phase) * 0.065 * walk * motion + Math.sin(time * 1.9) * 0.015 * motion
      verticalSashPivot.rotation.z = Math.cos(phase * 0.5) * 0.045 * walk * motion

      // 祈願光暈回饋
      prayGlowLight.intensity = 0.26 + Math.sin(time * 2.4) * 0.05 * motion + 0.44 * k
      prayHaloMat.opacity = k * (0.42 + Math.sin(time * 4.8) * 0.12)
      prayHalo.scale.setScalar(1 + k * 0.12 + Math.sin(time * 3.8) * 0.04 * k)

      // 外圍安全半徑星塵粒子（避開正臉視線錐）
      const orbitAngle = time * 0.24 * motion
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
      for (const tex of textures) tex.dispose()
      textures.length = 0
    },
  }
}
