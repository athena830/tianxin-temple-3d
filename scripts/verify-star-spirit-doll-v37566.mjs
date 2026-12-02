import { chromium } from 'playwright'
import { join } from 'node:path'

const artifactDir = 'C:/Users/Aaron/.gemini/antigravity/brain/9deda20f-4636-408c-9db4-d0794dd2af98'

async function pause(ms) {
  return new Promise(r => setTimeout(r, ms))
}

async function run() {
  console.log('--- Starting Star Spirit Doll Verification (VER 3.75.66) ---')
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

  // Verify star-cloak-messenger exists in TempleWorld
  const templeDetails = await deskPage.evaluate(() => {
    const scene = window.__game.game.world.scene
    let doll = null
    scene.traverse(o => { if (o.name === 'star-cloak-messenger' || o.name === 'external-star-spirit-doll') doll = o })
    if (!doll) return null
    const children = []
    doll.traverse(o => { if (o.name) children.push(o.name) })
    return { found: true, name: doll.name, visible: doll.visible, namedNodes: children }
  })
  console.log('[desktop] Temple Star Spirit Doll:', templeDetails)
  if (!templeDetails || !templeDetails.found) throw new Error('Star Spirit Doll not found in temple!')

  // Enter Market World and take normal view + close-up front screenshot
  await deskPage.evaluate(() => {
    window.__game.sceneManager.enterMarket()
  })
  await deskPage.waitForFunction(() => window.__game?.sceneManager?.world === 'market', { timeout: 20000 })
  await pause(2400)

  const deskMarketPic = join(artifactDir, 'star_spirit_doll_desktop_v37566.png')
  await deskPage.screenshot({ path: deskMarketPic })
  console.log(`Saved desktop market screenshot: ${deskMarketPic}`)

  // Take a crisp close-up of the doll's front face & hands by turning the doll toward camera briefly
  const closeupInfo = await deskPage.evaluate(() => {
    const game = window.__game.game
    const world = game.world
    const scene = world.scene
    const cam = game.camera
    let doll = null
    scene.traverse(o => { if (o.name === 'star-cloak-messenger' || o.name === 'external-star-spirit-doll') doll = o })
    if (!doll) return null
    const playerRoot = doll.parent
    const pos = playerRoot.position.clone()
    // Face +Z toward camera positioned at pos + (0, 0.85, 2.1)
    playerRoot.rotation.y = 0
    cam.position.set(pos.x, pos.y + 0.85, pos.z + 2.15)
    cam.lookAt(pos.x, pos.y + 0.72, pos.z)
    game.renderer.render(scene, cam)
    return { pos: [pos.x, pos.y, pos.z] }
  })
  console.log('[desktop] Closeup rendered:', closeupInfo)
  const deskCloseupPic = join(artifactDir, 'star_spirit_doll_closeup_v37566.png')
  await deskPage.screenshot({ path: deskCloseupPic })
  console.log(`Saved desktop closeup screenshot: ${deskCloseupPic}`)

  console.log('[desktop] Console/Page errors:', deskErrors)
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

  const hasOverflow = await mobilePage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
  console.log('[mobile] Has horizontal overflow:', hasOverflow)
  if (hasOverflow) throw new Error('Mobile has horizontal overflow!')

  const mobPic = join(artifactDir, 'star_spirit_doll_mobile_v37566.png')
  await mobilePage.screenshot({ path: mobPic })
  console.log(`Saved mobile screenshot: ${mobPic}`)
  console.log('[mobile] Console/Page errors:', mobErrors)
  await mobileContext.close()

  await browser.close()

  if (deskErrors.length > 0 || mobErrors.length > 0) {
    throw new Error(`Errors found! Desktop: ${deskErrors.join('; ')} | Mobile: ${mobErrors.join('; ')}`)
  }
  console.log('\n--- All Star Spirit Doll Tests Passed Successfully! ---')
}

run().catch(err => {
  console.error('Verification failed:', err)
  process.exit(1)
})
