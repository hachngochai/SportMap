import {browserSessionCookies} from "./browser-session.mjs";
import {aaVi} from "../../src/i18n/aa-vi.ts";
import {vi} from "../../src/i18n/vi.ts";
import { chromium, webkit, devices, expect } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const evidence = fileURLToPath(new URL("../../../../.local/qa/responsive/", import.meta.url));
const sizes = [
  ["small-phone",320,568,true], ["phone",390,844,true], ["phone-landscape",844,390,true], ["short-viewport",390,320,true], ["large-text",390,844,true], ["small-large-text",320,568,true], ["notched-phone",390,844,true],
  ["tablet",768,1024,true], ["tablet-landscape",1024,768,true],
  ["laptop",1280,800,false], ["desktop",1440,900,false], ["wide",1920,1080,false],
];
export async function checkResponsive({ origin, cookie, playerCookie, db, hostId, gameId }) {
  await mkdir(evidence,{recursive:true});
  const saved=(await db.query("select display_name from sportmap.player_profiles where user_id=$1",[hostId])).rows[0];
  const old=(await db.query("select title_vi,title_en from sportmap.games where id=$1",[gameId])).rows[0];
  const venue=(await db.query("select v.id,v.name,v.area from sportmap.venues v join sportmap.games g on g.venue_id=v.id where g.id=$1",[gameId])).rows[0];
  const failures=[], measurements=[];
  const cookies=value=>browserSessionCookies(value,origin);
  try {
    await db.query("insert into sportmap.player_profiles(user_id,city_id,display_name) values($1,'ha-noi',$2) on conflict(user_id) do update set display_name=excluded.display_name",[hostId,"Biệt danh thể thao rất dài để thử".slice(0,32)]);
    await db.query("update sportmap.games set title_vi=$2,title_en=$2 where id=$1",[gameId,"Kèo cầu lông "+"A".repeat(85)]);
    await db.query("update sportmap.venues set name=$2,area=$3 where id=$1",[venue.id,"Câu lạc bộ "+"B".repeat(80),"Khu thể thao "+"ĐịaĐiểm".repeat(12)]);
    for(const [engine,engineName] of [[chromium,"chromium"],[webkit,"webkit"]]) {
      const browser=await engine.launch();
      try {
        for(const [name,width,height,touch] of sizes) {
          if(engineName==='webkit' && ['laptop','wide'].includes(name)) continue;
          const context=await browser.newContext({...(touch?devices[engineName==='webkit'?'iPhone 13':'Pixel 7']:{}),viewport:{width,height},baseURL:origin,reducedMotion:'reduce'});
          await context.addCookies(cookies(cookie));const page=await context.newPage();
          const routes=['/','/players','/my-games','/notifications','/games/new','/players/profile','/account','/games/'+gameId,'/games/'+gameId+'/chat'];
          for(const route of routes) {
            await page.goto(route);await expect(page.locator('main h1')).toBeVisible();await page.evaluate(()=>document.fonts.ready);await decorate(page,name);
            await measure(page,engineName,name,route);
            const tabs=page.getByRole('tab');
            for(let i=0;i<await tabs.count();i++) {await tabs.nth(i).click();await measure(page,engineName,name,route+'#'+i);}
            if(['/','/players','/my-games','/notifications'].includes(route) && ['phone','small-large-text','tablet','tablet-landscape','desktop'].includes(name))
              await page.screenshot({path:evidence+engineName+'-'+name+'-'+(route==='/'?'explore':route.slice(1))+'.png',fullPage:true});
          }
          await page.goto('/');await decorate(page,name);const menu=page.locator('header summary');await menu.click();await measure(page,engineName,name,'account-menu');
          const popup=page.locator('.account-popover');const logout=popup.getByRole('button',{name:'Đăng xuất',exact:true});await logout.focus();
          const popupBox=await popup.boundingBox(),logoutBox=await logout.boundingBox();
          if(logoutBox.y<popupBox.y || logoutBox.y+logoutBox.height>popupBox.y+popupBox.height+1) failures.push({engine:engineName,size:name,route:'account-menu',error:'keyboard focus clipped in popover'});
          const navTop=await page.locator('.primary-nav').evaluate(el=>getComputedStyle(el).position==='fixed'?el.getBoundingClientRect().top:innerHeight);
          if(popupBox.y+popupBox.height>navTop+1) failures.push({engine:engineName,size:name,route:'account-menu',error:'popover overlaps navigation or viewport'});await page.keyboard.press('Escape');
          if(name==='phone') {
            await page.goto('/players');const tabs=page.getByRole('tab');await tabs.nth(1).tap();
            await page.setViewportSize({width:844,height:390});await decorate(page,'phone-landscape');
            await expect(tabs.nth(1)).toHaveAttribute('aria-selected','true');await measure(page,engineName,'rotated-landscape','/players#friends');
            await page.setViewportSize({width,height});await page.addStyleTag({content:':root{--safe-left:0px;--safe-right:0px;--safe-bottom:0px}'});
            await expect(tabs.nth(1)).toHaveAttribute('aria-selected','true');await measure(page,engineName,'rotated-portrait','/players#friends');
          }
          if(name==='short-viewport') {
            await page.goto('/');await page.getByRole("button",{name:aaVi.filters,exact:true}).click();const input=page.getByRole("searchbox",{name:vi.placeSearch,exact:true});await input.focus();
            await expect.poll(async()=>{const box=await input.boundingBox(),footer=await page.getByRole('button',{name:aaVi.apply,exact:true}).boundingBox();return box.y>=0 && box.y+box.height<=footer.y;}).toBe(true);
          }
          await context.close();
          const player=await browser.newContext({...(touch?devices[engineName==='webkit'?'iPhone 13':'Pixel 7']:{}),viewport:{width,height},baseURL:origin});await player.addCookies(cookies(playerCookie));
          const join=await player.newPage();await join.goto('/games/'+gameId+'/join');await expect(join.locator('main h1')).toBeVisible();await decorate(join,name);await measure(join,engineName,name,'join');await player.close();
          console.log(`Responsive checked: ${engineName} ${name} ${width}x${height}`);
        }
      } finally { await browser.close(); }
    }
  } finally {
    await db.query("update sportmap.games set title_vi=$2,title_en=$3 where id=$1",[gameId,old.title_vi,old.title_en]);
    await db.query("update sportmap.venues set name=$2,area=$3 where id=$1",[venue.id,venue.name,venue.area]);
    if(saved) await db.query("update sportmap.player_profiles set display_name=$2 where user_id=$1",[hostId,saved.display_name]);else await db.query("delete from sportmap.player_profiles where user_id=$1",[hostId]);
    await writeFile(evidence+'measurements.json',JSON.stringify({measurements,failures},null,2));
  }
  expect(failures).toEqual([]);

  async function decorate(page,name) {
    if(name==='phone-landscape') await page.addStyleTag({content:':root { --safe-left:44px; --safe-right:44px; --safe-bottom:21px; }'});
    if(name==='notched-phone') await page.addStyleTag({content:':root{--safe-top:47px;--safe-bottom:34px}'});
    if(name.endsWith('large-text')) await page.addStyleTag({content:':root { font-size:20px; }'});
  }
  async function measure(page,engine,size,route) {
    const result=await page.evaluate(()=>({
      width:document.documentElement.clientWidth,innerWidth,scroll:document.documentElement.scrollWidth,
      smallTargets:matchMedia('(pointer:coarse)').matches ? [...document.querySelectorAll('.primary-button,.filter-button,.sm-action-link,.tab-bar button,.nav-item,main select,main textarea,main input:not([type="checkbox"]):not([type="radio"]):not([type="hidden"])')].filter(el=>{const r=el.getBoundingClientRect();return r.width>0&&r.height>0&&r.height<43.5;}).map(el=>({tag:el.tagName,name:el.getAttribute('name'),text:el.textContent?.trim().slice(0,40)})) : [],
      offenders:[...document.querySelectorAll('main *,header *')].filter(el=>{const r=el.getBoundingClientRect();return r.width>0&&r.height>0&&r.right>document.documentElement.clientWidth+2&&getComputedStyle(el).visibility!=='hidden';}).slice(0,6).map(el=>({tag:el.tagName,class:el.className,text:el.textContent?.slice(0,55)})),
    }));
    measurements.push({engine,size,route,...result});
    if(result.smallTargets.length) failures.push({engine,size,route,error:"small touch targets",targets:result.smallTargets});
    if(result.scroll>result.width+1) failures.push({engine,size,route,...result});
  }
}
