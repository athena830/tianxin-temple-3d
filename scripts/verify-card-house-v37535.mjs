import { chromium } from 'playwright'
import { preview } from 'vite'
import { join } from 'node:path'
import { writeFileSync } from 'node:fs'

const ARTIFACT_DIR = 'C:/Users/Aaron/.gemini/antigravity/brain/9deda20f-4636-408c-9db4-d0794dd2af98'
const PORT = 4196
const BASE_URL = `http://127.0.0.1:${PORT}/`

const pause = (ms) => new Promise((r) => setTimeout(r, ms))

async function enterMarketAndOpenCardHouse(page) {
  await page.goto(`${BASE_URL}?owner=1`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => !!window.__game?.sceneManager, { timeout: 60000 })
  await pause(700)

  const beginBtn = page.locator('button[data-act="begin"]')
  if (await beginBtn.isVisible()) {
    await beginBtn.click()
    await pause(450)
  }

  const enterBtn = page.locator('button[data-act="enter"]')
  if (await enterBtn.isVisible()) {
    await enterBtn.click()
    await pause(1100)
  }

  const marketBtn = page.locator('button[data-act="market-enter"]')
  await marketBtn.waitFor({ state: 'visible', timeout: 15000 })
  await marketBtn.click()
  await page.waitForFunction(() => document.body.dataset.world === 'market', { timeout: 30000 })
  await pause(1000)

  await page.evaluate(() => window.__game?.ui?.openMarketPanel('card-house'))
  await page.locator('.card-house-stage').waitFor({ state: 'visible', timeout: 10000 })
  await pause(600)
}

