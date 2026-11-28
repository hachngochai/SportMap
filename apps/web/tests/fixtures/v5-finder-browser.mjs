import { randomUUID } from "node:crypto";
import { expect } from "@playwright/test";
import { coreVi } from "../../src/i18n/core-vi.ts";
import { discoveryV2Vi } from "../../src/i18n/discovery-v2-vi.ts";
import { discoveryVi } from "../../src/i18n/discovery-vi.ts";
import { playersVi as copy } from "../../src/i18n/players-vi.ts";
import { profileVi } from "../../src/i18n/profile-vi.ts";
import { uxV3Vi } from "../../src/i18n/ux-v3-vi.ts";
import { emptyAssessment } from "../../src/modules/games/sport-domain.ts";
import { playCell } from "../../src/modules/players/play-area.ts";

export async function checkFinder({ guest, db, press, navigate, screenshot, mobile }) {
  const [{ near_boundary, outside_former_district, inside_neighbor }] = (await db.query(`with districts as (
    select a.geometry first, b.geometry neighbor from sportmap.search_regions a cross join sportmap.search_regions b
    where a.id='vn:familiar:quan-1-cu' and b.id='vn:familiar:quan-3-cu'
  ), points as (
    select *,extensions.st_pointonsurface(extensions.st_intersection(neighbor,
      extensions.st_difference(extensions.st_buffer(first,0.0002),first))) as probe from districts
  ) select extensions.st_dwithin(first,probe,0.0002) near_boundary,
    not extensions.st_covers(first,probe) outside_former_district,
    extensions.st_covers(neighbor,probe) inside_neighbor from points`)).rows;
  expect({ near_boundary, outside_former_district, inside_neighbor }).toEqual({
    near_boundary: true, outside_former_district: true, inside_neighbor: true,
  });
  const rated = randomUUID(), unknown = randomUUID(), otherProvince = randomUUID();
  const memberIds = [rated, unknown, otherProvince];
  const rating = { ...emptyAssessment("tennis", "profile"), requirement: "range", systemId: "usta.ntrp.entered",
    systemVersion: 1, source: "external-unverified", min: 3, max: 3 };
  const ratedName = "Bạn chơi QA cùng trình", unknownName = "Bạn chơi QA chưa khai trình", outsideName = "Bạn chơi QA ở tỉnh khác";
  try {
    for (const [id, label, city, point, assessments] of [
      [rated, ratedName, "ho-chi-minh-city", { lng: 106.75, lat: 10.8 }, [rating]],
      [unknown, unknownName, "ho-chi-minh-city", { lng: 106.75, lat: 10.8 }, []],
      [otherProvince, outsideName, "ha-noi", { lng: 105.83, lat: 21.03 }, [rating]],
    ]) {
      await db.query("insert into auth.users(id) values($1)", [id]);
      await db.query(`insert into sportmap.player_profiles(user_id,city_id,visible,disclose_profile,play_cell,display_name,play_style)
        values($1,$2,true,true,$3,$4,'social')`, [id, city, playCell(point), label]);
      await db.query("insert into sportmap.player_sports(user_id,sport_id,sport_domains) values($1,'tennis',$2::text::jsonb)", [id, JSON.stringify(assessments)]);
    }

    await navigate(guest, "/players?sport=tennis");
    const finder = guest.locator("#player-search");
    const search = finder.getByRole("searchbox", { name: uxV3Vi.region, exact: true });
    const skill = finder.getByRole("button", { name: coreVi.level, exact: true });
    await expect(search).toBeEditable();
    await expect(finder.getByRole("searchbox")).toHaveCount(1);
    await expect(finder.getByRole("button", { name: uxV3Vi.floatingMap, exact: true })).toHaveCount(1);
    await expect(guest.getByRole("dialog")).toHaveCount(0);
    if (mobile) expect((await skill.boundingBox()).height).toBeGreaterThanOrEqual(44);

    await search.fill("Phường Tân Phú");
    await search.press("Enter");
    const sameName = finder.getByRole("button", { name: /^Phường Tân Phú · Thành phố Hồ Chí Minh$/ });
    await expect(finder.getByRole("button", { name: /^Phường Tân Phú · Thành phố Đồng Nai$/ })).toBeVisible();
    await press(sameName);
    await expect(finder.locator('input[name="search_area"]')).toHaveValue(/vn:commune:27031/);
    await search.fill("Quận 1");
    await search.press("Enter");
    await press(finder.getByRole("button", { name: /^Quận 1 \(cũ\) · Thành phố Hồ Chí Minh · khu vực quen dùng$/ }));
    await expect(finder.locator('input[name="search_area"]')).toHaveValue(/vn:familiar:quan-1-cu/);
    await search.fill("Q3");
    await search.press("Enter");
    await press(finder.getByRole("button", { name: /^Quận 3 \(cũ\) · Thành phố Hồ Chí Minh · khu vực quen dùng$/ }));
    await expect(finder.locator('input[name="search_area"]')).toHaveValue(/vn:familiar:quan-3-cu/);
    await search.fill("Sài Gòn");
    await search.press("Enter");
    await press(finder.getByRole("button", { name: "Thành phố Hồ Chí Minh", exact: true }));
    await finder.getByRole("combobox", { name: copy.style, exact: true }).selectOption("social");

    await press(skill);
    const criteria = guest.getByRole("dialog", { name: discoveryV2Vi.skillTitle, exact: true });
    await criteria.getByRole("combobox", { name: discoveryV2Vi.system, exact: true }).selectOption("usta.ntrp.entered");
    await criteria.getByRole("spinbutton", { name: discoveryV2Vi.from, exact: true }).fill("3");
    await criteria.getByRole("spinbutton", { name: discoveryV2Vi.to, exact: true }).fill("3");
    await press(criteria.getByRole("button", { name: discoveryV2Vi.applySkill, exact: true }));
    await expect(criteria).toHaveCount(0);
    await expect(skill).toBeFocused();

    const ratedHeading = finder.getByRole("heading", { name: ratedName, exact: true });
    const unknownHeading = finder.getByRole("heading", { name: unknownName, exact: true });
    const outsideHeading = finder.getByRole("heading", { name: outsideName, exact: true });
    const applied = finder.getByRole("group", { name: discoveryVi.applied, exact: true });
    const regionChip = applied.getByRole("button", { name: "Thành phố Hồ Chí Minh", exact: true });
    const styleChip = applied.getByRole("button", { name: copy.styles.social, exact: true });
    const removeRating = applied.getByRole("button", { name: copy.clearCriteria, exact: true });
    await expect(ratedHeading).toBeVisible();
    await expect(unknownHeading).toHaveCount(0);
    await expect(outsideHeading).toHaveCount(0);
    await expect(regionChip).toBeVisible();
    await expect(styleChip).toBeVisible();
    await expect(removeRating).toBeVisible();
    await expect(applied.getByRole("button", { name: /^NTRP tự nhập 3$/ })).toBeVisible();
    await screenshot("finder-applied-filters", guest);
    if (mobile) {
      const original = guest.viewportSize();
      try {
        await guest.evaluate(() => { document.documentElement.style.fontSize = "125%"; });
        for (const width of [320, 360, 430]) {
          await guest.setViewportSize({ width, height: original.height });
          await expect.poll(() => guest.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
          expect((await removeRating.boundingBox()).width).toBeGreaterThanOrEqual(44);
          expect((await removeRating.boundingBox()).height).toBeGreaterThanOrEqual(44);
          if (width === 320) {
            await applied.scrollIntoViewIfNeeded();
            await screenshot("finder-320-enlarged", guest);
          }
        }
      } finally {
        await guest.setViewportSize(original);
        await guest.evaluate(() => { document.documentElement.style.fontSize = ""; });
      }
    }

    const profileLink = finder.locator("li").filter({ has: guest.getByRole("heading", { name: ratedName, exact: true }) })
      .getByRole("link", { name: profileVi.view, exact: true });
    const href = await profileLink.getAttribute("href");
    await profileLink.scrollIntoViewIfNeeded();
    const scrollY = await guest.evaluate(() => window.scrollY);
    await press(profileLink);
    await expect(guest).toHaveURL(url => url.pathname === href);
    await expect(guest.getByRole("heading", { name: ratedName, exact: true })).toBeVisible();
    await guest.goBack();
    await expect(guest).toHaveURL(url => url.pathname === "/players" && url.searchParams.has("search"));
    await expect(ratedHeading).toBeVisible();
    await expect(unknownHeading).toHaveCount(0);
    await expect(regionChip).toBeVisible();
    await expect(removeRating).toBeVisible();
    if (mobile) await expect.poll(() => guest.evaluate(y => Math.abs(window.scrollY - y), scrollY)).toBeLessThanOrEqual(12);

    await press(removeRating);
    await expect(unknownHeading).toBeVisible();
    await expect(outsideHeading).toHaveCount(0);
    await expect(regionChip).toBeVisible();
    await expect(styleChip).toBeVisible();
    await press(applied.getByRole("button", { name: uxV3Vi.clearRegion, exact: true }));
    await expect(outsideHeading).toBeVisible();
    await expect(regionChip).toHaveCount(0);
    await expect(styleChip).toBeVisible();
  } finally {
    await db.query("delete from auth.users where id in ($1,$2,$3)", memberIds);
  }
}
