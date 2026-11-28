import assert from "node:assert/strict";
import {expect} from "@playwright/test";
import {uxV4Vi} from "../../src/i18n/ux-v4-vi.ts";
import {discoveryV2Vi} from "../../src/i18n/discovery-v2-vi.ts";
import {previewCountry} from "../../src/modules/map/country.ts";
import {defaultFilters} from "../../src/modules/map/discovery-filters.ts";
import {discoveryUrl} from "../../src/modules/map/discovery-history.ts";

// AA replaces the former map/list rollback semantics with one applied filter state.
export {checkAARadiusDiscovery as checkDiscoveryRecovery} from './aa-discovery-browser.mjs';

export async function checkDiscoveryLinks(page,origin) {
  const url=(filters,collection)=>new URL(discoveryUrl(origin,filters,collection),origin).href;
  const defaults=defaultFilters(previewCountry.bounds);
  // An old shared URL must still render usable controls on the first HTTP response.
  const expired=url({...defaults,time:{version:1,preset:"date",startDate:"2020-01-01",overnight:false}},"games");
  const response=await page.goto(expired);
  assert.equal(response.status(),200);
  assert.ok((await response.text()).includes(uxV4Vi.expiredTime));
  await expect(page.getByRole("alert").filter({hasText:uxV4Vi.expiredTime})).toBeVisible();
  await page.getByRole("button",{name:discoveryV2Vi.clearTime,exact:true}).last().click();
  await expect(page.locator(".discovery-results")).toHaveAttribute("aria-busy","false");
  await expect(page.getByText(uxV4Vi.expiredTime,{exact:true})).toHaveCount(0);

  const search=page.getByRole("combobox",{name:uxV4Vi.search,exact:true});
  const submit=page.getByRole("button",{name:uxV4Vi.searchSubmit,exact:true});
  const base=page.url();
  await search.fill("một hai ba bốn năm sáu bảy tám chín");
  await search.press("Enter");
  await expect(submit).toBeDisabled();
  await expect(page.getByText(uxV4Vi.invalidSearch,{exact:true})).toBeVisible();
  assert.equal(page.url(),base);
  await search.fill("Rally");
  await search.press("Enter");
  await expect(page).toHaveURL(/[?&]q=Rally(?:&|$)/);
  await expect(page.getByRole("link",{name:"Rally cuối tuần",exact:true}).first()).toBeVisible();
  await page.goBack();
  await expect(search).toHaveValue("");
  await page.goForward();
  await expect(search).toHaveValue("Rally");

  const requests=[];
  const record=request=>{if(new URL(request.url()).pathname==="/api/discovery/venues")requests.push(request.url());};
  page.on("request",record);
  try {
    const venues=await page.goto(url({...defaults,query:"Thảo Điền"},"venues"));
    assert.equal(venues.status(),200);
    assert.match(await venues.text(),/data-venue-id="sample-thao-dien"/);
    await expect(page.locator('[data-venue-id="sample-thao-dien"]')).toBeVisible();
    await expect(search).toBeEditable();
    await expect(page.locator(".discovery-results")).toHaveAttribute("aria-busy","false");
    assert.equal(requests.length,0,"Hydration reused the server-rendered venue results");
  } finally {
    page.off("request",record);
  }
}
