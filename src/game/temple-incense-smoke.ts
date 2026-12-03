import * as THREE from 'three/webgpu'
import {
  Fn,
  clamp,
  color,
  compute,
  cos,
  float,
  instanceIndex,
  instancedArray,
  mix,
  sin,
  smoothstep,
  time,
  uniform,
  uv,
  vec3,
} from 'three/tsl'

export interface IncenseSmokeSystem {
  sprite: THREE.Sprite
  computeUpdate: ReturnType<typeof compute>
  /** 更新兩個香爐出煙口世界座標（天公爐、大殿內堂香爐） */
  setEmitters(a: THREE.Vector3, b: THREE.Vector3): void
  setDelta(dt: number): void
  setRitualBoost(boost: number): void
  readonly count: number
}

function hash1(i: number, salt: number): number {
  let n = Math.imul(i + 1, 1597334677) ^ Math.imul(salt + 7, 3812015801)
  n = Math.imul(n ^ (n >>> 16), 2246822519)
  return ((n ^ (n >>> 13)) >>> 0) / 4294967296
}

/**
 * WebGPU Compute Shader 裊裊香煙：
 * - 約 1,500 顆半透明煙粒子（73% 天公爐、27% 大殿內堂香爐）
 * - 3D 捲曲雜訊（Curl-noise 近似無散度流場）盤旋上升，隨高度逐漸擴散、變大並漸隱消散
 * - 出煙口附近疊加微弱香火紅光閃爍
 * 全程於 GPU 端更新，CPU 每幀僅更新 2 個 uniform。
 */
export function createIncenseSmokeSystem(count = 1500): IncenseSmokeSystem {
  const splitA = Math.round(count * 0.73)
  const posArr = new Float32Array(count * 4) // xyz + age
  const metaArr = new Float32Array(count * 4) // life, seed, emitterId, size

  for (let i = 0; i < count; i += 1) {
    const life = 3.6 + hash1(i, 11) * 2.6
    metaArr[i * 4] = life
    metaArr[i * 4 + 1] = hash1(i, 23) * 6.2831
    metaArr[i * 4 + 2] = i < splitA ? 0 : 1
    metaArr[i * 4 + 3] = 0.1 + hash1(i, 37) * 0.08
    // 錯開初始年齡，避免所有粒子同步重生產生脈衝感；初始放在遠處，首幀即依年齡重置到出煙口
    posArr[i * 4] = 0
    posArr[i * 4 + 1] = -50
    posArr[i * 4 + 2] = 0
    posArr[i * 4 + 3] = life * (1 + hash1(i, 53))
  }

  const posBuf = instancedArray(posArr, 'vec4')
  const metaBuf = instancedArray(metaArr, 'vec4')
  const uDt = uniform(1 / 60)
  const uRitualBoost = uniform(0.0)
  const uEmitA = uniform(new THREE.Vector3(0, 1.1, 1))
  const uEmitB = uniform(new THREE.Vector3(0, 1.55, -10))

  const computeUpdate = compute(
    Fn(() => {
      const p = posBuf.element(instanceIndex).toVar()
      const m = metaBuf.element(instanceIndex)
      const life = m.x
      const seed = m.y
      const emitter = m.z.lessThan(0.5).select(uEmitA, uEmitB)

      const age = p.w.add(uDt).toVar()
      const expired = age.greaterThan(life)

      // 重生：於出煙口附近的小圓盤內隨機分佈（以 seed + time 生成偽隨機偏移）
      const ang = seed.mul(13.7).add(time.mul(2.3))
      const rad = sin(seed.mul(41.3).add(time.mul(1.7))).mul(0.5).add(0.5).mul(0.16)
      const spawn = vec3(
        emitter.x.add(cos(ang).mul(rad)),
        emitter.y,
        emitter.z.add(sin(ang).mul(rad)),
      )

      // 3D 捲曲雜訊近似流場（隨年齡擴散幅度增加，形成盤旋上升的煙縷）
      const t = time.mul(0.6).add(seed)
      const spreadK = float(0.12).add(age.mul(0.16))
      const cx = sin(p.y.mul(1.7).add(t)).sub(cos(p.z.mul(1.3).sub(t.mul(0.8))))
      const cz = cos(p.x.mul(1.5).add(t.mul(0.9))).sub(sin(p.y.mul(1.1).sub(t)))
      const rise = float(0.42).add(sin(seed.mul(7.1)).mul(0.08))
      const vel = vec3(cx.mul(spreadK), rise.mul(float(1.0).sub(age.div(life).mul(0.45))), cz.mul(spreadK))
      const advected = p.xyz.add(vel.mul(uDt))

      p.x.assign(expired.select(spawn.x, advected.x))
      p.y.assign(expired.select(spawn.y, advected.y))
      p.z.assign(expired.select(spawn.z, advected.z))
      p.w.assign(expired.select(float(0.0), age))
      posBuf.element(instanceIndex).assign(p)
    })(),
    count,
  )

  const mat = new THREE.SpriteNodeMaterial({
    transparent: true,
    depthWrite: false,
  })
  const pNode = posBuf.toAttribute()
  const mNode = metaBuf.toAttribute()
  const lifeT = clamp(pNode.w.div(mNode.x), 0.0, 1.0)
  const fadeIn = smoothstep(float(0.0), float(0.08), lifeT)
  const fadeOut = float(1.0).sub(smoothstep(float(0.45), float(1.0), lifeT))
  const radial = smoothstep(float(0.5), float(0.05), uv().sub(0.5).length())

  // 出煙口香火紅光：前 12% 生命週期呈暖紅橘並帶閃爍，之後轉為柔和灰白煙
  const ember = float(1.0).sub(smoothstep(float(0.0), float(0.12), lifeT))
  const flicker = sin(time.mul(9.0).add(mNode.y.mul(5.0))).mul(0.25).add(0.75)
  const smokeCol = mix(color('#9a948c'), color('#c8c2b8'), lifeT)
  const emberCol = color('#ff6a2a').mul(1.8).mul(flicker)

  mat.positionNode = pNode.xyz
  mat.scaleNode = mNode.w.mul(float(0.55).add(lifeT.mul(2.6)).mul(float(1.0).add(uRitualBoost.mul(0.28))))
  mat.colorNode = mix(smokeCol, emberCol, clamp(ember.add(uRitualBoost.mul(0.35)), 0.0, 1.0))
  mat.opacityNode = radial.mul(fadeIn).mul(fadeOut).mul(mix(float(0.2), float(0.55), ember)).mul(float(1.0).add(uRitualBoost.mul(0.85)))

  const sprite = new THREE.Sprite(mat)
  sprite.name = 'Temple_WebGPU_Incense_Smoke'
  sprite.count = count
  sprite.frustumCulled = false
  sprite.renderOrder = 4

  return {
    sprite,
    computeUpdate,
    count,
    setEmitters(a, b) {
      uEmitA.value.copy(a)
      uEmitB.value.copy(b)
    },
    setDelta(dt) {
      uDt.value = Math.min(0.05, Math.max(0.001, dt))
    },
    setRitualBoost(boost) {
      uRitualBoost.value = Math.min(1.5, Math.max(0, boost))
    },
  }
}
