import { chromium } from 'playwright'
import { join } from 'node:path'
import { statSync } from 'node:fs'

const artifactDir = 'C:/Users/Aaron/.gemini/antigravity/brain/9deda20f-4636-408c-9db4-d0794dd2af98'

async function pause(ms) {
  return new Promise(r => setTimeout(r, ms))
}

async function openHumanDesignAndGenerate(page) {
  await page.goto('http://127.0.0.1:5173/', { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => !!window.__game?.sceneManager, { timeout: 30000 })
  await pause(700)

  const beginBtn = await page.$('button[data-act="begin"]')
  if (beginBtn && await beginBtn.isVisible()) {
    await beginBtn.click()
    await pause(400)
  }
  const enterBtn = await page.$('button[data-act="enter"]')
  if (enterBtn && await enterBtn.isVisible()) {
    await enterBtn.click()
    await pause(800)
  }

  // Enter Market via direct event or button
  await page.evaluate(() => {
    window.dispatchEvent(new CustomEvent('temple:enter-market'))
  })
  const worldNow = await page.evaluate(() => window.__game?.sceneManager?.world)
  if (worldNow !== 'market') {
    const marketBtn = await page.$('button[data-act="market-enter"]')
    if (marketBtn) {
      await page.evaluate(() => {
        const btn = document.querySelector('button[data-act="market-enter"]')
        btn?.click()
      })
    }
  }
  await page.waitForFunction(() => window.__game?.sceneManager?.world === 'market', { timeout: 15000 })
  await pause(900)

  await page.evaluate(() => {
    window.dispatchEvent(new CustomEvent('market:interact', { detail: 'human-design-hall' }))
  })
  await page.waitForSelector('.hd-form', { timeout: 8000 })
  await pause(300)

  await page.fill('.hd-form input[name="alias"]', '天心測試')
  await page.click('.hd-form button[type="submit"]')
  await page.waitForSelector('.ro-hd-cards-grid', { timeout: 8000 })
  await pause(400)
}

async function run() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true })
  const errors = []

  // 1. Desktop (1440x900) download + inline status check
  const desktopCtx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true })
  const desktopPage = await desktopCtx.newPage()
  desktopPage.on('console', m => { if (m.type() === 'error') errors.push('[desktop] ' + m.text()) })
  desktopPage.on('pageerror', e => errors.push('[desktop] ' + e.message))

  await openHumanDesignAndGenerate(desktopPage)

  const [download] = await Promise.all([
    desktopPage.waitForEvent('download', { timeout: 10000 }),
    desktopPage.click('button[data-act="hd-save"]'),
  ])
  const suggestedFilename = download.suggestedFilename()
  const savedPngPath = join(artifactDir, 'hd_exported_blueprint_v37551.png')
  await download.saveAs(savedPngPath)
  const fileSize = statSync(savedPngPath).size
  await pause(500)

  const desktopStatus = await desktopPage.$eval('.hd-export-status', el => el.textContent?.trim() || '')
  const savedCountDesktop = await desktopPage.evaluate(() => {
    const raw = localStorage.getItem('tianxin.human-design.local.v1')
    return raw ? JSON.parse(raw).length : 0
  })
  console.log('Desktop download filename:', suggestedFilename)
  console.log('Desktop downloaded PNG bytes:', fileSize)
  console.log('Desktop status text:', desktopStatus)
  console.log('Desktop localStorage count:', savedCountDesktop)

  if (!/^人類圖設計藍圖_\d{8}\.png$/.test(suggestedFilename)) {
    throw new Error('Unexpected filename: ' + suggestedFilename)
  }
  if (fileSize < 50000) {
    throw new Error('Exported PNG unexpectedly small: ' + fileSize)
  }
  if (!desktopStatus.includes('下載') || !desktopStatus.includes(suggestedFilename)) {
    throw new Error('Missing expected desktop status notice: ' + desktopStatus)
  }

  await desktopPage.locator('.hd-export-status').scrollIntoViewIfNeeded()
  await pause(300)
  await desktopPage.screenshot({ path: join(artifactDir, 'hd_desktop_saved_status_v37551.png') })
  await desktopCtx.close()

  // 2. Mobile (390x844, iOS Safari + LINE WebView UA) preview modal check
  const mobileCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Safari Line/14.2.0',
    acceptDownloads: true,
  })
  const mobilePage = await mobileCtx.newPage()
  mobilePage.on('console', m => { if (m.type() === 'error') errors.push('[mobile] ' + m.text()) })
  mobilePage.on('pageerror', e => errors.push('[mobile] ' + e.message))

  await openHumanDesignAndGenerate(mobilePage)
  await mobilePage.click('button[data-act="hd-save"]')
  await mobilePage.waitForSelector('.hd-export-preview-modal', { timeout: 10000 })
  await pause(500)

  const mobileCheck = await mobilePage.evaluate(() => {
    const img = document.querySelector('.hd-export-preview-img')
    const tip = document.querySelector('.hd-export-preview-tip')?.textContent?.trim() || ''
    return {
      imgNaturalW: img?.naturalWidth || 0,
      imgNaturalH: img?.naturalHeight || 0,
      tip,
    }
  })
  console.log('Mobile preview check:', JSON.stringify(mobileCheck))
  if (mobileCheck.imgNaturalW < 1500 || mobileCheck.imgNaturalH < 2000) {
    throw new Error('Mobile preview PNG is not 2x high-res: ' + JSON.stringify(mobileCheck))
  }
  await mobilePage.screenshot({ path: join(artifactDir, 'hd_mobile_preview_v37551.png') })
  await mobileCtx.close()

  console.log('Total console/page errors:', errors.length)
  if (errors.length > 0) console.log(errors)
  await browser.close()
}

run().catch(err => {
  console.error(err)
  process.exit(1)
})
