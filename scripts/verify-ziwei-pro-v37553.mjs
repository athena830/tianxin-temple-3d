import { chromium } from 'playwright'
import { join } from 'node:path'

const artifactDir = 'C:/Users/Aaron/.gemini/antigravity/brain/9deda20f-4636-408c-9db4-d0794dd2af98'

async function pause(ms) {
  return new Promise(r => setTimeout(r, ms))
}

async function verifyZiweiPro(viewport, alias) {
  const browser = await chromium.launch({ channel: 'chrome', headless: true })
  const page = await browser.newPage({ viewport })

  console.log(`[${alias}] Navigating to http://127.0.0.1:5173/ ...`)
  await page.goto('http://127.0.0.1:5173/', { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => !!window.__game?.sceneManager, { timeout: 30000 })
  await pause(800)

  // Start / Enter Temple
  const beginBtn = await page.$('button[data-act="begin"]')
  if (beginBtn && await beginBtn.isVisible()) {
    await beginBtn.click()
    await pause(400)
  }
  const enterBtn = await page.$('button[data-act="enter"]')
  if (enterBtn && await enterBtn.isVisible()) {
    await enterBtn.click()
    await pause(800)
  }

  // Check version badge on HUD
  const verText = await page.evaluate(() => {
    return document.querySelector('.hud-version')?.textContent?.trim() || document.getElementById('app-version')?.textContent?.trim() || ''
  })
  console.log(`[${alias}] Version detected: "${verText}"`)

  // Enter Market
  await page.evaluate(() => {
    window.dispatchEvent(new CustomEvent('temple:enter-market'))
  })
  let worldNow = await page.evaluate(() => window.__game?.sceneManager?.world)
  if (worldNow !== 'market') {
    const marketBtn = await page.$('button[data-act="market-enter"]')
    if (marketBtn) {
      await page.evaluate(() => {
        const btn = document.querySelector('button[data-act="market-enter"]')
        btn?.click()
      })
    }
  }
  await page.waitForFunction(() => window.__game?.sceneManager?.world === 'market', { timeout: 20000 })
  await pause(900)

  // Confirm NO "建構中" modal
  const underConstructionModal = await page.evaluate(() => {
    const el = document.querySelector('.panel-wrap')
    return el && !el.hidden && el.textContent.includes('建構中')
  })
  console.log(`[${alias}] Under construction modal displayed? ${underConstructionModal}`)
  if (underConstructionModal) {
    throw new Error('Market is incorrectly showing "建構中"!')
  }

  // Open Ziwei Hall stall
  await page.evaluate(() => {
    window.dispatchEvent(new CustomEvent('market:interact', { detail: 'birth-chart-hall' }))
  })
  await page.waitForSelector('.ziwei-form', { timeout: 8000 })
  await pause(400)

  // Click preset "preset-yang-male"
  const presetBtn = await page.$('button[data-preset="preset-yang-male"]')
  if (!presetBtn) throw new Error('Preset button preset-yang-male not found!')
  await presetBtn.click()
  await pause(600)

  // Check that 12 palaces are rendered
  const palaceCount = await page.$$eval('.ziwei-palace', els => els.length)
  console.log(`[${alias}] Rendered palaces count: ${palaceCount}`)
  if (palaceCount !== 12) throw new Error(`Expected 12 palaces, got ${palaceCount}`)

  // Check palace stem & branch (e.g. 戊寅位)
  const stems = await page.$$eval('.ziwei-palace-stem', els => els.map(e => e.textContent.trim()))
  console.log(`[${alias}] Sample stems: ${stems.slice(0, 3).join(', ')}`)

  // Check mutagens badges (生年四化)
  const mutagenBadges = await page.$$eval('.ziwei-mutagen-pill', els => els.map(e => e.textContent.trim()))
  console.log(`[${alias}] Mutagen pills found: ${mutagenBadges.join(', ')}`)

  // Click on "命宮" palace
  const lifePalace = await page.$('.ziwei-palace.life')
  if (lifePalace) {
    await lifePalace.click()
    await pause(400)
  }

  // Verify palace detail card exists
  const hasDetailCard = await page.$('.ziwei-palace-detail-card') !== null
  console.log(`[${alias}] Palace detail card visible? ${hasDetailCard}`)

  // Verify transit panel exists and has tabs
  const hasTransitPanel = await page.$('.ziwei-transit-panel') !== null
  console.log(`[${alias}] Transit panel visible? ${hasTransitPanel}`)

  // Click "流月" tab
  const monthlyTab = await page.$('button[data-scope="monthly"]')
  if (monthlyTab) {
    await monthlyTab.click()
    await pause(300)
  }

  // Click "流日" tab
  const dailyTab = await page.$('button[data-scope="daily"]')
  if (dailyTab) {
    await dailyTab.click()
    await pause(300)
  }

  // Click "回到今天"
  const todayBtn = await page.$('button[data-act="ziwei-transit-today"]')
  if (todayBtn) {
    await todayBtn.click()
    await pause(300)
  }

  const screenshotPath = join(artifactDir, `ziwei_pro_${alias}_v37553.png`)
  await page.screenshot({ path: screenshotPath, fullPage: false })
  console.log(`[${alias}] Screenshot saved to ${screenshotPath}`)

  await browser.close()
  return { alias, verText, palaceCount, hasDetailCard, hasTransitPanel, screenshotPath }
}

async function run() {
  console.log('--- Starting Ziwei Pro Verification ---')
  const desktop = await verifyZiweiPro({ width: 1440, height: 900 }, 'desktop')
  const mobile = await verifyZiweiPro({ width: 390, height: 844 }, 'mobile')
  console.log('--- Verification Complete ---')
  console.log('Desktop result:', desktop)
  console.log('Mobile result:', mobile)
}

run().catch(err => {
  console.error('Test failed:', err)
  process.exit(1)
})
