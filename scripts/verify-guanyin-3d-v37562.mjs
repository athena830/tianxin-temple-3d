import { chromium } from 'playwright'
import { join } from 'node:path'

const artifactDir = 'C:/Users/Aaron/.gemini/antigravity/brain/9deda20f-4636-408c-9db4-d0794dd2af98'

async function pause(ms) {
  return new Promise(r => setTimeout(r, ms))
}

async function run() {
  console.log('--- Starting Main Hall 3D Guanyin Verification (VER 3.75.62) ---')
  const browser = await chromium.launch({ channel: 'chrome', headless: true })

  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  })
  const page = await context.newPage()

  const errors = []
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  page.on('pageerror', err => errors.push(err.message))

  await page.goto('http://127.0.0.1:5173/', { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => !!window.__game?.game?.world?.scene, { timeout: 30000 })
  await pause(800)

  const beginBtn = await page.$('button[data-act="begin"]')
  if (beginBtn && await beginBtn.isVisible()) {
    await beginBtn.click()
    await pause(400)
  }
  const enterBtn = await page.$('button[data-act="enter"]')
  if (enterBtn && await enterBtn.isVisible()) {
    await enterBtn.click()
    await pause(1200)
  }

  // Wait for guanyin 3D model to be placed
  await page.waitForFunction(() => {
    const scene = window.__game?.game?.world?.scene
    if (!scene) return false
    let found = false
    scene.traverse(obj => {
      if (obj.name === 'main-guanyin-3d') found = true
    })
    return found
  }, { timeout: 15000 })
  await pause(600)

  // Inspect model position and size in scene
  const modelInfo = await page.evaluate(() => {
    const game = window.__game.game
    const scene = game.world.scene
    let model = null
    scene.traverse(obj => {
      if (obj.name === 'main-guanyin-3d') model = obj
    })
    if (!model) return null
    const pos = game.world.getGuanyinStatueWorldPos()
    const meshes = []
    model.traverse(o => {
      if (o.isMesh) meshes.push(o.name || 'mesh')
    })
    const mats = []
    model.traverse(o => {
      if (o.isMesh) {
        const arr = Array.isArray(o.material) ? o.material : [o.material]
        arr.forEach(mat => mats.push({ type: mat.type, side: mat.side, transparent: mat.transparent, opacity: mat.opacity, alphaTest: mat.alphaTest }))
      }
    })
    const nearby = []
    scene.traverse(o => {
      if (o.isMesh && o.visible) {
        const wp = o.getWorldPosition(new o.position.constructor())
        if (Math.abs(wp.x) < 2.2 && wp.z < -13.0 && wp.z > -16.5 && wp.y > 2.5) {
          nearby.push({ type: o.geometry?.type, wp: { x: +wp.x.toFixed(2), y: +wp.y.toFixed(2), z: +wp.z.toFixed(2) } })
        }
      }
    })
    return {
      worldPos: pos,
      meshCount: meshes.length,
      scale: { x: model.scale.x, y: model.scale.y, z: model.scale.z },
      position: { x: model.position.x, y: model.position.y, z: model.position.z },
      mats,
      nearby,
    }
  })
  console.log('Main Guanyin 3D Info:', modelInfo)

  // Teleport player inside Main Hall right in front of the incense burner looking at Guanyin
  await page.evaluate(() => {
    const game = window.__game.game
    const pos = game.world.getGuanyinStatueWorldPos()
    // Stop auto-walk/explore if any, and position camera inside main hall looking at Guanyin
    game.setHeroCamera?.(false)
    if (game.body) {
      game.body.setTranslation({ x: pos.x, y: 1.0, z: pos.z + 5.2 }, true)
    }
    if (game.camera) {
      game.camera.position.set(pos.x, 3.6, pos.z + 5.4)
      game.camera.lookAt(pos.x, 3.4, pos.z)
    }
  })
  await pause(600)

  // Ensure camera stays aimed at Guanyin right before screenshot (override 1 frame of render loop if needed)
  await page.evaluate(() => {
    const game = window.__game.game
    const pos = game.world.getGuanyinStatueWorldPos()
    game.heroCameraMode = true
    game.camera.position.set(pos.x, 3.85, pos.z + 6.4)
    game.camera.lookAt(pos.x, 3.25, pos.z)
    game.renderer.render(game.world.scene, game.camera)
  })
  await pause(300)

  const hallPic = join(artifactDir, 'guanyin_3d_main_hall_v37562.png')
  await page.screenshot({ path: hallPic })
  console.log(`Saved Main Hall 3D Guanyin screenshot: ${hallPic}`)

  if (errors.length > 0) {
    console.warn('Console/Page errors:', errors)
  } else {
    console.log('0 console/page errors!')
  }

  await context.close()
  await browser.close()
  console.log('--- Verification Finished ---')
}

run().catch(err => {
  console.error('Verification failed:', err)
  process.exit(1)
})
