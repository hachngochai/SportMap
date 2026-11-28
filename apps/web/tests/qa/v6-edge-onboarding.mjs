import assert from "node:assert/strict";
import {expect} from "@playwright/test";
import {directChatVi} from "../../src/i18n/direct-chat-vi.ts";
import {profileVi} from "../../src/i18n/profile-vi.ts";
import {v6Vi} from "../../src/i18n/v6-vi.ts";
import {vi} from "../../src/i18n/vi.ts";
import {onboardingPath} from "../../src/modules/onboarding/contract.ts";
import {playCell} from "../../src/modules/players/play-area.ts";

export async function checkActionReturn({browser,fixture,page,signIn}) {
  const {db,accounts,ids}=fixture;
  const actor=accounts.deferred;
  const host=accounts.admin;
  const urgent="/games/"+ids.badminton+"/join?review=1";
  const text=v6Vi.onboarding;
  const button=name=>page.getByRole("button",{name,exact:true});
  try {
    await db.begin(async tx=>{
      await tx`select set_config('request.jwt.claim.sub',${host.id},true)`;
      const [result]=await tx`select public.sportmap_save_discovery_profile_v5(
        'ho-chi-minh-city','profile','weekend','practice',array['badminton'],'','Bạn cầu lông QA','',
        '{}',${playCell({lat:10.81,lng:106.71})},'{}','{}',null) value`;
      assert.equal(result.value,"saved");
    });
    const [hostProfile]=await db`select id from sportmap.player_profiles where user_id=${host.id}`;
    await page.goto("/login?next="+encodeURIComponent(urgent));
    await page.locator('input[name="email"]').fill(actor.email);
    await page.locator('input[name="password"]').fill(actor.password);
    await page.locator('main button[type="submit"]').click();
    // This fixture has no handicap review. The existing join route returns to
    // its detail page after validating the action.
    await expect(page).toHaveURL(url=>url.pathname==="/games/"+ids.badminton,{timeout:12000});
    assert.equal((await db`select count(*)::int n from sportmap.v6_onboarding where user_id=${actor.id}`)[0].n,0);

    const path="/players/"+hostProfile.id;
    await page.goto(path);
    const setup=page.getByRole("link",{name:profileVi.edit,exact:true});
    await expect(setup).toHaveAttribute("href",onboardingPath(path));
    await setup.click();
    await expect(page.getByRole("heading",{name:text.steps[0],exact:true})).toBeVisible();
    await page.getByRole("textbox",{name:text.name,exact:true}).fill("Mai hẹn cầu lông QA");
    await page.locator('input[name="sports"][value="badminton"]').check();
    await button(text.next).click();
    await expect(page.getByRole("heading",{name:text.steps[1],exact:true})).toBeVisible();
    await page.getByRole("searchbox",{name:vi.placeSearch,exact:true}).fill("Sân mẫu Thảo Điền");
    await button(vi.placeSubmit).click();
    await page.getByRole("button",{name:/^Sân mẫu Thảo Điền/u}).click();
    await page.getByRole("radio",{name:text.visibility.profile,exact:true}).check();
    await button(text.next).click();
    await expect(page.getByRole("heading",{name:text.steps[2],exact:true})).toBeVisible();
    await button(text.skipStep).click();
    await expect(page).toHaveURL(url=>url.pathname===path,{timeout:12000});
    assert.equal((await db`select count(*)::int n from sportmap.player_invites where sender_id=${actor.id} and recipient_id=${host.id}`)[0].n,0);
    await button(directChatVi.contactPlayer).click();
    await expect(page).toHaveURL(/\/players\/chat\/[a-f0-9-]{36}$/, {timeout:12000});
    const [invite]=await db`select id,status from sportmap.player_invites where sender_id=${actor.id} and recipient_id=${host.id}`;
    assert.equal(new URL(page.url()).pathname,"/players/chat/"+invite.id);
    assert.equal(invite.status,"pending");

    const [legacy]=await db`select display_name from sportmap.player_profiles where user_id=${accounts.legacy.id}`;
    const legacyBrowser=await browser.newContext({baseURL:fixture.origin});
    try {
      await db`update sportmap.player_profiles set display_name='' where user_id=${accounts.legacy.id}`;
      const edit=await legacyBrowser.newPage();
      await signIn(edit,accounts.legacy);
      await edit.goto(onboardingPath(path));
      await expect(edit).toHaveURL(url=>url.pathname==="/account/edit"&&url.searchParams.get("returnTo")===path);
      assert.equal((await db`select display_name from sportmap.player_profiles where user_id=${accounts.legacy.id}`)[0].display_name,"");
    } finally {
      await legacyBrowser.close();
      await db`update sportmap.player_profiles set display_name=${legacy.display_name} where user_id=${accounts.legacy.id}`;
    }
  } finally {
    await db`delete from sportmap.player_invites where sender_id=${actor.id} and recipient_id=${host.id}`;
    await db`delete from sportmap.v6_onboarding where user_id=${actor.id}`;
    await db`delete from sportmap.v6_preferences where user_id=${actor.id}`;
    await db`delete from sportmap.player_profiles where user_id in (${actor.id},${host.id})`;
  }
  return ["urgent-review-reaches-v5-validation","setup-returns-to-invitation-target","invite-only-created-after-explicit-action",
    "incomplete-v5-profile-keeps-original-action"];
}
