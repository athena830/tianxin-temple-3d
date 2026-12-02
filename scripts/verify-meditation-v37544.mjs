import { chromium } from 'playwright'
import { preview } from 'vite'
import { join } from 'node:path'
import { writeFileSync } from 'node:fs'

const ARTIFACT_DIR = 'C:/Users/Aaron/.gemini/antigravity/brain/9deda20f-4636-408c-9db4-d0794dd2af98'
const PORT = 4205
const BASE_URL = `http://127.0.0.1:${PORT}/`

const pause = (ms) => new Promise((r) => setTimeout(r, ms))

async function enterMoonMeditation(page) {
  await page.goto(`${BASE_URL}?owner=1`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => !!window.__game?.sceneManager, { timeout: 60000 })
  await pause(600)

  const beginBtn = page.locator('button[data-act="begin"]')
  if (await beginBtn.isVisible()) {
    await beginBtn.click()
    await pause(350)
  }
  const enterBtn = page.locator('button[data-act="enter"]')
  if (await enterBtn.isVisible()) {
    await enterBtn.click()
    await pause(800)
  }

  const marketBtn = page.locator('button[data-act="market-enter"]')
  await marketBtn.waitFor({ state: 'visible', timeout: 15000 })
  await marketBtn.click()
  await page.waitForFunction(() => document.body.dataset.world === 'market', { timeout: 30000 })
  await pause(650)

  await page.evaluate(() => window.__game?.ui?.openMarketPanel('moon-meditation'))
  await page.locator('.moon-meditation-stage').waitFor({ state: 'visible', timeout: 10000 })
  await pause(300)
}

async function measureMeditationStage(page) {
  return await page.evaluate(() => {
    const wrap = document.querySelector('.market-panel-wrap.is-moon-meditation-active')
    const stage = document.querySelector('.moon-meditation-stage')
    const panel = document.querySelector('.moon-breathing-panel')
    const orb = document.querySelector('.moon-breathing-orb')
    const title = document.querySelector('.moon-meditation-title')
    const subtitle = document.querySelector('.moon-meditation-subtitle')
    const clock = document.querySelector('[data-meditation-clock]')
    const detail = document.querySelector('[data-meditation-detail]')
    const callout = document.querySelector('[data-meditation-phase-callout]')
    const startBtn = document.querySelector('.moon-start-btn')
    const closeBtn = document.querySelector('.moon-meditation-close-btn')
    const hero = document.querySelector('.moon-meditation-hero')
    const roHud = document.querySelector('.market-ro-hud')
    const hudTop = document.querySelector('.hud-top')

    const stageRect = stage?.getBoundingClientRect()
    const panelRect = panel?.getBoundingClientRect()
    const orbRect = orb?.getBoundingClientRect()
    const closeRect = closeBtn?.getBoundingClientRect()
    const titleRect = title?.getBoundingClientRect()

    const docOverflow = document.documentElement.scrollWidth > window.innerWidth + 1
    const wrapOverflow = wrap ? wrap.scrollWidth > wrap.clientWidth + 1 : false
    const closeOverlapsTitle = closeRect && titleRect
      ? !(closeRect.right < titleRect.left || closeRect.left > titleRect.right || closeRect.bottom < titleRect.top || closeRect.top > titleRect.bottom)
      : false

    const roHudHidden = roHud ? getComputedStyle(roHud).display === 'none' || getComputedStyle(roHud).visibility === 'hidden' : true
    const hudTopHidden = hudTop ? getComputedStyle(hudTop).display === 'none' || getComputedStyle(hudTop).visibility === 'hidden' : true

    return {
      viewport: { width: window.innerWidth, height: window.innerHeight },
      stageWidth: stageRect ? Math.round(stageRect.width) : 0,
      panelWidth: panelRect ? Math.round(panelRect.width) : 0,
      orbSize: orbRect ? Math.round(orbRect.width) : 0,
      docOverflow,
      wrapOverflow,
      closeOverlapsTitle,
      roHudHidden,
      hudTopHidden,
      clockText: clock?.textContent?.trim() || '',
      detailText: detail?.textContent?.trim() || '',
      calloutText: callout?.textContent?.trim() || '',
      breathPhase: orb?.getAttribute('data-breath-phase') || '',
      orbActive: orb?.classList.contains('active') || false,
      orbAnimationName: orb ? getComputedStyle(orb).animationName : '',
      computedFonts: {
        titleFontSize: title ? getComputedStyle(title).fontSize : '',
        subtitleFontSize: subtitle ? getComputedStyle(subtitle).fontSize : '',
        clockFontSize: clock ? getComputedStyle(clock).fontSize : '',
        startBtnFontSize: startBtn ? getComputedStyle(startBtn).fontSize : '',
        startBtnHeight: startBtn ? Math.round(startBtn.getBoundingClientRect().height) : 0,
      },
    }
  })
}

