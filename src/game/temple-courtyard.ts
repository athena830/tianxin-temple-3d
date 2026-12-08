import * as THREE from 'three'
import * as BufferGeometryUtils from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import type { Physics } from '../engine/physics'
import {
  buildCourtyardWebGpuPavilion,
  createCourtyardWebGpuSheenOverlay,
  createTempleGpuAuraParticles,
  type CourtyardWebGpuPavilion,
  type TempleGpuAuraSystem,
} from './pavilion-webgpu-mesh'
import {
  createFacetedFoliageGeo,
  createLanternWarmHaloSprite,
  createLotusBobMaterial,
  createLotusFountainSystem,
  createLotusPondWaterMaterial,
  createRoughBarkMaterial,
  createSakuraPetalComputeSystem,
  createSwayFoliageMaterial,
  type LotusFountainSystem,
  type SakuraPetalSystem,
} from './courtyard-webgpu-effects'
import type { TemplePbrLibrary } from './temple-pbr-materials'
import { disposeWorldScene } from './world-dispose'

const fairyModelUrl = new URL('../../assets/tianxin-fairy-3d.glb', import.meta.url).href

/**
 * Stage 2A: entrance arch, front courtyard, Tiangong urn and the Tianxin Xiangu consultation pavilion.
 * Facing the main hall from the entrance, left is -X and right is +X; the entrance is at +Z.
 * The central stone road (|x| < ROAD_HALF) stays completely clear from the arch to the main hall.
 */
export const ROAD_HALF = 2
export const SITE = { halfX: 30, back: -40, front: 48 } as const
export const GATE_Z = 48
export const STAND = new THREE.Vector3(0, 0, 51.6)
export const PAVILION = new THREE.Vector3(-12, 0, 30)
export const WISH_POOL = new THREE.Vector3(-9.5, 0, 40)
export const LOTUS_POND = new THREE.Vector3(12.0, 0, 38.0)
export const GOLD_FURNACE = new THREE.Vector3(-19.5, 0, 38.0)

export type BuildContext = {
  scene: THREE.Scene
  physics: Physics
  mat: (color: string, roughness?: number, metalness?: number) => THREE.MeshStandardMaterial
  roof: (width: number, depth: number, eaveY: number, peakY: number) => THREE.Group
  text: (text: string, fg: string, bg: string) => THREE.MeshBasicMaterial
  pbr?: TemplePbrLibrary
  registerOccluder?: (obj: THREE.Object3D) => void
}

const PAL = {
  stone: '#897f70', paving: '#a39481', road: '#765444', roadLine: '#a88d6b', wall: '#39291f', wallCap: '#34433c',
  red: '#9c3b2d', redLight: '#b64b37', gold: '#b7924a', bronze: '#80623c', wood: '#5b3426', jade: '#678276',
  leaf: '#465b50', water: '#4e7771', lotusPad: '#5f8a55', lotus: '#e6a7a6', lantern: '#c2412f', ground: '#8f8670',
}

const yAxis = new THREE.Vector3(0, 1, 0)
const rotY = (a: number) => new THREE.Quaternion().setFromAxisAngle(yAxis, a)

/** Sky lanterns are intentionally a prominent three-times-scale focal point. */
const SKY_LANTERN_SCALE = 3
const SKY_LANTERN_LOWEST_LOCAL_Y = -0.37
const skyLanternMountedY = (baselineY: number): number =>
  baselineY - SKY_LANTERN_LOWEST_LOCAL_Y * (SKY_LANTERN_SCALE - 1)

export interface CourtyardChibiActor {
  group: THREE.Group
  torso: THREE.Group
  head: THREE.Group
  arms: THREE.Group
  hands: THREE.Group
}

export interface CourtyardSkyLanternGroup {
  id: string
  originPos: THREE.Vector3
  lanternGroup: THREE.Group
  lanternMesh: THREE.Mesh
  paperMat: THREE.MeshStandardMaterial
  flameMesh: THREE.Mesh
  pointLight: THREE.PointLight
  groundGlow: THREE.Mesh
  groundGlowMat: THREE.MeshBasicMaterial
  actors: CourtyardChibiActor[]
  state: 'holding' | 'igniting' | 'ascending' | 'cooldown'
  timer: number
  lanternY: number
  lanternOriginY: number
  targetY: number
  drift: { x: number; z: number }
  isPlayerStand?: boolean
}

export class FrontCourtyard {
  readonly staticArchGroup = new THREE.Group()
  private readonly lanternMats: THREE.MeshStandardMaterial[] = []
  private webgpuPavilion?: CourtyardWebGpuPavilion
  private pondWaterMat?: THREE.Material
  private lanternGlowScale = 1.0
  private targetLanternGlowScale = 1.0
  private readonly targetWaterSkyColor = new THREE.Color(0.28, 0.44, 0.62)
  private targetWaterLanternFactor = 1.0
  private gpuAura?: TempleGpuAuraSystem
  private gpuFountain?: LotusFountainSystem
  private gpuSakura?: SakuraPetalSystem
  private fairyMesh?: THREE.Mesh
  private fairyModel3D?: THREE.Object3D
  private fairyModelBaseY = 0.28
  private fairyModelBaseScale = 1.0
  private fairyModelBaseRotY = 0
  private fairyBaseY = 0.28
  private readonly skyLanternGroups: CourtyardSkyLanternGroup[] = []
  private readonly playerLanternStandPos = new THREE.Vector3(-12.5, 0, 23.5)
  private playerLanternGroup?: CourtyardSkyLanternGroup
  readonly sacredPlatformLights: THREE.PointLight[] = []
  readonly trailLanternLights: THREE.PointLight[] = []
  private readonly prewarmedLights = new Map<string, THREE.PointLight>()
  private platGroup?: THREE.Group
  private readonly taskQueue: { id: string; priority: number; run: () => void }[] = []

  setSanctuaryLightsVisible(visible: boolean): void {
    for (const l of this.sacredPlatformLights) {
      const orig = l.userData.origIntensity ?? 1.2
      l.intensity = visible ? orig : 0
      l.visible = true
    }
    for (const l of this.trailLanternLights) {
      const orig = l.userData.origIntensity ?? 1.45
      l.intensity = visible ? orig : 0
      l.visible = true
    }
  }

  isProgressiveDone(): boolean {
    return this.taskQueue.length === 0
  }

  stepProgressive(budgetMs = 3.5): boolean {
    const t0 = performance.now()
    while (this.taskQueue.length > 0) {
      if (performance.now() - t0 >= budgetMs) {
        break
      }
      const task = this.taskQueue.shift()!
      task.run()
    }
    return this.isProgressiveDone()
  }

  ensureSacredTrailEssential(budgetMs = 3.5): void {
    this.taskQueue.sort((a, b) => a.priority - b.priority)
    this.stepProgressive(budgetMs)
  }

  flushAll(): void {
    while (this.taskQueue.length > 0) {
      const task = this.taskQueue.shift()!
      task.run()
    }
  }

  loadStage2(): void {
    const s2Ids = new Set(['pond_struct', 'pond_pads_1', 'pond_pads_2', 'pond_flowers', 'shrub_left', 'shrub_right', 'trees_1', 'trees_2', 'trees_3', 'benches'])
    for (let i = 0; i < this.taskQueue.length; i++) {
      if (s2Ids.has(this.taskQueue[i].id)) {
        const [task] = this.taskQueue.splice(i, 1)
        task.run()
        i--
      }
    }
  }

  loadStage3(): void {
    this.flushAll()
  }

  private initTaskQueue(): void {
    this.taskQueue.push(
      { id: 'pond_struct', priority: 10, run: () => this.addLotusPondStructure() },
      { id: 'pond_pads_1', priority: 10, run: () => this.addLotusFloraPads(0, 27) },
      { id: 'pond_pads_2', priority: 10, run: () => this.addLotusFloraPads(27, 27) },
      { id: 'pond_flowers', priority: 10, run: () => this.addLotusFloraFlowers() },
      { id: 'shrub_left', priority: 10, run: () => this.addPlantingShrubsSide(-1) },
      { id: 'shrub_right', priority: 10, run: () => this.addPlantingShrubsSide(1) },
      { id: 'trees_1', priority: 10, run: () => this.addPlantingTreesBatch(0, 4, 10) },
      { id: 'trees_2', priority: 10, run: () => this.addPlantingTreesBatch(4, 3, 14) },
      { id: 'trees_3', priority: 10, run: () => this.addPlantingTreesBatch(7, 3, 17) },
      { id: 'benches', priority: 10, run: () => this.addPlantingBenches() },
      { id: 'trail_essential', priority: 1, run: () => this.addSacredTrailEssential() },
      { id: 'trail_road', priority: 2, run: () => this.addSacredTrailRoadDecor() },
      { id: 'trail_trees_1', priority: 10, run: () => this.addSacredTrailTreesBatch(0, 2) },
      { id: 'trail_trees_2', priority: 10, run: () => this.addSacredTrailTreesBatch(2, 3) },
      { id: 'trail_lanterns', priority: 10, run: () => this.addSacredTrailLanterns() },
      { id: 'plat_steps', priority: 2, run: () => this.addSacredPlatformSteps() },
      { id: 'plat_rail_1', priority: 10, run: () => this.addSacredPlatformRailingsBatch(0, 14) },
      { id: 'plat_rail_2', priority: 10, run: () => this.addSacredPlatformRailingsBatch(14, 14) },
      { id: 'plat_lamps', priority: 10, run: () => this.addSacredPlatformLampTowers() },
      { id: 'sky_lanterns', priority: 10, run: () => this.addSkyLanterns() },
    )
  }

  private initPermanentPointLights(): void {
    // 1. Lotus pond stone lantern light (增強池畔石燈籠暖黃光暈，映照波動池水與周邊葉緣)
    const { x: pondX, z: pondZ } = LOTUS_POND
    const rx = 5.2 - 0.55
    const rz = 3.7 - 0.5
    const pondLamp = new THREE.PointLight('#ffb848', 2.45, 13.5, 1.55)
    pondLamp.position.set(pondX + rx * 0.72, 1.68, pondZ - rz * 0.22)
    this.c.scene.add(pondLamp)
    this.prewarmedLights.set('lotus_pond_lantern', pondLamp)

    // 2. Courtyard & Sacred Trail stone lanterns
    const lanternCoords = [
      { x: -3.6, z: 19 }, { x: 3.6, z: 19 }, { x: -3.6, z: 39 }, { x: 3.6, z: 39 },
      { x: -36.0, z: 33.5 }, { x: -36.0, z: 28.5 }, { x: -46.0, z: 33.5 }, { x: -46.0, z: 28.5 },
    ]
    for (const { x, z } of lanternCoords) {
      const key = `lantern_${x.toFixed(1)}_${z.toFixed(1)}`
      const isCourtyard = x > -25
      const intensity = isCourtyard ? 2.55 : 1.45
      const l = new THREE.PointLight('#ffb448', intensity, isCourtyard ? 14.0 : 10.5, isCourtyard ? 1.55 : 1.8)
      l.position.set(x, 1.68, z)
      l.userData.origIntensity = intensity
      if (!isCourtyard) {
        l.intensity = 0
        this.trailLanternLights.push(l)
      }
      this.c.scene.add(l)
      this.prewarmedLights.set(key, l)
    }

    // 3. Sacred Platform corner lamp towers
    const platX = -68.0
    const platZ = 31.0
    for (const [dx, dz] of [[-8.8, -8.8], [-8.8, 8.8], [7.5, -8.8], [7.5, 8.8]]) {
      const key = `plat_lamp_${dx}_${dz}`
      const lamp = new THREE.PointLight('#ffda7a', 1.2, 14, 1.8)
      lamp.position.set(platX + dx, 2.99, platZ + dz)
      lamp.userData.origIntensity = 1.2
      lamp.intensity = 0
      lamp.visible = true
      this.c.scene.add(lamp)
      this.sacredPlatformLights.push(lamp)
      this.prewarmedLights.set(key, lamp)
    }

    // 4. Courtyard sky lanterns point lights
    for (const key of ['sky_lantern_couple', 'sky_lantern_single', 'sky_lantern_player']) {
      const lamp = new THREE.PointLight('#ff9436', 0.2, 8.5, 2.0)
      lamp.position.set(-15, -100, 24)
      lamp.userData.origIntensity = 0.2
      lamp.intensity = 0
      lamp.visible = true
      this.c.scene.add(lamp)
      this.prewarmedLights.set(key, lamp)
    }
  }

  constructor(private readonly c: BuildContext, immediate = false) {
    this.staticArchGroup.name = 'FrontCourtyard_Static_Arch'
    this.c.scene.add(this.staticArchGroup)
    this.addGround()
    this.addWalls()
    this.addRoad()
    this.addGateArch()
    this.addScreenWall()
    this.addPavilion()
    this.addGoldFurnace()
    this.initPermanentPointLights()
    this.initTaskQueue()

    if (immediate) {
      this.flushAll()
    }
  }

  private add(mesh: THREE.Object3D, shadow = false): THREE.Object3D {
    mesh.traverse(o => { if (o instanceof THREE.Mesh) { o.castShadow = shadow; o.receiveShadow = true } })
    this.staticArchGroup.add(mesh)
    return mesh
  }

