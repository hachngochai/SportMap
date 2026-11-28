import assert from "node:assert/strict";
import {expect} from "@playwright/test";
import {discoveryVi} from "../../src/i18n/discovery-vi.ts";
import {uxV3Vi} from "../../src/i18n/ux-v3-vi.ts";

export async function checkCreationPlans(page,origin) {
  await page.goto(origin+"/games/new?sport=badminton");
  const form=page.locator("#creation-form");
  const sports=form.locator("select[name=target_sport_id]");
  const description=form.locator("textarea[name=description]");
  const note="Giữ ghi chú khi đổi môn";
  await expect(form).toHaveAttribute("data-guard-ready","true");
  await description.fill(note);
  for(const [sport,field] of [
    ["running","running_program"],["cycling","ride_program"],["swimming","pool_length_kind"],
    ["basketball","basketball_program"],["billiards","billiards_program"],["tennis","tennis_program"],
    ["pickleball","pickleball_program"],["badminton","badminton_mode"],
  ]) {
    await sports.selectOption(sport);
    await expect(form.locator('[name="'+field+'"]').first()).toBeAttached();
    await expect(form).toHaveAttribute("data-guard-ready","true");
    await expect(description).toHaveValue(note);
  }
  const dirty=await page.evaluate(()=>!window.dispatchEvent(new Event("beforeunload",{cancelable:true})));
  assert.ok(dirty,"Changing sport preserves the warning for an edited draft");

  const cursors=[];
  const route="**/api/discovery/venues";
  await page.route(route,async request=>{
    const {cursor}=request.request().postDataJSON();
    cursors.push(cursor??null);
    if(cursor)return request.fulfill({status:400,json:{error:"invalid_cursor"}});
    if(cursors.length>1)return request.fulfill({json:{results:[],hasMore:false}});
    const response=await request.fetch();
    assert.ok(response.ok());
    const {results}=await response.json();
    assert.ok(results.length);
    return request.fulfill({json:{results,hasMore:true,nextCursor:"expired-fixture"}});
  });
  try {
    await form.getByRole("button",{name:uxV3Vi.chooseVenue,exact:true}).click();
    const picker=page.getByRole("dialog");
    await picker.getByRole("button",{name:uxV3Vi.moreVenues,exact:true}).click();
    await expect(picker.getByText(discoveryVi.pageExpired,{exact:true})).toBeVisible();
    await picker.getByRole("button",{name:discoveryVi.restartResults,exact:true}).click();
    await expect(picker.getByRole("button",{name:discoveryVi.restartResults,exact:true})).toHaveCount(0);
    await expect(picker.getByText(uxV3Vi.venueEmpty,{exact:true})).toBeVisible();
    assert.deepEqual(cursors,[null,"expired-fixture",null]);
  } finally {
    await page.unroute(route);
  }
}
