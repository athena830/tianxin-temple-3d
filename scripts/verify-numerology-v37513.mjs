import { chromium } from 'playwright'
import { preview } from 'vite'
import { join } from 'node:path'
import { writeFileSync } from 'node:fs'

const artifactDir = 'C:/Users/Aaron/.gemini/antigravity/brain/9deda20f-4636-408c-9db4-d0794dd2af98'
const PORT = 4191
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
    version: 'VER 3.75.13',
    date: new Date().toISOString(),
    tests: {},
    screenshots: [],
  }

  try {
    const browser = await chromium.launch({ channel: 'chrome', headless: true })

    // ==========================================
    // 1. DESKTOP TEST (1440 x 900) - FLOW VERIFICATION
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

    // Capture Screenshot 1: 首次進入畫面
    const firstEntryShot = join(artifactDir, 'numerology_first_entry_v37513.png')
    await page.screenshot({ path: firstEntryShot })
    report.screenshots.push({ title: '生命靈數館首次進入畫面（輸入畫面）', path: firstEntryShot })
    console.log('Saved screenshot 1 (首次進入):', firstEntryShot)

    // 1.2 Invalid Date Validation Test
    console.log('1.2 Testing invalid date submission...')
    await page.evaluate(() => {
      const inp = document.querySelector('#num-birthdate-input')
      if (inp) inp.value = ''
    })
    await page.click('.num-mystic-form button[type="submit"]')
    await pause(400)
    const errorText = await page.$eval('.num-error', el => el.innerText)
    if (!errorText.includes('請輸入出生年月日')) {
      throw new Error(`FAIL: Empty date submission did not show error, got: "${errorText}"`)
    }
    const resultMatrixStillHidden = !(await page.$('.num-matrix-grid'))
    if (!resultMatrixStillHidden) {
      throw new Error('FAIL: Result matrix shown after invalid date submission!')
    }
    report.tests.invalidDateRejected = true
    console.log('Invalid date correctly rejected with alert:', errorText)

    // 1.3 Active Submission & Result Test (結果畫面)
    console.log('1.3 Entering valid birthdate 1995-07-03 and submitting...')
    await page.fill('#num-birthdate-input', '1995-07-03')
    const submitBtnText = await page.$eval('.num-mystic-form button[type="submit"]', el => el.innerText)
    if (!submitBtnText.includes('計算生命靈數')) {
      throw new Error(`FAIL: Expected submit button text "計算生命靈數", got "${submitBtnText}"`)
    }
    await page.click('.num-mystic-form button[type="submit"]')
    await pause(800)

    // VERIFY RESULT SCREEN APPEARS
    await page.waitForSelector('.num-matrix-grid', { state: 'visible', timeout: 5000 })
    const dialNumResult = await page.$eval('.num-dial-number', el => el.innerText.trim())
    if (dialNumResult !== '7') {
      throw new Error(`FAIL: Expected calculated life path number 7, got ${dialNumResult}`)
    }
    const traitsResult = await page.$eval('.num-traits-pill', el => el.innerText)
    if (!traitsResult.includes('✦')) {
      throw new Error('FAIL: Traits pill missing ornamental stars')
    }
    report.tests.resultScreenCalculatedCorrectly = true
    console.log('Calculation result confirmed: Life Path =', dialNumResult, ', Traits =', traitsResult)

    // Capture Screenshot 2: 結果畫面
    const resultShot = join(artifactDir, 'numerology_result_v37513.png')
    await page.screenshot({ path: resultShot })
    report.screenshots.push({ title: '生命靈數館測算結果畫面（結果畫面）', path: resultShot })
    console.log('Saved screenshot 2 (結果畫面):', resultShot)

    // 1.4 Recalculate Test (重新計算後畫面)
    console.log('1.4 Clicking 重新計算 button...')
    await page.click('button[data-act="num-recalc"]')
    await pause(600)

    // VERIFY RETURNS TO INPUT SCREEN WITH PREVIOUS VALUE PRE-POPULATED
    await page.waitForSelector('.num-mystic-form', { state: 'visible', timeout: 3000 })
    const dialSymbolAfterRecalc = await page.$eval('.num-dial-number', el => el.innerText.trim())
    const inputValAfterRecalc = await page.$eval('#num-birthdate-input', el => el.value)
    const hasResultPillAfterRecalc = await page.$('.num-matrix-grid')

    console.log('After recalc: dialSymbol =', dialSymbolAfterRecalc, ', inputValue =', inputValAfterRecalc, ', hasResult =', !!hasResultPillAfterRecalc)
    if (dialSymbolAfterRecalc !== '✧') {
      throw new Error(`FAIL: Dial symbol after recalc should be ✧, got ${dialSymbolAfterRecalc}`)
    }
    if (inputValAfterRecalc !== '1995-07-03') {
      throw new Error(`FAIL: Input value was not preserved for confirmation, got "${inputValAfterRecalc}"`)
    }
    if (hasResultPillAfterRecalc) {
      throw new Error('FAIL: Result matrix was still visible after clicking recalc!')
    }
    report.tests.recalcReturnsToInputWithPreservedDate = true

    // Capture Screenshot 3: 重新計算後畫面
    const recalcShot = join(artifactDir, 'numerology_recalc_v37513.png')
    await page.screenshot({ path: recalcShot })
    report.screenshots.push({ title: '生命靈數館點擊重新計算後畫面（重新計算後）', path: recalcShot })
    console.log('Saved screenshot 3 (重新計算後):', recalcShot)

    // 1.5 Close and Re-open Test (關閉後再次進入仍先顯示輸入畫面)
    console.log('1.5 Testing Close panel and Re-enter Life Numerology...')
    await page.click('button.num-btn-return')
    await pause(600)
    const isHidden = await page.$eval('.market-panel-wrap', el => el.hidden)
    if (!isHidden) throw new Error('FAIL: Panel did not close after clicking return')

    // Re-open
    console.log('Re-opening Life Numerology venue...')
    await page.evaluate(() => {
      const ui = window.__game?.ui || window.__templeUi
      ui?.openMarketPanel('life-numerology')
    })
    await page.waitForSelector('.market-panel.is-numerology-venue:not([hidden])', { state: 'visible', timeout: 5000 })
    await pause(600)

    // VERIFY RE-OPEN STILL SHOWS INPUT SCREEN (NOT RESULT!)
    const formOnReopen = await page.isVisible('.num-mystic-form')
    const dialOnReopen = await page.$eval('.num-dial-number', el => el.innerText.trim())
    const resultOnReopen = await page.$('.num-matrix-grid')
    if (!formOnReopen || dialOnReopen !== '✧' || resultOnReopen) {
      throw new Error('FAIL: Re-opening Life Numerology did not show input screen!')
    }
    report.tests.reopenAlwaysShowsInputScreen = true
    console.log('Confirmed: Re-entering Life Numerology strictly displays input screen.')

    await contextDesktop.close()

    // ==========================================
    // 2. MOBILE TEST (390 x 844) - RESPONSIVENESS
    // ==========================================
    console.log('\n--- 2. Running Mobile Responsiveness Verification (390x844) ---')
    const contextMobile = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    })
    const pageMobile = await contextMobile.newPage()
    await pageMobile.goto(`${BASE_URL}?owner=1`)
    await pageMobile.waitForFunction(() => !!window.__game?.sceneManager, { timeout: 30000 })
    await pause(1500)

    const beginMob = await pageMobile.$('button[data-act="begin"]')
    if (beginMob && await beginMob.isVisible()) {
      await beginMob.click()
      await pause(600)
    }
    const enterMob = await pageMobile.$('button[data-act="enter"]')
    if (enterMob && await enterMob.isVisible()) {
      await enterMob.click()
      await pause(1200)
    }

    await pageMobile.click('button[data-act="market-enter"]')
    await pageMobile.waitForFunction(() => window.__game?.sceneManager?.world === 'market', { timeout: 15000 })
    await pause(1000)

    await pageMobile.evaluate(() => {
      const ui = window.__game?.ui || window.__templeUi
      ui?.openMarketPanel('life-numerology')
    })
    await pageMobile.waitForSelector('.market-panel.is-numerology-venue:not([hidden])', { state: 'visible', timeout: 5000 })
    await pause(600)

    const mobInputBox = await pageMobile.$eval('.market-panel', el => {
      const r = el.getBoundingClientRect()
      return { width: r.width, left: r.left, right: r.right }
    })
    console.log('Mobile 390px input panel dimensions:', mobInputBox)
    if (mobInputBox.width > 390 || mobInputBox.right > 390 || mobInputBox.left < 0) {
      throw new Error(`FAIL: Mobile input panel overflowed: ${JSON.stringify(mobInputBox)}`)
    }

    // Submit date on mobile
    await pageMobile.fill('#num-birthdate-input', '1995-07-03')
    await pageMobile.click('.num-mystic-form button[type="submit"]')
    await pause(800)

    const mobResultBox = await pageMobile.$eval('.market-panel', el => {
      const r = el.getBoundingClientRect()
      return { width: r.width, left: r.left, right: r.right }
    })
    console.log('Mobile 390px result panel dimensions:', mobResultBox)
    if (mobResultBox.width > 390 || mobResultBox.right > 390 || mobResultBox.left < 0) {
      throw new Error(`FAIL: Mobile result panel overflowed: ${JSON.stringify(mobResultBox)}`)
    }
    report.tests.mobile390Passed = true

    await contextMobile.close()

    // ==========================================
    // 3. REGRESSION TEST: VISITOR UNDER CONSTRUCTION
    // ==========================================
    console.log('\n--- 3. Running Visitor Under Construction Regression ---')
    const contextVisitor = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    const pageVisitor = await contextVisitor.newPage()
    await pageVisitor.goto(BASE_URL) // no ?owner=1
    await pageVisitor.waitForFunction(() => !!window.__game?.sceneManager, { timeout: 30000 })
    await pause(1500)

    const beginVis = await pageVisitor.$('button[data-act="begin"]')
    if (beginVis && await beginVis.isVisible()) {
      await beginVis.click()
      await pause(600)
    }
    const enterVis = await pageVisitor.$('button[data-act="enter"]')
    if (enterVis && await enterVis.isVisible()) {
      await enterVis.click()
      await pause(1200)
    }

    await pageVisitor.click('button[data-act="market-enter"]')
    await pageVisitor.waitForSelector('.panel-wrap:not([hidden])', { state: 'visible', timeout: 3000 })
    const noticeText = await pageVisitor.$eval('.panel-body', el => el.innerText)
    if (!noticeText.includes('建構中')) throw new Error('FAIL: Visitor market entrance did not show construction notice')
    if (await pageVisitor.evaluate(() => window.__game?.sceneManager?.world) !== 'temple') {
      throw new Error('FAIL: Visitor bypassed into market world')
    }
    report.tests.visitorUnderConstructionPreserved = true
    console.log('Visitor under construction protection confirmed.')

    await contextVisitor.close()
    await browser.close()

    // Write Master Report
    const reportPath = join(artifactDir, 'numerology_flow_v37513_report.json')
    writeFileSync(reportPath, JSON.stringify(report, null, 2), 'utf-8')
    console.log(`\nVerification report written to ${reportPath}`)
    console.log('ALL VER 3.75.13 FLOW VERIFICATION CHECKS PASSED!')

  } finally {
    try {
      await server.close()
    } catch {}
  }
}

run().catch(err => {
  console.error('VER 3.75.13 Verification failed:', err)
  process.exit(1)
})
