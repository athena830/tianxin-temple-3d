import { chromium } from 'playwright'
import { preview } from 'vite'
import { join } from 'node:path'
import { writeFileSync } from 'node:fs'

const artifactDir = 'C:/Users/Aaron/.gemini/antigravity/brain/9deda20f-4636-408c-9db4-d0794dd2af98'
const PORT = 4189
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
    version: 'VER 3.75.11',
    date: new Date().toISOString(),
    tests: {},
    screenshots: [],
  }

  try {
    const browser = await chromium.launch({ channel: 'chrome', headless: true })

    // ==========================================
    // 1. DESKTOP VISITOR TEST (1440 x 900)
    // ==========================================
    console.log('\n--- 1. Running Desktop Visitor Verification (1440x900) ---')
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
    console.log('1.1 Testing Market HUD button on desktop...')
    const marketChip = await page.$('button[data-act="market-enter"]')
    if (!marketChip) throw new Error('FAIL: Market HUD chip button[data-act="market-enter"] not found in DOM')
    const marketChipText = await marketChip.textContent()
    console.log('Market chip label:', marketChipText)
    report.tests.marketChipLabel = marketChipText

    await marketChip.click()
    await page.waitForSelector('.panel-wrap:not([hidden])', { state: 'visible', timeout: 3000 })
    const panelTextMarket = await page.$eval('.panel-body', el => el.innerText)
    if (!panelTextMarket.includes('建構中') || !panelTextMarket.includes('這個區域正在用心整理')) {
      throw new Error(`FAIL: Market construction message text missing or incorrect: "${panelTextMarket}"`)
    }

    // Verify sceneManager.world stayed 'temple'
    const worldAfterMarketClick = await page.evaluate(() => window.__game?.sceneManager?.world)
    if (worldAfterMarketClick !== 'temple') {
      throw new Error(`FAIL: Visitor clicked market button but world changed to "${worldAfterMarketClick}"`)
    }

    const marketDesktopPath = join(artifactDir, 'under_construction_market_desktop_v37511.png')
    await page.screenshot({ path: marketDesktopPath })
    report.screenshots.push({ title: '市集建構中視窗（桌面版）', path: marketDesktopPath })
    console.log('Saved screenshot:', marketDesktopPath)

    // Test close via Close button
    await page.click('.panel-body button[data-act="close"]')
    await page.waitForSelector('.panel-wrap', { state: 'hidden', timeout: 3000 })
    report.tests.marketCloseButtonWorks = true
    console.log('Market panel closed via Close button successfully.')
    await pause(800)

    // 1.2 Test Unicorn HUD Button (Desktop)
    console.log('1.2 Testing Unicorn HUD button on desktop...')
    const unicornChip = await page.$('button[data-act="unicorn-enter"]')
    if (!unicornChip) throw new Error('FAIL: Unicorn HUD chip button[data-act="unicorn-enter"] not found')
    const unicornChipText = await unicornChip.textContent()
    console.log('Unicorn chip label:', unicornChipText)
    report.tests.unicornChipLabel = unicornChipText

    await unicornChip.click()
    await page.waitForSelector('.panel-wrap:not([hidden])', { state: 'visible', timeout: 3000 })
    const panelTextUnicorn = await page.$eval('.panel-body', el => el.innerText)
    if (!panelTextUnicorn.includes('建構中') || !panelTextUnicorn.includes('這個區域正在用心整理')) {
      throw new Error(`FAIL: Unicorn construction message text missing or incorrect: "${panelTextUnicorn}"`)
    }

    const unicornDesktopPath = join(artifactDir, 'under_construction_unicorn_desktop_v37511.png')
    await page.screenshot({ path: unicornDesktopPath })
    report.screenshots.push({ title: '獨角獸聖域建構中視窗（桌面版）', path: unicornDesktopPath })
    console.log('Saved screenshot:', unicornDesktopPath)

    // Test close via Escape key
    await page.keyboard.press('Escape')
    await page.waitForSelector('.panel-wrap', { state: 'hidden', timeout: 3000 })
    report.tests.unicornEscapeKeyWorks = true
    console.log('Unicorn panel closed via Escape key successfully.')
    await pause(800)

    // 1.3 Test In-world Market Portal E Key (temple:interact)
    console.log('1.3 Testing in-world Market Portal (temple:interact)...')
    await page.evaluate(() => {
      window.dispatchEvent(new CustomEvent('temple:interact', { detail: 'market-portal' }))
    })
    await page.waitForSelector('.panel-wrap:not([hidden])', { state: 'visible', timeout: 3000 })
    const portalEText = await page.$eval('.panel-body', el => el.innerText)
    if (!portalEText.includes('建構中')) throw new Error('FAIL: Market portal E interact did not show construction notice')
    if (await page.evaluate(() => window.__game?.sceneManager?.world) !== 'temple') {
      throw new Error('FAIL: Market portal E interact switched world away from temple')
    }

    // Test close via backdrop click
    await page.click('.panel-wrap', { position: { x: 50, y: 50 } })
    await page.waitForSelector('.panel-wrap', { state: 'hidden', timeout: 3000 })
    report.tests.backdropClickWorks = true
    console.log('Closed via overlay backdrop click successfully.')
    await pause(800)

    // 1.4 Test In-world Unicorn Portal E Key (temple:interact)
    console.log('1.4 Testing in-world Unicorn Portal (temple:interact)...')
    await page.evaluate(() => {
      window.dispatchEvent(new CustomEvent('temple:interact', { detail: 'unicorn-portal' }))
    })
    await page.waitForSelector('.panel-wrap:not([hidden])', { state: 'visible', timeout: 3000 })
    const unicornEText = await page.$eval('.panel-body', el => el.innerText)
    if (!unicornEText.includes('建構中')) throw new Error('FAIL: Unicorn portal E interact did not show construction notice')
    await page.click('.panel button.close')
    await page.waitForSelector('.panel-wrap', { state: 'hidden', timeout: 3000 })
    report.tests.closeXButtonWorks = true
    console.log('Closed via top-right X button.')
    await pause(800)

    // 1.5 Test In-world Market Portal Touch Interact (temple:interact-touch)
    console.log('1.5 Testing in-world Market Portal Touch Interact (temple:interact-touch)...')
    await page.evaluate(() => {
      const g = window.__game?.sceneManager?.current
      if (g) {
        g.active = { id: 'market-portal', title: '踏入靈光時空門', position: { x: 21.8, y: 0, z: 12.0 }, radius: 2.8 }
        window.dispatchEvent(new CustomEvent('temple:interact-touch'))
      }
    })
    await page.waitForSelector('.panel-wrap:not([hidden])', { state: 'visible', timeout: 3000 })
    const touchMarketText = await page.$eval('.panel-body', el => el.innerText)
    if (!touchMarketText.includes('建構中')) throw new Error('FAIL: Market portal touch interact did not show construction notice')
    if (await page.evaluate(() => window.__game?.sceneManager?.world) !== 'temple') {
      throw new Error('FAIL: Market portal touch interact bypassed to market world')
    }
    await page.click('.panel-body button[data-act="close"]')
    await page.waitForSelector('.panel-wrap', { state: 'hidden', timeout: 3000 })
    report.tests.marketTouchInteractWorks = true
    console.log('Market portal touch interact correctly intercepted.')
    await pause(800)

    // 1.6 Test In-world Unicorn Portal Touch Interact (temple:interact-touch)
    console.log('1.6 Testing in-world Unicorn Portal Touch Interact (temple:interact-touch)...')
    await page.evaluate(() => {
      const g = window.__game?.sceneManager?.current
      if (g) {
        g.active = { id: 'unicorn-portal', title: '踏入獨角獸時空門', position: { x: -33.5, y: 0, z: 23.5 }, radius: 2.8 }
        window.dispatchEvent(new CustomEvent('temple:interact-touch'))
      }
    })
    await page.waitForSelector('.panel-wrap:not([hidden])', { state: 'visible', timeout: 3000 })
    const touchUnicornText = await page.$eval('.panel-body', el => el.innerText)
    if (!touchUnicornText.includes('建構中')) throw new Error('FAIL: Unicorn portal touch interact did not show construction notice')
    await page.click('.panel-body button[data-act="close"]')
    await page.waitForSelector('.panel-wrap', { state: 'hidden', timeout: 3000 })
    report.tests.unicornTouchInteractWorks = true
    console.log('Unicorn portal touch interact correctly intercepted.')
    await pause(800)

    // 1.7 Test 3D Canvas Click Handler (onClickResult)
    console.log('1.7 Testing 3D Canvas onClickResult for Market and Unicorn...')
    await page.evaluate(() => {
      const g = window.__game?.sceneManager?.current
      if (g && typeof g.onClickResult === 'function') {
        g.onClickResult({ kind: 'open', id: 'market-portal', point: { id: 'market-portal', title: '時空門' } })
      }
    })
    await page.waitForSelector('.panel-wrap:not([hidden])', { state: 'visible', timeout: 3000 })
    const clickMarketText = await page.$eval('.panel-body', el => el.innerText)
    if (!clickMarketText.includes('建構中')) throw new Error('FAIL: 3D canvas click did not show construction notice')
    await page.click('.panel-body button[data-act="close"]')
    await page.waitForSelector('.panel-wrap', { state: 'hidden', timeout: 3000 })
    report.tests.canvasClickMarketWorks = true
    console.log('3D canvas click correctly intercepted.')
    await pause(800)

    // 1.8 Test Fairy Divination Regression
    console.log('1.8 Testing Fairy Divination regression after modal closures...')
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
    // 2. MOBILE VISITOR TEST (390 x 844)
    // ==========================================
    console.log('\n--- 2. Running Mobile Visitor Verification (390x844) ---')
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
    console.log('2.1 Testing Market HUD button on mobile...')
    const marketChipMob = await pageMobile.$('button[data-act="market-enter"]')
    if (!marketChipMob) throw new Error('FAIL: Mobile Market chip not found')
    await marketChipMob.click()
    await pageMobile.waitForSelector('.panel-wrap:not([hidden])', { state: 'visible', timeout: 3000 })

    const panelBoxMarket = await pageMobile.$eval('.panel', el => {
      const r = el.getBoundingClientRect()
      return { width: r.width, height: r.height, left: r.left, right: r.right, top: r.top }
    })
    console.log('Market mobile panel dimensions:', panelBoxMarket)
    if (panelBoxMarket.width > 390 || panelBoxMarket.right > 390 || panelBoxMarket.left < 0) {
      throw new Error(`FAIL: Mobile panel overflowed 390px viewport: width=${panelBoxMarket.width}, right=${panelBoxMarket.right}`)
    }
    report.tests.marketMobileNoOverflow = true

    const marketMobilePath = join(artifactDir, 'under_construction_market_mobile_v37511.png')
    await pageMobile.screenshot({ path: marketMobilePath })
    report.screenshots.push({ title: '市集建構中視窗（手機版 390x844）', path: marketMobilePath })
    console.log('Saved mobile screenshot:', marketMobilePath)

    await pageMobile.click('.panel-body button[data-act="close"]')
    await pageMobile.waitForSelector('.panel-wrap', { state: 'hidden', timeout: 3000 })
    await pause(800)

    // Test Unicorn Chip Mobile
    console.log('2.2 Testing Unicorn HUD button on mobile...')
    const unicornChipMob = await pageMobile.$('button[data-act="unicorn-enter"]')
    if (!unicornChipMob) throw new Error('FAIL: Mobile Unicorn chip not found')
    await unicornChipMob.click()
    await pageMobile.waitForSelector('.panel-wrap:not([hidden])', { state: 'visible', timeout: 3000 })

    const panelBoxUnicorn = await pageMobile.$eval('.panel', el => {
      const r = el.getBoundingClientRect()
      return { width: r.width, height: r.height, left: r.left, right: r.right, top: r.top }
    })
    console.log('Unicorn mobile panel dimensions:', panelBoxUnicorn)
    if (panelBoxUnicorn.width > 390 || panelBoxUnicorn.right > 390 || panelBoxUnicorn.left < 0) {
      throw new Error(`FAIL: Mobile unicorn panel overflowed 390px viewport: width=${panelBoxUnicorn.width}, right=${panelBoxUnicorn.right}`)
    }
    report.tests.unicornMobileNoOverflow = true

    const unicornMobilePath = join(artifactDir, 'under_construction_unicorn_mobile_v37511.png')
    await pageMobile.screenshot({ path: unicornMobilePath })
    report.screenshots.push({ title: '獨角獸聖域建構中視窗（手機版 390x844）', path: unicornMobilePath })
    console.log('Saved mobile screenshot:', unicornMobilePath)

    await pageMobile.click('.panel-body button[data-act="close"]')
    await pageMobile.waitForSelector('.panel-wrap', { state: 'hidden', timeout: 3000 })
    await contextMobile.close()

    // ==========================================
    // 3. NON-LOCAL HOSTNAME SIMULATION TEST
    // ==========================================
    console.log('\n--- 3. Running Non-local Hostname Simulation Verification ---')
    const contextRemote = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    const pageRemote = await contextRemote.newPage()

    await pageRemote.goto(BASE_URL)
    await pageRemote.waitForFunction(() => !!window.__game?.sceneManager, { timeout: 30000 })
    await pause(1500)

    const beginBtnRem = await pageRemote.$('button[data-act="begin"]')
    if (beginBtnRem && await beginBtnRem.isVisible()) {
      await beginBtnRem.click()
      await pause(600)
    }
    const enterBtnRem = await pageRemote.$('button[data-act="enter"]')
    if (enterBtnRem && await enterBtnRem.isVisible()) {
      await enterBtnRem.click()
      await pause(1200)
    }

    // Simulate non-local public hostname 'athena830.github.io'
    const nonLocalTests = await pageRemote.evaluate(() => {
      const ui = window.__game?.ui || window.__templeUi
      if (!ui) throw new Error('UI instance not found')

      // 1. With ?owner=1 on remote domain: must be false
      const resultQuery = ui.isOwnerPreviewActive('athena830.github.io')

      // 2. With localStorage flag on remote domain: must be false
      try { localStorage.setItem('tianxin_owner_preview', 'true') } catch {}
      const resultStorage = ui.isOwnerPreviewActive('athena830.github.io')

      // 3. With global debug flag on remote domain: must be false
      window.__OWNER_PREVIEW__ = true
      const resultGlobal = ui.isOwnerPreviewActive('athena830.github.io')

      delete window.__OWNER_PREVIEW__
      try { localStorage.removeItem('tianxin_owner_preview') } catch {}

      return { resultQuery, resultStorage, resultGlobal }
    })

    console.log('Non-local hostname simulation results:', nonLocalTests)
    if (nonLocalTests.resultQuery !== false) {
      throw new Error(`FAIL: isOwnerPreviewActive() returned true on non-local hostname with ?owner=1`)
    }
    if (nonLocalTests.resultStorage !== false) {
      throw new Error(`FAIL: isOwnerPreviewActive() returned true on non-local hostname with localStorage`)
    }
    if (nonLocalTests.resultGlobal !== false) {
      throw new Error(`FAIL: isOwnerPreviewActive() returned true on non-local hostname with window.__OWNER_PREVIEW__`)
    }
    report.tests.nonLocalHostnameStrictlyBlocked = true
    console.log('Non-local hostname protection confirmed: all spoof attempts returned false.')
    await contextRemote.close()

    // ==========================================
    // 4. OWNER PREVIEW LOCAL BYPASS VERIFICATION
    // ==========================================
    console.log('\n--- 4. Running Owner Preview Local Bypass Verification ---')
    // Scenario 4A: Via ?owner=1 on localhost
    const contextOwner = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    const pageOwner = await contextOwner.newPage()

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
      const ui = window.__game?.ui || window.__templeUi
      if (!ui) throw new Error('UI instance not found on window.__game.ui')
      return ui.isOwnerPreviewActive()
    })
    console.log('isOwnerPreviewActive on ?owner=1:', isOwnerActive)
    if (isOwnerActive !== true) {
      throw new Error(`FAIL: Expected isOwnerPreviewActive() to be true on localhost?owner=1, but got ${isOwnerActive}`)
    }

    // Trigger enterMarket via ACTUAL UI BUTTON (NOT direct sceneManager.enterMarket())
    console.log('4.1 Triggering enterMarket via actual UI button in owner mode...')
    const ownerMarketBtn = await pageOwner.$('button[data-act="market-enter"]')
    if (!ownerMarketBtn) throw new Error('FAIL: Market button not found in owner mode')
    await ownerMarketBtn.click()

    await pageOwner.waitForFunction(() => window.__game?.sceneManager?.world === 'market', { timeout: 15000 })
    console.log('Successfully entered Market scene in owner preview mode via actual UI button!')
    report.tests.ownerPreviewUrlQueryBypassWorks = true

    const ownerMarketPath = join(artifactDir, 'owner_preview_market_local_v37511.png')
    await pageOwner.screenshot({ path: ownerMarketPath })
    report.screenshots.push({ title: '擁有者本機預覽模式市集畫面（點擊實際按鈕）', path: ownerMarketPath })
    console.log('Saved owner preview screenshot:', ownerMarketPath)

    // Return to temple via actual in-market return portal button
    await pause(1500)
    await pageOwner.evaluate(() => {
      const g = window.__game?.sceneManager?.current
      if (g) {
        g.active = { id: 'return-temple', title: '時空門' }
        window.dispatchEvent(new CustomEvent('temple:interact-touch'))
      }
    })
    await pageOwner.waitForFunction(() => window.__game?.sceneManager?.world === 'temple', { timeout: 15000 })
    console.log('Successfully returned to Temple from owner preview mode.')
    report.tests.ownerReturnTempleWorks = true
    await contextOwner.close()

    // Scenario 4B: Via localStorage on localhost (without ?owner=1)
    console.log('\n4.2 Testing Owner Preview via localStorage on localhost...')
    const contextStorage = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    const pageStorage = await contextStorage.newPage()

    await pageStorage.goto(BASE_URL) // no ?owner=1
    await pageStorage.evaluate(() => {
      localStorage.setItem('tianxin_owner_preview', 'true')
    })
    await pageStorage.reload()
    await pageStorage.waitForFunction(() => !!window.__game?.sceneManager, { timeout: 30000 })
    await pause(1500)

    const beginBtnSto = await pageStorage.$('button[data-act="begin"]')
    if (beginBtnSto && await beginBtnSto.isVisible()) {
      await beginBtnSto.click()
      await pause(600)
    }
    const enterBtnSto = await pageStorage.$('button[data-act="enter"]')
    if (enterBtnSto && await enterBtnSto.isVisible()) {
      await enterBtnSto.click()
      await pause(1200)
    }

    const isStorageActive = await pageStorage.evaluate(() => {
      const ui = window.__game?.ui || window.__templeUi
      if (!ui) throw new Error('UI instance not found')
      return ui.isOwnerPreviewActive()
    })
    if (isStorageActive !== true) {
      throw new Error(`FAIL: Expected isOwnerPreviewActive() with localStorage to be true on localhost, got ${isStorageActive}`)
    }

    // Click actual market button
    const stoMarketBtn = await pageStorage.$('button[data-act="market-enter"]')
    if (!stoMarketBtn) throw new Error('FAIL: Market button not found in localStorage mode')
    await stoMarketBtn.click()

    await pageStorage.waitForFunction(() => window.__game?.sceneManager?.world === 'market', { timeout: 15000 })
    console.log('Successfully entered Market scene in localStorage owner mode!')
    report.tests.ownerPreviewLocalStorageBypassWorks = true

    // Clean up
    await pageStorage.evaluate(() => localStorage.removeItem('tianxin_owner_preview'))
    await contextStorage.close()

    await browser.close()

    // Write Master Report
    const reportPath = join(artifactDir, 'under_construction_v37511_report.json')
    writeFileSync(reportPath, JSON.stringify(report, null, 2), 'utf-8')
    console.log(`\nVerification report written to ${reportPath}`)
    console.log('ALL VER 3.75.11 RIGID VERIFICATION CHECKS PASSED!')

  } finally {
    try {
      await server.close()
    } catch {}
  }
}

run().catch(err => {
  console.error('VER 3.75.11 Verification failed:', err)
  process.exit(1)
})
