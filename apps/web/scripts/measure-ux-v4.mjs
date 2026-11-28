// Both runs use production builds and a fresh disposable review:ux-v3 fixture.
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {chromium,expect,devices} from '@playwright/test';
import {fileURLToPath} from 'node:url';
const mode=process.argv[2];if(!['before','after'].includes(mode))throw new Error('Pass before or after');
const ready=JSON.parse(await readFile(process.env.SPORTMAP_BENCHMARK_READY_FILE??new URL('../../../.local/qa/ux-v3/review-ready.json',import.meta.url),'utf8'));
if(!ready.synthetic||ready.hosted||new URL(ready.origin).hostname!=='127.0.0.1')throw new Error('Only disposable loopback fixture');
const folder=fileURLToPath(new URL('../../../.local/qa/ux-v4/performance/',import.meta.url));await mkdir(folder,{recursive:true});
const browser=await chromium.launch(),rows=[];
const profiles=[{name:'desktop',viewport:{width:1440,height:844},latency:0,rate:-1,cpu:1},{name:'mobile-slow',...devices['Pixel 7'],latency:90,rate:200000,cpu:4}];
try{for(const profile of profiles)for(const member of [false,true])for(let sample=0;sample<3;sample++){
 const context=await browser.newContext({...profile,baseURL:ready.origin,reducedMotion:'reduce'});
 try{
  const page=await context.newPage(),cdp=await context.newCDPSession(page);await cdp.send('Network.enable');await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:profile.latency,downloadThroughput:profile.rate,uploadThroughput:profile.rate});await cdp.send('Emulation.setCPUThrottlingRate',{rate:profile.cpu});
  if(member){await page.goto('/login?next=%2F');await page.locator('input[name=email]').fill('host@example.test');await page.locator('input[name=password]').fill('Local-only test password 2026!');await page.locator('main button[type=submit]').click();await expect(page).toHaveURL(url=>url.pathname==='/my-games');}
  await page.addInitScript(()=>{
   const start=()=>{window.qaTiming={start:performance.now(),feedback:null};};
   document.addEventListener('click',start,true);document.addEventListener('keydown',e=>{if(e.key==='Enter')start();},true);
   new MutationObserver(()=>{const t=window.qaTiming;if(t&&t.feedback===null&&document.querySelector('.nav-pending,[data-nav-pending="true"],.refresh-button[aria-busy="true"]'))t.feedback=performance.now()-t.start;}).observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['aria-busy','data-nav-pending']});
  });
  for(const warmth of ['cold','warm']){
   await page.goto('/');await expect(page.locator('article h3 a').first()).toBeVisible();await page.waitForLoadState('networkidle');const link=page.locator('article h3 a').first(),title=await link.textContent(),href=await link.getAttribute('href');
   const resources=await page.evaluate(()=>performance.getEntriesByType('resource').filter(r=>r.name.includes('/_next/static/chunks/')&&r.name.endsWith('.js')).reduce((n,r)=>n+r.decodedBodySize,0));
   let requestCount=0,bytes=0;const requests=()=>requestCount++,response=async r=>{if(new URL(r.url()).origin===locationOrigin)bytes+=Number(r.headers()['content-length']??0);};const locationOrigin=ready.origin;page.on('request',requests);page.on('response',response);
   const measure=async(action,done)=>{await page.evaluate(()=>{window.qaTiming=null;});await action();await done();await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));const timing=await page.evaluate(()=>({feedbackMs:window.qaTiming?.feedback??null,contentMs:window.qaTiming?performance.now()-window.qaTiming.start:null}));return timing;};
   const open=await measure(()=>link.click(),async()=>{await expect(page).toHaveURL(url=>url.pathname===href.split('?')[0]);await expect(page.locator('main h1')).toHaveText(title);if(mode==='after')await expect(page.locator('[data-game-actions]')).toHaveAttribute('aria-busy','false');});
   const back=await measure(()=>page.getByRole('link',{name:/Quay lại · Khám phá/}).click(),async()=>{await expect(page.locator('article h3 a').first()).toBeVisible();await expect(page.locator('main h1').first()).toHaveText('Khám phá');});
   const nav=await measure(()=>page.locator('nav a[data-section="players"]').click(),async()=>{await expect(page).toHaveURL(url=>url.pathname===(member?'/players':'/login'));await expect(page.locator('main h1').first()).toHaveText(member?'Tìm bạn chơi':'Đăng nhập SportMap');});
   await page.locator('nav a[data-section="explore"]').click();await expect(page.locator('article h3 a').first()).toBeVisible();await page.waitForLoadState('networkidle');
   const searchbox=page.getByRole(mode==='before'?'searchbox':'combobox',{name:mode==='before'?'Tìm tên kèo hoặc sân':'Tìm môn, sân hoặc khu vực',exact:true});await searchbox.fill('thao dien');
   const searchResponse=page.waitForResponse(r=>r.url().endsWith('/api/discovery/games')&&r.request().postDataJSON()?.query==='thao dien');const search=await measure(()=>searchbox.press('Enter'),async()=>{await searchResponse;await expect(page.locator('.refresh-button').first()).toHaveAttribute('aria-busy','false');await expect.poll(()=>new URL(page.url()).searchParams.get('q')).toBe('thao dien');});
   expect(await page.locator('.maplibregl-map,.leaflet-container').count()).toBe(0);page.off('request',requests);page.off('response',response);
   rows.push({profile:profile.name,member,sample,warmth,open,back,nav,search,initialJsBytes:resources,requests:requestCount,responseHeaderBytes:bytes});
  }
 }finally{await context.close();}
 console.log('Measured '+profile.name+' '+(member?'member':'guest')+' sample '+sample);
}}finally{await browser.close();await writeFile(folder+mode+'.json',JSON.stringify({mode,runtime:'Next production / PGlite PostGIS / synthetic Auth / local loopback',chromium:browser.version(),samples:3,profiles,rows,notes:['Response bytes use Content-Length headers, excludes chunked bodies','Cold/new context then warm same context; member login preloads shared shell','Browser network throttled, DB/Auth loopback not WAN; no physical device','feedback null = no detected intermediate visual feedback','No arbitrary delay or external map in navigation measurements']},null,2));}
