import { chromium } from 'playwright'

async function check() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true })
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
  await page.goto('http://127.0.0.1:5173/?owner=1', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(1000)

  const beginBtn = page.locator('button[data-act="begin"]')
  if (await beginBtn.isVisible()) await beginBtn.click()
  const enterBtn = page.locator('button[data-act="enter"]')
  if (await enterBtn.isVisible()) await enterBtn.click()
  await page.waitForTimeout(1000)

  const marketBtn = page.locator('button[data-act="market-enter"]')
  if (await marketBtn.isVisible()) await marketBtn.click()
  await page.waitForTimeout(1000)

  await page.evaluate(() => window.__game?.ui?.openMarketPanel('birth-chart-hall'))
  await page.waitForTimeout(600)

  const info = await page.evaluate(() => {
    function getBox(el, name) {
      if (!el) return null
      const rect = el.getBoundingClientRect()
      const cs = window.getComputedStyle(el)
      return {
        name,
        width: Math.round(rect.width),
        height: Math.round(rect.height),
        left: Math.round(rect.left),
        right: Math.round(rect.right),
        maxWidth: cs.maxWidth,
        widthProp: cs.width,
        padding: cs.padding,
        margin: cs.margin,
        fontSize: cs.fontSize,
        transform: cs.transform,
      }
    }

    return {
      windowWidth: window.innerWidth,
      windowHeight: window.innerHeight,
      dpr: window.devicePixelRatio,
      body: getBox(document.body, 'body'),
      wrap: getBox(document.querySelector('.market-panel-wrap'), 'wrap'),
      panel: getBox(document.querySelector('.market-panel'), 'panel'),
      stage: getBox(document.querySelector('.ziwei-hall-stage'), 'stage'),
      glass: getBox(document.querySelector('.ziwei-hall-glass'), 'glass'),
      tabs: getBox(document.querySelector('.ziwei-hall-tabs'), 'tabs'),
      inner: getBox(document.querySelector('.ziwei-panel-inner'), 'inner'),
      form: getBox(document.querySelector('.ziwei-form'), 'form'),
      dateInput: getBox(document.querySelector('input[name="date"]'), 'dateInput'),
      submitBtn: getBox(document.querySelector('.ziwei-submit-btn'), 'submitBtn'),
      notice: getBox(document.querySelector('.ziwei-time-notice'), 'notice'),
    }
  })

  console.log(JSON.stringify(info, null, 2))
  await browser.close()
}

check().catch(console.error)
