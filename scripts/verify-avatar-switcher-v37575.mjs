import { chromium } from 'playwright'
import { join } from 'node:path'

const artifactDir = 'C:/Users/Aaron/.gemini/antigravity/brain/9deda20f-4636-408c-9db4-d0794dd2af98'

async function pause(ms) {
  return new Promise(r => setTimeout(r, ms))
}

async function selectAvatarViaUi(page, formId) {
  const toggleBtn = await page.$('button[data-act="avatar-switcher-toggle"]')
  if (!toggleBtn) throw new Error('avatar-switcher-toggle not found!')
  await toggleBtn.click()
  await pause(220)
  const optBtn = await page.$(`button[data-act="avatar-form-select"][data-avatar-form="${formId}"]`)
  if (!optBtn) throw new Error(`avatar-form-select[data-avatar-form="${formId}"] not found!`)
  await optBtn.click()
  await pause(900)
}

async function run() {
  console.log('--- Starting Dev Avatar Switcher Verification (VER 3.75.75) ---')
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

  // Form 3 in Temple first for unobstructed desktop back view
  await selectAvatarViaUi(deskPage, 'fortune_spirit_dog')
  const dogBackPic = join(artifactDir, 'zhaocai_fortune_dog_back_desktop_v37586.png')
  await deskPage.screenshot({ path: dogBackPic })
  console.log(`Saved Fortune Spirit Dog back screenshot: ${dogBackPic}`)

  // Enter Market World to verify front & side views via the collapsible switcher
  await deskPage.evaluate(() => { window.__game.sceneManager.enterMarket() })
  await deskPage.waitForFunction(() => window.__game?.sceneManager?.world === 'market', { timeout: 45000 })
  await pause(3400)

  // Form 1: moon_fairy_celadon
  await selectAvatarViaUi(deskPage, 'moon_fairy_celadon')
  const celadonPic = join(artifactDir, 'switcher_moon_fairy_desktop_v37575.png')
  await deskPage.screenshot({ path: celadonPic })
  console.log(`Saved Moon Fairy screenshot: ${celadonPic}`)

  // Form 2: pink_prayer_maiden
  await selectAvatarViaUi(deskPage, 'pink_prayer_maiden')
  const pinkPic = join(artifactDir, 'cleanup_pink_maiden_desktop_v37577.png')
  await deskPage.screenshot({ path: pinkPic })
  console.log(`Saved Pink Prayer Maiden screenshot: ${pinkPic}`)

  // Form 3: male_prayer_devotee (front idle + pray)
  await selectAvatarViaUi(deskPage, 'male_prayer_devotee')
  const maleFrontPic = join(artifactDir, 'male_devotee_front_desktop_v37581.png')
  await deskPage.screenshot({ path: maleFrontPic })
  console.log(`Saved Male Devotee front screenshot: ${maleFrontPic}`)

  await deskPage.evaluate(() => { window.__game.game.world.chibi.triggerPray(3.5) })
  await pause(650)
  const malePrayPic = join(artifactDir, 'male_devotee_pray_desktop_v37581.png')
  await deskPage.screenshot({ path: malePrayPic })
  console.log(`Saved Male Devotee pray screenshot: ${malePrayPic}`)

  // Form 4: fortune_spirit_dog (front + side)
  await selectAvatarViaUi(deskPage, 'fortune_spirit_dog')
  const dogFrontPic = join(artifactDir, 'polish_fortune_dog_front_desktop_v37587.png')
  await deskPage.screenshot({ path: dogFrontPic })
  console.log(`Saved Fortune Spirit Dog front screenshot: ${dogFrontPic}`)

  // Right-drag ~90 deg for side view
  await deskPage.mouse.move(720, 450)
  await deskPage.mouse.down({ button: 'right' })
  await deskPage.mouse.move(900, 450, { steps: 12 })
  await deskPage.mouse.up({ button: 'right' })
  await pause(500)
  const dogSidePic = join(artifactDir, 'polish_fortune_dog_side_desktop_v37587.png')
  await deskPage.screenshot({ path: dogSidePic })
  console.log(`Saved Fortune Spirit Dog side screenshot: ${dogSidePic}`)

  await deskPage.evaluate(() => { window.__game.game.world.chibi.triggerPray(3.5) })
  await pause(750)
  const dogPrayPic = join(artifactDir, 'zhaocai_fortune_dog_pray_desktop_v37586.png')
  await deskPage.screenshot({ path: dogPrayPic })
  console.log(`Saved Fortune Spirit Dog pray screenshot: ${dogPrayPic}`)

  console.log('[desktop] Console/Page errors:', deskErrors)
  await desktopContext.close()

  // 2. Mobile (390 x 844) — Temple Back View + switcher interaction + no horizontal overflow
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

  await selectAvatarViaUi(mobilePage, 'fortune_spirit_dog')
  await pause(600)

  const hasOverflow = await mobilePage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
  console.log('[mobile] Has horizontal overflow:', hasOverflow)
  if (hasOverflow) throw new Error('Mobile has horizontal overflow!')

  const mobPic = join(artifactDir, 'polish_fortune_dog_mobile_v37587.png')
  await mobilePage.screenshot({ path: mobPic })
  console.log(`Saved mobile temple back screenshot: ${mobPic}`)
  console.log('[mobile] Console/Page errors:', mobErrors)
  await mobileContext.close()

  await browser.close()

  if (deskErrors.length > 0 || mobErrors.length > 0) {
    throw new Error(`Errors found! Desktop: ${deskErrors.join('; ')} | Mobile: ${mobErrors.join('; ')}`)
  }
  console.log('\n--- All Dev Avatar Switcher Tests Passed Successfully! ---')
}

run().catch(err => {
  console.error('Verification failed:', err)
  process.exit(1)
})
