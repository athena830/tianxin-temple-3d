import { chromium } from 'playwright'
import { preview } from 'vite'
import { join } from 'node:path'
import { writeFileSync } from 'node:fs'

const ARTIFACT_DIR = 'C:/Users/Aaron/.gemini/antigravity/brain/9deda20f-4636-408c-9db4-d0794dd2af98'
const PORT = 4204
const BASE_URL = `http://127.0.0.1:${PORT}/`

const pause = (ms) => new Promise((r) => setTimeout(r, ms))

async function enterBirthChartHall(page) {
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
    await pause(900)
  }

  const marketBtn = page.locator('button[data-act="market-enter"]')
  await marketBtn.waitFor({ state: 'visible', timeout: 15000 })
  await marketBtn.click()
  await page.waitForFunction(() => document.body.dataset.world === 'market', { timeout: 30000 })
  await pause(700)

  await page.evaluate(() => window.__game?.ui?.openMarketPanel('birth-chart-hall'))
  await page.locator('.ziwei-hall-stage').waitFor({ state: 'visible', timeout: 10000 })
  await pause(300)
}

async function measureStage(page) {
  return await page.evaluate(() => {
    const wrap = document.querySelector('.market-panel-wrap.is-birth-chart-active')
    const stage = document.querySelector('.ziwei-hall-stage')
    const glass = document.querySelector('.ziwei-hall-glass')
    const form = document.querySelector('.ziwei-form')
    const title = document.querySelector('.ziwei-hall-title')
    const label = document.querySelector('.ziwei-form label')
    const input = document.querySelector('.ziwei-form input[name="date"]')
    const submitBtn = document.querySelector('.ziwei-submit-btn')
    const closeBtn = document.querySelector('.ziwei-hall-close-btn')
    const privacy = document.querySelector('.ziwei-privacy')
    const timeNotice = document.querySelector('.ziwei-time-notice')

    const stageRect = stage?.getBoundingClientRect()
    const glassRect = glass?.getBoundingClientRect()
    const formRect = form?.getBoundingClientRect()
    const closeRect = closeBtn?.getBoundingClientRect()
    const heroRect = document.querySelector('.ziwei-hall-hero')?.getBoundingClientRect()

    const docOverflow = document.documentElement.scrollWidth > window.innerWidth + 1
    const wrapOverflow = wrap ? wrap.scrollWidth > wrap.clientWidth + 1 : false
    const closeOverlapsHero = closeRect && heroRect
      ? !(closeRect.right < heroRect.left || closeRect.left > heroRect.right || closeRect.bottom < heroRect.top || closeRect.top > heroRect.bottom)
      : false

    return {
      viewport: { width: window.innerWidth, height: window.innerHeight },
      stageWidth: stageRect ? Math.round(stageRect.width) : 0,
      glassWidth: glassRect ? Math.round(glassRect.width) : 0,
      formWidth: formRect ? Math.round(formRect.width) : 0,
      stageRatioPercent: stageRect ? Number(((stageRect.width / window.innerWidth) * 100).toFixed(1)) : 0,
      glassRatioPercent: glassRect ? Number(((glassRect.width / window.innerWidth) * 100).toFixed(1)) : 0,
      formRatioPercent: formRect ? Number(((formRect.width / window.innerWidth) * 100).toFixed(1)) : 0,
      docOverflow,
      wrapOverflow,
      closeOverlapsHero,
      computedFonts: {
        titleFontSize: title ? getComputedStyle(title).fontSize : '',
        labelFontSize: label ? getComputedStyle(label).fontSize : '',
        inputFontSize: input ? getComputedStyle(input).fontSize : '',
        inputHeight: input ? Math.round(input.getBoundingClientRect().height) : 0,
        submitFontSize: submitBtn ? getComputedStyle(submitBtn).fontSize : '',
        submitHeight: submitBtn ? Math.round(submitBtn.getBoundingClientRect().height) : 0,
        privacyFontSize: privacy ? getComputedStyle(privacy).fontSize : '',
        timeNoticeFontSize: timeNotice ? getComputedStyle(timeNotice).fontSize : '',
      },
    }
  })
}

