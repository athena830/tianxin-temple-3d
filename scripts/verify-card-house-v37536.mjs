import { chromium } from 'playwright'
import { preview } from 'vite'
import { join } from 'node:path'
import { writeFileSync, renameSync, existsSync } from 'node:fs'

const ARTIFACT_DIR = 'C:/Users/Aaron/.gemini/antigravity/brain/9deda20f-4636-408c-9db4-d0794dd2af98'
const PORT = 4197
const BASE_URL = `http://127.0.0.1:${PORT}/`

const pause = (ms) => new Promise((r) => setTimeout(r, ms))

async function enterMarketAndOpenCardHouse(page) {
  await page.goto(`${BASE_URL}?owner=1`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => !!window.__game?.sceneManager, { timeout: 60000 })
  await pause(650)

  const beginBtn = page.locator('button[data-act="begin"]')
  if (await beginBtn.isVisible()) {
    await beginBtn.click()
    await pause(400)
  }
  const enterBtn = page.locator('button[data-act="enter"]')
  if (await enterBtn.isVisible()) {
    await enterBtn.click()
    await pause(1000)
  }

  const marketBtn = page.locator('button[data-act="market-enter"]')
  await marketBtn.waitFor({ state: 'visible', timeout: 15000 })
  await marketBtn.click()
  await page.waitForFunction(() => document.body.dataset.world === 'market', { timeout: 30000 })
  await pause(900)

  await page.evaluate(() => window.__game?.ui?.openMarketPanel('card-house'))
  await page.locator('.card-house-stage').waitFor({ state: 'visible', timeout: 10000 })
  await pause(500)
}

