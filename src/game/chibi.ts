import * as THREE from 'three'
import { createStarCloakMessenger, type StarCloakMessengerInstance } from './star-cloak-messenger'
import type { FortuneSpiritDogInstance } from './fortune-spirit-dog'
import { createMoonFairyCeladon, type MoonFairyCeladonInstance } from './moon-fairy-celadon'
import { createMalePrayerDevotee, type MalePrayerDevoteeInstance } from './male-prayer-devotee'
import {
  AVATAR_FORM_OPTIONS,
  getSavedAvatarForm,
  setSavedAvatarForm,
  type AvatarForm,
  type ChibiPalette,
} from './avatar-meta'
export {
  AVATAR_FORM_OPTIONS,
  getSavedAvatarForm,
  setSavedAvatarForm,
  type AvatarForm,
  type ChibiPalette,
}

/**
 * Q 版手繪 3D 啞光黏土／收藏級盲盒風格角色
 * - 支援一般古典黏土角色（攤主／香客 NPC）
 * - 支援「開發期造型即時選擇器」四款純 Three.js 程式化造型：
 *   1. 'moon_fairy_celadon'：月華仙子（青瓷款）
 *   2. 'pink_prayer_maiden'：粉嫩祈願款（星光斗篷使者粉紅系）
 *   3. 'male_prayer_devotee'：清雅男信眾（束髮金邊長袍款）
 *   4. 'fortune_spirit_dog'：招福靈犬（單尾版）
 *   切換時附帶金色星塵光暈過場特效。
 */
export const CHIBI_PALETTES: Record<string, ChibiPalette> = {
  jade: { robe: '#fbf7ee', sash: '#6e9882', hair: '#3a6692' },
  vermillion: { robe: '#b64332', sash: '#f2cb73', hair: '#2a1d18' },
  moon: { robe: '#ffffff', sash: '#4b88ba', hair: '#3678b4' },
  scholar: { robe: '#4e7284', sash: '#d9c89e', hair: '#1e1a17' },
  monk: { robe: '#b58334', sash: '#4a2f18', hair: '#2a1e16' },
  peach: { robe: '#cf7569', sash: '#f4e0d4', hair: '#221714' },
  lavender: { robe: '#85739a', sash: '#e6ded3', hair: '#221926' },
  amber: { robe: '#a67b41', sash: '#59381e', hair: '#271c15' },
  pine: { robe: '#3a5f45', sash: '#d4ad64', hair: '#201b17' },
  rose: { robe: '#b85468', sash: '#faede8', hair: '#2a1c1a' },
  indigo: { robe: '#304768', sash: '#d8caa6', hair: '#1a1816' },
  gold: { robe: '#c69532', sash: '#702d20', hair: '#281c14' },
  terracotta: { robe: '#92523e', sash: '#decab0', hair: '#271d18' },
  azure: { robe: '#4f859d', sash: '#ece6d8', hair: '#1c1b20' },
  crimson: { robe: '#8e2724', sash: '#e4c472', hair: '#221513' },
  silver: { robe: '#8e989d', sash: '#353a3e', hair: '#2a2826' },
  plum: { robe: '#5c3d56', sash: '#ded0c4', hair: '#241a22' },
  ochre: { robe: '#a6722d', sash: '#4b321c', hair: '#271c15' },
  teal: { robe: '#366e66', sash: '#e8dcbe', hair: '#1b221e' },
  charcoal: { robe: '#3a3a42', sash: '#b09972', hair: '#1c1c1e' },
}

const clay = (color: string) => new THREE.MeshLambertMaterial({ color })

export class Chibi {
  readonly root = new THREE.Group()

  // 幾何體階層容器（一般古典黏土角色）
  private readonly proceduralGroup = new THREE.Group()
  private readonly body = new THREE.Group()
  private readonly head = new THREE.Group()
  private readonly legL = new THREE.Group()
  private readonly legR = new THREE.Group()
  private readonly armL = new THREE.Group()
  private readonly armR = new THREE.Group()

