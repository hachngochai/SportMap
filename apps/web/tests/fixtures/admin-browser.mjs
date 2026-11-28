import {browserSessionCookies} from "./browser-session.mjs";
import {chromium,webkit,expect} from '@playwright/test';
export async function checkAdminUI({origin,hostCookie,faults,db,hostId}) {
 for(const engine of [chromium,webkit]) {
  const browser=await engine.launch();try{
   for(const width of [320,768,1440]) {
    const context=await browser.newContext({baseURL:origin,viewport:{width,height:800},reducedMotion:'reduce'});
    await context.addCookies(browserSessionCookies(hostCookie,origin));
    const page=await context.newPage();
    for(const tab of ['overview','users','games','venues','audit']) {
     await page.goto('/admin?tab='+tab);await expect(page.locator('main h1')).toBeVisible();
     await expect(page.locator('[data-admin-panel]')).toHaveAttribute('data-section',tab);
     expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth)).toBe(true);
    }
    await page.goto('/admin?tab=users');
    if(width===320)expect((await page.locator('.admin-filter-bar input[name="q"]').boundingBox()).width).toBeGreaterThanOrEqual(240);
    const details=page.locator('[data-admin-record]').filter({has:page.locator('[data-admin-action]')}).first();await details.locator('[data-admin-action]').click();
    await expect(details.locator('textarea')).toBeVisible();
    await page.keyboard.press('Escape');
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth)).toBe(true);
    if(width===320){
     await page.getByRole('button',{name:'Đóng/mở thanh điều hướng',exact:true}).click();
     await expect(page.getByRole('navigation',{name:'Quản trị SportMap',exact:true})).toBeVisible();
     await page.keyboard.press('Escape');
     await expect(page.getByRole('navigation',{name:'Quản trị SportMap',exact:true})).not.toBeVisible();
     await expect(page.getByRole('button',{name:'Đóng/mở thanh điều hướng',exact:true})).toBeFocused();
    }
    await page.keyboard.press('Control+k');await expect(page.getByRole('dialog',{name:'Tìm kiếm nhanh',exact:true})).toBeVisible();await page.keyboard.press('Escape');
    await page.goto('/');await expect(page.locator('.admin-v2')).toHaveCount(0);await expect(page.getByRole('navigation',{name:'Điều hướng chính',exact:true})).toBeVisible();
    await context.close();console.log('Admin UI passed: '+engine.name()+' '+width+'px; five tabs, action form');
   }
   const context=await browser.newContext({baseURL:origin,viewport:{width:1280,height:800},reducedMotion:'reduce'});
   await context.addCookies(browserSessionCookies(hostCookie,origin));
   const page=await context.newPage();
   let release;
   faults.adminRpcCounts={};
   try {
    // Hold a cold RPC to verify optimistic activation and streaming fallback.
    await page.route('**/*',route=>route.request().headers()['next-router-prefetch']?route.abort():route.continue());
    await page.goto('/admin?tab=overview');
    await expect(page.locator('[data-admin-panel]')).toHaveAttribute('data-section','overview');
    faults.adminPanelHold=new Promise(resolve=>{release=resolve;});
    const nav=page.getByRole('navigation',{name:'Quản trị SportMap',exact:true});
    await expect(nav).toBeVisible();
    const navElement=await nav.elementHandle();
    await nav.getByRole('link',{name:'Tài khoản',exact:true}).click();
    await expect(nav.getByRole('link',{name:'Tài khoản',exact:true})).toHaveAttribute('aria-current','page');
    await expect(page.getByRole('region',{name:'Đang tải trang…',exact:true})).toBeVisible();
    await expect(page.locator('[data-admin-panel]')).toHaveCount(0);
    release();delete faults.adminPanelHold;
    await page.unroute('**/*');
    await expect(page.locator('[data-admin-panel]')).toHaveAttribute('data-section','users');
    for(let i=0;i<3;i++)for(const [label,tab] of [['Kèo','games'],['Sân','venues'],['Nhật ký','audit'],['Tổng quan','overview'],['Tài khoản','users']]) {
     await nav.getByRole('link',{name:label,exact:true}).click();
     await expect(page.locator('[data-admin-panel]')).toHaveAttribute('data-section',tab);
    }
    expect(await navElement.evaluate(node=>node===document.querySelector('nav[aria-label="Quản trị SportMap"]'))).toBe(true);
    expect(faults.adminRpcCounts.sportmap_claim_admin_invitation??0).toBe(0);
    await page.goBack();await expect(page.locator('[data-admin-panel]')).toHaveAttribute('data-section','overview');
    await page.goForward();await expect(page.locator('[data-admin-panel]')).toHaveAttribute('data-section','users');
    await nav.getByRole('link',{name:'Kiểm duyệt báo cáo và ảnh',exact:true}).click();
    await expect(page).toHaveURL('/moderation');
    await expect(page.locator('main h1')).toHaveText('Quản lý báo cáo');
    await expect(page.locator('.admin-v2')).toBeVisible();
    await expect(page.getByRole('link',{name:'Kiểm duyệt báo cáo và ảnh',exact:true})).toHaveAttribute('aria-current','page');
    // A fresh server request must still reject a role revoked after prefetch.
    await db.query('delete from sportmap.administrators where user_id=$1',[hostId]);
    await page.goto('/admin?tab=users&q=revoked-role');
    await expect(page.locator('[data-admin-denied]')).toBeVisible();
    await expect(page.locator('[data-admin-panel]')).toHaveCount(0);
    await page.goto('/moderation');
    await expect(page.locator('main h1')).toHaveText('Quản lý báo cáo');
    await expect(page.getByRole('navigation',{name:'Quản trị SportMap',exact:true}).getByRole('link')).toHaveCount(1);
    await page.keyboard.press('Control+k');
    await expect(page.getByRole('dialog').getByRole('link',{name:'Kiểm duyệt báo cáo và ảnh',exact:true})).toBeVisible();
    await expect(page.getByRole('dialog').locator('form')).toHaveCount(0);
    await page.keyboard.press('Escape');
    console.log('Admin navigation passed: '+engine.name()+'; slow-RPC skeleton, optimistic active, persistent nav, repeated/back/forward, zero claim RPCs for existing admin, revoked role denied');
   } finally {
    release?.();delete faults.adminPanelHold;delete faults.adminRpcCounts;
    await db.query('insert into sportmap.administrators(user_id) values($1) on conflict do nothing',[hostId]);
    await context.close();
   }
  }finally{await browser.close();}
 }
}