  private box(w: number, h: number, d: number, color: string | THREE.Material, x: number, y: number, z: number, collide = false, angle = 0, shadow = collide): THREE.Mesh {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof color === 'string' ? this.c.mat(color) : color)
    m.position.set(x, y, z)
    m.rotation.y = angle
    this.add(m, shadow)
    if (collide) this.c.physics.addStaticBox(new THREE.Vector3(x, y, z), new THREE.Vector3(w, h, d), angle ? rotY(angle) : undefined)
    return m
  }

  private addGround(): void {
    const { halfX, back, front } = SITE
    const depth = front - back
    const floorMat = this.c.pbr ? this.c.pbr.get('courtyardStone', 15, 22) : this.c.mat(PAL.stone, 0.96)
    const floor = this.box(halfX * 2, 0.8, depth, floorMat, 0, -0.42, (front + back) / 2, true)
    floor.castShadow = false
    // WebGPU TSL 廟埕青石磚微濕月光與燈火反光覆層
    this.c.scene.add(createCourtyardWebGpuSheenOverlay())
    // WebGPU Compute Shader 1,800 顆金色／淡藍靈氣浮塵粒子（目前先預設隱藏，保留系統可隨時開啟）
    this.gpuAura = createTempleGpuAuraParticles(1800)
    this.gpuAura.points.visible = false
    this.c.scene.add(this.gpuAura.points)
    // Entrance plaza outside the arch, where the visitor first appears.
    const plazaMat = this.c.pbr ? this.c.pbr.get('plinthStone', 7, 2) : this.c.mat(PAL.paving, 0.95)
    const plaza = this.box(26, 0.8, 8, plazaMat, 0, -0.42, front + 4, true)
    plaza.castShadow = false
    const outside = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), this.c.mat(PAL.ground, 1))
    outside.rotation.x = -Math.PI / 2
    outside.position.set(0, -0.06, 10)
    outside.receiveShadow = true
    this.c.scene.add(outside)
    // Invisible bounds around the plaza.
    this.c.physics.addStaticBox(new THREE.Vector3(0, 2, front + 8.3), new THREE.Vector3(26, 4, 0.6))
    for (const x of [-13.3, 13.3]) this.c.physics.addStaticBox(new THREE.Vector3(x, 2, front + 4), new THREE.Vector3(0.6, 4, 8))
  }

  private addWalls(): void {
    const { halfX, back, front } = SITE
    const wall = this.c.mat(PAL.wall)
    const cap = this.c.mat(PAL.wallCap, 0.8)
    const len = front - back

    // East wall (side = 1): continuous unbroken wall
    const eastX = halfX - 0.4
    this.box(0.65, 4.2, len, wall, eastX, 2.1, (front + back) / 2, true)
    this.box(1.0, 0.3, len + 0.4, cap, eastX, 4.3, (front + back) / 2)

    // West wall (side = -1): broken at z = 31.0 for the sacred moon gate (opening width: 4.4m, z: 28.8 to 33.2)
    const westX = -(halfX - 0.4)
    const northLen = 28.8 - back
    const northCenter = (back + 28.8) / 2
    this.box(0.65, 4.2, northLen, wall, westX, 2.1, northCenter, true)
    this.box(1.0, 0.3, northLen + 0.2, cap, westX, 4.3, northCenter)

    const southLen = front - 33.2
    const southCenter = (33.2 + front) / 2
    this.box(0.65, 4.2, southLen, wall, westX, 2.1, southCenter, true)
    this.box(1.0, 0.3, southLen + 0.2, cap, westX, 4.3, southCenter)

    // Front wall segments either side of the arch.
    for (const side of [-1, 1]) {
      const inner = 6.45
      const segLen = halfX - 0.4 - inner
      const cx = side * (inner + segLen / 2)
      this.box(segLen, 4.2, 0.65, wall, cx, 2.1, front, true)
      this.box(segLen + 0.3, 0.3, 1.0, cap, cx, 4.3, front)
      for (let i = 1; i < 4; i += 1) this.pillar(side * (inner + (segLen * i) / 4), front + 0.42, 3.6, 0.22)
    }
    this.box(halfX * 2, 4.5, 0.7, wall, 0, 2.1, back + 0.5, true)
  }

  private pillar(x: number, z: number, h: number, r: number, collide = false, color = PAL.red): void {
    const pillarMat = color === PAL.red && this.c.pbr ? this.c.pbr.get('vermilionWood', 1, 2) : this.c.mat(color, 0.72)
    const p = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.9, r, h, 14), pillarMat)
    p.position.set(x, h / 2, z)
    this.add(p)
    if (collide) this.c.physics.addStaticCylinder(new THREE.Vector3(x, h / 2, z), r, h)
  }

  private addRoad(): void {
    const start = -8.5
    const end = GATE_Z + 7.5
    const len = end - start
    const roadMat = this.c.pbr ? this.c.pbr.get('imperialRoad', 1.5, 22) : this.c.mat(PAL.road, 0.92)
    const road = new THREE.Mesh(new THREE.BoxGeometry(ROAD_HALF * 2 + 0.1, 0.035, len), roadMat)
    road.position.set(0, 0.015, (start + end) / 2)
    road.receiveShadow = true
    this.c.scene.add(road)
    const lineMat = this.c.pbr ? this.c.pbr.get('plinthStone', 2, 1) : this.c.mat(PAL.roadLine, 0.88)
    const tileGeo = new THREE.BoxGeometry(ROAD_HALF * 2 - 0.1, 0.025, 0.16)
    const tileGeoms: THREE.BufferGeometry[] = []
    for (let z = end - 1.5; z > start; z -= 3) {
      const g = tileGeo.clone()
      g.translate(0, 0.04, z)
      tileGeoms.push(g)
    }
    tileGeo.dispose()
    if (tileGeoms.length > 0) {
      const mergedTiles = BufferGeometryUtils.mergeGeometries(tileGeoms, false)
      for (const g of tileGeoms) g.dispose()
      const tileMesh = new THREE.Mesh(mergedTiles, lineMat)
      tileMesh.receiveShadow = true
      this.c.scene.add(tileMesh)
    }
    // Low curb stones along both edges, flush enough to step over (purely visual).
    const curbMat = this.c.pbr ? this.c.pbr.get('plinthStone', 1, 16) : this.c.mat('#b9aa91', 0.9)
    const curbGeo = new THREE.BoxGeometry(0.22, 0.08, GATE_Z - 1)
    const curbGeoms: THREE.BufferGeometry[] = []
    for (const side of [-1, 1]) {
      const g = curbGeo.clone()
      g.translate(side * (ROAD_HALF + 0.12), 0.04, GATE_Z / 2 - 0.5)
      curbGeoms.push(g)
    }
    curbGeo.dispose()
    const mergedCurbs = BufferGeometryUtils.mergeGeometries(curbGeoms, false)
    for (const g of curbGeoms) g.dispose()
    const curbMesh = new THREE.Mesh(mergedCurbs, curbMat)
    curbMesh.receiveShadow = true
    this.c.scene.add(curbMesh)
  }

  /** Three-bay entrance arch. All three bays are walkable; lanterns hang only over the side bays, above 4.2 m. */
  private addGateArch(): void {
    const z = GATE_Z
    const gold = this.c.pbr ? this.c.pbr.get('gildedGold', 1, 1) : this.c.mat(PAL.gold, 0.5, 0.18)
    const vermilion = this.c.pbr ? this.c.pbr.get('vermilionWood', 2, 1) : this.c.mat(PAL.red, 0.72)
    const darkTimber = this.c.pbr ? this.c.pbr.get('darkTimber', 2, 1) : this.c.mat('#30231a', 0.85)
    const plinthStone = this.c.pbr ? this.c.pbr.get('plinthStone', 1, 1) : this.c.mat('#a8a08f', 0.95)
    const collarGeo = new THREE.CylinderGeometry(1, 1, 0.18, 16)
    const baseOctGeo = new THREE.CylinderGeometry(0.68, 0.76, 0.32, 8)
    for (const [x, h, r] of [[-6, 5.6, 0.4], [-2.6, 6.4, 0.46], [2.6, 6.4, 0.46], [6, 5.6, 0.4]] as const) {
      this.pillar(x, z, h, r, true)
      this.box(1.25, 0.34, 1.25, plinthStone, x, 0.17, z)
      // 覆盆八角石柱礎與柱頭金箍（純視覺立體細節，不影響碰撞）
      const octBase = new THREE.Mesh(baseOctGeo, gold)
      octBase.position.set(x, 0.42, z)
      this.add(octBase)
      const capCollar = new THREE.Mesh(collarGeo, gold)
      capCollar.scale.set(r * 1.12, 1, r * 1.12)
      capCollar.position.set(x, h - 0.55, z)
      this.add(capCollar)
    }
    this.box(5.9, 0.6, 0.95, vermilion, 0, 6.15, z)
    this.box(6.1, 0.14, 1.06, gold, 0, 5.84, z)
    for (const side of [-1, 1]) {
      this.box(3.9, 0.5, 0.85, vermilion, side * 4.3, 5.35, z)
      this.box(4.05, 0.12, 0.94, gold, side * 4.3, 5.08, z)
    }
    // 山門飛簷斗栱組（共用幾何體實例，強化傳統大木作立體輪廓） - Batched with mergeGeometries
    const dgBaseGeo = new THREE.BoxGeometry(0.32, 0.14, 0.32)
    const dgArmGeo = new THREE.BoxGeometry(0.66, 0.12, 0.2)
    const dgBeakGeo = new THREE.BoxGeometry(0.18, 0.12, 0.64)
    const gateGoldGeoms: THREE.BufferGeometry[] = []
    const gateVermilionGeoms: THREE.BufferGeometry[] = []

    const addGateDougong = (dx: number, dy: number) => {
      for (const faceDir of [-1, 1]) {
        const b = dgBaseGeo.clone()
        b.translate(dx, dy, z + faceDir * 0.52)
        gateGoldGeoms.push(b)

        const arm = dgArmGeo.clone()
        arm.translate(dx, dy + 0.12, z + faceDir * 0.52)
        gateVermilionGeoms.push(arm)

        const beak = dgBeakGeo.clone()
        beak.rotateX(faceDir * 0.18)
        beak.translate(dx, dy + 0.2, z + faceDir * 0.52 + faceDir * 0.12)
        gateGoldGeoms.push(beak)
      }
    }
    for (const dx of [-1.8, -0.6, 0.6, 1.8]) addGateDougong(dx, 6.32)
    for (const dx of [-5.1, -3.5, 3.5, 5.1]) addGateDougong(dx, 5.5)

    dgBaseGeo.dispose()
    dgArmGeo.dispose()
    dgBeakGeo.dispose()

    if (gateGoldGeoms.length > 0) {
      const mergedGold = BufferGeometryUtils.mergeGeometries(gateGoldGeoms, false)
      for (const bg of gateGoldGeoms) bg.dispose()
      this.add(new THREE.Mesh(mergedGold, gold), false)
    }
    if (gateVermilionGeoms.length > 0) {
      const mergedVermilion = BufferGeometryUtils.mergeGeometries(gateVermilionGeoms, false)
      for (const bg of gateVermilionGeoms) bg.dispose()
      this.add(new THREE.Mesh(mergedVermilion, vermilion), false)
    }

    const plaque = this.box(3.8, 1.05, 0.24, darkTimber, 0, 5.4, z + 0.5)
    plaque.castShadow = false
    for (const dz of [0.63, -0.63]) {
      const face = new THREE.Mesh(new THREE.PlaneGeometry(3.45, 0.82), this.c.text('玉 皇 宮', '#e5c57d', '#38251b'))
      face.position.set(0, 5.4, z + dz)
      if (dz < 0) face.rotation.y = Math.PI
      this.c.scene.add(face)
    }
    const mid = this.c.roof(7.4, 2.4, 6.55, 7.9)
    mid.position.set(0, 0, z)
    this.add(mid, true)
    for (const side of [-1, 1]) {
      const r = this.c.roof(4.6, 2.0, 5.65, 6.55)
      r.position.set(side * 4.3, 0, z)
      this.add(r, true)
    }
    // Side-bay lanterns: bottom edge at about 4.4 m, never over the central road.
    for (const side of [-1, 1]) for (const dz of [0.7, -0.7]) this.lantern(side * 4.3, 4.85, z + dz, 0.36)
    // Stone lions guarding the plaza side of the arch (遵循左雄踩繡球、右雌弄幼獅之傳統禮制).
    for (const side of [-1, 1]) {
      const lion = new THREE.Group()
      lion.position.set(side * 7.7, 0, z + 1.6)
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.8, 1.2), this.c.mat('#a8a08f', 0.95))
      base.position.y = 0.4
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 10), this.c.mat('#b8b09e', 0.9))
      body.scale.set(0.9, 1.1, 1.05)
      body.position.y = 1.25
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 10), this.c.mat('#b8b09e', 0.9))
      head.position.set(0, 1.85, 0.25)
      const mane = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.12, 8, 16), this.c.mat('#9f9786', 0.9))
      mane.position.set(0, 1.85, 0.18)
      lion.add(base, body, head, mane)
      if (side === -1) {
        // Left: 雄獅踏繡球（金銅吉祥球）
        const ball = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), this.c.mat(PAL.gold, 0.4, 0.3))
        ball.position.set(0.25, 0.95, 0.38)
        lion.add(ball)
      } else {
        // Right: 雌獅護幼獅（活潑嬉戲小獅雕像）
        const cub = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), this.c.mat('#b8b09e', 0.9))
        cub.position.set(-0.25, 0.9, 0.38)
        lion.add(cub)
      }
      this.add(lion)
      this.c.physics.addStaticBox(new THREE.Vector3(side * 7.7, 1, z + 1.6), new THREE.Vector3(1.2, 2, 1.2))
    }

    // 抱鼓石／門枕石（牌樓四大金柱柱腳螺紋抱鼓石）
    for (const [x, , r] of [[-6, 5.6, 0.4], [-2.6, 6.4, 0.46], [2.6, 6.4, 0.46], [6, 5.6, 0.4]] as const) {
      const drumBase = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.36, 0.72), this.c.mat('#9c9180', 0.95))
      drumBase.position.set(x, 0.18, z + r + 0.32)
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.18, 16), this.c.mat('#aba08f', 0.9))
      drum.rotation.x = Math.PI / 2
      drum.position.set(x, 0.45, z + r + 0.32)
      this.add(drumBase)
      this.add(drum)
    }
  }

  /**
   * Traditional Screen Wall (照牆 / 影壁 / 福祿照壁):
   * 正對大門（中軸線）外的獨立牆壁，具有避邪止煞、聚氣與視覺屏蔽的作用。
   * 位於廟前廣場正對牌樓處，雕塑須彌座石基、朱漆壁面、琉璃瓦頂與「紫氣東來・福星高照」金石雕心。
   */
  private addScreenWall(): void {
    const z = 55.6
    const wallW = 15.2
    const stone = this.c.mat('#8a7e6f', 0.92)
    const vermilion = this.c.mat(PAL.red, 0.76)
    const darkWood = this.c.mat('#302219', 0.88)
    const gold = this.c.mat(PAL.gold, 0.45, 0.28)

    const screenGroup = new THREE.Group()
    screenGroup.position.set(0, 0, z)

    // 1. Sumeru Stone Pedestal Base (須彌座雕花石基)
    const baseLow = new THREE.Mesh(new THREE.BoxGeometry(wallW + 0.8, 0.36, 1.4), stone)
    baseLow.position.y = 0.18
    const baseWaist = new THREE.Mesh(new THREE.BoxGeometry(wallW + 0.4, 0.36, 1.1), stone)
    baseWaist.position.y = 0.54
    screenGroup.add(baseLow, baseWaist)

    // 2. Vermilion Wall Core (照牆朱漆磚砌主體)
    const wallBody = new THREE.Mesh(new THREE.BoxGeometry(wallW, 3.2, 0.72), vermilion)
    wallBody.position.y = 2.32
    screenGroup.add(wallBody)

    // 3. Central Auspicious Relief Panel (照壁內嵌漢白玉金邊壁心)
    const frame = new THREE.Mesh(new THREE.BoxGeometry(9.8, 2.35, 0.8), darkWood)
    frame.position.y = 2.35
    screenGroup.add(frame)

    const panelFacingTemple = new THREE.Mesh(
      new THREE.PlaneGeometry(9.4, 2.0),
      this.c.text('紫 氣 東 來 ・ 福 星 高 照', '#f2d288', '#331d14')
    )
    panelFacingTemple.position.set(0, 2.35, -0.41)
    panelFacingTemple.rotation.y = Math.PI // Faces toward the gate and visitor stand
    screenGroup.add(panelFacingTemple)

    // Auspicious Medallion Reliefs on left and right wings (左右兩側嵌如意祥雲浮雕)
    for (const side of [-1, 1]) {
      const emblem = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.12, 16), gold)
      emblem.rotation.x = Math.PI / 2
      emblem.position.set(side * 6.0, 2.35, -0.38)
      screenGroup.add(emblem)
    }

    // 4. Glazed Roof Cap with Flying Eaves (歇山廡殿式琉璃飛簷瓦頂)
    const roof = this.c.roof(wallW + 1.8, 2.4, 4.0, 5.15)
    roof.position.set(0, 0, 0)
    screenGroup.add(roof)

    this.add(screenGroup, true)
    this.c.physics.addStaticBox(new THREE.Vector3(0, 2.1, z), new THREE.Vector3(wallW + 0.8, 4.6, 1.5))
  }

  /**
   * 原神璃月風格六角飛簷宮燈／霄燈（Genshin Impact Liyue Hexagonal Hanging Palace Lantern）
   * 1. 雙層金飾挑角飛簷頂蓋（六角瓦簷＋頂部提梁懸金環）
   * 2. 透光朱紅絹紗燈身＋六方金木邊框立柱＋聚光靈心內膽
   * 3. 六角蓮華雕花托盤＋翡翠圓珠＋三束垂墜絲絛流蘇
   * 4. 溫潤暖金長明神光，具呼吸微光起伏效果
   */
  private lantern(x: number, y: number, z: number, size: number): void {
    const g = new THREE.Group()
    g.position.set(x, y, z)

    const gold = this.c.mat(PAL.gold, 0.4, 0.3)
    const darkWood = this.c.mat('#2c1b18', 0.6)
    const silkMat = this.c.mat('#df4230', 0.5)
    silkMat.emissive.set('#ff7830')
    silkMat.emissiveIntensity = 0.65
    this.lanternMats.push(silkMat)

    const coreMat = this.c.mat('#fff1bd', 0.2)
    coreMat.emissive.set('#ffa536')
    coreMat.emissiveIntensity = 1.2
    this.lanternMats.push(coreMat)

    // Merge all gold parts into one geometry: cord, ring, roofEave, 6 filigree posts, baseTray
    const goldGeoms: THREE.BufferGeometry[] = []
    const cordGeo = new THREE.CylinderGeometry(0.015, 0.015, size * 1.5, 6)
    cordGeo.translate(0, size * 2.0, 0)
    goldGeoms.push(cordGeo)

    const ringGeo = new THREE.TorusGeometry(size * 0.14, size * 0.03, 6, 12)
    ringGeo.rotateX(Math.PI / 2)
    ringGeo.translate(0, size * 1.35, 0)
    goldGeoms.push(ringGeo)

    const eaveGeo = new THREE.CylinderGeometry(size * 0.78, size * 0.62, size * 0.08, 6)
    eaveGeo.translate(0, size * 0.98, 0)
    goldGeoms.push(eaveGeo)

    const postR = size * 0.56
    const basePostGeo = new THREE.CylinderGeometry(size * 0.032, size * 0.032, size * 1.32, 4)
    for (let i = 0; i < 6; i++) {
      const ang = (i * Math.PI) / 3
      const postG = basePostGeo.clone()
      postG.translate(Math.cos(ang) * postR, size * 0.32, Math.sin(ang) * postR)
      goldGeoms.push(postG)
    }
    basePostGeo.dispose()

    const trayGeo = new THREE.CylinderGeometry(size * 0.65, size * 0.35, size * 0.2, 6)
    trayGeo.translate(0, -size * 0.42, 0)
    goldGeoms.push(trayGeo)

    const mergedGold = BufferGeometryUtils.mergeGeometries(goldGeoms, false)
    for (const bg of goldGeoms) bg.dispose()
    g.add(new THREE.Mesh(mergedGold, gold))

    // Roof top
    const roofTop = new THREE.Mesh(new THREE.CylinderGeometry(size * 0.18, size * 0.76, size * 0.28, 6), darkWood)
    roofTop.position.y = size * 1.14
    g.add(roofTop)

    // Body & Inner Core
    const body = new THREE.Mesh(new THREE.CylinderGeometry(size * 0.58, size * 0.52, size * 1.28, 6), silkMat)
    body.position.y = size * 0.32
    const innerCore = new THREE.Mesh(new THREE.CylinderGeometry(size * 0.26, size * 0.26, size * 0.85, 6), coreMat)
    innerCore.position.y = size * 0.32
    g.add(body, innerCore)

    // Bead
    const jadeBeadMat = this.c.mat('#3fa878', 0.3, 0.4)
    const bead = new THREE.Mesh(new THREE.DodecahedronGeometry(size * 0.14), jadeBeadMat)
    bead.position.y = -size * 0.58
    g.add(bead)

    // Merge 3 tassels into one geometry
    const tasselMat = this.c.mat('#d03628', 0.7)
    const tasselGeoms: THREE.BufferGeometry[] = []
    const centerTasselGeo = new THREE.ConeGeometry(size * 0.16, size * 0.95, 6)
    centerTasselGeo.rotateX(Math.PI)
    centerTasselGeo.translate(0, -size * 1.1, 0)
    tasselGeoms.push(centerTasselGeo)

    for (const sideAng of [-0.4, 0.4]) {
      const sideGeo = new THREE.ConeGeometry(size * 0.1, size * 0.65, 5)
      sideGeo.rotateX(Math.PI)
      sideGeo.rotateZ(sideAng * 0.35)
      sideGeo.translate(Math.sin(sideAng) * size * 0.22, -size * 0.92, Math.cos(sideAng) * size * 0.22)
      tasselGeoms.push(sideGeo)
    }
    const mergedTassels = BufferGeometryUtils.mergeGeometries(tasselGeoms, false)
    for (const tg of tasselGeoms) tg.dispose()
    g.add(new THREE.Mesh(mergedTassels, tasselMat))

    // 7. 廣角暖金環境光輝
    if (size >= 0.22) {
      const light = new THREE.PointLight('#ffa645', size >= 0.3 ? 1.3 : 0.85, 9.5, 1.8)
      light.position.y = size * 0.32
      g.add(light)
    }
    this.add(g, false)
  }

  /**
   * WebGPU 八角重簷歇山式《天心仙姑問事亭》(Tianxin Immortal Pavilion)
   * 無縫整合至玉皇宮廣場對應座標 (PAVILION = (-12, 0, 30))，正面三階青石台階朝向 +X 主石板道。
   * 內含實木問事案桌、暗金刺繡桌圍、花梨木象棋盤與 32 枚立體象棋子、八角 TSL 絹面宮燈與亭後翠竹。
   */
  private addPavilion(): void {
    const { x: cx, z: cz } = PAVILION
    const wood = this.c.mat(PAL.wood, 0.82)

    // 1. 掛載 WebGPU 原生八角問事亭（TSL 絹面宮燈、InstancedMesh 琉璃瓦與 32 枚象棋子、亭後微風翠竹）
    const scale = 0.86
    const pav = buildCourtyardWebGpuPavilion(scale)
    pav.group.position.set(cx, 0, cz)
    // 本地正面 (+Z) 旋轉 +Math.PI/2 朝向主石板道 (+X)
    pav.group.rotation.y = Math.PI / 2
    this.c.scene.add(pav.group)
    this.webgpuPavilion = pav

    // 2. 物理碰撞體：八角花崗岩台基＋正面三階踏步（角色可直接踏階走入亭內近看象棋桌與宮燈）
    const podH = pav.podiumTopY
    this.c.physics.addStaticBox(new THREE.Vector3(cx, podH / 2, cz), new THREE.Vector3(6.2, podH, 6.2))
    for (let s = 0; s < 3; s += 1) {
      const stepH = 0.15 * scale
      const y = stepH * (s + 0.5)
      const stepX = cx + (4.05 - s * 0.34) * scale
      this.c.physics.addStaticBox(new THREE.Vector3(stepX, y, cz), new THREE.Vector3(0.42 * scale, stepH, 2.2 * scale))
    }

    // 亭柱與七面美人靠碰撞（保留正面 +X 入口寬敞開放）
    const colR = 3.45 * scale
    const colPositions: [number, number][] = []
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8
      // 本地 (sin a, cos a) 經 rotation.y = +PI/2 轉為世界 (cos a, -sin a)
      const wx = cx + Math.cos(a) * colR
      const wz = cz - Math.sin(a) * colR
      colPositions.push([wx, wz])
      this.c.physics.addStaticCylinder(new THREE.Vector3(wx, podH + 1.4, wz), 0.16, 2.8)
    }
    for (let i = 0; i < 8; i += 1) {
      if (i === 7) continue // 正面入口開放
      const next = (i + 1) % 8
      const [x1, z1] = colPositions[i]
      const [x2, z2] = colPositions[next]
      const mx = (x1 + x2) * 0.5
      const mz = (z1 + z2) * 0.5
      const len = Math.hypot(x2 - x1, z2 - z1)
      const isZAligned = Math.abs(z2 - z1) > Math.abs(x2 - x1)
      this.c.physics.addStaticBox(
        new THREE.Vector3(mx, podH + 0.45, mz),
        new THREE.Vector3(isZAligned ? 0.35 : len * 0.85, 0.9, isZAligned ? len * 0.85 : 0.35),
      )
    }

    // 中央問事案桌碰撞體（避免角色穿模棋盤桌）
    this.c.physics.addStaticBox(
      new THREE.Vector3(cx + 0.05 * scale, podH + 0.39 * scale, cz),
      new THREE.Vector3(0.68 * scale, 0.78 * scale, 1.6 * scale),
    )

    // 3. 亭外石階兩側古樸青石盆栽
    this.lotusPot(cx + 3.65, cz - 1.75)
    this.lotusPot(cx + 3.65, cz + 1.75)

    // 4. 仙姑法相安裝（立於八角亭台基上、象棋問事案桌後方，面向 +X 主石板道）
    this.fairyBaseY = podH
    this.addTianxinFairy(cx, cz)

    // 5. 步道入口立地告示木牌 (Signboard near Road)
    const sign = new THREE.Group()
    sign.position.set(-4.0, 0, 35.5)
    const signPostH = 1.58
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, signPostH, 0.14), wood)
    post.position.set(0, signPostH / 2, 0)
    const backBrace = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.58, 0.08), wood)
    backBrace.position.set(0, 1.85, -0.07)
    const boardMesh = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.6, 0.1), this.c.mat('#36241a'))
    boardMesh.position.y = 1.85
    const signFace = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.5), this.c.text('天心仙姑問事亭', '#e9c97f', '#36241a'))
    signFace.position.set(0, 1.85, 0.055)
    sign.add(post, backBrace, boardMesh, signFace)
    sign.rotation.y = -0.35
    this.add(sign)
    this.c.physics.addStaticBox(new THREE.Vector3(-4.0, 1, 35.5), new THREE.Vector3(0.3, 2, 0.3))

    const signGlow = new THREE.PointLight('#ffea9f', 1.5, 5.5, 2.0)
    signGlow.position.set(-4.0, 2.2, 35.8)
    this.c.scene.add(signGlow)
  }

  private addTianxinFairy(cx: number, cz: number): void {
    const aspect = 290 / 511
    const fairyH = 1.45
    const fairyW = fairyH * aspect
    const geo = new THREE.PlaneGeometry(fairyW, fairyH)
    const mat = new THREE.MeshStandardMaterial({
      transparent: true,
      alphaTest: 0.05,
      roughness: 0.85,
      metalness: 0.02,
      side: THREE.DoubleSide,
    })
    mat.emissive.set(0x000000)
    mat.emissiveIntensity = 0.0

    const mesh = new THREE.Mesh(geo, mat)
    // Placed behind the chessboard facing visitors entering the pavilion from the road (+X)
    mesh.position.set(cx - 0.95, this.fairyBaseY + fairyH / 2, cz)
    mesh.rotation.y = Math.PI / 2
    mesh.castShadow = true
    mesh.receiveShadow = true
    this.fairyMesh = mesh
    this.c.scene.add(mesh)

    const loader = new THREE.TextureLoader()
    const applyFairy = (tex: THREE.Texture) => {
      if (mesh.parent !== this.c.scene) { tex.dispose(); return }
      tex.colorSpace = THREE.SRGBColorSpace
      mat.map = tex
      mat.needsUpdate = true
    }
    loader.load('./assets/tianxin-fairy.webp', applyFairy)

    // Keep the original standee until the model has loaded successfully.
    // 延後 1.5 秒再非同步載入 3D 仙姑模型，避免啟動初期與核心 JS/首幀搶佔頻寬與 GPU 上傳
    const startLoadFairy = () => {
      if (mesh.parent !== this.c.scene) return
      new GLTFLoader().load(fairyModelUrl, gltf => {
      const discardModel = () => {
        const scratch = new THREE.Scene()
        scratch.add(gltf.scene)
        disposeWorldScene(scratch)
      }
      if (mesh.parent !== this.c.scene) {
        discardModel()
        return
      }
      const model = gltf.scene
      const bounds = new THREE.Box3().setFromObject(model)
      const height = bounds.getSize(new THREE.Vector3()).y
      if (!Number.isFinite(height) || height <= 0) {
        discardModel()
        console.warn('仙姑模型尺寸無效，保留原有立繪。')
        return
      }
      model.scale.setScalar(fairyH / height)
      bounds.setFromObject(model)
      const center = bounds.getCenter(new THREE.Vector3())
      model.position.set(cx - 1.35 - center.x, this.fairyBaseY - bounds.min.y, cz - center.z)
      model.name = 'tianxin-fairy-3d'
      this.fairyModel3D = model
      this.fairyModelBaseY = model.position.y
      this.fairyModelBaseScale = model.scale.y
      this.fairyModelBaseRotY = model.rotation.y
      model.traverse(object => {
        if (object instanceof THREE.Mesh) {
          object.castShadow = true
          object.receiveShadow = true
        }
      })
      this.c.scene.add(model)
      mesh.visible = false
    }, undefined, error => console.warn('仙姑模型載入失敗，保留原有立繪。', error))
    }
    if (typeof window !== 'undefined') {
      window.setTimeout(startLoadFairy, 1500)
    } else {
      startLoadFairy()
    }
  }

  private lotusPot(x: number, z: number): void {
    const g = new THREE.Group()
    g.position.set(x, 0, z)
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.38, 0.6, 14), this.c.mat('#7c5a43', 0.8))
    pot.position.y = 0.3
    const water = new THREE.Mesh(new THREE.CircleGeometry(0.44, 16), this.c.mat(PAL.water, 0.3))
    water.rotation.x = -Math.PI / 2
    water.position.y = 0.58
    g.add(pot, water)
    for (let i = 0; i < 3; i += 1) {
      const pad = new THREE.Mesh(new THREE.CircleGeometry(0.15, 10), this.c.mat(PAL.lotusPad, 0.7))
      pad.rotation.x = -Math.PI / 2
      pad.position.set(Math.cos(i * 2.1) * 0.22, 0.6, Math.sin(i * 2.1) * 0.22)
      g.add(pad)
    }
    g.add(this.lotusFlower(0, 0.62, 0, 0.13))
    this.add(g)
    this.c.physics.addStaticCylinder(new THREE.Vector3(x, 0.4, z), 0.5, 0.8)
  }

  private lotusFlower(x: number, y: number, z: number, s: number, color = PAL.lotus): THREE.Group {
    const f = new THREE.Group()
    f.position.set(x, y, z)
    const petalMat = this.c.mat(color, 0.6)
    const geoms: THREE.BufferGeometry[] = []

    // Outer petals (6 petals, spreading)
    const baseOuter = new THREE.SphereGeometry(s, 8, 6)
    for (let i = 0; i < 6; i += 1) {
      const g = baseOuter.clone()
      const a = (i / 6) * Math.PI * 2
      const m = new THREE.Matrix4()
      const rot = new THREE.Euler(Math.sin(a) * 0.55, 0, -Math.cos(a) * 0.55)
      const pos = new THREE.Vector3(Math.cos(a) * s * 0.6, s * 0.55, Math.sin(a) * s * 0.6)
      const scale = new THREE.Vector3(0.48, 0.92, 0.28)
      m.compose(pos, new THREE.Quaternion().setFromEuler(rot), scale)
      g.applyMatrix4(m)
      geoms.push(g)
    }
    baseOuter.dispose()

    // Inner petals (5 petals, upright cup)
    const baseInner = new THREE.SphereGeometry(s * 0.85, 8, 6)
    for (let i = 0; i < 5; i += 1) {
      const g = baseInner.clone()
      const a = (i / 5) * Math.PI * 2 + 0.35
      const m = new THREE.Matrix4()
      const rot = new THREE.Euler(Math.sin(a) * 0.32, 0, -Math.cos(a) * 0.32)
      const pos = new THREE.Vector3(Math.cos(a) * s * 0.38, s * 0.65, Math.sin(a) * s * 0.38)
      const scale = new THREE.Vector3(0.42, 0.88, 0.26)
      m.compose(pos, new THREE.Quaternion().setFromEuler(rot), scale)
      g.applyMatrix4(m)
      geoms.push(g)
    }
    baseInner.dispose()

    const mergedPetals = BufferGeometryUtils.mergeGeometries(geoms, false)
    for (const bg of geoms) bg.dispose()
    f.add(new THREE.Mesh(mergedPetals, petalMat))

    const heart = new THREE.Mesh(new THREE.SphereGeometry(s * 0.35, 8, 6), this.c.mat('#e8c35c', 0.5))
    heart.position.y = s * 0.55
    f.add(heart)
    return f
  }

  /**
   * Grand Scenic Lotus Pond (前庭東側・盛景九曲荷花池):
   * 擴建後的壯麗荷花池，尺寸拓展至約 10.4m × 7.4m，採古典漢白玉雕石蓮瓣護欄圍砌。
   * 池內碧波如翠、池底深淺漸層，生長著 54 餘片高低錯落的蓮葉（包含浮水葉與高聳挺水葉），
   * 盛開著 28 朵千姿百態的仙蓮（粉紅盛開荷花、聖潔出水白蓮、胭脂艷紅蓮、亭亭玉立荷苞與如意蓮蓬）。
   * 池畔點綴天然太湖石假山與水榭石燈籠，夜幕降臨散發水面溫潤微光。
   */
  private addLotusPondStructure(): void {
    const { x, z } = LOTUS_POND
    const rx = 5.2
    const rz = 3.7
    const g = new THREE.Group()
    g.position.set(x, 0, z)

    // 1. Tiered Carved Stone Basin Foundation (基座與外池壁)
    const stonePlinth = this.c.mat('#8c8072', 0.95)
    const stoneWall = this.c.mat('#a89b88', 0.9)
    const whiteMarble = this.c.mat('#dcd3c4', 0.7)
    const darkFloor = this.c.mat('#1b302a', 0.95)

    // Lower plinth
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.22, 48), stonePlinth)
    plinth.scale.set(rx + 0.35, 1, rz + 0.35)
    plinth.position.y = 0.11
    g.add(plinth)

    // Main basin wall
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.46, 48), stoneWall)
    wall.scale.set(rx + 0.15, 1, rz + 0.15)
    wall.position.y = 0.23
    g.add(wall)

    // Deep pond floor
    const floor = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.35, 48), darkFloor)
    floor.scale.set(rx - 0.2, 1, rz - 0.2)
    floor.position.y = 0.05
    g.add(floor)

    // Carved copestone rim (漢白玉壓頂雕石圈)
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.14, 10, 48), whiteMarble)
    rim.rotation.x = Math.PI / 2
    rim.scale.set(rx + 0.08, rz + 0.08, 1)
    rim.position.y = 0.46
    g.add(rim)

    // 2. 16 Carved Stone Baluster Posts (漢白玉望柱與雕花柱頭) - Batched with mergeGeometries
    const postCount = 16
    const baseGeoms: THREE.BufferGeometry[] = []
    const marbleGeoms: THREE.BufferGeometry[] = []
    const goldGeoms: THREE.BufferGeometry[] = []
    const panelGeoms: THREE.BufferGeometry[] = []

    const boxBaseGeo = new THREE.BoxGeometry(0.24, 0.24, 0.24)
    const boxColGeo = new THREE.BoxGeometry(0.18, 0.38, 0.18)
    const finialBaseGeo = new THREE.CylinderGeometry(0.12, 0.08, 0.08, 8)
    const sphereFinialGeo = new THREE.SphereGeometry(0.1, 8, 6)

    for (let i = 0; i < postCount; i += 1) {
      const a = (i / postCount) * Math.PI * 2
      const px = Math.cos(a) * (rx + 0.12)
      const pz = Math.sin(a) * (rz + 0.12)

      // Post pedestal
      const bG = boxBaseGeo.clone()
      bG.translate(px, 0.32, pz)
      baseGeoms.push(bG)

      // Post column
      const colG = boxColGeo.clone()
      colG.translate(px, 0.58, pz)
      marbleGeoms.push(colG)

      // Lotus finial base
      const fbG = finialBaseGeo.clone()
      fbG.translate(px, 0.81, pz)
      goldGeoms.push(fbG)

      // Lotus finial sphere
      const fG = sphereFinialGeo.clone()
      fG.scale(0.9, 1.3, 0.9)
      fG.translate(px, 0.92, pz)
      marbleGeoms.push(fG)
    }
    boxBaseGeo.dispose()
    boxColGeo.dispose()
    finialBaseGeo.dispose()
    sphereFinialGeo.dispose()

    // Balustrade panels (中間雕石欄板)
    for (let i = 0; i < postCount; i += 1) {
      const a1 = (i / postCount) * Math.PI * 2
      const a2 = ((i + 1) / postCount) * Math.PI * 2
      const p1x = Math.cos(a1) * (rx + 0.08)
      const p1z = Math.sin(a1) * (rz + 0.08)
      const p2x = Math.cos(a2) * (rx + 0.08)
      const p2z = Math.sin(a2) * (rz + 0.08)
      const mx = (p1x + p2x) / 2
      const mz = (p1z + p2z) / 2
      const segLen = Math.hypot(p2x - p1x, p2z - p1z)
      const segAngle = Math.atan2(p2z - p1z, p2x - p1x)
      const pG = new THREE.BoxGeometry(segLen, 0.28, 0.1)
      pG.rotateY(-segAngle)
      pG.translate(mx, 0.44, mz)
      panelGeoms.push(pG)
    }

    const mergedBase = BufferGeometryUtils.mergeGeometries(baseGeoms, false)
    for (const bg of baseGeoms) bg.dispose()
    g.add(new THREE.Mesh(mergedBase, stoneWall))

    const mergedMarble = BufferGeometryUtils.mergeGeometries(marbleGeoms, false)
    for (const mg of marbleGeoms) mg.dispose()
    g.add(new THREE.Mesh(mergedMarble, whiteMarble))

    const mergedGold = BufferGeometryUtils.mergeGeometries(goldGeoms, false)
    for (const gg of goldGeoms) gg.dispose()
    g.add(new THREE.Mesh(mergedGold, this.c.mat(PAL.gold, 0.5, 0.3)))

    const mergedPanels = BufferGeometryUtils.mergeGeometries(panelGeoms, false)
    for (const pg of panelGeoms) pg.dispose()
    g.add(new THREE.Mesh(mergedPanels, this.c.mat('#cfc6b5', 0.8)))

    // 3. Taihu Scholar Stones (太湖石假山景觀) & Waterside Lantern
    const rockMat = this.c.mat('#6e655a', 0.92)
    const mossMat = this.c.mat('#55634e', 0.88)
    const rocks = [
      { geom: new THREE.DodecahedronGeometry(0.9, 1), scale: [1.1, 1.45, 0.95], pos: [rx * 0.72, 0.62, -rz * 0.22], rot: [0.2, 0.7, -0.1], mat: rockMat },
      { geom: new THREE.IcosahedronGeometry(0.7, 0), scale: [1.25, 0.85, 1.1], pos: [rx * 0.68, 0.42, rz * 0.26], rot: [-0.3, 0.4, 0.2], mat: mossMat },
      { geom: new THREE.DodecahedronGeometry(0.52, 1), scale: [0.95, 1.1, 1.05], pos: [rx * 0.52, 0.36, -rz * 0.55], rot: [0.1, -0.6, 0.3], mat: rockMat },
    ]
    for (const r of rocks) {
      const m = new THREE.Mesh(r.geom, r.mat)
      m.scale.set(r.scale[0], r.scale[1], r.scale[2])
      m.position.set(r.pos[0], r.pos[1], r.pos[2])
      m.rotation.set(r.rot[0], r.rot[1], r.rot[2])
      g.add(m)
    }

    // Traditional Genshin Liyue Waterside Stone Lantern atop rock (池畔水榭原神璃月仙風石燈籠)
    const lanternBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 0.16, 6), stoneWall)
    lanternBase.position.set(rx * 0.72, 1.42, -rz * 0.22)
    const waterLampMat = this.c.mat('#fff0b3', 0.25)
    waterLampMat.emissive.set('#ffa638')
    waterLampMat.emissiveIntensity = 1.35
    this.lanternMats.push(waterLampMat)
    const lanternWindow = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.28, 6), waterLampMat)
    lanternWindow.position.set(rx * 0.72, 1.62, -rz * 0.22)
    const lanternHalo = createLanternWarmHaloSprite(1.15, 0.58)
    lanternHalo.position.set(rx * 0.72, 1.62, -rz * 0.22)
    const lanternRoof = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.42, 0.2, 6), stoneWall)
    lanternRoof.position.set(rx * 0.72, 1.84, -rz * 0.22)
    const lanternFinial = new THREE.Mesh(new THREE.DodecahedronGeometry(0.07), this.c.mat(PAL.gold, 0.4, 0.3))
    lanternFinial.position.set(rx * 0.72, 1.98, -rz * 0.22)
    g.add(lanternBase, lanternWindow, lanternHalo, lanternRoof, lanternFinial)

    if (!this.prewarmedLights.has('lotus_pond_lantern')) {
      const lanternLight = new THREE.PointLight('#ffb848', 2.45, 13.5, 1.55)
      lanternLight.position.set(rx * 0.72, 1.68, -rz * 0.22)
      g.add(lanternLight)
    }

    this.add(g)

    // 4. WebGPU TSL 動態水體（雙層移動法線波紋、F0 菲涅爾反光、深度青碧色吸收、池底焦散光網與落水同心圓漣漪）
    const rockSpoutWorldX = x + rx * 0.62
    const rockSpoutWorldZ = z - rz * 0.16
    const lanternWorldX = x + rx * 0.72
    const lanternWorldZ = z - rz * 0.22
    const waterMat = createLotusPondWaterMaterial(
      x,
      z,
      rockSpoutWorldX - 0.55,
      rockSpoutWorldZ + 0.18,
      lanternWorldX,
      lanternWorldZ,
    )
    this.pondWaterMat = waterMat
    const water = new THREE.Mesh(new THREE.CircleGeometry(1, 56), waterMat)
    water.name = 'Lotus_Pond_WebGPU_Water'
    water.rotation.x = -Math.PI / 2
    water.scale.set(rx - 0.06, rz - 0.06, 1)
    water.position.set(x, 0.28, z)
    this.c.scene.add(water)

    // 4B. WebGPU 驅動動態噴泉水流與 480 顆 GPU Compute 落水飛沫
    this.gpuFountain = createLotusFountainSystem(x, z, rockSpoutWorldX, rockSpoutWorldZ, 480)
    this.c.scene.add(this.gpuFountain.group)

    // 5. Physics Collision Barrier (防止玩家墜入深池)
    this.c.physics.addStaticBox(
      new THREE.Vector3(x, 0.45, z),
      new THREE.Vector3((rx + 0.15) * 2, 0.95, (rz + 0.15) * 2)
    )

    // 6. Center Sacred Lotus Pedestal & Treasure Bowl (池心聚寶金蓮台)
    const centerPedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.65, 0.38, 16), this.c.mat('#8f8670', 0.8))
    centerPedestal.position.set(x, 0.15, z)
    this.c.scene.add(centerPedestal)
    const centerBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.32, 0.16, 16), this.c.mat(PAL.gold, 0.35, 0.5))
    centerBowl.position.set(x, 0.35, z)
    this.c.scene.add(centerBowl)
    // Sacred golden lotus flower blooming in the center
    this.c.scene.add(this.lotusFlower(x, 0.42, z, 0.34, '#ffdf78'))
  }

  private computeLotusPadPositions(): { x: number; z: number; y: number; r: number; elevated: boolean; phi: number; color: string; stemH: number }[] {
    const { x: cx, z: cz } = LOTUS_POND
    const rx = 5.2 - 0.55
    const rz = 3.7 - 0.5
    const padCount = 54
    const padColors = [PAL.lotusPad, '#4d7c43', '#669c57', '#3c6633', '#5a8c50']
    const padPositions: { x: number; z: number; y: number; r: number; elevated: boolean; phi: number; color: string; stemH: number }[] = []

    for (let i = 0; i < padCount; i += 1) {
      const phi = i * 2.39996 + 0.5
      const radFrac = Math.sqrt((i + 0.8) / padCount) * 0.92
      const px = cx + Math.cos(phi) * rx * radFrac
      const pz = cz + Math.sin(phi) * rz * radFrac

      if (px > cx + rx * 0.48 && pz < cz + rz * 0.3 && pz > cz - rz * 0.5) {
        continue
      }

      const padR = 0.28 + ((i * 7) % 5) * 0.08 + (i % 3) * 0.06
      const color = padColors[i % padColors.length]
      const isElevated = i % 3 === 0
      const stemH = isElevated ? 0.16 + (i % 4) * 0.06 : 0
      const py = 0.29 + stemH

      padPositions.push({ x: px, z: pz, y: py, r: padR, elevated: isElevated, phi, color, stemH })
    }
    return padPositions
  }

  private addLotusFloraPads(start: number, count: number): void {
    const allPads = this.computeLotusPadPositions()
    const slice = allPads.slice(start, start + count)
    if (slice.length === 0) return

    const padGeomsByColor = new Map<string, THREE.BufferGeometry[]>()
    const stemGeoms: THREE.BufferGeometry[] = []

    for (let idx = 0; idx < slice.length; idx++) {
      const p = slice[idx]
      const i = start + idx
      if (!padGeomsByColor.has(p.color)) padGeomsByColor.set(p.color, [])

      const padGeom = new THREE.CircleGeometry(p.r, 14, 0.25, Math.PI * 2 - 0.25)
      padGeom.rotateX(-Math.PI / 2)
      padGeom.rotateY(p.phi)
      if (p.elevated) {
        padGeom.rotateX(((i % 5) - 2) * 0.06)
        padGeom.rotateY(((i % 3) - 1) * 0.05)
      }
      padGeom.translate(p.x, p.y, p.z)
      padGeomsByColor.get(p.color)!.push(padGeom)

      if (p.elevated) {
        const stemG = new THREE.CylinderGeometry(0.016, 0.018, p.stemH + 0.08, 6)
        stemG.translate(p.x, 0.25 + p.stemH / 2, p.z)
        stemGeoms.push(stemG)
      }
    }

    for (const [color, geoms] of padGeomsByColor.entries()) {
      if (geoms.length > 0) {
        const merged = BufferGeometryUtils.mergeGeometries(geoms, false)
        for (const g of geoms) g.dispose()
        const m = new THREE.Mesh(merged, createLotusBobMaterial(color, 0.65))
        this.c.scene.add(m)
      }
    }

    if (stemGeoms.length > 0) {
      const mergedStems = BufferGeometryUtils.mergeGeometries(stemGeoms, false)
      for (const sg of stemGeoms) sg.dispose()
      const stemMesh = new THREE.Mesh(mergedStems, this.c.mat('#446b38', 0.8))
      this.c.scene.add(stemMesh)
    }
  }

  private addLotusFloraFlowers(): void {
    const padPositions = this.computeLotusPadPositions()
    if (padPositions.length === 0) return

    const flowerTypes: { type: 'pink' | 'white' | 'crimson' | 'bud' | 'seedpod'; color?: string; size: number }[] = [
      { type: 'pink', color: '#ea9fb0', size: 0.24 },
      { type: 'pink', color: '#f2a8b8', size: 0.26 },
      { type: 'pink', color: '#e58e9f', size: 0.23 },
      { type: 'pink', color: '#f0a3b3', size: 0.25 },
      { type: 'pink', color: '#e894a5', size: 0.22 },
      { type: 'pink', color: '#f3b0be', size: 0.27 },
      { type: 'pink', color: '#ea99a8', size: 0.24 },
      { type: 'pink', color: '#eb9cae', size: 0.25 },
      { type: 'pink', color: '#f1abb9', size: 0.23 },
      { type: 'pink', color: '#e792a3', size: 0.26 },
      { type: 'pink', color: '#f5b4c2', size: 0.24 },
      { type: 'white', color: '#fbf8f0', size: 0.24 },
      { type: 'white', color: '#fffdf8', size: 0.26 },
      { type: 'white', color: '#f7f4ea', size: 0.23 },
      { type: 'white', color: '#faf6ee', size: 0.25 },
      { type: 'white', color: '#fffcf5', size: 0.22 },
      { type: 'white', color: '#f8f4ec', size: 0.25 },
      { type: 'crimson', color: '#d85c76', size: 0.24 },
      { type: 'crimson', color: '#ce4f69', size: 0.26 },
      { type: 'crimson', color: '#e06680', size: 0.23 },
      { type: 'crimson', color: '#d35670', size: 0.25 },
      { type: 'bud', color: '#e2889a', size: 0.18 },
      { type: 'bud', color: '#ea91a3', size: 0.20 },
      { type: 'bud', color: '#dc7a8c', size: 0.19 },
      { type: 'bud', color: '#e58c9e', size: 0.18 },
      { type: 'seedpod', size: 0.18 },
      { type: 'seedpod', size: 0.21 },
      { type: 'seedpod', size: 0.19 },
    ]

    const stemGeoms: THREE.BufferGeometry[] = []
    const pinkPetalGeoms: THREE.BufferGeometry[] = []
    const whitePetalGeoms: THREE.BufferGeometry[] = []
    const crimsonPetalGeoms: THREE.BufferGeometry[] = []
    const flowerHeartGeoms: THREE.BufferGeometry[] = []
    const budConeGeoms: THREE.BufferGeometry[] = []
    const budBaseGeoms: THREE.BufferGeometry[] = []
    const podBodyGeoms: THREE.BufferGeometry[] = []
    const podTopGeoms: THREE.BufferGeometry[] = []

    const appendFlowerPetals = (fx: number, fy: number, fz: number, s: number, targetList: THREE.BufferGeometry[]) => {
      const baseOuter = new THREE.SphereGeometry(s, 8, 6)
      for (let i = 0; i < 6; i += 1) {
        const g = baseOuter.clone()
        const a = (i / 6) * Math.PI * 2
        const m = new THREE.Matrix4()
        const rot = new THREE.Euler(Math.sin(a) * 0.55, 0, -Math.cos(a) * 0.55)
        const pos = new THREE.Vector3(Math.cos(a) * s * 0.6, s * 0.55, Math.sin(a) * s * 0.6)
        const scale = new THREE.Vector3(0.48, 0.92, 0.28)
        m.compose(pos, new THREE.Quaternion().setFromEuler(rot), scale)
        g.applyMatrix4(m)
        g.translate(fx, fy, fz)
        targetList.push(g)
      }
      baseOuter.dispose()

      const baseInner = new THREE.SphereGeometry(s * 0.85, 8, 6)
      for (let i = 0; i < 5; i += 1) {
        const g = baseInner.clone()
        const a = (i / 5) * Math.PI * 2 + 0.35
        const m = new THREE.Matrix4()
        const rot = new THREE.Euler(Math.sin(a) * 0.32, 0, -Math.cos(a) * 0.32)
        const pos = new THREE.Vector3(Math.cos(a) * s * 0.38, s * 0.65, Math.sin(a) * s * 0.38)
        const scale = new THREE.Vector3(0.42, 0.88, 0.26)
        m.compose(pos, new THREE.Quaternion().setFromEuler(rot), scale)
        g.applyMatrix4(m)
        g.translate(fx, fy, fz)
        targetList.push(g)
      }
      baseInner.dispose()

      const heart = new THREE.SphereGeometry(s * 0.35, 8, 6)
      heart.translate(fx, fy + s * 0.55, fz)
      flowerHeartGeoms.push(heart)
    }

    for (let j = 0; j < flowerTypes.length; j += 1) {
      const ft = flowerTypes[j]
      const padIdx = (j * 2 + 1) % padPositions.length
      const p = padPositions[padIdx]
      const fx = p.x + ((j * 3) % 5 - 2) * 0.08
      const fz = p.z + ((j * 4) % 5 - 2) * 0.08
      const stemH = 0.12 + (j % 5) * 0.05
      const fy = 0.29 + stemH

      const stemG = new THREE.CylinderGeometry(0.015, 0.018, stemH + 0.08, 6)
      stemG.translate(fx, 0.26 + stemH / 2, fz)
      stemGeoms.push(stemG)

      if (ft.type === 'bud') {
        const cone = new THREE.ConeGeometry(ft.size * 0.45, ft.size * 1.3, 8)
        cone.translate(fx, fy + ft.size * 0.65, fz)
        budConeGeoms.push(cone)
        const base = new THREE.SphereGeometry(ft.size * 0.42, 8, 6)
        base.translate(fx, fy + ft.size * 0.2, fz)
        budBaseGeoms.push(base)
      } else if (ft.type === 'seedpod') {
        const pod = new THREE.CylinderGeometry(ft.size * 0.55, ft.size * 0.24, ft.size * 0.7, 8)
        pod.translate(fx, fy + ft.size * 0.4, fz)
        podBodyGeoms.push(pod)
        const top = new THREE.CircleGeometry(ft.size * 0.52, 8)
        top.rotateX(-Math.PI / 2)
        top.translate(fx, fy + ft.size * 0.75, fz)
        podTopGeoms.push(top)
      } else if (ft.type === 'white') {
        appendFlowerPetals(fx, fy, fz, ft.size, whitePetalGeoms)
      } else if (ft.type === 'crimson') {
        appendFlowerPetals(fx, fy, fz, ft.size, crimsonPetalGeoms)
      } else {
        appendFlowerPetals(fx, fy, fz, ft.size, pinkPetalGeoms)
      }
    }

    const mergeAndAddMesh = (geoms: THREE.BufferGeometry[], mat: THREE.Material) => {
      if (geoms.length > 0) {
        const merged = BufferGeometryUtils.mergeGeometries(geoms, false)
        for (const g of geoms) g.dispose()
        this.c.scene.add(new THREE.Mesh(merged, mat))
      }
    }

    mergeAndAddMesh(pinkPetalGeoms, createLotusBobMaterial(PAL.lotus, 0.55, '#662838', 0.14))
    mergeAndAddMesh(whitePetalGeoms, createLotusBobMaterial('#faf6ee', 0.52, '#5a5244', 0.12))
    mergeAndAddMesh(crimsonPetalGeoms, createLotusBobMaterial('#d35670', 0.55, '#5a1a28', 0.14))
    mergeAndAddMesh(flowerHeartGeoms, createLotusBobMaterial('#f2cf66', 0.45, '#8a6212', 0.24))
    mergeAndAddMesh(budConeGeoms, createLotusBobMaterial('#ea91a3', 0.58, '#552030', 0.12))
    mergeAndAddMesh(budBaseGeoms, createLotusBobMaterial(PAL.lotusPad, 0.68))
    mergeAndAddMesh(podBodyGeoms, createLotusBobMaterial('#728a42', 0.6))
    mergeAndAddMesh(podTopGeoms, createLotusBobMaterial('#a4a046', 0.5))

    if (stemGeoms.length > 0) {
      const mergedStems = BufferGeometryUtils.mergeGeometries(stemGeoms, false)
      for (const sg of stemGeoms) sg.dispose()
      const stemMesh = new THREE.Mesh(mergedStems, this.c.mat('#446b38', 0.8))
      this.c.scene.add(stemMesh)
    }
  }

  /**
   * Traditional Octagonal Gold Furnace (八角祈福金亭 / 金爐):
   * 位於前庭西側外緣，供信眾焚化祈福金銀紙、添香油錢祈福。
   * 具有八角石基、八角紅磚金亭身、金爐口火焰輝光與八角雙簷金亭頂、寶葫蘆頂珠。
   */
  private addGoldFurnace(): void {
    const { x, z } = GOLD_FURNACE
    const stone = this.c.mat('#8d8070', 0.95)
    const vermilion = this.c.mat('#8c2d22', 0.78)
    const gold = this.c.mat(PAL.gold, 0.45, 0.3)
    const darkBronze = this.c.mat('#433228', 0.6)

    const g = new THREE.Group()
    g.position.set(x, 0, z)

    // 1. Octagonal Stone Base (八角雕花石台基)
    const base1 = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.1, 0.35, 8), stone)
    base1.position.y = 0.175
    const base2 = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.85, 0.3, 8), stone)
    base2.position.y = 0.5
    g.add(base1, base2)

    // 2. Octagonal Furnace Chamber (八角朱漆金亭爐身)
    const body = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.55, 2.0, 8), vermilion)
    body.position.y = 1.65
    g.add(body)

    // 3. Arched Furnace Mouth with Fiery Embers (金爐投口與爐內熊熊烈火)
    for (const angle of [0, Math.PI / 2]) {
      const mouthFrame = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.85, 0.18), darkBronze)
      mouthFrame.rotation.y = angle
      mouthFrame.position.set(Math.sin(angle) * 1.42, 1.35, Math.cos(angle) * 1.42)
      g.add(mouthFrame)
    }

    const fireGlowMat = new THREE.MeshBasicMaterial({ color: '#ff6611' })
    const fireMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.65), fireGlowMat)
    fireMesh.position.set(0, 1.35, 1.44)
    g.add(fireMesh)

    // Furnace Plaque: 「八 角 金 亭」
    const furnacePlaque = new THREE.Mesh(
      new THREE.PlaneGeometry(1.2, 0.36),
      this.c.text('八 角 金 亭', '#f2d288', '#2d180f')
    )
    furnacePlaque.position.set(0, 2.38, 1.42)
    g.add(furnacePlaque)

    // 4. Double-Tier Octagonal Roof (八角重簷歇山瓦頂)
    const lowerRoof = new THREE.Mesh(new THREE.ConeGeometry(2.1, 0.75, 8), this.c.mat(PAL.wallCap, 0.75))
    lowerRoof.position.y = 3.0
    const upperRoof = new THREE.Mesh(new THREE.ConeGeometry(1.45, 0.65, 8), this.c.mat(PAL.wallCap, 0.75))
    upperRoof.position.y = 3.65
    g.add(lowerRoof, upperRoof)

    // Golden Gourd Finial (寶頂金葫蘆)
    const gourd1 = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), gold)
    gourd1.position.y = 4.15
    const gourd2 = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), gold)
    gourd2.position.y = 4.45
    g.add(gourd1, gourd2)

    // Internal Fire Light
    const fireLight = new THREE.PointLight('#ff7722', 0.85, 6, 2)
    fireLight.position.set(0, 1.4, 1.2)
    g.add(fireLight)

    this.add(g, true)
    this.c.physics.addStaticCylinder(new THREE.Vector3(x, 1.5, z), 1.8, 3.0)
  }

  private addPlantingShrubsSide(side: -1 | 1): void {
    const potGeoms: THREE.BufferGeometry[] = []
    const goldRimGeoms: THREE.BufferGeometry[] = []
    const soilGeoms: THREE.BufferGeometry[] = []
    const trunkGeoms: THREE.BufferGeometry[] = []
    const puff1Geoms: THREE.BufferGeometry[] = []
    const puff2Geoms: THREE.BufferGeometry[] = []
    const puffTopGeoms: THREE.BufferGeometry[] = []
    const flowerGeoms: THREE.BufferGeometry[] = []

    const basePot = new THREE.CylinderGeometry(0.44, 0.32, 0.36, 8)
    const baseRim = new THREE.CylinderGeometry(0.46, 0.44, 0.06, 8)
    const baseSoil = new THREE.CylinderGeometry(0.4, 0.38, 0.05, 8)
    const baseTrunk = new THREE.CylinderGeometry(0.06, 0.09, 0.45, 7)
    const basePuff1 = createFacetedFoliageGeo(0.32, 11 + side, 1)
    const basePuff2 = createFacetedFoliageGeo(0.35, 23 + side, 1)
    const basePuffTop = createFacetedFoliageGeo(0.24, 37 + side, 1)
    const baseFlower = new THREE.DodecahedronGeometry(0.06)

    for (const z of [14, 24, 34, 44]) {
      const x = side * 3.6
      const pG = basePot.clone(); pG.translate(x, 0.18, z); potGeoms.push(pG)
      const rG = baseRim.clone(); rG.translate(x, 0.35, z); goldRimGeoms.push(rG)
      const sG = baseSoil.clone(); sG.translate(x, 0.36, z); soilGeoms.push(sG)
      const tG = baseTrunk.clone(); tG.rotateZ(-0.18); tG.translate(x + 0.02, 0.54, z); trunkGeoms.push(tG)
      const pf1 = basePuff1.clone(); pf1.scale(1.15, 0.75, 1.1); pf1.translate(x - 0.12, 0.72, z + 0.06); puff1Geoms.push(pf1)
      const pf2 = basePuff2.clone(); pf2.scale(1.2, 0.8, 1.15); pf2.translate(x + 0.1, 0.82, z - 0.05); puff2Geoms.push(pf2)
      const pfT = basePuffTop.clone(); pfT.translate(x + 0.02, 1.02, z + 0.02); puffTopGeoms.push(pfT)
      for (const [fx, fy, fz] of [[-0.22, 0.82, 0.18], [0.22, 0.88, 0.14], [0.05, 1.12, -0.1]]) {
        const flG = baseFlower.clone(); flG.translate(x + fx, fy, z + fz); flowerGeoms.push(flG)
      }
      this.c.physics.addStaticCylinder(new THREE.Vector3(x, 0.5, z), 0.45, 1.0)
    }
    for (const z of [19, 39]) this.stoneLantern(side * 3.6, z)

    basePot.dispose(); baseRim.dispose(); baseSoil.dispose(); baseTrunk.dispose()
    basePuff1.dispose(); basePuff2.dispose(); basePuffTop.dispose(); baseFlower.dispose()

    const mPot = new THREE.Mesh(BufferGeometryUtils.mergeGeometries(potGeoms, false), this.c.mat('#e3ede6', 0.35, 0.15))
    const mRim = new THREE.Mesh(BufferGeometryUtils.mergeGeometries(goldRimGeoms, false), this.c.mat(PAL.gold, 0.4, 0.3))
    const mSoil = new THREE.Mesh(BufferGeometryUtils.mergeGeometries(soilGeoms, false), this.c.mat('#38281a', 0.95))
    const mTrunk = new THREE.Mesh(BufferGeometryUtils.mergeGeometries(trunkGeoms, false), createRoughBarkMaterial('#4e3422'))
    const mPuff1 = new THREE.Mesh(
      BufferGeometryUtils.mergeGeometries(puff1Geoms, false),
      createSwayFoliageMaterial('#2d7348', '#143822', 0.18, 0.58, 0.045, 0.4),
    )
    const mPuff2 = new THREE.Mesh(
      BufferGeometryUtils.mergeGeometries(puff2Geoms, false),
      createSwayFoliageMaterial('#59b378', '#224f32', 0.20, 0.54, 0.055, 0.4),
    )
    const mPuffTop = new THREE.Mesh(
      BufferGeometryUtils.mergeGeometries(puffTopGeoms, false),
      createSwayFoliageMaterial('#8ee0a6', '#2e6642', 0.22, 0.50, 0.065, 0.4),
    )

    const flowerMat = createSwayFoliageMaterial('#ffb8cf', '#ff6994', 0.52, 0.42, 0.065, 0.4)
    const mFlower = new THREE.Mesh(BufferGeometryUtils.mergeGeometries(flowerGeoms, false), flowerMat)

    for (const g of potGeoms) g.dispose()
    for (const g of goldRimGeoms) g.dispose()
    for (const g of soilGeoms) g.dispose()
    for (const g of trunkGeoms) g.dispose()
    for (const g of puff1Geoms) g.dispose()
    for (const g of puff2Geoms) g.dispose()
    for (const g of puffTopGeoms) g.dispose()
    for (const g of flowerGeoms) g.dispose()

    const shrubGroup = new THREE.Group()
    shrubGroup.add(mPot, mRim, mSoil, mTrunk, mPuff1, mPuff2, mPuffTop, mFlower)
    this.add(shrubGroup, false)
  }

  private readonly COURTYARD_TREES = [
    [-24, 44], [24, 44],
    [-24, 18], [24, 22],
    [-17, 8], [17, 8],
    [-17, 28], [18, 36],
    [-12, 48], [12, 48]
  ] as const

  private addPlantingTreesBatch(start: number, count: number, startSeed: number): void {
    let seed = startSeed
    for (let i = start; i < Math.min(start + count, this.COURTYARD_TREES.length); i++) {
      const [x, z] = this.COURTYARD_TREES[i]
      this.genshinTree(x, z, seed++)
    }
    // 當最後一批廣場樹木建構完成時，啟動 WebGPU Compute 櫻花飄落花瓣粒子系統
    if (!this.gpuSakura && start + count >= this.COURTYARD_TREES.length) {
      const sakuraCenters: [number, number][] = []
      this.COURTYARD_TREES.forEach(([tx, tz], idx) => {
        if ((10 + idx) % 3 === 1) sakuraCenters.push([tx, tz])
      })
      this.gpuSakura = createSakuraPetalComputeSystem(sakuraCenters, 420)
      this.c.scene.add(this.gpuSakura.points)
    }
  }

  private addPlantingBenches(): void {
    for (const [x, z, a] of [[-6.4, 18, 0], [6.4, 18, 0], [-19, 36, Math.PI / 2], [19, 30, Math.PI / 2]] as const) {
      this.bench(x, z, a)
    }
  }

  /**
   * 原神璃月風格玉京台雕花石燈台（Genshin Impact Liyue Sculpted Stone Garden Lantern）
   * 1. 多階六角蓮華雕刻石基座（青石基座＋仰覆蓮瓣承座）
   * 2. 圓潤束腰雕花中柱
   * 3. 六角鏤空石窗火袋＋透光暖紙窗＋內置金焰靈心
   * 4. 飛簷翹角六角石頂（笠石）＋頂部葫蘆寶珠石雕
   * 5. 灑落步道溫暖金黃神光
   */
  private stoneLantern(x: number, z: number): void {
    const stone = this.c.mat('#a29a88', 0.9)
    const darkStone = this.c.mat('#6b655a', 0.85)
    const goldAcc = this.c.mat(PAL.gold, 0.45, 0.25)
    const g = new THREE.Group()
    g.position.set(x, 0, z)

    // Merge stone parts: base2, shaft1, shaft2, midTray, roof
    const stoneGeoms: THREE.BufferGeometry[] = []
    const b2 = new THREE.CylinderGeometry(0.38, 0.45, 0.22, 6); b2.translate(0, 0.25, 0); stoneGeoms.push(b2)
    const s1 = new THREE.CylinderGeometry(0.16, 0.22, 0.5, 6); s1.translate(0, 0.6, 0); stoneGeoms.push(s1)
    const s2 = new THREE.CylinderGeometry(0.18, 0.22, 0.35, 6); s2.translate(0, 1.12, 0); stoneGeoms.push(s2)
    const tray = new THREE.CylinderGeometry(0.48, 0.32, 0.14, 6); tray.translate(0, 1.34, 0); stoneGeoms.push(tray)
    const roof = new THREE.CylinderGeometry(0.16, 0.62, 0.26, 6); roof.translate(0, 1.92, 0); stoneGeoms.push(roof)
    const mergedStone = BufferGeometryUtils.mergeGeometries(stoneGeoms, false)
    for (const bg of stoneGeoms) bg.dispose()
    g.add(new THREE.Mesh(mergedStone, stone))

    // Merge darkStone parts: base1, shaftRing, 6 window posts
    const darkGeoms: THREE.BufferGeometry[] = []
    const b1 = new THREE.CylinderGeometry(0.48, 0.54, 0.16, 6); b1.translate(0, 0.08, 0); darkGeoms.push(b1)
    const sRing = new THREE.CylinderGeometry(0.24, 0.18, 0.14, 6); sRing.translate(0, 0.9, 0); darkGeoms.push(sRing)
    const basePost = new THREE.CylinderGeometry(0.038, 0.038, 0.4, 4)
    for (let i = 0; i < 6; i++) {
      const ang = (i * Math.PI) / 3
      const postG = basePost.clone()
      postG.translate(Math.cos(ang) * 0.35, 1.6, Math.sin(ang) * 0.35)
      darkGeoms.push(postG)
    }
    basePost.dispose()
    const mergedDark = BufferGeometryUtils.mergeGeometries(darkGeoms, false)
    for (const dg of darkGeoms) dg.dispose()
    g.add(new THREE.Mesh(mergedDark, darkStone))

    // Window core + 暖黃柔光光輪
    const lightMat = this.c.mat('#fff0b3', 0.25)
    lightMat.emissive.set('#ffa838')
    lightMat.emissiveIntensity = 1.35
    this.lanternMats.push(lightMat)
    const windowCore = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.38, 6), lightMat)
    windowCore.position.y = 1.6
    g.add(windowCore)

    const halo = createLanternWarmHaloSprite(1.42, 0.54)
    halo.position.y = 1.62
    g.add(halo)

    // Flame
    const flameMat = this.c.mat('#ffffff', 0.1)
    flameMat.emissive.set('#ff8a00')
    flameMat.emissiveIntensity = 1.6
    const flame = new THREE.Mesh(new THREE.DodecahedronGeometry(0.12), flameMat)
    flame.position.y = 1.6
    g.add(flame)

    // Finial
    const finial = new THREE.Mesh(new THREE.DodecahedronGeometry(0.11), goldAcc)
    finial.position.y = 2.13
    g.add(finial)

    // PointLight
    const key = `lantern_${x.toFixed(1)}_${z.toFixed(1)}`
    if (!this.prewarmedLights.has(key)) {
      const groundLight = new THREE.PointLight('#ffc060', 1.45, 10.5, 1.8)
      groundLight.position.y = 1.6
      g.add(groundLight)
      if (x < -25) {
        groundLight.userData.origIntensity = 1.45
        groundLight.intensity = 0
        groundLight.visible = true
        this.trailLanternLights.push(groundLight)
      }
    }

    this.add(g, false)
    this.c.physics.addStaticCylinder(new THREE.Vector3(x, 0.9, z), 0.48, 1.8)
  }

  /**
   * 原神風格唯美仙境神木（Genshin Impact Anime Cel-shaded Stylized Tree）
   * 1. 遒勁自然曲折的動漫風樹幹與自然地景盤根（捨棄生硬幾何花盆與底座）
   * 2. 多層次雲團簇狀蓬鬆樹冠（璃月金秋銀杏／稻妻緋櫻仙木／璃月翡翠仙松）
   * 3. 唯美下垂枝葉飄帶與仙氣微光氛圍
   */
  private genshinTree(x: number, z: number, seed: number): void {
    const tree = new THREE.Group()
    tree.position.set(x, 0, z)

    // 隨機角度與微幅姿態變異
    const rotY = (seed * 1.37) % (Math.PI * 2)
    tree.rotation.y = rotY

    // 微幅體積尺度自然隨機性
    const s = 0.92 + ((seed * 7) % 5) * 0.05
    tree.scale.set(s, s, s)

    // 1. 自然草苔地景盤根（Natural Mossy Root Base）
    const mossMat = this.c.mat('#445b3d', 0.9)
    const rootBase = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.1, 0.16, 8), mossMat)
    rootBase.position.y = 0.08
    tree.add(rootBase)

    // 伴生自然青石（Stylized accent moss stone）
    const stoneMat = this.c.mat('#7d7568', 0.88)
    const stone1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), stoneMat)
    stone1.position.set(0.65, 0.15, 0.4)
    stone1.scale.set(1.2, 0.6, 0.9)
    tree.add(stone1)

    // 2. 遒勁自然多段曲折樹幹（粗糙木紋起伏材質）- Merged into 1 geometry
    const barkMat = createRoughBarkMaterial('#553723')
    const trunkGeoms: THREE.BufferGeometry[] = []

    const t1 = new THREE.CylinderGeometry(0.26, 0.38, 1.3, 8)
    t1.rotateZ(0.08)
    t1.translate(0, 0.68, 0)
    trunkGeoms.push(t1)

    const t2 = new THREE.CylinderGeometry(0.2, 0.26, 1.2, 8)
    t2.rotateZ(-0.14)
    t2.rotateX(0.06)
    t2.translate(0.08, 1.75, 0.04)
    trunkGeoms.push(t2)

    const bA = new THREE.CylinderGeometry(0.12, 0.18, 1.1, 7)
    bA.rotateZ(0.65)
    bA.rotateX(-0.15)
    bA.translate(-0.35, 2.45, 0.12)
    trunkGeoms.push(bA)

    const bB = new THREE.CylinderGeometry(0.11, 0.17, 1.2, 7)
    bB.rotateZ(-0.5)
    bB.rotateX(0.18)
    bB.translate(0.32, 2.55, -0.1)
    trunkGeoms.push(bB)

    const mergedTrunk = BufferGeometryUtils.mergeGeometries(trunkGeoms, false)
    for (const tg of trunkGeoms) tg.dispose()
    const trunkMesh = new THREE.Mesh(mergedTrunk, barkMat)
    trunkMesh.castShadow = true
    tree.add(trunkMesh)

    // 3. 原神風格雲團簇狀蓬鬆樹冠（Anime Cel-shaded Cloud Foliage Clumps）
    const type = seed % 3
    let colDeep: string, colMid: string, colHigh: string, colBright: string
    let emDeep: string, emMid: string, emHigh: string, emBright: string

    if (type === 0) {
      colDeep = '#b06500'; colMid = '#e59500'; colHigh = '#f7c844'; colBright = '#ffe680'
      emDeep = '#452200'; emMid = '#552f00'; emHigh = '#663c00'; emBright = '#805500'
    } else if (type === 1) {
      colDeep = '#75243e'; colMid = '#ba3d62'; colHigh = '#f27c9e'; colBright = '#fed2df'
      emDeep = '#3d0d1b'; emMid = '#5c192d'; emHigh = '#78263d'; emBright = '#943851'
    } else {
      colDeep = '#18452c'; colMid = '#337b4f'; colHigh = '#5db777'; colBright = '#96e0a9'
      emDeep = '#0a2113'; emMid = '#12331f'; emHigh = '#1a482b'; emBright = '#225d37'
    }

    const matDeep = createSwayFoliageMaterial(colDeep, emDeep, 0.22, 0.62, 0.075, 1.8)
    const matMid = createSwayFoliageMaterial(colMid, emMid, 0.25, 0.56, 0.095, 1.8)
    const matHigh = createSwayFoliageMaterial(colHigh, emHigh, 0.28, 0.50, 0.115, 1.8)
    const matBright = createSwayFoliageMaterial(colBright, emBright, 0.32, 0.46, 0.130, 1.8)

    const clusters: { pos: [number, number, number]; scale: [number, number, number]; mat: THREE.Material }[] = [
      { pos: [-0.6, 2.5, 0.2], scale: [0.95, 0.65, 0.95], mat: matDeep },
      { pos: [0.55, 2.6, -0.2], scale: [1.0, 0.68, 1.0], mat: matDeep },
      { pos: [-0.75, 3.1, 0.15], scale: [1.3, 0.82, 1.25], mat: matMid },
      { pos: [0.7, 3.25, -0.1], scale: [1.35, 0.85, 1.3], mat: matMid },
      { pos: [0.0, 3.2, 0.5], scale: [1.1, 0.75, 1.15], mat: matMid },
      { pos: [0.08, 3.8, 0.0], scale: [1.45, 0.95, 1.45], mat: matHigh },
      { pos: [0.12, 4.35, -0.05], scale: [1.0, 0.72, 1.0], mat: matBright },
    ]

    clusters.forEach((c, idx) => {
      const geo = createFacetedFoliageGeo(1.0, seed * 11 + idx * 7, 1)
      const puff = new THREE.Mesh(geo, c.mat)
      puff.position.set(...c.pos)
      puff.scale.set(...c.scale)
      puff.castShadow = false
      puff.receiveShadow = true
      tree.add(puff)
    })

    // 4. 飄逸下垂柔美枝梢葉團（Drooping anime foliage accents）- Merged
    const dropGeoms: THREE.BufferGeometry[] = []
    const baseDrop = new THREE.ConeGeometry(0.26, 0.65, 5)
    baseDrop.rotateX(Math.PI)
    baseDrop.scale(1.0, 1.0, 0.6)

    for (const [dx, dy, dz] of [[-1.2, 2.6, 0.3], [1.1, 2.7, -0.3], [-0.2, 2.8, 0.9], [0.3, 2.7, -0.9]]) {
      const dg = baseDrop.clone()
      dg.translate(dx, dy, dz)
      dropGeoms.push(dg)
    }
    baseDrop.dispose()
    const mergedDrops = BufferGeometryUtils.mergeGeometries(dropGeoms, false)
    for (const dg of dropGeoms) dg.dispose()
    tree.add(new THREE.Mesh(mergedDrops, matMid))

    this.add(tree, false)
    this.c.physics.addStaticCylinder(new THREE.Vector3(x, 1.5, z), 0.45, 3.0)
  }

  private bench(x: number, z: number, angle: number): void {
    const stone = this.c.mat('#a9a08e', 0.93)
    const g = new THREE.Group()
    g.position.set(x, 0, z)
    g.rotation.y = angle
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.14, 0.55), stone)
    seat.position.y = 0.46
    g.add(seat)
    for (const dx of [-0.7, 0.7]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.4, 0.45), stone)
      leg.position.set(dx, 0.2, 0)
      g.add(leg)
    }
    this.add(g)
    this.c.physics.addStaticBox(new THREE.Vector3(x, 0.3, z), new THREE.Vector3(1.9, 0.6, 0.55), angle ? rotY(angle) : undefined)
  }

  /**
   * 朝聖林蔭小徑與昇龍觀音漢白玉八角大平台：
   * 1. 西側月亮門／聖境牌坊（【昇龍聖境】石牌坊，帶琉璃飛簷與朱漆門柱、抱鼓石）
   * 2. 朝聖石板小徑（寬 4.2m、長約 24.4m，以正常移速約步行 5 秒，鋪設青石板與路緣石，配備實體地面碰撞）
   * 3. 小徑兩側雙排鬱鬱青松（10 株茂密松柏樹）與古樸石燈籠（夜間柔和暖光）
   * 4. 昇龍觀音漢白玉八角大平台（半徑 14m，雙層須彌台基、漢白玉雕花欄杆、蓮花望柱、四方天燈塔、御路丹陛石踏步）
   */
  private addSacredTrailEssential(): void {
    const gateX = -(SITE.halfX - 0.4) // -29.6
    const gateZ = 31.0
    const gold = this.c.mat(PAL.gold, 0.45, 0.28)
    const vermilion = this.c.mat(PAL.red, 0.76)
    const marble = this.c.mat('#dfd8cc', 0.9)
    const paving = this.c.mat(PAL.paving, 0.94)

    // 1. 西側月亮門牌坊本體結構與立柱碰撞
    for (const dz of [-2.2, 2.2]) {
      const pz = gateZ + dz
      this.pillar(gateX, pz, 4.8, 0.32, true)
      const drumBase = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.4, 0.8), this.c.mat('#9c9180', 0.95))
      drumBase.position.set(gateX, 0.2, pz)
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 16), this.c.mat('#aba08f', 0.9))
      drum.rotation.z = Math.PI / 2
      drum.position.set(gateX, 0.48, pz)
      this.add(drumBase)
      this.add(drum)
    }
    this.box(0.7, 0.55, 4.8, vermilion, gateX, 4.3, gateZ)
    this.box(0.85, 0.2, 4.95, gold, gateX, 4.0, gateZ)
    const archRoof = this.c.roof(2.4, 5.5, 4.55, 5.65)
    archRoof.position.set(gateX, 0, gateZ)
    this.add(archRoof, true)

    // 2. 朝聖石板小徑實體地面物理碰撞（厚度 0.8m，頂面 y = -0.02）
    const trailStartX = gateX // -29.6
    const trailEndX = -54.0
    const trailLen = trailStartX - trailEndX // 24.4
    const trailMidX = (trailStartX + trailEndX) / 2 // -41.8
    const trailW = 4.2
    this.box(trailLen, 0.8, trailW, paving, trailMidX, -0.42, gateZ, true)

    // 3. 昇龍觀音漢白玉八角大平台主體實體物理碰撞與階梯碰撞
    const platX = -68.0
    const platZ = 31.0
    const platR = 14.0
    const platTop = 0.545
    const floorH = 1.0
    const floorCenterY = platTop - floorH / 2
    this.c.physics.addStaticCylinder(new THREE.Vector3(platX, floorCenterY, platZ), platR, floorH)
    this.c.physics.addStaticBox(new THREE.Vector3(-53.7, 0.18 - floorH / 2, platZ), new THREE.Vector3(1.6, floorH, 4.8))
    this.c.physics.addStaticBox(new THREE.Vector3(-54.7, 0.36 - floorH / 2, platZ), new THREE.Vector3(1.4, floorH, 4.8))

    // 平台主體基座
    this.platGroup = new THREE.Group()
    this.platGroup.position.set(platX, 0, platZ)

    const baseTier1 = new THREE.Mesh(new THREE.CylinderGeometry(platR, platR + 0.4, 0.35, 32), marble)
    baseTier1.position.y = 0.175
    baseTier1.castShadow = true
    baseTier1.receiveShadow = true
    this.platGroup.add(baseTier1)

    const baseTier2 = new THREE.Mesh(new THREE.CylinderGeometry(platR - 0.4, platR - 0.2, 0.25, 32), this.c.mat('#eee8dc', 0.94))
    baseTier2.position.y = 0.42
    baseTier2.castShadow = true
    baseTier2.receiveShadow = true
    this.platGroup.add(baseTier2)

    this.add(this.platGroup)
  }

  private addSacredTrailRoadDecor(): void {
    const gateX = -(SITE.halfX - 0.4) // -29.6
    const gateZ = 31.0
    const stone = this.c.mat('#8e8474', 0.92)

    // 牌匾與宮燈
    const plaqueEast = new THREE.Mesh(
      new THREE.PlaneGeometry(2.8, 0.65),
      this.c.text('昇 龍 聖 境', '#f4d588', '#2e1910')
    )
    plaqueEast.rotation.y = Math.PI / 2
    plaqueEast.position.set(gateX + 0.38, 4.3, gateZ)
    this.c.scene.add(plaqueEast)

    const plaqueWest = new THREE.Mesh(
      new THREE.PlaneGeometry(2.8, 0.65),
      this.c.text('紫 氣 東 來', '#f4d588', '#2e1910')
    )
    plaqueWest.rotation.y = -Math.PI / 2
    plaqueWest.position.set(gateX - 0.38, 4.3, gateZ)
    this.c.scene.add(plaqueWest)

    for (const dz of [-1.5, 1.5]) {
      this.lantern(gateX, 3.85, gateZ + dz, 0.32)
    }

    // 小徑路面與花崗岩路緣石
    const trailStartX = gateX
    const trailEndX = -54.0
    const trailLen = trailStartX - trailEndX
    const trailMidX = (trailStartX + trailEndX) / 2

    const roadSurface = new THREE.Mesh(new THREE.BoxGeometry(trailLen, 0.04, 3.2), this.c.mat(PAL.road, 0.92))
    roadSurface.position.set(trailMidX, 0.02, gateZ)
    roadSurface.receiveShadow = true
    this.c.scene.add(roadSurface)

    for (const side of [-1, 1]) {
      const curbZ = gateZ + side * 1.85
      const curb = new THREE.Mesh(new THREE.BoxGeometry(trailLen, 0.1, 0.26), stone)
      curb.position.set(trailMidX, 0.05, curbZ)
      curb.receiveShadow = true
      this.c.scene.add(curb)
    }

    const lineMat = this.c.mat(PAL.roadLine, 0.88)
    const stripBox = new THREE.BoxGeometry(0.18, 0.025, 3.1)
    const stripGeoms: THREE.BufferGeometry[] = []
    for (let x = trailStartX - 2.0; x > trailEndX + 1.0; x -= 2.6) {
      const g = stripBox.clone()
      g.translate(x, 0.045, gateZ)
      stripGeoms.push(g)
    }
    stripBox.dispose()
    if (stripGeoms.length > 0) {
      const mergedStrips = BufferGeometryUtils.mergeGeometries(stripGeoms, false)
      for (const g of stripGeoms) g.dispose()
      const stripMesh = new THREE.Mesh(mergedStrips, lineMat)
      this.c.scene.add(stripMesh)
    }
  }

  private readonly TRAIL_TREE_XS = [-33.5, -38.5, -43.5, -48.5, -53.0] as const

  private addSacredTrailTreesBatch(start: number, count: number): void {
    const gateZ = 31.0
    for (let i = start; i < Math.min(start + count, this.TRAIL_TREE_XS.length); i++) {
      const x = this.TRAIL_TREE_XS[i]
      const seed = i * 2 + 1
      this.genshinTree(x, gateZ + 3.6, seed)
      this.genshinTree(x, gateZ - 3.6, seed + 1)
    }
  }

  private addSacredTrailLanterns(): void {
    const gateZ = 31.0
    for (const x of [-36.0, -46.0]) {
      this.stoneLantern(x, gateZ + 2.5)
      this.stoneLantern(x, gateZ - 2.5)
    }
  }

  private addSacredPlatformSteps(): void {
    if (!this.platGroup) return
    const platR = 14.0
    const gold = this.c.mat(PAL.gold, 0.45, 0.28)
    const marble = this.c.mat('#dfd8cc', 0.9)
    const stone = this.c.mat('#8e8474', 0.92)

    // 朝聖階梯與丹陛雕石
    const stepsGroup = new THREE.Group()
    stepsGroup.position.set(platR - 0.3, 0, 0)
    const step1 = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.18, 4.6), stone)
    step1.position.set(0.6, 0.09, 0)
    const step2 = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.18, 4.6), marble)
    step2.position.set(-0.2, 0.27, 0)
    const danbi = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.04, 1.8), gold)
    danbi.position.set(0.2, 0.28, 0)
    danbi.rotation.z = -0.1
    stepsGroup.add(step1, step2, danbi)
    this.platGroup.add(stepsGroup)
  }

  private addSacredPlatformRailingsBatch(start: number, count: number): void {
    if (!this.platGroup) return
    const platX = -68.0
    const platZ = 31.0
    const platR = 14.0
    const marble = this.c.mat('#dfd8cc', 0.9)
    const postCount = 28
    const marbleRailGeoms: THREE.BufferGeometry[] = []
    const budGeoms: THREE.BufferGeometry[] = []

    const boxPostGeo = new THREE.BoxGeometry(0.24, 0.75, 0.24)
    const sphereBudGeo = new THREE.SphereGeometry(0.12, 10, 8)
    const boxPanelGeo = new THREE.BoxGeometry(2.6, 0.42, 0.1)

    for (let i = start; i < Math.min(start + count, postCount); i++) {
      const a = (i / postCount) * Math.PI * 2
      if (Math.abs(a) < 0.28 || Math.abs(a - Math.PI * 2) < 0.28) continue
      const px = Math.cos(a) * (platR - 0.6)
      const pz = Math.sin(a) * (platR - 0.6)

      const pG = boxPostGeo.clone()
      pG.translate(px, 0.85, pz)
      marbleRailGeoms.push(pG)

      const bG = sphereBudGeo.clone()
      bG.translate(px, 1.28, pz)
      budGeoms.push(bG)

      const panG = boxPanelGeo.clone()
      panG.rotateY(a + Math.PI / 2)
      panG.translate(px, 0.75, pz)
      marbleRailGeoms.push(panG)

      this.c.physics.addStaticBox(new THREE.Vector3(platX + px, 0.545 + 0.45, platZ + pz), new THREE.Vector3(0.24, 0.9, 2.7), rotY(a + Math.PI / 2))
    }
    boxPostGeo.dispose()
    sphereBudGeo.dispose()
    boxPanelGeo.dispose()

    if (marbleRailGeoms.length > 0) {
      const mergedMarble = BufferGeometryUtils.mergeGeometries(marbleRailGeoms, false)
      for (const mg of marbleRailGeoms) mg.dispose()
      this.platGroup.add(new THREE.Mesh(mergedMarble, marble))
    }
    if (budGeoms.length > 0) {
      const mergedBud = BufferGeometryUtils.mergeGeometries(budGeoms, false)
      for (const bg of budGeoms) bg.dispose()
      this.platGroup.add(new THREE.Mesh(mergedBud, this.c.mat('#faf6ee', 0.8)))
    }
  }

  private addSacredPlatformLampTowers(): void {
    if (!this.platGroup) return
    const platX = -68.0
    const platZ = 31.0
    const gold = this.c.mat(PAL.gold, 0.45, 0.28)
    const stone = this.c.mat('#8e8474', 0.92)

    for (const [dx, dz] of [[-8.8, -8.8], [-8.8, 8.8], [7.5, -8.8], [7.5, 8.8]]) {
      const lampTower = new THREE.Group()
      lampTower.position.set(dx, 0.54, dz)

      const lampBase1 = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.92, 0.22, 8), stone)
      lampBase1.position.y = 0.11
      const lampBase2 = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.74, 0.26, 8), stone)
      lampBase2.position.y = 0.35
      const lampPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 1.5, 8), stone)
      lampPillar.position.y = 1.23
      const lampTray = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.42, 0.16, 8), stone)
      lampTray.position.y = 2.06

      const lampCoreMat = this.c.mat('#ffe48a', 0.3)
      lampCoreMat.emissive.set('#ff9e28')
      lampCoreMat.emissiveIntensity = 0.95
      this.lanternMats.push(lampCoreMat)
      const lampCore = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.58, 8), lampCoreMat)
      lampCore.position.y = 2.43

      for (let i = 0; i < 8; i++) {
        const ang = (i * Math.PI) / 4
        const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.62, 4), stone)
        strut.position.set(Math.cos(ang) * 0.48, 2.43, Math.sin(ang) * 0.48)
        lampTower.add(strut)
      }

      const lampRoof = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.88, 0.32, 8), this.c.mat(PAL.wallCap, 0.75))
      lampRoof.position.y = 2.88
      const lampGourd = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 8), gold)
      lampGourd.position.y = 3.16
      const lampSpire = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.26, 8), gold)
      lampSpire.position.y = 3.36

      const key = `plat_lamp_${dx}_${dz}`
      const prewarmed = this.prewarmedLights.get(key)
      if (prewarmed) {
        prewarmed.position.set(platX + dx, 2.99, platZ + dz)
      } else {
        const lampLight = new THREE.PointLight('#ffda7a', 1.2, 14, 1.8)
        lampLight.position.set(0, 2.45, 0)
        lampLight.userData.origIntensity = 1.2
        lampLight.intensity = 0
        lampLight.visible = true
        this.sacredPlatformLights.push(lampLight)
        lampTower.add(lampLight)
      }

      lampTower.add(lampBase1, lampBase2, lampPillar, lampTray, lampCore, lampRoof, lampGourd, lampSpire)
      this.platGroup.add(lampTower)

      this.c.physics.addStaticCylinder(new THREE.Vector3(platX + dx, 1.5, platZ + dz), 0.7, 3.2)
    }
  }

  private skyLanternTexture(frontText: string, backText: string): THREE.CanvasTexture {
    const cv = document.createElement('canvas')
    cv.width = 512
    cv.height = 512
    const ctx = cv.getContext('2d')!

    // Auspicious glowing gradient for Chinese sky lantern envelope
    const grad = ctx.createLinearGradient(0, 0, 0, 512)
    grad.addColorStop(0, '#e54326')   // Auspicious cinnabar red at top
    grad.addColorStop(0.3, '#ff7d38')  // Vibrant glowing warm coral
    grad.addColorStop(0.7, '#ffad54')  // Radiant amber
    grad.addColorStop(1, '#ffc778')    // Bright golden rice paper base
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 512, 512)

    // Paper fiber texture / subtle noise
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)'
    for (let i = 0; i < 300; i++) {
      const rx = Math.random() * 512
      const ry = Math.random() * 512
      ctx.fillRect(rx, ry, Math.random() * 4 + 1, 2)
    }

    // Golden border frames for each of the 4 quadrants
    ctx.strokeStyle = 'rgba(255, 235, 160, 0.65)'
    ctx.lineWidth = 3
    for (let k = 0; k < 4; k++) {
      const x0 = k * 128 + 6
      ctx.strokeRect(x0, 24, 116, 464)
    }

    // Draw 4 vertical calligraphy columns
    const texts = [frontText, '風調雨順', backText, '國泰民安']
    ctx.fillStyle = '#3a1005'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = 'bold 34px "Noto Serif TC", "KaiTi", "Songti TC", "PingFang TC", serif'

    texts.forEach((txt, col) => {
      const cx = col * 128 + 64
      const chars = txt.split('')
      const startY = 256 - (chars.length - 1) * 36
      chars.forEach((char, idx) => {
        ctx.fillText(char, cx, startY + idx * 72)
      })
    })

    const tex = new THREE.CanvasTexture(cv)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.wrapS = THREE.RepeatWrapping
    tex.wrapT = THREE.ClampToEdgeWrapping
    return tex
  }

  private radialGlowTexture(): THREE.CanvasTexture {
    const cv = document.createElement('canvas')
    cv.width = 128
    cv.height = 128
    const ctx = cv.getContext('2d')!
    const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    grad.addColorStop(0, 'rgba(255, 165, 60, 0.95)')
    grad.addColorStop(0.35, 'rgba(255, 120, 30, 0.6)')
    grad.addColorStop(0.7, 'rgba(220, 70, 15, 0.2)')
    grad.addColorStop(1, 'rgba(200, 50, 10, 0)')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 128, 128)
    const tex = new THREE.CanvasTexture(cv)
    return tex
  }

  private createSkyLanternModel(frontText: string, backText: string, lightKey?: string): {
    group: THREE.Group
    paperMesh: THREE.Mesh
    paperMat: THREE.MeshStandardMaterial
    flameMesh: THREE.Mesh
    pointLight: THREE.PointLight
  } {
    const group = new THREE.Group()
    group.scale.setScalar(SKY_LANTERN_SCALE)

    // 1. Eight-sided octagonal envelope
    const geom = new THREE.CylinderGeometry(0.32, 0.22, 0.74, 8, 1, false)
    const tex = this.skyLanternTexture(frontText, backText)
    const paperMat = new THREE.MeshStandardMaterial({
      map: tex,
      emissive: '#ff7324',
      emissiveMap: tex,
      emissiveIntensity: 0.35,
      roughness: 0.88,
      metalness: 0.02,
      side: THREE.DoubleSide,
    })
    const paperMesh = new THREE.Mesh(geom, paperMat)
    paperMesh.castShadow = false
    group.add(paperMesh)

    // 2. Domed roof cap with golden pinnacle bead
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.32, 0.12, 8), this.c.mat('#b83a2a', 0.82))
    cap.position.y = 0.42
    const goldFinial = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), this.c.mat(PAL.gold, 0.4, 0.3))
    goldFinial.position.y = 0.50
    group.add(cap, goldFinial)

    // 3. Bamboo base ring & cross-wire brace
    const bambooMat = this.c.mat('#68472c', 0.8)
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.016, 6, 16), bambooMat)
    rim.rotation.x = Math.PI / 2
    rim.position.y = -0.37
    const wire1 = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.44, 4), bambooMat)
    wire1.rotation.z = Math.PI / 2
    wire1.position.y = -0.37
    const wire2 = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.44, 4), bambooMat)
    wire2.rotation.x = Math.PI / 2
    wire2.position.y = -0.37
    group.add(rim, wire1, wire2)

    // 4. Central fuel cake & glowing flame
    const fuel = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.025, 8), this.c.mat('#e2d3be', 0.8))
    fuel.position.y = -0.35
    const flameMat = new THREE.MeshBasicMaterial({ color: '#fffb9e' })
    const flameMesh = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.15, 8), flameMat)
    flameMesh.position.y = -0.28
    group.add(fuel, flameMesh)

    // 5. Dynamic PointLight inside the lantern (reused from prewarmed to keep scene light count static)
    const prewarmed = lightKey ? this.prewarmedLights.get(lightKey) : undefined
    let pointLight: THREE.PointLight
    if (prewarmed) {
      pointLight = prewarmed
    } else {
      pointLight = new THREE.PointLight('#ff9436', 0.2, 8.5, 2.0)
      pointLight.position.set(0, -0.15, 0)
      group.add(pointLight)
    }

    return { group, paperMesh, paperMat, flameMesh, pointLight }
  }

  private createCourtyardChibi(spec: {
    x: number
    z: number
    heading: number
    robe: string
    sash: string
    hair: string
    hairStyle: 'bun' | 'braids' | 'topknot'
  }): CourtyardChibiActor {
    const skinMat = this.c.mat('#fde6d4', 0.92, 0.01)
    const robeMat = this.c.mat(spec.robe, 0.92, 0.01)
    const sashMat = this.c.mat(spec.sash, 0.9, 0.01)
    const hairMat = this.c.mat(spec.hair, 0.92, 0.01)
    const shoeMat = this.c.mat('#4b3427', 0.9, 0.01)
    const blushMat = this.c.mat('#fca5a5', 0.95, 0.01)
    const eyeMat = this.c.mat('#241611', 0.8, 0.05)

    const group = new THREE.Group()
    group.position.set(spec.x, 0, spec.z)
    group.rotation.y = spec.heading

    // Standing legs & cute rounded shoes
    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.22, 10), sashMat)
      leg.position.set(side * 0.09, 0.11, 0)
      const shoe = new THREE.Mesh(new THREE.SphereGeometry(0.078, 10, 8), shoeMat)
      shoe.scale.set(0.95, 0.8, 1.25)
      shoe.position.set(side * 0.09, 0.06, 0.03)
      group.add(leg, shoe)
    }

    // Torso
    const torso = new THREE.Group()
    torso.position.set(0, 0.22, 0)
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.27, 0.42, 14), robeMat)
    body.position.y = 0.21
    const sashRing = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.03, 6, 16), sashMat)
    sashRing.rotation.x = Math.PI / 2
    sashRing.position.y = 0.18
    torso.add(body, sashRing)

    // Head
    const head = new THREE.Group()
    head.position.set(0, 0.42, 0)
    const face = new THREE.Mesh(new THREE.SphereGeometry(0.20, 14, 12), skinMat)
    face.position.y = 0.16
    head.add(face)

    // Cute blushing cheeks & eyes
    for (const side of [-1, 1]) {
      const blush = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), blushMat)
      blush.position.set(side * 0.11, 0.13, 0.15)
      head.add(blush)

      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 6), eyeMat)
      eye.scale.set(0.7, 1.1, 0.7)
      eye.position.set(side * 0.065, 0.18, 0.175)
      head.add(eye)
    }

    // Hair & hairstyle
    const hairBase = new THREE.Mesh(new THREE.SphereGeometry(0.212, 14, 12), hairMat)
    hairBase.position.y = 0.17
    head.add(hairBase)

    if (spec.hairStyle === 'bun') {
      for (const side of [-1, 1]) {
        const bun = new THREE.Mesh(new THREE.SphereGeometry(0.082, 10, 8), hairMat)
        bun.position.set(side * 0.14, 0.35, -0.02)
        const ribbon = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.018, 6, 12), sashMat)
        ribbon.rotation.x = Math.PI / 2
        ribbon.position.set(side * 0.14, 0.29, -0.02)
        head.add(bun, ribbon)
      }
    } else if (spec.hairStyle === 'topknot') {
      const topknot = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), hairMat)
      topknot.position.set(0, 0.38, -0.02)
      const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.28, 6), this.c.mat(PAL.gold, 0.4, 0.3))
      pin.rotation.z = Math.PI / 2
      pin.position.set(0, 0.37, -0.02)
      head.add(topknot, pin)
    } else {
      for (const side of [-1, 1]) {
        const braid = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.025, 0.26, 8), hairMat)
        braid.position.set(side * 0.17, 0.10, -0.04)
        braid.rotation.z = side * 0.2
        head.add(braid)
      }
    }
    torso.add(head)

    // Arms and hands
    const arms = new THREE.Group()
    arms.position.set(0, 0.34, 0)
    const hands = new THREE.Group()

    for (const side of [-1, 1]) {
      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.095, 0.24, 10), robeMat)
      sleeve.position.set(side * 0.16, 0.02, 0.08)
      sleeve.rotation.set(0.85, 0, -side * 0.45)
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), skinMat)
      hand.position.set(side * 0.08, 0.10, 0.22)
      arms.add(sleeve)
      hands.add(hand)
    }
    arms.add(hands)
    torso.add(arms)
    group.add(torso)

    this.add(group)
    return { group, torso, head, arms, hands }
  }

  private addSkyLanterns(): void {
    const glowTex = this.radialGlowTexture()

    // 1. Group 1: NPC Couple holding lantern at (-15.2, 0, 24.2) beside the pavilion
    {
      const origin = new THREE.Vector3(-15.2, 0, 24.2)
      const model = this.createSkyLanternModel('天心賜福', '所求如願', 'sky_lantern_couple')
      const lanternOriginY = skyLanternMountedY(0.95)
      model.group.position.set(origin.x, lanternOriginY, origin.z)
      model.pointLight.position.set(origin.x, lanternOriginY - 0.15, origin.z)
      this.add(model.group)

      const glowMat = new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, opacity: 0, depthWrite: false })
      const groundGlow = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 5.4), glowMat)
      groundGlow.rotation.x = -Math.PI / 2
      groundGlow.position.set(origin.x, 0.035, origin.z)
      this.c.scene.add(groundGlow)

      const actor1 = this.createCourtyardChibi({
        x: origin.x - 0.42,
        z: origin.z,
        heading: 0.35,
        robe: '#f09d88',
        sash: '#fbf5ec',
        hair: '#3e281e',
        hairStyle: 'bun',
      })
      const actor2 = this.createCourtyardChibi({
        x: origin.x + 0.42,
        z: origin.z,
        heading: -0.35,
        robe: '#7ea894',
        sash: '#486a58',
        hair: '#2a1d17',
        hairStyle: 'topknot',
      })

      this.skyLanternGroups.push({
        id: 'npc-couple',
        originPos: origin,
        lanternGroup: model.group,
        lanternMesh: model.paperMesh,
        paperMat: model.paperMat,
        flameMesh: model.flameMesh,
        pointLight: model.pointLight,
        groundGlow,
        groundGlowMat: glowMat,
        actors: [actor1, actor2],
        state: 'holding',
        timer: 5.0,
        lanternY: lanternOriginY,
        lanternOriginY,
        targetY: 36.0,
        drift: { x: 0.16, z: -0.14 },
      })
    }

    // 2. Group 2: NPC Devotee holding lantern at (-9.8, 0, 23.0) beside the pavilion
    {
      const origin = new THREE.Vector3(-9.8, 0, 23.0)
      const model = this.createSkyLanternModel('萬事如意', '平安喜樂', 'sky_lantern_single')
      const lanternOriginY = skyLanternMountedY(0.95)
      const lanternY = skyLanternMountedY(6.5)
      model.group.position.set(origin.x, lanternY, origin.z)
      model.pointLight.position.set(origin.x, lanternY - 0.15, origin.z)
      this.add(model.group)

      const glowMat = new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, opacity: 0, depthWrite: false })
      const groundGlow = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 5.2), glowMat)
      groundGlow.rotation.x = -Math.PI / 2
      groundGlow.position.set(origin.x, 0.035, origin.z)
      this.c.scene.add(groundGlow)

      const actor3 = this.createCourtyardChibi({
        x: origin.x,
        z: origin.z - 0.40,
        heading: 0,
        robe: '#f5bf76',
        sash: '#8e3d4d',
        hair: '#2b1b16',
        hairStyle: 'braids',
      })

      this.skyLanternGroups.push({
        id: 'npc-devotee',
        originPos: origin,
        lanternGroup: model.group,
        lanternMesh: model.paperMesh,
        paperMat: model.paperMat,
        flameMesh: model.flameMesh,
        pointLight: model.pointLight,
        groundGlow,
        groundGlowMat: glowMat,
        actors: [actor3],
        state: 'ascending',
        timer: 14.0,
        lanternY,
        lanternOriginY,
        targetY: 36.0,
        drift: { x: 0.12, z: 0.18 },
      })
    }

    // 3. Group 3: Player Interactive Sky Lantern Stand beside pavilion (-12.5, 0, 23.5)
    {
      const origin = this.playerLanternStandPos.clone()

      const standGroup = new THREE.Group()
      standGroup.position.set(origin.x, 0, origin.z)
      standGroup.userData = { skyLantern: true }

      const woodMat = this.c.mat(PAL.wood, 0.8)
      const redMat = this.c.mat(PAL.red, 0.75)
      const goldMat = this.c.mat(PAL.gold, 0.4, 0.3)

      const basePlinth = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.50, 0.16, 8), woodMat)
      basePlinth.position.y = 0.08
      const column = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.22, 0.54, 8), redMat)
      column.position.y = 0.43
      const goldCollar = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.024, 6, 16), goldMat)
      goldCollar.rotation.x = Math.PI / 2
      goldCollar.position.y = 0.43
      const platter = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.42, 0.12, 8), woodMat)
      platter.position.y = 0.74
      const platterRim = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.022, 6, 16), goldMat)
      platterRim.rotation.x = Math.PI / 2
      platterRim.position.y = 0.78
      const cloth = new THREE.Mesh(new THREE.CylinderGeometry(0.40, 0.40, 0.02, 8), redMat)
      cloth.position.y = 0.80

      standGroup.add(basePlinth, column, goldCollar, platter, platterRim, cloth)
      standGroup.traverse(o => { o.userData = { skyLantern: true } })
      this.add(standGroup)
      this.c.physics.addStaticCylinder(new THREE.Vector3(origin.x, 0.4, origin.z), 0.46, 0.82)

      const ringMat = new THREE.MeshBasicMaterial({ color: '#ffb244', transparent: true, opacity: 0.65, depthWrite: false })
      const markerRing = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.035, 6, 28), ringMat)
      markerRing.rotation.x = Math.PI / 2
      markerRing.position.set(origin.x, 0.04, origin.z)
      this.c.scene.add(markerRing)

      const model = this.createSkyLanternModel('天心指路', '福慧雙增', 'sky_lantern_player')
      const lanternOriginY = skyLanternMountedY(1.22)
      model.group.position.set(origin.x, lanternOriginY, origin.z)
      model.pointLight.position.set(origin.x, lanternOriginY - 0.15, origin.z)
      model.group.userData = { skyLantern: true, noBatch: true }
      model.paperMesh.userData = { skyLantern: true }
      this.add(model.group)

      const glowMat = new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, opacity: 0, depthWrite: false })
      const groundGlow = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5.6), glowMat)
      groundGlow.rotation.x = -Math.PI / 2
      groundGlow.position.set(origin.x, 0.035, origin.z)
      this.c.scene.add(groundGlow)

      const playerGroup: CourtyardSkyLanternGroup = {
        id: 'player-stand',
        originPos: origin,
        lanternGroup: model.group,
        lanternMesh: model.paperMesh,
        paperMat: model.paperMat,
        flameMesh: model.flameMesh,
        pointLight: model.pointLight,
        groundGlow,
        groundGlowMat: glowMat,
        actors: [],
        state: 'holding',
        timer: 0,
        lanternY: lanternOriginY,
        lanternOriginY,
        targetY: 36.0,
        drift: { x: 0.14, z: -0.18 },
        isPlayerStand: true,
      }
      this.skyLanternGroups.push(playerGroup)
      this.playerLanternGroup = playerGroup
    }
  }

  getPlayerLanternStand(): THREE.Vector3 {
    return this.playerLanternStandPos.clone()
  }

  triggerPlayerSkyLantern(): boolean {
    if (!this.playerLanternGroup) return false
    if (this.playerLanternGroup.state !== 'holding') return false
    this.playerLanternGroup.state = 'igniting'
    this.playerLanternGroup.timer = 3.5
    return true
  }

  isPlayerLanternReady(): boolean {
    return this.playerLanternGroup ? this.playerLanternGroup.state === 'holding' : false
  }

  getGpuComputeNodes(dt: number): unknown[] {
    const safeDt = Math.min(0.05, Math.max(0.001, dt))
    const nodes: unknown[] = []
    if (this.gpuAura && this.gpuAura.points.visible) {
      this.gpuAura.uDt.value = safeDt
      nodes.push(this.gpuAura.computeUpdate)
    }
    if (this.gpuFountain) {
      this.gpuFountain.uDt.value = safeDt
      nodes.push(this.gpuFountain.computeUpdate)
    }
    if (this.gpuSakura) {
      this.gpuSakura.uDt.value = safeDt
      nodes.push(this.gpuSakura.computeUpdate)
    }
    return nodes
  }

  /** 依時辰平滑調整庭園燈籠亮度與蓮花池水面反射色溫 */
  setTimeAtmosphere(mode: 'day' | 'dawn' | 'dusk' | 'night'): void {
    if (mode === 'day') {
      this.targetLanternGlowScale = 0.25
      this.targetWaterLanternFactor = 0.22
      this.targetWaterSkyColor.setRGB(0.42, 0.68, 0.88)
    } else if (mode === 'dawn') {
      this.targetLanternGlowScale = 0.85
      this.targetWaterLanternFactor = 0.78
      this.targetWaterSkyColor.setRGB(0.68, 0.52, 0.62)
    } else if (mode === 'dusk') {
      this.targetLanternGlowScale = 1.15
      this.targetWaterLanternFactor = 1.05
      this.targetWaterSkyColor.setRGB(0.76, 0.46, 0.34)
    } else {
      this.targetLanternGlowScale = 1.25
      this.targetWaterLanternFactor = 1.12
      this.targetWaterSkyColor.setRGB(0.28, 0.44, 0.62)
    }
  }

  update(dt: number, time: number, camera?: THREE.Camera): void {
    this.webgpuPavilion?.update(dt, time)
    const atmoAlpha = Math.min(1.0, dt * 2.2)
    this.lanternGlowScale = THREE.MathUtils.lerp(this.lanternGlowScale, this.targetLanternGlowScale, atmoAlpha)
    for (const m of this.lanternMats) {
      m.emissiveIntensity = (0.5 + Math.sin(time * 1.7) * 0.05) * this.lanternGlowScale
    }
    const pondLamp = this.prewarmedLights.get('lotus_pond_lantern')
    if (pondLamp) {
      pondLamp.intensity = THREE.MathUtils.lerp(pondLamp.intensity, 2.45 * this.lanternGlowScale, atmoAlpha)
    }
    for (const [key, light] of this.prewarmedLights) {
      if (key.startsWith('lantern_') && light.userData.origIntensity && !this.trailLanternLights.includes(light)) {
        light.intensity = THREE.MathUtils.lerp(light.intensity, light.userData.origIntensity * this.lanternGlowScale, atmoAlpha)
      }
    }
    if (this.pondWaterMat?.userData.uSkyReflColor && this.pondWaterMat?.userData.uLanternReflFactor) {
      const uSky = this.pondWaterMat.userData.uSkyReflColor as { value: THREE.Color }
      const uLantern = this.pondWaterMat.userData.uLanternReflFactor as { value: number }
      uSky.value.lerp(this.targetWaterSkyColor, atmoAlpha)
      uLantern.value = THREE.MathUtils.lerp(uLantern.value, this.targetWaterLanternFactor, atmoAlpha)
    }
    if (this.fairyMesh) {
      this.fairyMesh.position.y = this.fairyBaseY + 1.45 / 2 + Math.sin(time * 1.8) * 0.02
    }
    if (this.fairyModel3D) {
      const breath = Math.sin(time * 2.0) * 0.015
      this.fairyModel3D.position.y = this.fairyModelBaseY + Math.sin(time * 1.7) * 0.012
      this.fairyModel3D.scale.y = this.fairyModelBaseScale * (1.0 + breath)
      this.fairyModel3D.rotation.z = Math.sin(time * 1.35) * 0.016
      let targetYaw = this.fairyModelBaseRotY
      let targetPitch = 0
      if (camera) {
        const dx = camera.position.x - (-12.95)
        const dz = camera.position.z - 30.0
        const dist = Math.hypot(dx, dz)
        if (dist < 6.0) {
          targetYaw = this.fairyModelBaseRotY + THREE.MathUtils.clamp(Math.atan2(dx, dz) * 0.18, -0.26, 0.26)
          targetPitch = 0.045 + Math.sin(time * 2.6) * 0.022
        }
      }
      this.fairyModel3D.rotation.y = THREE.MathUtils.damp(this.fairyModel3D.rotation.y, targetYaw, 4.5, dt)
      this.fairyModel3D.rotation.x = THREE.MathUtils.damp(this.fairyModel3D.rotation.x, targetPitch, 4.5, dt)
    }

    // Sky Lanterns dynamic lifecycle and illumination
    for (const g of this.skyLanternGroups) {
      g.flameMesh.scale.y = 1.0 + Math.sin(time * 24.0 + (g.isPlayerStand ? 1.5 : 0.8)) * 0.22
      g.pointLight.position.set(g.lanternGroup.position.x, g.lanternGroup.position.y - 0.15, g.lanternGroup.position.z)

      if (g.state === 'holding') {
        if (!g.isPlayerStand) {
          g.timer -= dt
          g.pointLight.intensity = THREE.MathUtils.damp(g.pointLight.intensity, 0.2, 3.0, dt)
          g.groundGlowMat.opacity = THREE.MathUtils.damp(g.groundGlowMat.opacity, 0.0, 3.0, dt)
          g.paperMat.emissiveIntensity = THREE.MathUtils.damp(g.paperMat.emissiveIntensity, 0.35, 3.0, dt)
          for (const a of g.actors) {
            a.head.rotation.x = THREE.MathUtils.damp(a.head.rotation.x, 0.06, 2.0, dt)
            a.torso.rotation.z = Math.sin(time * 2.0) * 0.015
          }
          if (g.timer <= 0) {
            g.state = 'igniting'
            g.timer = 3.5
          }
        } else {
          // Player stand waiting for interaction
          g.pointLight.intensity = THREE.MathUtils.damp(g.pointLight.intensity, 0.25, 3.0, dt)
          g.groundGlowMat.opacity = THREE.MathUtils.damp(g.groundGlowMat.opacity, 0.15 + Math.sin(time * 3.0) * 0.06, 3.0, dt)
          g.paperMat.emissiveIntensity = THREE.MathUtils.damp(g.paperMat.emissiveIntensity, 0.5, 3.0, dt)
        }
      } else if (g.state === 'igniting') {
        g.timer -= dt
        const flare = Math.sin(time * 20.0) * 0.25
        g.pointLight.intensity = (g.isPlayerStand ? 2.1 : 1.85) + flare
        g.groundGlowMat.opacity = 0.65 + Math.sin(time * 18.0) * 0.08
        g.paperMat.emissiveIntensity = 1.15 + Math.sin(time * 15.0) * 0.12
        g.lanternGroup.position.y = g.lanternOriginY + Math.sin(time * 7.0) * 0.018

        for (const a of g.actors) {
          a.head.rotation.x = THREE.MathUtils.damp(a.head.rotation.x, -0.08, 3.0, dt)
        }

        if (g.timer <= 0) {
          g.state = 'ascending'
          g.timer = 22.0
          g.lanternY = g.lanternOriginY
        }
      } else if (g.state === 'ascending') {
        g.timer -= dt
        g.lanternY += dt * (1.1 + g.lanternY * 0.028)
        const lift = g.lanternY - g.lanternOriginY

        g.lanternGroup.position.y = g.lanternY
        g.lanternGroup.position.x = g.originPos.x + g.drift.x * lift * 0.25 + Math.sin(time * 0.8 + (g.isPlayerStand ? 2.5 : 0)) * 0.35
        g.lanternGroup.position.z = g.originPos.z + g.drift.z * lift * 0.25 + Math.cos(time * 0.6 + (g.isPlayerStand ? 2.5 : 0)) * 0.25
        g.lanternGroup.rotation.y = time * 0.32
        g.lanternGroup.rotation.z = Math.sin(time * 0.8) * 0.04

        // Actors clasp hands in prayer and gaze up at rising lantern
        for (const a of g.actors) {
          a.arms.rotation.x = THREE.MathUtils.damp(a.arms.rotation.x, -0.45, 3.0, dt)
          const lookUp = Math.min(0.55, lift * 0.08)
          a.head.rotation.x = THREE.MathUtils.damp(a.head.rotation.x, -lookUp, 2.5, dt)
        }

        // Surrounding illumination dynamics
        if (g.lanternY < 5.8) {
          const falloff = Math.max(0, 1.0 - lift / 4.8)
          g.groundGlowMat.opacity = falloff * 0.65
          g.pointLight.intensity = (g.isPlayerStand ? 2.1 : 1.85) * falloff
        } else {
          g.groundGlowMat.opacity = 0
          const skyFalloff = Math.max(0.1, 1.2 * (1.0 - (g.lanternY - 5.8) / 25.0))
          g.pointLight.intensity = skyFalloff
        }

        if (g.lanternY >= g.targetY || g.timer <= 0) {
          g.state = 'cooldown'
          g.timer = g.isPlayerStand ? 10.0 : (8.0 + Math.random() * 8.0)
          g.lanternGroup.visible = false
          g.pointLight.intensity = 0
          g.groundGlowMat.opacity = 0
        }
      } else if (g.state === 'cooldown') {
        g.timer -= dt
        for (const a of g.actors) {
          a.arms.rotation.x = THREE.MathUtils.damp(a.arms.rotation.x, 0, 2.0, dt)
          a.head.rotation.x = THREE.MathUtils.damp(a.head.rotation.x, 0, 2.0, dt)
        }
        if (g.timer <= 0) {
          g.lanternGroup.position.set(g.originPos.x, g.lanternOriginY, g.originPos.z)
          g.lanternGroup.rotation.set(0, 0, 0)
          g.lanternGroup.visible = true
          g.lanternY = g.lanternOriginY
          g.state = 'holding'
          g.timer = g.isPlayerStand ? 0 : (5.0 + Math.random() * 6.0)
        }
      }
    }
  }
}
