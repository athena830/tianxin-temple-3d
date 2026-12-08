import * as THREE from 'three'

export interface Vec3Like {
  x: number
  y: number
  z: number
}

export interface QuatLike {
  x: number
  y: number
  z: number
  w: number
}

type ColliderShape =
  | { kind: 'cuboid'; hx: number; hy: number; hz: number }
  | { kind: 'cylinder'; halfHeight: number; radius: number }
  | { kind: 'capsule'; halfHeight: number; radius: number }
  | { kind: 'ball'; radius: number }

class LightColliderDesc {
  shape: ColliderShape
  tx = 0
  ty = 0
  tz = 0
  rot: THREE.Quaternion | null = null
  friction = 0.9
  sensor = false

  constructor(shape: ColliderShape) {
    this.shape = shape
  }

  static cuboid(hx: number, hy: number, hz: number): LightColliderDesc {
    return new LightColliderDesc({ kind: 'cuboid', hx, hy, hz })
  }

  static cylinder(halfHeight: number, radius: number): LightColliderDesc {
    return new LightColliderDesc({ kind: 'cylinder', halfHeight, radius })
  }

  static capsule(halfHeight: number, radius: number): LightColliderDesc {
    return new LightColliderDesc({ kind: 'capsule', halfHeight, radius })
  }

  static ball(radius: number): LightColliderDesc {
    return new LightColliderDesc({ kind: 'ball', radius })
  }

  setTranslation(x: number, y: number, z: number): this {
    this.tx = x
    this.ty = y
    this.tz = z
    return this
  }

  setRotation(q: QuatLike): this {
    this.rot = new THREE.Quaternion(q.x, q.y, q.z, q.w).normalize()
    return this
  }

  setFriction(f: number): this {
    this.friction = f
    return this
  }

  setSensor(s: boolean): this {
    this.sensor = s
    return this
  }
}

class LightRigidBodyDesc {
  readonly kind: 'kinematic' | 'dynamic' | 'fixed'
  tx = 0
  ty = 0
  tz = 0
  linearDamping = 0

  constructor(kind: 'kinematic' | 'dynamic' | 'fixed') {
    this.kind = kind
  }

  static kinematicPositionBased(): LightRigidBodyDesc {
    return new LightRigidBodyDesc('kinematic')
  }

  static dynamic(): LightRigidBodyDesc {
    return new LightRigidBodyDesc('dynamic')
  }

  static fixed(): LightRigidBodyDesc {
    return new LightRigidBodyDesc('fixed')
  }

  setTranslation(x: number, y: number, z: number): this {
    this.tx = x
    this.ty = y
    this.tz = z
    return this
  }

  setLinearDamping(d: number): this {
    this.linearDamping = d
    return this
  }

  setCcdEnabled(_enabled: boolean): this {
    return this
  }
}

class LightRigidBody {
  private pos: Vec3Like
  private nextPos: Vec3Like | null = null
  private rot: QuatLike = { x: 0, y: 0, z: 0, w: 1 }

  constructor(desc: LightRigidBodyDesc) {
    this.pos = { x: desc.tx, y: desc.ty, z: desc.tz }
  }

  translation(): Vec3Like {
    return { x: this.pos.x, y: this.pos.y, z: this.pos.z }
  }

  rotation(): QuatLike {
    return { x: this.rot.x, y: this.rot.y, z: this.rot.z, w: this.rot.w }
  }

  setNextKinematicTranslation(p: Vec3Like): void {
    this.nextPos = { x: p.x, y: p.y, z: p.z }
  }

  setTranslation(p: Vec3Like, _wakeUp?: boolean): void {
    this.pos.x = p.x
    this.pos.y = p.y
    this.pos.z = p.z
    this.nextPos = null
  }

  applyStep(): void {
    if (this.nextPos) {
      this.pos.x = this.nextPos.x
      this.pos.y = this.nextPos.y
      this.pos.z = this.nextPos.z
      this.nextPos = null
    }
  }
}

class LightCollider {
  readonly shape: ColliderShape
  readonly sensor: boolean
  readonly body: LightRigidBody | null
  tx: number
  ty: number
  tz: number
  rot: THREE.Quaternion | null
  invRot: THREE.Quaternion | null
  // Cached broadphase AABB for static colliders
  minX = 0
  maxX = 0
  minY = 0
  maxY = 0
  minZ = 0
  maxZ = 0

