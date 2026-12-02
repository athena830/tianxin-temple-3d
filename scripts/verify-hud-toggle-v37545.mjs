import { chromium } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'

const artifactDir = 'C:/Users/Aaron/.gemini/antigravity/brain/9deda20f-4636-408c-9db4-d0794dd2af98'
const BASE_URL = 'http://127.0.0.1:5173/'
const pause = (ms) => new Promise((r) => setTimeout(r, ms))

async function run() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true })
  const report = {}

  try {
    // 1. Mobile Verification (iPhone 14: 390x844)
    const mobileCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 2
    })
    const mobilePage = await mobileCtx.newPage()
    await mobilePage.goto(`${BASE_URL}?owner=1`, { waitUntil: 'domcontentloaded' })
    await mobilePage.waitForFunction(() => !!window.__game?.sceneManager, { timeout: 30000 })
    await pause(500)

    const beginBtn = mobilePage.locator('button[data-act="begin"]')
    if (await beginBtn.isVisible()) {
      await beginBtn.click()
      await pause(350)
    }
    const enterBtn = mobilePage.locator('button[data-act="enter"]')
    if (await enterBtn.isVisible()) {
      await enterBtn.click()
      await pause(800)
    }

    // 1.1 Collapsed state check
    const mobileCollapsedPath = path.join(artifactDir, 'hud_v37545_mobile390_collapsed.png')
    await mobilePage.screenshot({ path: mobileCollapsedPath })

    const collapsedMetrics = await mobilePage.evaluate(() => {
      const toggle = document.querySelector('.hud-menu-toggle')
      const buttons = document.querySelector('.hud-top .hud-buttons')
      const badge = document.querySelector('.hud-top .badge')
      const versionBadge = document.querySelector('.app-version-badge')
      const buttonsStyle = buttons ? window.getComputedStyle(buttons) : null
      const toggleStyle = toggle ? window.getComputedStyle(toggle) : null
      const versionStyle = versionBadge ? window.getComputedStyle(versionBadge) : null
      return {
        hasToggle: !!toggle,
        toggleVisible: toggleStyle?.display !== 'none',
        toggleText: toggle?.textContent?.trim(),
        buttonsVisible: buttonsStyle?.display !== 'none',
        versionBadgeHidden: versionStyle?.display === 'none',
        badgeTitle: badge?.querySelector('b')?.textContent?.trim()
      }
    })
    report.mobileCollapsed = collapsedMetrics

    // 1.2 Expanded state check: tap toggle button
    await mobilePage.click('.hud-menu-toggle')
    await pause(350)

    const mobileExpandedPath = path.join(artifactDir, 'hud_v37545_mobile390_expanded.png')
    await mobilePage.screenshot({ path: mobileExpandedPath })

    const expandedMetrics = await mobilePage.evaluate(() => {
      const toggle = document.querySelector('.hud-menu-toggle')
      const buttons = document.querySelector('.hud-top .hud-buttons')
      const chips = Array.from(buttons?.querySelectorAll('.chip:not([hidden])') || [])
      const chipTexts = chips.map(c => c.textContent.trim())
      const versionLabel = buttons?.querySelector('.hud-menu-version')
      const buttonsStyle = buttons ? window.getComputedStyle(buttons) : null
      const isExpanded = document.querySelector('.hud-top')?.classList.contains('is-menu-expanded')
      return {
        isExpanded,
        buttonsVisible: buttonsStyle?.display !== 'none',
        toggleText: toggle?.textContent?.trim(),
        chipCount: chips.length,
        chipTexts,
        hasVersionLabel: !!versionLabel,
        versionLabelText: versionLabel?.textContent?.trim()
      }
    })
    report.mobileExpanded = expandedMetrics

    // 1.3 Auto-collapse check: simulate joystick movement
    await mobilePage.evaluate(() => {
      window.dispatchEvent(new CustomEvent('touch:joystick-active'))
    })
    await pause(300)

    const autoCollapsedMetrics = await mobilePage.evaluate(() => {
      const isExpanded = document.querySelector('.hud-top')?.classList.contains('is-menu-expanded')
      const buttons = document.querySelector('.hud-top .hud-buttons')
      const buttonsStyle = buttons ? window.getComputedStyle(buttons) : null
      return {
        isExpanded,
        buttonsVisible: buttonsStyle?.display !== 'none'
      }
    })
    report.autoCollapsedOnJoystick = autoCollapsedMetrics

    // 1.4 Market scene mobile check: enter market
    const marketEntryBtn = mobilePage.locator('.hud-menu-toggle')
    await marketEntryBtn.click()
    await pause(300)
    await mobilePage.locator('button[data-act="market-enter"]').click()
    await mobilePage.waitForFunction(() => document.body.dataset.world === 'market', { timeout: 30000 })
    await pause(600)

    const mobileMarketCollapsedPath = path.join(artifactDir, 'hud_v37545_mobile390_market_collapsed.png')
    await mobilePage.screenshot({ path: mobileMarketCollapsedPath })

    // Expand market menu
    await mobilePage.click('.hud-menu-toggle')
    await pause(350)

    const mobileMarketExpandedPath = path.join(artifactDir, 'hud_v37545_mobile390_market_expanded.png')
    await mobilePage.screenshot({ path: mobileMarketExpandedPath })

    const marketMobileMetrics = await mobilePage.evaluate(() => {
      const title = document.querySelector('.hud-top [data-scene-title]')?.textContent?.trim()
      const templeBtn = document.querySelector('.hud-top [data-act="return-temple"]')
      const templeBtnStyle = templeBtn ? window.getComputedStyle(templeBtn) : null
      const isExpanded = document.querySelector('.hud-top')?.classList.contains('is-menu-expanded')
      return {
        sceneTitle: title,
        isExpanded,
        hasReturnTempleBtn: templeBtnStyle?.display !== 'none'
      }
    })
    report.marketMobile = marketMobileMetrics
    await mobileCtx.close()

    // 2. Desktop Verification (1440x900)
    const desktopCtx = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 1
    })
    const desktopPage = await desktopCtx.newPage()
    await desktopPage.goto(`${BASE_URL}?owner=1`, { waitUntil: 'domcontentloaded' })
    await desktopPage.waitForFunction(() => !!window.__game?.sceneManager, { timeout: 30000 })
    await pause(500)

    const dBeginBtn = desktopPage.locator('button[data-act="begin"]')
    if (await dBeginBtn.isVisible()) {
      await dBeginBtn.click()
      await pause(350)
    }
    const dEnterBtn = desktopPage.locator('button[data-act="enter"]')
    if (await dEnterBtn.isVisible()) {
      await dEnterBtn.click()
      await pause(800)
    }

    const desktop1440Path = path.join(artifactDir, 'hud_v37545_desktop1440.png')
    await desktopPage.screenshot({ path: desktop1440Path })

    const desktopMetrics = await desktopPage.evaluate(() => {
      const toggle = document.querySelector('.hud-menu-toggle')
      const toggleStyle = toggle ? window.getComputedStyle(toggle) : null
      const buttons = document.querySelector('.hud-top .hud-buttons')
      const buttonsStyle = buttons ? window.getComputedStyle(buttons) : null
      const versionBadge = document.querySelector('.app-version-badge')
      const versionStyle = versionBadge ? window.getComputedStyle(versionBadge) : null
      const hudTop = document.querySelector('.hud-top')
      const hudTopStyle = hudTop ? window.getComputedStyle(hudTop) : null
      return {
        toggleHiddenOnDesktop: toggleStyle?.display === 'none',
        buttonsAlwaysVisibleOnDesktop: buttonsStyle?.display !== 'none',
        versionBadgeVisibleOnDesktop: versionStyle?.display !== 'none',
        hudTopFlexDirection: hudTopStyle?.flexDirection,
        buttonsJustifyContent: buttonsStyle?.justifyContent
      }
    })
    report.desktop1440 = desktopMetrics
    await desktopCtx.close()

    fs.writeFileSync(path.join(artifactDir, 'hud_v37545_report.json'), JSON.stringify(report, null, 2))
    console.log('Verification completed successfully:')
    console.log(JSON.stringify(report, null, 2))
  } finally {
    await browser.close()
  }
}

run().catch(err => {
  console.error('Verification error:', err)
  process.exit(1)
})
