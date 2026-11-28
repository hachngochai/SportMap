import {browserSessionCookies} from "./browser-session.mjs";
import {chromium,webkit,expect} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {writeV2VisualData} from './discovery-v2-visual-data.mjs';
export async function captureDiscoveryV2Baseline({origin,hostCookie,db}){
 const directory=fileURLToPath(new URL('../../../../.local/qa/discovery-v2/before/',import.meta.url));await mkdir(directory,{recursive:true});await writeV2VisualData(db,directory);const measured=[];
 for(const [engine,width]of [[chromium,1440],[webkit,390]]){
  const browser=await engine.launch();try{
   const context=await browser.newContext({baseURL:origin,viewport:{width,height:844}});await context.addCookies(browserSessionCookies(hostCookie,origin));
   const page=await context.newPage(),save=async name=>{await page.waitForLoadState('networkidle');await page.evaluate(()=>document.fonts.ready);await page.screenshot({path:directory+width+'-'+name+'.png'});};await page.goto('/');await expect(page.locator('main h1')).toBeVisible();await save('initial');
   measured.push({width,coreSkillEntryVisible:await page.getByRole('button',{name:/Trình độ/}).isVisible().catch(()=>false),mapEntryLabel:await page.getByRole('button',{name:'Toàn Việt Nam',exact:true}).textContent(),overflow:await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1)});
   const incoming=page.waitForResponse(r=>r.url().endsWith('/api/discovery/games')&&r.request().postDataJSON()?.sportId==='badminton');await page.getByRole('combobox',{name:'Lọc theo môn',exact:true}).selectOption('badminton');await incoming;await save('badminton');
   await page.getByRole('button',{name:'Bộ lọc',exact:true}).click();const dialog=page.getByRole('dialog',{name:'Bộ lọc',exact:true});await dialog.getByRole('checkbox',{name:'Thông tin theo môn',exact:true}).check();await dialog.getByRole('combobox',{name:'Hệ trình độ',exact:true}).selectOption('sportmap.badminton.community');await dialog.getByRole('combobox',{name:'Yêu cầu trình độ',exact:true}).selectOption('range');await page.screenshot({path:directory+width+'-skill.png'});
   await dialog.getByRole('button',{name:'Hủy',exact:true}).click();await page.getByRole('button',{name:'Toàn Việt Nam',exact:true}).click();await expect(dialog.getByRole('region',{name:'Bản đồ các sân trong kết quả',exact:true}).locator('../..')).toHaveAttribute('aria-busy','false',{timeout:25000});await save('map');
  }finally{await browser.close();}
 }
 await writeFile(directory+'measurements.json',JSON.stringify(measured,null,2));console.log('PASS V2 baseline: exact current AA local source, same fixture and 1440/390x844 viewports; real public map tiles; stable fixture manifest');
}
