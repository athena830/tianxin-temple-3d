import { chromium } from 'playwright'
import { join } from 'node:path'

const artifactDir = 'C:/Users/Aaron/.gemini/antigravity/brain/9deda20f-4636-408c-9db4-d0794dd2af98'

async function pause(ms) {
  return new Promise(r => setTimeout(r, ms))
}

async function run() {
  console.log('--- Starting Original 4-Layer Human Design Reading Verification (VER 3.75.60) ---')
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
  if (mobVer !== 'VER 3.75.60') throw new Error(`Expected VER 3.75.60, got ${mobVer}`)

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

  // Fill form and submit
  await mobilePage.fill('.hd-form input[name="alias"]', '靈光旅人')
  await mobilePage.click('.hd-form button[type="submit"]')
  await mobilePage.waitForSelector('.ro-hd-result', { timeout: 8000 })
  await pause(800)

  // Check 4 Layer Pills
  const layerPills = await mobilePage.$$eval('.ro-hd-layer-pill', els => els.map(e => e.textContent.trim()))
  console.log('[mobile] Detected layer pills:', layerPills)
  if (layerPills.length !== 4 || layerPills[0] !== '第一層' || layerPills[3] !== '第四層') {
    throw new Error(`Expected exactly 4 layer pills (第一層 ~ 第四層), got: ${JSON.stringify(layerPills)}`)
  }

  // Layer 1 Check: Rhythm Cards
  const rhythmCardCount = await mobilePage.$$eval('.ro-hd-rhythm-card', els => els.length)
  console.log('[mobile] Layer 1 rhythm cards count:', rhythmCardCount)
  if (rhythmCardCount !== 3) throw new Error(`Expected 3 rhythm cards, got ${rhythmCardCount}`)

  // Layer 2 Check: Centers Columns
  const hasCentersColumns = await mobilePage.$('.ro-hd-centers-columns') !== null
  const definedItemsCount = await mobilePage.$$eval('.defined-col .ro-hd-center-item', els => els.length)
  const openItemsCount = await mobilePage.$$eval('.open-col .ro-hd-center-item', els => els.length)
  console.log(`[mobile] Layer 2 centers: cols=${hasCentersColumns}, defined=${definedItemsCount}, open=${openItemsCount}`)
  if (definedItemsCount + openItemsCount !== 9) {
    throw new Error(`Expected 9 total center items, got ${definedItemsCount + openItemsCount}`)
  }

  // Layer 3 Check: Channels & Hanging
  const hasChannels = await mobilePage.$('.ro-hd-channel-cards, .ro-hd-empty-channels') !== null
  const hasHangingOriginal = await mobilePage.$('.ro-hd-hanging-original-box') !== null
  console.log(`[mobile] Layer 3 channels & hanging: channels=${hasChannels}, hanging=${hasHangingOriginal}`)
  if (!hasChannels || !hasHangingOriginal) throw new Error('Layer 3 channels/hanging missing!')

  // Layer 4 Check: Incarnation Cross Layer
  const hasCrossLayer = await mobilePage.$('.ro-hd-cross-layer') !== null
  const hasCrossSummary = await mobilePage.$('.cross-summary-banner') !== null
  const hasCrossDetails = await mobilePage.$('.cross-expandable-details') !== null
  console.log(`[mobile] Layer 4 cross: layer=${hasCrossLayer}, summary=${hasCrossSummary}, details=${hasCrossDetails}`)
  if (!hasCrossLayer || !hasCrossSummary || !hasCrossDetails) throw new Error('Layer 4 cross incomplete!')

  // Test toggling details open/close
  await mobilePage.click('.cross-expandable-details summary')
  await pause(300)
  await mobilePage.click('.cross-expandable-details summary')
  await pause(300)

  // Scroll to show layered sections
  await mobilePage.evaluate(() => {
    const el = document.querySelector('.ro-hd-layer-section')
    if (el) el.scrollIntoView({ block: 'start' })
  })
  await pause(400)

  // Save mobile screenshot
  const mobilePic = join(artifactDir, 'hd_original_layers_mobile_v37560.png')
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

  // Submit chart
  await deskPage.fill('.hd-form input[name="alias"]', '靈光天心')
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

  // Scroll to Layer 2 and Layer 3 for screenshot
  await deskPage.evaluate(() => {
    const el = document.querySelectorAll('.ro-hd-layer-section')[1]
    if (el) el.scrollIntoView({ block: 'start' })
  })
  await pause(400)

  const deskPic = join(artifactDir, 'hd_original_layers_desktop_v37560.png')
  await deskPage.screenshot({ path: deskPic })
  console.log(`Saved desktop screenshot: ${deskPic}`)

  await desktopContext.close()
  await browser.close()
  console.log('\n--- All Original 4-Layer Human Design Tests Passed Successfully! ---')
}

run().catch(err => {
  console.error('Verification failed:', err)
  process.exit(1)
})
