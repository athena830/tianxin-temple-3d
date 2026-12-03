import * as THREE from 'three/webgpu'
import {
  Fn,
  clamp,
  color,
  compute,
  cos,
  float,
  hash,
  instanceIndex,
  instancedArray,
  instancedBufferAttribute,
  mix,
  positionLocal,
  positionWorld,
  sin,
  smoothstep,
  texture,
  time,
  uniform,
  uv,
  vec2,
  vec3,
} from 'three/tsl'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/** 確定性整數雜湊 */
function hash2D(x: number, y: number): number {
  let n = Math.imul(x, 1597334677) ^ Math.imul(y, 3812015801)
  n = Math.imul(n ^ (n >>> 16), 2246822519)
  return ((n ^ (n >>> 13)) >>> 0) / 4294967296
}

function smoothstep01(t: number): number {
  return t * t * (3 - 2 * t)
}

function valueNoise2D(x: number, y: number): number {
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const fx = smoothstep01(x - xi)
  const fy = smoothstep01(y - yi)
  const v00 = hash2D(xi, yi)
  const v10 = hash2D(xi + 1, yi)
  const v01 = hash2D(xi, yi + 1)
  const v11 = hash2D(xi + 1, yi + 1)
  const nx0 = v00 + (v10 - v00) * fx
  const nx1 = v01 + (v11 - v01) * fx
  return nx0 + (nx1 - nx0) * fy
}