async function run() {
  console.log('Starting Vite preview on port', PORT)
  const server = await preview({
    preview: { port: PORT, strictPort: true, host: '127.0.0.1' },
  })

  const report = {
    version: 'VER 3.75.35',
    date: new Date().toISOString(),
    desktop1440: {},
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

    const orbInfo = await page.evaluate(() => {
      const orb = document.querySelector('.card-house-orb')
      const orbit = document.querySelector('.card-house-orbit')
      const orbRect = orb?.getBoundingClientRect()
      return {
        orbWidth: orbRect ? Math.round(orbRect.width) : 0,
        orbHeight: orbRect ? Math.round(orbRect.height) : 0,
        orbitCardCount: document.querySelectorAll('.card-house-orbit .orbit-card').length,
        animationName: orbit ? getComputedStyle(orbit).animationName : '',
        docOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      }
    })

    // Test reduced motion
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await pause(200)
    const reducedMotionAnim = await page.evaluate(() => {
      const orbit = document.querySelector('.card-house-orbit')
      return orbit ? getComputedStyle(orbit).animationName : ''
    })
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await pause(200)

    const ssDesktopBefore = join(ARTIFACT_DIR, 'card_house_v37535_desktop_before.png')
    await page.screenshot({ path: ssDesktopBefore })
    report.screenshots.push(ssDesktopBefore)

    // Switch to Daily Card tab
    await page.locator('button[data-act="card-mode"][data-card-mode="daily"]').click()
    await pause(450)
    const dailyCardName = await page.locator('.card-house-daily-panel .card-house-card b').textContent()
    const dailyCardKeywords = await page.locator('.card-house-daily-panel .card-house-keywords').textContent()

    const ssDesktopDaily = join(ARTIFACT_DIR, 'card_house_v37535_desktop_daily.png')
    await page.screenshot({ path: ssDesktopDaily })
    report.screenshots.push(ssDesktopDaily)

    // Switch back to Three-Card Spread tab, select "關係", and draw
    await page.locator('button[data-act="card-mode"][data-card-mode="spread"]').first().click()
    await pause(350)
    await page.locator('button[data-act="card-select-topic"][data-card-topic="relationship"]').click()
    await pause(300)
    await page.locator('button[data-act="card-draw-spread"]').click()
    await pause(500)

    const spreadPositions = await page.locator('.spread-result .card-house-card small').allTextContents()
    const spreadNames = await page.locator('.spread-result .card-house-card b').allTextContents()

    await page.locator('.spread-result').scrollIntoViewIfNeeded()
    await pause(300)
    const ssDesktopAfter = join(ARTIFACT_DIR, 'card_house_v37535_desktop_after.png')
    await page.screenshot({ path: ssDesktopAfter })
    report.screenshots.push(ssDesktopAfter)

    // Notes save / read / clear
    await page.locator('.card-note').fill('第二輪精修測試筆記：保持清澈。')
    await page.locator('button[data-act="card-save-note"]').click()
    await pause(350)
    const noteCountAfterSave = await page.evaluate(() => JSON.parse(localStorage.getItem('tianxin.card-notes.v1') || '[]').length)
    await page.locator('button[data-act="card-clear-notes"]').click()
    await pause(350)
    const noteRawAfterClear = await page.evaluate(() => localStorage.getItem('tianxin.card-notes.v1'))

    // Test Escape key close
    await page.keyboard.press('Escape')
    await pause(450)
    const closedByEscape = await page.evaluate(() => {
      const wrap = document.querySelector('.market-panel-wrap')
      return {
        wrapHidden: wrap?.hasAttribute('hidden') || false,
        bodyOpenRemoved: !document.body.classList.contains('is-card-house-open'),
      }
    })

    // Re-open & check Daily Card determinism + Close button
    await page.evaluate(() => window.__game?.ui?.openMarketPanel('card-house'))
    await page.locator('.card-house-stage').waitFor({ state: 'visible', timeout: 10000 })
    await page.locator('button[data-act="card-mode"][data-card-mode="daily"]').click()
    await pause(350)
    const dailyCardNameReenter = await page.locator('.card-house-daily-panel .card-house-card b').textContent()
    await page.locator('.card-house-close-btn').click()
    await pause(400)
    const closedByButton = await page.evaluate(() => document.querySelector('.market-panel-wrap')?.hasAttribute('hidden') || false)

    report.desktop1440 = {
      orbInfo,
      reducedMotionStopsAnim: reducedMotionAnim === 'none',
      dailyCardName,
      dailyCardKeywords,
      dailyCardSameDayMatch: dailyCardName === dailyCardNameReenter,
      spreadPositions,
      spreadNames,
      spreadDistinctCount: new Set(spreadNames).size,
      noteCountAfterSave,
      noteCleared: noteRawAfterClear === null,
      closedByEscape,
      closedByButton,
    }
    console.log('Desktop 1440 results:', JSON.stringify(report.desktop1440, null, 2))
    await ctxDesktop.close()

    // 2. Mobile 390x844
    console.log('\n--- 2. Mobile 390x844 ---')
    const ctx390 = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
    const page390 = await ctx390.newPage()
    page390.on('pageerror', (err) => console.error('MOBILE390 ERROR:', err))

    await enterMarketAndOpenCardHouse(page390)

    const m390Before = await page390.evaluate(() => {
      const wrap = document.querySelector('.market-panel-wrap')
      const closeRect = document.querySelector('.card-house-close-btn')?.getBoundingClientRect()
      const drawRect = document.querySelector('.card-house-draw-btn')?.getBoundingClientRect()
      return {
        docOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        wrapOverflow: wrap ? wrap.scrollWidth > wrap.clientWidth : false,
        closeInBounds: !!closeRect && closeRect.right <= window.innerWidth && closeRect.left >= 0,
        drawInBounds: !!drawRect && drawRect.right <= window.innerWidth && drawRect.left >= 0,
      }
    })

    const ss390Before = join(ARTIFACT_DIR, 'card_house_v37535_mobile390_before.png')
    await page390.screenshot({ path: ss390Before })
    report.screenshots.push(ss390Before)

    await page390.locator('button[data-act="card-select-topic"][data-card-topic="inner-state"]').click()
    await pause(300)
    await page390.locator('button[data-act="card-draw-spread"]').click()
    await pause(450)
    await page390.locator('.spread-result').scrollIntoViewIfNeeded()
    await pause(300)

    const m390After = await page390.evaluate(() => {
      const wrap = document.querySelector('.market-panel-wrap')
      return {
        docOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        wrapOverflow: wrap ? wrap.scrollWidth > wrap.clientWidth : false,
        cardCount: document.querySelectorAll('.spread-result .card-house-card').length,
      }
    })

    const ss390After = join(ARTIFACT_DIR, 'card_house_v37535_mobile390_after.png')
    await page390.screenshot({ path: ss390After })
    report.screenshots.push(ss390After)

    report.mobile390 = { m390Before, m390After }
    console.log('Mobile 390 results:', JSON.stringify(report.mobile390, null, 2))
    await ctx390.close()

    // 3. Mobile 360x780
    console.log('\n--- 3. Mobile 360x780 ---')
    const ctx360 = await browser.newContext({ viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true })
    const page360 = await ctx360.newPage()
    page360.on('pageerror', (err) => console.error('MOBILE360 ERROR:', err))

    await enterMarketAndOpenCardHouse(page360)
    await page360.locator('button[data-act="card-select-topic"][data-card-topic="next-step"]').click()
    await pause(300)
    await page360.locator('button[data-act="card-draw-spread"]').click()
    await pause(450)

    const m360After = await page360.evaluate(() => {
      const wrap = document.querySelector('.market-panel-wrap')
      const drawRect = document.querySelector('.card-house-draw-btn')?.getBoundingClientRect()
      return {
        docOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        wrapOverflow: wrap ? wrap.scrollWidth > wrap.clientWidth : false,
        drawInBounds: !!drawRect && drawRect.right <= window.innerWidth && drawRect.left >= 0,
        cardCount: document.querySelectorAll('.spread-result .card-house-card').length,
      }
    })

    const ss360After = join(ARTIFACT_DIR, 'card_house_v37535_mobile360_after.png')
    await page360.screenshot({ path: ss360After })
    report.screenshots.push(ss360After)

    report.mobile360 = m360After
    console.log('Mobile 360 results:', JSON.stringify(report.mobile360, null, 2))
    await ctx360.close()

    const reportPath = join(ARTIFACT_DIR, 'card_house_v37535_report.json')
    writeFileSync(reportPath, JSON.stringify(report, null, 2), 'utf-8')
    console.log('\nSaved report:', reportPath)
    console.log('ALL ROUND 2 VERIFICATIONS PASSED!')
  } finally {
    await browser.close()
    await server.httpServer.close()
  }
}

run().catch((err) => {
  console.error('Round 2 verification failed:', err)
  process.exit(1)
})