  constructor(desc: LightColliderDesc, body?: LightRigidBody) {
    this.shape = desc.shape
    this.sensor = desc.sensor
    this.body = body ?? null
    this.tx = desc.tx
    this.ty = desc.ty
    this.tz = desc.tz
    this.rot = desc.rot ? desc.rot.clone() : null
    this.invRot = desc.rot ? desc.rot.clone().invert() : null
    this.updateBounds()
  }

  setTranslation(p: Vec3Like): void {
    this.tx = p.x
    this.ty = p.y
    this.tz = p.z
    this.updateBounds()
  }

  getWorldCenter(): Vec3Like {
    if (this.body) {
      const bt = this.body.translation()
      return { x: bt.x + this.tx, y: bt.y + this.ty, z: bt.z + this.tz }
    }
    return { x: this.tx, y: this.ty, z: this.tz }
  }

  updateBounds(): void {
    const c = this.getWorldCenter()
    if (this.shape.kind === 'cuboid') {
      if (!this.rot) {
        this.minX = c.x - this.shape.hx
        this.maxX = c.x + this.shape.hx
        this.minY = c.y - this.shape.hy
        this.maxY = c.y + this.shape.hy
        this.minZ = c.z - this.shape.hz
        this.maxZ = c.z + this.shape.hz
      } else {
        const { hx, hy, hz } = this.shape
        const m = new THREE.Matrix4().makeRotationFromQuaternion(this.rot)
        const e = m.elements
        const ex = Math.abs(e[0]) * hx + Math.abs(e[4]) * hy + Math.abs(e[8]) * hz
        const ey = Math.abs(e[1]) * hx + Math.abs(e[5]) * hy + Math.abs(e[9]) * hz
        const ez = Math.abs(e[2]) * hx + Math.abs(e[6]) * hy + Math.abs(e[10]) * hz
        this.minX = c.x - ex
        this.maxX = c.x + ex
        this.minY = c.y - ey
        this.maxY = c.y + ey
        this.minZ = c.z - ez
        this.maxZ = c.z + ez
      }
    } else if (this.shape.kind === 'cylinder') {
      this.minX = c.x - this.shape.radius
      this.maxX = c.x + this.shape.radius
      this.minY = c.y - this.shape.halfHeight
      this.maxY = c.y + this.shape.halfHeight
      this.minZ = c.z - this.shape.radius
      this.maxZ = c.z + this.shape.radius
    } else if (this.shape.kind === 'capsule') {
      const h = this.shape.halfHeight + this.shape.radius
      this.minX = c.x - this.shape.radius
      this.maxX = c.x + this.shape.radius
      this.minY = c.y - h
      this.maxY = c.y + h
      this.minZ = c.z - this.shape.radius
      this.maxZ = c.z + this.shape.radius
    } else {
      this.minX = c.x - this.shape.radius
      this.maxX = c.x + this.shape.radius
      this.minY = c.y - this.shape.radius
      this.maxY = c.y + this.shape.radius
      this.minZ = c.z - this.shape.radius
      this.maxZ = c.z + this.shape.radius
    }
  }
}

class LightRay {
  constructor(public origin: Vec3Like, public dir: Vec3Like) {}
}

const _tmpV = new THREE.Vector3()
const _tmpD = new THREE.Vector3()

/**
 * Pure-JS kinematic character controller matching the subset of Rapier's API used by
 * TempleGame and MarketGame (capsule vs static boxes/cylinders, autostep, snap-to-ground).
 */
class LightCharacterController {
  private autostepHeight = 0
  private snapToGroundDist = 0
  private lastMovement: Vec3Like = { x: 0, y: 0, z: 0 }
  private grounded = false

  constructor(private readonly world: LightWorld, private readonly offset: number) {}

  enableAutostep(maxHeight: number, _minWidth: number, _includeDynamic: boolean): void {
    this.autostepHeight = Math.max(0, maxHeight)
  }

  enableSnapToGround(dist: number): void {
    this.snapToGroundDist = Math.max(0, dist)
  }

  computedMovement(): Vec3Like {
    return { x: this.lastMovement.x, y: this.lastMovement.y, z: this.lastMovement.z }
  }

  computedGrounded(): boolean {
    return this.grounded
  }

  free(): void {
    // No-op for pure-JS controller (no WASM heap to free)
  }