/** 1024×1024 暖琥珀花梨木象棋棋盤（九宮格、楚河漢界與星位線） */
function createChessboardTexture(): THREE.CanvasTexture {
  const S = 1024
  const cv = document.createElement('canvas')
  cv.width = S
  cv.height = S
  const ctx = cv.getContext('2d')!

  const img = ctx.createImageData(S, S)
  for (let y = 0; y < S; y += 1) {
    for (let x = 0; x < S; x += 1) {
      const grain = Math.sin(x * 0.045 + valueNoise2D(x * 0.015, y * 0.008) * 6.5) * 0.5 + 0.5
      const fine = valueNoise2D(x * 0.12, y * 0.025)
      const m = grain * 0.65 + fine * 0.35
      const idx = (y * S + x) * 4
      img.data[idx] = Math.round(184 + m * 28)
      img.data[idx + 1] = Math.round(124 + m * 24)
      img.data[idx + 2] = Math.round(58 + m * 18)
      img.data[idx + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)

  const padX = 112
  const padY = 82
  const stepX = (S - padX * 2) / 8
  const stepY = (S - padY * 2) / 9
  const gx = (c: number) => padX + c * stepX
  const gy = (r: number) => padY + r * stepY

  ctx.strokeStyle = '#2a160c'
  ctx.lineWidth = 6
  ctx.strokeRect(padX - 18, padY - 18, S - padX * 2 + 36, S - padY * 2 + 36)

  ctx.lineWidth = 3.2
  for (let r = 0; r < 10; r += 1) {
    ctx.beginPath()
    ctx.moveTo(gx(0), gy(r))
    ctx.lineTo(gx(8), gy(r))
    ctx.stroke()
  }
  for (let c = 0; c < 9; c += 1) {
    if (c === 0 || c === 8) {
      ctx.beginPath()
      ctx.moveTo(gx(c), gy(0))
      ctx.lineTo(gx(c), gy(9))
      ctx.stroke()
    } else {
      ctx.beginPath()
      ctx.moveTo(gx(c), gy(0))
      ctx.lineTo(gx(c), gy(4))
      ctx.moveTo(gx(c), gy(5))
      ctx.lineTo(gx(c), gy(9))
      ctx.stroke()
    }
  }

  ctx.beginPath()
  ctx.moveTo(gx(3), gy(0))
  ctx.lineTo(gx(5), gy(2))
  ctx.moveTo(gx(5), gy(0))
  ctx.lineTo(gx(3), gy(2))
  ctx.moveTo(gx(3), gy(7))
  ctx.lineTo(gx(5), gy(9))
  ctx.moveTo(gx(5), gy(7))
  ctx.lineTo(gx(3), gy(9))
  ctx.stroke()

  const drawStarMark = (c: number, r: number) => {
    const cx = gx(c)
    const cy = gy(r)
    const d = 8
    const len = 16
    for (const sx of [-1, 1]) {
      if (c === 0 && sx < 0) continue
      if (c === 8 && sx > 0) continue
      for (const sy of [-1, 1]) {
        ctx.beginPath()
        ctx.moveTo(cx + sx * d, cy + sy * (d + len))
        ctx.lineTo(cx + sx * d, cy + sy * d)
        ctx.lineTo(cx + sx * (d + len), cy + sy * d)
        ctx.stroke()
      }
    }
  }
  for (const [c, r] of [
    [1, 2], [7, 2], [1, 7], [7, 7],
    [0, 3], [2, 3], [4, 3], [6, 3], [8, 3],
    [0, 6], [2, 6], [4, 6], [6, 6], [8, 6],
  ]) {
    drawStarMark(c, r)
  }

  ctx.fillStyle = '#2d180c'
  ctx.font = 'bold 54px "Noto Serif TC", "DFKai-SB", "BiauKai", serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('楚  河', gx(2), (gy(4) + gy(5)) * 0.5)
  ctx.fillText('漢  界', gx(6), (gy(4) + gy(5)) * 0.5)

  const tex = new THREE.CanvasTexture(cv)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  tex.needsUpdate = true
  return tex
}

const CHESS_GLYPHS = [
  '帥', '仕', '相', '俥', '傌', '炮', '兵',
  '將', '士', '象', '車', '馬', '包', '卒',
] as const

function createChessPieceAtlas(): THREE.CanvasTexture {
  const cols = 7
  const rows = 2
  const cellW = 256
  const cellH = 256
  const cv = document.createElement('canvas')
  cv.width = cols * cellW
  cv.height = rows * cellH
  const ctx = cv.getContext('2d')!

  for (let i = 0; i < CHESS_GLYPHS.length; i += 1) {
    const col = i % cols
    const row = Math.floor(i / cols)
    const ox = col * cellW
    const oy = row * cellH
    const cx = ox + cellW * 0.5
    const cy = oy + cellH * 0.5
    const isRed = row === 0

    const grad = ctx.createRadialGradient(cx - 18, cy - 18, 12, cx, cy, 122)
    grad.addColorStop(0.0, '#723a22')
    grad.addColorStop(0.75, '#4b2313')
    grad.addColorStop(1.0, '#2e140a')
    ctx.fillStyle = grad
    ctx.fillRect(ox, oy, cellW, cellH)

    const ink = isRed ? '#d43a2c' : '#181818'
    const rimHighlight = isRed ? '#f0a672' : '#c8b28a'
    ctx.strokeStyle = rimHighlight
    ctx.lineWidth = 6
    ctx.beginPath()
    ctx.arc(cx, cy, 98, 0, Math.PI * 2)
    ctx.stroke()

    ctx.strokeStyle = ink
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.arc(cx, cy, 88, 0, Math.PI * 2)
    ctx.stroke()

    ctx.save()
    ctx.font = 'bold 124px "Noto Serif TC", "DFKai-SB", "BiauKai", serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.lineWidth = 6
    ctx.strokeStyle = isRed ? '#f6d8b8' : '#d8c8a8'
    ctx.strokeText(CHESS_GLYPHS[i], cx, cy + 4)
    ctx.fillStyle = isRed ? '#a8241c' : '#1e1e1e'
    ctx.fillText(CHESS_GLYPHS[i], cx, cy + 4)
    ctx.restore()
  }

  const tex = new THREE.CanvasTexture(cv)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

function createLanternSilkTexture(): THREE.CanvasTexture {
  const S = 512
  const cv = document.createElement('canvas')
  cv.width = S
  cv.height = S
  const ctx = cv.getContext('2d')!

  const grad = ctx.createLinearGradient(0, 0, 0, S)
  grad.addColorStop(0.0, '#e3964a')
  grad.addColorStop(0.5, '#ffca7a')
  grad.addColorStop(1.0, '#d87e38')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, S, S)

  ctx.fillStyle = 'rgba(255, 245, 220, 0.14)'
  for (let y = 0; y < S; y += 6) {
    ctx.fillRect(0, y, S, 2)
  }

  ctx.strokeStyle = 'rgba(130, 42, 16, 0.52)'
  ctx.lineWidth = 4.5
  for (let i = 0; i < 6; i += 1) {
    const cx = 42 + i * 85
    ctx.beginPath()
    ctx.arc(cx, 120, 22, Math.PI * 0.9, Math.PI * 2.1)
    ctx.stroke()

    for (let bar = 0; bar < 3; bar += 1) {
      const by = 230 + bar * 24
      if ((i + bar) % 2 === 0) {
        ctx.beginPath()
        ctx.moveTo(cx - 22, by)
        ctx.lineTo(cx + 22, by)
        ctx.stroke()
      } else {
        ctx.beginPath()
        ctx.moveTo(cx - 22, by)
        ctx.lineTo(cx - 5, by)
        ctx.moveTo(cx + 5, by)
        ctx.lineTo(cx + 22, by)
        ctx.stroke()
      }
    }
  }

  const tex = new THREE.CanvasTexture(cv)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = THREE.RepeatWrapping
  tex.needsUpdate = true
  return tex
}

function createTableSkirtTexture(): THREE.CanvasTexture {
  const S = 512
  const cv = document.createElement('canvas')
  cv.width = S
  cv.height = S
  const ctx = cv.getContext('2d')!

  const grad = ctx.createLinearGradient(0, 0, 0, S)
  grad.addColorStop(0.0, '#5a1e18')
  grad.addColorStop(0.8, '#421510')
  grad.addColorStop(1.0, '#2b0d09')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, S, S)

  ctx.strokeStyle = '#d4aa58'
  ctx.lineWidth = 8
  ctx.strokeRect(20, 20, S - 40, S - 40)
  ctx.lineWidth = 3
  ctx.strokeRect(36, 36, S - 72, S - 72)

  ctx.save()
  ctx.translate(256, 256)
  ctx.strokeStyle = '#e0bb68'
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.arc(0, 0, 92, 0, Math.PI * 2)
  ctx.stroke()
  for (let k = 0; k < 8; k += 1) {
    ctx.rotate(Math.PI / 4)
    ctx.beginPath()
    ctx.ellipse(0, -56, 18, 34, 0, 0, Math.PI * 2)
    ctx.stroke()
  }
  ctx.restore()

  const tex = new THREE.CanvasTexture(cv)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

function createPlaqueTexture(text: string): THREE.CanvasTexture {
  const W = 512
  const H = 160
  const cv = document.createElement('canvas')
  cv.width = W
  cv.height = H
  const ctx = cv.getContext('2d')!

  ctx.fillStyle = '#24140d'
  ctx.fillRect(0, 0, W, H)
  ctx.strokeStyle = '#d8ad56'
  ctx.lineWidth = 8
  ctx.strokeRect(10, 10, W - 20, H - 20)
  ctx.lineWidth = 2.5
  ctx.strokeRect(20, 20, W - 40, H - 40)

  ctx.fillStyle = '#f3d482'
  ctx.font = 'bold 74px "Noto Serif TC", "DFKai-SB", "BiauKai", serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, W / 2, H / 2 + 4)

  const tex = new THREE.CanvasTexture(cv)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

function mergePart(
  geos: THREE.BufferGeometry[],
  mat: THREE.Material,
  name: string,
  castShadow = true,
  receiveShadow = true,
): THREE.Mesh {
  const normalized = geos.map(g => {
    const c = g.index ? g.toNonIndexed() : g.clone()
    if (!c.attributes.uv) {
      const count = c.attributes.position.count
      c.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2))
    }
    return c
  })
  const merged = mergeGeometries(normalized, false)
  for (const g of normalized) g.dispose()
  const mesh = new THREE.Mesh(merged, mat)
  mesh.name = name
  mesh.castShadow = castShadow
  mesh.receiveShadow = receiveShadow
  return mesh
}

function addBox(
  list: THREE.BufferGeometry[],
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
  rz = 0,
): void {
  const g = new THREE.BoxGeometry(w, h, d)
  if (rx) g.rotateX(rx)
  if (ry) g.rotateY(ry)
  if (rz) g.rotateZ(rz)
  g.translate(x, y, z)
  list.push(g)
}

function addCyl(
  list: THREE.BufferGeometry[],
  rt: number,
  rb: number,
  h: number,
  segs: number,
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
  rz = 0,
): void {
  const g = new THREE.CylinderGeometry(rt, rb, h, segs)
  if (rx) g.rotateX(rx)
  if (ry) g.rotateY(ry)
  if (rz) g.rotateZ(rz)
  g.translate(x, y, z)
  list.push(g)
}

function getChessEndgameLayout(): { col: number; row: number; glyphIdx: number }[] {
  return [
    { col: 4, row: 0, glyphIdx: 7 },
    { col: 3, row: 0, glyphIdx: 8 },
    { col: 5, row: 1, glyphIdx: 8 },
    { col: 2, row: 0, glyphIdx: 9 },
    { col: 4, row: 2, glyphIdx: 9 },
    { col: 1, row: 0, glyphIdx: 10 },
    { col: 7, row: 2, glyphIdx: 10 },
    { col: 2, row: 2, glyphIdx: 11 },
    { col: 6, row: 2, glyphIdx: 11 },
    { col: 1, row: 2, glyphIdx: 12 },
    { col: 7, row: 4, glyphIdx: 12 },
    { col: 0, row: 3, glyphIdx: 13 },
    { col: 2, row: 4, glyphIdx: 13 },
    { col: 4, row: 3, glyphIdx: 13 },
    { col: 6, row: 3, glyphIdx: 13 },
    { col: 8, row: 3, glyphIdx: 13 },
    { col: 4, row: 9, glyphIdx: 0 },
    { col: 3, row: 9, glyphIdx: 1 },
    { col: 5, row: 8, glyphIdx: 1 },
    { col: 2, row: 9, glyphIdx: 2 },
    { col: 6, row: 7, glyphIdx: 2 },
    { col: 3, row: 6, glyphIdx: 3 },
    { col: 8, row: 8, glyphIdx: 3 },
    { col: 2, row: 7, glyphIdx: 4 },
    { col: 6, row: 6, glyphIdx: 4 },
    { col: 4, row: 7, glyphIdx: 5 },
    { col: 1, row: 7, glyphIdx: 5 },
    { col: 0, row: 6, glyphIdx: 6 },
    { col: 2, row: 6, glyphIdx: 6 },
    { col: 4, row: 5, glyphIdx: 6 },
    { col: 6, row: 5, glyphIdx: 6 },
    { col: 8, row: 6, glyphIdx: 6 },
  ]
}

interface LanternPendulum {
  pivot: THREE.Group
  angleX: number
  angleZ: number
  velX: number
  velZ: number
  phase: number
}

export interface CourtyardWebGpuPavilion {
  group: THREE.Group
  podiumTopY: number
  update: (dt: number, elapsed: number) => void
}

/**
 * 玉皇宮廣場內嵌版 WebGPU《天心仙姑問事亭》
 * - 完整採用 Three.js WebGPU NodeMaterial + TSL 著色器（絹面宮燈次表面透光、翠竹微風頂點擺動、32 枚象棋子 Atlas UV InstancedMesh）
 * - 本地座標中心位於 (0, 0, 0)，正面三階台階朝向 +Z（掛載於廣場時旋轉 +Math.PI/2 朝向主石板道 +X）
 */
export function buildCourtyardWebGpuPavilion(scale = 0.86): CourtyardWebGpuPavilion {
  const group = new THREE.Group()
  group.name = 'Tianxin_WebGPU_Pavilion'
  group.scale.setScalar(scale)

  const uWindStrength = uniform(0.62)
  const uCandleIntensity = uniform(1.05)

  const podiumTop = 0.45

  // 程序化 PBR 貼圖（花崗岩石階粗糙起伏、朱紅漆木柱細紋、琉璃瓦釉面微起伏）
  const makeMicroNoiseTex = (S: number, freqX: number, freqY: number, minVal: number, maxVal: number) => {
    const cv = document.createElement('canvas')
    cv.width = S
    cv.height = S
    const ctx = cv.getContext('2d')!
    const img = ctx.createImageData(S, S)
    for (let y = 0; y < S; y += 1) {
      for (let x = 0; x < S; x += 1) {
        const n1 = valueNoise2D(x * freqX, y * freqY)
        const n2 = valueNoise2D(x * freqX * 2.7 + 17.3, y * freqY * 2.7 + 9.1)
        const v = Math.round((minVal + (n1 * 0.65 + n2 * 0.35) * (maxVal - minVal)) * 255)
        const idx = (y * S + x) * 4
        img.data[idx] = v
        img.data[idx + 1] = v
        img.data[idx + 2] = v
        img.data[idx + 3] = 255
      }
    }
    ctx.putImageData(img, 0, 0)
    const tex = new THREE.CanvasTexture(cv)
    tex.wrapS = THREE.RepeatWrapping
    tex.wrapT = THREE.RepeatWrapping
    tex.needsUpdate = true
    return tex
  }

  const graniteBumpTex = makeMicroNoiseTex(256, 0.14, 0.14, 0.2, 0.95)
  const graniteRoughTex = makeMicroNoiseTex(256, 0.08, 0.08, 0.62, 0.92)
  const lacquerBumpTex = makeMicroNoiseTex(256, 0.22, 0.04, 0.35, 0.78)
  const lacquerRoughTex = makeMicroNoiseTex(256, 0.16, 0.03, 0.24, 0.44)
  const glazeBumpTex = makeMicroNoiseTex(128, 0.10, 0.10, 0.42, 0.62)

  // WebGPU PBR NodeMaterials（強化琉璃瓦清漆釉面高光、朱紅漆木紋與花崗岩石階微粗糙度）
  const matGranite = new THREE.MeshStandardNodeMaterial({
    color: '#788084',
    roughness: 1.0,
    roughnessMap: graniteRoughTex,
    bumpMap: graniteBumpTex,
    bumpScale: 0.035,
    metalness: 0.06,
  })
  const matStonePlinth = new THREE.MeshStandardNodeMaterial({
    color: '#586268',
    roughness: 0.95,
    roughnessMap: graniteRoughTex,
    bumpMap: graniteBumpTex,
    bumpScale: 0.03,
    metalness: 0.08,
  })
  const matVermilion = new THREE.MeshPhysicalNodeMaterial({
    color: '#9E241C',
    roughness: 1.0,
    roughnessMap: lacquerRoughTex,
    bumpMap: lacquerBumpTex,
    bumpScale: 0.022,
    metalness: 0.06,
    clearcoat: 0.58,
    clearcoatRoughness: 0.22,
  })
  const matDarkWood = new THREE.MeshPhysicalNodeMaterial({
    color: '#3b1d12',
    roughness: 0.46,
    bumpMap: lacquerBumpTex,
    bumpScale: 0.018,
    metalness: 0.05,
    clearcoat: 0.32,
    clearcoatRoughness: 0.35,
  })
  const matTeak = new THREE.MeshPhysicalNodeMaterial({
    color: '#4A2511',
    roughness: 0.38,
    bumpMap: lacquerBumpTex,
    bumpScale: 0.014,
    clearcoat: 0.62,
    clearcoatRoughness: 0.20,
  })
  const matGlazedTile = new THREE.MeshPhysicalNodeMaterial({
    color: '#1B4D3E',
    roughness: 0.16,
    metalness: 0.16,
    clearcoat: 0.95,
    clearcoatRoughness: 0.08,
    bumpMap: glazeBumpTex,
    bumpScale: 0.014,
  })
  const matBronzeGold = new THREE.MeshStandardNodeMaterial({ color: '#dfb55c', metalness: 0.92, roughness: 0.22 })

  const graniteGeos: THREE.BufferGeometry[] = []
  const plinthGeos: THREE.BufferGeometry[] = []
  const vermilionGeos: THREE.BufferGeometry[] = []
  const darkWoodGeos: THREE.BufferGeometry[] = []
  const teakGeos: THREE.BufferGeometry[] = []
  const bronzeGeos: THREE.BufferGeometry[] = []
  const roofSubGeos: THREE.BufferGeometry[] = []

  // 1. 八角形花崗岩台基 (外接圓半徑 3.8m，高 0.45m) + 正面三階台階 (+Z)
  addCyl(graniteGeos, 3.8, 3.88, podiumTop, 8, 0, podiumTop * 0.5, 0, 0, Math.PI / 8, 0)
  for (let s = 0; s < 3; s += 1) {
    const stepH = 0.15
    const y = stepH * (s + 0.5)
    const z = 4.05 - s * 0.34
    addBox(graniteGeos, 2.2, stepH, 0.40, 0, y, z)
  }

  // 2. 8 根朱漆木柱＋鼓形青斗石柱礎＋斗拱雀替
  const colRadius = 3.45
  const colH = 3.1
  const colPositions: [number, number][] = []
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8
    const cx = Math.sin(a) * colRadius
    const cz = Math.cos(a) * colRadius
    colPositions.push([cx, cz])

    addCyl(plinthGeos, 0.20, 0.24, 0.16, 14, cx, podiumTop + 0.08, cz)
    addCyl(vermilionGeos, 0.14, 0.145, colH, 16, cx, podiumTop + colH * 0.5, cz)
    addBox(darkWoodGeos, 0.46, 0.14, 0.46, cx, podiumTop + colH + 0.04, cz)
    addBox(vermilionGeos, 0.62, 0.10, 0.24, cx, podiumTop + colH + 0.15, cz, 0, a, 0)
  }

  // 3. 七面木製美人靠與內側長椅（正面入口 i=7 -> 0 寬敞全開）
  for (let i = 0; i < 8; i += 1) {
    const next = (i + 1) % 8
    if (i === 7) continue
    const [x1, z1] = colPositions[i]
    const [x2, z2] = colPositions[next]
    const mx = (x1 + x2) * 0.5
    const mz = (z1 + z2) * 0.5
    const len = Math.hypot(x2 - x1, z2 - z1) - 0.28
    const ang = Math.atan2(x2 - x1, z2 - z1)

    addBox(darkWoodGeos, 0.10, 0.08, len, mx, podiumTop + 0.72, mz, 0, ang, 0)
    addBox(darkWoodGeos, 0.10, 0.08, len, mx, podiumTop + 0.14, mz, 0, ang, 0)
    for (let k = -2; k <= 2; k += 1) {
      const t = k * 0.36
      const px = mx + Math.sin(ang) * t
      const pz = mz + Math.cos(ang) * t
      addBox(vermilionGeos, 0.06, 0.56, 0.06, px, podiumTop + 0.43, pz, 0, ang, 0)
    }
    addBox(darkWoodGeos, 0.36, 0.06, len * 0.92, mx * 0.88, podiumTop + 0.42, mz * 0.88, 0, ang, 0)
  }

  // 額枋
  for (let i = 0; i < 8; i += 1) {
    const next = (i + 1) % 8
    const [x1, z1] = colPositions[i]
    const [x2, z2] = colPositions[next]
    const mx = (x1 + x2) * 0.5
    const mz = (z1 + z2) * 0.5
    const len = Math.hypot(x2 - x1, z2 - z1)
    const ang = Math.atan2(x2 - x1, z2 - z1)
    addBox(vermilionGeos, 0.22, 0.28, len, mx, podiumTop + colH - 0.10, mz, 0, ang, 0)
  }

  // 八角重簷歇山攢尖頂結構
  const lowerEaveY = podiumTop + colH + 0.18
  const upperEaveY = lowerEaveY + 1.05
  const peakY = 6.18
  addCyl(roofSubGeos, 2.35, 4.35, 0.95, 8, 0, lowerEaveY + 0.42, 0, 0, Math.PI / 8, 0)
  addCyl(roofSubGeos, 0.22, 2.75, 1.38, 8, 0, upperEaveY + 0.68, 0, 0, Math.PI / 8, 0)

  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8
    const rx = Math.sin(a)
    const rz = Math.cos(a)
    addBox(bronzeGeos, 0.14, 0.12, 1.05, rx * 3.95, lowerEaveY + 0.12, rz * 3.95, -0.18, a, 0)
    addBox(bronzeGeos, 0.12, 0.10, 2.45, rx * 1.35, upperEaveY + 0.72, rz * 1.35, 0.52, a, 0)
  }
  addCyl(bronzeGeos, 0.16, 0.24, 0.22, 16, 0, peakY - 0.12, 0)
  addCyl(bronzeGeos, 0.04, 0.15, 0.48, 16, 0, peakY + 0.20, 0)

  // 4. InstancedMesh 黛綠琉璃瓦片
  const tileMatrices: THREE.Matrix4[] = []
  const dummy = new THREE.Object3D()
  const addRoofTiles = (rInner: number, rOuter: number, yTop: number, yBot: number, rows: number, colsPerSide: number) => {
    for (let side = 0; side < 8; side += 1) {
      const a0 = (side / 8) * Math.PI * 2 - Math.PI / 8
      const a1 = ((side + 1) / 8) * Math.PI * 2 - Math.PI / 8
      for (let r = 0; r < rows; r += 1) {
        const t = r / Math.max(1, rows - 1)
        const rad = THREE.MathUtils.lerp(rInner, rOuter, t)
        const ty = THREE.MathUtils.lerp(yTop, yBot, t) + Math.pow(t, 3) * 0.14
        const cols = Math.max(4, Math.round(colsPerSide * (0.45 + 0.55 * t)))
        for (let c = 0; c < cols; c += 1) {
          const u = (c + 0.5) / cols
          const p0x = Math.sin(a0) * rad
          const p0z = Math.cos(a0) * rad
          const p1x = Math.sin(a1) * rad
          const p1z = Math.cos(a1) * rad
          dummy.position.set(THREE.MathUtils.lerp(p0x, p1x, u), ty, THREE.MathUtils.lerp(p0z, p1z, u))
          dummy.rotation.set(0.46, (a0 + a1) * 0.5, 0)
          dummy.scale.set(1, 1, 1)
          dummy.updateMatrix()
          tileMatrices.push(dummy.matrix.clone())
        }
      }
    }
  }
  addRoofTiles(2.38, 4.38, lowerEaveY + 0.90, lowerEaveY + 0.04, 10, 14)
  addRoofTiles(0.32, 2.78, upperEaveY + 1.36, upperEaveY + 0.06, 12, 11)

  const tileGeo = new THREE.CylinderGeometry(0.085, 0.095, 0.28, 6, 1, false, 0, Math.PI)
  tileGeo.rotateX(Math.PI / 2)
  const tileInstanced = new THREE.InstancedMesh(tileGeo, matGlazedTile, tileMatrices.length)
  tileInstanced.name = 'Glazed_Roof_Tiles'
  tileInstanced.castShadow = true
  tileInstanced.receiveShadow = true
  tileMatrices.forEach((m, idx) => tileInstanced.setMatrixAt(idx, m))
  tileInstanced.instanceMatrix.needsUpdate = true
  group.add(tileInstanced)

  // 正面「天心仙姑」金字深框匾額（金字微自發光以承接柔和 TSL Bloom 泛光）
  const plaqueTex = createPlaqueTexture('天心仙姑')
  const plaqueMat = new THREE.MeshStandardNodeMaterial({
    map: plaqueTex,
    emissiveMap: plaqueTex,
    emissive: new THREE.Color('#f5c85c'),
    emissiveIntensity: 0.78,
    roughness: 0.32,
    metalness: 0.22,
  })
  const plaqueBox = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.52, 0.08), matDarkWood)
  plaqueBox.position.set(0, podiumTop + colH - 0.14, colRadius * Math.cos(Math.PI / 8) + 0.12)
  plaqueBox.castShadow = true
  plaqueBox.receiveShadow = true
  const plaqueFace = new THREE.Mesh(new THREE.PlaneGeometry(1.52, 0.44), plaqueMat)
  plaqueFace.position.set(0, podiumTop + colH - 0.14, colRadius * Math.cos(Math.PI / 8) + 0.165)
  group.add(plaqueBox, plaqueFace)

  // 5. 問事案桌＋暗金刺繡桌圍＋花梨木象棋盤＋32 枚立體象棋子
  const tableZ = 0.05
  const tableTop = podiumTop + 0.78
  addBox(teakGeos, 1.6, 0.06, 0.68, 0, tableTop - 0.03, tableZ)
  for (const sx of [-0.70, 0.70]) {
    for (const sz of [-0.26, 0.26]) {
      addBox(teakGeos, 0.08, 0.72, 0.08, sx, podiumTop + 0.36, tableZ + sz)
    }
  }
  addCyl(teakGeos, 0.058, 0.058, 0.046, 16, -0.35, tableTop + 0.023, tableZ + 0.12)
  addCyl(teakGeos, 0.058, 0.058, 0.046, 16, 0.35, tableTop + 0.023, tableZ - 0.12)

  const skirtTex = createTableSkirtTexture()
  const matSkirt = new THREE.MeshStandardNodeMaterial({ map: skirtTex, roughness: 0.62, metalness: 0.12 })
  const skirtMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.38, 0.62), matSkirt)
  skirtMesh.position.set(0, tableTop - 0.36, tableZ + 0.345)
  skirtMesh.castShadow = true
  group.add(skirtMesh)

  const boardW = 0.44
  const boardD = 0.48
  const boardH = 0.024
  const boardTex = createChessboardTexture()
  const matBoard = new THREE.MeshPhysicalNodeMaterial({ map: boardTex, roughness: 0.32, clearcoat: 0.45 })
  const boardMesh = new THREE.Mesh(new THREE.BoxGeometry(boardW, boardH, boardD), matBoard)
  boardMesh.name = 'Xiangqi_Board'
  boardMesh.position.set(0, tableTop + boardH * 0.5, tableZ)
  boardMesh.castShadow = true
  boardMesh.receiveShadow = true
  group.add(boardMesh)

  const layout = getChessEndgameLayout()
  const pieceGeo = new THREE.CylinderGeometry(0.019, 0.019, 0.014, 24)
  const atlasTex = createChessPieceAtlas()
  const atlasOffsets = new Float32Array(layout.length * 2)
  const pieceY = tableTop + boardH + 0.007

  const padX = (112 / 1024) * boardW
  const padZ = (82 / 1024) * boardD
  const stepX = (boardW - padX * 2) / 8
  const stepZ = (boardD - padZ * 2) / 9

  const pieceAttr = new THREE.InstancedBufferAttribute(atlasOffsets, 2)
  const uvOffsetNode = instancedBufferAttribute(pieceAttr) as unknown as ReturnType<typeof vec2>
  const pieceAtlasUV = uv().mul(vec2(1 / 7, 1 / 2)).add(uvOffsetNode)
  const matPiece = new THREE.MeshStandardNodeMaterial({ roughness: 0.36, metalness: 0.06 })
  matPiece.colorNode = texture(atlasTex, pieceAtlasUV).rgb

  const pieceInstanced = new THREE.InstancedMesh(pieceGeo, matPiece, layout.length)
  pieceInstanced.name = 'Xiangqi_Pieces_32'
  pieceInstanced.castShadow = true
  pieceInstanced.receiveShadow = true

  layout.forEach((p, idx) => {
    const px = -boardW * 0.5 + padX + p.col * stepX
    const pz = tableZ - boardD * 0.5 + padZ + p.row * stepZ
    dummy.position.set(px, pieceY, pz)
    dummy.rotation.set(0, p.glyphIdx < 7 ? 0 : Math.PI, 0)
    dummy.scale.set(1, 1, 1)
    dummy.updateMatrix()
    pieceInstanced.setMatrixAt(idx, dummy.matrix)

    const col = p.glyphIdx % 7
    const row = Math.floor(p.glyphIdx / 7)
    atlasOffsets[idx * 2] = col / 7
    atlasOffsets[idx * 2 + 1] = row === 0 ? 0.5 : 0.0
  })
  pieceInstanced.instanceMatrix.needsUpdate = true
  pieceAttr.needsUpdate = true
  group.add(pieceInstanced)

  group.add(mergePart(graniteGeos, matGranite, 'Octagonal_Granite_Podium'))
  group.add(mergePart(plinthGeos, matStonePlinth, 'Column_Plinths'))
  group.add(mergePart(vermilionGeos, matVermilion, 'Pavilion_Vermilion_Frame'))
  group.add(mergePart(darkWoodGeos, matDarkWood, 'Pavilion_Railings_Dougong'))
  group.add(mergePart(roofSubGeos, matDarkWood, 'Roof_Substructure'))
  group.add(mergePart(teakGeos, matTeak, 'Consultation_Table'))
  group.add(mergePart(bronzeGeos, matBronzeGold, 'Roof_Finials'))

  // 6. 八角宮燈（TSL 次表面透光著色器＋單擺微風晃動）
  const silkTex = createLanternSilkTexture()
  const matLanternSilk = new THREE.MeshStandardNodeMaterial({ roughness: 0.55, metalness: 0.02 })
  const silkSample = texture(silkTex, uv())
  const verticalGlow = smoothstep(float(0.0), float(0.45), uv().y).mul(smoothstep(float(1.0), float(0.55), uv().y))
  const flicker = sin(time.mul(6.4).add(positionWorld.x.mul(3.1))).mul(0.08).add(0.96)
  const innerCore = mix(vec3(0.45, 0.16, 0.04), vec3(1.0, 0.58, 0.18), verticalGlow)
  matLanternSilk.colorNode = silkSample.rgb
  matLanternSilk.emissiveNode = innerCore.mul(silkSample.rgb).mul(uCandleIntensity).mul(flicker).mul(1.85)

  const lanterns: LanternPendulum[] = []
  const lanternFrameGeos: THREE.BufferGeometry[] = []
  addCyl(lanternFrameGeos, 0.008, 0.008, 0.24, 6, 0, -0.12, 0)
  addCyl(lanternFrameGeos, 0.05, 0.17, 0.08, 6, 0, -0.24, 0)
  addCyl(lanternFrameGeos, 0.13, 0.06, 0.05, 6, 0, -0.58, 0)
  const mergedLanternFrameGeo = mergeGeometries(
    lanternFrameGeos.map(g => (g.index ? g.toNonIndexed() : g)),
    false,
  )
  for (const g of lanternFrameGeos) g.dispose()
  const lanternShadeGeo = new THREE.CylinderGeometry(0.14, 0.12, 0.30, 6)

  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8
    const lx = Math.sin(a) * 4.18
    const lz = Math.cos(a) * 4.18
    const pivot = new THREE.Group()
    pivot.position.set(lx, lowerEaveY + 0.02, lz)

    const frameMesh = new THREE.Mesh(mergedLanternFrameGeo, matDarkWood)
    const shade = new THREE.Mesh(lanternShadeGeo, matLanternSilk)
    shade.position.y = -0.41

    pivot.add(frameMesh, shade)
    group.add(pivot)
    lanterns.push({ pivot, angleX: 0, angleZ: 0, velX: 0, velZ: 0, phase: i * 0.9 })
  }

  // 7. 問事亭專屬 2048×2048 高解析度陰影光源（緊密包覆亭身與三階石梯，讓柱影與屋簷陰影清晰落地）
  const hdShadowLight = new THREE.DirectionalLight('#ffd89c', 1.25)
  hdShadowLight.name = 'Pavilion_HD_Shadow_Light'
  hdShadowLight.position.set(5.6, 9.6, 6.4)
  hdShadowLight.castShadow = true
  hdShadowLight.shadow.mapSize.set(2048, 2048)
  hdShadowLight.shadow.camera.near = 1.0
  hdShadowLight.shadow.camera.far = 26.0
  hdShadowLight.shadow.camera.left = -6.2
  hdShadowLight.shadow.camera.right = 6.2
  hdShadowLight.shadow.camera.top = 6.2
  hdShadowLight.shadow.camera.bottom = -6.2
  hdShadowLight.shadow.bias = -0.0004
  hdShadowLight.shadow.normalBias = 0.02
  const shadowTarget = new THREE.Object3D()
  shadowTarget.position.set(0, 1.1, 0)
  group.add(shadowTarget)
  hdShadowLight.target = shadowTarget
  group.add(hdShadowLight)

  // 7B. 亭內與屋簷下局部暖橘色區域補光（短距離高衰減，僅聚焦象棋桌、仙姑與石階，不影響遠處廣場亮度）
  const centerLight = new THREE.PointLight('#FF9B3D', 4.2, 8.2, 1.9)
  centerLight.position.set(0, 2.55, tableZ)
  group.add(centerLight)

  const eaveFillLight = new THREE.PointLight('#FFA648', 2.6, 6.8, 2.0)
  eaveFillLight.position.set(0, 3.05, 3.35)
  group.add(eaveFillLight)

  // 8. 亭後弧形翠竹叢（14 竿 TSL 微風頂點擺動，緊貼亭後側不侵佔廟埕步道）
  const createBambooMat = (hex: string, roughness: number, doubleSide: boolean) => {
    const mat = new THREE.MeshStandardNodeMaterial({
      color: hex,
      roughness,
      metalness: 0.04,
      side: doubleSide ? THREE.DoubleSide : THREE.FrontSide,
    })
    const hNorm = clamp(positionWorld.y.div(6.5), 0.0, 1.0)
    const bend = hNorm.mul(hNorm).mul(uWindStrength)
    const swayPhase = time.mul(1.55).add(positionWorld.x.mul(0.42)).add(positionWorld.z.mul(0.36))
    const dx = sin(swayPhase).mul(0.22).add(sin(swayPhase.mul(2.1)).mul(0.05)).mul(bend)
    const dz = cos(swayPhase.mul(0.85)).mul(0.12).mul(bend)
    mat.positionNode = positionLocal.add(vec3(dx, 0.0, dz))
    return mat
  }

  const bambooCount = 14
  const stalkSegments = 6
  const leafPerBamboo = 12
  const stalkInstanced = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.052, 0.064, 0.88, 8),
    createBambooMat('#2e6243', 0.46, false),
    bambooCount * stalkSegments,
  )
  stalkInstanced.name = 'Pavilion_Bamboo_Stalks'
  stalkInstanced.castShadow = true

  const leafGeo = new THREE.PlaneGeometry(0.14, 0.58)
  leafGeo.translate(0, 0.29, 0)
  const leafInstanced = new THREE.InstancedMesh(
    leafGeo,
    createBambooMat('#3f7c52', 0.52, true),
    bambooCount * leafPerBamboo,
  )
  leafInstanced.name = 'Pavilion_Bamboo_Leaves'

  let stalkIdx = 0
  let leafIdx = 0
  for (let i = 0; i < bambooCount; i += 1) {
    // 僅配置於亭子後方半圓 (-Z 側，angle ∈ [0.68π, 1.32π])
    const t = i / Math.max(1, bambooCount - 1)
    const angle = Math.PI * (0.68 + t * 0.64) + (hash2D(i, 101) - 0.5) * 0.08
    const rad = 4.35 + hash2D(i, 202) * 1.15
    const bx = Math.sin(angle) * rad
    const bz = Math.cos(angle) * rad
    const heightScale = 0.82 + hash2D(i, 303) * 0.45

    for (let s = 0; s < stalkSegments; s += 1) {
      const sy = (s + 0.5) * 0.86 * heightScale
      const taper = 1 - s * 0.08
      dummy.position.set(bx, sy, bz)
      dummy.rotation.set(
        (hash2D(i, s + 11) - 0.5) * 0.04,
        hash2D(i, s + 21) * Math.PI,
        (hash2D(i, s + 31) - 0.5) * 0.04,
      )
      dummy.scale.set(taper, heightScale, taper)
      dummy.updateMatrix()
      stalkInstanced.setMatrixAt(stalkIdx++, dummy.matrix)
    }

    for (let l = 0; l < leafPerBamboo; l += 1) {
      const ly = (2.1 + hash2D(i, l + 400) * 3.2) * heightScale
      const la = hash2D(i, l + 500) * Math.PI * 2
      dummy.position.set(bx + Math.cos(la) * 0.08, ly, bz + Math.sin(la) * 0.08)
      dummy.rotation.set(0.65 + hash2D(i, l + 600) * 0.55, la, 0)
      dummy.scale.setScalar(0.8 + hash2D(i, l + 700) * 0.5)
      dummy.updateMatrix()
      leafInstanced.setMatrixAt(leafIdx++, dummy.matrix)
    }
  }
  stalkInstanced.instanceMatrix.needsUpdate = true
  leafInstanced.instanceMatrix.needsUpdate = true
  group.add(stalkInstanced, leafInstanced)

  const update = (dt: number, elapsed: number) => {
    const safeDt = Math.min(0.05, Math.max(0.001, dt))
    const wind = 0.62
    for (const lp of lanterns) {
      const targetX = Math.sin(elapsed * 1.35 + lp.phase) * 0.055 * wind
      const targetZ = Math.cos(elapsed * 1.15 + lp.phase * 1.3) * 0.045 * wind
      const k = 12.0
      const damp = 3.2
      lp.velX += ((targetX - lp.angleX) * k - lp.velX * damp) * safeDt
      lp.velZ += ((targetZ - lp.angleZ) * k - lp.velZ * damp) * safeDt
      lp.angleX += lp.velX * safeDt
      lp.angleZ += lp.velZ * safeDt
      lp.pivot.rotation.x = lp.angleX
      lp.pivot.rotation.z = lp.angleZ
    }
    const flickerScalar = 0.94 + Math.sin(elapsed * 6.8) * 0.05 + Math.sin(elapsed * 13.4) * 0.025
    centerLight.intensity = 3.4 * flickerScalar
  }

  return {
    group,
    podiumTopY: podiumTop * scale,
    update,
  }
}

