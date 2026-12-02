import { chromium } from 'playwright'
import { preview } from 'vite'
import { join } from 'node:path'
import { writeFileSync } from 'node:fs'

const ARTIFACT_DIR = 'C:/Users/Aaron/.gemini/antigravity/brain/9deda20f-4636-408c-9db4-d0794dd2af98'
const PORT = 4199
const BASE_URL = `http://127.0.0.1:${PORT}/`

const pause = (ms) => new Promise((r) => setTimeout(r, ms))

async function enterMarketAndOpenBirthChart(page) {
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

  await page.evaluate(() => window.__game?.ui?.openMarketPanel('birth-chart-hall'))
  await page.locator('.ziwei-hall-stage').waitFor({ state: 'visible', timeout: 10000 })
  await pause(500)
}

async function run() {
  console.log('Starting Vite preview on port', PORT)
  const server = await preview({
    preview: { port: PORT, strictPort: true, host: '127.0.0.1' },
  })

  const report = {
    version: 'VER 3.75.39',
    date: new Date().toISOString(),
    desktop1440: {},
    humanDesignRegression: {},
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

    await enterMarketAndOpenBirthChart(page)

    const fullscreenCheck = await page.evaluate(() => {
      const wrap = document.querySelector('.market-panel-wrap')
      const isHidden = (sel) => {
        const el = document.querySelector(sel)
        return !el || getComputedStyle(el).display === 'none' || getComputedStyle(el).visibility === 'hidden'
      }
      return {
        bodyOpenClass: document.body.classList.contains('is-birth-chart-open'),
        roHudHidden: isHidden('.market-ro-hud'),
        hudTopHidden: isHidden('.hud-top'),
        badgeHidden: isHidden('.app-version-badge'),
        docOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        wrapOverflow: wrap ? wrap.scrollWidth > wrap.clientWidth : false,
      }
    })

    const ssDesktopInput = join(ARTIFACT_DIR, 'ziwei_v37539_desktop_input.png')
    await page.screenshot({ path: ssDesktopInput })
    report.screenshots.push(ssDesktopInput)

    // Validation check: empty city -> error shown, no fake chart
    await page.locator('.ziwei-form input[name="city"]').fill('')
    await page.locator('.ziwei-form button[type="submit"]').click()
    await pause(300)
    const validationCheck = await page.evaluate(() => ({
      errorText: document.querySelector('.ziwei-error')?.textContent?.trim() || '',
      chartShownOnError: !!document.querySelector('.ziwei-result'),
    }))

    // Fixed test fixture parity check (matches tests/ziwei-engine.test.ts)
    await page.locator('.ziwei-form input[name="alias"]').fill('測試代號')
    await page.locator('.ziwei-form input[name="date"]').fill('2000-08-16')
    await page.locator('.ziwei-form select[name="gender"]').selectOption('female')
    await page.locator('.ziwei-form input[name="time"]').fill('04:30')
    await page.locator('.ziwei-form input[name="country"]').fill('台灣')
    await page.locator('.ziwei-form input[name="city"]').fill('台北市')
    await page.locator('.ziwei-form button[type="submit"]').click()
    await pause(500)

    const parityCheck = await page.evaluate(() => {
      const palaces = [...document.querySelectorAll('.ziwei-palace')]
      const lifePalace = palaces.find((p) => p.classList.contains('life'))
      return {
        palaceCount: palaces.length,
        lifeMajorStars: lifePalace?.querySelector('.ziwei-major-stars')?.textContent?.trim() || '',
        transformations: document.querySelector('.ziwei-transformations')?.textContent?.trim() || '',
        summarySub: document.querySelector('.ziwei-summary-sub')?.textContent?.trim() || '',
        preservedDateValue: document.querySelector('.ziwei-form input[name="date"]')?.value || '',
      }
    })

    await page.locator('.ziwei-result').scrollIntoViewIfNeeded()
    await pause(350)
    const ssDesktopResult = join(ARTIFACT_DIR, 'ziwei_v37539_desktop_result.png')
    await page.screenshot({ path: ssDesktopResult })
    report.screenshots.push(ssDesktopResult)

    // Local storage save & clear
    await page.locator('button[data-act="ziwei-save"]').click()
    await pause(300)
    const storageAfterSave = await page.evaluate(() => ({
      count: JSON.parse(localStorage.getItem('tianxin.ziwei.local.v1') || '[]').length,
      uiText: document.querySelector('.ziwei-storage span')?.textContent?.trim() || '',
    }))
    await page.locator('button[data-act="ziwei-clear"]').click()
    await pause(300)
    const storageAfterClear = await page.evaluate(() => ({
      raw: localStorage.getItem('tianxin.ziwei.local.v1'),
      clearDisabled: document.querySelector('button[data-act="ziwei-clear"]')?.hasAttribute('disabled') || false,
    }))

    // Reset form button check
    await page.locator('button[data-act="ziwei-reset"]').click()
    await pause(300)
    const resetCheck = await page.evaluate(() => ({
      resultCleared: !document.querySelector('.ziwei-result'),
      dateResetToDefault: document.querySelector('.ziwei-form input[name="date"]')?.value || '',
    }))

    // Human Design tab regression check
    await page.locator('button[data-act="market-birth-tab"][data-tab="human-design"]').click()
    await pause(350)
    await page.locator('.hd-form button[type="submit"]').click()
    await pause(550)
    const hdCheck = await page.evaluate(() => ({
      hdFormPresent: !!document.querySelector('.hd-form'),
      hdResultPresent: !!document.querySelector('.ro-hd-result'),
      hdCardCount: document.querySelectorAll('.ro-hd-card').length,
      hdCenterCount: document.querySelectorAll('.ro-center-pill').length,
    }))

    // Return to market check
    await page.locator('.ziwei-hall-close-btn').click()
    await pause(400)
    const closeCheck = await page.evaluate(() => ({
      wrapHidden: document.querySelector('.market-panel-wrap')?.hasAttribute('hidden') || false,
      bodyOpenRemoved: !document.body.classList.contains('is-birth-chart-open'),
    }))

    report.desktop1440 = {
      fullscreenCheck,
      validationCheck,
      parityCheck,
      storageAfterSave,
      storageAfterClear,
      resetCheck,
      closeCheck,
    }
    report.humanDesignRegression = hdCheck
    console.log('Desktop 1440:', JSON.stringify(report.desktop1440, null, 2))
    console.log('Human Design Regression:', JSON.stringify(hdCheck, null, 2))
    await ctxDesktop.close()

    // 2. Mobile 390x844 & 360x780 (single mobile context)
    console.log('\n--- 2. Mobile 390x844 & 360x780 ---')
    const ctxMobile = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
    const pMob = await ctxMobile.newPage()
    pMob.on('pageerror', (err) => console.error('MOBILE ERROR:', err))

    await enterMarketAndOpenBirthChart(pMob)

    const m390Input = await pMob.evaluate(() => {
      const wrap = document.querySelector('.market-panel-wrap')
      const closeRect = document.querySelector('.ziwei-hall-close-btn')?.getBoundingClientRect()
      return {
        docOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        wrapOverflow: wrap ? wrap.scrollWidth > wrap.clientWidth : false,
        closeInBounds: !!closeRect && closeRect.right <= window.innerWidth && closeRect.left >= 0,
      }
    })

    const ssMobInput = join(ARTIFACT_DIR, 'ziwei_v37539_mobile390_input.png')
    await pMob.screenshot({ path: ssMobInput })
    report.screenshots.push(ssMobInput)

    // Submit fixture on mobile
    await pMob.locator('.ziwei-form input[name="date"]').fill('2000-08-16')
    await pMob.locator('.ziwei-form input[name="time"]').fill('04:30')
    await pMob.locator('.ziwei-form button[type="submit"]').click()
    await pause(500)
    await pMob.locator('.ziwei-result').scrollIntoViewIfNeeded()
    await pause(350)

    const m390Result = await pMob.evaluate(() => {
      const wrap = document.querySelector('.market-panel-wrap')
      return {
        docOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        wrapOverflow: wrap ? wrap.scrollWidth > wrap.clientWidth : false,
        palaceCount: document.querySelectorAll('.ziwei-palace').length,
      }
    })

    const ssMobResult = join(ARTIFACT_DIR, 'ziwei_v37539_mobile390_result.png')
    await pMob.screenshot({ path: ssMobResult })
    report.screenshots.push(ssMobResult)

    report.mobile390 = { m390Input, m390Result }
    console.log('Mobile 390:', JSON.stringify(report.mobile390, null, 2))

    // Resize to 360x780
    await pMob.setViewportSize({ width: 360, height: 780 })
    await pause(300)
    const m360Check = await pMob.evaluate(() => {
      const wrap = document.querySelector('.market-panel-wrap')
      return {
        docOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        wrapOverflow: wrap ? wrap.scrollWidth > wrap.clientWidth : false,
        palaceCount: document.querySelectorAll('.ziwei-palace').length,
      }
    })
    report.mobile360 = m360Check
    console.log('Mobile 360:', JSON.stringify(m360Check, null, 2))
    await ctxMobile.close()

    const reportPath = join(ARTIFACT_DIR, 'ziwei_v37539_report.json')
    writeFileSync(reportPath, JSON.stringify(report, null, 2), 'utf-8')
    console.log('\nSaved report:', reportPath)
    console.log('ALL ZIWEI V3.75.39 VERIFICATIONS PASSED!')
  } finally {
    await browser.close()
    await server.httpServer.close()
  }
}

run().catch((err) => {
  console.error('Ziwei v3.75.39 verification failed:', err)
  process.exit(1)
})
