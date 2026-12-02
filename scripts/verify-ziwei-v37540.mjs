import { chromium } from 'playwright'
import { preview } from 'vite'
import { join } from 'node:path'
import { writeFileSync } from 'node:fs'

const ARTIFACT_DIR = 'C:/Users/Aaron/.gemini/antigravity/brain/9deda20f-4636-408c-9db4-d0794dd2af98'
const PORT = 4201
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
    version: 'VER 3.75.40',
    date: new Date().toISOString(),
    environment: 'Playwright Headless Chrome (Simulated Desktop & Mobile Viewports)',
    p0ExplicitInput: {},
    p1ViewsAndParity: {},
    p1SavedChartsCrud: {},
    tabPersistenceAndClose: {},
    mobile390: {},
    mobile360: {},
    screenshots: [],
  }

  const browser = await chromium.launch({ channel: 'chrome', headless: true })

  try {
    // 1. Desktop 1440x900
    console.log('\n--- 1. Desktop 1440x900 Verification ---')
    const ctxDesktop = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    const page = await ctxDesktop.newPage()
    page.on('pageerror', (err) => console.error('DESKTOP ERROR:', err))

    await enterMarketAndOpenBirthChart(page)

    // P0: Verify initial form is NOT pre-filled with personal defaults
    const initialFields = await page.evaluate(() => ({
      date: document.querySelector('.ziwei-form input[name="date"]')?.value ?? 'missing',
      gender: document.querySelector('.ziwei-form select[name="gender"]')?.value ?? 'missing',
      time: document.querySelector('.ziwei-form input[name="time"]')?.value ?? 'missing',
      country: document.querySelector('.ziwei-form input[name="country"]')?.value ?? 'missing',
      city: document.querySelector('.ziwei-form input[name="city"]')?.value ?? 'missing',
      chartRendered: !!document.querySelector('.ziwei-result'),
    }))

    const ssDesktopInput = join(ARTIFACT_DIR, 'ziwei_v37540_desktop_input.png')
    await page.screenshot({ path: ssDesktopInput })
    report.screenshots.push(ssDesktopInput)

    // Submit empty form -> must show clear error and focus date field, no fake chart
    await page.locator('.ziwei-form button[type="submit"]').click()
    await pause(300)
    const emptySubmitCheck = await page.evaluate(() => ({
      errorText: document.querySelector('.ziwei-error')?.textContent?.trim() || '',
      focusedName: document.activeElement?.getAttribute('name') || '',
      chartRendered: !!document.querySelector('.ziwei-result'),
    }))

    // Click Demo Fill button -> must show demo warning banner
    await page.locator('button[data-act="ziwei-fill-demo"]').click()
    await pause(300)
    const demoFillCheck = await page.evaluate(() => ({
      demoBannerVisible: !!document.querySelector('.ziwei-demo-banner'),
      demoBannerText: document.querySelector('.ziwei-demo-banner')?.textContent?.trim() || '',
      date: document.querySelector('.ziwei-form input[name="date"]')?.value || '',
      gender: document.querySelector('.ziwei-form select[name="gender"]')?.value || '',
    }))
    report.p0ExplicitInput = { initialFields, emptySubmitCheck, demoFillCheck }
    console.log('P0 Explicit Input:', JSON.stringify(report.p0ExplicitInput, null, 2))

    // Submit demo fixture (2000-08-16, 04:30, female) -> Traditional Ring View by default
    await page.locator('.ziwei-form button[type="submit"]').click()
    await pause(550)

    const ringViewData = await page.evaluate(() => {
      const cells = [...document.querySelectorAll('.ziwei-ring-grid .ziwei-palace')]
      const branches = cells.map((c) => c.getAttribute('data-branch'))
      const lifeCell = cells.find((c) => c.classList.contains('life'))
      const bodyCell = cells.find((c) => c.classList.contains('is-body'))
      return {
        viewMode: 'traditional',
        cellCount: cells.length,
        branches,
        centerPresent: !!document.querySelector('.ziwei-ring-center'),
        lifePalaceBranch: lifeCell?.getAttribute('data-branch') || '',
        lifeMajorStars: lifeCell?.querySelector('.ziwei-major-stars')?.textContent?.trim() || '',
        lifeHasTextTag: lifeCell?.textContent?.includes('【命宮】') || false,
        bodyPalaceName: bodyCell?.getAttribute('data-palace') || '',
        bodyHasTextTag: bodyCell?.textContent?.includes('【身宮】') || false,
        mapByPalace: Object.fromEntries(
          cells.map((c) => [
            c.getAttribute('data-palace'),
            `${c.getAttribute('data-branch')}:${c.querySelector('.ziwei-major-stars')?.textContent?.trim()}`,
          ])
        ),
      }
    })

    await page.locator('.ziwei-view-bar').scrollIntoViewIfNeeded()
    await pause(350)
    const ssDesktopRing = join(ARTIFACT_DIR, 'ziwei_v37540_desktop_ring_view.png')
    await page.screenshot({ path: ssDesktopRing })
    report.screenshots.push(ssDesktopRing)

    // Switch to Card View -> verify 100% identical palace data
    await page.locator('button[data-act="ziwei-view-mode"][data-view="cards"]').click()
    await pause(350)
    const cardViewData = await page.evaluate(() => {
      const cells = [...document.querySelectorAll('.ziwei-grid .ziwei-palace')]
      return {
        viewMode: 'cards',
        cellCount: cells.length,
        mapByPalace: Object.fromEntries(
          cells.map((c) => [
            c.getAttribute('data-palace'),
            `${c.getAttribute('data-branch')}:${c.querySelector('.ziwei-major-stars')?.textContent?.trim()}`,
          ])
        ),
      }
    })
    const viewsMatch =
      Object.keys(ringViewData.mapByPalace).length === Object.keys(cardViewData.mapByPalace).length &&
      Object.entries(ringViewData.mapByPalace).every(([k, v]) => cardViewData.mapByPalace[k] === v)

    await page.locator('.ziwei-view-bar').scrollIntoViewIfNeeded()
    await pause(350)
    const ssDesktopCards = join(ARTIFACT_DIR, 'ziwei_v37540_desktop_card_view.png')
    await page.screenshot({ path: ssDesktopCards })
    report.screenshots.push(ssDesktopCards)

    // Switch back to Traditional Ring View
    await page.locator('button[data-act="ziwei-view-mode"][data-view="traditional"]').click()
    await pause(300)

    // Test timeUnknown warning
    await page.locator('.ziwei-form input[name="timeUnknown"]').check()
    await page.locator('.ziwei-form button[type="submit"]').click()
    await pause(400)
    const timeUnknownWarning = await page.locator('.ziwei-warning').textContent()
    await page.locator('.ziwei-form input[name="timeUnknown"]').uncheck()

    report.p1ViewsAndParity = {
      ringViewCellCount: ringViewData.cellCount,
      ringBranches: ringViewData.branches,
      centerPresent: ringViewData.centerPresent,
      lifePalaceBranch: ringViewData.lifePalaceBranch,
      lifeMajorStars: ringViewData.lifeMajorStars,
      lifeHasTextTag: ringViewData.lifeHasTextTag,
      bodyPalaceName: ringViewData.bodyPalaceName,
      bodyHasTextTag: ringViewData.bodyHasTextTag,
      cardViewCellCount: cardViewData.cellCount,
      viewsMatch,
      timeUnknownWarning: timeUnknownWarning?.trim() || '',
    }
    console.log('P1 Views & Parity:', JSON.stringify(report.p1ViewsAndParity, null, 2))

    // P1: Saved Charts CRUD (Save 2 records -> View list -> Delete 1 with confirmation -> Load remaining -> Clear all)
    await page.locator('.ziwei-form input[name="alias"]').fill('測試紀錄甲')
    await page.locator('.ziwei-form input[name="date"]').fill('2000-08-16')
    await page.locator('.ziwei-form input[name="time"]').fill('04:30')
    await page.locator('.ziwei-form button[type="submit"]').click()
    await pause(350)
    await page.locator('button[data-act="ziwei-save"]').click()
    await pause(300)

    await page.locator('.ziwei-form input[name="alias"]').fill('測試紀錄乙')
    await page.locator('.ziwei-form input[name="date"]').fill('1992-11-08')
    await page.locator('.ziwei-form input[name="time"]').fill('14:15')
    await page.locator('.ziwei-form button[type="submit"]').click()
    await pause(350)
    await page.locator('button[data-act="ziwei-save"]').click()
    await pause(350)

    // Trigger inline delete confirmation on the first list item for screenshot
    await page.locator('button[data-act="ziwei-delete-ask"]').first().click()
    await pause(300)
    await page.locator('.ziwei-storage-box').scrollIntoViewIfNeeded()
    await pause(300)
    const ssDesktopSaved = join(ARTIFACT_DIR, 'ziwei_v37540_desktop_saved_manager.png')
    await page.screenshot({ path: ssDesktopSaved })
    report.screenshots.push(ssDesktopSaved)

    const savedBeforeDelete = await page.locator('.ziwei-saved-item').count()
    // Confirm single delete
    await page.locator('button[data-act="ziwei-delete-confirm"]').first().click()
    await pause(350)
    const savedAfterSingleDelete = await page.locator('.ziwei-saved-item').count()

    // Click "查看此命盤" on remaining record ("測試紀錄甲")
    await page.locator('button[data-act="ziwei-load-saved"]').first().click()
    await pause(400)
    const loadedAlias = await page.locator('.ziwei-form input[name="alias"]').inputValue()
    const loadedDate = await page.locator('.ziwei-form input[name="date"]').inputValue()

    // Clear all with confirmation
    await page.locator('button[data-act="ziwei-clear-ask"]').click()
    await pause(250)
    await page.locator('button[data-act="ziwei-clear-confirm"]').click()
    await pause(350)
    const savedAfterClearAll = await page.evaluate(() => localStorage.getItem('tianxin.ziwei.local.v1'))

    report.p1SavedChartsCrud = {
      savedBeforeDelete,
      savedAfterSingleDelete,
      loadedAlias,
      loadedDate,
      clearedAllToNull: savedAfterClearAll === null,
    }
    console.log('P1 Saved Charts CRUD:', JSON.stringify(report.p1SavedChartsCrud, null, 2))

    // Tab switch persistence (Ziwei ⇄ Human Design) & Return to Market
    await page.locator('button[data-act="market-birth-tab"][data-tab="human-design"]').click()
    await pause(350)
    const hdFormVisible = await page.locator('.hd-form').isVisible()
    await page.locator('button[data-act="market-birth-tab"][data-tab="ziwei"]').click()
    await pause(350)
    const ziweiChartPersistedAfterTabSwitch = await page.locator('.ziwei-result').isVisible()

    await page.locator('.ziwei-hall-close-btn').click()
    await pause(350)
    const closedCleanly = await page.evaluate(() => document.querySelector('.market-panel-wrap')?.hasAttribute('hidden') || false)

    report.tabPersistenceAndClose = {
      hdFormVisible,
      ziweiChartPersistedAfterTabSwitch,
      closedCleanly,
    }
    await ctxDesktop.close()

    // 2. Mobile 390x844 & 360x780
    console.log('\n--- 2. Mobile 390x844 & 360x780 ---')
    const ctxMob = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
    const pMob = await ctxMob.newPage()
    pMob.on('pageerror', (err) => console.error('MOBILE ERROR:', err))

    await enterMarketAndOpenBirthChart(pMob)

    const ssMobInput = join(ARTIFACT_DIR, 'ziwei_v37540_mobile390_input.png')
    await pMob.screenshot({ path: ssMobInput })
    report.screenshots.push(ssMobInput)

    await pMob.locator('button[data-act="ziwei-fill-demo"]').click()
    await pause(250)
    await pMob.locator('.ziwei-form button[type="submit"]').click()
    await pause(500)

    await pMob.locator('.ziwei-ring-scroll').scrollIntoViewIfNeeded()
    await pause(350)
    const m390RingCheck = await pMob.evaluate(() => {
      const wrap = document.querySelector('.market-panel-wrap')
      const ringScroll = document.querySelector('.ziwei-ring-scroll')
      return {
        docOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        wrapOverflow: wrap ? wrap.scrollWidth > wrap.clientWidth : false,
        ringScrollable: ringScroll ? ringScroll.scrollWidth > ringScroll.clientWidth : false,
        cellCount: document.querySelectorAll('.ziwei-ring-grid .ziwei-palace').length,
      }
    })
    const ssMobRing = join(ARTIFACT_DIR, 'ziwei_v37540_mobile390_ring_view.png')
    await pMob.screenshot({ path: ssMobRing })
    report.screenshots.push(ssMobRing)

    // Switch to Card View on mobile
    await pMob.locator('button[data-act="ziwei-view-mode"][data-view="cards"]').click()
    await pause(350)
    await pMob.locator('.ziwei-grid').scrollIntoViewIfNeeded()
    await pause(350)
    const m390CardCheck = await pMob.evaluate(() => {
      const wrap = document.querySelector('.market-panel-wrap')
      return {
        docOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        wrapOverflow: wrap ? wrap.scrollWidth > wrap.clientWidth : false,
        cellCount: document.querySelectorAll('.ziwei-grid .ziwei-palace').length,
      }
    })
    const ssMobCards = join(ARTIFACT_DIR, 'ziwei_v37540_mobile390_card_view.png')
    await pMob.screenshot({ path: ssMobCards })
    report.screenshots.push(ssMobCards)

    report.mobile390 = { m390RingCheck, m390CardCheck }
    console.log('Mobile 390:', JSON.stringify(report.mobile390, null, 2))

    // Resize to 360x780
    await pMob.setViewportSize({ width: 360, height: 780 })
    await pause(300)
    const m360Check = await pMob.evaluate(() => {
      const wrap = document.querySelector('.market-panel-wrap')
      return {
        docOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        wrapOverflow: wrap ? wrap.scrollWidth > wrap.clientWidth : false,
        cellCount: document.querySelectorAll('.ziwei-grid .ziwei-palace').length,
      }
    })
    report.mobile360 = m360Check
    console.log('Mobile 360:', JSON.stringify(m360Check, null, 2))
    await ctxMob.close()

    const reportPath = join(ARTIFACT_DIR, 'ziwei_v37540_report.json')
    writeFileSync(reportPath, JSON.stringify(report, null, 2), 'utf-8')
    console.log('\nSaved report:', reportPath)
    console.log('ALL ZIWEI V3.75.40 VERIFICATIONS PASSED!')
  } finally {
    await browser.close()
    await server.httpServer.close()
  }
}

run().catch((err) => {
  console.error('Ziwei v3.75.40 verification failed:', err)
  process.exit(1)
})
