import { chromium } from 'playwright'
import { join } from 'node:path'

const artifactDir = 'C:/Users/Aaron/.gemini/antigravity/brain/9deda20f-4636-408c-9db4-d0794dd2af98'

async function pause(ms) {
  return new Promise(r => setTimeout(r, ms))
}

async function enterMarketAndOpenHD(page, alias) {
  await page.goto('http://127.0.0.1:5173/', { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => !!window.__game?.sceneManager, { timeout: 30000 })
  await pause(700)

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
    return document.querySelector('.hud-version')?.textContent?.trim() || ''
  })

  // Enter Market via direct event or button
  await page.evaluate(() => {
    window.dispatchEvent(new CustomEvent('temple:enter-market'))
  })
  const worldNow = await page.evaluate(() => window.__game?.sceneManager?.world)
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

  // Open Human Design stall
  await page.evaluate(() => {
    window.dispatchEvent(new CustomEvent('market:interact', { detail: 'human-design-hall' }))
  })
  await page.waitForSelector('.hd-form', { timeout: 8000 })
  await pause(300)

  // Fill and submit birth info
  await page.fill('.hd-form input[name="alias"]', alias)
  await page.evaluate(() => {
    const form = document.querySelector('.hd-form')
    if (form) form.requestSubmit()
  })
  await page.waitForSelector('.ro-hd-guide-section', { state: 'attached', timeout: 15000 })
  await pause(600)

  return { verText, underConstructionModal }
}

async function run() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true })

  // 1. Desktop Test (1440x900)
  console.log('--- Desktop Test (1440x900) ---')
  const desktopCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const desktopPage = await desktopCtx.newPage()
  const dRes = await enterMarketAndOpenHD(desktopPage, '天心訪客')
  console.log('HUD Version displayed:', dRes.verText)
  console.log('Under construction modal present?:', dRes.underConstructionModal)

  // Verify dynamic interpretation elements
  const dReadings = await desktopPage.evaluate(() => {
    const guide = document.querySelector('.ro-hd-guide-section')
    const channels = document.querySelectorAll('.ro-hd-channel-card')
    const emptyChannel = document.querySelector('.ro-hd-empty-channels')
    const hanging = document.querySelector('.ro-hd-hanging-section')
    const centers = document.querySelector('.ro-hd-centers-details')

    return {
      hasGuide: !!guide,
      guideTitle: guide?.querySelector('h3')?.textContent?.trim() || '',
      channelCount: channels.length,
      hasEmptyChannelState: !!emptyChannel,
      hasHangingSection: !!hanging,
      hangingTitle: hanging?.querySelector('h3')?.textContent?.trim() || '',
      hasCentersDetails: !!centers,
    }
  })
  console.log('Desktop HD Readings Verification:', JSON.stringify(dReadings, null, 2))
  await desktopPage.screenshot({ path: join(artifactDir, 'v37552_human_design_reading_desktop.png') })
  console.log('Saved v37552_human_design_reading_desktop.png')
  await desktopCtx.close()

  // 2. Mobile Test (390x844)
  console.log('--- Mobile Test (390x844) ---')
  const mobileCtx = await browser.newContext({ viewport: { width: 390, height: 844 } })
  const mobilePage = await mobileCtx.newPage()
  const mRes = await enterMarketAndOpenHD(mobilePage, '手機旅人')
  console.log('Mobile Under construction modal present?:', mRes.underConstructionModal)

  const mReadings = await mobilePage.evaluate(() => {
    const guide = document.querySelector('.ro-hd-guide-section')
    const channels = document.querySelectorAll('.ro-hd-channel-card')
    const hanging = document.querySelector('.ro-hd-hanging-section')
    const centers = document.querySelector('.ro-hd-centers-details')

    return {
      hasGuide: !!guide,
      guideTitle: guide?.querySelector('h3')?.textContent?.trim() || '',
      channelCount: channels.length,
      hasHangingSection: !!hanging,
      hangingTitle: hanging?.querySelector('h3')?.textContent?.trim() || '',
      hasCentersDetails: !!centers,
    }
  })
  console.log('Mobile HD Readings Verification:', JSON.stringify(mReadings, null, 2))
  await mobilePage.locator('.ro-hd-guide-section').scrollIntoViewIfNeeded()
  await pause(300)
  await mobilePage.screenshot({ path: join(artifactDir, 'v37552_human_design_reading_mobile.png') })
  console.log('Saved v37552_human_design_reading_mobile.png')
  await mobileCtx.close()

  await browser.close()
  console.log('All verifications finished successfully!')
}

run().catch(err => {
  console.error('Verification failed:', err)
  process.exit(1)
})
