import { chromium } from 'playwright'

async function run() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true })
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  console.log('Navigating to http://127.0.0.1:5173/ ...')
  await page.goto('http://127.0.0.1:5173/')
  await page.waitForFunction(() => !!window.__game?.sceneManager, { timeout: 30000 })

  const beginBtn = await page.$('button[data-act="begin"]')
  if (beginBtn && await beginBtn.isVisible()) {
    await beginBtn.click()
    await new Promise(r => setTimeout(r, 600))
  }
  const enterBtn = await page.$('button[data-act="enter"]')
  if (enterBtn && await enterBtn.isVisible()) {
    await enterBtn.click()
    await new Promise(r => setTimeout(r, 1200))
  }

  const marketChip = await page.$('button[data-act="market-enter"]')
  console.log('Market chip text:', await marketChip.textContent())
  await marketChip.click()

  await page.waitForFunction(() => window.__game?.sceneManager?.world === 'market', { timeout: 15000 })
  console.log('SUCCESS: Entered market! Current world:', await page.evaluate(() => window.__game?.sceneManager?.world))

  const underConstructionVisible = await page.evaluate(() => {
    const wrap = document.querySelector('.panel-wrap')
    return wrap && !wrap.hidden && wrap.innerText.includes('建構中')
  })
  console.log('Under construction shown:', underConstructionVisible)

  await browser.close()
}

run().catch(e => {
  console.error(e)
  process.exit(1)
})