  // 獨立模組玩家四款造型：「月華仙子（青瓷款）」、「粉嫩祈願款」、「清雅男信眾」、「招福靈犬（單尾版）」
  private moonFairyCeladon: MoonFairyCeladonInstance | null = null
  private starCloakMessenger: StarCloakMessengerInstance | null = null
  private malePrayerDevotee: MalePrayerDevoteeInstance | null = null
  private fortuneSpiritDog: FortuneSpiritDogInstance | null = null
  private avatarForm: AvatarForm = 'moon_fairy_celadon'

  // 幻化切換金色星塵光暈特效
  private burstGroup: THREE.Group | null = null
  private burstRing: THREE.Mesh | null = null
  private burstRingMat: THREE.MeshBasicMaterial | null = null
  private burstSparks: { mesh: THREE.Mesh; angle: number; speed: number; radius: number; y0: number }[] = []
  private burstSparkMat: THREE.MeshBasicMaterial | null = null
  private burstTimer = 0

  // 外部自訂 3D 模型 (.glb / .gltf) 容器與動畫混合器
  private customModelGroup: THREE.Object3D | null = null
  private customMixer: THREE.AnimationMixer | null = null

  // 啞光手繪黏土材質
  private readonly robeMat = clay('#fbf7ee')
  private readonly sleeveMat = clay('#fbf7ee')
  private readonly sashMat = clay('#6e9882')
  private readonly hairMat = clay('#3a6692')
  private readonly skinMat = clay('#fbe4ce')
  private readonly darkMat = clay('#221815')
  private readonly shoeMat = clay('#352822')
  private readonly goldMat = clay('#f2cb73')

  private phase = 0
  private walk = 0
  private bowBlend = 0