  computeColliderMovement(collider: LightCollider, desired: Vec3Like): void {
    const start = collider.getWorldCenter()
    const radius =
      (collider.shape.kind === 'capsule' || collider.shape.kind === 'cylinder' || collider.shape.kind === 'ball'
        ? collider.shape.radius
        : 0.35) + this.offset
    const footOffset =
      collider.shape.kind === 'capsule'
        ? collider.shape.halfHeight + collider.shape.radius
        : collider.shape.kind === 'cylinder'
          ? collider.shape.halfHeight
          : radius
    const totalHeight = footOffset * 2

    let nx = start.x + desired.x
    let ny = start.y + desired.y
    let nz = start.z + desired.z

    const startFootY = start.y - footOffset
    const maxStepY = startFootY + this.autostepHeight + 0.02

    const colliders = this.world.getStaticColliders()

    // 1. Horizontal XZ resolution with autostep support (4 iterations for smooth corner sliding)
    let steppedTopY: number | null = null
    for (let iter = 0; iter < 4; iter++) {
      const footY = ny - footOffset
      const headY = ny + footOffset
      for (let i = 0; i < colliders.length; i++) {
        const col = colliders[i]
        if (col.sensor || col === collider) continue
        // Broadphase Y check: ignore colliders completely below feet or above head
        if (col.maxY <= footY + 0.01 || col.minY >= headY - 0.01) continue
        // Broadphase XZ check
        if (nx + radius <= col.minX || nx - radius >= col.maxX || nz + radius <= col.minZ || nz - radius >= col.maxZ) {
          continue
        }

        // Check exact XZ overlap and penetration vector
        const push = computeHorizontalPush(nx, nz, radius, col)
        if (!push) continue

        // If the collider top is within autostep height, step onto it instead of blocking horizontally
        if (this.autostepHeight > 0 && col.maxY <= maxStepY && col.maxY > footY + 0.01) {
          if (steppedTopY === null || col.maxY > steppedTopY) {
            steppedTopY = col.maxY
          }
          continue
        }

        nx += push.dx
        nz += push.dz
      }
      if (steppedTopY !== null) {
        const targetY = steppedTopY + footOffset
        if (targetY > ny) ny = targetY
      }
    }

    // 2. Vertical ground support & snap-to-ground
    const probeRadius = Math.max(0.08, radius - this.offset * 0.5)
    let bestGroundY = -Infinity
    const footAfter = ny - footOffset
    const maxSupportY = Math.max(startFootY + this.autostepHeight + 0.05, footAfter + 0.08)

    for (let i = 0; i < colliders.length; i++) {
      const col = colliders[i]
      if (col.sensor || col === collider) continue
      if (col.maxY > maxSupportY) continue
      if (nx + probeRadius <= col.minX || nx - probeRadius >= col.maxX || nz + probeRadius <= col.minZ || nz - probeRadius >= col.maxZ) {
        continue
      }
      if (!overlapsHorizontal(nx, nz, probeRadius, col)) continue
      if (col.maxY > bestGroundY) {
        bestGroundY = col.maxY
      }
    }

    this.grounded = false
    if (bestGroundY > -Infinity) {
      const targetCenterY = bestGroundY + footOffset
      // Land on ground if falling into it, OR snap down onto ground/steps if previously grounded
      if (ny <= targetCenterY + 0.015) {
        ny = targetCenterY
        this.grounded = true
      } else if (this.snapToGroundDist > 0 && desired.y <= 0.02 && ny - targetCenterY <= this.snapToGroundDist) {
        ny = targetCenterY
        this.grounded = true
      }
    }

    // Ceiling clamp (prevent pushing head through low overhangs)
    if (desired.y > 0) {
      const headY = ny + footOffset
      for (let i = 0; i < colliders.length; i++) {
        const col = colliders[i]
        if (col.sensor || col === collider) continue
        if (col.minY >= start.y + footOffset && col.minY < headY && col.maxY > ny) {
          if (overlapsHorizontal(nx, nz, probeRadius, col)) {
            ny = Math.min(ny, col.minY - footOffset)
          }
        }
      }
    }

    // Sanity clamp against NaN
    if (!Number.isFinite(nx) || !Number.isFinite(ny) || !Number.isFinite(nz)) {
      this.lastMovement = { x: 0, y: 0, z: 0 }
      return
    }
    void totalHeight
    this.lastMovement = { x: nx - start.x, y: ny - start.y, z: nz - start.z }
  }
}

