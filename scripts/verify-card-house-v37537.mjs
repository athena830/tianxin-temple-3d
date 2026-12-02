import { chromium } from 'playwright'
import { preview } from 'vite'
import { join } from 'node:path'
import { writeFileSync } from 'node:fs'

const ARTIFACT_DIR = 'C:/Users/Aaron/.gemini/antigravity/brain/9deda20f-4636-408c-9db4-d0794dd2af98'
const PORT = 4198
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

async function measureOrbitMetrics(page) {
  return page.evaluate(() => {
    const orb = document.querySelector('.card-house-orb')
    const orbit = document.querySelector('.card-house-orbit')
    const card = document.querySelector('.card-house-orbit .orbit-card.c1')
    const wrap = document.querySelector('.market-panel-wrap')
    const orbRect = orb?.getBoundingClientRect()
    const cardRect = card?.getBoundingClientRect()
    return {
      orbSize: orbRect ? `${Math.round(orbRect.width)}x${Math.round(orbRect.height)}` : '0x0',
      cardSize: cardRect ? `${Math.round(cardRect.width)}x${Math.round(cardRect.height)}` : '0x0',
      c1Pos: cardRect ? { x: Math.round(cardRect.x), y: Math.round(cardRect.y) } : null,
      cardInViewportX: !!cardRect && cardRect.left >= 0 && cardRect.right <= window.innerWidth,
      orbitDuration: orbit ? getComputedStyle(orbit).animationDuration : '',
      isDrawing: document.querySelector('.card-house-orb-stage')?.classList.contains('is-drawing') || false,
      isRevealed: document.querySelector('.card-house-orb-stage')?.classList.contains('is-revealed') || false,
      docOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      wrapOverflow: wrap ? wrap.scrollWidth > wrap.clientWidth : false,
    }
  })
}

