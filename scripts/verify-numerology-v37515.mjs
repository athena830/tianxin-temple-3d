import { chromium } from 'playwright'
import { preview } from 'vite'
import { join } from 'node:path'
import { writeFileSync } from 'node:fs'

const artifactDir = 'C:/Users/Aaron/.gemini/antigravity/brain/9deda20f-4636-408c-9db4-d0794dd2af98'
const PORT = 4193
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
    version: 'VER 3.75.15',
    date: new Date().toISOString(),
    tests: {},
    screenshots: [],
  }

  try {
    const browser = await chromium.launch({ channel: 'chrome', headless: true })

    // ==========================================
    // 1. DESKTOP TEST (1440 x 900)
    // ==========================================
    console.log('\n--- 1. Running Desktop Verification (1440x900) ---')
    const contextDesktop = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    const page = await contextDesktop.newPage()
    page.on('console', msg => console.log('PAGE LOG:', msg.text()))
    page.on('pageerror', err => console.error('PAGE ERROR:', err))

    await page.goto(`${BASE_URL}?owner=1`)
    await page.waitForFunction(() => !!window.__game?.sceneManager, { timeout: 60000 })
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

    // Enter Market in owner mode
    console.log('Entering market in owner preview mode...')
    await page.click('button[data-act="market-enter"]')
    await page.waitForFunction(() => window.__game?.sceneManager?.world === 'market', { timeout: 15000 })
    await pause(1200)

    // 1.1 Open Life Numerology (滿版全螢幕輸入畫面)
    console.log('1.1 Opening Life Numerology for FIRST TIME in full-screen mode...')
    await page.evaluate(() => {
      const ui = window.__game?.ui || window.__templeUi
      ui?.openMarketPanel('life-numerology')
    })
    await page.waitForSelector('.market-panel.is-numerology-venue:not([hidden])', { state: 'visible', timeout: 5000 })
    await pause(600)

    // Assert full-screen coverage and HUD occlusion
    const screenCheck = await page.evaluate(() => {
      const wrap = document.querySelector('.market-panel-wrap.is-numerology-active')
      const roHud = document.querySelector('.market-ro-hud')
      const badge = document.querySelector('.app-version-badge')
      const bodyHasClass = document.body.classList.contains('is-numerology-open')
      const wrapRect = wrap ? wrap.getBoundingClientRect() : null
      const roHudStyle = roHud ? window.getComputedStyle(roHud) : null

      return {
        bodyHasClass,
        wrapExists: !!wrap,
        wrapWidth: wrapRect ? wrapRect.width : 0,
        wrapHeight: wrapRect ? wrapRect.height : 0,
        roHudHidden: !roHud || roHudStyle?.display === 'none' || roHudStyle?.visibility === 'hidden' || roHudStyle?.opacity === '0',
      }
    })
    console.log('Screen check (滿版覆蓋檢查):', screenCheck)
    if (!screenCheck.bodyHasClass || !screenCheck.wrapExists) {
      throw new Error('FAIL: Full-screen class is-numerology-open or wrap not applied!')
    }
    if (screenCheck.wrapWidth < 1400 || screenCheck.wrapHeight < 850) {
      throw new Error(`FAIL: Wrap does not cover entire screen! width=${screenCheck.wrapWidth}, height=${screenCheck.wrapHeight}`)
    }
    if (!screenCheck.roHudHidden) {
      throw new Error('FAIL: Market RO HUD is still visible through full-screen numerology!')
    }
    report.tests.desktopFullScreenOcclusion = true

    // Capture Screenshot 1: 桌面生命靈數輸入畫面 (滿版)
    const inputDesktopShot = join(artifactDir, 'numerology_fullscreen_input_desktop_v37515.png')
    await page.screenshot({ path: inputDesktopShot })
    report.screenshots.push({ title: '生命靈數館滿版輸入畫面（桌面版）', path: inputDesktopShot })
    console.log('Saved screenshot 1 (桌面輸入畫面滿版):', inputDesktopShot)

    // 1.2 Calculate Life Path 7
    console.log('1.2 Entering valid birthdate 1995-07-03 and calculating...')
    await page.evaluate(() => {
      const input = document.getElementById('num-birthdate-input')
      if (input) {
        input.value = '1995-07-03'
        input.dispatchEvent(new Event('change', { bubbles: true }))
      }
    })
    await page.click('.num-mystic-form button[type="submit"]')
    await pause(1000)

    const dialNumAfterCalc = await page.$eval('.num-dial-number', el => el.innerText.trim())
    const traitPillText = await page.$eval('.num-traits-pill', el => el.innerText.trim())
    const matrixVisible = await page.isVisible('.num-matrix-grid')
    console.log('Calculation result: LifePath =', dialNumAfterCalc, ', Traits =', traitPillText, ', MatrixVisible =', matrixVisible)
    if (dialNumAfterCalc !== '7' || !matrixVisible) {
      throw new Error(`FAIL: Calculation failed on full-screen mode! Got ${dialNumAfterCalc}`)
    }
    report.tests.calculationAccurate = true

    // Capture Screenshot 2: 桌面生命靈數結果畫面 (滿版)
    const resultDesktopShot = join(artifactDir, 'numerology_fullscreen_result_desktop_v37515.png')
    await page.screenshot({ path: resultDesktopShot })
    report.screenshots.push({ title: '生命靈數館滿版結果畫面（桌面版）', path: resultDesktopShot })
    console.log('Saved screenshot 2 (桌面結果畫面滿版):', resultDesktopShot)

    // 1.3 Close & Return to Market
    console.log('1.3 Clicking 返回市集 button...')
    await page.click('button[data-act="market-panel-close"]')
    await pause(800)

    const returnCheck = await page.evaluate(() => {
      const wrap = document.querySelector('.market-panel-wrap')
      const roHud = document.querySelector('.market-ro-hud')
      const bodyHasClass = document.body.classList.contains('is-numerology-open')
      const wrapHidden = wrap ? wrap.hasAttribute('hidden') || window.getComputedStyle(wrap).display === 'none' : true
      const roHudVisible = roHud ? window.getComputedStyle(roHud).display !== 'none' && window.getComputedStyle(roHud).visibility !== 'hidden' : false

      return {
        bodyHasClass,
        wrapHidden,
        roHudVisible,
      }
    })
    console.log('Return to market check:', returnCheck)
    if (returnCheck.bodyHasClass || !returnCheck.wrapHidden) {
      throw new Error('FAIL: Full-screen panel did not close cleanly on 返回市集!')
    }
    if (!returnCheck.roHudVisible) {
      throw new Error('FAIL: Market RO HUD was not restored after closing!')
    }
    report.tests.desktopReturnMarketRestored = true

    // Capture Screenshot 3: 桌面關閉後返回市集畫面
    const returnedDesktopShot = join(artifactDir, 'numerology_closed_return_market_desktop_v37515.png')
    await page.screenshot({ path: returnedDesktopShot })
    report.screenshots.push({ title: '關閉生命靈數後返回市集畫面（桌面版）', path: returnedDesktopShot })
    console.log('Saved screenshot 3 (桌面返回市集畫面):', returnedDesktopShot)

    await contextDesktop.close()

    // ==========================================
    // 2. MOBILE TEST (390 x 844)
    // ==========================================
    console.log('\n--- 2. Running Mobile (390x844) Verification ---')
    const contextMobile390 = await browser.newContext({ viewport: { width: 390, height: 844 } })
    const pageMobile = await contextMobile390.newPage()
    await pageMobile.goto(`${BASE_URL}?owner=1`)
    await pageMobile.waitForFunction(() => !!window.__game?.sceneManager, { timeout: 60000 })
    await pause(1500)

    const mBegin = await pageMobile.$('button[data-act="begin"]')
    if (mBegin && await mBegin.isVisible()) {
      await mBegin.click()
      await pause(600)
    }
    const mEnter = await pageMobile.$('button[data-act="enter"]')
    if (mEnter && await mEnter.isVisible()) {
      await mEnter.click()
      await pause(1200)
    }

    await pageMobile.click('button[data-act="market-enter"]')
    await pageMobile.waitForFunction(() => window.__game?.sceneManager?.world === 'market', { timeout: 15000 })
    await pause(1000)

    // Open on mobile
    await pageMobile.evaluate(() => {
      const ui = window.__game?.ui || window.__templeUi
      ui?.openMarketPanel('life-numerology')
    })
    await pageMobile.waitForSelector('.market-panel.is-numerology-venue:not([hidden])', { state: 'visible', timeout: 5000 })
    await pause(600)

    // Mobile input overflow check
    const mOverflowInput = await pageMobile.evaluate(() => {
      const wrap = document.querySelector('.market-panel-wrap.is-numerology-active')
      const panel = document.querySelector('.market-panel.is-numerology-venue')
      return {
        bodyScrollWidth: document.body.scrollWidth,
        bodyClientWidth: document.body.clientWidth,
        wrapScrollWidth: wrap ? wrap.scrollWidth : 0,
        wrapClientWidth: wrap ? wrap.clientWidth : 0,
        panelScrollWidth: panel ? panel.scrollWidth : 0,
        panelClientWidth: panel ? panel.clientWidth : 0,
      }
    })
    console.log('Mobile 390 Input overflow check:', mOverflowInput)
    if (mOverflowInput.bodyScrollWidth > mOverflowInput.bodyClientWidth + 1 ||
        mOverflowInput.wrapScrollWidth > mOverflowInput.wrapClientWidth + 1) {
      throw new Error(`FAIL: Mobile 390 input horizontal overflow! wrapScroll=${mOverflowInput.wrapScrollWidth}`)
    }

    // Capture Screenshot 4: 手機版輸入畫面 (滿版)
    const inputMobile390Shot = join(artifactDir, 'numerology_fullscreen_input_mobile390_v37515.png')
    await pageMobile.screenshot({ path: inputMobile390Shot })
    report.screenshots.push({ title: '生命靈數館滿版輸入畫面 (手機 390x844)', path: inputMobile390Shot })
    console.log('Saved screenshot 4 (手機輸入滿版):', inputMobile390Shot)

    // Calculate on mobile
    await pageMobile.evaluate(() => {
      const input = document.getElementById('num-birthdate-input')
      if (input) {
        input.value = '1995-07-03'
        input.dispatchEvent(new Event('change', { bubbles: true }))
      }
    })
    await pageMobile.click('.num-mystic-form button[type="submit"]')
    await pause(1000)

    // Mobile result overflow check
    const mOverflowResult = await pageMobile.evaluate(() => {
      const wrap = document.querySelector('.market-panel-wrap.is-numerology-active')
      return {
        bodyScrollWidth: document.body.scrollWidth,
        bodyClientWidth: document.body.clientWidth,
        wrapScrollWidth: wrap ? wrap.scrollWidth : 0,
        wrapClientWidth: wrap ? wrap.clientWidth : 0,
      }
    })
    console.log('Mobile 390 Result overflow check:', mOverflowResult)
    if (mOverflowResult.bodyScrollWidth > mOverflowResult.bodyClientWidth + 1 ||
        mOverflowResult.wrapScrollWidth > mOverflowResult.wrapClientWidth + 1) {
      throw new Error(`FAIL: Mobile 390 result horizontal overflow! wrapScroll=${mOverflowResult.wrapScrollWidth}`)
    }
    report.tests.mobile390NoOverflow = true

    // Capture Screenshot 5: 手機版結果畫面 (滿版)
    const resultMobile390Shot = join(artifactDir, 'numerology_fullscreen_result_mobile390_v37515.png')
    await pageMobile.screenshot({ path: resultMobile390Shot })
    report.screenshots.push({ title: '生命靈數館滿版結果畫面 (手機 390x844)', path: resultMobile390Shot })
    console.log('Saved screenshot 5 (手機結果滿版):', resultMobile390Shot)

    // Close on mobile via top-right close ✕
    console.log('Closing mobile via top-right panel-x...')
    await pageMobile.click('.market-panel.is-numerology-venue .panel-x')
    await pause(800)

    // Capture Screenshot 6: 手機版關閉後返回市集畫面
    const returnedMobile390Shot = join(artifactDir, 'numerology_closed_return_market_mobile390_v37515.png')
    await pageMobile.screenshot({ path: returnedMobile390Shot })
    report.screenshots.push({ title: '關閉生命靈數後返回市集畫面 (手機 390x844)', path: returnedMobile390Shot })
    console.log('Saved screenshot 6 (手機返回市集畫面):', returnedMobile390Shot)

    await contextMobile390.close()

    // ==========================================
    // 3. NARROW MOBILE TEST (360 x 740)
    // ==========================================
    console.log('\n--- 3. Running Narrow Mobile (360x740) Verification ---')
    const contextMobile360 = await browser.newContext({ viewport: { width: 360, height: 740 } })
    const pageMobile360 = await contextMobile360.newPage()
    await pageMobile360.goto(`${BASE_URL}?owner=1`)
    await pageMobile360.waitForFunction(() => !!window.__game?.sceneManager, { timeout: 60000 })
    await pause(1200)

    const m360Begin = await pageMobile360.$('button[data-act="begin"]')
    if (m360Begin && await m360Begin.isVisible()) {
      await m360Begin.click()
      await pause(600)
    }
    const m360Enter = await pageMobile360.$('button[data-act="enter"]')
    if (m360Enter && await m360Enter.isVisible()) {
      await m360Enter.click()
      await pause(1200)
    }

    await pageMobile360.click('button[data-act="market-enter"]')
    await pageMobile360.waitForFunction(() => window.__game?.sceneManager?.world === 'market', { timeout: 15000 })
    await pause(1000)

    await pageMobile360.evaluate(() => {
      const ui = window.__game?.ui || window.__templeUi
      ui?.openMarketPanel('life-numerology')
    })
    await pageMobile360.waitForSelector('.market-panel.is-numerology-venue:not([hidden])', { state: 'visible', timeout: 5000 })
    await pause(600)

    await pageMobile360.evaluate(() => {
      const input = document.getElementById('num-birthdate-input')
      if (input) {
        input.value = '1995-07-03'
        input.dispatchEvent(new Event('change', { bubbles: true }))
      }
    })
    await pageMobile360.click('.num-mystic-form button[type="submit"]')
    await pause(1000)

    const overflow360 = await pageMobile360.evaluate(() => {
      const wrap = document.querySelector('.market-panel-wrap.is-numerology-active')
      return {
        bodyScrollWidth: document.body.scrollWidth,
        bodyClientWidth: document.body.clientWidth,
        wrapScrollWidth: wrap ? wrap.scrollWidth : 0,
        wrapClientWidth: wrap ? wrap.clientWidth : 0,
      }
    })
    console.log('Mobile 360 overflow check:', overflow360)
    if (overflow360.bodyScrollWidth > overflow360.bodyClientWidth + 1 ||
        overflow360.wrapScrollWidth > overflow360.wrapClientWidth + 1) {
      throw new Error(`FAIL: Horizontal overflow on 360px mobile! wrapScroll=${overflow360.wrapScrollWidth}`)
    }
    report.tests.mobile360NoOverflow = true

    const resultMobile360Shot = join(artifactDir, 'numerology_fullscreen_result_mobile360_v37515.png')
    await pageMobile360.screenshot({ path: resultMobile360Shot })
    report.screenshots.push({ title: '生命靈數館滿版結果畫面 (窄螢幕 360x740)', path: resultMobile360Shot })
    console.log('Saved screenshot 7 (窄螢幕手機結果畫面 360):', resultMobile360Shot)

    await contextMobile360.close()

    // ==========================================
    // 4. GENERAL VISITOR UNDER CONSTRUCTION REGRESSION
    // ==========================================
    console.log('\n--- 4. Running General Visitor Under Construction Regression ---')
    const contextVisitor = await browser.newContext({ viewport: { width: 1280, height: 800 } })
    const pageVisitor = await contextVisitor.newPage()
    await pageVisitor.goto(`${BASE_URL}`)
    await pageVisitor.waitForFunction(() => !!window.__game?.sceneManager, { timeout: 30000 })
    await pause(1000)

    const vBegin = await pageVisitor.$('button[data-act="begin"]')
    if (vBegin && await vBegin.isVisible()) {
      await vBegin.click()
      await pause(600)
    }
    const vEnter = await pageVisitor.$('button[data-act="enter"]')
    if (vEnter && await vEnter.isVisible()) {
      await vEnter.click()
      await pause(1000)
    }

    console.log('Visitor clicking top market button...')
    await pageVisitor.click('button[data-act="market-enter"]')
    await pageVisitor.waitForSelector('.panel-wrap:not([hidden])', { state: 'visible', timeout: 3000 })

    const panelText = await pageVisitor.$eval('.panel-body', el => el.innerText)
    const currentWorld = await pageVisitor.evaluate(() => window.__game?.sceneManager?.world)

    console.log('Visitor panel text includes 建構中:', panelText.includes('建構中'), ', world:', currentWorld)
    if (!panelText.includes('建構中')) {
      throw new Error('FAIL: Visitor did NOT see 市集建構中 notice!')
    }
    if (currentWorld !== 'temple') {
      throw new Error(`FAIL: Visitor bypassed under-construction into world: ${currentWorld}`)
    }
    report.tests.visitorUnderConstructionGating = true

    await contextVisitor.close()
    await browser.close()

    console.log('\n=== ALL VER 3.75.15 FULL-SCREEN VERIFICATION CHECKS PASSED SUCCESSFULLY! ===\n')
    report.status = 'SUCCESS'
  } catch (err) {
    console.error('\nVerification FAILED with error:', err)
    report.status = 'FAILED'
    report.error = err.message || String(err)
    throw err
  } finally {
    const reportPath = join(artifactDir, 'numerology_fullscreen_v37515_report.json')
    writeFileSync(reportPath, JSON.stringify(report, null, 2), 'utf-8')
    console.log('Report saved to:', reportPath)
    await server.close()
  }
}

run().catch(err => {
  console.error(err)
  process.exit(1)
})
