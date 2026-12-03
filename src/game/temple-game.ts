import * as THREE from 'three'
import type { Audio } from '../engine/audio'
import type { Input } from '../engine/input'
import { Assets } from '../engine/assets'
import { Physics, RAPIER } from '../engine/physics'
import type { Renderer } from '../engine/renderer'
import type { Quality } from '../engine/save'
import { GameTelemetry } from '../engine/telemetry'
import { CONFIG } from './config'
import { TEMPLE_MODEL_URLS } from './temple-assets'
import { LOTUS_POND } from './temple-courtyard'
import { POINT_TARGETS, TempleWorld, type ShrinePoint, type ShrinePointId } from './temple-world'
import { disposeWorldScene } from './world-dispose'

/**
 * - `browse`: in the temple, mouse is free for the page; the visitor stands still (default after entering).
 * - `explore`: WASD / arrows / stick move the visitor. The mouse is still never captured.
 * - `panel`: a ritual panel is open; movement stops and resumes into the previous mode on close.
 */
export type TempleMode = 'loading' | 'select' | 'browse' | 'explore' | 'panel'

const HALF_HEIGHT = 0.55
const RADIUS = 0.36
const FOOT_OFFSET = HALF_HEIGHT + RADIUS
const LOOK_HEIGHT = 1.25
const ZOOM_MIN = 2.4
const ZOOM_MAX = 8
const PITCH_MIN = -0.2
const PITCH_MAX = 1.15
/** Extra reach beyond a station's prompt radius at which a click still opens it. */
const CLICK_REACH = 1.4

export type ClickResult = { kind: 'open'; id: ShrinePointId } | { kind: 'far'; point: ShrinePoint } | null

/**
 * 規劃指引自動行走路徑：跨區自動經由山門、月亮門松林小徑與前後殿過水迴廊，避免被建築牆面阻擋。
 */
export function planGuidePath(start: THREE.Vector3, dest: THREE.Vector3): THREE.Vector3[] {
  const waypoints: THREE.Vector3[] = []
  const push = (x: number, y: number, z: number) => waypoints.push(new THREE.Vector3(x, y, z))

  const startInSanctuary = start.x < -50
  const destInSanctuary = dest.x < -50
  const startInRearHall = start.z < -14 && start.x > -24
  const destInRearHall = dest.z < -14 && dest.x > -24

  // 1. 若起點在山門外，先穿過山門進入前庭
  if (start.z > 48) {
    push(0, 0, 48.0)
    push(0, 0, 44.0)
  }

  // 2. 若起點在後殿凌霄寶殿且目的地不在後殿，先經左右過水迴廊回到正殿前
  if (startInRearHall && !destInRearHall) {
    const side = start.x >= 0 ? 1 : -1
    push(0, 0.28, -17.5)
    push(side * 5.85, 0.28, -14.55)
    push(side * 5.85, 0.28, -8.5)
    push(0, 0.28, -2.2)
    push(0, 0, 1.8)
  }

  // 3. 若起點在昇龍觀音聖境大平台且目的地在主廟區，先下階穿過松林小徑與月亮門
  if (startInSanctuary && !destInSanctuary) {
    push(-55.5, 0.36, 31.0)
    push(-53.5, 0.18, 31.0)
    push(-42.0, 0, 31.0)
    push(-29.6, 0, 31.0)
    push(-24.0, 0, 31.0)
  }

  // 4. 若目的地在昇龍觀音聖境大平台且起點不在聖境，經月亮門與松林小徑登階上台
  if (!startInSanctuary && destInSanctuary) {
    if (start.z < 12) push(0, 0, 18.0)
    push(-24.0, 0, 31.0)
    push(-29.6, 0, 31.0)
    push(-42.0, 0, 31.0)
    push(-53.5, 0.18, 31.0)
    push(-55.5, 0.36, 31.0)
  }

  // 5. 若目的地在後殿凌霄寶殿且起點不在後殿，經正殿與過水迴廊前往後殿
  if (!startInRearHall && destInRearHall) {
    const side = start.x >= 0 ? 1 : -1
    if (start.z > 2.5 || startInSanctuary) push(0, 0, 1.8)
    push(0, 0.28, -2.2)
    push(side * 5.85, 0.28, -8.5)
    push(side * 5.85, 0.28, -14.55)
    push(0, 0.28, -17.5)
  }

  // 6. 同一大區內若跨過中庭前後，加一個前庭中軸樞紐點避開涼亭或水池邊緣
  if (!startInSanctuary && !destInSanctuary && !startInRearHall && !destInRearHall) {
    const crossCourtyard = (start.z > 22 && dest.z < 6) || (start.z < 6 && dest.z > 22)
    if (crossCourtyard && Math.abs(start.x - dest.x) > 8) {
      push(0, 0, 18.0)
    }
  }

  waypoints.push(dest.clone())
  return waypoints
}

