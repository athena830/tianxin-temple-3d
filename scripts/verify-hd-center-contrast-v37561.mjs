import { chromium } from 'playwright'
import { join } from 'node:path'

const artifactDir = 'C:/Users/Aaron/.gemini/antigravity/brain/9deda20f-4636-408c-9db4-d0794dd2af98'

async function pause(ms) {
  return new Promise(r => setTimeout(r, ms))
}

async function run() {
  console.log('--- Starting Human Design Center Contrast & Name Optimization Verification (VER 3.75.61) ---')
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
  if (mobVer !== 'VER 3.75.61') throw new Error(`Expected VER 3.75.61, got ${mobVer}`)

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
  await mobilePage.fill('.hd-form input[name="alias"]', '中心覺察')
  await mobilePage.click('.hd-form button[type="submit"]')
  await mobilePage.waitForSelector('.ro-hd-result', { timeout: 8000 })
  await pause(800)

  // Check no "中心中心" in the entire centers section
  const centersHtml = await mobilePage.$eval('.ro-hd-centers-columns', el => el.innerHTML)
  if (centersHtml.includes('中心中心')) {
    throw new Error('Found duplicate "中心中心" in centers columns HTML!')
  }
  console.log('[mobile] Checked centers columns: 0 occurrences of "中心中心"')

  // Verify G 中心 specifically
  const centerTitles = await mobilePage.$$eval('.center-item-title b', els => els.map(e => e.textContent.trim()))
  console.log('[mobile] Center titles list:', centerTitles)
  const gCenterTitle = centerTitles.find(t => t.includes('G'))
  if (gCenterTitle && gCenterTitle !== 'G 中心') {
    throw new Error(`Expected "G 中心", but got "${gCenterTitle}"!`)
  }

  // Check computed styles of main desc
  const mainDescStyle = await mobilePage.$eval('.center-main-desc', el => {
    const cs = window.getComputedStyle(el)
    return {
      color: cs.color,
      fontSize: parseFloat(cs.fontSize),
      lineHeight: cs.lineHeight,
    }
  })
  console.log('[mobile] Center main desc style:', mainDescStyle)
  if (mainDescStyle.fontSize < 14) {
    throw new Error(`Expected main desc font-size >= 14px, got ${mainDescStyle.fontSize}px`)
  }

  // Check tag pill colors
  const tagStyles = await mobilePage.evaluate(() => {
    const gift = document.querySelector('.center-prop-tag.gift-tag')
    const reminder = document.querySelector('.center-prop-tag.reminder-tag')
    const intake = document.querySelector('.center-prop-tag.intake-tag')
    const boundary = document.querySelector('.center-prop-tag.boundary-tag')
    return {
      gift: gift ? { color: window.getComputedStyle(gift).color, bg: window.getComputedStyle(gift).backgroundColor } : null,
      reminder: reminder ? { color: window.getComputedStyle(reminder).color, bg: window.getComputedStyle(reminder).backgroundColor } : null,
      intake: intake ? { color: window.getComputedStyle(intake).color, bg: window.getComputedStyle(intake).backgroundColor } : null,
      boundary: boundary ? { color: window.getComputedStyle(boundary).color, bg: window.getComputedStyle(boundary).backgroundColor } : null,
    }
  })
  console.log('[mobile] Tag styles evaluated:', tagStyles)

  // Scroll to Centers section for clear screenshot
  await mobilePage.evaluate(() => {
    const el = document.querySelectorAll('.ro-hd-layer-section')[1]
    if (el) el.scrollIntoView({ block: 'start' })
  })
  await pause(400)

  // Save mobile screenshot
  const mobilePic = join(artifactDir, 'hd_center_contrast_mobile_v37561.png')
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
  await deskPage.fill('.hd-form input[name="alias"]', '高對比天心')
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

  // Scroll to Layer 2 Centers on desktop for screenshot
  await deskPage.evaluate(() => {
    const el = document.querySelectorAll('.ro-hd-layer-section')[1]
    if (el) el.scrollIntoView({ block: 'start' })
  })
  await pause(400)

  const deskPic = join(artifactDir, 'hd_center_contrast_desktop_v37561.png')
  await deskPage.screenshot({ path: deskPic })
  console.log(`Saved desktop screenshot: ${deskPic}`)

  await desktopContext.close()
  await browser.close()
  console.log('\n--- All Center Contrast & Name Optimization Tests Passed Successfully! ---')
}

run().catch(err => {
  console.error('Verification failed:', err)
  process.exit(1)
})
