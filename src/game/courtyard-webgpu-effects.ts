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
  normalMap,
  normalView,
  positionLocal,
  positionViewDirection,
  positionWorld,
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
  return (v00 + (v10 - v00) * fx) * (1 - fy) + (v01 + (v11 - v01) * fx) * fy
}

/** 生成 256×256 可無縫平鋪之微細水波法線貼圖 */
function createWaterRippleNormalTexture(): THREE.CanvasTexture {
  const S = 256
  const h = new Float32Array(S * S)
  const samplePeriodic = (x: number, y: number, freq: number) => {
    const px = ((x % S) + S) % S
    const py = ((y % S) + S) % S
    const u = (px / S) * Math.PI * 2 * freq
    const v = (py / S) * Math.PI * 2 * freq
    return (
      Math.sin(u + Math.cos(v * 1.0)) * 0.45 +
      Math.cos(v * 1.5 - Math.sin(u * 1.0)) * 0.35 +
      Math.sin(u * 2.0 + v * 2.0) * 0.2
    )
  }
  for (let y = 0; y < S; y += 1) {
    for (let x = 0; x < S; x += 1) {
      h[y * S + x] = samplePeriodic(x, y, 2) * 0.65 + samplePeriodic(x + 37, y + 19, 4) * 0.35
    }
  }
  const cv = document.createElement('canvas')
  cv.width = S
  cv.height = S
  const ctx = cv.getContext('2d')!
  const img = ctx.createImageData(S, S)
  const strength = 2.6
  for (let y = 0; y < S; y += 1) {
    for (let x = 0; x < S; x += 1) {
      const hL = h[y * S + ((x - 1 + S) % S)]
      const hR = h[y * S + ((x + 1) % S)]
      const hD = h[((y - 1 + S) % S) * S + x]
      const hU = h[((y + 1) % S) * S + x]
      const dx = (hL - hR) * strength
      const dy = (hD - hU) * strength
      const dz = 1.0
      const invLen = 1 / Math.hypot(dx, dy, dz)
      const idx = (y * S + x) * 4
      img.data[idx] = Math.round((dx * invLen * 0.5 + 0.5) * 255)
      img.data[idx + 1] = Math.round((dy * invLen * 0.5 + 0.5) * 255)
      img.data[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255)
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

/** 生成 256×256 粗糙樹皮縱向凹凸貼圖 */
let cachedBarkBumpTex: THREE.CanvasTexture | null = null
function getRoughBarkBumpTexture(): THREE.CanvasTexture {
  if (cachedBarkBumpTex) return cachedBarkBumpTex
  const S = 256
  const cv = document.createElement('canvas')
  cv.width = S
  cv.height = S
  const ctx = cv.getContext('2d')!
  const img = ctx.createImageData(S, S)
  for (let y = 0; y < S; y += 1) {
    for (let x = 0; x < S; x += 1) {
      const furrow = Math.sin(x * 0.36 + valueNoise2D(x * 0.08, y * 0.03) * 4.2) * 0.5 + 0.5
      const crack = valueNoise2D(x * 0.22, y * 0.06)
      const v = Math.round(Math.max(0, Math.min(1, furrow * 0.68 + crack * 0.32)) * 255)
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
  tex.repeat.set(2, 3)
  tex.needsUpdate = true
  cachedBarkBumpTex = tex
  return tex
}

/**
 * 蓮花噴水池 TSL 動態水體材質：
 * 1. 雙層移動微細法線波紋
 * 2. 隨水深變化的青碧色吸收（淺水見石紋與動態焦散光網、深水呈玄碧色）
 * 3. F0 菲涅爾效應即時水面反光＋池畔石燈籠暖金水面倒影
 * 4. 噴泉中心與假山落水點同心圓擴散漣漪
 */
export function createLotusPondWaterMaterial(
  pondCenterX: number,
  pondCenterZ: number,
  rockSpoutX: number,
  rockSpoutZ: number,
  lanternX: number,
  lanternZ: number,
): THREE.MeshPhysicalNodeMaterial {
  const rippleTex = createWaterRippleNormalTexture()

  // 雙層反向流動法線貼圖
  const uv1 = positionWorld.xz.mul(0.42).add(vec2(time.mul(0.055), time.mul(0.032)))
  const uv2 = positionWorld.xz.mul(0.68).sub(vec2(time.mul(0.038), time.mul(0.052)))
  const n1 = texture(rippleTex, uv1)
  const n2 = texture(rippleTex, uv2)
  const blendedNormalSample = mix(n1, n2, float(0.5))

  // 水深係數：邊緣淺 (0) -> 中心深 (1)
  const localUv = uv().sub(0.5).mul(2.0)
  const radial = clamp(localUv.length(), 0.0, 1.0)
  const depth = smoothstep(float(0.98), float(0.18), radial)

  // 池底石紋與動態焦散光網（Caustics）
  const cPhaseA = sin(positionWorld.x.mul(3.4).add(time.mul(1.7)))
    .mul(cos(positionWorld.z.mul(3.6).sub(time.mul(1.4))))
  const cPhaseB = sin(positionWorld.x.mul(5.2).sub(positionWorld.z.mul(4.1)).add(time.mul(2.1)))
  const caustics = pow(clamp(cPhaseA.mul(0.5).add(0.5).mul(cPhaseB.mul(0.5).add(0.5)), 0.0, 1.0), float(2.4))
  const stoneBed = mix(vec3(0.24, 0.44, 0.39), vec3(0.05, 0.21, 0.19), depth)
  const causticTint = vec3(0.32, 0.68, 0.58).mul(caustics).mul(mix(float(0.55), float(0.22), depth))

  // 噴泉中心與假山落水同心圓漣漪
  const distCenter = positionWorld.xz.sub(vec2(pondCenterX, pondCenterZ)).length()
  const ringCenter = sin(distCenter.mul(16.0).sub(time.mul(6.8)))
    .mul(0.5)
    .add(0.5)
    .mul(smoothstep(float(2.4), float(0.35), distCenter))
    .mul(smoothstep(float(0.2), float(0.75), distCenter))

  const distRock = positionWorld.xz.sub(vec2(rockSpoutX, rockSpoutZ)).length()
  const ringRock = sin(distRock.mul(18.0).sub(time.mul(7.4)))
    .mul(0.5)
    .add(0.5)
    .mul(smoothstep(float(1.9), float(0.15), distRock))

  const splashFoam = clamp(ringCenter.mul(0.45).add(ringRock.mul(0.52)), 0.0, 1.0)

  // F0 菲涅爾效應（水面掠角反射夜空月光與石燈籠暖光）
  const ndotv = abs(dot(normalView, positionViewDirection))
  const fresnel = float(0.04).add(float(0.96).mul(pow(clamp(float(1.0).sub(ndotv), 0.0, 1.0), float(4.2))))

  // 池畔石燈籠暖金水面倒影
  const distLantern = positionWorld.xz.sub(vec2(lanternX, lanternZ)).length()
  const lanternGlow = smoothstep(float(4.6), float(0.35), distLantern)
  const waveSparkle = sin(positionWorld.x.mul(7.5).add(time.mul(3.4)))
    .mul(cos(positionWorld.z.mul(7.2).sub(time.mul(2.9))))
    .mul(0.35)
    .add(0.65)
  const uSkyReflColor = uniform(new THREE.Color(0.28, 0.44, 0.62))
  const uLanternReflFactor = uniform(1.0)

  const lanternRefl = vec3(1.0, 0.64, 0.24).mul(lanternGlow).mul(waveSparkle).mul(0.72).mul(uLanternReflFactor)

  // 天空月華／晨曦／暮色動態反射色
  const skyRefl = uSkyReflColor.mul(fresnel).mul(0.72)
  const foamCol = vec3(0.76, 0.94, 0.92).mul(splashFoam).mul(0.48)

  const mat = new THREE.MeshPhysicalNodeMaterial({
    roughness: 0.09,
    metalness: 0.16,
    clearcoat: 0.92,
    clearcoatRoughness: 0.08,
    transparent: true,
    opacity: 0.90,
  })
  mat.userData.uSkyReflColor = uSkyReflColor
  mat.userData.uLanternReflFactor = uLanternReflFactor
  mat.colorNode = stoneBed.add(causticTint)
  mat.normalNode = normalMap(blendedNormalSample, vec2(0.55, 0.55))
  mat.emissiveNode = skyRefl.add(lanternRefl).add(foamCol).add(causticTint.mul(0.35))
  return mat
}

/**
 * 荷葉與粉白黃蓮花微幅隨波起伏 TSL 材質（零 CPU 開銷）
 */
export function createLotusBobMaterial(
  colorHex: string,
  roughness = 0.58,
  emissiveHex?: string,
  emissiveIntensity = 0.0,
): THREE.MeshStandardNodeMaterial {
  const mat = new THREE.MeshStandardNodeMaterial({
    color: colorHex,
    roughness,
    metalness: 0.04,
    side: THREE.DoubleSide,
  })
  if (emissiveHex) {
    mat.emissive = new THREE.Color(emissiveHex)
    mat.emissiveIntensity = emissiveIntensity
  }
  const bob = sin(time.mul(2.1).add(positionWorld.x.mul(1.35)).add(positionWorld.z.mul(1.15))).mul(0.018)
  mat.positionNode = positionLocal.add(vec3(0.0, bob, 0.0))
  return mat
}

export interface LotusFountainSystem {
  group: THREE.Group
  computeUpdate: ReturnType<typeof compute>
  uDt: { value: number }
  count: number
}

/**
 * WebGPU Compute Shader 驅動的蓮花噴水池動態水流與落水飛沫：
 * - 池心聚寶金蓮 6 道拋物線噴泉水柱 + 太湖石假山流泉水柱
 * - 480 顆 GPU 計算重力水珠與落水飛沫粒子
 */
export function createLotusFountainSystem(
  pondX: number,
  pondZ: number,
  rockSpoutX: number,
  rockSpoutZ: number,
  count = 480,
): LotusFountainSystem {
  const group = new THREE.Group()
  group.name = 'Lotus_WebGPU_Fountain'

  // 1. 透明流動噴泉水弧（TSL 流動水絲著色器）
  const streamMat = new THREE.MeshStandardNodeMaterial({
    color: '#c8f2f5',
    roughness: 0.12,
    metalness: 0.1,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
  const flowStreak = sin(uv().x.mul(24.0).sub(time.mul(11.0))).mul(0.35).add(0.65)
  streamMat.emissiveNode = vec3(0.45, 0.78, 0.88).mul(flowStreak).mul(0.85)
  streamMat.opacityNode = flowStreak.mul(0.55)

  // 池心金蓮 6 道拋物線水柱
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2
    const dx = Math.cos(a)
    const dz = Math.sin(a)
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(pondX + dx * 0.12, 0.56, pondZ + dz * 0.12),
      new THREE.Vector3(pondX + dx * 0.38, 1.28, pondZ + dz * 0.38),
      new THREE.Vector3(pondX + dx * 0.72, 1.12, pondZ + dz * 0.72),
      new THREE.Vector3(pondX + dx * 1.02, 0.28, pondZ + dz * 1.02),
    ])
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 18, 0.024, 6, false), streamMat)
    group.add(tube)
  }

  // 太湖石假山泉口飛瀑弧線
  const rockCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(rockSpoutX + 0.18, 0.96, rockSpoutZ - 0.05),
    new THREE.Vector3(rockSpoutX - 0.12, 0.92, rockSpoutZ + 0.08),
    new THREE.Vector3(rockSpoutX - 0.45, 0.62, rockSpoutZ + 0.18),
    new THREE.Vector3(rockSpoutX - 0.72, 0.28, rockSpoutZ + 0.26),
  ])
  const rockTube = new THREE.Mesh(new THREE.TubeGeometry(rockCurve, 16, 0.032, 6, false), streamMat)
  group.add(rockTube)

  // 2. WebGPU Compute Shader 480 顆噴泉水珠與落水飛沫
  const posArray = new Float32Array(count * 4) // xyz + phase/life
  const velArray = new Float32Array(count * 4) // vx, vy, vz, size
  const initPosArray = new Float32Array(count * 4)
  const initVelArray = new Float32Array(count * 4)

  for (let i = 0; i < count; i += 1) {
    const h1 = hash2D(i + 3, 17)
    const h2 = hash2D(i + 11, 43)
    const h3 = hash2D(i + 23, 89)
    const isRock = i >= count * 0.72

    let sx: number
    let sy: number
    let sz: number
    let vx: number
    let vy: number
    let vz: number

    if (!isRock) {
      const jetIdx = i % 6
      const a = (jetIdx / 6) * Math.PI * 2 + (h1 - 0.5) * 0.16
      const spd = 1.05 + h2 * 0.35
      sx = pondX + Math.cos(a) * 0.12
      sy = 0.56
      sz = pondZ + Math.sin(a) * 0.12
      vx = Math.cos(a) * spd
      vy = 3.1 + h3 * 0.65
      vz = Math.sin(a) * spd
    } else {
      sx = rockSpoutX + 0.16
      sy = 0.96
      sz = rockSpoutZ - 0.04
      vx = -(1.1 + h1 * 0.42)
      vy = 0.55 + h2 * 0.45
      vz = 0.35 + (h3 - 0.5) * 0.28
    }

    // 均勻錯開初始飛行時間 t0
    const t0 = h1 * 0.72
    posArray[i * 4] = sx + vx * t0
    posArray[i * 4 + 1] = Math.max(0.3, sy + vy * t0 - 4.9 * t0 * t0)
    posArray[i * 4 + 2] = sz + vz * t0
    posArray[i * 4 + 3] = h2

    velArray[i * 4] = vx
    velArray[i * 4 + 1] = vy - 9.8 * t0
    velArray[i * 4 + 2] = vz
    velArray[i * 4 + 3] = 0.032 + h3 * 0.034

    initPosArray[i * 4] = sx
    initPosArray[i * 4 + 1] = sy
    initPosArray[i * 4 + 2] = sz
    initPosArray[i * 4 + 3] = h2

    initVelArray[i * 4] = vx
    initVelArray[i * 4 + 1] = vy
    initVelArray[i * 4 + 2] = vz
    initVelArray[i * 4 + 3] = 0.032 + h3 * 0.034
  }

  const posBuf = instancedArray(posArray, 'vec4')
  const velBuf = instancedArray(velArray, 'vec4')
  const initPosBuf = instancedArray(initPosArray, 'vec4')
  const initVelBuf = instancedArray(initVelArray, 'vec4')
  const uDt = uniform(1 / 60)

  const computeUpdate = compute(
    Fn(() => {
      const idx = instanceIndex
      const p = posBuf.element(idx).toVar()
      const v = velBuf.element(idx).toVar()
      const ip = initPosBuf.element(idx)
      const iv = initVelBuf.element(idx)

      v.y.subAssign(float(9.8).mul(uDt))
      p.x.addAssign(v.x.mul(uDt))
      p.y.addAssign(v.y.mul(uDt))
      p.z.addAssign(v.z.mul(uDt))

      const hitWater = p.y.lessThan(0.28)
      p.x.assign(hitWater.select(ip.x, p.x))
      p.y.assign(hitWater.select(ip.y, p.y))
      p.z.assign(hitWater.select(ip.z, p.z))
      v.x.assign(hitWater.select(iv.x, v.x))
      v.y.assign(hitWater.select(iv.y, v.y))
      v.z.assign(hitWater.select(iv.z, v.z))

      posBuf.element(idx).assign(p)
      velBuf.element(idx).assign(v)
    })(),
    count,
  )

  const dropMat = new THREE.SpriteNodeMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
  const pNode = posBuf.toAttribute()
  const vNode = velBuf.toAttribute()
  const radFalloff = smoothstep(float(0.5), float(0.0), uv().sub(0.5).length())
  dropMat.positionNode = pNode.xyz
  dropMat.scaleNode = vNode.w
  dropMat.colorNode = mix(color('#a8e6f0'), color('#ffffff'), pNode.w)
  dropMat.opacityNode = radFalloff.mul(0.76)

  const spraySprite = new THREE.Sprite(dropMat)
  spraySprite.name = 'Lotus_Fountain_Spray_GPU'
  spraySprite.count = count
  spraySprite.frustumCulled = false
  group.add(spraySprite)

  return { group, computeUpdate, uDt, count }
}