async function measureResult(page) {
  return await page.evaluate(() => {
    const wrap = document.querySelector('.market-panel-wrap.is-birth-chart-active')
    const resultBox = document.querySelector('.ziwei-result')
    const palace = document.querySelector('.ziwei-palace')
    const palaceTitle = document.querySelector('.ziwei-palace b')
    const majorStars = document.querySelector('.ziwei-major-stars')
    const minorStars = document.querySelector('.ziwei-minor-stars')
    const lifeTag = document.querySelector('.ziwei-life-tag')
    const centerTitle = document.querySelector('.ziwei-ring-center h4')
    const centerList = document.querySelector('.ziwei-center-list')
    const closeBtn = document.querySelector('.ziwei-hall-close-btn')

    const resultRect = resultBox?.getBoundingClientRect()
    const closeRect = closeBtn?.getBoundingClientRect()

    const docOverflow = document.documentElement.scrollWidth > window.innerWidth + 1
    const wrapOverflow = wrap ? wrap.scrollWidth > wrap.clientWidth + 1 : false
    const closeOverlapsResult = closeRect && resultRect
      ? !(closeRect.right < resultRect.left || closeRect.left > resultRect.right || closeRect.bottom < resultRect.top || closeRect.top > resultRect.bottom)
      : false

    return {
      resultWidth: resultRect ? Math.round(resultRect.width) : 0,
      resultRatioPercent: resultRect ? Number(((resultRect.width / window.innerWidth) * 100).toFixed(1)) : 0,
      docOverflow,
      wrapOverflow,
      closeOverlapsResult,
      palaceCount: document.querySelectorAll('.ziwei-palace').length,
      palaceHeight: palace ? Math.round(palace.getBoundingClientRect().height) : 0,
      palaceTitleFontSize: palaceTitle ? getComputedStyle(palaceTitle).fontSize : '',
      majorStarsFontSize: majorStars ? getComputedStyle(majorStars).fontSize : '',
      minorStarsFontSize: minorStars ? getComputedStyle(minorStars).fontSize : '',
      centerTitleFontSize: centerTitle ? getComputedStyle(centerTitle).fontSize : '',
      centerListFontSize: centerList ? getComputedStyle(centerList).fontSize : '',
      lifeTagSingleLine: lifeTag ? lifeTag.getBoundingClientRect().height < 32 : false,
    }
  })
}

