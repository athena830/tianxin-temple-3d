import { chromium } from 'playwright'

async function run() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true })
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })

  console.log('Navigating to http://localhost:5173/ ...')
  await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' })

  // Wait for loading screen and click enter
  const enterBtn = page.locator('button[data-act="enter"], button:has-text("進入廟宇"), button:has-text("開始參拜"), button:has-text("踏入玉皇宮")')
  if (await enterBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
    await enterBtn.first().click()
  }

  await page.waitForTimeout(1000)

  // Verify version badge
  const verBadge = await page.locator('.hud-version, [data-version], text="VER 3.75.52"').first().textContent().catch(() => '')
  console.log('Version badge text:', verBadge)

  // Check if "進入市集" button exists on HUD
  const marketBtn = page.locator('button[data-act="market-enter"]')
  console.log('Market button visible:', await marketBtn.isVisible())
  if (await marketBtn.isVisible()) {
    await marketBtn.click()
    console.log('Clicked 進入市集 button')
  }

  // Wait for transition to market
  await page.waitForTimeout(2500)

  // Check if any "建構中" modal popped up
  const underConstruction = page.locator('text="建構中"')
  const isUnderConstruction = await underConstruction.isVisible().catch(() => false)
  console.log('Is "建構中" modal showing?:', isUnderConstruction)

  // Check market HUD / title
  const marketTitle = await page.locator('.venue-chip, [data-market-dialog-title], .ro-dialog-bar').allTextContents()
  console.log('Market elements visible:', marketTitle)

  // Take screenshot of Market in 3.75.52
  const screenshotPath = 'C:/Users/Aaron/.gemini/antigravity/brain/9deda20f-4636-408c-9db4-d0794dd2af98/market_entered_v37552.png'
  await page.screenshot({ path: screenshotPath })
  console.log('Saved screenshot to:', screenshotPath)

  await browser.close()
}

run().catch(err => {
  console.error(err)
  process.exit(1)
})
