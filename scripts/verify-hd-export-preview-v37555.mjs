import { chromium } from 'playwright'
import { join } from 'node:path'
import { writeFileSync } from 'node:fs'

const artifactDir = 'C:/Users/Aaron/.gemini/antigravity/brain/9deda20f-4636-408c-9db4-d0794dd2af98'

async function pause(ms) {
  return new Promise(r => setTimeout(r, ms))
}

async function run() {
  console.log('--- Starting Human Design Export & Mobile Preview Verification (VER 3.75.55) ---')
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
  if (mobVer !== 'VER 3.75.55') throw new Error(`Expected VER 3.75.55, got ${mobVer}`)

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
  await mobilePage.click('.hd-form button[type="submit"]')
  await mobilePage.waitForSelector('.ro-hd-result', { timeout: 8000 })
  await pause(600)

  // Scroll down to the save button
  await mobilePage.evaluate(() => {
    const wrap = document.querySelector('.market-panel-wrap')
    if (wrap) wrap.scrollTop = wrap.scrollHeight
  })
  await pause(400)

  // Click Save Human Design to Device
  console.log('[mobile] Clicking "儲存人類圖到此裝置"...')
  await mobilePage.click('button[data-act="hd-save"]')
  await mobilePage.waitForFunction(() => {
    const el = document.querySelector('.hd-export-status')
    return !!el && el.textContent.trim().length > 0
  }, { timeout: 15000 })
  await pause(300)

  // Check status text
  const mobStatusText = await mobilePage.evaluate(() => {
    return document.querySelector('.hd-export-status')?.textContent?.trim() || ''
  })
  console.log(`[mobile] Export status text: "${mobStatusText}"`)
  if (!mobStatusText.includes('已為您產生') || !mobStatusText.includes('長按下方預覽圖片')) {
    throw new Error(`Mobile status text wording mismatch: ${mobStatusText}`)
  }

  // Check preview portal modal positioning!
  await mobilePage.waitForSelector('#hd-preview-portal .hd-export-preview-modal', { timeout: 5000 })
  const modalBox = await mobilePage.evaluate(() => {
    const modal = document.querySelector('#hd-preview-portal .hd-export-preview-modal')
    if (!modal) return null
    const rect = modal.getBoundingClientRect()
    return {
      top: rect.top,
      bottom: rect.bottom,
      left: rect.left,
      right: rect.right,
      width: rect.width,
      height: rect.height,
      windowInnerHeight: window.innerHeight,
      windowInnerWidth: window.innerWidth,
    }
  })
  console.log('[mobile] Modal bounding client rect:', modalBox)

  // STRICT CHECK: Modal must be inside viewport! (NOT at 1809~2477px!)
  if (!modalBox) throw new Error('Preview modal not found in DOM!')
  if (modalBox.top < 0 || modalBox.top > 200) {
    throw new Error(`Modal top is out of viewport! top=${modalBox.top}`)
  }
  if (modalBox.bottom > modalBox.windowInnerHeight + 20) {
    throw new Error(`Modal bottom overflows viewport! bottom=${modalBox.bottom}, innerH=${modalBox.windowInnerHeight}`)
  }
  console.log('✅ Mobile preview modal is perfectly centered and inside visible viewport!')

  // Check tip text and image element order
  const orderCheck = await mobilePage.evaluate(() => {
    const modal = document.querySelector('.hd-export-preview-modal')
    const tip = modal?.querySelector('.hd-export-preview-tip')
    const frame = modal?.querySelector('.hd-export-preview-frame')
    const img = modal?.querySelector('.hd-export-preview-img')
    if (!tip || !frame || !img) return { ok: false, reason: 'elements missing' }

    // Tip must come before Frame in DOM
    const isTipAboveFrame = (tip.compareDocumentPosition(frame) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0
    return {
      ok: isTipAboveFrame,
      tipText: tip.textContent?.trim(),
      hasImgSrc: !!img.src && img.src.startsWith('data:image/png'),
    }
  })
  console.log('[mobile] Order check:', orderCheck)
  if (!orderCheck.ok || !orderCheck.hasImgSrc) throw new Error('Order check or image src failed!')

  // Take screenshot of mobile preview modal
  const mobileModalPic = join(artifactDir, 'hd_export_mobile_modal_v37555.png')
  await mobilePage.screenshot({ path: mobileModalPic })
  console.log(`Saved mobile modal screenshot: ${mobileModalPic}`)

  // Close modal via Close button
  await mobilePage.click('button[data-act="hd-preview-close"]')
  await pause(400)
  const isClosed = await mobilePage.evaluate(() => {
    return document.getElementById('hd-preview-portal') === null
  })
  console.log(`[mobile] Modal closed properly? ${isClosed}`)
  if (!isClosed) throw new Error('Modal portal should be removed after close!')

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
  await deskPage.click('.hd-form button[type="submit"]')
  await deskPage.waitForSelector('.ro-hd-result', { timeout: 8000 })
  await pause(600)

  // Click Save
  console.log('[desktop] Clicking "儲存人類圖到此裝置"...')
  await deskPage.click('button[data-act="hd-save"]')
  await deskPage.waitForFunction(() => {
    const el = document.querySelector('.hd-export-status')
    return !!el && el.textContent.trim().length > 0
  }, { timeout: 15000 })
  await pause(300)

  const deskStatusText = await deskPage.evaluate(() => {
    return document.querySelector('.hd-export-status')?.textContent?.trim() || ''
  })
  console.log(`[desktop] Export status text: "${deskStatusText}"`)
  if (!deskStatusText.includes('已觸發') || !deskStatusText.includes('可點擊「🖼️ 檢視／長按儲存 PNG」手動另存')) {
    throw new Error(`Desktop status text wording mismatch: ${deskStatusText}`)
  }

  // Open Preview Modal manually on desktop
  console.log('[desktop] Clicking "🖼️ 檢視／長按儲存 PNG"...')
  await deskPage.click('button[data-act="hd-preview-open"]')
  await pause(500)

  await deskPage.waitForSelector('#hd-preview-portal .hd-export-preview-modal', { timeout: 5000 })
  const deskModalPic = join(artifactDir, 'hd_export_desktop_modal_v37555.png')
  await deskPage.screenshot({ path: deskModalPic })
  console.log(`Saved desktop modal screenshot: ${deskModalPic}`)

  // Extract the high-res 1920x3080 exported PNG data
  const dataUrl = await deskPage.evaluate(() => {
    const img = document.querySelector('#hd-preview-portal .hd-export-preview-img')
    return img?.src || ''
  })
  if (dataUrl.startsWith('data:image/png;base64,')) {
    const base64Data = dataUrl.replace(/^data:image\/png;base64,/, '')
    const buffer = Buffer.from(base64Data, 'base64')
    const pngPath = join(artifactDir, 'hd_exported_blueprint_v37555.png')
    writeFileSync(pngPath, buffer)
    console.log(`✅ Saved exported high-res PNG (${buffer.length} bytes): ${pngPath}`)
  }

  await desktopContext.close()
  await browser.close()
  console.log('\n--- Verification Successfully Finished! All tests passed! ---')
}

run().catch(err => {
  console.error('Verification failed:', err)
  process.exit(1)
})
