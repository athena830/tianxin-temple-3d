import * as THREE from 'three'
import { PostProcessing, WebGPURenderer } from 'three/webgpu'
import { pass } from 'three/tsl'
import { bloom } from 'three/examples/jsm/tsl/display/BloomNode.js'
import type { Quality } from './save'

type Preset = { pixelRatio: number; shadows: boolean; shadowMap: number; bloom: boolean; antialias: boolean }
export const QUALITY_PRESETS: Record<Quality, Preset> = {
  low: { pixelRatio: 1, shadows: false, shadowMap: 512, bloom: false, antialias: false },
  medium: { pixelRatio: 1.5, shadows: true, shadowMap: 1024, bloom: false, antialias: true },
  high: { pixelRatio: 2, shadows: true, shadowMap: 2048, bloom: true, antialias: true },
}

/** Pick a starting quality from device hints; the player can override it in Settings. */
export function suggestQuality(): Quality {
  if (typeof window !== 'undefined') {
    const isMobileLike =
      window.innerWidth < 820 ||
      (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches) ||
      (typeof navigator !== 'undefined' && /iPhone|iPad|iPod|Android|Mobile/i.test(navigator.userAgent))
    if (isMobileLike) return 'low'
  }
  return 'medium'
}

/**
 * Owns the WebGPU renderer (Three.js WebGPURenderer) and resize handling.
 * Scenes call `render(scene, camera)` after `await renderer.init()` completes.
 */
export class Renderer {
  gl: WebGPURenderer | THREE.WebGLRenderer
  private preset: Preset
  private currentQuality: Quality
  private camera?: THREE.Camera
  private ready = false
  private _isWebGPU = false
  private readonly sanitizedScenes = new WeakSet<THREE.Scene>()
  private readonly webgl2MatCache = new WeakMap<THREE.Material, THREE.Material>()
  private readonly lightPools = new WeakMap<
    THREE.Scene,
    { pool: THREE.PointLight[]; virtuals: Set<THREE.PointLight>; createdMs: number; lastScanMs: number; frameCount: number }
  >()
  private readonly tmpLightPos = new THREE.Vector3()
  private postProcessing?: PostProcessing
  private postScene?: THREE.Scene
  private postCamera?: THREE.Camera
  private bloomFailed = false

  constructor(readonly canvas: HTMLCanvasElement, quality: Quality) {
    this.currentQuality = quality
    this.preset = QUALITY_PRESETS[quality]
    const isIOS =
      typeof navigator !== 'undefined' &&
      (/iPhone|iPad|iPod/i.test(navigator.userAgent) ||
        (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1))
    const hasNavGpu =
      typeof navigator !== 'undefined' &&
      Boolean((navigator as Navigator & { gpu?: unknown }).gpu)

    const webgpuOptIn =
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('webgpu') === '1'

    if (isIOS || !hasNavGpu || !webgpuOptIn) {
      this.gl = new THREE.WebGLRenderer({
        canvas,
        antialias: this.preset.antialias,
        powerPreference: 'high-performance',
      })
    } else {
      this.gl = new WebGPURenderer({
        canvas,
        antialias: this.preset.antialias,
        powerPreference: 'high-performance',
      })
    }
    this.gl.outputColorSpace = THREE.SRGBColorSpace
    this.gl.toneMapping = THREE.ACESFilmicToneMapping
    this.gl.toneMappingExposure = 1
    this.gl.shadowMap.type = THREE.PCFShadowMap
    this.applyQuality(quality)
    window.addEventListener('resize', () => this.resize())
  }