export interface TempleGpuAuraSystem {
  points: THREE.Sprite
  computeUpdate: ReturnType<typeof compute>
  uDt: { value: number }
  count: number
}

/**
 * 玉皇宮前庭與天心仙姑問事亭 WebGPU Compute Shader 靈氣浮塵粒子（1,500 顆金色與淡藍光塵）
 * 全程於 GPU 端計算 3D 捲曲漂浮軌跡，零 CPU 負擔。
 */
export function createTempleGpuAuraParticles(count = 1500): TempleGpuAuraSystem {
  const posArray = new Float32Array(count * 4)
  const seedArray = new Float32Array(count * 4)

  for (let i = 0; i < count; i += 1) {
    const h1 = hash2D(i + 1, 13)
    const h2 = hash2D(i + 7, 37)
    const h3 = hash2D(i + 19, 71)
    const h4 = hash2D(i + 31, 97)

    let x: number
    let y: number
    let z: number
    if (i < count * 0.62) {
      // 62% 高密度聚焦環繞天心仙姑問事亭 (-12, 0, 30) 與台階周圍，營造微光靈氣氛圍
      const a = h1 * Math.PI * 2
      const r = 1.3 + h2 * 5.2
      x = -12 + Math.cos(a) * r
      y = 0.45 + h3 * 5.2
      z = 30 + Math.sin(a) * r
    } else {
      // 38% 柔和點綴玉皇宮前庭與參拜石板道
      x = (h1 - 0.5) * 40
      y = 0.5 + h3 * 6.8
      z = 4 + h2 * 42
    }

    posArray[i * 4] = x
    posArray[i * 4 + 1] = y
    posArray[i * 4 + 2] = z
    posArray[i * 4 + 3] = 0.5 + h4 * 0.5

    seedArray[i * 4] = h1 * 6.28318
    seedArray[i * 4 + 1] = 0.35 + h2 * 0.75
    seedArray[i * 4 + 2] = h4 // 顏色混色權重（金色 <-> 淡藍）
    seedArray[i * 4 + 3] = 0.045 + h3 * 0.055
  }

  const posBuffer = instancedArray(posArray, 'vec4')
  const seedBuffer = instancedArray(seedArray, 'vec4')
  const uDt = uniform(1 / 60)

  const computeUpdate = compute(
    Fn(() => {
      const idx = instanceIndex
      const p = posBuffer.element(idx).toVar()
      const s = seedBuffer.element(idx)

      const t = time.mul(0.5).add(s.x)
      const cx = sin(p.y.mul(0.75).add(t)).sub(cos(p.z.mul(0.45).sub(t)))
      const cy = sin(p.z.mul(0.55).add(t.mul(0.8))).sub(cos(p.x.mul(0.55).add(t)))
      const cz = sin(p.x.mul(0.45).sub(t.mul(0.9))).sub(cos(p.y.mul(0.75).add(t)))

      const speed = s.y.mul(0.32)
      p.x.addAssign(cx.mul(speed).mul(uDt))
      p.y.addAssign(cy.mul(speed.mul(0.55)).mul(uDt))
      p.z.addAssign(cz.mul(speed).mul(uDt))

      const yWrap = p.y.lessThan(0.35).select(float(6.8), p.y.greaterThan(7.4).select(float(0.45), p.y))
      p.y.assign(yWrap)

      posBuffer.element(idx).assign(p)
    })(),
    count,
  )

  const spriteMat = new THREE.SpriteNodeMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })

  const pNode = posBuffer.toAttribute()
  const sNode = seedBuffer.toAttribute()
  const pulse = sin(time.mul(2.3).add(sNode.x).add(hash(instanceIndex).mul(6.28))).mul(0.42).add(0.58)
  const radialFalloff = smoothstep(float(0.5), float(0.0), uv().sub(0.5).length())

  spriteMat.positionNode = pNode.xyz
  spriteMat.scaleNode = sNode.w.mul(pulse.mul(0.45).add(0.75))
  spriteMat.colorNode = mix(color('#9BD4FF'), color('#FFD27A'), sNode.z)
  spriteMat.opacityNode = radialFalloff.mul(pulse).mul(0.82)

  const points = new THREE.Sprite(spriteMat)
  points.name = 'Temple_WebGPU_Aura_Particles'
  points.count = count
  points.frustumCulled = false

  return { points, computeUpdate, uDt, count }
}

