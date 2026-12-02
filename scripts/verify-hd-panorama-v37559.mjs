import { chromium } from 'playwright'
import { join } from 'node:path'

const artifactDir = 'C:/Users/Aaron/.gemini/antigravity/brain/9deda20f-4636-408c-9db4-d0794dd2af98'

async function pause(ms) {
  return new Promise(r => setTimeout(r, ms))
}

async function run() {
  console.log('--- Starting Human Design Panorama Integration Verification (VER 3.75.59) ---')
  const browser = await chromium.launch({ channel: 'chrome', headless: true })

  // 1. Mobile Test (390 x 844)
  console.log('\n=== Testing Mobile (390 x 844) ===')
  const mobileContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.5 Mobile/15E148 Safari/604.1',
    isMobile: true,
    hasTouch: true,
  })
  const mobilePage = await mobileContext.newPage()
  await mobilePage.goto('http://127.0.0.1:5173/', { waitUntil: 'domcontentloaded' })
  await mobilePage.waitForFunction(() => !!window.__game?.sceneManager, { timeout: 30000 })
  await pause(800)

  // Start / Enter
  const beginBtn = await mobilePage.$('button[data-act="begin"]')
  if (beginBtn && await beginBtn.isVisible()) {
    await beginBtn.click()
    await pause(400)
  }
  const enterBtn = await mobilePage.$('button[data-act="enter"]')
  if (enterBtn && await enterBtn.isVisible()) {
    await enterBtn.click()
    await pause(800)
  }

  // Version check
  const mobVer = await mobilePage.evaluate(() => {
    return document.querySelector('.hud-version')?.textContent?.trim() || document.getElementById('app-version')?.textContent?.trim() || ''
  })
  console.log(`[mobile] Version detected: "${mobVer}"`)
  if (mobVer !== 'VER 3.75.59') throw new Error(`Expected VER 3.75.59, got ${mobVer}`)

  // Enter Market
  await mobilePage.evaluate(() => {
    window.__game?.sceneManager?.enterMarket()
  })
  await mobilePage.waitForFunction(() => window.__game?.sceneManager?.world === 'market', { timeout: 20000 })
  await pause(900)

  // Open Human Design Hall
  await mobilePage.evaluate(() => {
    window.dispatchEvent(new CustomEvent('market:interact', { detail: 'human-design-hall' }))
  })
  await mobilePage.waitForSelector('.human-design-hall-stage', { timeout: 8000 })
  await pause(500)

  // Fill in form and calculate
  await mobilePage.fill('.hd-form input[name="alias"]', '全景旅人')
  await mobilePage.click('.hd-form button[type="submit"]')
  await mobilePage.waitForSelector('.ro-hd-result', { timeout: 8000 })
  await pause(800)

  // 1. Verify Embedded Blueprint
  const hasBpCard = await mobilePage.$('.hd-blueprint-card') !== null
  console.log('[mobile] Has embedded blueprint card:', hasBpCard)
  if (!hasBpCard) throw new Error('Missing .hd-blueprint-card!')

  // 2. Verify Dimension 1: Type & Aura Deep Guide
  const hasTypeGuide = await mobilePage.$('.ro-hd-guide-section .ro-hd-deep-grid') !== null
  const hasSigBox = await mobilePage.$('.ro-hd-signature-box') !== null
  console.log(`[mobile] Dimension 1 (Type & Aura & Sig): grid=${hasTypeGuide}, sig=${hasSigBox}`)
  if (!hasTypeGuide || !hasSigBox) throw new Error('Dimension 1 (Type & Aura) incomplete!')

  // 3. Verify Dimension 2: Profile Life Style
  const hasProfileSec = await mobilePage.$('.ro-hd-profile-section') !== null
  const hasProfileLines = await mobilePage.$('.ro-hd-profile-lines') !== null
  console.log(`[mobile] Dimension 2 (Profile): sec=${hasProfileSec}, lines=${hasProfileLines}`)
  if (!hasProfileSec || !hasProfileLines) throw new Error('Dimension 2 (Profile) incomplete!')

  // 4. Verify Dimension 3: Channels Career & Work-life
  const hasChannels = await mobilePage.$('.ro-hd-channel-cards, .ro-hd-empty-channels') !== null
  const careerTagCount = await mobilePage.$$eval('.ro-hd-channel-prop .prop-tag.career', els => els.length)
  console.log(`[mobile] Dimension 3 (Channels): exists=${hasChannels}, careerTags=${careerTagCount}`)

  // 5. Verify Dimension 4: Centers Deep Wellness & Gift
  const hasCentersDetails = await mobilePage.$('.ro-hd-centers-details') !== null
  const centerItemCount = await mobilePage.$$eval('.ro-hd-center-deep-item', els => els.length)
  console.log(`[mobile] Dimension 4 (Centers): details=${hasCentersDetails}, deepItems=${centerItemCount}`)
  if (centerItemCount < 9) throw new Error(`Expected at least 9 center deep items, got ${centerItemCount}`)

  // 6. Verify Dimension 5: Hanging Gates Metaphor (Sockets)
  const hasMetaphor = await mobilePage.$('.hanging-metaphor-box') !== null
  console.log('[mobile] Dimension 5 (Hanging Metaphor):', hasMetaphor)
  if (!hasMetaphor) throw new Error('Dimension 5 (Hanging Metaphor) missing!')

  // 7. Verify Dimension 6: Incarnation Cross
  const hasCrossSec = await mobilePage.$('.ro-hd-cross-section') !== null
  const crossPlanetCount = await mobilePage.$$eval('.cross-planet-card', els => els.length)
  console.log(`[mobile] Dimension 6 (Cross): sec=${hasCrossSec}, planetCards=${crossPlanetCount}`)
  if (!hasCrossSec || crossPlanetCount < 4) throw new Error('Dimension 6 (Cross) incomplete!')

  // Scroll to show Panorama reading
  await mobilePage.evaluate(() => {
    const el = document.querySelector('.ro-hd-guide-section')
    if (el) el.scrollIntoView({ block: 'start' })
  })
  await pause(400)

  // Take mobile screenshot
  const mobilePic = join(artifactDir, 'hd_panorama_mobile_v37559.png')
  await mobilePage.screenshot({ path: mobilePic })
  console.log(`Saved mobile screenshot: ${mobilePic}`)

  await mobileContext.close()

  // 2. Desktop Test (1440 x 900)
  console.log('\n=== Testing Desktop (1440 x 900) ===')
  const desktopContext = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  })
  const deskPage = await desktopContext.newPage()
  await deskPage.goto('http://127.0.0.1:5173/', { waitUntil: 'domcontentloaded' })
  await deskPage.waitForFunction(() => !!window.__game?.sceneManager, { timeout: 30000 })
  await pause(800)

  const deskBegin = await deskPage.$('button[data-act="begin"]')
  if (deskBegin && await deskBegin.isVisible()) {
    await deskBegin.click()
    await pause(400)
  }
  const deskEnter = await deskPage.$('button[data-act="enter"]')
  if (deskEnter && await deskEnter.isVisible()) {
    await deskEnter.click()
    await pause(800)
  }

  await deskPage.evaluate(() => {
    window.__game?.sceneManager?.enterMarket()
  })
  await deskPage.waitForFunction(() => window.__game?.sceneManager?.world === 'market', { timeout: 20000 })
  await pause(900)

  await deskPage.evaluate(() => {
    window.dispatchEvent(new CustomEvent('market:interact', { detail: 'human-design-hall' }))
  })
  await deskPage.waitForSelector('.human-design-hall-stage', { timeout: 8000 })
  await pause(500)

  // Fill in form and calculate
  await deskPage.fill('.hd-form input[name="alias"]', '唐綺陽全景鑑賞')
  await deskPage.click('.hd-form button[type="submit"]')
  await deskPage.waitForSelector('.ro-hd-result', { timeout: 8000 })
  await pause(800)

  // Test PNG save button from blueprint
  const bpSaveBtn = await deskPage.$('.hd-blueprint-quick-actions button[data-act="hd-save"]')
  if (!bpSaveBtn) throw new Error('Blueprint quick save button not found on desktop!')
  await bpSaveBtn.click()
  await deskPage.waitForFunction(() => {
    const el = document.querySelector('.hd-export-status')
    return !!el && el.textContent.trim().length > 0
  }, { timeout: 10000 })
  console.log('[desktop] Export PNG triggered successfully!')

  // Scroll to Profile & Cross section on desktop for screenshot
  await deskPage.evaluate(() => {
    const el = document.querySelector('.ro-hd-profile-section')
    if (el) el.scrollIntoView({ block: 'start' })
  })
  await pause(400)

  const deskPic = join(artifactDir, 'hd_panorama_desktop_v37559.png')
  await deskPage.screenshot({ path: deskPic })
  console.log(`Saved desktop screenshot: ${deskPic}`)

  await desktopContext.close()
  await browser.close()
  console.log('\n--- All Human Design Panorama Integration Tests Passed Successfully! ---')
}

run().catch(err => {
  console.error('Verification failed:', err)
  process.exit(1)
})