export class TempleGame {
  mode: TempleMode = 'loading'
  /** Mode to return to when a panel closes. */
  private resumeMode: 'browse' | 'explore' = 'browse'
  reducedMotion = false
  readonly physics = new Physics(-24)
  readonly world: TempleWorld
  readonly camera = new THREE.PerspectiveCamera(CONFIG.camera.fov, 1, 0.05, 135)
  private readonly body: RAPIER.RigidBody
  private readonly collider: RAPIER.Collider
  private readonly controller: RAPIER.KinematicCharacterController
  private readonly raycaster = new THREE.Raycaster()
  private yaw = 0
  private pitch = 0.32
  private zoom = 4.6
  private camDistance = 4.6
  private readonly camTarget = new THREE.Vector3()
  private camReady = false
  private heading = Math.PI
  private speedNow = 0
  private vy = 0
  private time = 0
  private selectOrbit = 0
  /** Seconds left in a worship pose (face the target, palms together, bow); movement is held meanwhile. */
  private ritualLeft = 0
  private ritualLength = 1
  private ritualHeading = 0
  private ritualDone: (() => void) | null = null
  /** Decorations temporarily hidden because they sit between the lens and the visitor. */
  private readonly occluders: THREE.Object3D[] = []
  private readonly lastOccludeCamPos = new THREE.Vector3()
  private readonly lastOccludeTarget = new THREE.Vector3()
  private occludeFrameCount = 0
  private occludeWasMoving = false
  active: ShrinePoint | null = null
  /** Station the guide arrow currently points to. */
  guide: ShrinePoint | null = null
  private navQueue: THREE.Vector3[] = []
  private targetDestination: THREE.Vector3 | null = null
  private pendingStationId: ShrinePointId | null = null
  private readonly clickMarker: THREE.Mesh
  onNear: (point: ShrinePoint | null) => void = () => undefined
  /** 開發驗證用：前庭大殿構圖專屬 Hero Camera 模式（預設關閉，不更動正式相機預設邏輯） */
  heroCameraMode = false
  onGuide: (point: ShrinePoint | null, distance: number) => void = () => undefined
  onClickResult: (result: ClickResult) => void = () => undefined

  readonly telemetry = new GameTelemetry()

  // Zero-allocation cached vectors and objects for step, render, and occlusion
  private readonly _vForward = new THREE.Vector3()
  private readonly _vRight = new THREE.Vector3()
  private readonly _vWish = new THREE.Vector3()
  private readonly _vToTarget = new THREE.Vector3()
  private readonly _vHere = new THREE.Vector3()
  private readonly _vPos = new THREE.Vector3()
  private readonly _vFeet = new THREE.Vector3()
  private readonly _vTarget = new THREE.Vector3()
  private readonly _vDir = new THREE.Vector3()
  private readonly _rapierRayOrigin = { x: 0, y: 0, z: 0 }
  private readonly _rapierRayDir = { x: 0, y: 0, z: 0 }
  private readonly _rapierRay = new RAPIER.Ray(this._rapierRayOrigin, this._rapierRayDir)
  private readonly _vOccludeToTarget = new THREE.Vector3()
  private readonly _vOccludeOrigin = new THREE.Vector3()
  private readonly _occludeIgnore = new Set<THREE.Object3D>()

