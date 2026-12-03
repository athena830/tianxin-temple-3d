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
  instanceIndex,
  instancedArray,
  length,
  mix,
  normalView,
  positionLocal,
  positionViewDirection,
  positionWorld,
  pow,
  sin,
  smoothstep,
  time,
  uniform,
  uv,
  vec3,
} from 'three/tsl'

/** 確定性整數雜湊 hash2D，確保每次進入市集粒子分佈、人物錯峰相位與紋理穩定一致 */
export function hash2D(x: number, y: number): number {
  let n = Math.imul(x + 1, 1597334677) ^ Math.imul(y + 7, 3812015801)
  n = Math.imul(n ^ (n >>> 16), 2246822519)
  return ((n ^ (n >>> 13)) >>> 0) / 4294967296
}

/**
 * 市集攤棚布幔與招幌旗幟 TSL 節點材質：
 * - 細膩織物粗糙度紋理（roughness 0.75 ~ 0.85）
 * - TSL 頂點著色器微風律動（頂端權重 0 固定，下擺隨夜風輕柔飄動）
 */
export function createMarketClothNodeMaterial(colorHex: string, phaseOffset = 0): THREE.MeshStandardNodeMaterial {
  const mat = new THREE.MeshStandardNodeMaterial({
    color: colorHex,
    roughness: 0.8,
    metalness: 0.02,
    side: THREE.DoubleSide,
  })
  const weave = sin(uv().x.mul(90.0)).mul(sin(uv().y.mul(90.0))).mul(0.05)
  mat.roughnessNode = clamp(float(0.8).add(weave), 0.75, 0.85)

  // 頂端 (uv.y = 1) 權重為 0，下擺 (uv.y = 0) 隨時間微幅擺動
  const swayWeight = float(1.0).sub(uv().y).pow(1.4)
  const wave = sin(time.mul(2.1).add(positionWorld.x.mul(0.65)).add(float(phaseOffset)))
    .mul(0.045)
    .mul(swayWeight)
  const flutter = cos(time.mul(3.4).add(positionWorld.z.mul(0.9)).add(float(phaseOffset)))
    .mul(0.018)
    .mul(swayWeight)
  mat.positionNode = positionLocal.add(vec3(flutter, float(0), wave))
  return mat
}

/**
 * 市集木作與攤架 TSL 節點材質（程序化木紋粗糙度變化 0.42 ~ 0.58 與半消光漆面）
 */
export function createMarketWoodNodeMaterial(colorHex: string): THREE.MeshStandardNodeMaterial {
  const mat = new THREE.MeshStandardNodeMaterial({
    color: colorHex,
    roughness: 0.5,
    metalness: 0.06,
  })
  const grain = sin(positionWorld.x.mul(14.0).add(sin(positionWorld.z.mul(4.5)).mul(1.8))).mul(0.08)
  mat.roughnessNode = clamp(float(0.5).add(grain), 0.42, 0.58)
  return mat
}

/**
 * 市集精選靈氣商品與法器高光 TSL 節點材質（琉璃、玉器 clearcoat 0.9 / 金屬度 0.85 + 菲涅爾邊緣高光）
 */
export function createMarketWareNodeMaterial(
  colorHex: string,
  kind: 'jade' | 'metal' | 'glass',
): THREE.MeshPhysicalNodeMaterial {
  const isMetal = kind === 'metal'
  const mat = new THREE.MeshPhysicalNodeMaterial({
    color: colorHex,
    roughness: isMetal ? 0.24 : 0.14,
    metalness: isMetal ? 0.85 : 0.08,
    clearcoat: isMetal ? 0.4 : 0.9,
    clearcoatRoughness: 0.15,
    transparent: kind === 'glass',
    opacity: kind === 'glass' ? 0.86 : 1.0,
  })
  const ndotv = abs(dot(normalView.normalize(), positionViewDirection.normalize()))
  const fresnel = pow(clamp(float(1.0).sub(ndotv), 0.0, 1.0), float(3.0))
  const rimCol = isMetal ? color('#ffd88a') : color('#b8f4ff')
  mat.emissiveNode = rimCol.mul(fresnel).mul(0.45)
  return mat
}

export interface MarketWarmDustSystem {
  sprite: THREE.Sprite
  computeUpdate: ReturnType<typeof compute>
  setDelta(dt: number): void
  setAtmosphereIntensity(intensity: number): void
  readonly count: number
}

/**
 * 市集 WebGPU Compute Shader 夜市暖光浮塵粒子（1,200 顆）
 * - 確定性整數雜湊 hash2D 分佈於市集走道上方 (x: -15..15, y: 0.4..4.8, z: -2.5..8.8)
 * - 暖金色與淡琥珀色微光緩緩盤旋上升並隨呼吸節奏明暗閃爍
 */
