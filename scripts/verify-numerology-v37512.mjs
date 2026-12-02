import { chromium } from 'playwright'
import { preview } from 'vite'
import { join } from 'node:path'
import { writeFileSync } from 'node:fs'

const artifactDir = 'C:/Users/Aaron/.gemini/antigravity/brain/9deda20f-4636-408c-9db4-d0794dd2af98'
const PORT = 4190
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
    version: 'VER 3.75.12',
    date: new Date().toISOString(),
    tests: {},
    screenshots: [],
  }

  try {
    const browser = await chromium.launch({ channel: 'chrome', headless: true })

    // ==========================================
    // 1. DESKTOP TEST (1440 x 900) - OWNER PREVIEW
    // ==========================================
    console.log('\n--- 1. Running Desktop Verification (1440x900) ---')
    const contextDesktop = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    const page = await contextDesktop.newPage()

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

    // Enter Market
    console.log('Entering market in owner preview mode...')
    await page.click('button[data-act="market-enter"]')
    await page.waitForFunction(() => window.__game?.sceneManager?.world === 'market', { timeout: 15000 })
    await pause(1200)
    report.tests.enteredMarketInOwnerMode = true

    // Open Numerology Experience
    console.log('Opening Life Numerology experience...')
    await page.evaluate(() => {
      const ui = window.__game?.ui || window.__templeUi
      ui?.openMarketPanel('life-numerology')
    })
    await page.waitForSelector('.market-panel.is-numerology-venue:not([hidden])', { state: 'visible', timeout: 5000 })
    report.tests.numerologyVenueClassApplied = true
    await pause(600)

    // 1.1 Test Result Screen (Default initial calculation)
    console.log('1.1 Verifying default numerology result screen on desktop...')
    const headerPill = await page.$eval('.num-header-pill', el => el.innerText)
    if (!headerPill.includes('生命靈數館')) throw new Error(`FAIL: Header cartouche missing: "${headerPill}"`)
    report.tests.headerCartoucheVisible = true

    const dialNumberInitial = await page.$eval('.num-dial-number', el => el.innerText.trim())
    console.log('Initial dial number:', dialNumberInitial)

    // Check Nine-grid matrix
    const matrixCells = await page.$$('.num-matrix-cell')
    if (matrixCells.length !== 9) throw new Error(`FAIL: Expected 9 cells in matrix, got ${matrixCells.length}`)
    report.tests.nineGridHasNineCells = true

    // Calculate a known date (1995-07-03 -> Life path 7)
    console.log('1.2 Testing Recalculate (input mode) and calculating Life Path 7...')
    await page.click('button[data-act="num-recalc"]')
    await pause(500)

    // Check input view elements
    await page.waitForSelector('.num-mystic-form', { state: 'visible', timeout: 3000 })
    const inputDialChar = await page.$eval('.num-dial-number', el => el.innerText.trim())
    if (inputDialChar !== '✧') throw new Error(`FAIL: Expected input dial to show ✧, got ${inputDialChar}`)
    report.tests.inputModeShowsStarSymbol = true

    // Screenshot Desktop Input
    const inputDesktopPath = join(artifactDir, 'numerology_input_desktop_v37512.png')
    await page.screenshot({ path: inputDesktopPath })
    report.screenshots.push({ title: '生命靈數館輸入畫面（桌面版）', path: inputDesktopPath })
    console.log('Saved screenshot:', inputDesktopPath)

    // Test error tip on empty submit
    await page.evaluate(() => {
      const inp = document.querySelector('#num-birthdate-input')
      if (inp) inp.value = ''
    })
    await page.click('.num-mystic-form button[type="submit"]')
    await pause(400)
    const errorText = await page.$eval('.num-error', el => el.innerText)
    if (!errorText.includes('請輸入出生年月日')) {
      throw new Error(`FAIL: Expected error text for empty date, got: "${errorText}"`)
    }
    report.tests.emptyDateErrorShown = true
    console.log('Error validation confirmed:', errorText)

    // Fill date 1995-07-03 (sums to 7)
    await page.fill('#num-birthdate-input', '1995-07-03')
    await page.click('.num-mystic-form button[type="submit"]')
    await pause(800)

    // Verify Result Screen for Life Path 7
    await page.waitForSelector('.num-traits-pill', { state: 'visible', timeout: 3000 })
    const dialNumber7 = await page.$eval('.num-dial-number', el => el.innerText.trim())
    if (dialNumber7 !== '7') throw new Error(`FAIL: Expected dial number 7, got ${dialNumber7}`)
    report.tests.lifePathNumber7Correct = true

    const traitsText = await page.$eval('.num-traits-pill', el => el.innerText)
    console.log('Life path 7 traits pill:', traitsText)
    if (!traitsText.includes('✦')) throw new Error('FAIL: Traits pill missing ornamental stars')
    report.tests.traitsPillFormatted = true

    // Check lead paragraph
    const leadText = await page.$eval('.num-cosmic-lead', el => el.innerText)
    if (!leadText.includes('7') || !leadText.includes('生命靈數')) {
      throw new Error(`FAIL: Lead explanation text missing expected terms: "${leadText}"`)
    }

    // Check 3x3 Grid values for 1995-07-03
    // Digits in 1995-07-03: 1, 9, 9, 5, 0, 7, 0, 3
    // Sum1: 34 (3, 4)
    // Sum2: 7
    // Present: 1, 3, 4, 5, 7, 9
    // Empty: 2, 6, 8
    const cell7Text = await page.$eval('.num-matrix-cell[aria-label*="數字 7"]', el => el.innerText)
    if (!cell7Text.includes('7')) throw new Error(`FAIL: Cell 7 should show digit 7, got "${cell7Text}"`)
    const cell2Text = await page.$eval('.num-matrix-cell[aria-label*="數字 2"]', el => el.innerText)
    if (cell2Text.includes('2')) throw new Error(`FAIL: Cell 2 should be empty, got "${cell2Text}"`)
    report.tests.gridPresenceDistinctionCorrect = true

    // Screenshot Desktop Result
    const resultDesktopPath = join(artifactDir, 'numerology_result_desktop_v37512.png')
    await page.screenshot({ path: resultDesktopPath })
    report.screenshots.push({ title: '生命靈數館結果畫面（桌面版）', path: resultDesktopPath })
    console.log('Saved screenshot:', resultDesktopPath)

    // Test Return to market via button
    await page.click('button.num-btn-return')
    await pause(500)
    const isHiddenAfterReturn = await page.$eval('.market-panel-wrap', el => el.hidden)
    if (!isHiddenAfterReturn) throw new Error('FAIL: Market panel did not hide after clicking return button')
    report.tests.returnButtonClosesPanel = true
    console.log('Market panel closed via Return button.')

    await contextDesktop.close()

    // ==========================================
    // 2. MOBILE TEST (390 x 844) - IPHONE 13/14
    // ==========================================
    console.log('\n--- 2. Running Mobile Verification (390x844) ---')
    const contextMobile = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    })
    const pageMobile = await contextMobile.newPage()
    await pageMobile.goto(`${BASE_URL}?owner=1`)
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

    // Enter Market & Open Numerology
    await pageMobile.click('button[data-act="market-enter"]')
    await pageMobile.waitForFunction(() => window.__game?.sceneManager?.world === 'market', { timeout: 15000 })
    await pause(1000)

    await pageMobile.evaluate(() => {
      const ui = window.__game?.ui || window.__templeUi
      ui?.openMarketPanel('life-numerology')
    })
    await pageMobile.waitForSelector('.market-panel.is-numerology-venue:not([hidden])', { state: 'visible', timeout: 5000 })
    await pause(600)

    // Check dimensions on mobile (390px)
    const mobilePanelBox = await pageMobile.$eval('.market-panel', el => {
      const r = el.getBoundingClientRect()
      return { width: r.width, height: r.height, left: r.left, right: r.right }
    })
    console.log('Mobile 390px panel dimensions:', mobilePanelBox)
    if (mobilePanelBox.width > 390 || mobilePanelBox.right > 390 || mobilePanelBox.left < 0) {
      throw new Error(`FAIL: Panel overflowed 390px viewport: width=${mobilePanelBox.width}, right=${mobilePanelBox.right}`)
    }
    report.tests.mobile390NoOverflow = true

    // Screenshot Mobile Result
    const resultMobilePath = join(artifactDir, 'numerology_result_mobile_v37512.png')
    await pageMobile.screenshot({ path: resultMobilePath })
    report.screenshots.push({ title: '生命靈數館結果畫面（手機版 390x844）', path: resultMobilePath })
    console.log('Saved screenshot:', resultMobilePath)

    // Switch to input mode on mobile
    await pageMobile.click('button[data-act="num-recalc"]')
    await pause(500)
    await pageMobile.waitForSelector('.num-mystic-form', { state: 'visible', timeout: 3000 })

    const inputMobilePath = join(artifactDir, 'numerology_input_mobile_v37512.png')
    await pageMobile.screenshot({ path: inputMobilePath })
    report.screenshots.push({ title: '生命靈數館輸入畫面（手機版 390x844）', path: inputMobilePath })
    console.log('Saved screenshot:', inputMobilePath)

    await contextMobile.close()

    // ==========================================
    // 3. NARROW MOBILE TEST (360 x 780)
    // ==========================================
    console.log('\n--- 3. Running Narrow Mobile Verification (360x780) ---')
    const contextNarrow = await browser.newContext({
      viewport: { width: 360, height: 780 },
      isMobile: true,
      hasTouch: true,
    })
    const pageNarrow = await contextNarrow.newPage()
    await pageNarrow.goto(`${BASE_URL}?owner=1`)
    await pageNarrow.waitForFunction(() => !!window.__game?.sceneManager, { timeout: 30000 })
    await pause(1500)

    const beginBtnNar = await pageNarrow.$('button[data-act="begin"]')
    if (beginBtnNar && await beginBtnNar.isVisible()) {
      await beginBtnNar.click()
      await pause(600)
    }
    const enterBtnNar = await pageNarrow.$('button[data-act="enter"]')
    if (enterBtnNar && await enterBtnNar.isVisible()) {
      await enterBtnNar.click()
      await pause(1200)
    }

    await pageNarrow.click('button[data-act="market-enter"]')
    await pageNarrow.waitForFunction(() => window.__game?.sceneManager?.world === 'market', { timeout: 15000 })
    await pause(1000)

    await pageNarrow.evaluate(() => {
      const ui = window.__game?.ui || window.__templeUi
      ui?.openMarketPanel('life-numerology')
    })
    await pageNarrow.waitForSelector('.market-panel.is-numerology-venue:not([hidden])', { state: 'visible', timeout: 5000 })
    await pause(600)

    const narrowPanelBox = await pageNarrow.$eval('.market-panel', el => {
      const r = el.getBoundingClientRect()
      return { width: r.width, height: r.height, left: r.left, right: r.right }
    })
    console.log('Narrow 360px panel dimensions:', narrowPanelBox)
    if (narrowPanelBox.width > 360 || narrowPanelBox.right > 360 || narrowPanelBox.left < 0) {
      throw new Error(`FAIL: Panel overflowed 360px viewport: width=${narrowPanelBox.width}, right=${narrowPanelBox.right}`)
    }
    report.tests.narrow360NoOverflow = true

    await contextNarrow.close()

    // ==========================================
    // 4. REGRESSION CHECK: VISITOR UNDER CONSTRUCTION
    // ==========================================
    console.log('\n--- 4. Checking Visitor Under Construction Regression ---')
    const contextVisitor = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    const pageVisitor = await contextVisitor.newPage()
    await pageVisitor.goto(BASE_URL) // no ?owner=1
    await pageVisitor.waitForFunction(() => !!window.__game?.sceneManager, { timeout: 30000 })
    await pause(1500)

    const beginBtnVis = await pageVisitor.$('button[data-act="begin"]')
    if (beginBtnVis && await beginBtnVis.isVisible()) {
      await beginBtnVis.click()
      await pause(600)
    }
    const enterBtnVis = await pageVisitor.$('button[data-act="enter"]')
    if (enterBtnVis && await enterBtnVis.isVisible()) {
      await enterBtnVis.click()
      await pause(1200)
    }

    await pageVisitor.click('button[data-act="market-enter"]')
    await pageVisitor.waitForSelector('.panel-wrap:not([hidden])', { state: 'visible', timeout: 3000 })
    const panelText = await pageVisitor.$eval('.panel-body', el => el.innerText)
    if (!panelText.includes('建構中')) throw new Error('FAIL: Visitor market entrance did not show construction notice')
    if (await pageVisitor.evaluate(() => window.__game?.sceneManager?.world) !== 'temple') {
      throw new Error('FAIL: Visitor bypassed into market world')
    }
    report.tests.visitorUnderConstructionPreserved = true
    console.log('Visitor under construction protection confirmed.')

    await contextVisitor.close()
    await browser.close()

    // Write Master Report
    const reportPath = join(artifactDir, 'numerology_v37512_report.json')
    writeFileSync(reportPath, JSON.stringify(report, null, 2), 'utf-8')
    console.log(`\nVerification report written to ${reportPath}`)
    console.log('ALL VER 3.75.12 NUMEROLOGY VERIFICATION CHECKS PASSED!')

  } finally {
    try {
      await server.close()
    } catch {}
  }
}

run().catch(err => {
  console.error('VER 3.75.12 Verification failed:', err)
  process.exit(1)
})