  private fallbackToClassicWebGL(reason: string): void {
    console.warn(`[Renderer] ${reason}，自動切換至穩定 WebGLRenderer 相容模式。`)
    try {
      this.gl.dispose()
    } catch { /* ignore dispose error on partially initialized WebGPU renderer */ }
    this.gl = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: this.preset.antialias,
      powerPreference: 'high-performance',
    })
    this.gl.outputColorSpace = THREE.SRGBColorSpace
    this.gl.toneMapping = THREE.ACESFilmicToneMapping
    this.gl.toneMappingExposure = 1
    this.gl.shadowMap.type = THREE.PCFShadowMap
    this.applyQuality(this.currentQuality)
    this._isWebGPU = false
  }

  get isWebGPU(): boolean {
    return this._isWebGPU
  }

  get quality(): Quality {
    return this.currentQuality
  }

  get shadowMapSize(): number {
    return this.preset.shadowMap
  }

  /**
   * 檢核 navigator.gpu 並完成 WebGPURenderer 非同步初始化。
   * 必須在任何 render() 或 compileAsync() 呼叫前執行。
   */
  async init(timeoutMs = 3500): Promise<{ isWebGPU: boolean }> {
    if (this.ready) return { isWebGPU: this._isWebGPU }

    const withTimeout = <T>(p: Promise<T>, ms: number, label: string): Promise<T> =>
      Promise.race([
        p,
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error(`${label} timeout (${ms}ms)`)), ms)),
      ])

    if (this.gl instanceof THREE.WebGLRenderer) {
      this._isWebGPU = false
    } else {
      const navGpu = (navigator as Navigator & { gpu?: { requestAdapter(): Promise<unknown> } }).gpu
      let adapterOk = false
      if (!navGpu) {
        this.fallbackToClassicWebGL('navigator.gpu 不可用')
      } else {
        try {
          const adapter = await withTimeout(navGpu.requestAdapter(), Math.min(timeoutMs, 2500), 'requestAdapter')
          if (adapter) {
            adapterOk = true
          } else {
            this.fallbackToClassicWebGL('無法取得 WebGPU GPUAdapter')
          }
        } catch (err) {
          this.fallbackToClassicWebGL(`requestAdapter 異常或逾時 (${String((err as Error)?.message ?? err)})`)
        }
      }

      if (adapterOk && !(this.gl instanceof THREE.WebGLRenderer)) {
        try {
          await withTimeout(this.gl.init(), timeoutMs, 'WebGPURenderer.init')
          const backend = (this.gl as WebGPURenderer).backend as { isWebGPUBackend?: boolean } | undefined
          this._isWebGPU = backend?.isWebGPUBackend === true
          if (!this._isWebGPU) {
            this.fallbackToClassicWebGL('WebGPURenderer 未啟用原生 WebGPU 後端')
          }
        } catch (err) {
          this.fallbackToClassicWebGL(`WebGPURenderer.init 失敗或逾時 (${String((err as Error)?.message ?? err)})`)
        }
      }
    }

    this.ready = true
    const backendTag = this._isWebGPU ? 'WebGPU' : 'WebGL2'
      ; (window as unknown as { __TEMPLE_RENDERER_BACKEND__?: string; __TEMPLE_NATIVE_WEBGPU__?: boolean }).__TEMPLE_RENDERER_BACKEND__ = backendTag
      ; (window as unknown as { __TEMPLE_NATIVE_WEBGPU__?: boolean }).__TEMPLE_NATIVE_WEBGPU__ = this._isWebGPU
    if (!this._isWebGPU) {
      const isMobileLike =
        typeof window !== 'undefined' &&
        (window.innerWidth < 820 || (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches))
      if (isMobileLike) {
        this.gl.shadowMap.enabled = false
      }
    }
    const verBadge = document.getElementById('app-version')
    if (verBadge && !verBadge.textContent?.includes(backendTag)) {
      verBadge.textContent = `${verBadge.textContent?.trim() ?? ''} · ${backendTag}`
    }
    console.info(`[Renderer] 初始化完成，目前後端：${this._isWebGPU ? 'WebGPU' : 'WebGL2 (classic)'}`)

    this.resize()
    return { isWebGPU: this._isWebGPU }
  }

  /** 執行 WebGPU Compute Shader 計算任務（僅於 WebGPU 後端啟用） */
  compute(computeNode: unknown): void {
    if (!this.ready || !this._isWebGPU || !computeNode) return
      ; (this.gl as WebGPURenderer).compute(computeNode as Parameters<WebGPURenderer['compute']>[0])
  }

  applyQuality(quality: Quality): void {
    this.currentQuality = quality
    if (typeof window !== 'undefined') {
      ; (window as unknown as { __TEMPLE_QUALITY__?: Quality }).__TEMPLE_QUALITY__ = quality
    }
    this.preset = QUALITY_PRESETS[quality]
    if (!this.preset.bloom) {
      this.postProcessing = undefined
      this.postScene = undefined
      this.postCamera = undefined
    }
    this.gl.shadowMap.enabled = this.preset.shadows
    this.gl.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.preset.pixelRatio))
    this.resize()
  }

  /**
   * 模組隔離相容保護：若未改動的舊模組（如市集的 GLSL Reflector）含有舊版 ShaderMaterial，
   * 在 WebGPU 後端下自動跳過該物件以免觸發舊版 GLSL 編譯錯誤，不更動其原始模組程式碼。
   */
  private convertNodeMaterialToClassic(mat: THREE.Material): THREE.Material {
    const cached = this.webgl2MatCache.get(mat)
    if (cached) return cached

    const src = mat as THREE.MeshStandardMaterial & { isNodeMaterial?: boolean }
    let classic: THREE.Material
    if (mat.type.includes('Basic')) {
      classic = new THREE.MeshBasicMaterial({
        color: src.color ? src.color.clone() : new THREE.Color('#ffffff'),
        map: src.map ?? null,
        transparent: Boolean(src.transparent),
        opacity: src.opacity ?? 1,
        alphaTest: src.alphaTest ?? 0,
        side: src.side ?? THREE.FrontSide,
        depthWrite: src.depthWrite ?? true,
        blending: src.blending ?? THREE.NormalBlending,
      })
    } else {
      classic = new THREE.MeshStandardMaterial({
        color: src.color ? src.color.clone() : new THREE.Color('#ffffff'),
        map: src.map ?? null,
        normalMap: src.normalMap ?? null,
        roughnessMap: src.roughnessMap ?? null,
        aoMap: src.aoMap ?? null,
        roughness: typeof src.roughness === 'number' ? src.roughness : 0.7,
        metalness: typeof src.metalness === 'number' ? src.metalness : 0.05,
        emissive: src.emissive ? src.emissive.clone() : new THREE.Color(0x000000),
        emissiveIntensity: typeof src.emissiveIntensity === 'number' ? src.emissiveIntensity : 0,
        transparent: Boolean(src.transparent),
        opacity: src.opacity ?? 1,
        alphaTest: src.alphaTest ?? 0,
        side: src.side ?? THREE.FrontSide,
        depthWrite: src.depthWrite ?? true,
        blending: src.blending ?? THREE.NormalBlending,
      })
    }
    this.webgl2MatCache.set(mat, classic)
    return classic
  }

  /**
   * iPhone / WebGL2 降級相容保護：
   * WebGPURenderer 的 WebGL2Backend 編譯複雜 TSL NodeMaterial 會耗時數十秒或在 iOS WebKit 失敗導致建築/角色消失。
   * 當後端非原生 WebGPU 時，將 NodeMaterial 自動轉為輕量標準材質並隱藏 Compute 粒子精靈。
   */
  private sanitizeSceneForWebGL2(scene: THREE.Scene): void {
    if (this._isWebGPU) return
    scene.traverse(obj => {
      const mesh = obj as THREE.Mesh
      if (!mesh.material) return
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
      const hasNodeMat = mats.some(m => Boolean((m as { isNodeMaterial?: boolean }).isNodeMaterial))
      if (!hasNodeMat) return

      // 隱藏僅供 WebGPU Compute / TSL 覆層使用的粒子與反光覆蓋面（WebGL2 下不應顯示）
      const isComputeOrOverlay =
        obj instanceof THREE.Points ||
        obj instanceof THREE.Sprite ||
        mats.some(m => m.type.includes('SpriteNode') || m.type.includes('PointsNode')) ||
        obj.name.includes('Sheen')
      if (isComputeOrOverlay) {
        mesh.visible = false
        return
      }

      if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material.map(m =>
          (m as { isNodeMaterial?: boolean }).isNodeMaterial ? this.convertNodeMaterialToClassic(m) : m,
        )
      } else {
        mesh.material = this.convertNodeMaterialToClassic(mesh.material)
      }
    })
  }

  private sanitizeSceneForWebGPU(scene: THREE.Scene): void {
    if (!this._isWebGPU) {
      this.sanitizeSceneForWebGL2(scene)
      return
    }
    if (this.sanitizedScenes.has(scene)) return
    this.sanitizedScenes.add(scene)
    scene.updateMatrixWorld(true)
    const dedupCache = new Map<string, THREE.Material>()
    const tmpScale = new THREE.Vector3()
    const pruneSmallShadows = this.currentQuality !== 'high'

    const tryDeduplicateMaterial = (mat: THREE.Material): THREE.Material => {
      if ((mat as { isNodeMaterial?: boolean }).isNodeMaterial) return mat
      if (mat.transparent) return mat
      const isStd = mat instanceof THREE.MeshStandardMaterial
      const isLam = mat instanceof THREE.MeshLambertMaterial
      const isBas = mat instanceof THREE.MeshBasicMaterial
      if (!isStd && !isLam && !isBas) return mat
      const m = mat as THREE.MeshStandardMaterial & THREE.MeshLambertMaterial & THREE.MeshBasicMaterial
      if (m.map || m.normalMap || m.roughnessMap || m.metalnessMap || m.aoMap || m.alphaMap || m.emissiveMap) return mat
      if (m.emissive && m.emissive.getHex() !== 0 && (m.emissiveIntensity ?? 1) > 0) return mat
      const key = [
        mat.type,
        m.color ? m.color.getHexString() : 'none',
        isStd ? m.roughness.toFixed(2) : '',
        isStd ? m.metalness.toFixed(2) : '',
        isStd ? (m.envMapIntensity ?? 1).toFixed(2) : '',
        mat.side,
        mat.depthWrite ? 1 : 0,
        mat.alphaTest.toFixed(2),
        (m.flatShading ? 1 : 0),
        (m.wireframe ? 1 : 0),
      ].join('|')
      const cached = dedupCache.get(key)
      if (cached) return cached
      dedupCache.set(key, mat)
      return mat
    }

    scene.traverse(obj => {
      const mesh = obj as THREE.Mesh
      if (!mesh.material) return
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
      const hasLegacyGlsl = mats.some(
        m => m instanceof THREE.ShaderMaterial && !(m as { isNodeMaterial?: boolean }).isNodeMaterial,
      )
      if (hasLegacyGlsl) {
        mesh.visible = false
        console.info(`[Renderer] 已在 WebGPU 模式略過舊版 GLSL ShaderMaterial 物件：${mesh.name || mesh.type}`)
        return
      }

      // 1. 合併共用參數完全相同的靜態純色材質，減少 WebGPU 著色器與管線編譯數
      if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material.map(tryDeduplicateMaterial)
      } else {
        mesh.material = tryDeduplicateMaterial(mesh.material)
      }

      // 2. 預設 medium/low 畫質精簡非必要小物件的即時陰影投射（保留主建築、柱子、屋頂、大樹與角色陰影）
      if (pruneSmallShadows && mesh.castShadow && mesh.geometry) {
        if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere()
        const bs = mesh.geometry.boundingSphere
        if (bs) {
          mesh.getWorldScale(tmpScale)
          const maxScale = Math.max(Math.abs(tmpScale.x), Math.abs(tmpScale.y), Math.abs(tmpScale.z))
          if (bs.radius * maxScale < 0.85) {
            mesh.castShadow = false
          }
        }
      }
    })
  }

  compile(scene: THREE.Scene, camera: THREE.Camera): void {
    if (!this.ready) return
    this.sanitizeSceneForWebGPU(scene)
    if (this._isWebGPU && typeof (this.gl as WebGPURenderer).compileAsync === 'function') {
      void (this.gl as WebGPURenderer).compileAsync(scene, camera)
    } else if (this.gl instanceof THREE.WebGLRenderer) {
      this.gl.compile(scene, camera)
    }
  }

  async compileAsync(scene: THREE.Scene, camera: THREE.Camera, timeoutMs = 1500): Promise<void> {
    if (!this.ready || !this._isWebGPU) return
    this.sanitizeSceneForWebGPU(scene)
    if (typeof (this.gl as WebGPURenderer).compileAsync === 'function') {
      await Promise.race([
        (this.gl as WebGPURenderer).compileAsync(scene, camera),
        new Promise<void>(resolve => setTimeout(resolve, timeoutMs)),
      ])
    }
  }

  resize(): void {
    const w = this.canvas.clientWidth || window.innerWidth
    const h = this.canvas.clientHeight || window.innerHeight
    this.gl.setSize(w, h, false)
    if (this.camera instanceof THREE.PerspectiveCamera) {
      this.camera.aspect = w / h
      this.camera.updateProjectionMatrix()
    }
  }

  private ensurePostProcessing(scene: THREE.Scene, camera: THREE.Camera): PostProcessing | undefined {
    if (!this._isWebGPU || !this.preset.bloom || this.bloomFailed) return undefined
    if (this.postProcessing && this.postScene === scene && this.postCamera === camera) {
      return this.postProcessing
    }
    try {
      const pp = new PostProcessing(this.gl as WebGPURenderer)
      const scenePass = pass(scene, camera)
      const scenePassColor = scenePass.getTextureNode('output')
      // 柔和暖色 TSL Bloom 泛光（閾值 0.78 讓光翼星紋、頭飾金月、宮燈與星塵粒子散發柔和光暈，不致死白）
      const bloomPass = bloom(scenePassColor, 0.36, 0.45, 0.78)
      pp.outputNode = scenePassColor.add(bloomPass)
      this.postProcessing = pp
      this.postScene = scene
      this.postCamera = camera
      return pp
    } catch (err) {
      console.warn('[Renderer] TSL Bloom PostProcessing 初始化失敗，退回直接渲染：', err)
      this.bloomFailed = true
      this.postProcessing = undefined
      return undefined
    }
  }

  private updateWebGpuLightPool(scene: THREE.Scene, camera: THREE.Camera): void {
    const POOL_SIZE = this._isWebGPU ? 8 : (this.currentQuality === 'high' ? 8 : this.currentQuality === 'low' ? 2 : 4)
    let entry = this.lightPools.get(scene)
    const now = performance.now()
    if (!entry) {
      const pool: THREE.PointLight[] = []
      for (let i = 0; i < POOL_SIZE; i++) {
        const pl = new THREE.PointLight('#ffdca0', 0, 12, 1.8)
        pl.position.set(0, -100, 0)
        pl.userData.__pooledLight = true
        scene.add(pl)
        pool.push(pl)
      }
      entry = { pool, virtuals: new Set<THREE.PointLight>(), createdMs: now, lastScanMs: -1, frameCount: 0 }
      this.lightPools.set(scene, entry)
    }

    // 載入初期（前 12 秒）每幀掃描，確保任何分幀載入的新 PointLight 在送入 WebGPU 渲染前立刻隱藏並納管，
    // 防止單一漏網 PointLight 觸發 WebGPU LightsNode 全場景著色器重編譯。
    const wFlag = window as unknown as { __TEMPLE_RESCAN_LIGHTS__?: boolean }
    const forceScan = Boolean(wFlag.__TEMPLE_RESCAN_LIGHTS__)
    if (forceScan) wFlag.__TEMPLE_RESCAN_LIGHTS__ = false
    const scanInterval = now - entry.createdMs < 12000 ? 0 : 1500
    if (forceScan || entry.lastScanMs < 0 || now - entry.lastScanMs >= scanInterval) {
      entry.lastScanMs = now
      scene.traverse(obj => {
        if ((obj as THREE.PointLight).isPointLight && !obj.userData.__pooledLight) {
          const pl = obj as THREE.PointLight
          entry!.virtuals.add(pl)
          if (pl.visible) pl.visible = false
        }
      })
    }

    // 每 2 幀依攝影機距離挑選出最近的 8 盞啟用中點光源同步到固定光源池
    entry.frameCount += 1
    if (entry.frameCount > 2 && entry.frameCount % 2 !== 0) return

    const camPos = camera.position
    const candidates: { light: THREE.PointLight; wx: number; wy: number; wz: number; score: number }[] = []
    for (const vl of entry.virtuals) {
      if (vl.intensity <= 0.01) continue
      // 檢查祖先鏈是否有隱藏（排除自身，因自身刻意設 visible=false）
      let p = vl.parent
      let hidden = false
      while (p) {
        if (!p.visible) {
          hidden = true
          break
        }
        p = p.parent
      }
      if (hidden) continue
      vl.getWorldPosition(this.tmpLightPos)
      const dx = this.tmpLightPos.x - camPos.x
      const dy = this.tmpLightPos.y - camPos.y
      const dz = this.tmpLightPos.z - camPos.z
      const distSq = dx * dx + dy * dy + dz * dz
      const maxRange = vl.distance > 0 ? vl.distance + 24 : 50
      if (distSq > maxRange * maxRange) continue
      candidates.push({
        light: vl,
        wx: this.tmpLightPos.x,
        wy: this.tmpLightPos.y,
        wz: this.tmpLightPos.z,
        score: distSq / Math.max(0.4, vl.intensity),
      })
    }
    candidates.sort((a, b) => a.score - b.score)
    for (let i = 0; i < POOL_SIZE; i++) {
      const slot = entry.pool[i]
      const c = candidates[i]
      if (c) {
        slot.position.set(c.wx, c.wy, c.wz)
        slot.color.copy(c.light.color)
        slot.intensity = c.light.intensity
        slot.distance = c.light.distance
        slot.decay = c.light.decay
      } else {
        slot.intensity = 0
      }
    }
  }

  render(scene: THREE.Scene, camera: THREE.Camera): void {
    if (!this.ready) return
    this.camera = camera
    const w = this.canvas.clientWidth || window.innerWidth
    const h = this.canvas.clientHeight || window.innerHeight
    if (camera instanceof THREE.PerspectiveCamera && Math.abs(camera.aspect - w / h) > 1e-3) {
      camera.aspect = w / h
      camera.updateProjectionMatrix()
    }
    this.sanitizeSceneForWebGPU(scene)
    this.updateWebGpuLightPool(scene, camera)
    // 單幀統計：關閉 autoReset，於每幀開始手動 reset，渲染後讀取真實 drawCalls / triangles（含陰影與後處理通道）
    this.gl.info.autoReset = false
    this.gl.info.reset()
    const pp = this.ensurePostProcessing(scene, camera)
    let rendered = false
    if (pp) {
      try {
        pp.render()
        rendered = true
      } catch (err) {
        console.warn('[Renderer] TSL Bloom 渲染異常，退回直接渲染：', err)
        this.bloomFailed = true
        this.postProcessing = undefined
      }
    }
    if (!rendered) this.gl.render(scene, camera)
    this.recordFrameStats()
  }

  private statsFrames = 0
  private statsStart = 0

  private recordFrameStats(): void {
    const now = performance.now()
    if (this.statsStart === 0) this.statsStart = now
    this.statsFrames += 1
    const info = this.gl.info.render as { drawCalls?: number; calls?: number; triangles?: number }
    const w = window as unknown as { __TEMPLE_RENDER_STATS__?: { drawCalls: number; triangles: number; fps: number } }
    const prevFps = w.__TEMPLE_RENDER_STATS__?.fps ?? 0
    let fps = prevFps
    if (now - this.statsStart >= 1000) {
      fps = Math.round((this.statsFrames * 1000) / (now - this.statsStart))
      this.statsFrames = 0
      this.statsStart = now
    }
    w.__TEMPLE_RENDER_STATS__ = {
      drawCalls: info.drawCalls ?? info.calls ?? 0,
      triangles: info.triangles ?? 0,
      fps,
    }
  }
}