/**
 * 廟埕青石磚微濕月光與燈火反光 TSL 覆層（不遮蓋原石板紋理，呈現微濕石縫月光與問事亭／大殿暖金倒影光澤）
 */
export function createCourtyardWebGpuSheenOverlay(): THREE.Mesh {
  const S = 512
  const cv = document.createElement('canvas')
  cv.width = S
  cv.height = S
  const ctx = cv.getContext('2d')!
  const img = ctx.createImageData(S, S)
  for (let y = 0; y < S; y += 1) {
    for (let x = 0; x < S; x += 1) {
      const n1 = valueNoise2D(x * 0.025, y * 0.025)
      const n2 = valueNoise2D(x * 0.08 + 13.7, y * 0.08 + 5.3)
      const puddle = Math.max(0, Math.min(1, (n1 * 0.72 + n2 * 0.28 - 0.36) * 2.4))
      // 石磚縫隙高光
      const gx = x % 64
      const gy = y % 64
      const seam = gx < 3 || gy < 3 ? 0.85 : 0.0
      const v = Math.round(Math.min(1, Math.max(puddle * 0.75, seam * 0.55)) * 255)
      const idx = (y * S + x) * 4
      img.data[idx] = v
      img.data[idx + 1] = v
      img.data[idx + 2] = v
      img.data[idx + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  const maskTex = new THREE.CanvasTexture(cv)
  maskTex.wrapS = THREE.RepeatWrapping
  maskTex.wrapT = THREE.RepeatWrapping
  maskTex.needsUpdate = true

  const uvTiled = uv().mul(vec2(12.0, 10.0))
  const wetness = texture(maskTex, uvTiled).r

  // 問事亭 (-12, 30) 與正殿前 (0, 6) 暖金燈火反光，其餘區域呈清冷月光反光
  const distPav = positionWorld.xz.sub(vec2(-12.0, 30.0)).length()
  const distHall = positionWorld.xz.sub(vec2(0.0, 6.0)).length()
  const distRoadLanterns = positionWorld.x.abs()
  const pavWarm = smoothstep(float(12.0), float(2.5), distPav)
  const hallWarm = smoothstep(float(14.0), float(3.0), distHall)
  const roadWarm = smoothstep(float(6.5), float(1.5), distRoadLanterns).mul(0.55)
  const warmFactor = clamp(pavWarm.add(hallWarm).add(roadWarm), 0.0, 1.0)

  const shimmer = sin(positionWorld.x.mul(1.8).add(time.mul(1.1)))
    .mul(cos(positionWorld.z.mul(1.9).sub(time.mul(0.9))))
    .mul(0.18)
    .add(0.82)

  const sheenCol = mix(vec3(0.09, 0.16, 0.28), vec3(0.36, 0.22, 0.09), warmFactor)

  const mat = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  })
  mat.colorNode = sheenCol.mul(wetness).mul(shimmer)
  mat.opacityNode = wetness.mul(0.58)

  const geo = new THREE.PlaneGeometry(56, 48)
  geo.rotateX(-Math.PI / 2)
  const mesh = new THREE.Mesh(geo, mat)
  mesh.name = 'Courtyard_WebGPU_Wet_Sheen'
  mesh.position.set(0, -0.012, 24)
  return mesh
}
