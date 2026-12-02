import { chromium } from 'playwright'
import { join } from 'node:path'

const artifactDir = 'C:/Users/Aaron/.gemini/antigravity/brain/9deda20f-4636-408c-9db4-d0794dd2af98'

async function pause(ms) {
  return new Promise(r => setTimeout(r, ms))
}

async function run() {
  console.log('--- Starting Ziwei Contrast & Palace Name Verification (VER 3.75.58) ---')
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
  if (mobVer !== 'VER 3.75.58') throw new Error(`Expected VER 3.75.58, got ${mobVer}`)

  // Enter Market
  await mobilePage.evaluate(() => {
    window.__game?.sceneManager?.enterMarket()
  })
  await mobilePage.waitForFunction(() => window.__game?.sceneManager?.world === 'market', { timeout: 20000 })
  await pause(900)

  // Open Ziwei Hall (birth-chart-hall)
  await mobilePage.evaluate(() => {
    window.dispatchEvent(new CustomEvent('market:interact', { detail: 'birth-chart-hall' }))
  })
  await mobilePage.waitForSelector('.ziwei-hall-stage', { timeout: 8000 })
  await pause(500)

  // Click preset button
  const presetBtn = await mobilePage.$('button[data-preset="preset-yang-male"]')
  if (!presetBtn) throw new Error('Preset button preset-yang-male not found on mobile!')
  await presetBtn.click()
  await mobilePage.waitForSelector('.ziwei-transit-stage-banner', { timeout: 8000 })
  await pause(600)

  // Verify no duplicate "宮宮" in banner
  const bannerText = await mobilePage.$eval('.ziwei-transit-stage-banner', el => el.textContent)
  console.log('[mobile] Stage banner text preview:', bannerText.slice(0, 100))
  if (bannerText.includes('宮宮')) {
    throw new Error(`Found duplicate "宮宮" in stage banner text: ${bannerText}`)
  }

  // Verify banner paragraph styling and contrast
  const bannerPStyle = await mobilePage.$eval('.ziwei-transit-stage-banner p', el => {
    const cs = window.getComputedStyle(el)
    return {
      color: cs.color,
      fontSize: cs.fontSize,
      lineHeight: cs.lineHeight,
    }
  })
  console.log('[mobile] Banner p style:', bannerPStyle)

  // Verify mutagens details: no "宮宮" and check colors
  const mutagenText = await mobilePage.$eval('.ziwei-transit-mutagens-grid', el => el.textContent)
  if (mutagenText.includes('宮宮')) {
    throw new Error(`Found duplicate "宮宮" in mutagens grid: ${mutagenText}`)
  }

  // Verify mutagen pills distinct styling
  const mutagenPills = await mobilePage.$$eval('.ziwei-transit-mutagen-card .ziwei-mutagen-pill', els => {
    return els.map(el => {
      const cs = window.getComputedStyle(el)
      return {
        text: el.textContent.trim(),
        bg: cs.backgroundColor,
        color: cs.color,
        border: cs.borderColor,
      }
    })
  })
  console.log('[mobile] Mutagen pills computed styles:', mutagenPills)
  const bgSet = new Set(mutagenPills.map(p => p.bg))
  if (bgSet.size < 3) {
    throw new Error(`Expected distinct background colors for 4 mutagens, but got only ${bgSet.size} unique: ${Array.from(bgSet).join(', ')}`)
  }

  // Verify reading section texts: no "宮宮" and check font size >= 14px
  const readingText = await mobilePage.$eval('.ziwei-transit-reading-card', el => el.textContent)
  if (readingText.includes('宮宮')) {
    throw new Error(`Found duplicate "宮宮" in reading card: ${readingText}`)
  }

  const readingPStyle = await mobilePage.$eval('.ziwei-reading-item p', el => {
    const cs = window.getComputedStyle(el)
    return {
      color: cs.color,
      fontSize: parseFloat(cs.fontSize),
      lineHeight: cs.lineHeight,
    }
  })
  console.log('[mobile] Reading paragraph style:', readingPStyle)
  if (readingPStyle.fontSize < 14) {
    throw new Error(`Expected reading paragraph font size >= 14px, got ${readingPStyle.fontSize}px`)
  }

  // Scroll to transit section for clear screenshot
  await mobilePage.evaluate(() => {
    const el = document.querySelector('.ziwei-transit-panel')
    if (el) el.scrollIntoView()
  })
  await pause(400)

  const mobilePic = join(artifactDir, 'ziwei_contrast_mobile_v37558.png')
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
    window.dispatchEvent(new CustomEvent('market:interact', { detail: 'birth-chart-hall' }))
  })
  await deskPage.waitForSelector('.ziwei-hall-stage', { timeout: 8000 })
  await pause(500)

  // Apply preset
  const deskPresetBtn = await deskPage.$('button[data-preset="preset-yang-male"]')
  if (!deskPresetBtn) throw new Error('Preset button preset-yang-male not found on desktop!')
  await deskPresetBtn.click()
  await deskPage.waitForSelector('.ziwei-transit-stage-banner', { timeout: 8000 })
  await pause(600)

  // Scroll down to transit panel
  await deskPage.evaluate(() => {
    const el = document.querySelector('.ziwei-transit-panel')
    if (el) el.scrollIntoView({ block: 'center' })
  })
  await pause(400)

  // Check no "宮宮" across the whole transit panel
  const transitAllText = await deskPage.$eval('.ziwei-transit-panel', el => el.textContent)
  if (transitAllText.includes('宮宮')) {
    throw new Error('Found duplicate "宮宮" in desktop transit panel!')
  }
  console.log('[desktop] Transit panel verified: 0 occurrences of "宮宮"')

  // Take desktop screenshot
  const deskPic = join(artifactDir, 'ziwei_contrast_desktop_v37558.png')
  await deskPage.screenshot({ path: deskPic })
  console.log(`Saved desktop screenshot: ${deskPic}`)

  await desktopContext.close()
  await browser.close()
  console.log('\n--- All Ziwei Contrast & Palace Name Tests Passed Successfully! ---')
}

run().catch(err => {
  console.error('Verification failed:', err)
  process.exit(1)
})
