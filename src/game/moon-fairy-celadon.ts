import * as THREE from 'three/webgpu'
import {
  Fn,
  abs,
  clamp,
  color,
  compute,
  cos,
  dot,
  float,
  hash,
  instanceIndex,
  instancedArray,
  mix,
  normalView,
  positionViewDirection,
  pow,
  sin,
  smoothstep,
  texture,
  time,
  uniform,
  uv,
  vec2,
  vec3,
} from 'three/tsl'

/**
 * 獨立純 Three.js 程式化建模角色：「月華仙子（青瓷款・VER 3.75.71 完成版）」
 * - 完全不依賴外部 .glb 模型，底部貼齊 y = 0
 * - 造型特色：
 *   1. 流線中分瀏海（3D 曲線雕塑收尖髮束）＋連續雙股螺旋頭頂編髮與漸細雙麻花辮
 *   2. 右側珍珠白立體彎月＋垂墜小金星、左側細金月星芒
 *   3. 溫柔閉眼微笑神情（淡點眉、下彎睫毛弧線、微暈淡蜜桃鼻點、柔粉腮紅、細微笑弧線）
 *   4. 1024×1024 青瓷綠至淡銀藍漸層 Color + Bump + AO 三重 PBR 貼圖長袍＋10 瓣立體褶皺
 *   5. 統一 prayerArmsPivot：寬袖、青瓷袖裡、細金袖口、腕部與水滴形合十雙手無縫銜接連動
 *   6. 胸前與身側雙層 S 型青瓷白漸層飄帶（相位延遲律動）
 *   7. 1024×1024 半透明星塵珠光蝶翼（transparent + depthWrite: false）
 *   8. 薄型 8 瓣藍白雲紋木質盲盒底座（y = 0 對齊）
 */

interface CeladonPBRMaps {
  colorMap: THREE.CanvasTexture
  bumpMap: THREE.CanvasTexture
  aoMap: THREE.CanvasTexture
}

interface FloatingParticleItem {
  mesh: THREE.Object3D
  basePos: THREE.Vector3
  speed: number
  phase: number
  amp: number
}

export interface MoonFairyCeladonInstance {
  readonly root: THREE.Group
  update(dt: number, time: number, speed: number, reducedMotion: boolean, bow?: number, cameraPos?: THREE.Vector3): void
  getGpuComputeNodes?(dt: number): unknown[]
  triggerInteract(): void
  dispose(): void
}