/**
 * 生成具有自然結晶切面與層次起伏的 Low-Poly 樹冠／花簇幾何體（徹底取代光滑球體）
 */
export function createFacetedFoliageGeo(radius: number, seed: number, detail = 1): THREE.BufferGeometry {
  const raw = new THREE.IcosahedronGeometry(radius, detail)
  const pos = raw.attributes.position
  const v = new THREE.Vector3()
  for (let i = 0; i < pos.count; i += 1) {
    v.fromBufferAttribute(pos, i)
    const dir = v.clone().normalize()
    const n1 = Math.sin(dir.x * 5.2 + seed * 1.7) * Math.cos(dir.z * 4.8 - seed * 1.3)
    const n2 = Math.sin(dir.y * 6.4 + dir.x * 3.1 + seed * 2.3)
    const disp = 1.0 + n1 * 0.14 + n2 * 0.09
    v.multiplyScalar(disp)
    // 底部微收平，呈現自然蓬鬆葉團剪影
    if (v.y < -radius * 0.35) v.y *= 0.82
    pos.setXYZ(i, v.x, v.y, v.z)
  }
  const faceted = raw.index ? raw.toNonIndexed() : raw
  if (faceted !== raw) raw.dispose()
  faceted.computeVertexNormals()
  return faceted
}

