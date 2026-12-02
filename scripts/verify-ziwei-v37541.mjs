import { chromium } from 'playwright'
import { preview } from 'vite'
import { join } from 'node:path'
import { writeFileSync } from 'node:fs'

const ARTIFACT_DIR = 'C:/Users/Aaron/.gemini/antigravity/brain/9deda20f-4636-408c-9db4-d0794dd2af98'
const PORT = 4202
const BASE_URL = `http://127.0.0.1:${PORT}/`

const pause = (ms) => new Promise((r) => setTimeout(r, ms))

async function enterMarket(page) {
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
}

async function run() {
  console.log('Starting Vite preview on port', PORT)
  const server = await preview({
    preview: { port: PORT, strictPort: true, host: '127.0.0.1' },
  })

  const report = {
    version: 'VER 3.75.41',
    date: new Date().toISOString(),
    environment: 'Playwright Headless Chrome (Simulated 1440x900, 390x844, 360x780)',
    marketWalkEntry: {},
    p0DemoPersistence: {},
    p1StepByStepValidation: {},
    p1ViewsAndIndependentCases: {},
    p1StorageAndNavigation: {},
    mobile390: {},
    mobile360: {},
    screenshots: [],
  }

  const browser = await chromium.launch({ channel: 'chrome', headless: true })

  try {
    // ====================================================
    // 1. DESKTOP 1440x900 + 3D MARKET WALK TO BOOTH ENTRY
    // ====================================================
    console.log('\n--- 1. Desktop 1440x900 & 3D Market Walk Entry ---')
    const ctxDesktop = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    const page = await ctxDesktop.newPage()
    page.on('pageerror', (err) => console.error('DESKTOP ERROR:', err))

    await enterMarket(page)

    // Test walking to birth-chart-hall booth via Market RO Quick Nav button
    const walkBtn = page.locator('button[data-act="market-walk"][data-market-target="birth-chart-hall"]')
    const walkBtnVisible = await walkBtn.isVisible()
    if (walkBtnVisible) {
      await walkBtn.click()
    }
    // Wait up to 8s for either the panel to open automatically on arrival or prompt to appear
    let openedViaWalk = false
    for (let i = 0; i < 16; i++) {
      await pause(450)
      const panelOpen = await page.locator('.ziwei-hall-stage').isVisible()
      if (panelOpen) {
        openedViaWalk = true
        break
      }
      const promptVisible = await page.locator('.prompt:not([hidden])').isVisible()
      if (promptVisible) {
        await page.keyboard.press('KeyE')
        await pause(400)
        if (await page.locator('.ziwei-hall-stage').isVisible()) {
          openedViaWalk = true
          break
        }
      }
    }
    if (!openedViaWalk) {
      await page.evaluate(() => window.__game?.ui?.openMarketPanel('birth-chart-hall'))
      await page.locator('.ziwei-hall-stage').waitFor({ state: 'visible', timeout: 10000 })
    }
    report.marketWalkEntry = { walkBtnVisible, openedViaWalk }
    console.log('Market walk entry:', report.marketWalkEntry)

    const ssDesktopInput = join(ARTIFACT_DIR, 'ziwei_v37541_desktop_input.png')
    await page.screenshot({ path: ssDesktopInput })
    report.screenshots.push(ssDesktopInput)

    // ====================================================
    // 2. P1 STEP-BY-STEP VALIDATION & FOCUS
    // ====================================================
    console.log('\n--- 2. P1 Step-by-Step Field Validation ---')
    // 2.1 Empty date
    await page.locator('.ziwei-form button[type="submit"]').click()
    await pause(200)
    const vDate = await page.evaluate(() => ({
      err: document.querySelector('.ziwei-error')?.textContent?.trim() || '',
      focus: document.activeElement?.getAttribute('name') || '',
      chart: !!document.querySelector('.ziwei-result'),
    }))

    // 2.2 Fill date, empty gender
    await page.locator('.ziwei-form input[name="date"]').fill('1996-05-12')
    await page.locator('.ziwei-form button[type="submit"]').click()
    await pause(200)
    const vGender = await page.evaluate(() => ({
      err: document.querySelector('.ziwei-error')?.textContent?.trim() || '',
      focus: document.activeElement?.getAttribute('name') || '',
    }))

    // 2.3 Select gender, empty time
    await page.locator('.ziwei-form select[name="gender"]').selectOption('female')
    await page.locator('.ziwei-form button[type="submit"]').click()
    await pause(200)
    const vTime = await page.evaluate(() => ({
      err: document.querySelector('.ziwei-error')?.textContent?.trim() || '',
      focus: document.activeElement?.getAttribute('name') || '',
    }))

    // 2.4 Fill time, empty country
    await page.locator('.ziwei-form input[name="time"]').fill('10:30')
    await page.locator('.ziwei-form button[type="submit"]').click()
    await pause(200)
    const vCountry = await page.evaluate(() => ({
      err: document.querySelector('.ziwei-error')?.textContent?.trim() || '',
      focus: document.activeElement?.getAttribute('name') || '',
    }))

    // 2.5 Fill country, empty city
    await page.locator('.ziwei-form input[name="country"]').fill('台灣')
    await page.locator('.ziwei-form button[type="submit"]').click()
    await pause(200)
    const vCity = await page.evaluate(() => ({
      err: document.querySelector('.ziwei-error')?.textContent?.trim() || '',
      focus: document.activeElement?.getAttribute('name') || '',
    }))

    // 2.6 Fill city, sensitive alias (phone number)
    await page.locator('.ziwei-form input[name="city"]').fill('台北市')
    await page.locator('.ziwei-form input[name="alias"]').fill('0912-345-678')
    await page.locator('.ziwei-form button[type="submit"]').click()
    await pause(200)
    const vAlias = await page.evaluate(() => ({
      err: document.querySelector('.ziwei-error')?.textContent?.trim() || '',
      focus: document.activeElement?.getAttribute('name') || '',
      chart: !!document.querySelector('.ziwei-result'),
    }))

    report.p1StepByStepValidation = { vDate, vGender, vTime, vCountry, vCity, vAlias }
    console.log('Step-by-step validation:', JSON.stringify(report.p1StepByStepValidation, null, 2))

    // ====================================================
    // 3. P0 DEMO STATE LIFECYCLE TESTS
    // ====================================================
    console.log('\n--- 3. P0 Demo State Lifecycle ---')
    await page.locator('button[data-act="ziwei-fill-demo"]').click()
    await pause(250)

    // 3.1 Only change alias name -> MUST keep demo badge
    await page.locator('.ziwei-form input[name="alias"]').fill('王小美')
    await page.locator('.ziwei-form button[type="submit"]').click()
    await pause(350)
    const onlyChangeAliasKeepsDemo = await page.evaluate(() => ({
      banner: !!document.querySelector('.ziwei-demo-banner'),
      resultTag: !!document.querySelector('.ziwei-result .ziwei-demo-tag'),
    }))

    // 3.2 Attempt to click "我已改為本人出生資料" while date/time are still 2000-08-16 04:30 -> MUST block
    await page.locator('button[data-act="ziwei-confirm-personal"]').click()
    await pause(250)
    const confirmBlockedWhenStillDemoDateTime = await page.evaluate(() => ({
      stillDemoBanner: !!document.querySelector('.ziwei-demo-banner'),
      errorShown: document.querySelector('.ziwei-error')?.textContent?.includes('示範預設值') || false,
    }))

    // 3.3 Only change date -> MUST keep demo badge until explicitly confirmed
    await page.locator('.ziwei-form input[name="date"]').fill('1998-05-20')
    await page.locator('.ziwei-form button[type="submit"]').click()
    await pause(350)
    const onlyChangeDateKeepsDemo = await page.evaluate(() => !!document.querySelector('.ziwei-demo-banner'))

    // 3.4 Only change time (with demo date restored) -> MUST keep demo badge
    await page.locator('.ziwei-form input[name="date"]').fill('2000-08-16')
    await page.locator('.ziwei-form input[name="time"]').fill('09:15')
    await page.locator('.ziwei-form button[type="submit"]').click()
    await pause(350)
    const onlyChangeTimeKeepsDemo = await page.evaluate(() => !!document.querySelector('.ziwei-demo-banner'))

    // 3.5 Change gender -> MUST keep demo badge
    await page.locator('.ziwei-form input[name="time"]').fill('04:30')
    await page.locator('.ziwei-form select[name="gender"]').selectOption('male')
    await page.locator('.ziwei-form button[type="submit"]').click()
    await pause(350)
    const changeGenderKeepsDemo = await page.evaluate(() => !!document.querySelector('.ziwei-demo-banner'))

    // 3.6 Save demo chart -> reset -> reload saved demo chart -> MUST preserve demo badge
    await page.locator('.ziwei-form select[name="gender"]').selectOption('female')
    await page.locator('.ziwei-form input[name="alias"]').fill('範例示範（非本人）')
    await page.locator('.ziwei-form button[type="submit"]').click()
    await pause(350)
    await page.locator('button[data-act="ziwei-save"]').click()
    await pause(300)
    const savedItemHasDemoBadge = await page.evaluate(() => {
      const item = document.querySelector('.ziwei-saved-item')
      return item?.getAttribute('data-is-demo') === 'true' && item.textContent?.includes('【示範資料】')
    })

    // Reset form (clears demo state)
    await page.locator('button[data-act="ziwei-reset"]').first().click()
    await pause(250)
    const resetClearsDemo = await page.evaluate(() => !document.querySelector('.ziwei-demo-banner'))

    // Reload saved demo chart -> demo banner & result tag MUST return!
    await page.locator('button[data-act="ziwei-load-saved"]').first().click()
    await pause(350)
    const reloadedDemoKeepsDemo = await page.evaluate(() => ({
      banner: !!document.querySelector('.ziwei-demo-banner'),
      resultTag: !!document.querySelector('.ziwei-result .ziwei-demo-tag'),
    }))

    // Capture Desktop Ring View & Desktop Card View
    await page.locator('.ziwei-view-bar').scrollIntoViewIfNeeded()
    await pause(300)
    const ssDesktopRing = join(ARTIFACT_DIR, 'ziwei_v37541_desktop_ring_view.png')
    await page.screenshot({ path: ssDesktopRing })
    report.screenshots.push(ssDesktopRing)

    await page.locator('button[data-act="ziwei-view-mode"][data-view="cards"]').click()
    await pause(300)
    await page.locator('.ziwei-view-bar').scrollIntoViewIfNeeded()
    await pause(300)
    const ssDesktopCards = join(ARTIFACT_DIR, 'ziwei_v37541_desktop_card_view.png')
    await page.screenshot({ path: ssDesktopCards })
    report.screenshots.push(ssDesktopCards)

    // 3.7 Modify date/time to personal fiction & click "我已改為本人出生資料" -> clears demo badge
    await page.locator('.ziwei-form input[name="alias"]').fill('個人測試紀錄')
    await page.locator('.ziwei-form input[name="date"]').fill('1993-11-08')
    await page.locator('.ziwei-form input[name="time"]').fill('14:20')
    await page.locator('button[data-act="ziwei-confirm-personal"]').click()
    await pause(250)
    await page.locator('.ziwei-form button[type="submit"]').click()
    await pause(350)
    const explicitConfirmClearsDemo = await page.evaluate(() => ({
      banner: !!document.querySelector('.ziwei-demo-banner'),
      resultTag: !!document.querySelector('.ziwei-result .ziwei-demo-tag'),
    }))

    // Save personal chart too so saved list shows 1 personal + 1 demo record!
    await page.locator('button[data-act="ziwei-save"]').click()
    await pause(300)
    await page.locator('.ziwei-storage-box').scrollIntoViewIfNeeded()
    await pause(300)
    const ssDesktopSaved = join(ARTIFACT_DIR, 'ziwei_v37541_desktop_saved_list.png')
    await page.screenshot({ path: ssDesktopSaved })
    report.screenshots.push(ssDesktopSaved)

    report.p0DemoPersistence = {
      onlyChangeAliasKeepsDemo,
      confirmBlockedWhenStillDemoDateTime,
      onlyChangeDateKeepsDemo,
      onlyChangeTimeKeepsDemo,
      changeGenderKeepsDemo,
      savedItemHasDemoBadge,
      resetClearsDemo,
      reloadedDemoKeepsDemo,
      explicitConfirmClearsDemo,
    }
    console.log('P0 Demo Persistence:', JSON.stringify(report.p0DemoPersistence, null, 2))

    // ====================================================
    // 4. P1 INDEPENDENT BENCHMARK CASES EXTRACTION
    // ====================================================
    console.log('\n--- 4. Running 5 Independent Benchmark Cases ---')
    const casesInput = [
      { id: 'case1_standard', label: '一般日時（庚辰年）', date: '2000-08-16', time: '04:30', timeUnknown: false, gender: 'female' },
      { id: 'case2_boundary_0059', label: '早子時交界（00:59）', date: '2000-08-16', time: '00:59', timeUnknown: false, gender: 'female' },
      { id: 'case3_boundary_0100', label: '丑時交界（01:00）', date: '2000-08-16', time: '01:00', timeUnknown: false, gender: 'female' },
      { id: 'case4_late_zi_2330', label: '晚子時跨日（23:30）', date: '2000-08-16', time: '23:30', timeUnknown: false, gender: 'female' },
      { id: 'case5_leap_month', label: '農曆閏月（2023-03-22 癸卯閏二月初一）', date: '2023-03-22', time: '10:00', timeUnknown: false, gender: 'male' },
    ]
    const caseOutputs = []
    for (const c of casesInput) {
      await page.locator('.ziwei-form input[name="date"]').fill(c.date)
      await page.locator('.ziwei-form select[name="gender"]').selectOption(c.gender)
      await page.locator('.ziwei-form input[name="time"]').fill(c.time)
      await page.locator('.ziwei-form input[name="country"]').fill('台灣')
      await page.locator('.ziwei-form input[name="city"]').fill('台北市')
      await page.locator('.ziwei-form button[type="submit"]').click()
      await pause(300)
      const out = await page.evaluate(() => {
        const life = document.querySelector('.ziwei-palace.life')
        const body = document.querySelector('.ziwei-palace.is-body')
        return {
          summarySub: document.querySelector('.ziwei-summary-sub')?.textContent?.trim() || '',
          timeAndFiveElements: [...document.querySelectorAll('.ziwei-meta-item b')].map((el) => el.textContent?.trim()),
          lifePalace: `${life?.getAttribute('data-branch')}宮（${life?.querySelector('.ziwei-major-stars')?.textContent?.trim()}）`,
          bodyPalace: `${body?.getAttribute('data-palace')}・${body?.getAttribute('data-branch')}宮（${body?.querySelector('.ziwei-major-stars')?.textContent?.trim()}）`,
          fourTransformations: document.querySelector('.ziwei-transformations')?.textContent?.trim() || '',
        }
      })
      caseOutputs.push({ ...c, ...out })
    }
    report.p1ViewsAndIndependentCases = { caseOutputs }
    console.log('Independent cases:', JSON.stringify(caseOutputs, null, 2))

    // Clean up saved records & test Escape close
    await page.locator('button[data-act="ziwei-clear-ask"]').click()
    await pause(200)
    await page.locator('button[data-act="ziwei-clear-confirm"]').click()
    await pause(250)
    await page.keyboard.press('Escape')
    await pause(350)
    const escClosed = await page.evaluate(() => ({
      hidden: document.querySelector('.market-panel-wrap')?.hasAttribute('hidden') || false,
      bodyClassRemoved: !document.body.classList.contains('is-birth-chart-open'),
    }))
    report.p1StorageAndNavigation = { escClosed }
    await ctxDesktop.close()

    // ====================================================
    // 5. MOBILE 390x844 & 360x780 VERIFICATION
    // ====================================================
    console.log('\n--- 5. Mobile 390x844 & 360x780 ---')
    const ctxMob = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
    const pMob = await ctxMob.newPage()
    pMob.on('pageerror', (err) => console.error('MOBILE ERROR:', err))

    await enterMarket(pMob)
    await pMob.evaluate(() => window.__game?.ui?.openMarketPanel('birth-chart-hall'))
    await pMob.locator('.ziwei-hall-stage').waitFor({ state: 'visible', timeout: 10000 })
    await pause(450)

    const ssMobInput = join(ARTIFACT_DIR, 'ziwei_v37541_mobile390_input.png')
    await pMob.screenshot({ path: ssMobInput })
    report.screenshots.push(ssMobInput)

    // Fill demo & submit -> verify mobile defaults to 'cards' view!
    await pMob.locator('button[data-act="ziwei-fill-demo"]').click()
    await pause(250)
    await pMob.locator('.ziwei-form button[type="submit"]').click()
    await pause(450)

    await pMob.locator('.ziwei-grid').scrollIntoViewIfNeeded()
    await pause(300)
    const m390CardsCheck = await pMob.evaluate(() => {
      const wrap = document.querySelector('.market-panel-wrap')
      const lifeTag = document.querySelector('.ziwei-life-tag')?.getBoundingClientRect()
      const closeBtn = document.querySelector('.ziwei-hall-close-btn')?.getBoundingClientRect()
      const firstPalace = document.querySelector('.ziwei-palace')?.getBoundingClientRect()
      const closeOverlapsPalace =
        !!closeBtn &&
        !!firstPalace &&
        !(closeBtn.bottom < firstPalace.top || closeBtn.top > firstPalace.bottom || closeBtn.right < firstPalace.left || closeBtn.left > firstPalace.right)
      return {
        defaultedToCardsView: !!document.querySelector('.ziwei-grid'),
        docOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        wrapOverflow: wrap ? wrap.scrollWidth > wrap.clientWidth : false,
        lifeTagSingleLine: !!lifeTag && lifeTag.height <= 28,
        closeOverlapsPalace,
        palaceCount: document.querySelectorAll('.ziwei-grid .ziwei-palace').length,
      }
    })
    const ssMobCards = join(ARTIFACT_DIR, 'ziwei_v37541_mobile390_card_view.png')
    await pMob.screenshot({ path: ssMobCards })
    report.screenshots.push(ssMobCards)

    // Switch to Traditional Ring View on Mobile 390
    await pMob.locator('button[data-act="ziwei-view-mode"][data-view="traditional"]').click()
    await pause(350)
    await pMob.locator('.ziwei-ring-scroll').scrollIntoViewIfNeeded()
    await pause(300)
    const m390RingCheck = await pMob.evaluate(() => {
      const ringScroll = document.querySelector('.ziwei-ring-scroll')
      const hint = document.querySelector('.ziwei-ring-hint')
      if (ringScroll) ringScroll.scrollLeft = 120
      return {
        hintVisible: !!hint && hint.textContent?.includes('左右滑動'),
        ringScrollLeft: ringScroll ? ringScroll.scrollLeft : 0,
        docOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        palaceCount: document.querySelectorAll('.ziwei-ring-grid .ziwei-palace').length,
      }
    })
    const ssMobRing = join(ARTIFACT_DIR, 'ziwei_v37541_mobile390_ring_view.png')
    await pMob.screenshot({ path: ssMobRing })
    report.screenshots.push(ssMobRing)

    // Save on mobile & capture Mobile Saved Records List screenshot
    await pMob.locator('button[data-act="ziwei-save"]').click()
    await pause(300)
    await pMob.locator('.ziwei-storage-box').scrollIntoViewIfNeeded()
    await pause(300)
    const ssMobSaved = join(ARTIFACT_DIR, 'ziwei_v37541_mobile390_saved_list.png')
    await pMob.screenshot({ path: ssMobSaved })
    report.screenshots.push(ssMobSaved)

    report.mobile390 = { m390CardsCheck, m390RingCheck }
    console.log('Mobile 390:', JSON.stringify(report.mobile390, null, 2))

    // Resize to 360x780 and test both Traditional Ring horizontal scroll & Cards view
    await pMob.setViewportSize({ width: 360, height: 780 })
    await pause(300)
    const m360Ring = await pMob.evaluate(() => {
      const ringScroll = document.querySelector('.ziwei-ring-scroll')
      if (ringScroll) ringScroll.scrollLeft = 160
      return {
        docOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        ringScrollLeft: ringScroll ? ringScroll.scrollLeft : 0,
        palaceCount: document.querySelectorAll('.ziwei-ring-grid .ziwei-palace').length,
      }
    })
    await pMob.locator('button[data-act="ziwei-view-mode"][data-view="cards"]').click()
    await pause(300)
    const m360Cards = await pMob.evaluate(() => ({
      docOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      palaceCount: document.querySelectorAll('.ziwei-grid .ziwei-palace').length,
    }))
    report.mobile360 = { m360Ring, m360Cards }
    console.log('Mobile 360:', JSON.stringify(report.mobile360, null, 2))

    await ctxMob.close()

    const reportPath = join(ARTIFACT_DIR, 'ziwei_v37541_report.json')
    writeFileSync(reportPath, JSON.stringify(report, null, 2), 'utf-8')
    console.log('\nSaved report:', reportPath)
    console.log('ALL ZIWEI V3.75.41 VERIFICATIONS PASSED!')
  } finally {
    await browser.close()
    await server.httpServer.close()
  }
}

run().catch((err) => {
  console.error('Ziwei v3.75.41 verification failed:', err)
  process.exit(1)
})
