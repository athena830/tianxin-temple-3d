import * as THREE from 'three'
import { WebGPURenderer } from 'three/webgpu'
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
  readonly gl: WebGPURenderer
  private preset: Preset
  private currentQuality: Quality
  private camera?: THREE.Camera
  private ready = false
  private _isWebGPU = false
  private readonly sanitizedScenes = new WeakSet<THREE.Scene>()

  constructor(readonly canvas: HTMLCanvasElement, quality: Quality) {
    this.currentQuality = quality
    this.preset = QUALITY_PRESETS[quality]
    this.gl = new WebGPURenderer({
      canvas,
      antialias: this.preset.antialias,
      powerPreference: 'high-performance',
    })
    this.gl.outputColorSpace = THREE.SRGBColorSpace
    this.gl.toneMapping = THREE.ACESFilmicToneMapping
    this.gl.toneMappingExposure = 1
    this.gl.shadowMap.type = THREE.PCFShadowMap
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

    const navGpu = (navigator as Navigator & { gpu?: { requestAdapter(): Promise<unknown> } }).gpu
    if (!navGpu) {
      console.warn('[Renderer] navigator.gpu 不可用（可能為非安全連線或瀏覽器未啟用 WebGPU），將由 WebGPURenderer 自動退回相容後端。')
    } else {
      try {
        const adapter = await navGpu.requestAdapter()
        if (!adapter) {
          console.warn('[Renderer] 無法取得 WebGPU GPUAdapter，將由 WebGPURenderer 自動退回相容後端。')
        }
      } catch (err) {
        console.warn('[Renderer] navigator.gpu.requestAdapter() 檢核異常：', err)
      }
    }

    await this.gl.init()
    this.ready = true

    const backend = this.gl.backend as { isWebGPUBackend?: boolean } | undefined
    this._isWebGPU = backend?.isWebGPUBackend === true
    const backendTag = this._isWebGPU ? 'WebGPU' : 'WebGL2'
    ;(window as unknown as { __TEMPLE_RENDERER_BACKEND__?: string }).__TEMPLE_RENDERER_BACKEND__ = backendTag
    const verBadge = document.getElementById('app-version')
    if (verBadge && !verBadge.textContent?.includes(backendTag)) {
      verBadge.textContent = `${verBadge.textContent?.trim() ?? ''} · ${backendTag}`
    }
    console.info(`[Renderer] WebGPURenderer 初始化完成，目前後端：${this._isWebGPU ? 'WebGPU' : 'WebGL2 (fallback)'}`)

    this.resize()
    return { isWebGPU: this._isWebGPU }
  }

  /** 執行 WebGPU Compute Shader 計算任務（僅於 WebGPU 後端啟用） */
  compute(computeNode: unknown): void {
    if (!this.ready || !this._isWebGPU || !computeNode) return
    this.gl.compute(computeNode as Parameters<WebGPURenderer['compute']>[0])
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
  private sanitizeSceneForWebGPU(scene: THREE.Scene): void {
    if (!this._isWebGPU || this.sanitizedScenes.has(scene)) return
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
    void this.gl.compileAsync(scene, camera)
  }

  async compileAsync(scene: THREE.Scene, camera: THREE.Camera): Promise<void> {
    if (!this.ready) return
    this.sanitizeSceneForWebGPU(scene)
    if (typeof this.gl.compileAsync === 'function') {
      await this.gl.compileAsync(scene, camera)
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
    this.gl.render(scene, camera)
  }
}
