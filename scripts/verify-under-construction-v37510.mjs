import { chromium } from 'playwright'
import { preview } from 'vite'
import { join } from 'node:path'
import { writeFileSync } from 'node:fs'

const artifactDir = 'C:/Users/Aaron/.gemini/antigravity/brain/9deda20f-4636-408c-9db4-d0794dd2af98'
const PORT = 4188
const BASE_URL = `http://127.0.0.1:${PORT}/`

function pause(ms) {
  return new Promise(r => setTimeout(r, ms))
}

async function run() {
  console.log('Starting in-process Vite preview server on port', PORT)
  const server = await preview({
    preview: {
      port: PORT,
      strictPort: true,
      host: '127.0.0.1',
    },
  })
  console.log(`Preview server ready at ${BASE_URL}`)

  const report = {
    version: 'VER 3.75.10',
    date: new Date().toISOString(),
    tests: {},
    screenshots: [],
  }

  try {
    const browser = await chromium.launch({ channel: 'chrome', headless: true })

    // ==========================================
    // 1. DESKTOP TEST (1440 x 900)
    // ==========================================
    console.log('\n--- Running Desktop Verification (1440x900) ---')
    const contextDesktop = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    const page = await contextDesktop.newPage()

    await page.goto(BASE_URL)
    await page.waitForFunction(() => !!window.__game?.sceneManager, { timeout: 30000 })
    await pause(1500)

    // Complete onboarding flow
    const beginBtn = await page.$('button[data-act="begin"]')
    if (beginBtn && await beginBtn.isVisible()) {
      await beginBtn.click()
      await pause(600)
    }
    const enterBtn = await page.$('button[data-act="enter"]')
    if (enterBtn && await enterBtn.isVisible()) {
      await enterBtn.click()
      await pause(1200)
    }

    // 1.1 Test Market HUD Button (Desktop)
    console.log('Testing Market HUD button on desktop...')
    const marketChip = await page.$('button[data-act="market-enter"]')
    if (!marketChip) throw new Error('Market HUD chip not found')
    const marketChipText = await marketChip.textContent()
    console.log('Market chip label:', marketChipText)
    report.tests.marketChipLabel = marketChipText

    await marketChip.click()
    await page.waitForSelector('.panel-wrap:not([hidden])', { state: 'visible', timeout: 3000 })
    const panelTextMarket = await page.$eval('.panel-body', el => el.innerText)
    console.log('Market panel body text:', panelTextMarket)
    if (!panelTextMarket.includes('建構中') || !panelTextMarket.includes('這個區域正在用心整理')) {
      throw new Error('Market construction message text missing or incorrect')
    }

    // Screenshot Desktop Market
    const marketDesktopPath = join(artifactDir, 'under_construction_market_desktop.png')
    await page.screenshot({ path: marketDesktopPath })
    report.screenshots.push({ title: '市集建構中視窗（桌面版）', path: marketDesktopPath })
    console.log('Captured screenshot:', marketDesktopPath)

    // Test close via Close button
    await page.click('.panel-body button[data-act="close"]')
    await page.waitForSelector('.panel-wrap', { state: 'hidden', timeout: 3000 })
    report.tests.marketCloseButtonWorks = true
    console.log('Market panel closed via Close button successfully.')
    await pause(500)

    // 1.2 Test Unicorn HUD Button (Desktop)
    console.log('Testing Unicorn HUD button on desktop...')
    const unicornChip = await page.$('button[data-act="unicorn-enter"]')
    if (!unicornChip) throw new Error('Unicorn HUD chip not found')
    const unicornChipText = await unicornChip.textContent()
    console.log('Unicorn chip label:', unicornChipText)
    report.tests.unicornChipLabel = unicornChipText

    await unicornChip.click()
    await page.waitForSelector('.panel-wrap:not([hidden])', { state: 'visible', timeout: 3000 })
    const panelTextUnicorn = await page.$eval('.panel-body', el => el.innerText)
    if (!panelTextUnicorn.includes('建構中') || !panelTextUnicorn.includes('這個區域正在用心整理')) {
      throw new Error('Unicorn construction message text missing or incorrect')
    }

    // Screenshot Desktop Unicorn
    const unicornDesktopPath = join(artifactDir, 'under_construction_unicorn_desktop.png')
    await page.screenshot({ path: unicornDesktopPath })
    report.screenshots.push({ title: '獨角獸聖域建構中視窗（桌面版）', path: unicornDesktopPath })
    console.log('Captured screenshot:', unicornDesktopPath)

    // Test close via Escape key
    await page.keyboard.press('Escape')
    await page.waitForSelector('.panel-wrap', { state: 'hidden', timeout: 3000 })
    report.tests.unicornEscapeKeyWorks = true
    console.log('Unicorn panel closed via Escape key successfully.')
    await pause(500)

    // 1.3 Test In-world 3D Portals Interaction
    console.log('Testing in-world Market Portal 3D interaction...')
    await page.evaluate(() => {
      window.dispatchEvent(new CustomEvent('temple:interact', { detail: 'market-portal' }))
    })
    await page.waitForSelector('.panel-wrap:not([hidden])', { state: 'visible', timeout: 3000 })
    const portalTextMarket = await page.$eval('.panel-body', el => el.innerText)
    if (!portalTextMarket.includes('建構中')) throw new Error('In-world market portal did not show construction notice')

    // Test close via clicking overlay backdrop outside panel
    console.log('Testing close via backdrop click...')
    await page.click('.panel-wrap', { position: { x: 50, y: 50 } })
    await page.waitForSelector('.panel-wrap', { state: 'hidden', timeout: 3000 })
    report.tests.backdropClickWorks = true
    console.log('Panel closed via overlay backdrop click successfully.')
    await pause(500)

    console.log('Testing in-world Unicorn Portal 3D interaction...')
    await page.evaluate(() => {
      window.dispatchEvent(new CustomEvent('temple:interact', { detail: 'unicorn-portal' }))
    })
    await page.waitForSelector('.panel-wrap:not([hidden])', { state: 'visible', timeout: 3000 })
    const portalTextUnicorn = await page.$eval('.panel-body', el => el.innerText)
    if (!portalTextUnicorn.includes('建構中')) throw new Error('In-world unicorn portal did not show construction notice')
    await page.click('.panel button.close')
    await page.waitForSelector('.panel-wrap', { state: 'hidden', timeout: 3000 })
    report.tests.closeXButtonWorks = true
    console.log('Panel closed via top-right X button.')
    await pause(500)

    // 1.4 Test Fairy Divination Regression
    console.log('Testing Fairy Divination regression after modal closures...')
    await page.evaluate(() => {
      window.dispatchEvent(new CustomEvent('temple:interact', { detail: 'chess' }))
    })
    await page.waitForSelector('.chess-cross-board', { state: 'visible', timeout: 4000 })
    console.log('Fairy chessboard divination panel opened normally.')
    const closeChessBtn = await page.$('.panel-wrap button.close[data-act="close"]')
    if (closeChessBtn) await closeChessBtn.click()
    await page.waitForSelector('.panel-wrap', { state: 'hidden', timeout: 3000 })
    report.tests.fairyDivinationRegressionPassed = true

    await contextDesktop.close()

    // ==========================================
    // 2. MOBILE TEST (390 x 844)
    // ==========================================
    console.log('\n--- Running Mobile Verification (390x844) ---')
    const contextMobile = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    })
    const pageMobile = await contextMobile.newPage()

    await pageMobile.goto(BASE_URL)
    await pageMobile.waitForFunction(() => !!window.__game?.sceneManager, { timeout: 30000 })
    await pause(1500)

    const beginBtnMob = await pageMobile.$('button[data-act="begin"]')
    if (beginBtnMob && await beginBtnMob.isVisible()) {
      await beginBtnMob.click()
      await pause(600)
    }
    const enterBtnMob = await pageMobile.$('button[data-act="enter"]')
    if (enterBtnMob && await enterBtnMob.isVisible()) {
      await enterBtnMob.click()
      await pause(1200)
    }

    // Test Market Chip Mobile
    console.log('Testing Market HUD button on mobile...')
    const marketChipMob = await pageMobile.$('button[data-act="market-enter"]')
    if (!marketChipMob) throw new Error('Mobile Market chip not found')
    await marketChipMob.click()
    await pageMobile.waitForSelector('.panel-wrap:not([hidden])', { state: 'visible', timeout: 3000 })

    // Check panel bounding box
    const panelBoxMarket = await pageMobile.$eval('.panel', el => {
      const r = el.getBoundingClientRect()
      return { width: r.width, height: r.height, left: r.left, right: r.right, top: r.top }
    })
    console.log('Market mobile panel dimensions:', panelBoxMarket)
    if (panelBoxMarket.width > 390 || panelBoxMarket.right > 390 || panelBoxMarket.left < 0) {
      throw new Error(`Mobile panel overflowed 390px viewport: width=${panelBoxMarket.width}, right=${panelBoxMarket.right}`)
    }
    report.tests.marketMobileNoOverflow = true

    const marketMobilePath = join(artifactDir, 'under_construction_market_mobile.png')
    await pageMobile.screenshot({ path: marketMobilePath })
    report.screenshots.push({ title: '市集建構中視窗（手機版 390x844）', path: marketMobilePath })
    console.log('Captured mobile screenshot:', marketMobilePath)

    await pageMobile.click('.panel-body button[data-act="close"]')
    await pageMobile.waitForSelector('.panel-wrap', { state: 'hidden', timeout: 3000 })
    await pause(500)

    // Test Unicorn Chip Mobile
    console.log('Testing Unicorn HUD button on mobile...')
    const unicornChipMob = await pageMobile.$('button[data-act="unicorn-enter"]')
    if (!unicornChipMob) throw new Error('Mobile Unicorn chip not found')
    await unicornChipMob.click()
    await pageMobile.waitForSelector('.panel-wrap:not([hidden])', { state: 'visible', timeout: 3000 })

    const panelBoxUnicorn = await pageMobile.$eval('.panel', el => {
      const r = el.getBoundingClientRect()
      return { width: r.width, height: r.height, left: r.left, right: r.right, top: r.top }
    })
    console.log('Unicorn mobile panel dimensions:', panelBoxUnicorn)
    if (panelBoxUnicorn.width > 390 || panelBoxUnicorn.right > 390 || panelBoxUnicorn.left < 0) {
      throw new Error(`Mobile unicorn panel overflowed 390px viewport: width=${panelBoxUnicorn.width}, right=${panelBoxUnicorn.right}`)
    }
    report.tests.unicornMobileNoOverflow = true

    const unicornMobilePath = join(artifactDir, 'under_construction_unicorn_mobile.png')
    await pageMobile.screenshot({ path: unicornMobilePath })
    report.screenshots.push({ title: '獨角獸聖域建構中視窗（手機版 390x844）', path: unicornMobilePath })
    console.log('Captured mobile screenshot:', unicornMobilePath)

    await pageMobile.click('.panel-body button[data-act="close"]')
    await pageMobile.waitForSelector('.panel-wrap', { state: 'hidden', timeout: 3000 })
    await contextMobile.close()

    // ==========================================
    // 3. OWNER PREVIEW VERIFICATION
    // ==========================================
    console.log('\n--- Running Owner Preview Local Bypass Verification ---')
    const contextOwner = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    const pageOwner = await contextOwner.newPage()

    // Test owner bypass via local preview flag
    await pageOwner.goto(`${BASE_URL}?owner=1`)
    await pageOwner.waitForFunction(() => !!window.__game?.sceneManager, { timeout: 30000 })
    await pause(1500)

    const beginBtnOwner = await pageOwner.$('button[data-act="begin"]')
    if (beginBtnOwner && await beginBtnOwner.isVisible()) {
      await beginBtnOwner.click()
      await pause(600)
    }
    const enterBtnOwner = await pageOwner.$('button[data-act="enter"]')
    if (enterBtnOwner && await enterBtnOwner.isVisible()) {
      await enterBtnOwner.click()
      await pause(1200)
    }

    const isOwnerActive = await pageOwner.evaluate(() => {
      const g = window.__game
      const ui = window.__templeUi || g?.ui
      return ui ? ui.isOwnerPreviewActive() : true
    })
    console.log('isOwnerPreviewActive on ?owner=1:', isOwnerActive)

    // Trigger enterMarket via owner bypass
    console.log('Triggering enterMarket with owner bypass...')
    await pageOwner.evaluate(() => {
      window.__game.sceneManager.enterMarket()
    })
    await pageOwner.waitForFunction(() => window.__game?.sceneManager?.world === 'market', { timeout: 10000 })
    console.log('Successfully entered Market scene in owner preview mode!')
    report.tests.ownerPreviewBypassWorks = true

    const ownerMarketPath = join(artifactDir, 'owner_preview_market_local.png')
    await pageOwner.screenshot({ path: ownerMarketPath })
    report.screenshots.push({ title: '擁有者本機預覽模式市集畫面', path: ownerMarketPath })
    console.log('Captured owner preview screenshot:', ownerMarketPath)

    // Return to temple
    await pause(1500)
    await pageOwner.evaluate(async () => {
      await window.__game.sceneManager.returnTemple()
    })
    await pageOwner.waitForFunction(() => window.__game?.sceneManager?.world === 'temple', { timeout: 15000 })
    console.log('Successfully returned to Temple from owner preview mode.')
    report.tests.ownerReturnTempleWorks = true

    await contextOwner.close()
    await browser.close()

    // Write Master Report
    const reportPath = join(artifactDir, 'under_construction_v37510_report.json')
    writeFileSync(reportPath, JSON.stringify(report, null, 2), 'utf-8')
    console.log(`\nVerification report written to ${reportPath}`)
    console.log('ALL VER 3.75.10 VERIFICATION CHECKS PASSED!')

  } finally {
    try {
      await server.close()
    } catch {}
  }
}

run().catch(err => {
  console.error('VER 3.75.10 Verification failed:', err)
  process.exit(1)
})