  constructor(private readonly renderer: Renderer, private readonly input: Input, private readonly audio: Audio) {
    this.world = new TempleWorld(this.physics, this.renderer.gl, this.telemetry)
      ; (window as unknown as Record<string, unknown>).__templeTelemetry__ = this.telemetry
      ; (window as unknown as Record<string, unknown>).__templeGame__ = this
    const markerGeo = new THREE.RingGeometry(0.18, 0.44, 24)
    markerGeo.rotateX(-Math.PI / 2)
    this.clickMarker = new THREE.Mesh(
      markerGeo,
      new THREE.MeshBasicMaterial({ color: '#f5d688', transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })
    )
    this.clickMarker.visible = false
    this.clickMarker.renderOrder = 4
    this.world.scene.add(this.clickMarker)
    const s = this.world.spawn
    this.body = this.physics.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(s.x, s.y, s.z))
    this.collider = this.physics.world.createCollider(RAPIER.ColliderDesc.capsule(HALF_HEIGHT, RADIUS).setFriction(0), this.body)
    this.controller = this.physics.world.createCharacterController(0.02)
    this.controller.enableAutostep(0.65, 0.15, false)
    this.controller.enableSnapToGround(0.65)
    this.world.applyQuality(this.renderer.quality)
    this.physics.world.step()
  }

  async loadModels(_assets: Assets): Promise<void> {
    // Main hall Guanyin, Cai Shen, and Yue Lao are sculpted directly as 3D matte-clay chibi statues.
    void TEMPLE_MODEL_URLS
  }

  get position(): THREE.Vector3 {
    const t = this.body.translation()
    return new THREE.Vector3(t.x, t.y, t.z)
  }

  get feet(): THREE.Vector3 {
    const t = this.body.translation()
    return new THREE.Vector3(t.x, t.y - FOOT_OFFSET, t.z)
  }

  showSelect(): void {
    this.mode = 'select'
    this.world.placeAvatarAtStand()
  }

  /** Walk through the gate: the visitor appears inside, in browse mode (mouse free, standing still). */
  enter(): void {
    const s = this.world.spawn
    this.body.setTranslation({ x: s.x, y: s.y, z: s.z }, true)
    this.body.setNextKinematicTranslation({ x: s.x, y: s.y, z: s.z })
    this.yaw = 0
    this.pitch = 0.32
    this.heading = Math.PI
    this.camReady = false
    this.mode = 'browse'
    this.resumeMode = 'browse'
    this.audio.play('bell')
    this.telemetry.reset()
  }

  startExplore(): void {
    if (this.mode === 'browse' || this.mode === 'panel') { this.mode = 'explore'; this.resumeMode = 'explore' }
  }

  stopExplore(): void {
    if (this.mode === 'explore') { this.mode = 'browse'; this.resumeMode = 'browse' }
    this.input.clearHeld()
  }

  openPanel(): void {
    if (this.mode === 'browse' || this.mode === 'explore') { this.resumeMode = this.mode; this.mode = 'panel' }
    this.input.clearHeld()
  }

  closePanel(): void {
    if (this.mode === 'panel') this.mode = this.resumeMode
    this.input.clearHeld()
    this.input.takeClicks()
  }

  /** Turn the visitor toward a point and play the palms-together bow, then call `done`. */
  worship(target: { x: number; z: number }, seconds: number, done: () => void): void {
    const t = this.body.translation()
    this.ritualHeading = Math.atan2(target.x - t.x, target.z - t.z)
    this.ritualLeft = this.ritualLength = seconds
    this.ritualDone = done
    this.input.clearHeld()
  }

  /** Position visitor and frame cinematic camera towards the East Lotus Wishing Pond. */
  frameWishingPool(): void {
    const p = this.body.translation()
    const isWest = false
    const targetPool = LOTUS_POND

    const poolX = targetPool.x
    const poolZ = targetPool.z
    const dist = Math.hypot(p.x - poolX, p.z - poolZ)

    // Ensure character Y is never below ground level (safety floor guard)
    const safeBodyY = FOOT_OFFSET + 0.05

    // If visitor is farther than viewing station, position them neatly at the stone viewing platform
    if (dist > (isWest ? 5.2 : 7.2)) {
      const approachX = isWest ? poolX + 3.8 : poolX - 5.8
      const approachZ = poolZ
      this.body.setTranslation({ x: approachX, y: safeBodyY, z: approachZ }, true)
      this.body.setNextKinematicTranslation({ x: approachX, y: safeBodyY, z: approachZ })
      this.camTarget.set(approachX, LOOK_HEIGHT, approachZ)
    } else if (p.y < FOOT_OFFSET) {
      // Fix any sunken position immediately
      this.body.setTranslation({ x: p.x, y: safeBodyY, z: p.z }, true)
      this.body.setNextKinematicTranslation({ x: p.x, y: safeBodyY, z: p.z })
    }

    // Orient visitor to face the center of the lotus pool
    const curP = this.body.translation()
    this.heading = Math.atan2(poolX - curP.x, poolZ - curP.z)

    // Frame camera over visitor's shoulder looking directly at the lotus pool
    this.yaw = this.heading + Math.PI - 0.22
    this.pitch = 0.26
    this.zoom = 4.2
    this.camDistance = 4.2
  }

  /** Position visitor onto a location (such as an empty prayer cushion) */
  teleportTo(x: number, z: number): void {
    const p = this.body.translation()
    this.body.setTranslation({ x, y: p.y, z }, true)
    this.body.setNextKinematicTranslation({ x, y: p.y, z })
    this.navQueue = []
    this.targetDestination = null
    this.clickMarker.visible = false
  }

  get worshipping(): boolean { return this.ritualLeft > 0 }
  get inTemple(): boolean { return this.mode === 'browse' || this.mode === 'explore' || this.mode === 'panel' }

  setHeroCamera(enabled: boolean): void {
    this.heroCameraMode = enabled
    this.camReady = false
  }

  toggleHeroCamera(): boolean {
    this.heroCameraMode = !this.heroCameraMode
    this.camReady = false
    return this.heroCameraMode
  }

  setQuality(quality: Quality): void {
    this.renderer.applyQuality(quality)
    this.world.applyQuality(quality)
  }

  /** Used after returning from MarketWorld; the destination is beside the portal, not inside it. */
  enterFromMarket(): void {
    this.enter()
    this.teleportTo(21.8, 14.2)
    this.mode = 'explore'
  }

  step(dt: number): void {
    this.time += dt
    if (this.mode === 'loading' || this.mode === 'select') { this.input.consume('interact'); this.input.takeLook(); this.input.takeZoom(); this.input.takeClicks(); return }
    const free = this.mode === 'browse' || this.mode === 'explore'
    const look = this.input.takeLook()
    const zoom = this.input.takeZoom()
    if (free) {
      this.yaw -= look.x
      this.pitch = THREE.MathUtils.clamp(this.pitch + look.y, PITCH_MIN, PITCH_MAX)
      this.zoom = THREE.MathUtils.clamp(this.zoom * Math.exp(zoom * 0.0012), ZOOM_MIN, ZOOM_MAX)
    }
    if (this.ritualLeft > 0) {
      this.ritualLeft -= dt
      let diff = this.ritualHeading - this.heading
      diff = Math.atan2(Math.sin(diff), Math.cos(diff))
      this.heading += diff * Math.min(1, dt * 8)
      if (this.ritualLeft <= 0) { this.ritualLeft = 0; const done = this.ritualDone; this.ritualDone = null; done?.() }
    }
    const moving = (this.mode === 'explore' || this.mode === 'browse') && this.ritualLeft <= 0
    const hasKeyMove = Math.hypot(this.input.move.x, this.input.move.y) > 0.05
    if (hasKeyMove) {
      this.navQueue = []
      this.targetDestination = null
      this.pendingStationId = null
      this.clickMarker.visible = false
    }

    if (this.clickMarker.visible) {
      const pulse = 1.0 + Math.sin(this.time * 6) * 0.12
      this.clickMarker.scale.set(pulse, pulse, pulse)
      this.clickMarker.rotation.z += dt * 1.6
    }

    const t = this.body.translation()
    this._vForward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw))
    this._vRight.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw))
    this._vWish.set(0, 0, 0)

    if (moving) {
      if (hasKeyMove) {
        this._vWish.addScaledVector(this._vRight, this.input.move.x).addScaledVector(this._vForward, this.input.move.y)
      } else if (this.targetDestination) {
        this._vToTarget.set(
          this.targetDestination.x - t.x,
          0,
          this.targetDestination.z - t.z
        )
        const dist = this._vToTarget.length()
        const isIntermediate = this.navQueue.length > 0
        if (dist < (isIntermediate ? 0.85 : 0.45)) {
          if (isIntermediate) {
            this.targetDestination = this.navQueue.shift() ?? null
          } else {
            this.targetDestination = null
            this.clickMarker.visible = false
            if (this.guide) {
              const idx = this.world.points.findIndex(pt => pt.id === this.guide!.id)
              if (idx >= 0) {
                const [tx, tz] = POINT_TARGETS[idx]
                this.heading = Math.atan2(tx - t.x, tz - t.z)
              }
              this.setGuide(null)
            }
            if (this.pendingStationId) {
              window.dispatchEvent(new CustomEvent('temple:interact', { detail: this.pendingStationId }))
              this.pendingStationId = null
            }
          }
        } else {
          this._vWish.copy(this._vToTarget.normalize())
        }
      }
    }
    const amount = Math.min(1, this._vWish.length())
    if (amount > 0.01) this._vWish.normalize()
    const speed = moving ? (this.input.held('sprint') ? CONFIG.player.sprintSpeed : CONFIG.player.walkSpeed) * amount : 0
    const grounded = this.controller.computedGrounded()
    this.vy = grounded ? -1 : Math.max(-30, this.vy - 24 * dt)
    const desired = { x: this._vWish.x * speed * dt, y: this.vy * dt, z: this._vWish.z * speed * dt }
    this.controller.computeColliderMovement(this.collider, desired)
    const m = this.controller.computedMovement()
    const next = { x: t.x + m.x, y: t.y + m.y, z: t.z + m.z }
    if (next.y < FOOT_OFFSET - 0.02) { next.y = FOOT_OFFSET; this.vy = 0 }
    if (next.y < -5) { const s = this.world.spawn; next.x = s.x; next.y = s.y; next.z = s.z }
    this.body.setNextKinematicTranslation(next)

    const tPhys0 = performance.now()
    this.physics.step(dt)
    this.telemetry.markTag('physics', performance.now() - tPhys0)

    this.speedNow = Math.hypot(m.x, m.z) / Math.max(dt, 1e-4)
    if (amount > 0.01) {
      const targetHeading = Math.atan2(this._vWish.x, this._vWish.z)
      let diff = targetHeading - this.heading
      diff = Math.atan2(Math.sin(diff), Math.cos(diff))
      this.heading += diff * Math.min(1, dt * 12)
    }

    this._vHere.set(next.x, 0, next.z)
    const near = this.mode === 'panel' ? this.active : this.world.nearestPoint(this._vHere)
    if (near?.id !== this.active?.id) { this.active = near; this.onNear(near) }
    if (this.guide) {
      const d = Math.hypot(this.guide.position.x - next.x, this.guide.position.z - next.z)
      if (near?.id === this.guide.id && this.navQueue.length === 0 && d < Math.min(this.guide.radius * 0.75, 2.2)) {
        const idx = this.world.points.findIndex(pt => pt.id === this.guide!.id)
        if (idx >= 0) {
          const [tx, tz] = POINT_TARGETS[idx]
          this.heading = Math.atan2(tx - next.x, tz - next.z)
        }
        this.setGuide(null)
      } else {
        this.onGuide(this.guide, d)
      }
    }
    if (free && this.ritualLeft <= 0 && this.input.consume('interact')) {
      if (this.active) {
        window.dispatchEvent(new CustomEvent('temple:interact', { detail: this.active.id }))
      } else {
        this.world.chibi.triggerPray(2.8)
        this.audio.play('chime')
        if (this.world.chibi.getAvatarForm() === 'fortune_spirit_dog') {
          window.dispatchEvent(new CustomEvent('temple:toast', { detail: '招福靈犬雙爪合十虔誠拜拜，祈願平安順遂！' }))
        } else {
          window.dispatchEvent(new CustomEvent('temple:toast', { detail: '虔誠合十祈願，願心想事成、平安吉祥。' }))
        }
      }
    } else {
      this.input.consume('interact')
    }
    const clicks = this.input.takeClicks()
    if (free && this.ritualLeft <= 0 && clicks.length) this.onClickResult(this.pick(clicks[clicks.length - 1]))
  }

  /** Resolve a canvas click to a station; open it when close enough or walk to clicked point. */
  pick(client: { x: number; y: number }): ClickResult {
    const rect = this.renderer.gl.domElement.getBoundingClientRect()
    const ndc = new THREE.Vector2(((client.x - rect.left) / rect.width) * 2 - 1, -((client.y - rect.top) / rect.height) * 2 + 1)
    this.raycaster.setFromCamera(ndc, this.camera)

    // 點擊玩家自身角色時直接觸發坐立雙爪合十拜拜互動（不觸發地面走動）
    const avatarHits = this.raycaster.intersectObject(this.world.chibi.root, true)
    if (avatarHits.length > 0 && avatarHits[0].distance < 8.5) {
      this.world.chibi.triggerPray(2.8)
      this.audio.play('chime')
      if (this.world.chibi.getAvatarForm() === 'fortune_spirit_dog') {
        window.dispatchEvent(new CustomEvent('temple:toast', { detail: '招福靈犬雙爪合十虔誠拜拜，祈願平安順遂！' }))
      } else {
        window.dispatchEvent(new CustomEvent('temple:toast', { detail: '虔誠合十祈願，願心想事成、平安吉祥。' }))
      }
      return null
    }

    const ignore = new Set([...this.world.pickIgnore, this.clickMarker])
    const visible = (o: THREE.Object3D | null): boolean => {
      for (let n = o; n; n = n.parent) { if (!n.visible || ignore.has(n)) return false }
      return true
    }
    const hit = this.raycaster.intersectObjects(this.world.scene.children, true).find(h => h.object instanceof THREE.Mesh && visible(h.object))
    if (!hit) return null

    const p = this.body.translation()

    // 0. Check if clicked directly on or near a prayer cushion
    let clickedCushionIndex: number | undefined
    let obj: THREE.Object3D | null = hit.object
    while (obj) {
      if (obj.userData && typeof obj.userData.cushionIndex === 'number') {
        clickedCushionIndex = obj.userData.cushionIndex
        break
      }
      obj = obj.parent
    }

    if (clickedCushionIndex !== undefined) {
      const slot = this.world.getCushionByIndex(clickedCushionIndex)
      if (slot && slot.state !== 'player') {
        const reach = Math.hypot(slot.worldX - p.x, slot.worldZ - p.z)
        if (reach <= 1.45) {
          this.targetDestination = null
          this.clickMarker.visible = false
          return { kind: 'open', id: 'cushion' }
        }
        this.targetDestination = new THREE.Vector3(slot.worldX, FOOT_OFFSET, slot.worldZ)
        this.pendingStationId = 'cushion'
        this.clickMarker.position.set(slot.worldX, 0.35, slot.worldZ)
        this.clickMarker.visible = true
        return {
          kind: 'far',
          point: {
            id: 'cushion',
            title: '觀音拜墊・跪拜祈福',
            subtitle: '前往拜墊跪下拜拜',
            radius: 1.45,
            position: new THREE.Vector3(slot.worldX, 0.35, slot.worldZ),
          },
        }
      }
    }

    // 0.5. Check if clicked directly on or near the player sky lantern stand
    let clickedSkyLantern = false
    let lObj: THREE.Object3D | null = hit.object
    while (lObj) {
      if (lObj.userData && lObj.userData.skyLantern) {
        clickedSkyLantern = true
        break
      }
      lObj = lObj.parent
    }

    if (clickedSkyLantern) {
      const stand = this.world.getPlayerLanternStand()
      if (stand) {
        const reach = Math.hypot(stand.x - p.x, stand.z - p.z)
        if (reach <= 2.2) {
          this.targetDestination = null
          this.clickMarker.visible = false
          return { kind: 'open', id: 'sky-lantern' }
        }
        this.targetDestination = new THREE.Vector3(stand.x, FOOT_OFFSET, stand.z + 1.1)
        this.pendingStationId = 'sky-lantern'
        this.clickMarker.position.set(stand.x, 0.2, stand.z)
        this.clickMarker.visible = true
        return {
          kind: 'far',
          point: {
            id: 'sky-lantern',
            title: '天燈祈福・祈願升空',
            subtitle: '前往天燈台點燃祈福天燈',
            radius: 2.2,
            position: new THREE.Vector3(stand.x, 0.2, stand.z),
          },
        }
      }
    }

    // 1. Check if clicked on a station marker ring (tight 0.95m) or directly on the station object/target
    let best: ShrinePoint | null = null
    let bestD = 2.2
    let targetApproach: [number, number] | null = null
    this.world.points.forEach((point, i) => {
      const [tx, tz] = POINT_TARGETS[i]
      const distMarker = Math.hypot(hit.point.x - point.position.x, hit.point.z - point.position.z)
      const distTarget = Math.hypot(hit.point.x - tx, hit.point.z - tz)
      const markerHit = distMarker < 0.95 ? distMarker : Infinity
      const targetHit = distTarget < 2.2 && (hit.point.y > 0.35 || distTarget < 1.25) ? distTarget : Infinity
      const d = Math.min(markerHit, targetHit)
      if (d < bestD) { bestD = d; best = point; targetApproach = [tx, tz] }
    })
    const point = best as ShrinePoint | null

    if (point) {
      const reach = Math.hypot(point.position.x - p.x, point.position.z - p.z)
      if (reach <= point.radius + CLICK_REACH) {
        this.targetDestination = null
        this.clickMarker.visible = false
        return { kind: 'open', id: point.id }
      }
      // Clicked a station farther away: auto-walk to it with click marker!
      const destX = targetApproach ? targetApproach[0] : point.position.x
      const destZ = targetApproach ? targetApproach[1] : point.position.z
      this.navQueue = []
      this.targetDestination = new THREE.Vector3(destX, hit.point.y, destZ)
      this.pendingStationId = point.id
      this.clickMarker.position.set(destX, hit.point.y + 0.04, destZ)
      this.clickMarker.visible = true
      return { kind: 'far', point }
    }

    // 2. Clicked on ground / road / courtyard / steps: walk to clicked position!
    if (hit.point.y < 2.5 && (!hit.face || hit.face.normal.y > 0.4)) {
      this.navQueue = []
      this.targetDestination = new THREE.Vector3(hit.point.x, hit.point.y, hit.point.z)
      this.pendingStationId = null
      this.clickMarker.position.set(hit.point.x, hit.point.y + 0.04, hit.point.z)
      this.clickMarker.visible = true
    } else if (hit.point.z < 6.0 && hit.point.y < 4.8 && Math.abs(hit.point.x) < 5.0) {
      // Clicked on Main Hall door / door gods / threshold / entrance facade / steps:
      // Walk directly towards the entrance doorway floor!
      const floorY = 0.38
      const targetZ = Math.max(hit.point.z, -3.5)
      this.navQueue = []
      this.targetDestination = new THREE.Vector3(hit.point.x, floorY, targetZ)
      this.pendingStationId = null
      this.clickMarker.position.set(hit.point.x, floorY + 0.04, targetZ)
      this.clickMarker.visible = true
    }
    return null
  }

  /**
   * Lanterns, beams and other collider-less decorations can still block the view; hide any mesh crossing the
   * lens-to-visitor segment for this frame. Walls never reach here because the physics ray already pulled the lens in.
   */
  private hideOccluders(): void {
    this._vOccludeToTarget.copy(this.camTarget).sub(this.camera.position)
    const dist = this._vOccludeToTarget.length()
    if (dist < 0.2) {
      for (const o of this.occluders) o.visible = true
      this.occluders.length = 0
      return
    }

    const camDistSq = this.camera.position.distanceToSquared(this.lastOccludeCamPos)
    const targetDistSq = this.camTarget.distanceToSquared(this.lastOccludeTarget)
    const isMoving = camDistSq > 0.0004 || targetDistSq > 0.0004 // moved > 2cm

    this.occludeFrameCount++

    if (!isMoving) {
      if (this.occludeWasMoving) {
        // Just transitioned from moving to stationary: run one final exact pass
        this.occludeWasMoving = false
      } else {
        // Fully stationary: maintain existing hidden occluders, skip expensive raycast
        return
      }
    } else {
      this.occludeWasMoving = true
      // While moving, throttle raycast to once every 3 frames (~50ms)
      if (this.occludeFrameCount % 3 !== 0) {
        return
      }
    }

    this.lastOccludeCamPos.copy(this.camera.position)
    this.lastOccludeTarget.copy(this.camTarget)

    for (const o of this.occluders) o.visible = true
    this.occluders.length = 0

    this._vOccludeToTarget.divideScalar(dist)
    // Start a little behind the lens so meshes that enclose the camera are caught too.
    this._vOccludeOrigin.copy(this.camera.position).addScaledVector(this._vOccludeToTarget, -0.6)
    this.raycaster.camera = this.camera
    this.raycaster.set(this._vOccludeOrigin, this._vOccludeToTarget)
    this.raycaster.near = 0
    this.raycaster.far = dist + 0.6 - 0.45
    this._occludeIgnore.clear()
    for (const o of this.world.pickIgnore) this._occludeIgnore.add(o)
    const candidates = this.world.getOccluderCandidates()
    const targetPool = candidates.length > 0 ? candidates : this.world.scene.children
    try {
      for (const hit of this.raycaster.intersectObjects(targetPool, true)) {
        let skip = false
        for (let n: THREE.Object3D | null = hit.object; n; n = n.parent) { if (this._occludeIgnore.has(n) || !n.visible) { skip = true; break } }
        if (skip || !(hit.object instanceof THREE.Mesh)) continue
        hit.object.visible = false
        this.occluders.push(hit.object)
      }
    } catch {
      // Gracefully prevent any raycast error on non-mesh objects from interrupting render
    }
    this.raycaster.far = Infinity
  }

  /** Show a guide arrow toward a station instead of teleporting. */
  setMainHallScale(scale: number): void {
    this.world.setMainHallScale(scale)
  }

  getMainHallScale(): number {
    return this.world.getMainHallScale()
  }

  setGuide(id: ShrinePointId | null): void {
    const point = id ? this.world.points.find(p => p.id === id) ?? null : null
    this.guide = point
    if (!point) {
      this.navQueue = []
      this.targetDestination = null
      this.pendingStationId = null
      this.clickMarker.visible = false
      this.onGuide(null, 0)
      return
    }
    const p = this.body.translation()
    const dist = Math.hypot(point.position.x - p.x, point.position.z - p.z)
    if (dist < 1.2) {
      const idx = this.world.points.findIndex(pt => pt.id === point.id)
      if (idx >= 0) {
        const [tx, tz] = POINT_TARGETS[idx]
        this.heading = Math.atan2(tx - p.x, tz - p.z)
      }
      this.guide = null
      this.navQueue = []
      this.targetDestination = null
      this.clickMarker.visible = false
      this.onGuide(null, 0)
      return
    }
    const curFeet = new THREE.Vector3(p.x, p.y - FOOT_OFFSET, p.z)
    const path = planGuidePath(curFeet, point.position)
    this.targetDestination = path.shift() ?? null
    this.navQueue = path
    this.pendingStationId = null
    this.clickMarker.position.set(point.position.x, point.position.y + 0.04, point.position.z)
    this.clickMarker.visible = true
    this.onGuide(this.guide, dist)
  }

  render(_alpha: number, frameSeconds: number): void {
    const tFrameStart = performance.now()
    if (this.camera.fov !== CONFIG.camera.fov) { this.camera.fov = CONFIG.camera.fov; this.camera.updateProjectionMatrix() }
    const t = this.body.translation()
    this._vPos.set(t.x, t.y, t.z)
    this._vFeet.set(t.x, t.y - FOOT_OFFSET, t.z)
    const dt = Math.min(frameSeconds, 0.1)
    if (this.mode === 'select' || this.mode === 'loading') {
      this.selectOrbit += frameSeconds * (this.reducedMotion ? 0 : 0.12)
      const a = Math.sin(this.selectOrbit) * 0.35
      const st = this.world.spawn
      this.camera.position.set(st.x + Math.sin(a) * 3.2, 1.35, st.z + Math.cos(a) * 3.2)
      this.camera.lookAt(st.x, 0.85, st.z)
      this.world.animateAvatar(dt, this.time, 0, this.reducedMotion)
      this.world.setGuide(null, null, this.time)
    } else {
      this.world.placeAvatar(this._vFeet, this.heading)
      const bow = this.ritualLeft > 0 ? 1 - this.ritualLeft / this.ritualLength : 0
      this.world.animateAvatar(dt, this.time, this.speedNow, this.reducedMotion, bow, this.camera.position)
      const lookHeight = this.heroCameraMode ? LOOK_HEIGHT + 1.35 : LOOK_HEIGHT
      this._vTarget.set(this._vFeet.x, this._vFeet.y + lookHeight, this._vFeet.z)
      if (!this.camReady) { this.camTarget.copy(this._vTarget); this.camDistance = this.zoom; this.camReady = true }
      else this.camTarget.lerp(this._vTarget, 1 - Math.exp(-14 * dt))
      this._vDir.set(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch))
      // Pull the camera in front of walls/pillars between the visitor and the lens.
      let allowed = this.zoom
      this._rapierRayOrigin.x = this.camTarget.x
      this._rapierRayOrigin.y = this.camTarget.y
      this._rapierRayOrigin.z = this.camTarget.z
      this._rapierRayDir.x = this._vDir.x
      this._rapierRayDir.y = this._vDir.y
      this._rapierRayDir.z = this._vDir.z
      const hit = this.physics.world.castRay(this._rapierRay, this.zoom + 0.3, true, undefined, undefined, undefined, this.body)
      if (hit) allowed = Math.max(0.5, Math.min(allowed, hit.timeOfImpact - 0.3))
      // Snap closer immediately when blocked; ease back out when clear.
      this.camDistance = allowed < this.camDistance ? allowed : THREE.MathUtils.damp(this.camDistance, allowed, 6, dt)
      this.camera.position.copy(this.camTarget).addScaledVector(this._vDir, this.camDistance)
      this.camera.lookAt(this.camTarget)

      const tOcc0 = performance.now()
      this.hideOccluders()
      this.telemetry.markTag('occlusion', performance.now() - tOcc0)

      this.world.setGuide(this.guide ? this._vFeet : null, this.guide ? this.guide.position : null, this.time)
    }
    const tWorld0 = performance.now()
    this.world.update(frameSeconds, this.time, this._vPos, this.inTemple ? this.active?.id ?? null : null, this.camera)
    const tWorld = performance.now() - tWorld0

    const tRend0 = performance.now()
    for (const node of this.world.getGpuComputeNodes(frameSeconds)) {
      this.renderer.compute(node)
    }
    this.renderer.render(this.world.scene, this.camera)
    const tRend = performance.now() - tRend0
    this.telemetry.markTag('renderer', tRend)

    const totalFrameMs = performance.now() - tFrameStart
    if (totalFrameMs > 100) {
      const glInfo = this.renderer.gl?.info as {
        render?: { calls?: number; drawCalls?: number; triangles?: number }
        programs?: { length: number }
      } | undefined
      const progCount = glInfo?.programs?.length ?? 'WebGPU'
      const calls = glInfo?.render?.drawCalls ?? glInfo?.render?.calls ?? '?'
      const tris = glInfo?.render?.triangles ?? '?'
      console.warn(`[PerfWarning] Long frame detected: ${totalFrameMs.toFixed(1)}ms (world: ${tWorld.toFixed(1)}ms, rend: ${tRend.toFixed(1)}ms) [calls: ${calls}, tris: ${tris}, progs: ${progCount}]`)
    }

    this.telemetry.recordFrame(totalFrameMs)
  }

  /** Release this world's Rapier and GPU resources while leaving shared renderer, audio and stores alive. */
  dispose(): void {
    this.input.clearHeld()
    this.controller.free()
    this.physics.removeBody(this.body)
    disposeWorldScene(this.world.scene)
    this.physics.dispose()
  }
}