async function run() {
  console.log('Starting Vite preview on port', PORT)
  const server = await preview({
    preview: { port: PORT, strictPort: true, host: '127.0.0.1' },
  })

  const report = {
    version: 'VER 3.75.43',
    date: new Date().toISOString(),
    browserZoom: '100%',
    resolutions: {},
    screenshots: [],
  }

  const browser = await chromium.launch({ channel: 'chrome', headless: true })

  try {
    // 1. Desktop 1920x1080
    console.log('\n--- 1. Desktop 1920x1080 ---')
    {
      const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } })
      const page = await ctx.newPage()
      await enterBirthChartHall(page)
      const inputMetrics = await measureStage(page)

      const ssInput = join(ARTIFACT_DIR, 'ziwei_v37543_desktop1920_input.png')
      await page.screenshot({ path: ssInput })
      report.screenshots.push(ssInput)

      await page.click('button[data-act="ziwei-fill-demo"]')
      await pause(200)
      await page.click('.ziwei-submit-btn')
      await pause(450)
      await page.evaluate(() => document.querySelector('.ziwei-result')?.scrollIntoView({ behavior: 'instant', block: 'start' }))
      await pause(250)

      const ringMetrics = await measureResult(page)
      const ssRing = join(ARTIFACT_DIR, 'ziwei_v37543_desktop1920_ring.png')
      await page.screenshot({ path: ssRing })
      report.screenshots.push(ssRing)

      await page.click('button[data-act="ziwei-view-mode"][data-view="cards"]')
      await pause(250)
      const cardMetrics = await measureResult(page)
      const ssCards = join(ARTIFACT_DIR, 'ziwei_v37543_desktop1920_cards.png')
      await page.screenshot({ path: ssCards })
      report.screenshots.push(ssCards)

      report.resolutions['1920x1080'] = { inputMetrics, ringMetrics, cardMetrics }
      await ctx.close()
    }

    // 2. Desktop 1440x900
    console.log('\n--- 2. Desktop 1440x900 ---')
    {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
      const page = await ctx.newPage()
      await enterBirthChartHall(page)
      const inputMetrics = await measureStage(page)

      const ssInput = join(ARTIFACT_DIR, 'ziwei_v37543_desktop1440_input.png')
      await page.screenshot({ path: ssInput })
      report.screenshots.push(ssInput)

      await page.click('button[data-act="ziwei-fill-demo"]')
      await pause(200)
      await page.click('.ziwei-submit-btn')
      await pause(450)
      await page.evaluate(() => document.querySelector('.ziwei-result')?.scrollIntoView({ behavior: 'instant', block: 'start' }))
      await pause(250)

      const ringMetrics = await measureResult(page)
      const ssRing = join(ARTIFACT_DIR, 'ziwei_v37543_desktop1440_ring.png')
      await page.screenshot({ path: ssRing })
      report.screenshots.push(ssRing)

      await page.click('button[data-act="ziwei-view-mode"][data-view="cards"]')
      await pause(250)
      const cardMetrics = await measureResult(page)
      const ssCards = join(ARTIFACT_DIR, 'ziwei_v37543_desktop1440_cards.png')
      await page.screenshot({ path: ssCards })
      report.screenshots.push(ssCards)

      // Test saving & saved records
      await page.click('button[data-act="ziwei-save"]')
      await pause(250)
      await page.evaluate(() => document.querySelector('.ziwei-storage-box')?.scrollIntoView({ behavior: 'instant', block: 'end' }))
      await pause(250)
      const ssSaved = join(ARTIFACT_DIR, 'ziwei_v37543_desktop1440_saved.png')
      await page.screenshot({ path: ssSaved })
      report.screenshots.push(ssSaved)

      // Test return button
      await page.click('.ziwei-hall-return-btn')
      await pause(300)
      const closedOk = await page.evaluate(() => {
        const wrap = document.querySelector('.market-panel-wrap')
        return Boolean(wrap?.hidden && !document.body.classList.contains('is-birth-chart-open'))
      })

      report.resolutions['1440x900'] = { inputMetrics, ringMetrics, cardMetrics, closedOk }
      await ctx.close()
    }

    // 3. Laptop 1366x768
    console.log('\n--- 3. Laptop 1366x768 ---')
    {
      const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } })
      const page = await ctx.newPage()
      await enterBirthChartHall(page)
      const inputMetrics = await measureStage(page)

      const ssInput = join(ARTIFACT_DIR, 'ziwei_v37543_laptop1366_input.png')
      await page.screenshot({ path: ssInput })
      report.screenshots.push(ssInput)

      await page.click('button[data-act="ziwei-fill-demo"]')
      await pause(200)
      await page.click('.ziwei-submit-btn')
      await pause(450)
      await page.evaluate(() => document.querySelector('.ziwei-result')?.scrollIntoView({ behavior: 'instant', block: 'start' }))
      await pause(250)

      const ringMetrics = await measureResult(page)
      const ssRing = join(ARTIFACT_DIR, 'ziwei_v37543_laptop1366_ring.png')
      await page.screenshot({ path: ssRing })
      report.screenshots.push(ssRing)

      report.resolutions['1366x768'] = { inputMetrics, ringMetrics }
      await ctx.close()
    }

    // 4. Mobile 390x844
    console.log('\n--- 4. Mobile 390x844 ---')
    {
      const ctx = await browser.newContext({
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
      })
      const page = await ctx.newPage()
      await enterBirthChartHall(page)
      const inputMetrics = await measureStage(page)

      const ssInput = join(ARTIFACT_DIR, 'ziwei_v37543_mobile390_input.png')
      await page.screenshot({ path: ssInput })
      report.screenshots.push(ssInput)

      await page.click('button[data-act="ziwei-fill-demo"]')
      await pause(200)
      await page.click('.ziwei-submit-btn')
      await pause(450)
      await page.evaluate(() => document.querySelector('.ziwei-grid')?.scrollIntoView({ behavior: 'instant', block: 'start' }))
      await pause(250)

      const cardMetrics = await measureResult(page)
      const ssCards = join(ARTIFACT_DIR, 'ziwei_v37543_mobile390_cards.png')
      await page.screenshot({ path: ssCards })
      report.screenshots.push(ssCards)

      report.resolutions['390x844'] = { inputMetrics, cardMetrics }
      await ctx.close()
    }

    // 5. Mobile 360x780
    console.log('\n--- 5. Mobile 360x780 ---')
    {
      const ctx = await browser.newContext({
        viewport: { width: 360, height: 780 },
        isMobile: true,
        hasTouch: true,
      })
      const page = await ctx.newPage()
      await enterBirthChartHall(page)
      const inputMetrics = await measureStage(page)

      await page.click('button[data-act="ziwei-fill-demo"]')
      await pause(200)
      await page.click('.ziwei-submit-btn')
      await pause(450)
      await page.evaluate(() => document.querySelector('.ziwei-grid')?.scrollIntoView({ behavior: 'instant', block: 'start' }))
      await pause(250)

      const cardMetrics = await measureResult(page)
      const ssCards = join(ARTIFACT_DIR, 'ziwei_v37543_mobile360_cards.png')
      await page.screenshot({ path: ssCards })
      report.screenshots.push(ssCards)

      report.resolutions['360x780'] = { inputMetrics, cardMetrics }
      await ctx.close()
    }

    const reportPath = join(ARTIFACT_DIR, 'ziwei_v37543_report.json')
    writeFileSync(reportPath, JSON.stringify(report, null, 2), 'utf8')
    console.log('Saved report:', reportPath)
    console.log(JSON.stringify(report.resolutions, null, 2))
  } finally {
    await browser.close()
    server.httpServer.close()
  }
}

run().catch((err) => {
  console.error(err)
  process.exit(1)
})
