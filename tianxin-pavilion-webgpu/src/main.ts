import './style.css'
import * as THREE from 'three/webgpu'
import { uniform } from 'three/tsl'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { createBluestoneMaps, createSkyEquirectTexture } from './textures.ts'
import { createGpuFireflySystem, createWetCourtyardFloor } from './gpu-effects.ts'
import { buildPavilionAndBamboo } from './pavilion-scene.ts'

// 首屏正前方全貌構圖（1440×900 基準：完整收入雙層琉璃瓦頂、明月、匾額、荷花缸、石階、仙姑與月華仙子）
const PANORAMA_POS = new THREE.Vector3(0, 3.8, 12.6)
const PANORAMA_TARGET = new THREE.Vector3(0, 2.7, 0)
// 案前棋局特寫（清楚呈現花梨木象棋盤、32 枚立體棋子與正面端坐之天心仙姑）
const CHESS_POS = new THREE.Vector3(0.38, 1.96, 1.56)
const CHESS_TARGET = new THREE.Vector3(0, 1.32, -0.05)

function showWebGPUError(reason: string): void {
  const overlay = document.getElementById('webgpu-error')
  const msgEl = document.getElementById('webgpu-error-msg')
  if (msgEl) msgEl.textContent = reason
  if (overlay) overlay.hidden = false
}