export function createMarketWarmDustSystem(count = 1200): MarketWarmDustSystem {
  const posArr = new Float32Array(count * 4)
  const metaArr = new Float32Array(count * 4)

  for (let i = 0; i < count; i += 1) {
    const h1 = hash2D(i, 13)
    const h2 = hash2D(i, 47)
    const h3 = hash2D(i, 101)
    const h4 = hash2D(i, 211)
    posArr[i * 4] = (h1 - 0.5) * 30.0
    posArr[i * 4 + 1] = 0.35 + h2 * 4.4
    posArr[i * 4 + 2] = -2.2 + h3 * 10.6
    posArr[i * 4 + 3] = h4 * Math.PI * 2

    metaArr[i * 4] = 0.16 + h2 * 0.24 // rise speed
    metaArr[i * 4 + 1] = h1 // color blend (gold <-> amber)
    metaArr[i * 4 + 2] = 0.06 + h3 * 0.06 // size
    metaArr[i * 4 + 3] = 0.8 + h4 * 1.4 // twinkle speed
  }

  const posBuf = instancedArray(posArr, 'vec4')
  const metaBuf = instancedArray(metaArr, 'vec4')
  const uDt = uniform(1 / 60)
  const uAtmoScale = uniform(1.0)

  const computeUpdate = compute(
    Fn(() => {
      const p = posBuf.element(instanceIndex).toVar()
      const m = metaBuf.element(instanceIndex)
      const phase = p.w.add(uDt.mul(m.w))
      const swayX = sin(time.mul(0.85).add(phase)).mul(0.18).mul(uDt)
      const swayZ = cos(time.mul(0.75).add(phase.mul(1.3))).mul(0.18).mul(uDt)
      const nextY = p.y.add(m.x.mul(uDt))
      const wrappedY = nextY.greaterThan(4.9).select(float(0.35), nextY)
      p.x.addAssign(swayX)
      p.z.addAssign(swayZ)
      p.y.assign(wrappedY)
      p.w.assign(phase)
      posBuf.element(instanceIndex).assign(p)
    })(),
    count,
  )

  const mat = new THREE.SpriteNodeMaterial({
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
  const pNode = posBuf.toAttribute()
  const mNode = metaBuf.toAttribute()
  const radial = smoothstep(float(0.5), float(0.03), length(uv().sub(0.5))).pow(2.0)
  const breath = sin(pNode.w).mul(0.35).add(0.65)
  const warmCol = mix(color('#ff9a3c'), color('#ffd27d'), mNode.y)

  mat.positionNode = pNode.xyz
  mat.scaleNode = mNode.z.mul(breath.mul(0.35).add(0.75))
  mat.colorNode = warmCol.mul(1.45).mul(uAtmoScale)
  mat.opacityNode = radial.mul(breath).mul(0.72).mul(uAtmoScale)

  const sprite = new THREE.Sprite(mat)
  sprite.name = 'Market_WebGPU_Warm_Dust'
  sprite.count = count
  sprite.frustumCulled = false
  sprite.renderOrder = 3

  return {
    sprite,
    computeUpdate,
    count,
    setDelta(dt) {
      uDt.value = Math.min(0.05, Math.max(0.001, dt))
    },
    setAtmosphereIntensity(intensity) {
      uAtmoScale.value = Math.max(0.15, intensity)
    },
  }
}

const sharedCharMatCache = new Map<string, THREE.Material>()

function getSharedCharacterNodeMaterial(kind: 'skin' | 'metal' | 'dark' | 'cloth', hex: string): THREE.Material {
  const key = `${kind}:${hex}`
  const existing = sharedCharMatCache.get(key)
  if (existing) return existing

  let mat: THREE.Material
  if (kind === 'skin') {
    mat = new THREE.MeshPhysicalNodeMaterial({
      color: hex,
      roughness: 0.42,
      metalness: 0.02,
      sheen: 0.35,
      sheenRoughness: 0.45,
      sheenColor: new THREE.Color('#FFE4D6'),
    })
  } else if (kind === 'metal') {
    mat = new THREE.MeshPhysicalNodeMaterial({
      color: hex,
      roughness: 0.24,
      metalness: 0.85,
      clearcoat: 0.6,
      clearcoatRoughness: 0.18,
    })
  } else if (kind === 'dark') {
    mat = new THREE.MeshStandardNodeMaterial({
      color: hex,
      roughness: 0.36,
      metalness: 0.06,
    })
  } else {
    const clothMat = new THREE.MeshStandardNodeMaterial({
      color: hex,
      roughness: 0.72,
      metalness: 0.02,
    })
    const weave = sin(uv().x.mul(72.0)).mul(sin(uv().y.mul(72.0))).mul(0.04)
    clothMat.roughnessNode = clamp(float(0.72).add(weave), 0.68, 0.78)
    mat = clothMat
  }

  sharedCharMatCache.set(key, mat)
  return mat
}

/**
 * 原址升級市集角色（攤主 NPC、遊客 NPC 與主角）為 WebGPU NodeMaterial 與即時陰影：
 * - 肌膚：MeshPhysicalNodeMaterial (roughness 0.42, sheen 0.35, #FFE4D6)
 * - 金銀配飾：metalness 0.85, clearcoat 0.6
 * - 服飾布料：roughness 0.72 織物微變化
 * - 共用材質實例並開啟 castShadow / receiveShadow
 */
export function upgradeMarketCharacterMaterials(root: THREE.Object3D): void {
  root.traverse(obj => {
    if (!(obj instanceof THREE.Mesh)) return
    obj.castShadow = true
    obj.receiveShadow = true

    const mat = obj.material
    if (!mat || Array.isArray(mat)) return
    if ((mat as { isNodeMaterial?: boolean }).isNodeMaterial || mat.transparent) return

    const std = mat as THREE.MeshStandardMaterial
    if (!std.color) return
    const { r, g, b } = std.color
    const hex = `#${std.color.getHexString()}`

    let kind: 'skin' | 'metal' | 'dark' | 'cloth' = 'cloth'
    if ((std.metalness ?? 0) > 0.45 || (r > 0.72 && g > 0.55 && b < 0.48 && r - b > 0.26)) {
      kind = 'metal'
    } else if (r > 0.8 && g > 0.64 && b > 0.52 && r >= g && g >= b && r - b < 0.34) {
      kind = 'skin'
    } else if (r < 0.22 && g < 0.22 && b < 0.25) {
      kind = 'dark'
    }

    obj.material = getSharedCharacterNodeMaterial(kind, hex)
  })
}
