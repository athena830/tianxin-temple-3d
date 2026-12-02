import { chromium } from 'playwright'
import { join } from 'node:path'

const artifactDir = 'C:/Users/Aaron/.gemini/antigravity/brain/9deda20f-4636-408c-9db4-d0794dd2af98'

async function pause(ms) {
  return new Promise(r => setTimeout(r, ms))
}

async function verifyHdWiki(viewport, alias) {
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

  // Version Check
  const verText = await page.evaluate(() => {
    return document.querySelector('.hud-version')?.textContent?.trim() || document.getElementById('app-version')?.textContent?.trim() || ''
  })
  console.log(`[${alias}] Version detected: "${verText}"`)

  // Enter Market
  await page.evaluate(() => {
    window.__game?.sceneManager?.enterMarket()
  })
  await page.waitForFunction(() => window.__game?.sceneManager?.world === 'market', { timeout: 20000 })
  await pause(900)

  // Open Human Design stall
  await page.evaluate(() => {
    window.dispatchEvent(new CustomEvent('market:interact', { detail: 'human-design-hall' }))
  })
  await page.waitForSelector('.hd-nav-tabs', { timeout: 8000 })
  await pause(400)

  // 1. Switch to Encyclopedia tab
  console.log(`[${alias}] Switching to Human Design Encyclopedia tab...`)
  const wikiTab = await page.$('button[data-act="hd-tab"][data-tab="wiki"]')
  if (!wikiTab) throw new Error('Wiki tab button not found!')
  await wikiTab.click()
  await pause(500)

  // Check initial full wiki items count (should be 36 + 64 + 9 + 12 = 121)
  const initialCount = await page.$$eval('.hd-wiki-card', els => els.length)
  console.log(`[${alias}] Initial wiki cards count: ${initialCount}`)
  if (initialCount < 100) throw new Error(`Expected > 100 wiki cards, got ${initialCount}`)

  // 2. Test Category Filters
  console.log(`[${alias}] Testing category filters...`)
  const channelCatBtn = await page.$('button[data-act="hd-wiki-cat"][data-cat="channel"]')
  await channelCatBtn.click()
  await pause(300)
  const channelCount = await page.$$eval('.hd-wiki-card', els => els.length)
  console.log(`[${alias}] Channel category cards count: ${channelCount} (expect 36)`)
  if (channelCount !== 36) throw new Error(`Expected 36 channels, got ${channelCount}`)

  const gateCatBtn = await page.$('button[data-act="hd-wiki-cat"][data-cat="gate"]')
  await gateCatBtn.click()
  await pause(300)
  const gateCount = await page.$$eval('.hd-wiki-card', els => els.length)
  console.log(`[${alias}] Gate category cards count: ${gateCount} (expect 64)`)
  if (gateCount !== 64) throw new Error(`Expected 64 gates, got ${gateCount}`)

  const centerCatBtn = await page.$('button[data-act="hd-wiki-cat"][data-cat="center"]')
  await centerCatBtn.click()
  await pause(300)
  const centerCount = await page.$$eval('.hd-wiki-card', els => els.length)
  console.log(`[${alias}] Center category cards count: ${centerCount} (expect 9)`)
  if (centerCount !== 9) throw new Error(`Expected 9 centers, got ${centerCount}`)

  // 3. Test Search Box with query "61-24"
  console.log(`[${alias}] Testing search for "61-24"...`)
  await page.click('button[data-act="hd-wiki-cat"][data-cat="all"]')
  await pause(200)
  await page.fill('.hd-wiki-search-input', '61-24')
  await pause(400)
  const searchResultsCount = await page.$$eval('.hd-wiki-card', els => els.length)
  console.log(`[${alias}] Search "61-24" results count: ${searchResultsCount}`)
  if (searchResultsCount === 0) throw new Error('Search for 61-24 returned 0 results!')

  // Capture search screenshot on desktop
  if (alias === 'desktop') {
    const searchPic = join(artifactDir, 'hd_wiki_search_v37554.png')
    await page.screenshot({ path: searchPic })
    console.log(`Saved search screenshot: ${searchPic}`)
  }

  // Clear search
  await page.fill('.hd-wiki-search-input', '')
  await page.evaluate(() => {
    const inp = document.querySelector('.hd-wiki-search-input')
    inp.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await pause(300)

  // 4. Test Personal Chart calculation and linkage
  console.log(`[${alias}] Switching back to personal chart and generating...`)
  await page.click('button[data-act="hd-tab"][data-tab="chart"]')
  await pause(400)
  await page.click('.hd-form button[type="submit"]')
  await page.waitForSelector('.ro-hd-result', { timeout: 10000 })
  await pause(600)

  // Jump to wiki from a channel card in personal results
  const firstJumpBtn = await page.$('.hd-wiki-jump-link')
  if (firstJumpBtn) {
    console.log(`[${alias}] Clicking channel jump link into wiki...`)
    await firstJumpBtn.click()
    await pause(500)
  } else {
    await page.click('button[data-act="hd-tab"][data-tab="wiki"]')
    await pause(400)
  }

  // Verify Personal Banner is displayed
  const hasPersonalBanner = await page.$('.hd-wiki-personal-banner') !== null
  console.log(`[${alias}] Personal banner visible in wiki? ${hasPersonalBanner}`)
  if (!hasPersonalBanner) throw new Error('Expected personal banner in wiki after chart calculation!')

  // Test "只看我的個人盤面" toggle
  console.log(`[${alias}] Toggling "只看我的個人盤面"...`)
  await page.click('button[data-act="hd-wiki-only-personal"]')
  await pause(400)
  const personalFilteredCount = await page.$$eval('.hd-wiki-card', els => els.length)
  console.log(`[${alias}] Personal filtered cards count: ${personalFilteredCount}`)

  // Capture overall screenshot
  const screenshotPath = join(artifactDir, `hd_wiki_${alias}_v37554.png`)
  await page.screenshot({ path: screenshotPath })
  console.log(`[${alias}] Screenshot saved to ${screenshotPath}`)

  await browser.close()
  return { alias, verText, initialCount, channelCount, gateCount, centerCount, hasPersonalBanner, personalFilteredCount, screenshotPath }
}

async function run() {
  console.log('--- Starting Human Design Knowledge Base & Wiki Verification ---')
  const desktop = await verifyHdWiki({ width: 1440, height: 900 }, 'desktop')
  const mobile = await verifyHdWiki({ width: 390, height: 844 }, 'mobile')
  console.log('--- Verification Complete ---')
  console.log('Desktop result:', desktop)
  console.log('Mobile result:', mobile)
}

run().catch(err => {
  console.error('Test failed:', err)
  process.exit(1)
})
