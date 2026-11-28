import { expect } from "@playwright/test";
import { playersVi } from "../../src/i18n/players-vi.ts";
import { profileVi } from "../../src/i18n/profile-vi.ts";
import { vi } from "../../src/i18n/vi.ts";

export async function checkProfileSetup({ page, db, memberId, press, navigate, screenshot, name }) {
  const profile = async () => (await db.query(`select p.id,p.display_name,p.city_id,p.visible,p.disclose_profile,p.bio,
    (select coalesce(jsonb_agg(s.sport_id order by s.sport_id),'[]') from sportmap.player_sports s where s.user_id=p.user_id) sports
    from sportmap.player_profiles p where p.user_id=$1`, [memberId])).rows[0];
  const existing = await profile();
  await navigate(page, "/account");
  await press(page.getByRole("link", { name: existing ? profileVi.edit : profileVi.create, exact: true }).first());
  const form = page.locator("#player-profile-form");
  await expect(form).toHaveAttribute("data-guard-ready", "true");
  const save = form.getByRole("button", { name: playersVi.save, exact: true });
  const nickname = form.locator("input[name=nickname]");
  const bio = form.locator("textarea[name=bio]");
  if (!existing) {
    await expect(form.getByText(profileVi.newPreset, { exact: true })).toBeVisible();
    await press(save);
    const errors = form.locator('div[role="alert"]').filter({ has: page.locator('a[href="#profile-field-sport_ids"]') });
    await expect(errors).toBeFocused();
    await expect(form.getByText(profileVi.fieldErrors.sport_ids, { exact: true })).toBeVisible();
    await press(errors.locator('a[href="#profile-field-sport_ids"]'));
    await expect(form.locator("#profile-field-sport_ids input[name=sports]").first()).toBeFocused();
    await screenshot("profile-required-fields", page);
    expect(await profile()).toBeUndefined();
    await nickname.fill("Bạn đánh QA");
    await form.getByRole("checkbox", { name: "Pickleball", exact: true }).check();
    const place = form.getByRole("searchbox", { name: vi.placeSearch, exact: true });
    await place.fill("Thảo Điền");
    await press(form.getByRole("button", { name: vi.placeSubmit, exact: true }));
    await press(form.getByRole("button", { name: /Sân mẫu Thảo Điền/ }).last());
    await expect(form.locator("input[name=play_cell]")).not.toHaveValue("");
  } else {
    await expect(nickname).toHaveValue(existing.display_name);
    await expect(bio).toHaveValue(existing.bio);
    await expect(form.locator("select[name=city]")).toHaveValue(existing.city_id);
  }
  const nextBio = "Hồ sơ kiểm thử SportMap " + name;
  await bio.fill(nextBio);
  await press(save);
  await expect(page).toHaveURL(/\/account\?profile=saved$/);
  await expect(page.getByRole("heading", { name: "Bạn đánh QA", exact: true })).toBeVisible();
  const saved = await profile();
  expect(saved).toMatchObject({ display_name: "Bạn đánh QA", city_id: "ho-chi-minh-city", sports: ["pickleball"], bio: nextBio });
  if (existing) expect(saved).toEqual({ ...existing, bio: nextBio });
  await screenshot("profile-saved", page);
}