/** 粗糙木紋起伏樹幹材質 */
export function createRoughBarkMaterial(colorHex = '#553723'): THREE.MeshStandardNodeMaterial {
  return new THREE.MeshStandardNodeMaterial({
    color: colorHex,
    roughness: 0.90,
    metalness: 0.03,
    bumpMap: getRoughBarkBumpTexture(),
    bumpScale: 0.08,
  })
}

/**
 * TSL 頂點著色器「夜風搖曳」樹葉／花簇材質（具備自然結晶切面與微風擺動動畫）
 */
export function createSwayFoliageMaterial(
  colorHex: string,
  emissiveHex: string,
  emissiveIntensity: number,
  roughness = 0.56,
  swayAmp = 0.085,
  baseHeight = 0.55,
): THREE.MeshStandardNodeMaterial {
  const mat = new THREE.MeshStandardNodeMaterial({
    color: colorHex,
    roughness,
    metalness: 0.04,
    flatShading: true,
  })
  mat.emissive = new THREE.Color(emissiveHex)
  mat.emissiveIntensity = emissiveIntensity

  const hFactor = clamp(positionWorld.y.sub(baseHeight).div(3.8), 0.0, 1.0)
  const phase = time.mul(1.75).add(positionWorld.x.mul(0.52)).add(positionWorld.z.mul(0.46))
  const dx = sin(phase).add(sin(phase.mul(2.3)).mul(0.28)).mul(swayAmp).mul(hFactor)
  const dz = cos(phase.mul(0.88)).mul(swayAmp * 0.65).mul(hFactor)
  const dy = sin(phase.mul(1.4)).mul(swayAmp * 0.25).mul(hFactor)

  mat.positionNode = positionLocal.add(vec3(dx, dy, dz))
  return mat
}

