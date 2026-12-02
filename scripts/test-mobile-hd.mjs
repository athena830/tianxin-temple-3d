import { chromium } from 'playwright'

async function pause(ms) {
  return new Promise(r => setTimeout(r, ms))
}

async function run() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true })
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } })

  page.on('console', msg => console.log('[mobile console]', msg.type(), msg.text()))
  page.on('pageerror', err => console.error('[mobile pageerror]', err))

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

  // Open menu if collapsed on mobile, or trigger market enter
  const menuToggle = await page.$('.hud-menu-toggle')
  if (menuToggle && await menuToggle.isVisible()) {
    await menuToggle.click()
    await pause(300)
  }
  const marketBtn = await page.$('button[data-act="market-enter"]')
  if (marketBtn && await marketBtn.isVisible()) {
    await marketBtn.click()
  } else {
    await page.evaluate(() => window.dispatchEvent(new CustomEvent('temple:enter-market')))
  }
  await page.waitForFunction(() => window.__game?.sceneManager?.world === 'market', { timeout: 20000 })
  await pause(1000)

  await page.evaluate(() => {
    window.dispatchEvent(new CustomEvent('market:interact', { detail: 'human-design-hall' }))
  })
  await page.waitForSelector('.hd-form', { timeout: 8000 })
  await pause(500)

  console.log('Form found, submitting...')
  await page.click('.hd-form button[type="submit"]')
  await pause(1000)

  const state = await page.evaluate(() => {
    const errorEl = document.querySelector('.ziwei-error')
    const guide = document.querySelector('.ro-hd-guide-section')
    const channels = document.querySelectorAll('.ro-hd-channel-card')
    const hanging = document.querySelector('.ro-hd-hanging-section')
    const centers = document.querySelector('.ro-hd-centers-details')
    const grid = document.querySelector('.ro-hd-cards-grid')
    const bodyHtml = document.querySelector('.ro-dialog-body')?.innerHTML?.slice(0, 300)

    return {
      error: errorEl?.textContent?.trim() || null,
      hasGuide: !!guide,
      channelsCount: channels.length,
      hasHanging: !!hanging,
      hasCenters: !!centers,
      hasGrid: !!grid,
      bodyHtml,
    }
  })

  console.log('Mobile Result State:', JSON.stringify(state, null, 2))
  await page.screenshot({ path: 'C:/Users/Aaron/.gemini/antigravity/brain/9deda20f-4636-408c-9db4-d0794dd2af98/mobile_debug.png' })
  console.log('Saved mobile_debug.png')

  await browser.close()
}

run().catch(err => {
  console.error('Mobile test failed:', err)
  process.exit(1)
})
