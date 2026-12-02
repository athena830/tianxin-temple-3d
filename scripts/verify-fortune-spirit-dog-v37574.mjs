import { chromium } from 'playwright'
import { join } from 'node:path'

const artifactDir = 'C:/Users/Aaron/.gemini/antigravity/brain/9deda20f-4636-408c-9db4-d0794dd2af98'

async function pause(ms) {
  return new Promise(r => setTimeout(r, ms))
}

async function run() {
  console.log('--- Starting Fortune Spirit Dog Verification (VER 3.75.74) ---')
  const browser = await chromium.launch({ channel: 'chrome', headless: true })

  // 1. Desktop (1440 x 900)
  console.log('\n=== Testing Desktop (1440 x 900) ===')
  const desktopContext = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const deskPage = await desktopContext.newPage()
  const deskErrors = []
  deskPage.on('console', msg => { if (msg.type() === 'error') { console.error('[desk console.error]', msg.text()); deskErrors.push(msg.text()) } })
  deskPage.on('pageerror', err => { console.error('[desk pageerror]', err.message); deskErrors.push(err.message) })

  await deskPage.goto('http://127.0.0.1:5173/', { waitUntil: 'domcontentloaded' })
  await deskPage.waitForFunction(() => !!window.__game?.game?.world?.scene, { timeout: 60000 })
  await pause(800)

  const deskBegin = await deskPage.$('button[data-act="begin"]')
  if (deskBegin && await deskBegin.isVisible()) { await deskBegin.click(); await pause(400) }
  const deskEnter = await deskPage.$('button[data-act="enter"]')
  if (deskEnter && await deskEnter.isVisible()) { await deskEnter.click(); await pause(1000) }

  // Click transform button to become Fortune Spirit Dog
  const toggleBtn = await deskPage.$('button[data-act="toggle-avatar-form"]')
  if (!toggleBtn) throw new Error('toggle-avatar-form button not found!')
  await toggleBtn.click()
  await pause(900)

  const templeDogInfo = await deskPage.evaluate(() => {
    const scene = window.__game.game.world.scene
    let dog = null
    scene.traverse(o => { if (o.name === 'fortune-spirit-dog') dog = o })
    if (!dog) return null
    const names = []
    dog.traverse(o => { if (o.name) names.push(o.name) })
    return { found: true, visible: dog.visible, namedNodes: names }
  })
  console.log('[desktop] Temple Fortune Spirit Dog:', templeDogInfo)
  if (!templeDogInfo || !templeDogInfo.found || !templeDogInfo.visible) {
    throw new Error('Fortune Spirit Dog not visible in TempleWorld!')
  }

  // Enter Market World to verify front idle & front pray posture clearly
  await deskPage.evaluate(() => { window.__game.sceneManager.enterMarket() })
  await deskPage.waitForFunction(() => window.__game?.sceneManager?.world === 'market', { timeout: 45000 })
  await pause(3600)

  const deskFrontPic = join(artifactDir, 'fortune_spirit_dog_desktop_front_v37574.png')
  await deskPage.screenshot({ path: deskFrontPic })
  console.log(`Saved desktop front idle screenshot: ${deskFrontPic}`)

  // Trigger sitting paws-together pray posture and capture screenshot
  await deskPage.evaluate(() => {
    window.__game.game.world.chibi.triggerPray(5.0)
  })
  await pause(900)

  const deskPrayPic = join(artifactDir, 'fortune_spirit_dog_desktop_pray_v37574.png')
  await deskPage.screenshot({ path: deskPrayPic })
  console.log(`Saved desktop front pray screenshot: ${deskPrayPic}`)
  console.log('[desktop] Console/Page errors:', deskErrors)
  await desktopContext.close()

  // 2. Mobile (390 x 844) — Temple Back View showing single curled tail & 「吉」 back relief
  console.log('\n=== Testing Mobile (390 x 844) ===')
  const mobileContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.5 Mobile/15E148 Safari/604.1',
    isMobile: true,
    hasTouch: true,
  })
  const mobilePage = await mobileContext.newPage()
  const mobErrors = []
  mobilePage.on('console', msg => { if (msg.type() === 'error') { console.error('[mob console.error]', msg.text()); mobErrors.push(msg.text()) } })
  mobilePage.on('pageerror', err => { console.error('[mob pageerror]', err.message); mobErrors.push(err.message) })

  await mobilePage.goto('http://127.0.0.1:5173/', { waitUntil: 'domcontentloaded' })
  await mobilePage.waitForFunction(() => !!window.__game?.game?.world?.scene, { timeout: 60000 })
  await pause(800)

  const mobBegin = await mobilePage.$('button[data-act="begin"]')
  if (mobBegin && await mobBegin.isVisible()) { await mobBegin.click(); await pause(400) }
  const mobEnter = await mobilePage.$('button[data-act="enter"]')
  if (mobEnter && await mobEnter.isVisible()) { await mobEnter.click(); await pause(1000) }

  // Transform to Fortune Spirit Dog in mobile temple view
  await mobilePage.evaluate(() => {
    window.__game.game.world.chibi.setAvatarForm('fortune-dog', false)
  })
  await pause(700)

  const hasOverflow = await mobilePage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
  console.log('[mobile] Has horizontal overflow:', hasOverflow)
  if (hasOverflow) throw new Error('Mobile has horizontal overflow!')

  const mobBackPic = join(artifactDir, 'fortune_spirit_dog_mobile_back_v37574.png')
  await mobilePage.screenshot({ path: mobBackPic })
  console.log(`Saved mobile temple back screenshot: ${mobBackPic}`)
  console.log('[mobile] Console/Page errors:', mobErrors)
  await mobileContext.close()

  await browser.close()

  if (deskErrors.length > 0 || mobErrors.length > 0) {
    throw new Error(`Errors found! Desktop: ${deskErrors.join('; ')} | Mobile: ${mobErrors.join('; ')}`)
  }
  console.log('\n--- All Fortune Spirit Dog Tests Passed Successfully! ---')
}

run().catch(err => {
  console.error('Verification failed:', err)
  process.exit(1)
})
