import {browserSessionCookies} from "./browser-session.mjs";
import { chromium, webkit, expect } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const evidence=fileURLToPath(new URL("../../../../.local/qa/scrollbar/",import.meta.url));
export async function checkScrollbarStability({origin,cookie,faults}) {
  await mkdir(evidence,{recursive:true});
  const measurements=[];
  for(const [engine,name] of [[chromium,'chromium-classic'],[webkit,'webkit']]) {
    const browser=await engine.launch(name==='chromium-classic'?{ignoreDefaultArgs:['--hide-scrollbars']}:{});
    try {
      for(const width of [1024,1280,1440,1920]) {
        const context=await browser.newContext({baseURL:origin,viewport:{width,height:900},reducedMotion:'reduce'});
        await context.addCookies(browserSessionCookies(cookie,origin));
        const page=await context.newPage();
        // This is the OS scrollbar environment for the probe, not application CSS.
        // Explicit width also makes Chromium's classic scrollbar measurable in CI.
        if(name==='chromium-classic') await page.addInitScript(()=>{
          document.addEventListener('DOMContentLoaded',()=>{const style=document.createElement('style');style.textContent='::-webkit-scrollbar{width:17px;height:17px}';document.head.append(style);},{once:true});
        });
        let release;
        faults.profileHold=new Promise(resolve=>{release=resolve;});
        await page.goto('/');await expect(page.locator('main h1')).toBeVisible();await page.evaluate(()=>document.fonts.ready);
        const baseline=await measure('explore');
        if(name==='chromium-classic') expect(width-baseline.bodyWidth).toBeGreaterThan(0);
        const nav=page.getByRole('navigation',{name:'Điều hướng chính',exact:true});
        try {
          await nav.getByRole('link',{name:'Bạn chơi',exact:true}).click();
          await expect(page.getByRole('region',{name:'Đang tải trang…',exact:true})).toBeVisible();
          await sameWidth('skeleton');
        } finally {release();delete faults.profileHold;}
        await expect(page.locator('main h1')).toHaveText('Tìm bạn chơi');
        for(let round=0;round<3;round++) {
          for(let index=0;index<3;index++) {await page.getByRole('tab').nth(index).click();await sameWidth('players-tab-'+index);}
          for(const [label,heading] of [['Hoạt động','Kèo của tôi'],['Hộp thư','Thông báo'],['Khám phá','Tìm kèo quanh nơi bạn muốn chơi']]) {
            await nav.getByRole('link',{name:label,exact:true}).click();await expect(page.locator('main h1')).toHaveText(heading);await sameWidth(label);
          }
          if(round<2){await nav.getByRole('link',{name:'Bạn chơi',exact:true}).click();await expect(page.locator('main h1')).toHaveText('Tìm bạn chơi');}
        }
        await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
        expect(await page.evaluate(()=>scrollY)).toBeGreaterThan(0);
        expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
        await context.close();
        console.log(`Scrollbar stability passed: ${name} ${width}px; skeleton, short/long tabs, repeated navigation`);

        async function measure(phase) {
          const result=await page.evaluate(()=>({bodyWidth:document.body.getBoundingClientRect().width,headerX:document.querySelector('.site-header-inner').getBoundingClientRect().x,navX:document.querySelector('.primary-nav').getBoundingClientRect().x,navWidth:document.querySelector('.primary-nav').getBoundingClientRect().width,scrollHeight:document.documentElement.scrollHeight}));
          measurements.push({engine:name,width,phase,...result});return result;
        }
        async function sameWidth(phase) {
          const current=await measure(phase);
          for(const key of ['bodyWidth','headerX','navX','navWidth']) expect(Math.abs(current[key]-baseline[key]),phase+' '+key).toBeLessThan(1);
        }
      }
    } finally {await browser.close();}
  }
  await writeFile(evidence+'measurements.json',JSON.stringify(measurements,null,2));
}