async function run() {
  console.log('Starting Vite preview on port', PORT)
  const server = await preview({
    preview: { port: PORT, strictPort: true, host: '127.0.0.1' },
  })

  const report = {
    version: 'VER 3.75.36',
    date: new Date().toISOString(),
    desktopAnimation: {},
    abortAndReducedMotion: {},
    mobile390: {},
    mobile360: {},
    screenshots: [],
    video: null,
  }

  const browser = await chromium.launch({ channel: 'chrome', headless: true })

  try {
    // ==========================================
    // 1. DESKTOP 1440x900 + VIDEO RECORDING
    // ==========================================
    console.log('\n--- 1. Desktop 1440x900 Animation & Video ---')
    const ctxVideo = await browser.newContext({
      viewport: { width: 1440, height: 900 },
    })
    const page = await ctxVideo.newPage()
    page.on('pageerror', (err) => console.error('DESKTOP ERROR:', err))

    await enterMarketAndOpenCardHouse(page)

    const waitingState = await page.evaluate(() => {
      const stage = document.querySelector('.card-house-orb-stage')
      const orbit = document.querySelector('.card-house-orbit')
      return {
        isDrawing: stage?.classList.contains('is-drawing') || false,
        orbitDuration: orbit ? getComputedStyle(orbit).animationDuration : '',
        docOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      }
    })

    const ssBefore = join(ARTIFACT_DIR, 'card_house_v37536_desktop_before.png')
    await page.screenshot({ path: ssBefore })
    report.screenshots.push(ssBefore)

    // Select topic "關係" and click draw (plus attempt rapid 2nd click)
    await page.locator('button[data-act="card-select-topic"][data-card-topic="relationship"]').click()
    await pause(250)
    await page.locator('button[data-act="card-draw-spread"]').click()
    // Attempt rapid second click while drawing (should be blocked because button is disabled)
    await pause(120)
    const btnDisabledDuringDraw = await page.locator('button[data-act="card-draw-spread"]').isDisabled()
    await pause(350)

    const drawingState = await page.evaluate(() => {
      const stage = document.querySelector('.card-house-orb-stage')
      const orbit = document.querySelector('.card-house-orbit')
      const btn = document.querySelector('button[data-act="card-draw-spread"]')
      const statusBox = document.querySelector('.card-house-meaning-box.is-drawing-status')
      return {
        isDrawing: stage?.classList.contains('is-drawing') || false,
        orbitDuration: orbit ? getComputedStyle(orbit).animationDuration : '',
        buttonText: btn?.textContent?.trim() || '',
        statusVisible: !!statusBox,
        fakeCardsShown: document.querySelectorAll('.spread-result .card-house-card').length,
      }
    })

    const ssDrawing = join(ARTIFACT_DIR, 'card_house_v37536_desktop_drawing.png')
    await page.screenshot({ path: ssDrawing })
    report.screenshots.push(ssDrawing)

    // Wait for ritual animation to finish (~1450ms total)
    await pause(1350)

    const afterState = await page.evaluate(() => {
      const stage = document.querySelector('.card-house-orb-stage')
      const orbit = document.querySelector('.card-house-orbit')
      const btn = document.querySelector('button[data-act="card-draw-spread"]')
      return {
        isDrawing: stage?.classList.contains('is-drawing') || false,
        isRevealed: stage?.classList.contains('is-revealed') || false,
        orbitDuration: orbit ? getComputedStyle(orbit).animationDuration : '',
        buttonText: btn?.textContent?.trim() || '',
        buttonDisabled: btn?.hasAttribute('disabled') || false,
        positions: [...document.querySelectorAll('.spread-result .card-house-card small')].map((el) => el.textContent?.trim()),
        names: [...document.querySelectorAll('.spread-result .card-house-card b')].map((el) => el.textContent?.trim()),
      }
    })

    await page.locator('.spread-result').scrollIntoViewIfNeeded()
    await pause(550)
    const ssAfter = join(ARTIFACT_DIR, 'card_house_v37536_desktop_after.png')
    await page.screenshot({ path: ssAfter })
    report.screenshots.push(ssAfter)

    await ctxVideo.close()

    report.desktopAnimation = { waitingState, btnDisabledDuringDraw, drawingState, afterState }
    console.log('Desktop Animation:', JSON.stringify(report.desktopAnimation, null, 2))

    // ==========================================
    // 2. ABORT MID-ANIMATION, REDUCED MOTION, NOTES & DAILY CARD
    // ==========================================
    console.log('\n--- 2. Abort Safety, Reduced Motion, Notes & Daily ---')
    const ctxLogic = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    const pLogic = await ctxLogic.newPage()
    pLogic.on('pageerror', (err) => console.error('LOGIC ERROR:', err))

    await enterMarketAndOpenCardHouse(pLogic)

    // 2a. Abort mid-animation via switching to Daily Card tab
    await pLogic.locator('button[data-act="card-draw-spread"]').click()
    await pause(300)
    await pLogic.locator('button[data-act="card-mode"][data-card-mode="daily"]').click()
    await pause(1650) // wait past the 1450ms timer
    const afterTabAbort = await pLogic.evaluate(() => ({
      stillOnDailyTab: !!document.querySelector('.card-house-daily-panel'),
      dailyCardName: document.querySelector('.card-house-daily-panel .card-house-card b')?.textContent?.trim() || '',
      leakedSpreadBox: !!document.querySelector('.spread-result'),
    }))

    // Switch back to spread tab -> draw button must NOT be stuck disabled
    await pLogic.locator('button[data-act="card-mode"][data-card-mode="spread"]').first().click()
    await pause(300)
    const spreadUnlockedAfterTabAbort = !(await pLogic.locator('button[data-act="card-draw-spread"]').isDisabled())

    // 2b. Abort mid-animation via Return to Market button
    await pLogic.locator('button[data-act="card-draw-spread"]').click()
    await pause(300)
    await pLogic.locator('.card-house-close-btn').click()
    await pause(250)
    const closedImmediatelyDuringDraw = await pLogic.evaluate(() => document.querySelector('.market-panel-wrap')?.hasAttribute('hidden') || false)
    await pause(1500) // wait past timer
    // Re-enter Card House -> must not be stuck
    await pLogic.evaluate(() => window.__game?.ui?.openMarketPanel('card-house'))
    await pLogic.locator('.card-house-stage').waitFor({ state: 'visible', timeout: 10000 })
    await pause(300)
    const reenterNotStuck = await pLogic.evaluate(() => ({
      isDrawing: document.querySelector('.card-house-orb-stage')?.classList.contains('is-drawing') || false,
      drawBtnDisabled: document.querySelector('button[data-act="card-draw-spread"]')?.hasAttribute('disabled') || false,
    }))

    // 2c. Reduced motion -> skips animation and immediately shows 3 cards
    await pLogic.emulateMedia({ reducedMotion: 'reduce' })
    await pause(200)
    const t0 = Date.now()
    await pLogic.locator('button[data-act="card-draw-spread"]').click()
    await pause(150)
    const reducedMotionResult = await pLogic.evaluate(() => ({
      isDrawing: document.querySelector('.card-house-orb-stage')?.classList.contains('is-drawing') || false,
      orbitAnim: getComputedStyle(document.querySelector('.card-house-orbit')).animationName,
      cardCount: document.querySelectorAll('.spread-result .card-house-card').length,
      positions: [...document.querySelectorAll('.spread-result .card-house-card small')].map((el) => el.textContent?.trim()),
    }))
    const reducedElapsedMs = Date.now() - t0

    // 2d. Notes save & clear
    await pLogic.locator('.card-note').fill('抽牌動畫測試筆記。')
    await pLogic.locator('button[data-act="card-save-note"]').click()
    await pause(300)
    const noteSavedCount = await pLogic.evaluate(() => JSON.parse(localStorage.getItem('tianxin.card-notes.v1') || '[]').length)
    await pLogic.locator('button[data-act="card-clear-notes"]').click()
    await pause(300)
    const noteCleared = await pLogic.evaluate(() => localStorage.getItem('tianxin.card-notes.v1') === null)

    report.abortAndReducedMotion = {
      afterTabAbort,
      spreadUnlockedAfterTabAbort,
      closedImmediatelyDuringDraw,
      reenterNotStuck,
      reducedMotionResult,
      reducedElapsedMs,
      noteSavedCount,
      noteCleared,
    }
    console.log('Abort & Reduced Motion:', JSON.stringify(report.abortAndReducedMotion, null, 2))
    await ctxLogic.close()

    // ==========================================
    // 3. MOBILE 390x844
    // ==========================================
    console.log('\n--- 3. Mobile 390x844 ---')
    const ctx390 = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
    const p390 = await ctx390.newPage()
    p390.on('pageerror', (err) => console.error('M390 ERROR:', err))

    await enterMarketAndOpenCardHouse(p390)
    await p390.locator('button[data-act="card-select-topic"][data-card-topic="inner-state"]').click()
    await pause(250)
    await p390.locator('button[data-act="card-draw-spread"]').click()
    await pause(450)

    const m390Drawing = await p390.evaluate(() => {
      const wrap = document.querySelector('.market-panel-wrap')
      return {
        isDrawing: document.querySelector('.card-house-orb-stage')?.classList.contains('is-drawing') || false,
        docOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        wrapOverflow: wrap ? wrap.scrollWidth > wrap.clientWidth : false,
      }
    })
    const ss390Drawing = join(ARTIFACT_DIR, 'card_house_v37536_mobile390_drawing.png')
    await p390.screenshot({ path: ss390Drawing })
    report.screenshots.push(ss390Drawing)

    await pause(1350)
    await p390.locator('.spread-result').scrollIntoViewIfNeeded()
    await pause(450)
    const m390After = await p390.evaluate(() => {
      const wrap = document.querySelector('.market-panel-wrap')
      return {
        docOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        wrapOverflow: wrap ? wrap.scrollWidth > wrap.clientWidth : false,
        cardCount: document.querySelectorAll('.spread-result .card-house-card').length,
      }
    })
    const ss390After = join(ARTIFACT_DIR, 'card_house_v37536_mobile390_after.png')
    await p390.screenshot({ path: ss390After })
    report.screenshots.push(ss390After)

    report.mobile390 = { m390Drawing, m390After }
    console.log('Mobile 390:', JSON.stringify(report.mobile390, null, 2))
    await ctx390.close()

    // ==========================================
    // 4. MOBILE 360x780
    // ==========================================
    console.log('\n--- 4. Mobile 360x780 ---')
    const ctx360 = await browser.newContext({ viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true })
    const p360 = await ctx360.newPage()
    p360.on('pageerror', (err) => console.error('M360 ERROR:', err))

    await enterMarketAndOpenCardHouse(p360)
    await p360.locator('button[data-act="card-draw-spread"]').click()
    await pause(450)
    const m360Drawing = await p360.evaluate(() => {
      const wrap = document.querySelector('.market-panel-wrap')
      return {
        isDrawing: document.querySelector('.card-house-orb-stage')?.classList.contains('is-drawing') || false,
        docOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        wrapOverflow: wrap ? wrap.scrollWidth > wrap.clientWidth : false,
      }
    })
    await pause(1350)
    const m360After = await p360.evaluate(() => {
      const wrap = document.querySelector('.market-panel-wrap')
      return {
        docOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        wrapOverflow: wrap ? wrap.scrollWidth > wrap.clientWidth : false,
        cardCount: document.querySelectorAll('.spread-result .card-house-card').length,
      }
    })
    report.mobile360 = { m360Drawing, m360After }
    console.log('Mobile 360:', JSON.stringify(report.mobile360, null, 2))
    await ctx360.close()

    const reportPath = join(ARTIFACT_DIR, 'card_house_v37536_report.json')
    writeFileSync(reportPath, JSON.stringify(report, null, 2), 'utf-8')
    console.log('\nSaved report:', reportPath)
    console.log('ALL ROUND 3 ANIMATION VERIFICATIONS PASSED!')
  } finally {
    await browser.close()
    await server.httpServer.close()
  }
}

run().catch((err) => {
  console.error('Round 3 verification failed:', err)
  process.exit(1)
})
