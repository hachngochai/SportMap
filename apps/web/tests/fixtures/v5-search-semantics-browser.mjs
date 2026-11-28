import { expect } from "@playwright/test";
import { setTimeout as delay } from "node:timers/promises";
import { uxV4Vi as copy } from "../../src/i18n/ux-v4-vi.ts";
import { discoveryVi } from "../../src/i18n/discovery-vi.ts";
import { vi } from "../../src/i18n/vi.ts";

export async function checkSearchSemantics({ page, navigate, press, screenshot }) {
  await navigate(page, "/");
  const input = page.getByRole("combobox", { name: copy.search, exact: true });
  await expect(input).toBeEditable();
  const suggestionRoute = "**/api/discovery/suggestions";
  const queries = [];
  const previous = "Hà Nội";
  const current = "Hồ Chí Minh";
  const waiting = Promise.withResolvers();
  const release = Promise.withResolvers();
  const delivered = Promise.withResolvers();
  await page.route(suggestionRoute, async route => {
    const query = route.request().postDataJSON();
    queries.push(query);
    if (query !== previous) return route.continue();
    try {
      const response = await route.fetch();
      waiting.resolve(response.status());
      await release.promise;
      await route.fulfill({ response });
    } catch (error) {
      waiting.resolve(error);
    } finally {
      delivered.resolve();
    }
  });
  try {
    await input.focus();
    await input.dispatchEvent("compositionstart", { data: "H" });
    await input.fill(previous);
    await input.press("Enter");
    // Observe a full 220 ms suggestion debounce while the IME still owns Enter.
    await delay(350);
    expect(queries).toEqual([]);
    expect(new URL(page.url()).searchParams.has("q")).toBe(false);

    await input.dispatchEvent("compositionend", { data: previous });
    await expect.poll(() => queries.includes(previous)).toBe(true);
    expect(await waiting.promise).toBe(200);
    await input.fill(current);
    const option = page.getByRole("option", { name: "Thành phố Hồ Chí Minh", exact: true });
    await expect(option).toBeVisible();
    release.resolve();
    await delivered.promise;
    await expect(page.getByRole("option", { name: "Thành phố Hà Nội", exact: true })).toHaveCount(0);
    expect(queries).toEqual([previous, current]);
    await press(option);
    await expect.poll(() => page.evaluate(() => history.state.sportmapDiscovery?.query.area)).toMatchObject({
      mode: "region", regionId: "vn:province:79",
    });
  } finally {
    release.resolve();
    await page.unroute(suggestionRoute);
  }

  await page.getByRole("combobox", { name: vi.sportFilter, exact: true }).selectOption("badminton");
  await input.fill("Thảo Điền");
  await input.press("Enter");
  const games = page.locator(".discovery-results");
  await expect.poll(() => page.evaluate(() => history.state.sportmapDiscovery?.query)).toMatchObject({
    query: "Thảo Điền", sportId: "badminton", area: { mode: "region", regionId: "vn:province:79" },
  });
  await expect(games.locator("#game-card-sample-badminton")).toBeVisible();
  await expect(games.locator("#game-card-sample-pickleball")).toHaveCount(0);
  await press(page.getByRole("button", { name: discoveryVi.venues, exact: true }));
  await expect(games.getByRole("heading", { name: discoveryVi.venueHeading, exact: true })).toBeVisible();
  await expect(games.locator('[data-venue-id="sample-thao-dien"]')).toBeVisible();
  await page.goBack();
  await expect(games.locator("#game-card-sample-badminton")).toBeVisible();
  await expect(page.getByRole("button", { name: discoveryVi.games, exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(input).toHaveValue("Thảo Điền");
  await screenshot("search-ime-back");
}

export async function checkProvinceBoundary({ guest, db, navigate, press, screenshot, name }) {
  const provinces = [
    { id: "vn:province:79", label: "Thành phố Hồ Chí Minh", venue: "qa-boundary-hcm-" + name },
    { id: "vn:province:75", label: "Thành phố Đồng Nai", venue: "qa-boundary-dong-nai-" + name },
  ];
  const ids = provinces.map(place => place.venue);
  const query = "Sân QA hai bên ranh tỉnh " + name;
  try {
    const { rows } = await db.query(`with neighbors as (
      select own.id, own.geometry, other.geometry as neighbor, c.id as city_id
      from sportmap.search_regions own join sportmap.search_regions other on own.id<>other.id
      join sportmap.cities c on c.search_region_id=own.id
      where own.id in ($1,$2) and other.id in ($1,$2) and c.country_code='VN'
    ), points as (
      select *, extensions.st_pointonsurface(extensions.st_intersection(geometry,
        extensions.st_difference(extensions.st_buffer(neighbor,0.0002),neighbor))) as probe
      from neighbors
    ), inserted as (
      insert into sportmap.venues(id,city_id,name,area,point,is_public)
      select case when id=$1 then $3 else $4 end,city_id,$5,'Ranh tỉnh QA',probe,true
      from points where extensions.st_covers(geometry,probe) and not extensions.st_covers(neighbor,probe)
        and extensions.st_dwithin(probe::extensions.geography,neighbor::extensions.geography,30)
      returning id
    ) select id from inserted order by id`, [provinces[0].id, provinces[1].id, ...ids, query]);
    expect(rows.map(row => row.id)).toEqual([...ids].sort());

    await navigate(guest, "/");
    await press(guest.getByRole("button", { name: discoveryVi.venues, exact: true }));
    const search = guest.getByRole("combobox", { name: copy.search, exact: true });
    const results = guest.locator(".discovery-results");
    for (const [index, province] of provinces.entries()) {
      await search.fill(province.label);
      await press(guest.getByRole("option", { name: province.label, exact: true }));
      await expect.poll(() => guest.evaluate(() => history.state.sportmapDiscovery?.query.area)).toMatchObject({
        mode: "region", regionId: province.id,
      });
      await search.fill(query);
      await search.press("Enter");
      await expect(results.locator(`[data-venue-id="${province.venue}"]`)).toBeVisible();
      await expect(results.locator(`[data-venue-id="${provinces[1 - index].venue}"]`)).toHaveCount(0);
      await screenshot("province-boundary-" + index, guest);
    }
  } finally {
    await db.query("delete from sportmap.venues where id in ($1,$2)", ids);
  }
}
