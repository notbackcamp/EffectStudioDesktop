// Browser regression for the actual desktop panel. Optional:
// PANEL_TEST_URL=http://127.0.0.1:3000/panel.html HUD_PLAYWRIGHT_MODULE=... node tests/panel-card-layout.browser.mjs
// Start isolated panel backend with mounted assets and generated panel-data before running.
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

export function heroCardGeometry() {
  const rect=(n)=>n.getBoundingClientRect();
  return [...document.querySelectorAll('.cards:not(.global) > .card')].flatMap(card=>{
    const pic=card.querySelector(':scope > button:first-child > .pic');
    const info=card.querySelector(':scope > button:first-child > .info');
    if(!pic||!info) return [];
    const c=rect(card), p=rect(pic), i=rect(info);
    const fx=[...card.querySelectorAll(':scope > .fx')];
    return [{title:info.innerText, top:c.top, cardHeight:c.height, width:p.width, height:p.height,
      topGap:p.top-c.top, titleOffset:i.top-c.top, titleGap:i.top-p.bottom, footerCount:fx.length,
      footerBottomGap:fx.length ? c.bottom-rect(fx.at(-1)).bottom : null}];
  });
}
export function assertCardGeometry(cards, width) {
  const msg=JSON.stringify({width,cards});
  assert(cards.length>=3,msg);
  assert(new Set(cards.map(c=>c.footerCount)).size>=2,msg);
  assert(cards.some(c=>c.footerCount===2),msg);
  for(const c of cards) {
    assert(Math.abs(c.topGap-1)<0.6,msg);
    assert(Math.abs(c.titleGap)<0.6,msg);
    assert(Math.abs(c.height-c.width*9/16)<1,msg);
    if(c.footerCount) assert(Math.abs(c.footerBottomGap-1)<0.6,msg);
    for(const peer of cards.filter(b=>Math.abs(b.top-c.top)<0.6)) {
      assert(Math.abs(peer.height-c.height)<1,msg);
      assert(Math.abs(peer.titleOffset-c.titleOffset)<1,msg);
    }
  }
}
if(process.argv[1] && path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  assert(process.env.PANEL_TEST_URL,'Run against an isolated populated desktop panel via PANEL_TEST_URL');
  const {chromium}=await import(process.env.HUD_PLAYWRIGHT_MODULE||'playwright');
  const browser=await chromium.launch({headless:true, executablePath:process.env.CHROMIUM_EXECUTABLE});
  try {
    const page=await browser.newPage({reducedMotion:'reduce'});
    await page.addInitScript(()=> {
      localStorage.setItem('effect.desktop.1',JSON.stringify({page:'hero',id:'juggernaut',
      gear:{juggernaut:{weapon:{itemId:'game-27486',kineticGemId:'kinetic-3',effectId:'frostbloom'}}},
      globals:{},extras:{},defaultsVersion:1}));
      localStorage.setItem('editorLang','en');
    });
    await page.goto(process.env.PANEL_TEST_URL);
    await page.locator('[data-kinetic-slot="weapon"]').waitFor();
    for(const width of [760,1150,1600]) {
      await page.setViewportSize({width,height:900});
      const cards=await page.evaluate(heroCardGeometry);
      assertCardGeometry(cards,width);
    }
    console.log('Mixed-footer card layout passed at 760, 1150 and 1600px');
  } finally {await browser.close();}
}
