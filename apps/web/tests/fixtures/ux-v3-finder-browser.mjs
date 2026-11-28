import {expect} from '@playwright/test';
import {uxV3Vi as v3} from '../../src/i18n/ux-v3-vi.ts';
import {vi} from '../../src/i18n/vi.ts';
import {aaVi} from '../../src/i18n/aa-vi.ts';
import {playersVi} from '../../src/i18n/players-vi.ts';
export async function checkV3Finder({page,touch,peer,playerId}){
 const tap=locator=>touch?locator.tap():locator.click(),peerHeading=page.getByRole('heading',{name:'V3 public peer',exact:true});
 await expect(peerHeading).toBeVisible();await page.clock.install();await page.clock.fastForward(21000);await expect(peerHeading).toBeVisible();await page.clock.setSystemTime(Date.now());
 await tap(page.locator(`a[href="/players/${peer}"]`),touch);await expect(page).toHaveURL(url=>url.pathname===`/players/${peer}`);await expect(peerHeading).toBeVisible();const html=await page.content();expect(html).not.toContain('PRIVATE PEER NOTE');expect(html).not.toContain(playerId);await page.goBack();await expect(page).toHaveURL(url=>url.pathname==='/players');await expect(peerHeading).toBeVisible();
 await tap(page.getByRole('button',{name:v3.floatingMap,exact:true}).filter({visible:true}));const panel=touch?page.getByRole('dialog',{name:v3.floatingMap,exact:true}):page.locator('.player-map-panel');
 await expect(panel.getByText(v3.radiusReplaces,{exact:false})).toBeVisible();await panel.getByRole('searchbox',{name:vi.placeSearch,exact:true}).fill('Thảo Điền');await tap(panel.getByRole('button',{name:vi.placeSubmit,exact:true}));await tap(panel.getByRole('list').getByRole('button',{name:/Thảo Điền/}).last());await tap(panel.getByRole('button',{name:touch?aaVi.apply:v3.search,exact:true}));await expect(peerHeading).toHaveCount(0);await expect(page.locator('input[name="search_area"]')).toHaveValue(/"mode":"radius"/);
 await page.getByRole('searchbox',{name:v3.region,exact:true}).fill('ho chi minh');await tap(page.getByRole('button',{name:v3.regionSubmit,exact:true}));await tap(page.locator('.region-picker').getByRole('button',{name:'Thành phố Hồ Chí Minh',exact:true}));await tap(page.getByRole('button',{name:playersVi.search,exact:true}));await expect(peerHeading).toBeVisible();await expect(page.locator('input[name="search_area"]')).toHaveValue(/"mode":"region"/);
}
