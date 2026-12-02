import { chromium } from 'playwright'
import { join } from 'node:path'
import { writeFileSync } from 'node:fs'

const artifactDir = 'C:/Users/Aaron/.gemini/antigravity/brain/9deda20f-4636-408c-9db4-d0794dd2af98'

async function pause(ms) {
  return new Promise(r => setTimeout(r, ms))
}

async function run() {
  console.log('--- Starting Embedded Blueprint Verification (VER 3.75.57) ---')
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
  if (mobVer !== 'VER 3.75.57') throw new Error(`Expected VER 3.75.57, got ${mobVer}`)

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
  await mobilePage.fill('.hd-form input[name="alias"]', '星海旅人')
  await mobilePage.click('.hd-form button[type="submit"]')
  await mobilePage.waitForSelector('.ro-hd-result', { timeout: 8000 })
  await pause(800)

  // Verify embedded blueprint card
  const bpCard = await mobilePage.$('.hd-blueprint-card')
  if (!bpCard) throw new Error('Embedded .hd-blueprint-card not found!')
  console.log('[mobile] .hd-blueprint-card is present!')

  // Verify blueprint image details
  const imgData = await mobilePage.evaluate(() => {
    const img = document.querySelector('.hd-blueprint-img')
    if (!img) return null
    return {
      srcPrefix: img.src.slice(0, 30),
      naturalWidth: img.naturalWidth,
      naturalHeight: img.naturalHeight,
      clientWidth: img.clientWidth,
      clientHeight: img.clientHeight,
    }
  })
  console.log('[mobile] Image data evaluated:', imgData)
  if (!imgData || !imgData.srcPrefix.startsWith('data:image/png')) {
    throw new Error('Image src is not a valid PNG dataUrl!')
  }
  if (imgData.naturalWidth !== 1920 || imgData.naturalHeight !== 3080) {
    throw new Error(`Expected natural dimensions 1920x3080, got ${imgData.naturalWidth}x${imgData.naturalHeight}`)
  }
  if (imgData.clientWidth > 390) {
    throw new Error(`Mobile image clientWidth ${imgData.clientWidth} overflows screen width 390!`)
  }

  // Save the blueprint image from dataUrl to artifact
  const base64Data = await mobilePage.evaluate(() => {
    const img = document.querySelector('.hd-blueprint-img')
    return img ? img.src.replace(/^data:image\/png;base64,/, '') : ''
  })
  if (base64Data) {
    const bpImgPath = join(artifactDir, 'hd_embedded_blueprint_image_v37557.png')
    writeFileSync(bpImgPath, Buffer.from(base64Data, 'base64'))
    console.log(`Saved blueprint PNG to: ${bpImgPath}`)
  }

  // Take screenshot of mobile view with embedded blueprint
  const mobilePic = join(artifactDir, 'hd_embedded_blueprint_mobile_v37557.png')
  await mobilePage.screenshot({ path: mobilePic })
  console.log(`Saved mobile screenshot: ${mobilePic}`)

  // Test quick save button on mobile
  const quickSaveBtn = await mobilePage.$('.hd-blueprint-quick-actions button[data-act="hd-save"]')
  if (!quickSaveBtn) throw new Error('Quick save button in card head not found!')
  console.log('[mobile] Clicking quick save button in blueprint card header...')
  await quickSaveBtn.click()
  await mobilePage.waitForSelector('#hd-preview-portal .hd-export-preview-modal', { timeout: 8000 })
  console.log('[mobile] Mobile portal opened successfully on quick save click!')
  await mobilePage.click('button[data-act="hd-preview-close"]')
  await pause(300)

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

  // Calculate chart
  await deskPage.fill('.hd-form input[name="alias"]', '靈光導師')
  await deskPage.click('.hd-form button[type="submit"]')
  await deskPage.waitForSelector('.ro-hd-result', { timeout: 8000 })
  await pause(800)

  // Verify desktop blueprint card & image
  const deskImgData = await deskPage.evaluate(() => {
    const img = document.querySelector('.hd-blueprint-img')
    if (!img) return null
    return {
      naturalWidth: img.naturalWidth,
      naturalHeight: img.naturalHeight,
      clientWidth: img.clientWidth,
      clientHeight: img.clientHeight,
    }
  })
  console.log('[desktop] Desktop image dimensions:', deskImgData)
  if (!deskImgData || deskImgData.naturalWidth !== 1920 || deskImgData.naturalHeight !== 3080) {
    throw new Error('Desktop image dimensions incorrect!')
  }

  // Scroll down a bit to see the transition between blueprint and dynamic readings
  await deskPage.evaluate(() => {
    const stage = document.querySelector('.ziwei-hall-glass')
    if (stage) stage.scrollTop = 280
  })
  await pause(400)

  // Take desktop screenshot
  const deskPic = join(artifactDir, 'hd_embedded_blueprint_desktop_v37557.png')
  await deskPage.screenshot({ path: deskPic })
  console.log(`Saved desktop screenshot: ${deskPic}`)

  await desktopContext.close()
  await browser.close()
  console.log('\n--- All Embedded Blueprint Tests Passed Successfully! ---')
}

run().catch(err => {
  console.error('Verification failed:', err)
  process.exit(1)
})