async function bootstrap(): Promise<void> {
  const canvas = document.getElementById('gpu-canvas') as HTMLCanvasElement | null
  if (!canvas) {
    showWebGPUError('找不到繪圖畫布 (#gpu-canvas)，無法啟動渲染管線。')
    return
  }

  // 啟動前 WebGPU 嚴格型別守衛（禁止靜默降級 WebGL）
  const navGpu = (navigator as Navigator & { gpu?: { requestAdapter(): Promise<unknown> } }).gpu
  if (!navGpu) {
    showWebGPUError(
      '您的瀏覽器或裝置尚未啟用 WebGPU（navigator.gpu 不可用）。本作品強制採用 WebGPU，請使用支援 WebGPU 的最新版桌面 Chrome／Edge 並於安全連線（localhost 或 HTTPS）開啟。',
    )
    return
  }

  const adapter = await navGpu.requestAdapter()
  if (!adapter) {
    showWebGPUError('無法取得可用的 WebGPU 硬體介面卡（GPUAdapter 為空），請確認顯示卡驅動與瀏覽器硬體加速設定。')
    return
  }

  const renderer = new THREE.WebGPURenderer({
    canvas,
    antialias: true,
    forceWebGL: false,
  })
  renderer.setPixelRatio(1)
  renderer.setSize(window.innerWidth, window.innerHeight)
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.08
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  renderer.info.autoReset = false

  await renderer.init()

  const backendGuard = renderer.backend as { isWebGPUBackend?: boolean }
  if (backendGuard.isWebGPUBackend !== true) {
    showWebGPUError('繪圖後端檢查未通過：目前系統退回至非 WebGPU 後端（禁止 WebGL 退回模式），已停止渲染。')
    renderer.dispose()
    return
  }

  const scene = new THREE.Scene()
  const duskSkyTex = createSkyEquirectTexture(false)
  const nightSkyTex = createSkyEquirectTexture(true)
  // 預設進入深藍夜空與明月意境
  scene.background = nightSkyTex
  scene.environment = nightSkyTex
  scene.environmentIntensity = 0.65

  const fog = new THREE.FogExp2('#0c1526', 0.014)
  scene.fog = fog

  const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.15, 500)
  camera.position.copy(PANORAMA_POS)

  const controls = new OrbitControls(camera, canvas)
  controls.target.copy(PANORAMA_TARGET)
  controls.enableDamping = true
  controls.dampingFactor = 0.06
  controls.minPolarAngle = THREE.MathUtils.degToRad(12)
  controls.maxPolarAngle = THREE.MathUtils.degToRad(86)
  controls.minDistance = 3.5
  controls.maxDistance = 28
  controls.update()

  // 月光主方向光（照亮雙層琉璃瓦釉面高光與青石磚長陰影）與柔和半球光
  const moonDir = new THREE.Vector3(-0.35, 0.58, -0.74).normalize()
  const keyLight = new THREE.DirectionalLight('#9ab8e8', 1.25)
  keyLight.position.copy(moonDir).multiplyScalar(24)
  keyLight.castShadow = true
  keyLight.shadow.mapSize.set(2048, 2048)
  keyLight.shadow.camera.near = 1
  keyLight.shadow.camera.far = 65
  keyLight.shadow.camera.left = -16
  keyLight.shadow.camera.right = 16
  keyLight.shadow.camera.top = 16
  keyLight.shadow.camera.bottom = -16
  keyLight.shadow.bias = -0.0005
  scene.add(keyLight)

  const hemiLight = new THREE.HemisphereLight('#5674a8', '#222834', 0.85)
  scene.add(hemiLight)

  // 共享 Uniforms
  const uWindStrength = uniform(0.85)
  const uCandleIntensity = uniform(1.15)

  // 大面積青石磚廣場地坪（TSL 微濕反光與縫隙月光）
  const bluestoneMaps = createBluestoneMaps()
  const courtyard = createWetCourtyardFloor(bluestoneMaps, scene, 1024 / 1440)
  scene.add(courtyard.mesh)

  // 復用玉皇宮既有資產：重簷八角亭、匾額、荷花缸、象棋桌、天心仙姑、月華仙子、翠竹、櫻花樹與明月
  const pavilion = buildPavilionAndBamboo(uWindStrength, uCandleIntensity)
  scene.add(pavilion.group)

  // 1,500 顆 WebGPU Compute Shader 金色與淡藍靈氣光塵粒子
  const fireflies = createGpuFireflySystem(1500)
  scene.add(fireflies.points)

  // UI 監測與控制綁定
  const metricBackend = document.getElementById('metric-backend')!
  const metricFps = document.getElementById('metric-fps')!
  const metricDraws = document.getElementById('metric-draws')!
  const metricTris = document.getElementById('metric-tris')!
  const metricParticles = document.getElementById('metric-particles')!

  metricBackend.textContent = 'WebGPU（已驗證）'
  metricParticles.textContent = fireflies.count.toLocaleString('en-US')

  const ctrlCandle = document.getElementById('ctrl-candle') as HTMLInputElement
  const valCandle = document.getElementById('val-candle')!
  const ctrlParticles = document.getElementById('ctrl-particles') as HTMLInputElement
  const ctrlPause = document.getElementById('ctrl-pause') as HTMLInputElement

  const btnTime = document.getElementById('btn-time') as HTMLButtonElement
  const btnView = document.getElementById('btn-view') as HTMLButtonElement
  const btnReset = document.getElementById('btn-reset') as HTMLButtonElement

  let isNight = true
  let nightBlend = 1
  let isChessView = false
  let isPaused = false
  let particlesEnabled = true
  let candleUserMult = 1.0
  let cameraAnimating = false
  const camTargetPos = new THREE.Vector3().copy(PANORAMA_POS)
  const camTargetLook = new THREE.Vector3().copy(PANORAMA_TARGET)

  ctrlCandle.addEventListener('input', () => {
    candleUserMult = parseFloat(ctrlCandle.value)
    valCandle.textContent = candleUserMult.toFixed(1)
  })

  ctrlParticles.addEventListener('change', () => {
    particlesEnabled = ctrlParticles.checked
    fireflies.points.visible = particlesEnabled
    metricParticles.textContent = particlesEnabled ? fireflies.count.toLocaleString('en-US') : '0'
  })

  ctrlPause.addEventListener('change', () => {
    isPaused = ctrlPause.checked
  })

  btnTime.addEventListener('click', () => {
    isNight = !isNight
    btnTime.classList.toggle('is-active', isNight)
    scene.background = isNight ? nightSkyTex : duskSkyTex
    scene.environment = isNight ? nightSkyTex : duskSkyTex
    pavilion.moonGroup.visible = isNight
  })

  btnView.addEventListener('click', () => {
    isChessView = !isChessView
    btnView.classList.toggle('is-active', isChessView)
    camTargetPos.copy(isChessView ? CHESS_POS : PANORAMA_POS)
    camTargetLook.copy(isChessView ? CHESS_TARGET : PANORAMA_TARGET)
    controls.minDistance = isChessView ? 1.2 : 3.5
    cameraAnimating = true
  })

  btnReset.addEventListener('click', () => {
    isChessView = false
    btnView.classList.remove('is-active')
    controls.minDistance = 3.5
    camTargetPos.copy(PANORAMA_POS)
    camTargetLook.copy(PANORAMA_TARGET)
    cameraAnimating = true
  })

  controls.addEventListener('start', () => {
    cameraAnimating = false
  })

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight
    camera.updateProjectionMatrix()
    renderer.setSize(window.innerWidth, window.innerHeight)
  })

  const FIXED_DT = 1 / 120
  let accumulator = 0
  let lastNow = performance.now()
  let simTime = 0
  let fpsFrames = 0
  let fpsTimer = 0

  const duskFogColor = new THREE.Color('#2f4052')
  const nightFogColor = new THREE.Color('#0c1526')
  const duskLightColor = new THREE.Color('#ffbe88')
  const nightLightColor = new THREE.Color('#9ab8e8')

  const stepPhysics = (dt: number) => {
    simTime += dt

    const targetNight = isNight ? 1 : 0
    nightBlend += (targetNight - nightBlend) * Math.min(1, dt * 3.5)

    fog.color.copy(duskFogColor).lerp(nightFogColor, nightBlend)
    keyLight.color.copy(duskLightColor).lerp(nightLightColor, nightBlend)
    keyLight.intensity = THREE.MathUtils.lerp(1.55, 1.15, nightBlend)
    hemiLight.intensity = THREE.MathUtils.lerp(1.05, 0.82, nightBlend)
    scene.environmentIntensity = THREE.MathUtils.lerp(0.85, 0.65, nightBlend)

    const nightWarmBoost = THREE.MathUtils.lerp(0.95, 1.32, nightBlend)
    const effectiveCandle = candleUserMult * nightWarmBoost
    uCandleIntensity.value = effectiveCandle
    fireflies.uBrightness.value = THREE.MathUtils.lerp(0.85, 1.35, nightBlend)

    const flicker = 0.95 + Math.sin(simTime * 6.5) * 0.04 + Math.sin(simTime * 12.7) * 0.02
    pavilion.interiorLights[0].intensity = 4.2 * effectiveCandle * flicker
    pavilion.interiorLights[1].intensity = 2.4 * effectiveCandle * flicker

    pavilion.updateLanterns(dt, simTime, 0.85)
    pavilion.moonFairy.update(dt, simTime, 0, false, 0)

    if (cameraAnimating) {
      const alpha = Math.min(1, dt * 4.5)
      camera.position.lerp(camTargetPos, alpha)
      controls.target.lerp(camTargetLook, alpha)
      if (camera.position.distanceTo(camTargetPos) < 0.01 && controls.target.distanceTo(camTargetLook) < 0.01) {
        camera.position.copy(camTargetPos)
        controls.target.copy(camTargetLook)
        cameraAnimating = false
      }
    }
  }

  const animate = (now: number) => {
    requestAnimationFrame(animate)

    const frameDt = Math.min(0.05, Math.max(0, (now - lastNow) / 1000))
    lastNow = now

    if (!isPaused) {
      accumulator += frameDt
      while (accumulator >= FIXED_DT) {
        stepPhysics(FIXED_DT)
        accumulator -= FIXED_DT
      }
      if (particlesEnabled) {
        fireflies.uDt.value = frameDt
        renderer.compute(fireflies.computeUpdate)
      }
    } else if (cameraAnimating) {
      stepPhysics(FIXED_DT)
    }

    controls.update()
    // 確保鏡頭最低高度保持在廣場地面之上 (y >= 0.4)
    if (camera.position.y < 0.4) camera.position.y = 0.4

    // 每幀手動重置並統計真實 Draw Calls 與 Triangles
    renderer.info.reset()
    renderer.render(scene, camera)

    fpsFrames += 1
    fpsTimer += frameDt
    if (fpsTimer >= 0.35) {
      const fps = Math.round(fpsFrames / fpsTimer)
      const renderInfo = renderer.info.render as { drawCalls?: number; calls: number; triangles: number }
      metricFps.textContent = `${fps} FPS`
      metricDraws.textContent = String(renderInfo.drawCalls ?? renderInfo.calls)
      metricTris.textContent = renderInfo.triangles.toLocaleString('en-US')
      fpsFrames = 0
      fpsTimer = 0
    }
  }

  requestAnimationFrame(animate)
}

bootstrap().catch(err => {
  showWebGPUError(`WebGPU 初始化發生未預期錯誤：${err instanceof Error ? err.message : String(err)}`)
})
