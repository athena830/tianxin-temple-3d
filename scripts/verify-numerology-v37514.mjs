import { chromium } from 'playwright'
import { preview } from 'vite'
import { join } from 'node:path'
import { writeFileSync } from 'node:fs'

const artifactDir = 'C:/Users/Aaron/.gemini/antigravity/brain/9deda20f-4636-408c-9db4-d0794dd2af98'
const PORT = 4192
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
    version: 'VER 3.75.14',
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

    // Enter Market in owner mode
    console.log('Entering market in owner preview mode...')
    await page.click('button[data-act="market-enter"]')
    await page.waitForFunction(() => window.__game?.sceneManager?.world === 'market', { timeout: 15000 })
    await pause(1200)

    // 1.1 First Entry Test (首次進入)
    console.log('1.1 Opening Life Numerology for FIRST TIME...')
    await page.evaluate(() => {
      const ui = window.__game?.ui || window.__templeUi
      ui?.openMarketPanel('life-numerology')
    })
    await page.waitForSelector('.market-panel.is-numerology-venue:not([hidden])', { state: 'visible', timeout: 5000 })
    await pause(600)

    // VERIFY FIRST ENTRY SHOWS INPUT SCREEN (NOT RESULT!)
    const formVisibleOnFirstEntry = await page.isVisible('.num-mystic-form')
    const dialSymbolOnFirstEntry = await page.$eval('.num-dial-number', el => el.innerText.trim())
    const hasResultPillOnFirstEntry = await page.$('.num-matrix-grid')

    console.log('First entry state: formVisible =', formVisibleOnFirstEntry, ', dialSymbol =', dialSymbolOnFirstEntry, ', hasResultMatrix =', !!hasResultPillOnFirstEntry)
    if (!formVisibleOnFirstEntry) {
      throw new Error('FAIL: First entry did NOT display birthdate input screen!')
    }
    if (dialSymbolOnFirstEntry !== '✧') {
      throw new Error(`FAIL: Expected dial symbol ✧ on first entry, got ${dialSymbolOnFirstEntry}`)
    }
    if (hasResultPillOnFirstEntry) {
      throw new Error('FAIL: Result matrix was displayed on first entry without user submission!')
    }
    report.tests.firstEntryShowsInputScreen = true

    // Capture Screenshot 1: 桌面輸入畫面
    const inputDesktopShot = join(artifactDir, 'numerology_input_desktop_v37514.png')
    await page.screenshot({ path: inputDesktopShot })
    report.screenshots.push({ title: '生命靈數館桌面輸入畫面', path: inputDesktopShot })
    console.log('Saved screenshot (桌面輸入畫面):', inputDesktopShot)

    // 1.2 Invalid Date Validation Test
    console.log('1.2 Testing invalid date submission...')
    await page.evaluate(() => {
      const input = document.getElementById('num-birthdate-input')
      if (input) input.value = ''
    })
    await page.click('.num-mystic-form button[type="submit"]')
    await pause(600)

    const errorVisible = await page.isVisible('.num-error')
    const errorText = await page.$eval('.num-error', el => el.innerText.trim())
    console.log('Empty date error display:', errorVisible, errorText)
    if (!errorVisible || !errorText.includes('請輸入出生年月日')) {
      throw new Error(`FAIL: Empty date validation failed! Expected error message, got: ${errorText}`)
    }
    report.tests.emptyDateValidation = true

    // 1.3 Active Calculation Flow (輸入有效生日並主動點擊計算)
    console.log('1.3 Entering valid birthdate 1995-07-03 and calculating...')
    await page.evaluate(() => {
      const input = document.getElementById('num-birthdate-input')
      if (input) {
        input.value = '1995-07-03'
        input.dispatchEvent(new Event('change', { bubbles: true }))
      }
    })
    await page.click('.num-mystic-form button[type="submit"]')
    await pause(1000)

    // Hard assert on result screen elements
    const dialNumAfterCalc = await page.$eval('.num-dial-number', el => el.innerText.trim())
    const traitPillText = await page.$eval('.num-traits-pill', el => el.innerText.trim())
    const matrixVisible = await page.isVisible('.num-matrix-grid')
    const headerTitle = await page.$eval('.num-header-pill', el => el.innerText.trim())

    console.log('Calculation result: LifePath =', dialNumAfterCalc, ', Traits =', traitPillText, ', MatrixVisible =', matrixVisible, ', Header =', headerTitle)
    if (dialNumAfterCalc !== '7') {
      throw new Error(`FAIL: Expected Life Path Number 7 for 1995-07-03, got ${dialNumAfterCalc}`)
    }
    if (!traitPillText.includes('洞察') && !traitPillText.includes('哲理')) {
      throw new Error(`FAIL: Expected traits for Life Path 7, got ${traitPillText}`)
    }
    if (!matrixVisible) {
      throw new Error('FAIL: 3x3 Nine-Grid matrix not visible on result screen!')
    }
    report.tests.activeCalculation = true

    // Capture Screenshot 2: 桌面結果畫面
    const resultDesktopShot = join(artifactDir, 'numerology_result_desktop_v37514.png')
    await page.screenshot({ path: resultDesktopShot })
    report.screenshots.push({ title: '生命靈數館桌面結果畫面（神祕星空風格）', path: resultDesktopShot })
    console.log('Saved screenshot (桌面結果畫面):', resultDesktopShot)

    // 1.4 Test "重新計算" Flow
    console.log('1.4 Clicking 重新計算 button...')
    await page.click('button[data-act="num-recalc"]')
    await pause(800)

    const formVisibleAfterRecalc = await page.isVisible('.num-mystic-form')
    const preservedDateVal = await page.$eval('#num-birthdate-input', el => el.value)
    const dialSymbolAfterRecalc = await page.$eval('.num-dial-number', el => el.innerText.trim())
    const hasResultPillAfterRecalc = await page.$('.num-matrix-grid')

    console.log('After recalc: formVisible =', formVisibleAfterRecalc, ', preservedDate =', preservedDateVal, ', dial =', dialSymbolAfterRecalc, ', hasMatrix =', !!hasResultPillAfterRecalc)
    if (!formVisibleAfterRecalc) {
      throw new Error('FAIL: Clicking 重新計算 did not return to input screen!')
    }
    if (preservedDateVal !== '1995-07-03') {
      throw new Error(`FAIL: Expected preserved date 1995-07-03 in input field, got ${preservedDateVal}`)
    }
    if (dialSymbolAfterRecalc !== '✧') {
      throw new Error(`FAIL: Expected dial symbol ✧ after recalc, got ${dialSymbolAfterRecalc}`)
    }
    if (hasResultPillAfterRecalc) {
      throw new Error('FAIL: Result matrix was automatically calculated after recalc!')
    }
    report.tests.recalcFlow = true

    // Capture Screenshot 3: 重新計算畫面
    const recalcDesktopShot = join(artifactDir, 'numerology_recalc_desktop_v37514.png')
    await page.screenshot({ path: recalcDesktopShot })
    report.screenshots.push({ title: '生命靈數館重新計算後畫面（保留生日無自動計算）', path: recalcDesktopShot })
    console.log('Saved screenshot (重新計算後畫面):', recalcDesktopShot)

    await contextDesktop.close()

    // ==========================================
    // 2. MOBILE TEST 1: iPhone 14 / Pro (390 x 844)
    // ==========================================
    console.log('\n--- 2. Running Mobile (390x844) Verification ---')
    const contextMobile390 = await browser.newContext({ viewport: { width: 390, height: 844 } })
    const pageMobile = await contextMobile390.newPage()
    await pageMobile.goto(`${BASE_URL}?owner=1`)
    await pageMobile.waitForFunction(() => !!window.__game?.sceneManager, { timeout: 30000 })
    await pause(1500)

    // Complete onboarding on mobile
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

    // Open Numerology on mobile
    await pageMobile.evaluate(() => {
      const ui = window.__game?.ui || window.__templeUi
      ui?.openMarketPanel('life-numerology')
    })
    await pageMobile.waitForSelector('.market-panel.is-numerology-venue:not([hidden])', { state: 'visible', timeout: 5000 })
    await pause(600)

    // Capture Mobile Input Screenshot
    const inputMobile390Shot = join(artifactDir, 'numerology_input_mobile390_v37514.png')
    await pageMobile.screenshot({ path: inputMobile390Shot })
    report.screenshots.push({ title: '生命靈數館手機版輸入畫面 (390x844)', path: inputMobile390Shot })
    console.log('Saved screenshot (手機版輸入畫面):', inputMobile390Shot)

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

    // Check no overflow on mobile 390
    const overflow390 = await pageMobile.evaluate(() => {
      const panel = document.querySelector('.market-panel.is-numerology-venue')
      const body = document.body
      return {
        panelScrollWidth: panel ? panel.scrollWidth : 0,
        panelClientWidth: panel ? panel.clientWidth : 0,
        bodyScrollWidth: body.scrollWidth,
        bodyClientWidth: body.clientWidth,
      }
    })
    console.log('Mobile 390 overflow check:', overflow390)
    if (overflow390.bodyScrollWidth > overflow390.bodyClientWidth + 1) {
      throw new Error(`FAIL: Horizontal overflow detected on 390px mobile! bodyScrollWidth=${overflow390.bodyScrollWidth}`)
    }
    report.tests.mobile390NoOverflow = true

    // Capture Mobile Result Screenshot
    const resultMobile390Shot = join(artifactDir, 'numerology_result_mobile390_v37514.png')
    await pageMobile.screenshot({ path: resultMobile390Shot })
    report.screenshots.push({ title: '生命靈數館手機版結果畫面 (390x844)', path: resultMobile390Shot })
    console.log('Saved screenshot (手機版結果畫面 390):', resultMobile390Shot)

    await contextMobile390.close()

    // ==========================================
    // 3. MOBILE TEST 2: Narrow Mobile (360 x 740)
    // ==========================================
    console.log('\n--- 3. Running Narrow Mobile (360x740) Verification ---')
    const contextMobile360 = await browser.newContext({ viewport: { width: 360, height: 740 } })
    const pageMobile360 = await contextMobile360.newPage()
    await pageMobile360.goto(`${BASE_URL}?owner=1`)
    await pageMobile360.waitForFunction(() => !!window.__game?.sceneManager, { timeout: 30000 })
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
      const panel = document.querySelector('.market-panel.is-numerology-venue')
      const body = document.body
      return {
        panelScrollWidth: panel ? panel.scrollWidth : 0,
        panelClientWidth: panel ? panel.clientWidth : 0,
        bodyScrollWidth: body.scrollWidth,
        bodyClientWidth: body.clientWidth,
      }
    })
    console.log('Mobile 360 overflow check:', overflow360)
    if (overflow360.bodyScrollWidth > overflow360.bodyClientWidth + 1) {
      throw new Error(`FAIL: Horizontal overflow detected on 360px mobile! bodyScrollWidth=${overflow360.bodyScrollWidth}`)
    }
    report.tests.mobile360NoOverflow = true

    const resultMobile360Shot = join(artifactDir, 'numerology_result_mobile360_v37514.png')
    await pageMobile360.screenshot({ path: resultMobile360Shot })
    report.screenshots.push({ title: '生命靈數館窄螢幕手機結果畫面 (360x740)', path: resultMobile360Shot })
    console.log('Saved screenshot (窄螢幕手機結果畫面 360):', resultMobile360Shot)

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

    console.log('\n=== ALL VER 3.75.14 VERIFICATION CHECKS PASSED SUCCESSFULLY! ===\n')
    report.status = 'SUCCESS'
  } catch (err) {
    console.error('\nVerification FAILED with error:', err)
    report.status = 'FAILED'
    report.error = err.message || String(err)
    throw err
  } finally {
    const reportPath = join(artifactDir, 'numerology_flow_v37514_report.json')
    writeFileSync(reportPath, JSON.stringify(report, null, 2), 'utf-8')
    console.log('Report saved to:', reportPath)
    await server.close()
  }
}

run().catch(err => {
  console.error(err)
  process.exit(1)
})