  constructor() {
    this.root.add(this.proceduralGroup)
    this.proceduralGroup.add(this.body)

    for (const [leg, x] of [[this.legL, -0.11], [this.legR, 0.11]] as const) {
      leg.position.set(x, 0.32, 0)
      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.085, 0.22, 14), this.robeMat)
      shin.position.y = -0.11
      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.105, 16, 12), this.shoeMat)
      foot.scale.set(1, 0.62, 1.4)
      foot.position.set(0, -0.22, 0.04)
      leg.add(shin, foot)
      this.body.add(leg)
    }

    const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.35, 0.46, 20), this.robeMat)
    robe.position.y = 0.52
    const sash = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.09, 20), this.sashMat)
    sash.position.y = 0.62
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.035, 8, 20), this.sashMat)
    collar.rotation.x = Math.PI / 2
    collar.position.y = 0.74
    this.body.add(robe, sash, collar)

    for (const [arm, side] of [[this.armL, -1], [this.armR, 1]] as const) {
      arm.position.set(side * 0.25, 0.72, 0)
      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.11, 0.26, 14), this.sleeveMat)
      sleeve.position.y = -0.12
      sleeve.rotation.z = side * 0.18
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.07, 14, 12), this.skinMat)
      hand.position.set(side * 0.02, -0.26, 0)
      arm.add(sleeve, hand)
      this.body.add(arm)
    }

    this.head.position.y = 0.98
    const face = new THREE.Mesh(new THREE.SphereGeometry(0.33, 28, 22), this.skinMat)
    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.346, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.58),
      this.hairMat,
    )
    hairCap.rotation.x = -0.26
    hairCap.position.set(0, 0.02, -0.02)

    const bangCenter = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10), this.hairMat)
    bangCenter.scale.set(1.1, 0.65, 0.8)
    bangCenter.position.set(0, 0.18, 0.27)
    bangCenter.rotation.x = 0.35

    const bangLeft = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 10), this.hairMat)
    bangLeft.scale.set(1, 0.65, 0.8)
    bangLeft.position.set(-0.16, 0.16, 0.25)
    bangLeft.rotation.set(0.3, -0.25, -0.2)

    const bangRight = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 10), this.hairMat)
    bangRight.scale.set(1, 0.65, 0.8)
    bangRight.position.set(0.16, 0.16, 0.25)
    bangRight.rotation.set(0.3, 0.25, 0.2)

    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.135, 18, 14), this.hairMat)
    bun.position.set(0, 0.34, -0.05)

    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.36, 10), this.goldMat)
    pin.rotation.z = Math.PI / 2
    pin.position.copy(bun.position)

    const pinBallL = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), this.goldMat)
    pinBallL.position.set(-0.19, 0.34, -0.05)
    const pinBallR = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), this.goldMat)
    pinBallR.position.set(0.19, 0.34, -0.05)

    this.head.add(face, hairCap, bangCenter, bangLeft, bangRight, bun, pin, pinBallL, pinBallR)

    for (const side of [-1, 1]) {
      const eyeGroup = new THREE.Group()
      eyeGroup.position.set(side * 0.11, 0.01, 0.295)
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 12), this.darkMat)
      eye.scale.set(1, 1.35, 0.45)
      const highlight = new THREE.Mesh(
        new THREE.SphereGeometry(0.016, 10, 8),
        new THREE.MeshBasicMaterial({ color: '#ffffff' }),
      )
      highlight.position.set(side * 0.012, 0.024, 0.035)
      eyeGroup.add(eye, highlight)
      this.head.add(eyeGroup)

      const blush = new THREE.Mesh(
        new THREE.CircleGeometry(0.055, 18),
        new THREE.MeshBasicMaterial({ color: '#fcaaa0', transparent: true, opacity: 0.82 }),
      )
      blush.position.set(side * 0.19, -0.08, 0.28)
      blush.rotation.y = side * 0.52
      this.head.add(blush)
    }

    const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.007, 6, 14, Math.PI), this.darkMat)
    mouth.rotation.z = Math.PI
    mouth.position.set(0, -0.09, 0.32)
    this.head.add(mouth)

    this.body.add(this.head)

    this.root.traverse(obj => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true
        obj.receiveShadow = true
      }
    })
  }

  /** 啟用玩家專屬造型（依已保存選擇載入三款之一） */
  enableStarCloakMessenger(): void {
    this.setAvatarForm(getSavedAvatarForm(), false)
  }

  /** 切換玩家造型（'moon_fairy_celadon' | 'pink_prayer_maiden' | 'male_prayer_devotee' | 'fortune_spirit_dog'），可播放金色星塵光暈切換過場 */
  setAvatarForm(form: AvatarForm, withBurst = false): void {
    const effectiveForm: AvatarForm = form === 'fortune_spirit_dog' ? 'moon_fairy_celadon' : form
    this.avatarForm = effectiveForm
    setSavedAvatarForm(effectiveForm)
    this.proceduralGroup.visible = false

    if (this.moonFairyCeladon) this.moonFairyCeladon.root.visible = false
    if (this.starCloakMessenger) this.starCloakMessenger.root.visible = false
    if (this.malePrayerDevotee) this.malePrayerDevotee.root.visible = false
    if (this.fortuneSpiritDog) this.fortuneSpiritDog.root.visible = false

    const registerAvatarLights = (avatarRoot: THREE.Object3D): void => {
      const w = globalThis as unknown as { __TEMPLE_NATIVE_WEBGPU__?: boolean; __TEMPLE_RESCAN_LIGHTS__?: boolean }
      const matCache = new Map<string, THREE.Material>()
      avatarRoot.traverse(obj => {
        if (w.__TEMPLE_NATIVE_WEBGPU__ && (obj as THREE.PointLight).isPointLight && !obj.userData.__pooledLight) {
          obj.visible = false
        }
        const mesh = obj as THREE.Mesh
        if (!mesh.isMesh || !mesh.material) return
        // 合併角色內部相同參數的靜態純色材質，加速首次切換 WebGPU 著色器編譯
        if (!Array.isArray(mesh.material)) {
          const m = mesh.material as THREE.MeshStandardMaterial
          if (
            m instanceof THREE.MeshStandardMaterial &&
            !(m as { isNodeMaterial?: boolean }).isNodeMaterial &&
            !m.transparent &&
            !m.map &&
            !m.normalMap &&
            !m.roughnessMap &&
            (!m.emissive || m.emissive.getHex() === 0 || m.emissiveIntensity === 0)
          ) {
            const key = `${m.color.getHexString()}|${m.roughness.toFixed(2)}|${m.metalness.toFixed(2)}|${m.side}`
            const existing = matCache.get(key)
            if (existing) mesh.material = existing
            else matCache.set(key, m)
          }
        }
        // 小裝飾零件（如眼珠、髮飾、星塵珠）不需投射即時陰影，保留主體與衣袍陰影
        if (mesh.castShadow && mesh.geometry) {
          if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere()
          if (mesh.geometry.boundingSphere && mesh.geometry.boundingSphere.radius < 0.18) {
            mesh.castShadow = false
          }
        }
      })
      if (w.__TEMPLE_NATIVE_WEBGPU__) {
        w.__TEMPLE_RESCAN_LIGHTS__ = true
      }
    }

    if (effectiveForm === 'male_prayer_devotee') {
      if (!this.malePrayerDevotee) {
        this.malePrayerDevotee = createMalePrayerDevotee()
        registerAvatarLights(this.malePrayerDevotee.root)
        this.root.add(this.malePrayerDevotee.root)
      }
      this.malePrayerDevotee.root.visible = true
    } else if (effectiveForm === 'pink_prayer_maiden') {
      if (!this.starCloakMessenger) {
        this.starCloakMessenger = createStarCloakMessenger()
        registerAvatarLights(this.starCloakMessenger.root)
        this.root.add(this.starCloakMessenger.root)
      }
      this.starCloakMessenger.root.visible = true
    } else {
      if (!this.moonFairyCeladon) {
        this.moonFairyCeladon = createMoonFairyCeladon()
        registerAvatarLights(this.moonFairyCeladon.root)
        this.root.add(this.moonFairyCeladon.root)
      }
      this.moonFairyCeladon.root.visible = true
    }

    if (withBurst) {
      this.playTransformBurst()
    }
  }

  getAvatarForm(): AvatarForm {
    return this.avatarForm
  }

  /** 播放金色星塵幻化切換光暈（0.75 秒平滑淡出） */
  playTransformBurst(): void {
    if (!this.burstGroup) {
      const grp = new THREE.Group()
      grp.name = 'Transform_Golden_Aura'

      const ringMat = new THREE.MeshBasicMaterial({
        color: '#ffe07a',
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.46, 32), ringMat)
      ring.rotation.x = -Math.PI / 2
      ring.position.y = 0.04
      grp.add(ring)

      const sparkMat = new THREE.MeshBasicMaterial({
        color: '#ffec9e',
        transparent: true,
        opacity: 0,
        depthWrite: false,
      })
      const sparkGeo = new THREE.SphereGeometry(0.026, 8, 6)
      for (let i = 0; i < 16; i += 1) {
        const mesh = new THREE.Mesh(sparkGeo, sparkMat)
        grp.add(mesh)
        this.burstSparks.push({
          mesh,
          angle: (i / 16) * Math.PI * 2,
          speed: 1.4 + (i % 4) * 0.35,
          radius: 0.32 + (i % 3) * 0.14,
          y0: 0.12 + (i % 5) * 0.16,
        })
      }

      this.burstGroup = grp
      this.burstRing = ring
      this.burstRingMat = ringMat
      this.burstSparkMat = sparkMat
      this.root.add(grp)
    }
    this.burstGroup.visible = true
    this.burstTimer = 0.75
  }

  /** 觸發角色敬拜互動（星光使者點頭敬拜／招福靈犬坐立雙爪合十拜拜） */
  triggerInteract(): void {
    this.triggerPray(2.6)
  }

  triggerPray(durationSeconds = 2.6): void {
    if (this.avatarForm === 'fortune_spirit_dog' && this.fortuneSpiritDog) {
      this.fortuneSpiritDog.triggerPray(durationSeconds)
    } else if (this.avatarForm === 'male_prayer_devotee' && this.malePrayerDevotee) {
      this.malePrayerDevotee.triggerInteract()
    } else if (this.avatarForm === 'pink_prayer_maiden' && this.starCloakMessenger) {
      this.starCloakMessenger.triggerInteract()
    } else {
      this.moonFairyCeladon?.triggerInteract()
    }
  }

  /** 釋放獨立模組幾何、材質與動態貼圖資源 */
  dispose(): void {
    if (this.moonFairyCeladon) {
      this.root.remove(this.moonFairyCeladon.root)
      this.moonFairyCeladon.dispose()
      this.moonFairyCeladon = null
    }
    if (this.starCloakMessenger) {
      this.root.remove(this.starCloakMessenger.root)
      this.starCloakMessenger.dispose()
      this.starCloakMessenger = null
    }
    if (this.malePrayerDevotee) {
      this.root.remove(this.malePrayerDevotee.root)
      this.malePrayerDevotee.dispose()
      this.malePrayerDevotee = null
    }
    if (this.fortuneSpiritDog) {
      this.root.remove(this.fortuneSpiritDog.root)
      this.fortuneSpiritDog.dispose()
      this.fortuneSpiritDog = null
    }
  }

  /** 切換預設色盤或外觀風格（一般黏土角色使用；星光斗篷使者維持專屬粉紅系配色） */
  setPalette(id: string): void {
    const p = CHIBI_PALETTES[id] ?? CHIBI_PALETTES.jade
    this.robeMat.color.set(p.robe)
    this.sleeveMat.color.set(p.robe)
    this.sashMat.color.set(p.sash)
    this.hairMat.color.set(p.hair)
  }

  /** 載入外部自訂 .glb / .gltf 模型 */
  setCustomModel(model: THREE.Object3D): void {
    if (this.customModelGroup) {
      this.root.remove(this.customModelGroup)
      this.customModelGroup = null
    }
    this.proceduralGroup.visible = false
    if (this.starCloakMessenger) this.starCloakMessenger.root.visible = false

    model.traverse(child => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = true
        child.receiveShadow = true
      }
    })
    this.customModelGroup = model
    this.root.add(model)
  }

  /** 恢復為程式化幾何體風格 */
  restoreProceduralModel(): void {
    if (this.customModelGroup) {
      this.root.remove(this.customModelGroup)
      this.customModelGroup = null
    }
    this.customMixer = null
    if (this.starCloakMessenger) this.starCloakMessenger.root.visible = true
    else this.proceduralGroup.visible = true
  }

  /** 回傳目前啟用角色模組的 WebGPU Compute Shader 節點 */
  getGpuComputeNodes(dt: number): unknown[] {
    if (this.moonFairyCeladon && this.moonFairyCeladon.root.visible && this.moonFairyCeladon.getGpuComputeNodes) {
      return this.moonFairyCeladon.getGpuComputeNodes(dt)
    }
    return []
  }

  /**
   * 角色每幀動作與動畫
   * @param speed 移動速度（米/秒）
   * @param bow 0..1 合十鞠躬參拜混合係數
   */
  animate(dt: number, time: number, speed: number, reducedMotion: boolean, bow = 0, cameraPos?: THREE.Vector3): void {
    // 幻化切換金色星塵光暈更新
    if (this.burstTimer > 0 && this.burstGroup && this.burstRing && this.burstRingMat && this.burstSparkMat) {
      this.burstTimer = Math.max(0, this.burstTimer - dt)
      const p = 1 - this.burstTimer / 0.75 // 0..1
      const fade = Math.sin(p * Math.PI)
      this.burstRing.scale.setScalar(0.65 + p * 1.45)
      this.burstRing.position.y = 0.04 + p * 0.45
      this.burstRingMat.opacity = fade * 0.78
      this.burstSparkMat.opacity = fade * 0.92
      for (const sp of this.burstSparks) {
        const a = sp.angle + p * Math.PI * 2.2
        const r = sp.radius + p * 0.32
        sp.mesh.position.set(Math.cos(a) * r, sp.y0 + p * 0.95 * sp.speed * 0.45, Math.sin(a) * r)
        sp.mesh.scale.setScalar(1.2 - p * 0.7)
      }
      if (this.burstTimer <= 0) {
        this.burstGroup.visible = false
      }
    }

    // A1. 獨立模組「月華仙子（青瓷款）」動畫
    if (this.moonFairyCeladon && this.moonFairyCeladon.root.visible) {
      this.moonFairyCeladon.update(dt, time, speed, reducedMotion, bow, cameraPos)
      return
    }

    // A2. 獨立模組「招福靈犬（單尾版）」動畫
    if (this.fortuneSpiritDog && this.fortuneSpiritDog.root.visible) {
      this.fortuneSpiritDog.update(dt, time, speed, reducedMotion, bow)
      return
    }

    // A3. 獨立模組「清雅男信眾（束髮金邊長袍款）」動畫
    if (this.malePrayerDevotee && this.malePrayerDevotee.root.visible) {
      this.malePrayerDevotee.update(dt, time, speed, reducedMotion, bow)
      return
    }

    // A4. 獨立模組「粉嫩祈願款（星光斗篷使者）」動畫
    if (this.starCloakMessenger && this.starCloakMessenger.root.visible) {
      this.starCloakMessenger.update(dt, time, speed, reducedMotion, bow)
      return
    }

    const target = THREE.MathUtils.clamp(speed / 3.0, 0, 1)
    this.walk = THREE.MathUtils.damp(this.walk, target, 11, dt)
    this.phase += dt * (4.2 + speed * 2.8)
    const motion = reducedMotion ? 0.35 : 1
    const breathe = Math.sin(time * 2.1) * 0.014 * (1 - this.walk) * motion
    const hop = Math.abs(Math.sin(this.phase)) * 0.048 * this.walk * motion

    this.bowBlend = THREE.MathUtils.damp(this.bowBlend, bow > 0 ? 1 : 0, 8, dt)
    const k = this.bowBlend

    // B. 外部 GLB 模型動畫
    if (this.customModelGroup && this.customModelGroup.visible) {
      if (this.customMixer) {
        this.customMixer.update(dt)
      }
      const dip = bow > 0 ? Math.max(0, Math.sin(bow * Math.PI * 4 - Math.PI / 2) * 0.5 + 0.5) : 0
      const bowTilt = (reducedMotion ? 0.14 : 0.28) * dip * k
      this.customModelGroup.position.y = hop
      this.customModelGroup.rotation.x = bowTilt
      this.customModelGroup.rotation.z = Math.sin(this.phase * 0.5) * 0.04 * this.walk * motion
      this.customModelGroup.scale.set(1, 1 + breathe, 1)
      return
    }

    // C. 一般古典黏土角色動畫
    const swing = Math.sin(this.phase) * 0.75 * this.walk * motion
    this.legL.rotation.x = swing
    this.legR.rotation.x = -swing
    this.armL.rotation.x = -swing * 0.8
    this.armR.rotation.x = swing * 0.8

    this.body.position.y = hop
    this.head.position.y = 0.98 + breathe
    this.head.rotation.z = Math.sin(this.phase * 0.5) * 0.06 * this.walk * motion
    this.body.scale.set(1, 1 + breathe, 1)

    if (k > 0.001) {
      this.armL.rotation.x = THREE.MathUtils.lerp(this.armL.rotation.x, -1.25, k)
      this.armR.rotation.x = THREE.MathUtils.lerp(this.armR.rotation.x, -1.25, k)
      this.armL.rotation.z = -0.55 * k
      this.armR.rotation.z = 0.55 * k
      const dip = bow > 0 ? Math.max(0, Math.sin(bow * Math.PI * 4 - Math.PI / 2) * 0.5 + 0.5) : 0
      const amount = (reducedMotion ? 0.2 : 0.42) * dip * k
      this.body.rotation.x = amount * 0.35
      this.head.rotation.x = amount
      this.body.position.y = hop - 0.16 * k
      this.legL.rotation.x = THREE.MathUtils.lerp(this.legL.rotation.x, 0.85, k)
      this.legR.rotation.x = THREE.MathUtils.lerp(this.legR.rotation.x, 0.85, k)
    } else {
      this.armL.rotation.z = this.armR.rotation.z = 0
      this.body.rotation.x = 0
      this.head.rotation.x = 0
    }
  }
}