export interface SakuraPetalSystem {
  points: THREE.Sprite
  computeUpdate: ReturnType<typeof compute>
  uDt: { value: number }
  count: number
}

/**
 * WebGPU Compute Shader 飄落櫻花花瓣粒子系統（環繞廣場所有粉紅櫻花樹緩慢旋舞飄落）
 */
export function createSakuraPetalComputeSystem(
  sakuraCenters: readonly [number, number][],
  count = 420,
): SakuraPetalSystem {
  const centers = sakuraCenters.length > 0 ? sakuraCenters : [[18, 36]] as const
  const posArray = new Float32Array(count * 4)
  const seedArray = new Float32Array(count * 4) // phase, speed, colorMix, size
  const originArray = new Float32Array(count * 4) // treeX, topY, treeZ, radius

  for (let i = 0; i < count; i += 1) {
    const [tx, tz] = centers[i % centers.length]
    const h1 = hash2D(i + 5, 29)
    const h2 = hash2D(i + 13, 53)
    const h3 = hash2D(i + 29, 83)
    const h4 = hash2D(i + 41, 107)

    const angle = h1 * Math.PI * 2
    const rad = 0.45 + h2 * 2.35
    const topY = 3.2 + h3 * 1.45

    posArray[i * 4] = tx + Math.cos(angle) * rad
    posArray[i * 4 + 1] = 0.2 + h4 * topY
    posArray[i * 4 + 2] = tz + Math.sin(angle) * rad
    posArray[i * 4 + 3] = h3

    seedArray[i * 4] = h1 * 6.28318
    seedArray[i * 4 + 1] = 0.36 + h2 * 0.38
    seedArray[i * 4 + 2] = h4
    seedArray[i * 4 + 3] = 0.055 + h3 * 0.045

    originArray[i * 4] = tx + Math.cos(angle) * rad
    originArray[i * 4 + 1] = topY
    originArray[i * 4 + 2] = tz + Math.sin(angle) * rad
    originArray[i * 4 + 3] = rad
  }

  const posBuf = instancedArray(posArray, 'vec4')
  const seedBuf = instancedArray(seedArray, 'vec4')
  const originBuf = instancedArray(originArray, 'vec4')
  const uDt = uniform(1 / 60)

  const computeUpdate = compute(
    Fn(() => {
      const idx = instanceIndex
      const p = posBuf.element(idx).toVar()
      const s = seedBuf.element(idx)
      const o = originBuf.element(idx)

      const t = time.mul(1.3).add(s.x)
      const swayX = sin(t).mul(0.45).add(0.18)
      const swayZ = cos(t.mul(0.82)).mul(0.38)
      p.x.addAssign(swayX.mul(uDt))
      p.y.subAssign(s.y.mul(uDt))
      p.z.addAssign(swayZ.mul(uDt))

      const landed = p.y.lessThan(0.08)
      p.x.assign(landed.select(o.x, p.x))
      p.y.assign(landed.select(o.y, p.y))
      p.z.assign(landed.select(o.z, p.z))

      posBuf.element(idx).assign(p)
    })(),
    count,
  )

  // 櫻花花瓣柔和橢圓形貼圖
  const cv = document.createElement('canvas')
  cv.width = 64
  cv.height = 64
  const ctx = cv.getContext('2d')!
  ctx.clearRect(0, 0, 64, 64)
  ctx.save()
  ctx.translate(32, 32)
  ctx.rotate(-0.35)
  const g = ctx.createRadialGradient(-4, -4, 2, 0, 0, 26)
  g.addColorStop(0.0, 'rgba(255, 240, 246, 0.98)')
  g.addColorStop(0.65, 'rgba(255, 168, 200, 0.92)')
  g.addColorStop(1.0, 'rgba(240, 118, 162, 0.0)')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.ellipse(0, 0, 24, 15, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
  const petalTex = new THREE.CanvasTexture(cv)
  petalTex.colorSpace = THREE.SRGBColorSpace
  petalTex.needsUpdate = true

  const petalMat = new THREE.SpriteNodeMaterial({
    transparent: true,
    depthWrite: false,
  })
  const pNode = posBuf.toAttribute()
  const sNode = seedBuf.toAttribute()
  const texSample = texture(petalTex, uv())
  const twinkle = sin(time.mul(2.8).add(sNode.x).add(hash(instanceIndex).mul(6.28))).mul(0.22).add(0.78)

  petalMat.positionNode = pNode.xyz
  petalMat.scaleNode = sNode.w
  petalMat.colorNode = texSample.rgb.mul(mix(color('#ff9ec0'), color('#ffe6f0'), sNode.z))
  petalMat.opacityNode = texSample.a.mul(twinkle).mul(0.92)

  const points = new THREE.Sprite(petalMat)
  points.name = 'Courtyard_Sakura_Petals_GPU'
  points.count = count
  points.frustumCulled = false

  return { points, computeUpdate, uDt, count }
}

/** 建立石燈籠暖黃光暈 Sprite（讓池畔小石燈與廣場大石燈籠在夜色下散發柔暖光輪） */
let cachedLanternHaloTex: THREE.CanvasTexture | null = null
export function createLanternWarmHaloSprite(scale = 1.15, opacity = 0.55): THREE.Sprite {
  if (!cachedLanternHaloTex) {
    const cv = document.createElement('canvas')
    cv.width = 128
    cv.height = 128
    const ctx = cv.getContext('2d')!
    const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 64)
    grad.addColorStop(0.0, 'rgba(255, 242, 195, 0.95)')
    grad.addColorStop(0.28, 'rgba(255, 190, 88, 0.58)')
    grad.addColorStop(0.68, 'rgba(255, 145, 42, 0.14)')
    grad.addColorStop(1.0, 'rgba(255, 120, 20, 0.0)')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 128, 128)
    cachedLanternHaloTex = new THREE.CanvasTexture(cv)
    cachedLanternHaloTex.colorSpace = THREE.SRGBColorSpace
    cachedLanternHaloTex.needsUpdate = true
  }
  const mat = new THREE.SpriteNodeMaterial({
    map: cachedLanternHaloTex,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    opacity,
  })
  const sprite = new THREE.Sprite(mat)
  sprite.scale.setScalar(scale)
  return sprite
}
