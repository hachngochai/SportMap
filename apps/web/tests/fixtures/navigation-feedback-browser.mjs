import { chromium, webkit, devices, expect } from "@playwright/test";
import { productVi } from "../../src/i18n/product-vi.ts";
import {aaVi} from "../../src/i18n/aa-vi.ts";
import {browserSessionCookies} from "./browser-session.mjs";

export async function checkNavigationFeedback({origin,cookie,faults}) {
  for(const [engine,device] of [[chromium,'Desktop Chrome'],[chromium,'Pixel 7'],[webkit,'iPhone 13']]) {
    const browser=await engine.launch();let release;
    try {
      const context=await browser.newContext({...devices[device],baseURL:origin,reducedMotion:'reduce'});
      await context.addCookies(browserSessionCookies(cookie,origin));
      const page=await context.newPage();
      faults.profileHold=new Promise(resolve=>{release=resolve;});
      await page.goto('/');
      const nav=page.getByRole('navigation',{name:productVi.navigation,exact:true});
      const players=nav.getByRole('link',{name:productVi.sections.players,exact:true});
      const explore=nav.getByRole('link',{name:productVi.sections.explore,exact:true});
      await (device === "Desktop Chrome" ? players.click() : players.tap());
      await expect(players).toHaveAttribute('aria-current','location');
      await expect(page.getByRole('main',{name:productVi.loadingPage,exact:true})).toBeVisible();
      release();delete faults.profileHold;
      await expect(page.getByRole('heading',{name:'Tìm bạn chơi',exact:true})).toBeVisible();
      for(let i=0;i<3;i++){
        await (device === "Desktop Chrome" ? explore.click() : explore.tap());await expect(explore).toHaveAttribute('aria-current','location');
        await expect(page.getByRole('heading',{name:aaVi.discover,exact:true})).toBeVisible();
        await (device === "Desktop Chrome" ? players.click() : players.tap());await expect(players).toHaveAttribute('aria-current','location');
        await expect(page.getByRole('heading',{name:'Tìm bạn chơi',exact:true})).toBeVisible();
      }
      await expect(page.locator('.route-enter')).toHaveCount(1);
      await expect(page.locator('.route-enter')).toHaveCSS('animation-name','none');

      await page.setViewportSize({width:320,height:740});
      for(const section of ['players','activity','inbox']) {
        const link=nav.getByRole('link',{name:productVi.sections[section],exact:true});
        await (device === 'Desktop Chrome' ? link.click() : link.tap());
        const count=section==='players'?2:3;
        await expect(page.getByRole('tab')).toHaveCount(count);
        await expect(page.locator('.refresh-button')).toBeVisible();
        await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
        const tabs=page.getByRole('tab');
        for(let index=0;index<count;index++) {
          await (device === 'Desktop Chrome' ? tabs.nth(index).click() : tabs.nth(index).tap());
          await expect(tabs.nth(index)).toHaveAttribute('aria-selected','true');
          await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
        }
      }
      await (device === "Desktop Chrome" ? explore.click() : explore.tap());
      await expect(page.getByRole('heading',{name:aaVi.discover,exact:true})).toBeVisible();
      const card=page.locator('.list-card').filter({has:page.locator('h3 a')}).first();
      const href=await card.locator('h3 a').getAttribute('href');
      await page.mouse.move(2,120); await page.mouse.down(); await page.mouse.up();
      await card.evaluate(element => element.scrollIntoView({block:'center'}));
      const venue=await card.locator('.card-venue').boundingBox();
      await (device === 'Desktop Chrome' ? page.mouse.click(venue.x+venue.width/2,venue.y+venue.height/2) : page.touchscreen.tap(venue.x+venue.width/2,venue.y+venue.height/2));
      await expect(page).toHaveURL(href);
      await (device === "Desktop Chrome" ? explore.click() : explore.tap());
      console.log('Navigation feedback passed: '+device+'; immediate active, slow-RPC skeleton, repeated navigation, reduced motion');
    } finally {release?.();delete faults.profileHold;await browser.close();}
  }
}
