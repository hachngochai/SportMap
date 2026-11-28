import {browserSessionCookies} from "./browser-session.mjs";
import {chromium,webkit,devices,expect} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {discoveryV2Vi as v2} from '../../src/i18n/discovery-v2-vi.ts';
import {aaVi as copy} from '../../src/i18n/aa-vi.ts';
import {vi} from '../../src/i18n/vi.ts';
import {areaControls} from './discovery-controls.mjs';
const evidence=fileURLToPath(new URL('../../../../.local/qa/aa/after/',import.meta.url));
const sizes=[360,390,768,1024,1440];

export async function checkAAResponsive({origin,hostCookie}){
 await mkdir(evidence,{recursive:true});const measurements=[],failures=[];
 for(const [engine,name]of [[chromium,'chromium'],[webkit,'webkit']]){
  const browser=await engine.launch();
  try{
   for(const width of sizes)for(const theme of ['light','dark']){
    const context=await browser.newContext({...(width<768?devices[name==='webkit'?'iPhone 13':'Pixel 7']:{}),viewport:{width,height:900},baseURL:origin,reducedMotion:'reduce',colorScheme:theme});
    await context.addCookies([...browserSessionCookies(hostCookie,origin),{name:'sportmap-theme',value:theme,url:origin}]);
    const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
    for(const route of ['/','/players','/account','/account/edit','/my-games','/notifications','/games/new']){
     await page.goto(route);await expect(page.locator('main:not([aria-busy="true"]):visible h1')).toBeVisible();await expect(page.locator('.route-skeleton:visible')).toHaveCount(0);await page.evaluate(()=>document.fonts.ready);
     // Let same-origin prefetch settle before forcing another whole-document load;
     // WebKit reports canceled old-document RSC fetches as access-control errors.
     await page.waitForLoadState('networkidle');
     const measurement=await page.evaluate(()=>{
      const h1=[...document.querySelectorAll('main h1')].find(el=>el.getClientRects().length>0).getBoundingClientRect(),brand=document.querySelector('.site-header-inner > a').getBoundingClientRect(),header=document.querySelector('body > header').getBoundingClientRect();
      return {width:document.documentElement.clientWidth,scrollWidth:document.documentElement.scrollWidth,titleX:h1.x,titleY:h1.y,brandX:brand.x,headerHeight:header.height,controls:document.querySelectorAll('main button,main a,main input:not([type="hidden"]),main select').length};
     });measurements.push({engine:name,width,theme,route,...measurement});
     if(measurement.scrollWidth>measurement.width+1)failures.push({engine:name,width,theme,route,reason:'horizontal overflow',measurement});
     if(Math.abs(measurement.titleX-measurement.brandX)>2)failures.push({engine:name,width,theme,route,reason:'header/content alignment',measurement});
     await expect(page.getByRole('navigation',{name:'Điều hướng chính',exact:true}).getByRole('link')).toHaveCount(4);
     if(['/','/players','/my-games','/notifications'].includes(route))await expect(page.getByRole('button',{name:'Làm mới',exact:true})).toHaveCount(1);
     if((width===390||width===1440)&&['/','/account'].includes(route)&&theme==='light'){
      const prefix=`${name}-${width}-${route==='/'?'discover':'profile'}`;
      await page.screenshot({path:evidence+prefix+'.png',fullPage:true});
      await page.screenshot({path:evidence+prefix+'-viewport.png'});
     }
     if(name==='chromium'&&width===1440&&theme==='dark'&&route==='/')await page.screenshot({path:evidence+'chromium-1440-discover-dark.png'});
    }
    await page.goto('/');const opener=page.getByRole('button',{name:new RegExp("^"+v2.time)});await opener.click();const dialog=page.getByRole('dialog',{name:new RegExp("^"+v2.time)});await expect(dialog).toBeVisible();
    for(let n=0;n<24;n++){await page.keyboard.press('Tab');expect(await dialog.evaluate(el=>el.contains(document.activeElement))).toBe(true);}
    const input=dialog.getByRole('combobox').first();await input.focus();await expect(input).toBeFocused();
    const focused=await input.boundingBox(),body=await dialog.locator('.filter-dialog-body').boundingBox();expect(focused.y).toBeGreaterThanOrEqual(body.y);expect(focused.y+focused.height).toBeLessThanOrEqual(body.y+body.height);
    const apply=await dialog.getByRole('button',{name:v2.applyTime,exact:true}).boundingBox();expect(apply.y+apply.height).toBeLessThanOrEqual(901);
    if(theme==='light'&&(width===390||width===1440))await page.screenshot({path:evidence+`${name}-${width}-filters.png`});
    await page.keyboard.press('Escape');await expect(opener).toBeFocused();await expect(dialog).toHaveCount(0);
    if(process.env.SPORTMAP_V2_UI==='1'){
     const toolbar=page.locator('.discovery-toolbar');for(const button of await toolbar.getByRole('button').all())await expect(button).toBeVisible();
     const area=areaControls(page);await area.open();await expect(page.locator('.maplibregl-map')).toHaveCount(1);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
     if(!area.desktop){const apply=await area.panel.getByRole('button',{name:v2.applyArea,exact:true}).boundingBox();expect(apply.y+apply.height).toBeLessThanOrEqual(901);}
     await area.close();await expect(page.locator('.maplibregl-map')).toHaveCount(0);
    }
    if(width===1440){
     await page.setViewportSize({width:720,height:900});await page.addStyleTag({content:'html{font-size:200%}'});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
     measurements.push({engine:name,width,theme,route:'zoom-simulation',method:'720px CSS viewport + 200% root font, not a native browser zoom assertion'});
    }
    if(errors.length)failures.push({engine:name,width,theme,reason:'page errors',errors});
    await context.close();console.log(`AA responsive passed: ${name} ${width}px ${theme}; four nav links, aligned shell, no overflow, dialog keyboard and focus`);
   }
  }finally{await browser.close();}
 }
 await writeFile(evidence+'measurements.json',JSON.stringify({measurements,failures},null,2));expect(failures).toEqual([]);
}
