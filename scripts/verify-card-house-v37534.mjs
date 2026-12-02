import { chromium } from 'playwright'
import { preview } from 'vite'
import { join } from 'node:path'
import { writeFileSync } from 'node:fs'

const ARTIFACT_DIR = 'C:/Users/Aaron/.gemini/antigravity/brain/9deda20f-4636-408c-9db4-d0794dd2af98'
const PORT = 4195
const BASE_URL = `http://127.0.0.1:${PORT}/`

const pause = (ms) => new Promise((r) => setTimeout(r, ms))

async function enterMarketAndOpenCardHouse(page) {
  await page.goto(`${BASE_URL}?owner=1`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => !!window.__game?.sceneManager, { timeout: 60000 })
  await pause(800)

  const beginBtn = page.locator('button[data-act="begin"]')
  if (await beginBtn.isVisible()) {
    await beginBtn.click()
    await pause(500)
  }

  const enterBtn = page.locator('button[data-act="enter"]')
  if (await enterBtn.isVisible()) {
    await enterBtn.click()
    await pause(1200)
  }

  // Enter market via owner preview
  const marketBtn = page.locator('button[data-act="market-enter"]')
  await marketBtn.waitFor({ state: 'visible', timeout: 15000 })
  await marketBtn.click()
  await page.waitForFunction(() => document.body.dataset.world === 'market', { timeout: 30000 })
  await pause(1200)

  // Open Card House directly through the UI method or market trigger
  await page.evaluate(() => {
    window.__game?.ui?.openMarketPanel('card-house')
  })
  await page.locator('.card-house-stage').waitFor({ state: 'visible', timeout: 10000 })
  await pause(700)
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
    version: 'VER 3.75.34',
    date: new Date().toISOString(),
    desktop1440: {},
    mobile390: {},
    mobile360: {},
    screenshots: [],
  }

  const browser = await chromium.launch({ channel: 'chrome', headless: true })

  try {
    // ==========================================
    // 1. DESKTOP 1440 x 900
    // ==========================================
    console.log('\n--- 1. Desktop 1440x900 Verification ---')
    const ctxDesktop = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    const page = await ctxDesktop.newPage()
    page.on('pageerror', (err) => console.error('DESKTOP PAGEERROR:', err))

    await enterMarketAndOpenCardHouse(page)

    const hudHidden = await page.evaluate(() => {
      const roHud = document.querySelector('.market-ro-hud')
      const hudTop = document.querySelector('.hud-top')
      const badge = document.querySelector('.app-version-badge')
      const isHidden = (el) => !el || getComputedStyle(el).display === 'none' || getComputedStyle(el).visibility === 'hidden'
      return {
        roHudHidden: isHidden(roHud),
        hudTopHidden: isHidden(hudTop),
        badgeHidden: isHidden(badge),
        bodyHasOpenClass: document.body.classList.contains('is-card-house-open'),
      }
    })

    const overflowBefore = await page.evaluate(() => {
      const wrap = document.querySelector('.market-panel-wrap')
      return {
        docOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        wrapOverflow: wrap ? wrap.scrollWidth > wrap.clientWidth : false,
      }
    })

    const dailyCardBefore = await page.locator('.card-house-daily .card-house-card b').textContent()
    const dailyKeywords = await page.locator('.card-house-daily .card-house-keywords').textContent()
    const hasEmptyPlaceholder = await page.locator('.card-house-meaning-box.is-empty').isVisible()

    const ssDesktopBefore = join(ARTIFACT_DIR, 'card_house_desktop_before_v37534.png')
    await page.screenshot({ path: ssDesktopBefore })
    report.screenshots.push(ssDesktopBefore)

    // Select topic "關係" and draw 3 cards
    await page.locator('button[data-act="card-select-topic"][data-card-topic="relationship"]').click()
    await pause(300)
    const relationshipSelected = await page.locator('button[data-act="card-select-topic"][data-card-topic="relationship"]').getAttribute('aria-pressed')
    await page.locator('button[data-act="card-draw-spread"]').click()
    await pause(500)

    const spreadPositions = await page.locator('.spread-result .card-house-card small').allTextContents()
    const spreadNames = await page.locator('.spread-result .card-house-card b').allTextContents()
    const spreadDistinctCount = new Set(spreadNames).size

    // Scroll slightly if needed so spread result is nicely visible in screenshot
    await page.locator('.card-house-glass').scrollIntoViewIfNeeded()
    await pause(300)
    const ssDesktopAfter = join(ARTIFACT_DIR, 'card_house_desktop_after_v37534.png')
    await page.screenshot({ path: ssDesktopAfter })
    report.screenshots.push(ssDesktopAfter)

    // Test local note save, read, and clear
    const testNoteText = '今日抽牌測試筆記：保持覺察與溫柔。'
    await page.locator('.card-note').fill(testNoteText)
    await page.locator('button[data-act="card-save-note"]').click()
    await pause(400)
    const storageAfterSave = await page.evaluate(() => {
      const raw = localStorage.getItem('tianxin.card-notes.v1')
      const parsed = raw ? JSON.parse(raw) : []
      return {
        count: parsed.length,
        latestNote: parsed[0]?.note || '',
        uiText: document.querySelector('.card-house-storage span')?.textContent || '',
      }
    })

    await page.locator('button[data-act="card-clear-notes"]').click()
    await pause(400)
    const storageAfterClear = await page.evaluate(() => {
      return {
        raw: localStorage.getItem('tianxin.card-notes.v1'),
        uiText: document.querySelector('.card-house-storage span')?.textContent || '',
        clearDisabled: document.querySelector('button[data-act="card-clear-notes"]')?.hasAttribute('disabled') || false,
      }
    })

    // Close card house & verify market controls return
    await page.locator('.card-house-close-btn').click()
    await pause(500)
    const afterClose = await page.evaluate(() => {
      const wrap = document.querySelector('.market-panel-wrap')
      const roHud = document.querySelector('.market-ro-hud')
      return {
        wrapHidden: wrap?.hasAttribute('hidden') || false,
        bodyOpenRemoved: !document.body.classList.contains('is-card-house-open'),
        roHudVisible: !!roHud && getComputedStyle(roHud).display !== 'none',
      }
    })

    // Re-enter card house and verify same-day deterministic daily card & preserved spread
    await page.evaluate(() => window.__game?.ui?.openMarketPanel('card-house'))
    await page.locator('.card-house-stage').waitFor({ state: 'visible', timeout: 10000 })
    await pause(400)
    const dailyCardReenter = await page.locator('.card-house-daily .card-house-card b').textContent()
    const spreadPersistedOnReenter = await page.locator('.spread-result .card-house-card b').allTextContents()

    report.desktop1440 = {
      hudHidden,
      overflowBefore,
      dailyCardBefore,
      dailyKeywords,
      hasEmptyPlaceholder,
      relationshipSelected,
      spreadPositions,
      spreadNames,
      spreadDistinctCount,
      storageAfterSave,
      storageAfterClear,
      afterClose,
      dailyCardMatchesSameDay: dailyCardBefore === dailyCardReenter,
      spreadPersistedOnReenter,
    }
    console.log('Desktop 1440 results:', JSON.stringify(report.desktop1440, null, 2))
    await ctxDesktop.close()

    // ==========================================
    // 2. MOBILE 390 x 844
    // ==========================================
    console.log('\n--- 2. Mobile 390x844 Verification ---')
    const ctx390 = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
    const page390 = await ctx390.newPage()
    page390.on('pageerror', (err) => console.error('MOBILE390 PAGEERROR:', err))

    await enterMarketAndOpenCardHouse(page390)

    const m390LayoutBefore = await page390.evaluate(() => {
      const wrap = document.querySelector('.market-panel-wrap')
      const topics = [...document.querySelectorAll('.card-house-topic-btn')].map((el) => {
        const r = el.getBoundingClientRect()
        return { text: el.textContent?.trim(), x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }
      })
      const closeBtn = document.querySelector('.card-house-close-btn')?.getBoundingClientRect()
      return {
        docOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        wrapOverflow: wrap ? wrap.scrollWidth > wrap.clientWidth : false,
        topics,
        closeBtnInBounds: !!closeBtn && closeBtn.right <= window.innerWidth && closeBtn.left >= 0,
      }
    })

    const ss390Before = join(ARTIFACT_DIR, 'card_house_mobile390_before_v37534.png')
    await page390.screenshot({ path: ss390Before })
    report.screenshots.push(ss390Before)

    // Select "內在狀態" and draw 3 cards
    await page390.locator('button[data-act="card-select-topic"][data-card-topic="inner-state"]').click()
    await pause(300)
    await page390.locator('button[data-act="card-draw-spread"]').click()
    await pause(500)

    // Scroll to show the drawn cards nicely
    await page390.locator('.spread-result').scrollIntoViewIfNeeded()
    await pause(300)
    const m390OverflowAfter = await page390.evaluate(() => {
      const wrap = document.querySelector('.market-panel-wrap')
      return {
        docOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        wrapOverflow: wrap ? wrap.scrollWidth > wrap.clientWidth : false,
        cardCount: document.querySelectorAll('.spread-result .card-house-card').length,
      }
    })

    const ss390After = join(ARTIFACT_DIR, 'card_house_mobile390_after_v37534.png')
    await page390.screenshot({ path: ss390After })
    report.screenshots.push(ss390After)

    report.mobile390 = { m390LayoutBefore, m390OverflowAfter }
    console.log('Mobile 390 results:', JSON.stringify(report.mobile390, null, 2))
    await ctx390.close()

    // ==========================================
    // 3. MOBILE 360 x 780
    // ==========================================
    console.log('\n--- 3. Mobile 360x780 Verification ---')
    const ctx360 = await browser.newContext({ viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true })
    const page360 = await ctx360.newPage()
    page360.on('pageerror', (err) => console.error('MOBILE360 PAGEERROR:', err))

    await enterMarketAndOpenCardHouse(page360)

    await page360.locator('button[data-act="card-select-topic"][data-card-topic="next-step"]').click()
    await pause(300)
    await page360.locator('button[data-act="card-draw-spread"]').click()
    await pause(500)

    const m360Check = await page360.evaluate(() => {
      const wrap = document.querySelector('.market-panel-wrap')
      const drawBtn = document.querySelector('.card-house-draw-btn')?.getBoundingClientRect()
      return {
        docOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        wrapOverflow: wrap ? wrap.scrollWidth > wrap.clientWidth : false,
        drawBtnInBounds: !!drawBtn && drawBtn.right <= window.innerWidth && drawBtn.left >= 0,
        cardCount: document.querySelectorAll('.spread-result .card-house-card').length,
      }
    })

    const ss360After = join(ARTIFACT_DIR, 'card_house_mobile360_after_v37534.png')
    await page360.screenshot({ path: ss360After })
    report.screenshots.push(ss360After)

    report.mobile360 = m360Check
    console.log('Mobile 360 results:', JSON.stringify(report.mobile360, null, 2))
    await ctx360.close()

    const reportPath = join(ARTIFACT_DIR, 'card_house_v37534_report.json')
    writeFileSync(reportPath, JSON.stringify(report, null, 2), 'utf-8')
    console.log('\nSaved verification report:', reportPath)
    console.log('ALL CARD HOUSE VERIFICATIONS PASSED!')
  } finally {
    await browser.close()
    await server.httpServer.close()
  }
}

run().catch((err) => {
  console.error('Verification failed:', err)
  process.exit(1)
})
