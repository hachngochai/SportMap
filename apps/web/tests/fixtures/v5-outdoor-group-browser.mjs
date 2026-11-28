import { expect } from "@playwright/test";
import { groupCalendarVi as calendar } from "../../src/i18n/group-calendar-vi.ts";
import { groupsVi as copy } from "../../src/i18n/groups-vi.ts";
import { participationVi } from "../../src/i18n/participation-vi.ts";
import { sessionLocationVi as place } from "../../src/i18n/session-location-vi.ts";
import { sessionPresetVi } from "../../src/i18n/session-presets-vi.ts";
import { uxV4Vi } from "../../src/i18n/ux-v4-vi.ts";
import { discoveryVi } from "../../src/i18n/discovery-vi.ts";

export async function checkOutdoorGroup({ page, guest, db, hostId, press, navigate, screenshot, name }) {
  const [area] = (await db.query(`select c.id,extensions.st_x(c.center) lng,extensions.st_y(c.center) lat,
    extract(isodow from ((now() at time zone c.time_zone)::date+1))::int as weekday
    from sportmap.cities c where country_code='VN' and not exists(select from sportmap.venues v where v.city_id=c.id
      and v.is_public and v.session_kind is null) order by c.id limit 1`)).rows;
  expect(area?.id).toBeTruthy();
  const title = "Nhóm chạy điểm hẹn QA " + name;
  const landmark = "Cổng công viên QA " + name;
  await navigate(page, "/groups?sport=running");
  await press(page.getByRole("link", { name: copy.meeting.title, exact: true }));
  await expect(page).toHaveURL(/\/groups\/new-meeting\?sport=running$/);
  await expect(page.getByRole("heading", { name: copy.meeting.title, exact: true })).toBeVisible();
  await page.locator("input[name=name]").fill(title);
  await page.locator("select[name=day]").selectOption(String(area.weekday));
  await page.locator("input[name=time]").fill("18:30");
  await page.locator("input[name=seats]").fill("4");
  await page.locator("select[name=location_city_id]").selectOption(area.id);
  await page.locator("input[name=location_name]").fill(landmark);
  await page.locator("input[name=location_address]").fill("Cổng công cộng cạnh đường dạo");
  const longitude = page.locator("input[name=location_lng]");
  await longitude.fill("1");
  await page.locator("input[name=location_lat]").fill(area.lat.toFixed(6));
  await page.locator("input[name=location_ack]").check();
  const submit = page.getByRole("button", { name: copy.meeting.save, exact: true });
  await press(submit);
  await expect(page.getByRole("alert").filter({ hasText: copy.meeting.errors.invalid })).toBeVisible();
  await expect(page.locator("input[name=name]")).toHaveValue(title);
  await expect(page.locator("input[name=location_name]")).toHaveValue(landmark);
  await longitude.fill(area.lng.toFixed(6));
  const width = page.viewportSize().width;
  if (width < 500) {
    await page.setViewportSize({ width: 320, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    await page.setViewportSize({ width, height: 844 });
  }
  await submit.scrollIntoViewIfNeeded();
  await screenshot("outdoor-group-meeting");
  await press(submit);
  await expect(page).toHaveURL(/\/groups\/[a-f0-9-]{36}#calendar$/);
  const groupId = new URL(page.url()).pathname.split("/").at(-1);
  const schedule = page.locator("#calendar");
  await expect(schedule.getByRole("heading", { name: calendar.heading, exact: true })).toBeVisible();
  await press(schedule.locator("summary").filter({ hasText: calendar.rule }));
  const rule = schedule.locator("form").filter({ has: page.getByRole("button", { name: calendar.saveSeries, exact: true }) });
  await press(rule.getByRole("button", { name: calendar.saveSeries, exact: true }));
  await expect(rule.getByRole("status")).toHaveText(calendar.saved);
  const [occurrence] = (await db.query("select id from sportmap.sport_group_occurrences where group_id=$1 and starts_at>now() order by starts_at limit 1", [groupId])).rows;
  expect(occurrence?.id).toBeTruthy();
  await navigate(page, "/groups");
  await press(page.getByRole("link", { name: copy.publishOccurrence, exact: true }).and(page.locator(`a[href="/games/new?occurrence=${occurrence.id}"]`)));
  await expect(page.getByRole("heading", { name: calendar.publicationHeading, exact: true })).toBeVisible();
  await expect(page.getByText(landmark, { exact: true })).toBeVisible();
  await expect(page.locator("input[name=local_start]")).not.toBeEditable();
  await page.getByRole("combobox", { name: sessionPresetVi.purpose, exact: true }).selectOption("easy");
  await page.locator("select[name=running_goal]").selectOption("duration");
  await page.locator("input[name=running_minutes]").fill("45");
  await press(page.getByRole("button", { name: participationVi.create.submit, exact: true }));
  await expect(page).toHaveURL(/\/games\/game-[a-f0-9-]+\?created=1$/);
  const gameId = new URL(page.url()).pathname.split("/").at(-1);
  await expect(page.getByText(place.labels.meeting, { exact: true })).toBeVisible();
  const [stored] = (await db.query(`select v.session_game_id,v.session_group_id,v.city_id
    from sportmap.games g join sportmap.venues v on v.id=g.venue_id where g.id=$1`, [gameId])).rows;
  expect(stored).toEqual({ session_game_id: gameId, session_group_id: null, city_id: area.id });
  await screenshot("outdoor-group-published");
  await navigate(guest, "/");
  const search = guest.getByRole("combobox", { name: uxV4Vi.search, exact: true });
  await search.fill(title);
  await search.press("Enter");
  await expect(guest.locator("#game-card-" + gameId)).toBeVisible();
  await press(guest.getByRole("button", { name: "Sân chơi", exact: true }));
  await expect(guest.getByRole("heading", { name: discoveryVi.venueHeading, exact: true })).toBeVisible();
  const catalogResponse = guest.waitForResponse(response => new URL(response.url()).pathname === "/api/discovery/venues"
    && response.request().postDataJSON()?.query === landmark);
  await search.fill(landmark);
  await search.press("Enter");
  const catalog = await catalogResponse;
  expect(catalog.status()).toBe(200);
  expect((await catalog.json()).results).toEqual([]);
  try {
    await expect(guest.getByText(uxV4Vi.venueEmpty, { exact: true })).toBeVisible();
  } catch (error) {
    await screenshot("outdoor-group-catalog-failed", guest);
    throw error;
  }
  await db.query("delete from sportmap.sport_groups where id=$1 and owner_id=$2", [groupId, hostId]);
}
