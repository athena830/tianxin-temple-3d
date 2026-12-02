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
  mix,
  normalMap,
  positionLocal,
  positionWorld,
  sin,
  smoothstep,
  texture,
  time,
  uniform,
  uv,
  vec3,
} from 'three/tsl'
import type { BluestoneMaps } from './textures.ts'

export function createFloatUniform(v: number) {
  return uniform(v)
}
export type FloatUniform = ReturnType<typeof createFloatUniform>

export interface WetCourtyardSystem {
  mesh: THREE.Mesh
  setResolutionScale(scale: number): void
  setReflectionStrength(v: number): void
}

/**
 * 大面積微濕青石磚廣場地坪（單通道 TSL PBR 材質：縫隙月光高光＋亭內暖燈反光，省去雙倍反射通道以維持 Draw Calls <= 60）
 */
export function createWetCourtyardFloor(
  maps: BluestoneMaps,
  _scene: THREE.Scene,
  _initialResolutionScale = 1024 / 1440,
): WetCourtyardSystem {
  const uTime = time
  const uReflStrength = uniform(0.88)

  const uvNode = uv().mul(16.0)
  const baseCol = texture(maps.colorMap, uvNode)
  const puddleMask = texture(maps.puddleMap, uvNode).r
  const stoneNorm = normalMap(texture(maps.normalMap, uvNode))

  // 青石磚縫隙微弱月光與宮燈暖火反光
  const distFromPavilion = positionWorld.xz.length()
  const warmBounce = smoothstep(float(14.0), float(2.5), distFromPavilion)
  const shimmer = sin(positionWorld.x.mul(3.2).add(uTime.mul(1.1)))
    .mul(cos(positionWorld.z.mul(3.4).sub(uTime.mul(0.9))))
    .mul(0.18)
    .add(0.82)
  const seamGlow = mix(vec3(0.06, 0.10, 0.17), vec3(0.26, 0.15, 0.06), warmBounce)

  const dryRoughness = float(0.76)
  const wetRoughness = float(0.12)
  const finalRoughness = mix(dryRoughness, wetRoughness, puddleMask)

  const mat = new THREE.MeshStandardNodeMaterial()
  mat.colorNode = baseCol.rgb
  mat.roughnessNode = finalRoughness
  mat.metalnessNode = mix(float(0.05), float(0.32), puddleMask)
  mat.normalNode = stoneNorm
  mat.emissiveNode = seamGlow.mul(puddleMask).mul(shimmer).mul(uReflStrength)

  const geo = new THREE.PlaneGeometry(76, 76)
  geo.rotateX(-Math.PI / 2)
  const mesh = new THREE.Mesh(geo, mat)
  mesh.name = 'Courtyard_Wet_Bluestone'
  mesh.receiveShadow = true
  mesh.position.y = 0

  return {
    mesh,
    setResolutionScale(_scale: number) {
      // 單通道 TSL PBR 模式無需額外反射緩衝區
    },
    setReflectionStrength(v: number) {
      uReflStrength.value = v
    },
  }
}

/**
 * 絹面宮燈 TSL 次表面透光著色器（中心暖橘亮、邊緣微暗＋燭火微曳）
 */
export function createLanternSilkMaterial(
  silkTex: THREE.CanvasTexture,
  uCandleIntensity: FloatUniform,
): THREE.MeshStandardNodeMaterial {
  const mat = new THREE.MeshStandardNodeMaterial({
    roughness: 0.55,
    metalness: 0.02,
  })
  const texSample = texture(silkTex, uv())
  const verticalGlow = smoothstep(float(0.0), float(0.45), uv().y).mul(
    smoothstep(float(1.0), float(0.55), uv().y),
  )
  const flicker = sin(time.mul(6.4).add(positionWorld.x.mul(3.1))).mul(0.08).add(0.96)
  const innerCore = mix(vec3(0.45, 0.16, 0.04), vec3(1.0, 0.58, 0.18), verticalGlow)

  mat.colorNode = texSample.rgb
  mat.emissiveNode = innerCore.mul(texSample.rgb).mul(uCandleIntensity).mul(flicker).mul(1.85)
  return mat
}

/**
 * 竹林微風頂點著色器（TSL 頂點波浪形彎曲擺動）
 */
export function createBambooWindMaterial(
  baseColorHex: string,
  roughness: number,
  uWindStrength: FloatUniform,
  doubleSide = false,
): THREE.MeshStandardNodeMaterial {
  const mat = new THREE.MeshStandardNodeMaterial({
    color: baseColorHex,
    roughness,
    metalness: 0.04,
    side: doubleSide ? THREE.DoubleSide : THREE.FrontSide,
  })

  const hNorm = clamp(positionWorld.y.div(6.5), 0.0, 1.0)
  const bend = hNorm.mul(hNorm).mul(uWindStrength)
  const swayPhase = time.mul(1.55).add(positionWorld.x.mul(0.42)).add(positionWorld.z.mul(0.36))
  const dx = sin(swayPhase).mul(0.24).add(sin(swayPhase.mul(2.1)).mul(0.06)).mul(bend)
  const dz = cos(swayPhase.mul(0.85)).mul(0.14).mul(bend)

  mat.positionNode = positionLocal.add(vec3(dx, 0.0, dz))
  return mat
}