function createCeladonRobePBRMaps(): CeladonPBRMaps {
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
  grad.addColorStop(0.0, '#b4d8c8')
  grad.addColorStop(0.38, '#bedcd6')
  grad.addColorStop(0.74, '#c9dee9')
  grad.addColorStop(1.0, '#e2eff7')
  cCtx.fillStyle = grad
  cCtx.fillRect(0, 0, S, S)

  bCtx.fillStyle = '#808080'
  bCtx.fillRect(0, 0, S, S)
  aCtx.fillStyle = '#ffffff'
  aCtx.fillRect(0, 0, S, S)

  for (let x = 0; x < S; x += 2) {
    const u = (x / S) * Math.PI * 2
    const fold = Math.cos(u * 10) + Math.sin(u * 5 + 0.7) * 0.22
    const norm = THREE.MathUtils.clamp(fold / 1.22, -1, 1)

    const cvGrad = cCtx.createLinearGradient(0, 220, 0, S)
    if (norm >= 0) {
      const a = norm * 0.14
      cvGrad.addColorStop(0, 'rgba(255, 255, 255, 0)')
      cvGrad.addColorStop(0.45, `rgba(255, 255, 255, ${a * 0.7})`)
      cvGrad.addColorStop(1, `rgba(255, 255, 255, ${a})`)
    } else {
      const a = -norm * 0.18
      cvGrad.addColorStop(0, 'rgba(48, 88, 102, 0)')
      cvGrad.addColorStop(0.45, `rgba(48, 88, 102, ${a * 0.72})`)
      cvGrad.addColorStop(1, `rgba(48, 88, 102, ${a})`)
    }
    cCtx.fillStyle = cvGrad
    cCtx.fillRect(x, 220, 2, S - 220)

    const bVal = Math.round(128 + norm * 58)
    const bvGrad = bCtx.createLinearGradient(0, 220, 0, S)
    bvGrad.addColorStop(0, 'rgba(128, 128, 128, 0)')
    bvGrad.addColorStop(0.35, `rgba(${bVal}, ${bVal}, ${bVal}, 0.75)`)
    bvGrad.addColorStop(1, `rgba(${bVal}, ${bVal}, ${bVal}, 1)`)
    bCtx.fillStyle = bvGrad
    bCtx.fillRect(x, 220, 2, S - 220)

    if (norm < 0) {
      const aoAlpha = (-norm) * 0.44
      const avGrad = aCtx.createLinearGradient(0, 220, 0, S)
      avGrad.addColorStop(0, 'rgba(70, 70, 70, 0)')
      avGrad.addColorStop(0.4, `rgba(70, 70, 70, ${aoAlpha * 0.7})`)
      avGrad.addColorStop(1, `rgba(70, 70, 70, ${aoAlpha})`)
      aCtx.fillStyle = avGrad
      aCtx.fillRect(x, 220, 2, S - 220)
    }
  }

  const waistAO = aCtx.createLinearGradient(0, 270, 0, 360)
  waistAO.addColorStop(0, 'rgba(90, 90, 90, 0.28)')
  waistAO.addColorStop(1, 'rgba(90, 90, 90, 0)')
  aCtx.fillStyle = waistAO
  aCtx.fillRect(0, 270, S, 90)

  const drawHemLine = (ctx: CanvasRenderingContext2D, y: number, lw: number, style: string) => {
    ctx.strokeStyle = style
    ctx.lineWidth = lw
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(S, y)
    ctx.stroke()
  }
  drawHemLine(cCtx, 956, 5.2, 'rgba(238, 215, 152, 0.90)')
  drawHemLine(cCtx, 936, 3.0, 'rgba(248, 253, 255, 0.85)')
  drawHemLine(bCtx, 956, 6.0, '#e8e8e8')
  drawHemLine(bCtx, 936, 3.6, '#dcdcdc')

  const drawFourPointStar = (ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string) => {
    ctx.save()
    ctx.translate(cx, cy)
    ctx.fillStyle = color
    ctx.beginPath()
    for (let i = 0; i < 8; i += 1) {
      const a = (i * Math.PI) / 4
      const rad = i % 2 === 0 ? r : r * 0.32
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
    for (const [ctx, lw, col] of [
      [cCtx, 3.8, 'rgba(236, 212, 146, 0.84)'],
      [bCtx, 4.6, '#ececec'],
    ] as const) {
      ctx.strokeStyle = col
      ctx.lineWidth = lw
      ctx.beginPath()
      ctx.arc(cx - 22, 878, 20, Math.PI * 0.9, Math.PI * 2.05)
      ctx.arc(cx + 16, 878, 17, Math.PI * 1.0, Math.PI * 2.15)
      ctx.stroke()
    }
    drawFourPointStar(cCtx, cx, 812, 13, '#fff6d6')
    drawFourPointStar(bCtx, cx, 812, 13, '#f2f2f2')
    drawFourPointStar(cCtx, cx + 44, 720 + (i % 2) * 32, 9.5, '#f6fcff')
    drawFourPointStar(bCtx, cx + 44, 720 + (i % 2) * 32, 9.5, '#e6e6e6')

    if (i % 2 === 0) {
      for (const [ctx, col] of [[cCtx, '#f7e4aa'], [bCtx, '#f0f0f0']] as const) {
        ctx.save()
        ctx.translate(cx - 32, 742)
        ctx.fillStyle = col
        ctx.beginPath()
        ctx.arc(0, 0, 11.5, 0.25 * Math.PI, 1.75 * Math.PI, false)
        ctx.arc(5.4, -0.8, 9.2, 1.65 * Math.PI, 0.35 * Math.PI, true)
        ctx.closePath()
        ctx.fill()
        ctx.restore()
      }
    }
  }

  cCtx.fillStyle = 'rgba(255, 252, 238, 0.84)'
  for (let i = 0; i < 90; i += 1) {
    const px = ((i * 173 + 31) % (S - 20)) + 10
    const py = 350 + ((i * 251 + 47) % 560)
    const pr = 1.8 + (i % 3) * 1.1
    cCtx.beginPath()
    cCtx.arc(px, py, pr, 0, Math.PI * 2)
    cCtx.fill()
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

function createButterflyWingTexture(): THREE.CanvasTexture {
  const cv = document.createElement('canvas')
  cv.width = 1024
  cv.height = 1024
  const ctx = cv.getContext('2d')!
  ctx.clearRect(0, 0, 1024, 1024)
  ctx.scale(2, 2)

  const traceWingPath = () => {
    ctx.beginPath()
    ctx.moveTo(14, 248)
    ctx.bezierCurveTo(60, 118, 225, 22, 395, 38)
    ctx.bezierCurveTo(476, 46, 502, 118, 468, 186)
    ctx.bezierCurveTo(436, 246, 362, 272, 286, 278)
    ctx.bezierCurveTo(378, 294, 412, 362, 368, 428)
    ctx.bezierCurveTo(328, 486, 232, 490, 168, 434)
    ctx.bezierCurveTo(106, 380, 54, 326, 14, 274)
    ctx.closePath()
  }

  ctx.save()
  traceWingPath()
  ctx.clip()

  const grad = ctx.createRadialGradient(35, 256, 18, 245, 240, 440)
  grad.addColorStop(0.0, 'rgba(232, 248, 252, 0.78)')
  grad.addColorStop(0.36, 'rgba(182, 228, 232, 0.58)')
  grad.addColorStop(0.72, 'rgba(188, 218, 244, 0.46)')
  grad.addColorStop(1.0, 'rgba(222, 242, 254, 0.64)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 512, 512)

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.46)'
  ctx.lineWidth = 2.2
  const veins: [number, number, number, number, number, number][] = [
    [16, 252, 165, 130, 425, 78],
    [16, 254, 210, 168, 462, 152],
    [16, 258, 200, 220, 418, 232],
    [16, 264, 185, 312, 376, 368],
    [16, 268, 150, 355, 286, 452],
  ]
  for (const [x0, y0, cx, cy, x1, y1] of veins) {
    ctx.beginPath()
    ctx.moveTo(x0, y0)
    ctx.quadraticCurveTo(cx, cy, x1, y1)
    ctx.stroke()
  }

  const drawSpark = (cx: number, cy: number, r: number, color: string) => {
    ctx.save()
    ctx.translate(cx, cy)
    ctx.fillStyle = color
    ctx.shadowColor = color
    ctx.shadowBlur = 7
    ctx.beginPath()
    for (let i = 0; i < 8; i += 1) {
      const a = (i * Math.PI) / 4
      const rad = i % 2 === 0 ? r : r * 0.30
      const px = Math.cos(a) * rad
      const py = Math.sin(a) * rad
      if (i === 0) ctx.moveTo(px, py)
      else ctx.lineTo(px, py)
    }
    ctx.closePath()
    ctx.fill()
    ctx.restore()
  }

  for (const [x, y, r] of [
    [170, 148, 11], [285, 108, 9.5], [395, 105, 12], [345, 188, 10],
    [225, 215, 8.5], [315, 342, 10.5], [230, 398, 9.5], [155, 335, 8],
  ] as const) drawSpark(x, y, r, '#ffefc0')

  for (const [x, y, r] of [
    [125, 192, 7.5], [240, 155, 6.5], [355, 145, 7.5], [435, 152, 7.5],
    [270, 245, 6.5], [345, 392, 7.5], [195, 365, 6.5],
  ] as const) drawSpark(x, y, r, '#ffffff')

  for (let i = 0; i < 84; i += 1) {
    const px = 40 + ((i * 79 + 29) % 440)
    const py = 45 + ((i * 113 + 17) % 420)
    const pr = 1.2 + (i % 3) * 1.0
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 244, 198, 0.88)' : 'rgba(255, 255, 255, 0.90)'
    ctx.beginPath()
    ctx.arc(px, py, pr, 0, Math.PI * 2)
    ctx.fill()
  }

  ctx.restore()

  ctx.save()
  traceWingPath()
  ctx.strokeStyle = 'rgba(236, 249, 255, 0.78)'
  ctx.lineWidth = 4.2
  ctx.shadowColor = 'rgba(195, 234, 252, 0.80)'
  ctx.shadowBlur = 9
  ctx.stroke()
  ctx.restore()

  const tex = new THREE.CanvasTexture(cv)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function createCeladonRibbonTexture(): THREE.CanvasTexture {
  const cv = document.createElement('canvas')
  cv.width = 128
  cv.height = 512
  const ctx = cv.getContext('2d')!

  const grad = ctx.createLinearGradient(0, 0, 0, 512)
  grad.addColorStop(0.0, 'rgba(246, 252, 255, 0.92)')
  grad.addColorStop(0.55, 'rgba(222, 244, 242, 0.84)')
  grad.addColorStop(1.0, 'rgba(196, 230, 232, 0.72)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 128, 512)

  ctx.fillStyle = 'rgba(236, 214, 152, 0.82)'
  ctx.fillRect(2, 0, 5, 512)
  ctx.fillRect(121, 0, 5, 512)

  const tex = new THREE.CanvasTexture(cv)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function createCloudBaseTexture(): THREE.CanvasTexture {
  const cv = document.createElement('canvas')
  cv.width = 512
  cv.height = 512
  const ctx = cv.getContext('2d')!

  const rg = ctx.createRadialGradient(256, 256, 30, 256, 256, 256)
  rg.addColorStop(0.0, '#f4f9fc')
  rg.addColorStop(0.58, '#ddecf4')
  rg.addColorStop(0.88, '#c5dce8')
  rg.addColorStop(1.0, '#d8c29e')
  ctx.fillStyle = rg
  ctx.fillRect(0, 0, 512, 512)

  ctx.strokeStyle = 'rgba(138, 178, 206, 0.55)'
  ctx.lineWidth = 4.5
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2
    ctx.save()
    ctx.translate(256 + Math.cos(a) * 165, 256 + Math.sin(a) * 165)
    ctx.rotate(a + Math.PI / 2)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)'
    ctx.beginPath()
    ctx.arc(-18, 0, 18, 0, Math.PI * 2)
    ctx.arc(0, -10, 22, 0, Math.PI * 2)
    ctx.arc(20, 0, 16, 0, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.arc(-18, 0, 18, Math.PI * 0.85, Math.PI * 2.05)
    ctx.arc(0, -10, 22, Math.PI * 1.05, Math.PI * 1.95)
    ctx.arc(20, 0, 16, Math.PI * 1.0, Math.PI * 2.15)
    ctx.stroke()
    ctx.restore()
  }

  ctx.strokeStyle = 'rgba(228, 202, 138, 0.75)'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.arc(256, 256, 212, 0, Math.PI * 2)
  ctx.stroke()

  const tex = new THREE.CanvasTexture(cv)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function createPetalBaseGeometry(radius: number, thickness: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape()
  const steps = 72
  for (let i = 0; i <= steps; i += 1) {
    const a = (i / steps) * Math.PI * 2
    const r = radius * (1 + Math.cos(a * 8) * 0.055)
    const x = Math.cos(a) * r
    const y = Math.sin(a) * r
    if (i === 0) shape.moveTo(x, y)
    else shape.lineTo(x, y)
  }
  shape.closePath()
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.008,
    bevelSegments: 2,
  })
  geo.rotateX(-Math.PI / 2)
  geo.translate(0, 0.005, 0)
  return geo
}

function createButterflyWingGeometry(): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(0.66, 0.72, 1, 1)
  geo.translate(0.33, 0.02, 0)
  return geo
}

function createFlowingRibbonGeometry(
  curve: THREE.CatmullRomCurve3,
  segments: number,
  topHalfWidth: number,
  bottomHalfWidth: number,
): THREE.BufferGeometry {
  const pts = curve.getPoints(segments)
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []

  for (let i = 0; i <= segments; i += 1) {
    const t = i / segments
    const p = pts[i]
    const hw = THREE.MathUtils.lerp(topHalfWidth, bottomHalfWidth, t)
    const flutter = Math.sin(t * Math.PI * 2.2) * 0.008
    positions.push(p.x - hw, p.y, p.z + flutter)
    positions.push(p.x + hw, p.y, p.z - flutter * 0.5)
    uvs.push(0, 1 - t, 1, 1 - t)
    if (i < segments) {
      const a = i * 2
      const b = a + 1
      const c = a + 2
      const d = a + 3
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

function createSoftStarGeometry(outerR: number, innerR: number, depth: number): THREE.BufferGeometry {
  const shape = new THREE.Shape()
  for (let i = 0; i < 10; i += 1) {
    const angle = (i * Math.PI) / 5 + Math.PI / 2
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

function createHelicalCrownBraid(
  radiusX: number,
  radiusZ: number,
  baseY: number,
  waves: number,
  tubeR: number,
  matA: THREE.Material,
  matB: THREE.Material,
): THREE.Group {
  const grp = new THREE.Group()
  grp.name = 'Braided_Crown'
  const steps = 96
  for (let s = 0; s < 2; s += 1) {
    const phase = s * Math.PI
    const pts: THREE.Vector3[] = []
    for (let i = 0; i < steps; i += 1) {
      const a = (i / steps) * Math.PI * 2
      const rOff = Math.sin(a * waves + phase) * 0.014
      const yOff = Math.cos(a * waves + phase) * 0.012
      pts.push(
        new THREE.Vector3(
          Math.cos(a) * (radiusX + rOff),
          baseY + Math.sin(a) * 0.012 + yOff,
          Math.sin(a) * (radiusZ + rOff) - 0.018,
        ),
      )
    }
    const curve = new THREE.CatmullRomCurve3(pts, true)
    grp.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 110, tubeR, 8, true), s === 0 ? matA : matB))
  }
  return grp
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

/** 建立獨立「月華仙子（青瓷款）」實例 */
export function createMoonFairyCeladon(): MoonFairyCeladonInstance {
  const root = new THREE.Group()
  root.name = 'moon-fairy-celadon'

  const textures: THREE.Texture[] = []
  const celadonPBR = createCeladonRobePBRMaps()
  const wingTex = createButterflyWingTexture()
  const ribbonTex = createCeladonRibbonTexture()
  const cloudBaseTex = createCloudBaseTexture()
  textures.push(celadonPBR.colorMap, celadonPBR.bumpMap, celadonPBR.aoMap, wingTex, ribbonTex, cloudBaseTex)

  // 1. 強化青瓷釉面反射 (roughness: 0.25, clearcoat: 1.0) + 淡青銀色 TSL 菲涅爾輪廓發光 (Rim Light)
  const fresnelRim = pow(clamp(float(1.0).sub(abs(dot(normalView, positionViewDirection))), 0.0, 1.0), float(2.6))
  const celadonRimColor = vec3(0.62, 0.92, 0.98)

  const matRobe = new THREE.MeshPhysicalNodeMaterial({
    map: celadonPBR.colorMap,
    bumpMap: celadonPBR.bumpMap,
    bumpScale: 0.026,
    aoMap: celadonPBR.aoMap,
    aoMapIntensity: 0.85,
    roughness: 0.25,
    metalness: 0.06,
    clearcoat: 1.0,
    clearcoatRoughness: 0.12,
    side: THREE.DoubleSide,
  })
  matRobe.emissiveNode = celadonRimColor.mul(fresnelRim).mul(0.88)

  const matCeladonSoft = new THREE.MeshPhysicalNodeMaterial({
    color: '#bce0d4',
    roughness: 0.25,
    metalness: 0.06,
    clearcoat: 1.0,
    clearcoatRoughness: 0.14,
    side: THREE.DoubleSide,
  })
  matCeladonSoft.emissiveNode = celadonRimColor.mul(fresnelRim).mul(0.75)

  const matSleeveInner = new THREE.MeshStandardMaterial({
    color: '#76a49a',
    roughness: 0.68,
    side: THREE.DoubleSide,
  })
  const matPearl = new THREE.MeshPhysicalNodeMaterial({
    color: '#faf7f0',
    roughness: 0.18,
    metalness: 0.18,
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
  })
  matPearl.emissiveNode = vec3(1.0, 0.96, 0.84).mul(0.35).add(celadonRimColor.mul(fresnelRim).mul(0.65))

  // 腰間金邊與頭頂月牙金飾：高金屬反射光澤＋柔和自發光配合 Bloom 泛光
  const matGold = new THREE.MeshPhysicalNodeMaterial({
    color: '#f5da84',
    emissive: new THREE.Color('#ffd870'),
    emissiveIntensity: 0.82,
    roughness: 0.16,
    metalness: 0.94,
    clearcoat: 0.65,
    clearcoatRoughness: 0.12,
  })
  const matSkin = new THREE.MeshStandardMaterial({
    color: '#ffe4d6',
    emissive: new THREE.Color('#e8a890'),
    emissiveIntensity: 0.03,
    roughness: 0.66,
  })
  const matHairSilverBlue = new THREE.MeshStandardMaterial({
    color: '#c4d4e6',
    emissive: new THREE.Color('#7a94b4'),
    emissiveIntensity: 0.04,
    roughness: 0.68,
    metalness: 0.06,
  })
  const matHairHighlight = new THREE.MeshStandardMaterial({
    color: '#d2e0ee',
    emissive: new THREE.Color('#8aa4c2'),
    emissiveIntensity: 0.04,
    roughness: 0.64,
    metalness: 0.06,
  })
  const matBrow = new THREE.MeshStandardMaterial({ color: '#9c92a4', roughness: 0.72 })
  const matEyelash = new THREE.MeshStandardMaterial({ color: '#574d5e', roughness: 0.50 })
  const matBlush = new THREE.MeshBasicMaterial({ color: '#f8a8b2', transparent: true, opacity: 0.48 })
  const matNoseDot = new THREE.MeshBasicMaterial({ color: '#f5a59b', transparent: true, opacity: 0.44 })
  const matMouth = new THREE.MeshStandardMaterial({ color: '#d48288', roughness: 0.55 })

  // 2. 動態流光半透明光翼（TSL Shader：由內向外流動星光脈絡＋邊緣柔和漸隱）
  const uWingGlow = uniform(0.62)
  const matWing = new THREE.MeshPhysicalNodeMaterial({
    map: wingTex,
    transparent: true,
    opacity: 0.85,
    roughness: 0.18,
    metalness: 0.10,
    clearcoat: 0.45,
    side: THREE.DoubleSide,
    depthWrite: false,
  })
  const wingSample = texture(wingTex, uv())
  const wingRadial = uv().sub(vec2(0.08, 0.5)).length()
  const veinFlow = sin(wingRadial.mul(22.0).sub(time.mul(3.6)).add(sin(uv().y.mul(14.0)).mul(1.1)))
    .mul(0.5)
    .add(0.5)
  const starVeins = pow(veinFlow, float(3.0))
  const edgeFade = smoothstep(float(0.99), float(0.78), uv().x)
    .mul(smoothstep(float(0.01), float(0.12), uv().y))
    .mul(smoothstep(float(0.99), float(0.88), uv().y))
  const wingRim = pow(clamp(float(1.0).sub(abs(dot(normalView, positionViewDirection))), 0.0, 1.0), float(2.2))

  matWing.colorNode = wingSample.rgb
  matWing.emissiveNode = mix(vec3(0.62, 0.92, 1.0), vec3(1.0, 0.94, 0.74), starVeins)
    .mul(starVeins.mul(1.35).add(wingRim.mul(0.85)).add(0.36))
    .mul(uWingGlow)
  matWing.opacityNode = wingSample.a.mul(edgeFade).mul(0.92)
  const matRibbon = new THREE.MeshStandardMaterial({
    map: ribbonTex,
    emissive: new THREE.Color('#c8e8ec'),
    emissiveIntensity: 0.24,
    roughness: 0.42,
    metalness: 0.05,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
  })
  const matWoodRim = new THREE.MeshStandardMaterial({
    color: '#d9c09c',
    emissive: new THREE.Color('#b09572'),
    emissiveIntensity: 0.14,
    roughness: 0.62,
    metalness: 0.04,
  })
  const matCloudTop = new THREE.MeshStandardMaterial({
    map: cloudBaseTex,
    emissive: new THREE.Color('#98b8ca'),
    emissiveIntensity: 0.16,
    roughness: 0.56,
    metalness: 0.04,
  })

  // 0. 薄型 8 瓣藍白雲紋花瓣底座（y = 0 對齊）
  const baseGroup = new THREE.Group()
  baseGroup.name = 'Cloud_Petal_Base'
  const baseRim = new THREE.Mesh(createPetalBaseGeometry(0.51, 0.024), matWoodRim)
  const baseTopDisc = new THREE.Mesh(new THREE.CircleGeometry(0.475, 40), matCloudTop)
  baseTopDisc.rotation.x = -Math.PI / 2
  baseTopDisc.position.y = 0.0345
  baseGroup.add(baseRim, baseTopDisc)

  // 腳底與地磚之間的柔和接觸陰影（Contact Shadow），徹底消除懸浮感
  const csCv = document.createElement('canvas')
  csCv.width = 128
  csCv.height = 128
  const csCtx = csCv.getContext('2d')!
  const csGrad = csCtx.createRadialGradient(64, 64, 12, 64, 64, 62)
  csGrad.addColorStop(0.0, 'rgba(6, 10, 18, 0.68)')
  csGrad.addColorStop(0.55, 'rgba(6, 10, 18, 0.34)')
  csGrad.addColorStop(1.0, 'rgba(6, 10, 18, 0.0)')
  csCtx.fillStyle = csGrad
  csCtx.fillRect(0, 0, 128, 128)
  const csTex = new THREE.CanvasTexture(csCv)
  csTex.colorSpace = THREE.SRGBColorSpace
  textures.push(csTex)
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.32, 1.32),
    new THREE.MeshBasicMaterial({ map: csTex, transparent: true, depthWrite: false }),
  )
  contactShadow.rotation.x = -Math.PI / 2
  contactShadow.position.y = 0.004
  baseGroup.add(contactShadow)

  root.add(baseGroup)

  const body = new THREE.Group()
  body.position.set(0, 0.034, 0)
  root.add(body)

  for (const side of [-1, 1] as const) {
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.080, 14, 10), matPearl)
    foot.scale.set(0.95, 0.52, 1.15)
    foot.position.set(side * 0.092, 0.040, 0.02)
    body.add(foot)
  }

  // 青瓷漸層立體褶皺仙袍
  const robePts = [
    new THREE.Vector2(0.46, 0.014),
    new THREE.Vector2(0.47, 0.048),
    new THREE.Vector2(0.415, 0.155),
    new THREE.Vector2(0.34, 0.295),
    new THREE.Vector2(0.25, 0.455),
    new THREE.Vector2(0.21, 0.595),
    new THREE.Vector2(0.16, 0.715),
    new THREE.Vector2(0.095, 0.755),
  ]
  const robeGeo = new THREE.LatheGeometry(robePts, 48)
  const rPos = robeGeo.attributes.position
  for (let i = 0; i < rPos.count; i += 1) {
    const x = rPos.getX(i)
    const y = rPos.getY(i)
    const z = rPos.getZ(i)
    const waveFactor = THREE.MathUtils.clamp((0.54 - y) / 0.50, 0, 1)
    if (waveFactor > 0.001) {
      const ang = Math.atan2(z, x)
      const wf2 = waveFactor * waveFactor
      const petalWave = 1 + (Math.cos(ang * 10) * 0.082 + Math.sin(ang * 5 + 0.7) * 0.022) * wf2
      const hemLift = Math.cos(ang * 10) * 0.016 * wf2
      rPos.setXYZ(i, x * petalWave, Math.max(0.010, y + hemLift), z * petalWave)
    }
  }
  robeGeo.computeVertexNormals()
  robeGeo.setAttribute('uv1', robeGeo.attributes.uv)
  robeGeo.setAttribute('uv2', robeGeo.attributes.uv)
  const robeMesh = new THREE.Mesh(robeGeo, matRobe)
  robeMesh.name = 'Celadon_Robe'
  body.add(robeMesh)

  const collarRing = new THREE.Mesh(new THREE.TorusGeometry(0.156, 0.0095, 10, 28), matPearl)
  collarRing.rotation.x = Math.PI / 2 + 0.12
  collarRing.position.set(0, 0.708, 0.01)
  body.add(collarRing)

  const waistBand = new THREE.Mesh(new THREE.TorusGeometry(0.222, 0.0085, 8, 28), matGold)
  waistBand.rotation.x = Math.PI / 2
  waistBand.position.set(0, 0.535, 0)
  body.add(waistBand)

  const chestKnot = new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 8), matPearl)
  chestKnot.scale.set(1.22, 0.85, 0.72)
  chestKnot.position.set(0, 0.542, 0.228)
  body.add(chestKnot)

  const chestRibbons: THREE.Mesh[] = []
  for (const side of [-1, 1] as const) {
    const ribbonCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.020, 0.538, 0.236),
      new THREE.Vector3(side * 0.078, 0.425, 0.302),
      new THREE.Vector3(side * 0.056, 0.295, 0.382),
      new THREE.Vector3(side * 0.126, 0.175, 0.452),
      new THREE.Vector3(side * 0.104, 0.068, 0.506),
    ])
    const ribbon = new THREE.Mesh(createFlowingRibbonGeometry(ribbonCurve, 22, 0.015, 0.030), matRibbon)
    ribbon.name = 'Chest_Ribbon'
    const tipStar = new THREE.Mesh(createSoftStarGeometry(0.015, 0.007, 0.006), matGold)
    tipStar.position.set(side * 0.104, 0.068, 0.510)
    ribbon.add(tipStar)
    body.add(ribbon)
    chestRibbons.push(ribbon)
  }

  const sideRibbons: THREE.Mesh[] = []
  for (const side of [-1, 1] as const) {
    const sideCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.228, 0.532, 0.01),
      new THREE.Vector3(side * 0.335, 0.405, -0.025),
      new THREE.Vector3(side * 0.392, 0.255, 0.032),
      new THREE.Vector3(side * 0.488, 0.115, -0.015),
    ])
    const sideRibbon = new THREE.Mesh(createFlowingRibbonGeometry(sideCurve, 18, 0.012, 0.024), matRibbon)
    sideRibbon.name = 'Side_Ribbon'
    body.add(sideRibbon)
    sideRibbons.push(sideRibbon)
  }

  // 統一 prayerArmsPivot（左右寬袖＋袖裡＋細金袖口＋腕部＋水滴合十雙手）
  const prayerArmsPivot = new THREE.Group()
  prayerArmsPivot.name = 'prayerArmsPivot'
  prayerArmsPivot.position.set(0, 0.615, 0.065)
  body.add(prayerArmsPivot)

  const sleevePts = [
    new THREE.Vector2(0.058, 0.0),
    new THREE.Vector2(0.072, 0.055),
    new THREE.Vector2(0.088, 0.145),
    new THREE.Vector2(0.098, 0.225),
    new THREE.Vector2(0.094, 0.252),
  ]
  const sleeveGeo = new THREE.LatheGeometry(sleevePts, 20)

  const handTeardropPts = [
    new THREE.Vector2(0.002, -0.054),
    new THREE.Vector2(0.032, -0.044),
    new THREE.Vector2(0.044, -0.012),
    new THREE.Vector2(0.040, 0.024),
    new THREE.Vector2(0.025, 0.056),
    new THREE.Vector2(0.009, 0.078),
    new THREE.Vector2(0.001, 0.086),
  ]
  const handGeo = new THREE.LatheGeometry(handTeardropPts, 16)
  const upVec = new THREE.Vector3(0, 1, 0)

  for (const side of [-1, 1] as const) {
    const shoulderPos = new THREE.Vector3(side * 0.162, 0.032, 0.005)
    const wristPos = new THREE.Vector3(side * 0.044, -0.052, 0.214)
    const dir = new THREE.Vector3().subVectors(wristPos, shoulderPos).normalize()

    const sleeveGroup = new THREE.Group()
    sleeveGroup.name = side < 0 ? 'Sleeve_Left' : 'Sleeve_Right'
    sleeveGroup.position.copy(shoulderPos)
    sleeveGroup.quaternion.setFromUnitVectors(upVec, dir)

    sleeveGroup.add(new THREE.Mesh(new THREE.SphereGeometry(0.064, 14, 10), matCeladonSoft))
    const sleeveOuter = new THREE.Mesh(sleeveGeo, matCeladonSoft)
    sleeveOuter.scale.set(0.95, 1.0, 1.16)
    sleeveGroup.add(sleeveOuter)

    const sleeveLining = new THREE.Mesh(
      new THREE.CylinderGeometry(0.078, 0.042, 0.075, 16, 1, true),
      matSleeveInner,
    )
    sleeveLining.scale.set(0.94, 1.0, 1.12)
    sleeveLining.position.y = 0.215
    sleeveGroup.add(sleeveLining)

    const sleeveCuff = new THREE.Mesh(new THREE.TorusGeometry(0.092, 0.0055, 8, 22), matGold)
    sleeveCuff.rotation.x = Math.PI / 2
    sleeveCuff.scale.set(0.95, 1.16, 1.0)
    sleeveCuff.position.y = 0.248
    sleeveGroup.add(sleeveCuff)

    const wristBridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.027, 0.052, 6, 10), matSkin)
    wristBridge.position.y = 0.238
    sleeveGroup.add(wristBridge)

    prayerArmsPivot.add(sleeveGroup)

    const hand = new THREE.Mesh(handGeo, matSkin)
    hand.name = side < 0 ? 'Hand_Left' : 'Hand_Right'
    hand.scale.set(0.74, 1.06, 1.05)
    hand.position.set(side * 0.021, -0.024, 0.234)
    hand.rotation.set(0.14, side * -0.10, side * 0.13)
    prayerArmsPivot.add(hand)
  }

  // 半透明珠光星塵蝶翼
  const wingGeo = createButterflyWingGeometry()
  const wingL = new THREE.Group()
  wingL.name = 'Wing_Left'
  wingL.position.set(-0.045, 0.60, -0.165)
  wingL.rotation.y = Math.PI - 0.34
  wingL.add(new THREE.Mesh(wingGeo, matWing))
  body.add(wingL)

  const wingR = new THREE.Group()
  wingR.name = 'Wing_Right'
  wingR.position.set(0.045, 0.60, -0.165)
  wingR.rotation.y = 0.34
  wingR.add(new THREE.Mesh(wingGeo, matWing))
  body.add(wingR)

  const glowLight = new THREE.PointLight('#fff4ea', 0.42, 2.2, 1.7)
  glowLight.position.set(0, 0.92, 0.56)
  body.add(glowLight)

  // 頭部與銀藍螺旋編髮＋閉眼微笑
  const head = new THREE.Group()
  head.name = 'Head_Ball'
  head.position.set(0, 1.00, 0)
  body.add(head)

  const face = new THREE.Mesh(new THREE.SphereGeometry(0.305, 24, 18), matSkin)
  face.name = 'Face_Skin'
  face.scale.set(1.06, 0.96, 0.98)
  head.add(face)

  for (const side of [-1, 1] as const) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 10), matSkin)
    ear.scale.set(0.72, 0.94, 0.72)
    ear.position.set(side * 0.305, -0.02, 0.015)
    head.add(ear)

    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.0042, 0.022, 4, 6), matBrow)
    brow.name = 'Soft_Eyebrow'
    brow.position.set(side * 0.118, 0.026, 0.289)
    brow.rotation.z = Math.PI / 2 + side * -0.18
    brow.rotation.y = side * 0.34
    head.add(brow)

    const lashCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.068, -0.020, 0.292),
      new THREE.Vector3(side * 0.118, -0.042, 0.285),
      new THREE.Vector3(side * 0.168, -0.024, 0.262),
    ])
    const lash = new THREE.Mesh(new THREE.TubeGeometry(lashCurve, 14, 0.0078, 8, false), matEyelash)
    lash.name = 'Closed_Eye_Lash'
    head.add(lash)

    const flick = new THREE.Mesh(new THREE.CapsuleGeometry(0.0040, 0.016, 4, 6), matEyelash)
    flick.position.set(side * 0.175, -0.016, 0.256)
    flick.rotation.z = side * -0.75
    flick.rotation.y = side * 0.45
    head.add(flick)

    const blush = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), matBlush)
    blush.scale.set(1.24, 0.64, 0.30)
    blush.position.set(side * 0.172, -0.088, 0.268)
    blush.rotation.y = side * 0.42
    head.add(blush)
  }

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.011, 10, 8), matNoseDot)
  nose.scale.set(1.15, 0.85, 0.18)
  nose.position.set(0, -0.056, 0.301)
  head.add(nose)

  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.0042, 8, 16, Math.PI), matMouth)
  smile.name = 'Gentle_Smile'
  smile.rotation.z = Math.PI
  smile.position.set(0, -0.092, 0.299)
  head.add(smile)

  const hairBack = new THREE.Mesh(
    new THREE.SphereGeometry(0.326, 24, 18, Math.PI * 0.72, Math.PI * 1.56, 0, Math.PI * 0.88),
    matHairSilverBlue,
  )
  hairBack.name = 'SilverBlue_Hair'
  hairBack.scale.set(1.06, 1.00, 1.04)
  hairBack.position.set(0, 0.020, -0.032)
  head.add(hairBack)

  const hairTop = new THREE.Mesh(
    new THREE.SphereGeometry(0.342, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.48),
    matHairSilverBlue,
  )
  hairTop.scale.set(1.06, 1.01, 1.05)
  hairTop.rotation.x = -0.26
  hairTop.position.set(0, 0.032, -0.024)
  head.add(hairTop)

  const backHairTail = new THREE.Mesh(new THREE.SphereGeometry(0.24, 20, 14), matHairSilverBlue)
  backHairTail.scale.set(1.22, 0.85, 0.72)
  backHairTail.position.set(0, -0.22, -0.20)
  head.add(backHairTail)

  for (const side of [-1, 1] as const) {
    const mainCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.014, 0.285, 0.155),
      new THREE.Vector3(side * 0.095, 0.225, 0.245),
      new THREE.Vector3(side * 0.192, 0.125, 0.248),
      new THREE.Vector3(side * 0.252, 0.018, 0.205),
    ])
    head.add(new THREE.Mesh(createCurvedHairLockGeometry(mainCurve, 16, 0.068, 0.032), matHairHighlight))

    const midCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.028, 0.292, 0.132),
      new THREE.Vector3(side * 0.145, 0.215, 0.225),
      new THREE.Vector3(side * 0.245, 0.102, 0.202),
      new THREE.Vector3(side * 0.288, -0.028, 0.135),
    ])
    head.add(new THREE.Mesh(createCurvedHairLockGeometry(midCurve, 16, 0.066, 0.030), matHairSilverBlue))

    const wispCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.038, 0.268, 0.195),
      new THREE.Vector3(side * 0.118, 0.188, 0.268),
      new THREE.Vector3(side * 0.176, 0.088, 0.268),
    ])
    head.add(new THREE.Mesh(createCurvedHairLockGeometry(wispCurve, 14, 0.036, 0.020), matHairHighlight))

    const templeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.125, 0.268, 0.125),
      new THREE.Vector3(side * 0.258, 0.155, 0.155),
      new THREE.Vector3(side * 0.308, 0.012, 0.118),
      new THREE.Vector3(side * 0.282, -0.108, 0.102),
    ])
    head.add(new THREE.Mesh(createCurvedHairLockGeometry(templeCurve, 16, 0.056, 0.028), matHairSilverBlue))
  }

  head.add(createHelicalCrownBraid(0.278, 0.272, 0.238, 11, 0.024, matHairHighlight, matHairSilverBlue))

  for (const side of [-1, 1] as const) {
    const sideBraid = new THREE.Group()
    sideBraid.name = side < 0 ? 'Side_Braid_Left' : 'Side_Braid_Right'
    sideBraid.position.set(side * 0.264, -0.082, 0.116)
    sideBraid.add(
      new THREE.Mesh(createTaperedHelixBraidStrand(side, 0), matHairHighlight),
      new THREE.Mesh(createTaperedHelixBraidStrand(side, Math.PI), matHairSilverBlue),
    )
    const tie = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.0052, 8, 14), matGold)
    tie.rotation.x = Math.PI / 2
    tie.position.set(side * 0.028, -0.224, 0.044)
    sideBraid.add(tie)
    const tipStar = new THREE.Mesh(createSoftStarGeometry(0.024, 0.0115, 0.008), matGold)
    tipStar.position.set(side * 0.031, -0.256, 0.048)
    sideBraid.add(tipStar)
    head.add(sideBraid)
  }

  const crescentGroup = new THREE.Group()
  crescentGroup.name = 'Crescent_Hairpin'
  crescentGroup.position.set(0.246, 0.232, 0.278)
  crescentGroup.rotation.set(-0.14, 0.42, -0.22)
  crescentGroup.add(new THREE.Mesh(createCrescentMoonGeometry(0.075, 0.018), matPearl))
  const dangleChain = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.046, 6), matGold)
  dangleChain.position.set(0.014, -0.068, 0.006)
  crescentGroup.add(dangleChain)
  const dangleStar = new THREE.Mesh(createSoftStarGeometry(0.026, 0.0125, 0.009), matGold)
  dangleStar.position.set(0.014, -0.098, 0.008)
  crescentGroup.add(dangleStar)
  head.add(crescentGroup)

  const leftMoon = new THREE.Mesh(createCrescentMoonGeometry(0.038, 0.011), matGold)
  leftMoon.position.set(-0.238, 0.218, 0.258)
  leftMoon.rotation.set(-0.15, -0.45, 0.35)
  head.add(leftMoon)

  const leftStar = new THREE.Mesh(createSoftStarGeometry(0.022, 0.010, 0.008), matPearl)
  leftStar.position.set(-0.195, 0.256, 0.272)
  leftStar.rotation.y = -0.32
  head.add(leftStar)

  // 徑向漸層星芒點紋理（取代實心圓球粒子，搭配 AdditiveBlending + Bloom 泛光）
  const starCv = document.createElement('canvas')
  starCv.width = 64
  starCv.height = 64
  const starCtx = starCv.getContext('2d')!
  const starGrad = starCtx.createRadialGradient(32, 32, 0, 32, 32, 30)
  starGrad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)')
  starGrad.addColorStop(0.28, 'rgba(220, 244, 255, 0.85)')
  starGrad.addColorStop(0.65, 'rgba(150, 215, 255, 0.25)')
  starGrad.addColorStop(1.0, 'rgba(120, 195, 255, 0.0)')
  starCtx.fillStyle = starGrad
  starCtx.fillRect(0, 0, 64, 64)
  const starPointTex = new THREE.CanvasTexture(starCv)
  starPointTex.colorSpace = THREE.SRGBColorSpace
  textures.push(starPointTex)

  const particleParent = new THREE.Group()
  particleParent.name = 'Floating_Particles'
  root.add(particleParent)
  const particles: FloatingParticleItem[] = []
  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * Math.PI * 2 + 0.42
    const radius = 0.68 + (i % 3) * 0.075
    const py = 0.24 + ((i * 0.19) % 0.72)
    const pMat = new THREE.SpriteNodeMaterial({
      map: starPointTex,
      color: i % 2 === 0 ? '#ffe59c' : '#a8e4ff',
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.68,
    })
    const pSprite = new THREE.Sprite(pMat)
    pSprite.scale.setScalar(0.068 + (i % 3) * 0.018)
    const basePos = new THREE.Vector3(Math.cos(angle) * radius, py, Math.sin(angle) * radius)
    pSprite.position.copy(basePos)
    particleParent.add(pSprite)
    particles.push({
      mesh: pSprite,
      basePos,
      speed: 1.15 + (i % 4) * 0.24,
      phase: i * 0.85,
      amp: 0.032 + (i % 3) * 0.010,
    })
  }

  // 較稀疏的星塵保留環繞效果，避免亮點覆蓋臉部與服飾。
  const STARDUST_COUNT = 110
  const sdPosArr = new Float32Array(STARDUST_COUNT * 4) // x, y, z, angle
  const sdMetaArr = new Float32Array(STARDUST_COUNT * 4) // radius, riseSpeed, colorMix, size
  for (let i = 0; i < STARDUST_COUNT; i += 1) {
    let n = Math.imul(i + 1, 1597334677) ^ Math.imul(i + 13, 3812015801)
    n = Math.imul(n ^ (n >>> 16), 2246822519)
    const h1 = ((n ^ (n >>> 13)) >>> 0) / 4294967296
    const h2 = (((Math.imul(i + 7, 2246822519) >>> 0) % 10000) / 10000)
    const h3 = (((Math.imul(i + 29, 1597334677) >>> 0) % 10000) / 10000)

    const ang = h1 * Math.PI * 2
    const rad = 0.55 + h2 * 0.27
    const py = 0.08 + h3 * 1.32
    sdPosArr[i * 4] = Math.cos(ang) * rad
    sdPosArr[i * 4 + 1] = py
    sdPosArr[i * 4 + 2] = Math.sin(ang) * rad
    sdPosArr[i * 4 + 3] = ang

    sdMetaArr[i * 4] = rad
    sdMetaArr[i * 4 + 1] = 0.18 + h2 * 0.24
    sdMetaArr[i * 4 + 2] = h3 // 0 = 冰藍, 1 = 淡金
    sdMetaArr[i * 4 + 3] = 0.018 + h1 * 0.019
  }
  const sdPosBuf = instancedArray(sdPosArr, 'vec4')
  const sdMetaBuf = instancedArray(sdMetaArr, 'vec4')
  const uSdDt = uniform(1 / 60)
  const uTrailLocal = uniform(new THREE.Vector3(0, 0, 0))

  const stardustCompute = compute(
    Fn(() => {
      const idx = instanceIndex
      const p = sdPosBuf.element(idx).toVar()
      const m = sdMetaBuf.element(idx)

      const newAng = p.w.add(m.y.mul(3.2).mul(uSdDt))
      const newY = p.y.add(m.y.mul(uSdDt))
      const wrapY = newY.greaterThan(1.42).select(float(0.08), newY)
      const heightRatio = clamp(wrapY.div(1.42), 0.0, 1.0)
      const spiralR = m.x.mul(float(1.0).sub(heightRatio.mul(0.28)))

      // 螺旋軌道結合角色移動拖尾偏移
      const targetX = cos(newAng).mul(spiralR).add(uTrailLocal.x.mul(heightRatio.mul(1.8).add(0.4)))
      const targetZ = sin(newAng).mul(spiralR).add(uTrailLocal.z.mul(heightRatio.mul(1.8).add(0.4)))

      p.x.assign(mix(p.x, targetX, clamp(uSdDt.mul(9.0), 0.05, 0.6)))
      p.y.assign(wrapY)
      p.z.assign(mix(p.z, targetZ, clamp(uSdDt.mul(9.0), 0.05, 0.6)))
      p.w.assign(newAng)

      sdPosBuf.element(idx).assign(p)
    })(),
    STARDUST_COUNT,
  )

  const sdSpriteMat = new THREE.SpriteNodeMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
  const sdPNode = sdPosBuf.toAttribute()
  const sdMNode = sdMetaBuf.toAttribute()
  const sdPulse = sin(time.mul(3.1).add(hash(instanceIndex).mul(6.28))).mul(0.38).add(0.62)
  const sdFalloff = smoothstep(float(0.5), float(0.0), uv().sub(0.5).length())
  sdSpriteMat.positionNode = sdPNode.xyz
  sdSpriteMat.scaleNode = sdMNode.w.mul(sdPulse.mul(0.4).add(0.75))
  sdSpriteMat.colorNode = mix(color('#9CE0FF'), color('#FFE29A'), sdMNode.z)
  sdSpriteMat.opacityNode = sdFalloff.mul(sdPulse).mul(0.52)

  const stardustSprite = new THREE.Sprite(sdSpriteMat)
  stardustSprite.name = 'MoonFairy_WebGPU_Spiral_Stardust'
  stardustSprite.count = STARDUST_COUNT
  stardustSprite.frustumCulled = false
  stardustSprite.visible = true
  root.add(stardustSprite)

  // 4. 接地光影強化：開啟月華仙子本體實心部件即時投射與接收柔和自陰影
  root.traverse(obj => {
    if (obj instanceof THREE.Mesh && obj !== contactShadow && obj.material !== matWing && obj.material !== matRibbon) {
      const mat = obj.material as THREE.Material
      const isTransparent = Boolean(mat?.transparent)
      obj.castShadow = !isTransparent
      obj.receiveShadow = !isTransparent
    }
  })

  let walk = 0
  let phase = 0
  let bowBlend = 0
  let interactTimer = 0
  const prevWorldPos = new THREE.Vector3()
  const curWorldPos = new THREE.Vector3()
  const invWorldQuat = new THREE.Quaternion()
  const deltaTrail = new THREE.Vector3()
  let hasPrevWorld = false

  return {
    root,
    getGpuComputeNodes(dt: number) {
      if (!stardustSprite.visible) return []
      uSdDt.value = Math.min(0.05, Math.max(0.001, dt))
      return [stardustCompute]
    },
    triggerInteract() {
      interactTimer = 1.0
    },
    update(dt: number, time: number, speed: number, reducedMotion: boolean, bow = 0, cameraPos?: THREE.Vector3) {
      let closeGreetYaw = 0
      let closeGreetPitch = 0
      if (cameraPos) {
        root.getWorldPosition(curWorldPos)
        const dx = cameraPos.x - curWorldPos.x
        const dz = cameraPos.z - curWorldPos.z
        const dist = Math.hypot(dx, dz)
        if (dist < 4.0 && dist > 0.25) {
          const worldYaw = Math.atan2(dx, dz)
          let localYaw = worldYaw - root.rotation.y
          while (localYaw > Math.PI) localYaw -= Math.PI * 2
          while (localYaw < -Math.PI) localYaw += Math.PI * 2
          closeGreetYaw = THREE.MathUtils.clamp(localYaw, -0.34, 0.34)
          closeGreetPitch = 0.08 + Math.sin(time * 2.8) * 0.03
        }
      }
      // 計算角色移動方向在本地座標下的拖尾向量，傳入 GPU Compute Shader
      root.getWorldPosition(curWorldPos)
      if (hasPrevWorld) {
        deltaTrail.subVectors(prevWorldPos, curWorldPos)
        root.getWorldQuaternion(invWorldQuat).invert()
        deltaTrail.applyQuaternion(invWorldQuat)
        deltaTrail.clampLength(0, 0.35)
        uTrailLocal.value.lerp(deltaTrail.multiplyScalar(2.4), Math.min(1, dt * 8))
      } else {
        hasPrevWorld = true
      }
      prevWorldPos.copy(curWorldPos)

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

      body.position.y = 0.034 + hop + Math.max(0, Math.sin(time * 1.9) * 0.008 * (1 - walk) * motion)
      body.rotation.x = bowTilt * 0.52
      body.rotation.z = Math.sin(phase * 0.5) * 0.032 * walk * motion
      body.scale.set(1, 1 + breathe, 1)

      head.rotation.x = bowTilt * 0.82 + Math.sin(time * 1.9 - 0.28) * 0.022 * (1 - walk) * motion + closeGreetPitch * (1 - walk)
      head.rotation.y = THREE.MathUtils.damp(head.rotation.y, closeGreetYaw * (1 - walk), 5.5, dt)
      prayerArmsPivot.rotation.x = -0.24 * k + Math.sin(time * 1.9 - 0.14) * 0.026 * (1 - walk) * motion

      for (let i = 0; i < chestRibbons.length; i += 1) {
        const side = i === 0 ? -1 : 1
        chestRibbons[i].rotation.z = Math.sin(time * 1.7 - 0.55 + i * 1.1) * 0.024 * motion * side
      }
      for (let i = 0; i < sideRibbons.length; i += 1) {
        const side = i === 0 ? -1 : 1
        sideRibbons[i].rotation.z = Math.sin(time * 1.7 - 0.85 + i * 0.9) * 0.032 * motion * side
      }

      const wingFlap = Math.sin(time * 2.4) * 0.095 * motion + 0.12 * k
      wingL.rotation.y = Math.PI - 0.34 - wingFlap
      wingR.rotation.y = 0.34 + wingFlap
      uWingGlow.value = 0.58 + Math.sin(time * 2.2) * 0.12 * motion + 0.32 * k
      glowLight.intensity = 0.38 + Math.sin(time * 2.4) * 0.04 * motion + 0.16 * k

      const orbitAngle = time * 0.26 * motion
      particleParent.rotation.y = orbitAngle
      const cosA = Math.cos(orbitAngle)
      const sinA = Math.sin(orbitAngle)
      for (const p of particles) {
        const py = p.basePos.y + Math.sin(time * p.speed + p.phase) * p.amp * motion
        p.mesh.position.y = py
        const lx = p.basePos.x * cosA + p.basePos.z * sinA
        const lz = -p.basePos.x * sinA + p.basePos.z * cosA
        p.mesh.visible = !(lz > 0.36 && Math.abs(lx) < 0.42 && py > 0.48)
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
