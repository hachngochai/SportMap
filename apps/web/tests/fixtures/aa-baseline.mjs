import {browserSessionCookies} from "./browser-session.mjs";
import {chromium,webkit} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';

export async function captureAABaseline({origin,hostCookie}) {
  const directory=fileURLToPath(new URL('../../../../.local/qa/aa/before/',import.meta.url));
  await mkdir(directory,{recursive:true});const measurements=[];
  for(const [engine,width] of [[chromium,1440],[webkit,390]]) {
    const browser=await engine.launch();try {
      const context=await browser.newContext({baseURL:origin,viewport:{width,height:900}});
      await context.route('https://tiles.openfreemap.org/**',route=>route.abort());
      await context.addCookies(browserSessionCookies(hostCookie,origin));
      const page=await context.newPage();
      for(const [name,path] of [['discovery','/'],['account','/account'],['editor','/players/profile'],['players','/players']]) {
        await page.goto(path);await page.locator('main h1').waitFor();
        await page.screenshot({path:directory+engine.name()+'-'+width+'-'+name+'.png',fullPage:true});
        measurements.push({engine:engine.name(),width,name,header:await page.locator('main h1').first().boundingBox(),controls:await page.locator('main button,main select,main input:not([type=hidden])').count(),overflow:await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1)});
      }
    }finally{await browser.close();}
  }
  await writeFile(directory+'measurements.json',JSON.stringify(measurements,null,2));
  console.log('AA baseline captured: local authenticated fixture, Chromium 1440 and WebKit 390; initial owner without profile');
}
