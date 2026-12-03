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

    if (isIOS || !hasNavGpu) {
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
    this.gl.shadowMap.type = THREE.PCFSoftShadowMap
    this.applyQuality(quality)
    window.addEventListener('resize', () => this.resize())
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
  async init(): Promise<{ isWebGPU: boolean }> {
    if (this.ready) return { isWebGPU: this._isWebGPU }

    if (this.gl instanceof THREE.WebGLRenderer) {
      this._isWebGPU = false
    } else {
      const navGpu = (navigator as Navigator & { gpu?: { requestAdapter(): Promise<unknown> } }).gpu
      if (!navGpu) {
        console.warn('[Renderer] navigator.gpu 不可用，將退回相容後端。')
      } else {
        try {
          const adapter = await navGpu.requestAdapter()
          if (!adapter) {
            console.warn('[Renderer] 無法取得 WebGPU GPUAdapter，將退回相容後端。')
          }
        } catch (err) {
          console.warn('[Renderer] navigator.gpu.requestAdapter() 檢核異常：', err)
        }
      }
      await this.gl.init()
      const backend = (this.gl as WebGPURenderer).backend as { isWebGPUBackend?: boolean } | undefined
      this._isWebGPU = backend?.isWebGPUBackend === true
    }

    this.ready = true
    const backendTag = this._isWebGPU ? 'WebGPU' : 'WebGL2'
    ;(window as unknown as { __TEMPLE_RENDERER_BACKEND__?: string; __TEMPLE_NATIVE_WEBGPU__?: boolean }).__TEMPLE_RENDERER_BACKEND__ = backendTag
    ;(window as unknown as { __TEMPLE_NATIVE_WEBGPU__?: boolean }).__TEMPLE_NATIVE_WEBGPU__ = this._isWebGPU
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
    ;(this.gl as WebGPURenderer).compute(computeNode as Parameters<WebGPURenderer['compute']>[0])
  }

  applyQuality(quality: Quality): void {
    this.currentQuality = quality
    this.preset = QUALITY_PRESETS[quality]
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

  async compileAsync(scene: THREE.Scene, camera: THREE.Camera): Promise<void> {
    if (!this.ready || !this._isWebGPU) return
    this.sanitizeSceneForWebGPU(scene)
    if (typeof (this.gl as WebGPURenderer).compileAsync === 'function') {
      await (this.gl as WebGPURenderer).compileAsync(scene, camera)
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
    if (!this._isWebGPU || this.bloomFailed) return undefined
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