function overlapsHorizontal(px: number, pz: number, radius: number, col: LightCollider): boolean {
  if (col.shape.kind === 'cylinder' || col.shape.kind === 'capsule' || col.shape.kind === 'ball') {
    const dx = px - col.tx
    const dz = pz - col.tz
    const r = radius + col.shape.radius
    return dx * dx + dz * dz < r * r
  }
  if (col.shape.kind === 'cuboid') {
    let lx = px - col.tx
    let lz = pz - col.tz
    if (col.invRot) {
      _tmpV.set(lx, 0, lz).applyQuaternion(col.invRot)
      lx = _tmpV.x
      lz = _tmpV.z
    }
    const cx = Math.max(-col.shape.hx, Math.min(col.shape.hx, lx))
    const cz = Math.max(-col.shape.hz, Math.min(col.shape.hz, lz))
    const dx = lx - cx
    const dz = lz - cz
    return dx * dx + dz * dz < radius * radius
  }
  return false
}

function computeHorizontalPush(
  px: number,
  pz: number,
  radius: number,
  col: LightCollider,
): { dx: number; dz: number } | null {
  if (col.shape.kind === 'cylinder' || col.shape.kind === 'capsule' || col.shape.kind === 'ball') {
    const dx = px - col.tx
    const dz = pz - col.tz
    const minDist = radius + col.shape.radius
    const distSq = dx * dx + dz * dz
    if (distSq >= minDist * minDist) return null
    const dist = Math.sqrt(distSq)
    if (dist < 1e-6) return { dx: minDist, dz: 0 }
    const push = minDist - dist
    return { dx: (dx / dist) * push, dz: (dz / dist) * push }
  }

  if (col.shape.kind === 'cuboid') {
    const { hx, hz } = col.shape
    let lx = px - col.tx
    let lz = pz - col.tz
    if (col.invRot) {
      _tmpV.set(lx, 0, lz).applyQuaternion(col.invRot)
      lx = _tmpV.x
      lz = _tmpV.z
    }
    const cx = Math.max(-hx, Math.min(hx, lx))
    const cz = Math.max(-hz, Math.min(hz, lz))
    const dx = lx - cx
    const dz = lz - cz
    const distSq = dx * dx + dz * dz
    if (distSq >= radius * radius) return null

    let pdx = 0
    let pdz = 0
    if (distSq > 1e-10) {
      const dist = Math.sqrt(distSq)
      const pen = radius - dist
      pdx = (dx / dist) * pen
      pdz = (dz / dist) * pen
    } else {
      // Center is inside the box; push out along shallowest axis
      const penX = hx - Math.abs(lx) + radius
      const penZ = hz - Math.abs(lz) + radius
      if (penX < penZ) {
        pdx = lx >= 0 ? penX : -penX
      } else {
        pdz = lz >= 0 ? penZ : -penZ
      }
    }
    if (col.rot) {
      _tmpV.set(pdx, 0, pdz).applyQuaternion(col.rot)
      return { dx: _tmpV.x, dz: _tmpV.z }
    }
    return { dx: pdx, dz: pdz }
  }
  return null
}

function intersectRayAABB(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  hx: number,
  hy: number,
  hz: number,
  maxToi: number,
): number | null {
  let tmin = 0
  let tmax = maxToi

  const axes: [number, number, number][] = [
    [ox, dx, hx],
    [oy, dy, hy],
    [oz, dz, hz],
  ]
  for (const [o, d, h] of axes) {
    if (Math.abs(d) < 1e-8) {
      if (o < -h || o > h) return null
    } else {
      const invD = 1 / d
      let t1 = (-h - o) * invD
      let t2 = (h - o) * invD
      if (t1 > t2) {
        const tmp = t1
        t1 = t2
        t2 = tmp
      }
      if (t1 > tmin) tmin = t1
      if (t2 < tmax) tmax = t2
      if (tmin > tmax) return null
    }
  }
  return tmin >= 0 && tmin <= maxToi ? tmin : null
}

function intersectRayCylinder(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  halfHeight: number,
  radius: number,
  maxToi: number,
): number | null {
  let best: number | null = null
  const a = dx * dx + dz * dz
  if (a > 1e-8) {
    const b = 2 * (ox * dx + oz * dz)
    const c = ox * ox + oz * oz - radius * radius
    const disc = b * b - 4 * a * c
    if (disc >= 0) {
      const sqrtD = Math.sqrt(disc)
      const t = (-b - sqrtD) / (2 * a)
      if (t >= 0 && t <= maxToi) {
        const y = oy + dy * t
        if (y >= -halfHeight && y <= halfHeight) {
          best = t
        }
      }
    }
  }
  // Cap checks
  if (Math.abs(dy) > 1e-8) {
    for (const capY of [-halfHeight, halfHeight]) {
      const t = (capY - oy) / dy
      if (t >= 0 && t <= maxToi && (best === null || t < best)) {
        const x = ox + dx * t
        const z = oz + dz * t
        if (x * x + z * z <= radius * radius) {
          best = t
        }
      }
    }
  }
  return best
}