export interface GpuFireflySystem {
  points: THREE.Sprite
  computeUpdate: ReturnType<typeof compute>
  uWind: FloatUniform
  uBrightness: FloatUniform
  uDt: FloatUniform
  count: number
}

/**
 * 竹林流螢與薄霧光塵（WebGPU Compute Shader + StorageBufferAttribute，1,800 粒子）
 */
export function createGpuFireflySystem(count = 1800): GpuFireflySystem {
  const posArray = new Float32Array(count * 4)
  const seedArray = new Float32Array(count * 4)

  for (let i = 0; i < count; i += 1) {
    const h1 = ((Math.imul(i + 1, 1597334677) >>> 0) % 10000) / 10000
    const h2 = ((Math.imul(i + 7, 3812015801) >>> 0) % 10000) / 10000
    const h3 = ((Math.imul(i + 19, 2246822519) >>> 0) % 10000) / 10000

    // 環繞問事亭周圍與月華仙子身旁 r ∈ [1.8, 12.8]
    const angle = h1 * Math.PI * 2
    const radius = i < count * 0.25 ? 1.6 + h2 * 3.2 : 3.8 + h2 * 9.0
    posArray[i * 4] = Math.cos(angle) * radius
    posArray[i * 4 + 1] = 0.35 + h3 * 5.6
    posArray[i * 4 + 2] = Math.sin(angle) * radius + (i < count * 0.25 ? 3.8 : 0.0)
    posArray[i * 4 + 3] = 0.4 + h1 * 0.6

    seedArray[i * 4] = h1 * 6.28318
    seedArray[i * 4 + 1] = 0.4 + h2 * 0.9
    seedArray[i * 4 + 2] = h3
    seedArray[i * 4 + 3] = 0.02 + h2 * 0.026
  }

  const posBuffer = instancedArray(posArray, 'vec4')
  const seedBuffer = instancedArray(seedArray, 'vec4')

  const uDt = uniform(1 / 120)
  const uWind = uniform(1.0)
  const uBrightness = uniform(1.0)

  // WebGPU Compute Shader：3D Curl-like 捲曲雜訊有機飄動軌跡
  const computeUpdate = compute(
    Fn(() => {
      const idx = instanceIndex
      const p = posBuffer.element(idx).toVar()
      const s = seedBuffer.element(idx)

      const t = time.mul(0.55).add(s.x)
      // 3D Curl Noise 近似無散度流場
      const cx = sin(p.y.mul(0.85).add(t)).sub(cos(p.z.mul(0.75).sub(t)))
      const cy = sin(p.z.mul(0.80).add(t.mul(0.8))).sub(cos(p.x.mul(0.80).add(t)))
      const cz = sin(p.x.mul(0.75).sub(t.mul(0.9))).sub(cos(p.y.mul(0.85).add(t)))

      const speed = s.y.mul(0.28).mul(uWind)
      p.x.addAssign(cx.mul(speed).mul(uDt))
      p.y.addAssign(cy.mul(speed.mul(0.65)).mul(uDt))
      p.z.addAssign(cz.mul(speed).mul(uDt))

      // 保持於竹林安全半徑與高度內循環
      const yWrap = p.y.lessThan(0.35).select(float(5.8), p.y.greaterThan(6.4).select(float(0.45), p.y))
      p.y.assign(yWrap)

      const distXZ = p.xz.length()
      const pushOut = distXZ.lessThan(4.2).select(p.xz.normalize().mul(4.3), p.xz)
      const pullIn = distXZ.greaterThan(15.2).select(pushOut.normalize().mul(14.5), pushOut)
      p.x.assign(pullIn.x)
      p.z.assign(pullIn.y)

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
  const pulse = sin(time.mul(2.4).add(sNode.x).add(hash(instanceIndex).mul(6.28))).mul(0.42).add(0.58)
  const distToCenter = uv().sub(0.5).length()
  const radialFalloff = smoothstep(float(0.5), float(0.0), distToCenter)

  spriteMat.positionNode = pNode.xyz
  spriteMat.scaleNode = sNode.w.mul(pulse.mul(0.5).add(0.75))
  // 金色與淡藍靈氣光塵粒子
  spriteMat.colorNode = mix(color('#9BD4FF'), color('#FFD27A'), sNode.z)
  spriteMat.opacityNode = radialFalloff.mul(pulse).mul(uBrightness).mul(0.84)

  const points = new THREE.Sprite(spriteMat)
  points.name = 'Bamboo_GPU_Fireflies'
  points.count = count
  points.frustumCulled = false

  return {
    points,
    computeUpdate,
    uWind,
    uBrightness,
    uDt,
    count,
  }
}
