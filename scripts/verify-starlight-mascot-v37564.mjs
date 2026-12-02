import { chromium } from 'playwright'
import { join } from 'node:path'

const artifactDir = 'C:/Users/Aaron/.gemini/antigravity/brain/9deda20f-4636-408c-9db4-d0794dd2af98'

async function pause(ms) {
  return new Promise(r => setTimeout(r, ms))
}

async function run() {
  console.log('--- Starting Starlight Mascot Verification (VER 3.75.64) ---')
  const browser = await chromium.launch({ channel: 'chrome', headless: true })

  // 1. Desktop (1440 x 900)
  console.log('\n=== Testing Desktop (1440 x 900) ===')
  const desktopContext = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const deskPage = await desktopContext.newPage()
  const deskErrors = []
  deskPage.on('console', msg => { if (msg.type() === 'error') deskErrors.push(msg.text()) })
  deskPage.on('pageerror', err => deskErrors.push(err.message))

  await deskPage.goto('http://127.0.0.1:5173/', { waitUntil: 'domcontentloaded' })
  await deskPage.waitForFunction(() => !!window.__game?.game?.world?.scene, { timeout: 30000 })
  await pause(800)

  const deskBegin = await deskPage.$('button[data-act="begin"]')
  if (deskBegin && await deskBegin.isVisible()) { await deskBegin.click(); await pause(400) }
  const deskEnter = await deskPage.$('button[data-act="enter"]')
  if (deskEnter && await deskEnter.isVisible()) { await deskEnter.click(); await pause(1000) }

  // Wait for starlight-mascot-glb to be loaded in temple scene
  await deskPage.waitForFunction(() => {
    const scene = window.__game?.game?.world?.scene
    if (!scene) return false
    let found = false
    scene.traverse(obj => { if (obj.name === 'starlight-mascot-glb') found = true })
    return found
  }, { timeout: 15000 })
  await pause(500)

  // Turn player 180 deg temporarily so we get a clear close-up of the front face & worship pose
  await deskPage.evaluate(() => {
    const game = window.__game.game
    let mascot = null
    game.world.scene.traverse(o => { if (o.name === 'starlight-mascot-wrapper') mascot = o })
    if (!mascot) return
    // Rotate the chibi root toward the rear camera (+Z) to inspect face, star crown, and incense worship pose
    mascot.parent.rotation.y = 0
    const wp = mascot.getWorldPosition(new mascot.position.constructor())
    game.heroCameraMode = true
    game.camera.position.set(wp.x + 0.55, wp.y + 0.95, wp.z + 1.85)
    game.camera.lookAt(wp.x, wp.y + 0.68, wp.z)
    game.renderer.render(game.world.scene, game.camera)
  })
  await pause(300)
  const deskFrontPic = join(artifactDir, 'starlight_mascot_front_desktop_v37564.png')
  await deskPage.screenshot({ path: deskFrontPic })
  console.log(`Saved desktop front screenshot: ${deskFrontPic}`)

  // Test Market World mascot
  await deskPage.evaluate(() => {
    window.__game.sceneManager.enterMarket()
  })
  await deskPage.waitForFunction(() => window.__game?.sceneManager?.world === 'market', { timeout: 20000 })
  await pause(2200)

  await deskPage.waitForFunction(() => {
    const scene = window.__game?.game?.world?.scene
    if (!scene) return false
    let found = false
    scene.traverse(obj => { if (obj.name === 'starlight-mascot-glb') found = true })
    return found
  }, { timeout: 15000 })
  await pause(800)

  const marketBackPic = join(artifactDir, 'starlight_mascot_market_desktop_v37564.png')
  await deskPage.screenshot({ path: marketBackPic })
  console.log(`Saved market desktop screenshot: ${marketBackPic}`)

  if (deskErrors.length > 0) throw new Error(`Desktop errors: ${deskErrors.join('; ')}`)
  await desktopContext.close()

  // 2. Mobile (390 x 844)
  console.log('\n=== Testing Mobile (390 x 844) ===')
  const mobileContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.5 Mobile/15E148 Safari/604.1',
    isMobile: true,
    hasTouch: true,
  })
  const mobilePage = await mobileContext.newPage()
  const mobErrors = []
  mobilePage.on('console', msg => { if (msg.type() === 'error') mobErrors.push(msg.text()) })
  mobilePage.on('pageerror', err => mobErrors.push(err.message))

  await mobilePage.goto('http://127.0.0.1:5173/', { waitUntil: 'domcontentloaded' })
  await mobilePage.waitForFunction(() => !!window.__game?.game?.world?.scene, { timeout: 30000 })
  await pause(800)

  const mobBegin = await mobilePage.$('button[data-act="begin"]')
  if (mobBegin && await mobBegin.isVisible()) { await mobBegin.click(); await pause(400) }
  const mobEnter = await mobilePage.$('button[data-act="enter"]')
  if (mobEnter && await mobEnter.isVisible()) { await mobEnter.click(); await pause(1000) }

  await mobilePage.waitForFunction(() => {
    const scene = window.__game?.game?.world?.scene
    if (!scene) return false
    let found = false
    scene.traverse(obj => { if (obj.name === 'starlight-mascot-glb') found = true })
    return found
  }, { timeout: 15000 })
  await pause(500)

  // Verify no horizontal overflow
  const hasOverflow = await mobilePage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
  console.log('[mobile] Has horizontal overflow:', hasOverflow)
  if (hasOverflow) throw new Error('Mobile has horizontal overflow!')

  const mobPic = join(artifactDir, 'starlight_mascot_mobile_v37564.png')
  await mobilePage.screenshot({ path: mobPic })
  console.log(`Saved mobile screenshot: ${mobPic}`)

  if (mobErrors.length > 0) throw new Error(`Mobile errors: ${mobErrors.join('; ')}`)
  await mobileContext.close()

  await browser.close()
  console.log('\n--- All Starlight Mascot Tests Passed Successfully! ---')
}

run().catch(err => {
  console.error('Verification failed:', err)
  process.exit(1)
})