class LightWorld {
  timestep = 1 / 60
  private bodies: LightRigidBody[] = []
  private colliders: LightCollider[] = []
  private staticColliders: LightCollider[] = []

  constructor(public readonly gravity: Vec3Like) {}

  getStaticColliders(): readonly LightCollider[] {
    return this.staticColliders
  }

  createRigidBody(desc: LightRigidBodyDesc): LightRigidBody {
    const b = new LightRigidBody(desc)
    this.bodies.push(b)
    return b
  }

  createCollider(desc: LightColliderDesc, body?: LightRigidBody): LightCollider {
    const c = new LightCollider(desc, body)
    this.colliders.push(c)
    if (!body) this.staticColliders.push(c)
    return c
  }

  removeCollider(collider: LightCollider, _wakeUp?: boolean): void {
    this.colliders = this.colliders.filter(c => c !== collider)
    if (!collider.body) {
      this.staticColliders = this.staticColliders.filter(c => c !== collider)
    }
  }

  removeRigidBody(body: LightRigidBody): void {
    this.bodies = this.bodies.filter(b => b !== body)
    this.colliders = this.colliders.filter(c => c.body !== body)
  }

  createCharacterController(offset: number): LightCharacterController {
    return new LightCharacterController(this, offset)
  }

  step(): void {
    for (let i = 0; i < this.bodies.length; i++) {
      this.bodies[i].applyStep()
    }
  }

  castRay(
    ray: LightRay,
    maxToi: number,
    _solid?: boolean,
    _filterFlags?: number,
    _filterGroups?: number,
    _filterExcludeCollider?: LightCollider,
    filterExcludeRigidBody?: LightRigidBody,
  ): { timeOfImpact: number } | null {
    let bestToi = Infinity
    const { origin, dir } = ray

    for (let i = 0; i < this.staticColliders.length; i++) {
      const col = this.staticColliders[i]
      if (col.sensor) continue
      if (filterExcludeRigidBody && col.body === filterExcludeRigidBody) continue

      let ox = origin.x - col.tx
      let oy = origin.y - col.ty
      let oz = origin.z - col.tz
      let dx = dir.x
      let dy = dir.y
      let dz = dir.z

      if (col.shape.kind === 'cuboid') {
        if (col.invRot) {
          _tmpV.set(ox, oy, oz).applyQuaternion(col.invRot)
          _tmpD.set(dx, dy, dz).applyQuaternion(col.invRot)
          ox = _tmpV.x
          oy = _tmpV.y
          oz = _tmpV.z
          dx = _tmpD.x
          dy = _tmpD.y
          dz = _tmpD.z
        }
        const toi = intersectRayAABB(ox, oy, oz, dx, dy, dz, col.shape.hx, col.shape.hy, col.shape.hz, Math.min(maxToi, bestToi))
        if (toi !== null && toi < bestToi) bestToi = toi
      } else if (col.shape.kind === 'cylinder') {
        const toi = intersectRayCylinder(ox, oy, oz, dx, dy, dz, col.shape.halfHeight, col.shape.radius, Math.min(maxToi, bestToi))
        if (toi !== null && toi < bestToi) bestToi = toi
      }
    }

    return bestToi <= maxToi ? { timeOfImpact: bestToi } : null
  }

  free(): void {
    this.bodies = []
    this.colliders = []
    this.staticColliders = []
  }
}

/** Drop-in pure-JS namespace matching the subset of RAPIER API used across the codebase. */
export const RAPIER = {
  World: LightWorld,
  ColliderDesc: LightColliderDesc,
  RigidBodyDesc: LightRigidBodyDesc,
  Ray: LightRay,
}

export namespace RAPIER {
  export type World = LightWorld
  export type Collider = LightCollider
  export type ColliderDesc = LightColliderDesc
  export type RigidBody = LightRigidBody
  export type RigidBodyDesc = LightRigidBodyDesc
  export type KinematicCharacterController = LightCharacterController
  export type Ray = LightRay
}

/** Lightweight physics requires no WASM download; resolves immediately. */
export function initPhysics(): Promise<void> {
  return Promise.resolve()
}

