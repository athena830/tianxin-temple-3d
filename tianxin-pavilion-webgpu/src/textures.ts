import * as THREE from 'three/webgpu'
import { fbm2D, hash2D, valueNoise2D } from './noise.ts'

export interface BluestoneMaps {
  colorMap: THREE.CanvasTexture
  normalMap: THREE.CanvasTexture
  puddleMap: THREE.CanvasTexture
}

/** 2048×768 暮色山林與晚霞全景等距柱狀投影貼圖（提供 IBL 與天空背景） */
export function createSkyEquirectTexture(isNight = false): THREE.CanvasTexture {
  const W = 2048
  const H = 768
  const cv = document.createElement('canvas')
  cv.width = W
  cv.height = H
  const ctx = cv.getContext('2d')!

  const skyGrad = ctx.createLinearGradient(0, 0, 0, H)
  if (!isNight) {
    skyGrad.addColorStop(0.0, '#1b2e42')
    skyGrad.addColorStop(0.28, '#304b63')
    skyGrad.addColorStop(0.46, '#5f6780')
    skyGrad.addColorStop(0.54, '#9a7b84')
    skyGrad.addColorStop(0.60, '#c8917d')
    skyGrad.addColorStop(0.72, '#2a3946')
    skyGrad.addColorStop(1.0, '#141d24')
  } else {
    skyGrad.addColorStop(0.0, '#070D19')
    skyGrad.addColorStop(0.38, '#0C1628')
    skyGrad.addColorStop(0.56, '#132038')
    skyGrad.addColorStop(0.68, '#101B2E')
    skyGrad.addColorStop(1.0, '#070D19')
  }
  ctx.fillStyle = skyGrad
  ctx.fillRect(0, 0, W, H)

  // 夕陽餘暉光暈（對應方向 normalize(-0.6, 0.25, -0.75)）
  if (!isNight) {
    const sunX = W * 0.62
    const sunY = H * 0.49
    const sunGlow = ctx.createRadialGradient(sunX, sunY, 12, sunX, sunY, 460)
    sunGlow.addColorStop(0.0, 'rgba(255, 212, 160, 0.72)')
    sunGlow.addColorStop(0.28, 'rgba(232, 152, 124, 0.34)')
    sunGlow.addColorStop(1.0, 'rgba(154, 123, 132, 0.0)')
    ctx.fillStyle = sunGlow
    ctx.fillRect(0, 0, W, H)
  } else {
    // 深夜微星
    for (let i = 0; i < 240; i += 1) {
      const sx = hash2D(i, 11) * W
      const sy = hash2D(i, 29) * (H * 0.48)
      const alpha = 0.25 + hash2D(i, 47) * 0.55
      const r = 0.7 + hash2D(i, 71) * 1.1
      ctx.fillStyle = `rgba(232, 240, 255, ${alpha.toFixed(2)})`
      ctx.beginPath()
      ctx.arc(sx, sy, r, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  // 三層遠山剪影與薄霧
  const layers = isNight
    ? [
        { baseY: H * 0.56, amp: 58, freq: 0.0045, col: '#182534', mist: 'rgba(28, 44, 62, 0.35)' },
        { baseY: H * 0.60, amp: 44, freq: 0.007, col: '#121c28', mist: 'rgba(22, 34, 48, 0.45)' },
        { baseY: H * 0.64, amp: 30, freq: 0.011, col: '#0c131c', mist: 'rgba(16, 24, 34, 0.55)' },
      ]
    : [
        { baseY: H * 0.55, amp: 60, freq: 0.0045, col: '#405364', mist: 'rgba(168, 156, 168, 0.32)' },
        { baseY: H * 0.59, amp: 46, freq: 0.007, col: '#2c3d4c', mist: 'rgba(128, 136, 152, 0.35)' },
        { baseY: H * 0.63, amp: 32, freq: 0.011, col: '#1c2834', mist: 'rgba(84, 98, 114, 0.42)' },
      ]

  layers.forEach((layer, idx) => {
    ctx.beginPath()
    ctx.moveTo(0, H)
    for (let x = 0; x <= W; x += 8) {
      const t = (x / W) * Math.PI * 2
      const n = fbm2D(Math.cos(t) * 2.4 + idx * 13.7, Math.sin(t) * 2.4 + idx * 5.3, 4)
      const y = layer.baseY - (n - 0.35) * layer.amp * 2.1
      ctx.lineTo(x, y)
    }
    ctx.lineTo(W, H)
    ctx.closePath()
    ctx.fillStyle = layer.col
    ctx.fill()

    const mistGrad = ctx.createLinearGradient(0, layer.baseY - 22, 0, layer.baseY + 56)
    mistGrad.addColorStop(0.0, 'rgba(0,0,0,0)')
    mistGrad.addColorStop(0.5, layer.mist)
    mistGrad.addColorStop(1.0, 'rgba(0,0,0,0)')
    ctx.fillStyle = mistGrad
    ctx.fillRect(0, layer.baseY - 22, W, 78)
  })

  const tex = new THREE.CanvasTexture(cv)
  tex.mapping = THREE.EquirectangularReflectionMapping
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

/** 1024×1024 微濕青石板漫反射、法線與積水遮罩貼圖 */
export function createBluestoneMaps(): BluestoneMaps {
  const S = 1024
  const cCv = document.createElement('canvas')
  cCv.width = S
  cCv.height = S
  const cCtx = cCv.getContext('2d')!

  const nCv = document.createElement('canvas')
  nCv.width = S
  nCv.height = S
  const nCtx = nCv.getContext('2d')!

  const pCv = document.createElement('canvas')
  pCv.width = S
  pCv.height = S
  const pCtx = pCv.getContext('2d')!

  const cImg = cCtx.createImageData(S, S)
  const nImg = nCtx.createImageData(S, S)
  const pImg = pCtx.createImageData(S, S)

  const rows = 8
  const cols = 4
  const tileH = S / rows
  const tileW = S / cols
  const heightMap = new Float32Array(S * S)

  for (let y = 0; y < S; y += 1) {
    const row = Math.floor(y / tileH)
    const ly = y - row * tileH
    const offset = (row % 2) * (tileW * 0.5)

    for (let x = 0; x < S; x += 1) {
      const sx = (x + offset) % S
      const col = Math.floor(sx / tileW)
      const lx = sx - col * tileW

      const edgeDist = Math.min(lx, tileW - lx, ly, tileH - ly)
      const isGroove = edgeDist < 4.5
      const grooveDepth = isGroove ? (4.5 - edgeDist) / 4.5 : 0

      const tileSeed = hash2D(col + row * 17, row * 31 + 7)
      const grain = fbm2D(x * 0.032, y * 0.032, 3)
      const puddleNoise = fbm2D(x * 0.0085 + 4.2, y * 0.0085 + 9.1, 4)
      const puddleMask = THREE.MathUtils.smoothstep(puddleNoise, 0.44, 0.64)

      const h = (grain * 0.55 + tileSeed * 0.15) * (1 - puddleMask * 0.65) - grooveDepth * 0.85
      heightMap[y * S + x] = h

      const idx = (y * S + x) * 4
      const baseTone = 52 + tileSeed * 20 + grain * 18 - grooveDepth * 28
      const wetDarken = 1 - puddleMask * 0.34
      cImg.data[idx] = Math.round(baseTone * 0.84 * wetDarken)
      cImg.data[idx + 1] = Math.round(baseTone * 0.96 * wetDarken)
      cImg.data[idx + 2] = Math.round(baseTone * 1.08 * wetDarken)
      cImg.data[idx + 3] = 255

      const pVal = Math.round(Math.min(1, puddleMask + grooveDepth * 0.45) * 255)
      pImg.data[idx] = pVal
      pImg.data[idx + 1] = pVal
      pImg.data[idx + 2] = pVal
      pImg.data[idx + 3] = 255
    }
  }

  // Sobel-like 切線空間法線
  for (let y = 0; y < S; y += 1) {
    const ym = (y - 1 + S) % S
    const yp = (y + 1) % S
    for (let x = 0; x < S; x += 1) {
      const xm = (x - 1 + S) % S
      const xp = (x + 1) % S
      const dx = (heightMap[y * S + xp] - heightMap[y * S + xm]) * 2.4
      const dy = (heightMap[yp * S + x] - heightMap[ym * S + x]) * 2.4
      const nx = -dx
      const ny = -dy
      const nz = 1.0
      const invLen = 1 / Math.hypot(nx, ny, nz)
      const idx = (y * S + x) * 4
      nImg.data[idx] = Math.round((nx * invLen * 0.5 + 0.5) * 255)
      nImg.data[idx + 1] = Math.round((ny * invLen * 0.5 + 0.5) * 255)
      nImg.data[idx + 2] = Math.round((nz * invLen * 0.5 + 0.5) * 255)
      nImg.data[idx + 3] = 255
    }
  }

  cCtx.putImageData(cImg, 0, 0)
  nCtx.putImageData(nImg, 0, 0)
  pCtx.putImageData(pImg, 0, 0)

  const wrap = (tex: THREE.CanvasTexture, srgb: boolean) => {
    tex.wrapS = THREE.RepeatWrapping
    tex.wrapT = THREE.RepeatWrapping
    tex.repeat.set(8, 8)
    if (srgb) tex.colorSpace = THREE.SRGBColorSpace
    tex.needsUpdate = true
    return tex
  }

  return {
    colorMap: wrap(new THREE.CanvasTexture(cCv), true),
    normalMap: wrap(new THREE.CanvasTexture(nCv), false),
    puddleMap: wrap(new THREE.CanvasTexture(pCv), false),
  }
}

/** 1024×1024 暖琥珀花梨木象棋棋盤（九宮格、楚河漢界與星位線） */
export function createChessboardTexture(): THREE.CanvasTexture {
  const S = 1024
  const cv = document.createElement('canvas')
  cv.width = S
  cv.height = S
  const ctx = cv.getContext('2d')!

  // 暖琥珀花梨木紋
  const img = ctx.createImageData(S, S)
  for (let y = 0; y < S; y += 1) {
    for (let x = 0; x < S; x += 1) {
      const grain = Math.sin(x * 0.045 + valueNoise2D(x * 0.015, y * 0.008) * 6.5) * 0.5 + 0.5
      const fine = valueNoise2D(x * 0.12, y * 0.025)
      const mix = grain * 0.65 + fine * 0.35
      const idx = (y * S + x) * 4
      img.data[idx] = Math.round(184 + mix * 28)
      img.data[idx + 1] = Math.round(124 + mix * 24)
      img.data[idx + 2] = Math.round(58 + mix * 18)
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

  // 外框雙線
  ctx.strokeStyle = '#2a160c'
  ctx.lineWidth = 6
  ctx.strokeRect(padX - 18, padY - 18, S - padX * 2 + 36, S - padY * 2 + 36)

  ctx.lineWidth = 3.2
  // 橫線 10 條
  for (let r = 0; r < 10; r += 1) {
    ctx.beginPath()
    ctx.moveTo(gx(0), gy(r))
    ctx.lineTo(gx(8), gy(r))
    ctx.stroke()
  }
  // 直線 9 條（楚河漢界中斷內側 7 條）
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

  // 九宮格斜線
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

  // 星位線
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

  // 楚河 漢界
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

/** 2048×512 象棋子 Texture Atlas（14 種紅黑楷書字樣＋酸枝木紋底） */
export const CHESS_GLYPHS = [
  '帥', '仕', '相', '俥', '傌', '炮', '兵',
  '將', '士', '象', '車', '馬', '包', '卒',
] as const

export function createChessPieceAtlas(): THREE.CanvasTexture {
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

    // 酸枝木圓餅底色
    const grad = ctx.createRadialGradient(cx - 18, cy - 18, 12, cx, cy, 122)
    grad.addColorStop(0.0, '#723a22')
    grad.addColorStop(0.75, '#4b2313')
    grad.addColorStop(1.0, '#2e140a')
    ctx.fillStyle = grad
    ctx.fillRect(ox, oy, cellW, cellH)

    // 外環細刻線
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

    // 陽刻楷書字樣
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

/** 512×512 絹面八角宮燈紋理（八卦與雲紋） */
export function createLanternSilkTexture(): THREE.CanvasTexture {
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

  // 細緻絲絹橫紋
  ctx.fillStyle = 'rgba(255, 245, 220, 0.14)'
  for (let y = 0; y < S; y += 6) {
    ctx.fillRect(0, y, S, 2)
  }

  // 雲紋與八卦符
  ctx.strokeStyle = 'rgba(130, 42, 16, 0.52)'
  ctx.lineWidth = 4.5
  for (let i = 0; i < 6; i += 1) {
    const cx = 42 + i * 85
    ctx.beginPath()
    ctx.arc(cx, 120, 22, Math.PI * 0.9, Math.PI * 2.1)
    ctx.stroke()

    // 八卦三爻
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

/** 512×512 問事案桌暗金刺繡桌圍貼圖 */
export function createTableSkirtTexture(): THREE.CanvasTexture {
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

  // 中央暗金蓮紋團花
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

/** 黑底金字「天心仙姑」匾額貼圖 */
export function createPlaqueTexture(text = '天 心 仙 姑'): THREE.CanvasTexture {
  const W = 512
  const H = 160
  const cv = document.createElement('canvas')
  cv.width = W
  cv.height = H
  const ctx = cv.getContext('2d')!

  ctx.fillStyle = '#180e0a'
  ctx.fillRect(0, 0, W, H)
  ctx.strokeStyle = '#dfb55c'
  ctx.lineWidth = 8
  ctx.strokeRect(10, 10, W - 20, H - 20)
  ctx.lineWidth = 2.5
  ctx.strokeRect(20, 20, W - 40, H - 40)

  ctx.fillStyle = '#f8da86'
  ctx.font = 'bold 72px "Noto Serif TC", "DFKai-SB", "BiauKai", serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, W / 2, H / 2 + 4)

  const tex = new THREE.CanvasTexture(cv)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  return tex
}