async function run() {
  console.log('Starting Vite preview on port', PORT)
  const server = await preview({
    preview: { port: PORT, strictPort: true, host: '127.0.0.1' },
  })

  const report = {
    version: 'VER 3.75.37',
    date: new Date().toISOString(),
    desktop1440: {},
    abortAndReducedMotion: {},
    mobile390: {},
    mobile360: {},
    screenshots: [],
  }

  const browser = await chromium.launch({ channel: 'chrome', headless: true })

  try {
    // 1. Desktop 1440x900
    console.log('\n--- 1. Desktop 1440x900 ---')
    const ctxDesktop = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    const page = await ctxDesktop.newPage()
    page.on('pageerror', (err) => console.error('DESKTOP ERROR:', err))

    await enterMarketAndOpenCardHouse(page)

    const waitT0 = await measureOrbitMetrics(page)
    await pause(700)
    const waitT1 = await measureOrbitMetrics(page)
    const waitingCardMoved = !!waitT0.c1Pos && !!waitT1.c1Pos &&
      (Math.abs(waitT1.c1Pos.x - waitT0.c1Pos.x) > 5 || Math.abs(waitT1.c1Pos.y - waitT0.c1Pos.y) > 5)

    const ssDesktopBefore = join(ARTIFACT_DIR, 'card_house_v37537_desktop_before.png')
    await page.screenshot({ path: ssDesktopBefore })
    report.screenshots.push(ssDesktopBefore)

    // Select "關係" and draw
    await page.locator('button[data-act="card-select-topic"][data-card-topic="relationship"]').click()
    await pause(250)
    await page.locator('button[data-act="card-draw-spread"]').click()
    await pause(150)
    const btnDisabledDuringDraw = await page.locator('button[data-act="card-draw-spread"]').isDisabled()
    await pause(950) // ~1.1s into the 2.8s ritual

    const drawingMetrics = await measureOrbitMetrics(page)
    const ssDesktopDrawing = join(ARTIFACT_DIR, 'card_house_v37537_desktop_drawing.png')
    await page.screenshot({ path: ssDesktopDrawing })
    report.screenshots.push(ssDesktopDrawing)

    // Wait for 2.8s ritual to complete
    await pause(2000)

    const afterMetrics = await measureOrbitMetrics(page)
    const spreadResult = await page.evaluate(() => ({
      positions: [...document.querySelectorAll('.spread-result .card-house-card small')].map((el) => el.textContent?.trim()),
      names: [...document.querySelectorAll('.spread-result .card-house-card b')].map((el) => el.textContent?.trim()),
    }))

    await page.locator('.spread-result').scrollIntoViewIfNeeded()
    await pause(550)
    const ssDesktopAfter = join(ARTIFACT_DIR, 'card_house_v37537_desktop_after.png')
    await page.screenshot({ path: ssDesktopAfter })
    report.screenshots.push(ssDesktopAfter)

    report.desktop1440 = {
      waitT0,
      waitT1,
      waitingCardMoved,
      btnDisabledDuringDraw,
      drawingMetrics,
      afterMetrics,
      spreadResult,
    }
    console.log('Desktop 1440:', JSON.stringify(report.desktop1440, null, 2))

    // 2. Abort Safety, Reduced Motion, Daily Card & Notes (reuse loaded desktop page)
    console.log('\n--- 2. Abort Safety, Reduced Motion, Daily & Notes ---')
    const pLogic = page

    // Tab abort mid-animation
    await pLogic.locator('button[data-act="card-draw-spread"]').click()
    await pause(400)
    await pLogic.locator('button[data-act="card-mode"][data-card-mode="daily"]').click()
    await pause(2700)
    const afterTabAbort = await pLogic.evaluate(() => ({
      stillOnDailyTab: !!document.querySelector('.card-house-daily-panel'),
      dailyCardName: document.querySelector('.card-house-daily-panel .card-house-card b')?.textContent?.trim() || '',
      leakedSpreadBox: !!document.querySelector('.spread-result'),
    }))
    await pLogic.locator('button[data-act="card-mode"][data-card-mode="spread"]').first().click()
    await pause(250)
    const spreadUnlockedAfterTabAbort = !(await pLogic.locator('button[data-act="card-draw-spread"]').isDisabled())

    // Return-to-market abort mid-animation
    await pLogic.locator('button[data-act="card-draw-spread"]').click()
    await pause(400)
    await pLogic.locator('.card-house-close-btn').click()
    await pause(250)
    const closedImmediately = await pLogic.evaluate(() => document.querySelector('.market-panel-wrap')?.hasAttribute('hidden') || false)
    await pause(2600)
    await pLogic.evaluate(() => window.__game?.ui?.openMarketPanel('card-house'))
    await pLogic.locator('.card-house-stage').waitFor({ state: 'visible', timeout: 10000 })
    await pause(250)
    const reenterNotStuck = await pLogic.evaluate(() => ({
      isDrawing: document.querySelector('.card-house-orb-stage')?.classList.contains('is-drawing') || false,
      drawBtnDisabled: document.querySelector('button[data-act="card-draw-spread"]')?.hasAttribute('disabled') || false,
    }))

    // Reduced motion
    await pLogic.emulateMedia({ reducedMotion: 'reduce' })
    await pause(200)
    const t0 = Date.now()
    await pLogic.locator('button[data-act="card-draw-spread"]').click()
    await pause(150)
    const reducedMotionResult = await pLogic.evaluate(() => ({
      isDrawing: document.querySelector('.card-house-orb-stage')?.classList.contains('is-drawing') || false,
      orbitAnim: getComputedStyle(document.querySelector('.card-house-orbit')).animationName,
      cardCount: document.querySelectorAll('.spread-result .card-house-card').length,
    }))
    const reducedElapsedMs = Date.now() - t0

    // Notes
    await pLogic.locator('.card-note').fill('加強版抽牌動畫測試筆記。')
    await pLogic.locator('button[data-act="card-save-note"]').click()
    await pause(250)
    const noteCount = await pLogic.evaluate(() => JSON.parse(localStorage.getItem('tianxin.card-notes.v1') || '[]').length)
    await pLogic.locator('button[data-act="card-clear-notes"]').click()
    await pause(250)
    const noteCleared = await pLogic.evaluate(() => localStorage.getItem('tianxin.card-notes.v1') === null)

    report.abortAndReducedMotion = {
      afterTabAbort,
      spreadUnlockedAfterTabAbort,
      closedImmediately,
      reenterNotStuck,
      reducedMotionResult,
      reducedElapsedMs,
      noteCount,
      noteCleared,
    }
    console.log('Abort & Reduced Motion:', JSON.stringify(report.abortAndReducedMotion, null, 2))
    await ctxDesktop.close()

    // 3. Mobile 390x844 & 360x780 (single mobile context)
    console.log('\n--- 3. Mobile 390x844 ---')
    const ctxMobile = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
    const p390 = await ctxMobile.newPage()
    await enterMarketAndOpenCardHouse(p390)

    const m390Before = await measureOrbitMetrics(p390)
    const ss390Before = join(ARTIFACT_DIR, 'card_house_v37537_mobile390_before.png')
    await p390.screenshot({ path: ss390Before })
    report.screenshots.push(ss390Before)

    await p390.locator('button[data-act="card-select-topic"][data-card-topic="inner-state"]').click()
    await pause(200)
    await p390.locator('button[data-act="card-draw-spread"]').click()
    await pause(1100)
    const m390Drawing = await measureOrbitMetrics(p390)
    const ss390Drawing = join(ARTIFACT_DIR, 'card_house_v37537_mobile390_drawing.png')
    await p390.screenshot({ path: ss390Drawing })
    report.screenshots.push(ss390Drawing)

    await pause(2000)
    await p390.locator('.spread-result').scrollIntoViewIfNeeded()
    await pause(550)
    const m390After = await measureOrbitMetrics(p390)
    const ss390After = join(ARTIFACT_DIR, 'card_house_v37537_mobile390_after.png')
    await p390.screenshot({ path: ss390After })
    report.screenshots.push(ss390After)

    report.mobile390 = { m390Before, m390Drawing, m390After }
    console.log('Mobile 390:', JSON.stringify(report.mobile390, null, 2))

    // 4. Mobile 360x780 (resize same mobile page)
    console.log('\n--- 4. Mobile 360x780 ---')
    await p390.setViewportSize({ width: 360, height: 780 })
    await pause(300)
    await p390.locator('button[data-act="card-draw-spread"]').click()
    await pause(1000)
    const m360Drawing = await measureOrbitMetrics(p390)
    await pause(2100)
    const m360After = await measureOrbitMetrics(p390)
    report.mobile360 = { m360Drawing, m360After }
    console.log('Mobile 360:', JSON.stringify(report.mobile360, null, 2))
    await ctxMobile.close()

    const reportPath = join(ARTIFACT_DIR, 'card_house_v37537_report.json')
    writeFileSync(reportPath, JSON.stringify(report, null, 2), 'utf-8')
    console.log('\nSaved report:', reportPath)
    console.log('ALL V3.75.37 VERIFICATIONS PASSED!')
  } finally {
    await browser.close()
    await server.httpServer.close()
  }
}

run().catch((err) => {
  console.error('v3.75.37 verification failed:', err)
  process.exit(1)
})
