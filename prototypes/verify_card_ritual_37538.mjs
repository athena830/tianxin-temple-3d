import { chromium } from 'playwright'
import { strict as assert } from 'node:assert'
import { rename } from 'node:fs/promises'
const browser = await chromium.launch({ channel:'msedge', headless:true })
const out = 'prototypes/card-ritual-37538'
await (await import('node:fs/promises')).mkdir(out,{recursive:true})
try {
  for (const [name,viewport,reducedMotion] of [['desktop',{width:1200,height:900},'no-preference'],['mobile',{width:390,height:844},'no-preference'],['reduced',{width:390,height:844},'reduce']]) {
    const context=await browser.newContext({viewport,reducedMotion,...(name==='desktop'?{recordVideo:{dir:out,size:viewport}}:{})})
    const page=await context.newPage()
    await page.goto('http://127.0.0.1:5233/?owner=1',{waitUntil:'domcontentloaded',timeout:90000})
    await page.locator('[data-act=begin]').click({timeout:90000})
    await page.locator('[data-act=enter]').click()
    await page.waitForFunction(()=>!!window.__game?.ui,null,{timeout:90000})
    await page.evaluate(()=>window.__game.ui.openMarketPanel('card-house'))
    const button=page.locator('[data-act=card-draw-spread]')
    await button.waitFor({state:'visible'})
    await button.click()
    if (name !== 'reduced') {
      const overlay=page.locator('.card-ritual-overlay')
      await overlay.waitFor({state:'visible'})
      assert.equal(await button.isDisabled(),true)
      const transform1=await page.locator('.card-ritual-orbit').evaluate(el=>getComputedStyle(el).transform)
      await page.waitForTimeout(400)
      const transform2=await page.locator('.card-ritual-orbit').evaluate(el=>getComputedStyle(el).transform)
      assert.notEqual(transform1,transform2,'orbit must move')
      await page.screenshot({path:`${out}/${name}-drawing.png`})
      await overlay.waitFor({state:'hidden',timeout:10000})
    } else assert.equal(await page.locator('.card-ritual-overlay').count(),0)
    assert.equal(await page.locator('.card-house-orb-stage.is-revealed').count(),1)
    await page.screenshot({path:`${out}/${name}-result.png`})
    if(name==='desktop') {
      await button.click(); await page.locator('.card-ritual-overlay').waitFor({state:'visible'})
      await page.locator('.card-house-close-btn').click()
      assert.equal(await page.locator('.market-panel-wrap').isHidden(),true)
      await page.waitForTimeout(3500)
      await page.evaluate(()=>window.__game.ui.openMarketPanel('card-house'))
      assert.equal(await page.locator('.card-ritual-overlay').count(),0)
      assert.equal(await page.locator('[data-act=card-draw-spread]').isDisabled(),false)
    }
    const video=page.video()
    await context.close()
    if(video) { const path=await video.path(); await rename(path,`${out}/desktop-animation-final.webm`) }
    console.log(`${name}: pass`)
  }
} finally { await browser.close() }
