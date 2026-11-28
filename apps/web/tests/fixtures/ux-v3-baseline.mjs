import {browserSessionCookies} from "./browser-session.mjs";
import {chromium,webkit,expect} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';

export async function captureV3Baseline({origin,hostCookie}){
 const folder=fileURLToPath(new URL('../../../../.local/qa/ux-v3/before/',import.meta.url));await mkdir(folder,{recursive:true});const report=[];
 for(const engine of [chromium,webkit]){
  const browser=await engine.launch();try{
   const context=await browser.newContext({baseURL:origin,viewport:{width:390,height:844},isMobile:true,hasTouch:true});
   await context.addCookies(browserSessionCookies(hostCookie,origin));
   await context.tracing.start({screenshots:true,snapshots:true,sources:true});const page=await context.newPage(),errors=[];
   page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});page.on('pageerror',e=>errors.push(e.message));
   await page.goto('/account/edit');await expect(page.locator('#player-profile-form')).toBeVisible();await page.screenshot({path:folder+engine.name()+'-profile.png',fullPage:true});
   await page.getByRole('button',{name:'Lưu hồ sơ',exact:true}).tap();
   report.push({engine:engine.name(),viewport:'390x844',isMobile:true,hasTouch:true,case:'new-profile-empty-save',errors:[...errors],invalid:await page.locator('input:invalid,select:invalid').evaluateAll(xs=>xs.map(x=>({name:x.name,visible:x.getClientRects().length>0}))),alerts:await page.getByRole('alert').allTextContents()});
   await page.goto('/');await expect(page.locator('main h1')).toBeVisible();await page.screenshot({path:folder+engine.name()+'-discovery.png'});
   await page.evaluate(()=>{window.v3Events=[];for(const type of ['pointerdown','focusout','pointerup','click'])document.addEventListener(type,e=>{if(e.target.closest?.('details'))window.v3Events.push({type,target:e.target.textContent.slice(0,60),related:e.relatedTarget?.tagName??null,open:e.target.closest('details').open});},true);});
   await page.locator('header details summary').tap();await expect(page.locator('header details')).toHaveAttribute('open','');await page.screenshot({path:folder+engine.name()+'-menu.png'});
   await page.locator('header details a[href="/settings"]').tap();await page.waitForTimeout(600);
   report.push({engine:engine.name(),case:'menu-settings-touch',url:new URL(page.url()).pathname,events:await page.evaluate(()=>window.v3Events??[])});
   await context.tracing.stop({path:folder+engine.name()+'-trace.zip'});await context.close();
  }finally{await browser.close();}
 }
 await writeFile(folder+'results.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}