type Binding = { body: RAPIER.RigidBody; object: THREE.Object3D; prev: THREE.Vector3; prevRot: THREE.Quaternion }

/**
 * Thin owner of one lightweight 3D collision world. Steps at the loop's fixed rate and keeps
 * kinematic bodies and their three.js objects in sync with render interpolation.
 */
export class Physics {
  readonly world: RAPIER.World
  private bindings: Binding[] = []

  constructor(gravity = -24) {
    this.world = new RAPIER.World({ x: 0, y: gravity, z: 0 })
  }

  step(stepSeconds: number): void {
    for (const b of this.bindings) {
      const t = b.body.translation()
      const r = b.body.rotation()
      b.prev.set(t.x, t.y, t.z)
      b.prevRot.set(r.x, r.y, r.z, r.w)
    }
    this.world.timestep = stepSeconds
    this.world.step()
  }

  /** Copy body transforms to their objects, blending the last two steps by `alpha`. */
  sync(alpha: number): void {
    const cur = new THREE.Vector3()
    const curRot = new THREE.Quaternion()
    for (const b of this.bindings) {
      const t = b.body.translation()
      const r = b.body.rotation()
      cur.set(t.x, t.y, t.z)
      curRot.set(r.x, r.y, r.z, r.w)
      b.object.position.lerpVectors(b.prev, cur, alpha)
      b.object.quaternion.slerpQuaternions(b.prevRot, curRot, alpha)
    }
  }

  /** Fixed box collider (level geometry). `size` is the full extent, matching BoxGeometry arguments. */
  addStaticBox(center: THREE.Vector3, size: THREE.Vector3, rotation?: THREE.Quaternion, friction = 0.9): RAPIER.Collider {
    const desc = RAPIER.ColliderDesc.cuboid(size.x / 2, size.y / 2, size.z / 2)
      .setTranslation(center.x, center.y, center.z)
      .setFriction(friction)
    if (rotation) desc.setRotation(rotation)
    return this.world.createCollider(desc)
  }

  /** Fixed upright cylinder collider; matches CylinderGeometry(radius, radius, height). */
  addStaticCylinder(center: THREE.Vector3, radius: number, height: number, friction = 0.9): RAPIER.Collider {
    const desc = RAPIER.ColliderDesc.cylinder(height / 2, radius).setTranslation(center.x, center.y, center.z).setFriction(friction)
    return this.world.createCollider(desc)
  }

  /** Sensor sphere that reports overlaps without physical response (pickups, triggers). */
  addSensorSphere(center: THREE.Vector3, radius: number): RAPIER.Collider {
    return this.world.createCollider(RAPIER.ColliderDesc.ball(radius).setTranslation(center.x, center.y, center.z).setSensor(true))
  }

  /** Remove a static collider from the physics world. */
  removeCollider(collider: RAPIER.Collider): void {
    try {
      this.world.removeCollider(collider, false)
    } catch {}
  }

  /** Kinematic body driven by gameplay, rendered with interpolation. */
  addKinematic(object: THREE.Object3D, collider: RAPIER.ColliderDesc): RAPIER.RigidBody {
    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(object.position.x, object.position.y, object.position.z),
    )
    this.world.createCollider(collider, body)
    this.bind(body, object)
    return body
  }

  /** Dynamic body helper retained for API compatibility. */
  addDynamic(object: THREE.Object3D, collider: RAPIER.ColliderDesc, linearDamping = 0.1): RAPIER.RigidBody {
    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(object.position.x, object.position.y, object.position.z)
        .setLinearDamping(linearDamping)
        .setCcdEnabled(true),
    )
    this.world.createCollider(collider, body)
    this.bind(body, object)
    return body
  }

  bind(body: RAPIER.RigidBody, object: THREE.Object3D): void {
    const t = body.translation()
    const r = body.rotation()
    this.bindings.push({ body, object, prev: new THREE.Vector3(t.x, t.y, t.z), prevRot: new THREE.Quaternion(r.x, r.y, r.z, r.w) })
  }

  /** Forget interpolation history after a teleport so the object does not streak across the map. */
  snap(body: RAPIER.RigidBody): void {
    const b = this.bindings.find(x => x.body === body)
    if (!b) return
    const t = body.translation()
    b.prev.set(t.x, t.y, t.z)
  }

  removeBody(body: RAPIER.RigidBody): void {
    this.bindings = this.bindings.filter(b => b.body !== body)
    this.world.removeRigidBody(body)
  }

  dispose(): void {
    this.bindings = []
    this.world.free()
  }
}
