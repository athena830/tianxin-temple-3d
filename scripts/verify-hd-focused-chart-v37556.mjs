import { chromium } from 'playwright'
import { join } from 'node:path'

const artifactDir = 'C:/Users/Aaron/.gemini/antigravity/brain/9deda20f-4636-408c-9db4-d0794dd2af98'

async function pause(ms) {
  return new Promise(r => setTimeout(r, ms))
}

async function run() {
  console.log('--- Starting Human Design Focused Chart Verification (VER 3.75.56) ---')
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
  if (mobVer !== 'VER 3.75.56') throw new Error(`Expected VER 3.75.56, got ${mobVer}`)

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

  // Verify NO hd-nav-tabs exist in header
  const hasTabs = await mobilePage.$('.hd-nav-tabs') !== null
  console.log(`[mobile] Are wiki nav tabs present? ${hasTabs}`)
  if (hasTabs) throw new Error('hd-nav-tabs should be removed/hidden!')

  // Verify form is immediately visible
  const hasForm = await mobilePage.$('.hd-form') !== null
  console.log(`[mobile] Is chart input form immediately visible? ${hasForm}`)
  if (!hasForm) throw new Error('Chart input form must be immediately visible!')

  // Fill in form and calculate
  await mobilePage.fill('.hd-form input[name="alias"]', '晨光探索')
  await mobilePage.click('.hd-form button[type="submit"]')
  await mobilePage.waitForSelector('.ro-hd-result', { timeout: 8000 })
  await pause(600)

  // Check that NO wiki jump buttons or hints exist
  const wikiLinksCount = await mobilePage.$$eval('[data-act="hd-jump-wiki"], .hd-wiki-jump-link, .hd-jump-all-btn, .ro-hd-jump-hint', els => els.length)
  console.log(`[mobile] Wiki jump buttons/links count: ${wikiLinksCount}`)
  if (wikiLinksCount !== 0) throw new Error(`Expected 0 wiki jump links, found ${wikiLinksCount}`)

  // Check section existence
  const hasCards = await mobilePage.$('.ro-hd-cards-grid') !== null
  const hasGuide = await mobilePage.$('.ro-hd-guide-section') !== null
  const hasChannels = await mobilePage.$('.ro-hd-channel-cards, .ro-hd-empty-channels') !== null
  const hasCenters = await mobilePage.$('.ro-centers-grid') !== null
  const hasGates = await mobilePage.$('.ro-gates-tags') !== null
  console.log(`[mobile] Sections verified: cards=${hasCards}, guide=${hasGuide}, channels=${hasChannels}, centers=${hasCenters}, gates=${hasGates}`)

  // Take screenshot of mobile chart reading
  const mobilePic = join(artifactDir, 'hd_focused_mobile_chart_v37556.png')
  await mobilePage.screenshot({ path: mobilePic })
  console.log(`Saved mobile screenshot: ${mobilePic}`)

  // Test Export PNG button & preview modal
  console.log('[mobile] Testing export modal...')
  await mobilePage.click('button[data-act="hd-save"]')
  await mobilePage.waitForFunction(() => {
    const el = document.querySelector('.hd-export-status')
    return !!el && el.textContent.trim().length > 0
  }, { timeout: 15000 })
  await pause(400)

  await mobilePage.waitForSelector('#hd-preview-portal .hd-export-preview-modal', { timeout: 5000 })
  await mobilePage.click('button[data-act="hd-preview-close"]')
  await pause(300)
  console.log('[mobile] Export modal opened and closed successfully!')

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

  // Verify NO tabs
  const deskHasTabs = await deskPage.$('.hd-nav-tabs') !== null
  console.log(`[desktop] Are wiki nav tabs present? ${deskHasTabs}`)
  if (deskHasTabs) throw new Error('Desktop hd-nav-tabs should be removed/hidden!')

  // Calculate chart
  await deskPage.fill('.hd-form input[name="alias"]', '知行合一')
  await deskPage.click('.hd-form button[type="submit"]')
  await deskPage.waitForSelector('.ro-hd-result', { timeout: 8000 })
  await pause(600)

  // Check 0 wiki jump links
  const deskWikiLinksCount = await deskPage.$$eval('[data-act="hd-jump-wiki"], .hd-wiki-jump-link, .hd-jump-all-btn, .ro-hd-jump-hint', els => els.length)
  console.log(`[desktop] Wiki jump buttons/links count: ${deskWikiLinksCount}`)
  if (deskWikiLinksCount !== 0) throw new Error(`Expected 0 wiki jump links, found ${deskWikiLinksCount}`)

  // Take desktop screenshot
  const deskPic = join(artifactDir, 'hd_focused_desktop_chart_v37556.png')
  await deskPage.screenshot({ path: deskPic })
  console.log(`Saved desktop screenshot: ${deskPic}`)

  await desktopContext.close()
  await browser.close()
  console.log('\n--- Focused Chart Verification Successfully Finished! All tests passed! ---')
}

run().catch(err => {
  console.error('Verification failed:', err)
  process.exit(1)
})
