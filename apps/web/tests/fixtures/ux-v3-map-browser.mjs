import {uxV4Vi as v4} from "../../src/i18n/ux-v4-vi.ts";
import {expect} from '@playwright/test';
import {uxV3Vi as v3} from '../../src/i18n/ux-v3-vi.ts';
import {vi} from '../../src/i18n/vi.ts';
import {discoveryV2Vi as v2} from '../../src/i18n/discovery-v2-vi.ts';

export async function checkV3Map({page,touch,save,queries,visit}){
 const tap=locator=>touch?locator.tap():locator.click();
 await visit('/');await tap(page.getByRole('button',{name:'Sân chơi',exact:true}));
 const name=page.getByRole('combobox',{name:v4.search,exact:true});await name.fill('sân dày v3');await name.press('Enter');await expect(page.locator('.venue-choice')).toHaveCount(0);await expect(page.locator('[data-venue-id^="v3-dense-"]')).toHaveCount(20);
 const panel=()=>page.viewportSize().width>=1024?page.locator('.discovery-map-panel'):page.getByRole('dialog',{name:v2.areaTitle,exact:true});
 const open=async()=>{await tap(page.getByRole('button',{name:v3.floatingMap,exact:true}).filter({visible:true}));await expect(panel()).toBeVisible();};
 const cancel=async()=>{await tap(panel().getByRole('button',{name:page.viewportSize().width>=1024?v2.closeMap:'Hủy',exact:true}));await expect(panel()).toHaveCount(0);await expect(page.getByRole("button",{name:v3.floatingMap,exact:true}).filter({visible:true})).toBeFocused();};
 const before=queries.length;await open();await expect(panel().locator('.venue-cluster')).toHaveCount(1);await expect(panel().locator('.venue-cluster')).toHaveAttribute('aria-label',v3.cluster(20));
 await tap(panel().locator('.venue-cluster'));await expect(panel().locator('.map-venue-choices .venue-choice')).toHaveCount(20);await tap(panel().locator('.map-venue-choices .venue-choice').first());await expect(panel().locator('.venue-cluster')).toHaveAttribute('aria-pressed','true');await expect(panel().getByRole('button',{name:v2.applyArea,exact:true})).toBeDisabled();expect(queries.length).toBe(before);await save('map-dense-selection');await cancel();await expect(page.locator('.list-card.is-selected[data-venue-id^="v3-dense-"]')).toHaveCount(1);
 const size=page.viewportSize();
 for(const width of touch?[320,360,430,768]:[768,1024,1440]){
  await page.setViewportSize({width,height:width===768?600:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1)).toBe(false);await open();
  await expect(panel().getByRole('button',{name:v2.applyArea,exact:true})).toBeDisabled();await expect(panel().getByText(v3.needCenter,{exact:true})).toBeVisible();await expect(page.locator('.maplibregl-map,.leaflet-container')).toHaveCount(1);
  if(width<1024){const footer=panel().locator('.filter-dialog-footer');await expect(footer).toBeInViewport({ratio:1});expect(await page.evaluate(()=>getComputedStyle(document.body).overflow)).toBe('hidden');}
  await cancel();expect(await page.evaluate(()=>getComputedStyle(document.body).overflow)).not.toBe('hidden');await expect(page.locator('.maplibregl-map,.leaflet-container')).toHaveCount(0);
 }
 await page.setViewportSize(size);await page.evaluate(()=>scrollTo(0,350));const scroll=await page.evaluate(()=>scrollY),history=await page.evaluate(()=>history.length);await open();
 await panel().getByRole('searchbox',{name:vi.placeSearch,exact:true}).fill('Thảo Điền');await tap(panel().getByRole('button',{name:vi.placeSubmit,exact:true}));await tap(panel().getByRole('list').getByRole('button',{name:/Thảo Điền/}).last());await tap(panel().getByRole('button',{name:'5 km',exact:true}));await expect(panel().getByRole('button',{name:v2.applyArea,exact:true})).toBeEnabled();
 // The same draft survives both sides of the breakpoint, with one provider.
 await page.setViewportSize({width:touch?1440:390,height:700});await expect(panel().getByRole('button',{name:'5 km',exact:true})).toHaveAttribute('aria-pressed','true');await expect(page.locator('.maplibregl-map,.leaflet-container')).toHaveCount(1);await page.setViewportSize(size);
 await cancel();expect(await page.evaluate(()=>history.length)).toBe(history);expect(queries.length).toBe(before);await expect.poll(async()=>Math.abs((await page.evaluate(()=>scrollY))-scroll)).toBeLessThan(3);
 await open();await expect(panel().getByRole('button',{name:v2.applyArea,exact:true})).toBeDisabled();await panel().getByRole('searchbox',{name:vi.placeSearch,exact:true}).fill('Thảo Điền');await tap(panel().getByRole('button',{name:vi.placeSubmit,exact:true}));await tap(panel().getByRole('list').getByRole('button',{name:/Thảo Điền/}).last());await tap(panel().getByRole('button',{name:v2.applyArea,exact:true}));if(page.viewportSize().width>=1024)await cancel();
 await expect(page.locator('[data-venue-id^="v3-dense-"]').first()).toBeVisible();
 await save('map-applied');
 // Low visual viewport approximates layout shrink only, not an OS keyboard.
 if(touch){await page.setViewportSize({width:844,height:390});await open();await expect(panel().locator('.filter-dialog-footer')).toBeInViewport({ratio:1});await page.keyboard.press('Tab');await page.keyboard.press('Shift+Tab');expect(await panel().evaluate(el=>el.contains(document.activeElement))).toBe(true);await page.keyboard.press('Escape');await expect(panel()).toHaveCount(0);await page.setViewportSize(size);}
 return {denseCount:20,clusterUnit:'venues',widths:touch?[320,360,430,768,844]:[768,1024,1440],checks:['real provider, synthetic public venues','coincident cluster -> named selection -> selected list card','marker does not set center or query','one provider across breakpoints','draft radius/center preserved','Cancel no history/query/scroll loss','reopen restores applied state','valid Apply','no body lock after close','low viewport footer/focus/Escape']};
}