async function run() {
  console.log(`Starting Vite preview on port ${PORT}`)
  const server = await preview({
    preview: { port: PORT, host: '127.0.0.1', strictPort: true },
  })

  const browser = await chromium.launch({ channel: 'chrome', headless: true })
  const report = {}

  try {
    // 1. Desktop 1920x1080 — Full Flow + Interrupt + Reduced Motion + Regression
    console.log('\n--- 1. Desktop 1920x1080 ---')
    {
      const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 })
      const page = await context.newPage()
      const pageErrors = []
      page.on('pageerror', (e) => pageErrors.push(e.message))

      await enterMoonMeditation(page)
      const beforeMetrics = await measureMeditationStage(page)
      await page.screenshot({ path: join(ARTIFACT_DIR, 'meditation_v37544_desktop1920_before.png') })

      // Tag the orb node to verify it is NOT destroyed/recreated during countdown ticks
      await page.evaluate(() => {
        const orb = document.querySelector('.moon-breathing-orb')
        if (orb) orb.__sameNodeMarker = 'alive-v37544'
      })

      // Click Start Meditation
      await page.locator('button[data-act="meditation-start"]').click()
      await pause(1200) // ~59s (Inhale phase)
      const runningInhaleMetrics = await measureMeditationStage(page)
      const sameNodeAfterTick = await page.evaluate(() => {
        const orb = document.querySelector('.moon-breathing-orb')
        return orb?.__sameNodeMarker === 'alive-v37544'
      })
      await page.screenshot({ path: join(ARTIFACT_DIR, 'meditation_v37544_desktop1920_running.png') })

      // Toggle ambient sound on
      await page.locator('button[data-act="meditation-ambient"]').click()
      await pause(200)
      const ambientBtnTextOn = await page.locator('button[data-act="meditation-ambient"]').textContent()

      // Test Pause
      await page.locator('button[data-act="meditation-stop"]').click()
      await pause(300)
      const pausedMetrics = await measureMeditationStage(page)
      await page.screenshot({ path: join(ARTIFACT_DIR, 'meditation_v37544_desktop1920_paused.png') })

      // Test Completion state (fast-forward seconds to 1 and let timer finish naturally)
      await page.locator('button[data-act="meditation-start"]').click()
      await page.evaluate(() => {
        if (window.__game?.ui) window.__game.ui.meditationSeconds = 1
      })
      await pause(1300)
      const completedMetrics = await measureMeditationStage(page)
      const completeBannerVisible = await page.locator('[data-meditation-complete-banner]').isVisible()
      await page.screenshot({ path: join(ARTIFACT_DIR, 'meditation_v37544_desktop1920_completed.png') })

      // Test Interrupt 1: Start meditation + ambient, then close panel mid-countdown
      await page.locator('button[data-act="meditation-start"]').click()
      await pause(500)
      await page.locator('.moon-meditation-close-btn').click()
      await pause(1500)
      const afterCloseState = await page.evaluate(() => {
        const ui = window.__game?.ui
        return {
          panelHidden: document.querySelector('.market-panel-wrap')?.hidden ?? false,
          bodyHasOpenClass: document.body.classList.contains('is-moon-meditation-open'),
          running: ui?.meditationRunning ?? null,
          timerId: ui?.meditationTimer ?? null,
          ambient: ui?.meditationAmbient ?? null,
          secondsReset: ui?.meditationSeconds ?? null,
        }
      })

      // Test Interrupt 2: Re-enter, start meditation, then switch directly to card-house
      await page.evaluate(() => window.__game?.ui?.openMarketPanel('moon-meditation'))
      await pause(300)
      await page.locator('button[data-act="meditation-start"]').click()
      await pause(500)
      await page.evaluate(() => window.__game?.ui?.openMarketPanel('card-house'))
      await pause(1500)
      const afterSwitchVenueState = await page.evaluate(() => {
        const ui = window.__game?.ui
        return {
          currentVenue: ui?.currentMarketVenue,
          cardHouseVisible: !!document.querySelector('.card-house-stage'),
          meditationStagePresent: !!document.querySelector('.moon-meditation-stage'),
          meditationRunning: ui?.meditationRunning,
          meditationTimer: ui?.meditationTimer,
        }
      })

      // Test Reduced Motion
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.evaluate(() => window.__game?.ui?.openMarketPanel('moon-meditation'))
      await pause(300)
      await page.locator('button[data-act="meditation-start"]').click()
      await pause(400)
      const reducedMotionMetrics = await measureMeditationStage(page)

      report['1920x1080'] = {
        beforeMetrics,
        runningInhaleMetrics,
        sameNodeAfterTick,
        ambientBtnTextOn: ambientBtnTextOn?.trim(),
        pausedMetrics,
        completedMetrics,
        completeBannerVisible,
        afterCloseState,
        afterSwitchVenueState,
        reducedMotionAnimationName: reducedMotionMetrics.orbAnimationName,
        pageErrors,
      }
      await context.close()
    }

    // 2. Desktop 1440x900
    console.log('\n--- 2. Desktop 1440x900 ---')
    {
      const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
      const page = await context.newPage()
      await enterMoonMeditation(page)
      const beforeMetrics = await measureMeditationStage(page)
      await page.screenshot({ path: join(ARTIFACT_DIR, 'meditation_v37544_desktop1440_before.png') })

      await page.locator('button[data-act="meditation-start"]').click()
      await pause(5200) // ~55s (Hold phase: elapsed 5s)
      const runningHoldMetrics = await measureMeditationStage(page)
      await page.screenshot({ path: join(ARTIFACT_DIR, 'meditation_v37544_desktop1440_running.png') })

      report['1440x900'] = { beforeMetrics, runningHoldMetrics }
      await context.close()
    }

    // 3. Laptop 1366x768
    console.log('\n--- 3. Laptop 1366x768 ---')
    {
      const context = await browser.newContext({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1 })
      const page = await context.newPage()
      await enterMoonMeditation(page)
      const beforeMetrics = await measureMeditationStage(page)
      await page.screenshot({ path: join(ARTIFACT_DIR, 'meditation_v37544_laptop1366_before.png') })

      await page.locator('button[data-act="meditation-start"]').click()
      await pause(7200) // ~53s (Exhale phase: elapsed 7s)
      const runningExhaleMetrics = await measureMeditationStage(page)
      await page.screenshot({ path: join(ARTIFACT_DIR, 'meditation_v37544_laptop1366_running.png') })

      report['1366x768'] = { beforeMetrics, runningExhaleMetrics }
      await context.close()
    }

    // 4. Mobile 390x844
    console.log('\n--- 4. Mobile 390x844 ---')
    {
      const context = await browser.newContext({
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
        deviceScaleFactor: 2,
      })
      const page = await context.newPage()
      await enterMoonMeditation(page)
      const beforeMetrics = await measureMeditationStage(page)
      await page.screenshot({ path: join(ARTIFACT_DIR, 'meditation_v37544_mobile390_before.png') })

      await page.locator('button[data-act="meditation-start"]').click()
      await pause(1200)
      const runningMetrics = await measureMeditationStage(page)
      await page.screenshot({ path: join(ARTIFACT_DIR, 'meditation_v37544_mobile390_running.png') })

      // Scroll down on mobile to capture countdown + secondary cards
      await page.evaluate(() => {
        const wrap = document.querySelector('.market-panel-wrap.is-moon-meditation-active')
        if (wrap) wrap.scrollTo({ top: 360, behavior: 'instant' })
      })
      await pause(250)
      await page.screenshot({ path: join(ARTIFACT_DIR, 'meditation_v37544_mobile390_scrolled.png') })

      report['390x844'] = { beforeMetrics, runningMetrics }
      await context.close()
    }

    // 5. Mobile 360x780
    console.log('\n--- 5. Mobile 360x780 ---')
    {
      const context = await browser.newContext({
        viewport: { width: 360, height: 780 },
        isMobile: true,
        hasTouch: true,
        deviceScaleFactor: 2,
      })
      const page = await context.newPage()
      await enterMoonMeditation(page)
      const beforeMetrics = await measureMeditationStage(page)
      await page.screenshot({ path: join(ARTIFACT_DIR, 'meditation_v37544_mobile360_before.png') })

      await page.locator('button[data-act="meditation-start"]').click()
      await pause(1200)
      const runningMetrics = await measureMeditationStage(page)
      await page.screenshot({ path: join(ARTIFACT_DIR, 'meditation_v37544_mobile360_running.png') })

      report['360x780'] = { beforeMetrics, runningMetrics }
      await context.close()
    }

    const reportPath = join(ARTIFACT_DIR, 'meditation_v37544_report.json')
    writeFileSync(reportPath, JSON.stringify(report, null, 2), 'utf8')
    console.log('Saved report:', reportPath)
    console.log(JSON.stringify(report, null, 2))
  } finally {
    await browser.close()
    server.httpServer.close()
  }
}

run().catch((err) => {
  console.error(err)
  process.exit(1)
})
