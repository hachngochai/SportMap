import { expect } from "@playwright/test";
import { coverageVi as copy } from "../../src/i18n/coverage-vi.ts";
import { discoveryVi } from "../../src/i18n/discovery-vi.ts";
import { coreVi } from "../../src/i18n/core-vi.ts";
import { participationVi } from "../../src/i18n/participation-vi.ts";
import { sessionLocationVi } from "../../src/i18n/session-location-vi.ts";
import { sessionPresetVi } from "../../src/i18n/session-presets-vi.ts";
import { aaVi } from "../../src/i18n/aa-vi.ts";

export async function checkCatalogCoverage({ page, guest, db, origin, mobile, navigate, press, screenshot, name }) {
  const response = await fetch(origin + "/catalog-coverage");
  expect(response.status).toBe(200);
  expect(await response.text()).toContain(copy.title);
  await navigate(page, "/");
  await press(page.getByRole("button", { name: discoveryVi.venues, exact: true }));
  await press(page.getByRole("link", { name: copy.title, exact: true }));
  await expect(page.getByRole("heading", { name: copy.title, exact: true })).toBeVisible();
  await expect(page.locator("#coverage-sport option")).toHaveCount(10);
  const province = page.locator("#coverage-province");
  const selected = await province.locator("option").filter({ hasText: /Điện Biên/ }).getAttribute("value");
  await province.selectOption(selected);
  await page.locator("#coverage-sport").selectOption("swimming");
  await press(page.getByRole("button", { name: copy.filter, exact: true }));
  await expect(page).toHaveURL(url => url.pathname === "/catalog-coverage"
    && url.searchParams.get("province") === selected && url.searchParams.get("sport") === "swimming");
  await expect(page.getByText(copy.noData, { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: copy.propose, exact: true })).toHaveAttribute("href", "/venues/propose");
  const [area] = (await db.query(`select id, extensions.st_x(center) as lng, extensions.st_y(center) as lat,
    to_char((now()+interval '1 day') at time zone 'Asia/Ho_Chi_Minh','YYYY-MM-DD"T"HH24:MI') as start
    from sportmap.cities where search_region_id=$1`, [selected])).rows;
  const create = page.getByRole("link", { name: copy.create, exact: true });
  await expect(create).toHaveAttribute("href", "/games/new?sport=swimming&city=" + area.id);
  const administrative = page.locator("summary").filter({ hasText: copy.administrative });
  await press(administrative);
  await expect(page.getByText(copy.provinceCount(34), { exact: true })).toBeVisible();
  await expect(page.getByText(copy.communeCount(3321), { exact: true })).toBeVisible();
  await press(administrative);
  await page.getByRole("heading", { name: copy.title, exact: true }).scrollIntoViewIfNeeded();
  const original = page.viewportSize();
  if (mobile && original) await page.setViewportSize({ width: 320, height: original.height });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(() => innerWidth));
  await screenshot("catalog-coverage");
  if (mobile && original) await page.setViewportSize(original);

  const coveragePath = new URL(page.url()).pathname + new URL(page.url()).search;
  await press(create);
  await expect(page.locator("select[name=target_sport_id]")).toHaveValue("swimming");
  await page.locator("select[name=location_kind]").selectOption("facility");
  await expect(page.locator("select[name=location_city_id]")).toHaveValue(area.id);
  await navigate(page, coveragePath);
  const invite = page.getByRole("link", { name: copy.invite, exact: true });
  const intentPath = await invite.getAttribute("href");
  await press(invite);
  await press(page.locator("summary").filter({ hasText: coreVi.createIntent }));
  const postIntent = page.locator("form").filter({ has: page.getByRole("button", { name: coreVi.createIntent, exact: true }) });
  await expect(postIntent.locator("select[name=city]")).toHaveValue(area.id);
  await expect(postIntent.locator("select[name=sport]")).toHaveValue("swimming");
  const intentId = await postIntent.locator("input[name=requestId]").inputValue();
  const about = "Rủ bơi cùng ở Điện Biên QA " + name;
  await postIntent.locator("textarea[name=description]").fill(about);
  await press(postIntent.getByRole("button", { name: coreVi.createIntent, exact: true }));
  const row = tab => tab.locator("main ul li").filter({ has: tab.getByText(about, { exact: true }) });
  await expect(row(page)).toBeVisible();
  await navigate(guest, intentPath);
  await press(row(guest).getByRole("button", { name: coreVi.interested, exact: true }));
  await expect(row(guest).getByRole("button", { name: coreVi.withdrawInterest, exact: true })).toBeVisible();

  await press(row(page).locator("summary").filter({ hasText: coreVi.convertIntent }));
  await press(row(page).getByRole("link", { name: coreVi.createGame, exact: true }));
  await expect(page).toHaveURL(/\/games\/new\?from_intent=/);
  await page.locator("select[name=location_kind]").selectOption("facility");
  await expect(page.locator("select[name=location_city_id]")).toHaveValue(area.id);
  const title = "Bơi bể tự khai Điện Biên QA " + name;
  await page.locator("input[name=game_name]").fill(title);
  await page.locator("input[name=local_start]").fill(area.start);
  await page.locator("input[name=location_name]").fill("Bể QA ngoài danh mục " + name);
  const address = "Bể công cộng, lối vào phía quảng trường";
  await page.locator("input[name=location_address]").fill(address);
  await page.locator("input[name=location_lng]").fill(area.lng.toFixed(6));
  await page.locator("input[name=location_lat]").fill(area.lat.toFixed(6));
  await page.locator("input[name=location_ack]").check();
  const previewButton = page.getByRole("button", { name: sessionPresetVi.preview, exact: true });
  await press(previewButton);
  const preview = page.getByRole("dialog", { name: sessionPresetVi.preview, exact: true });
  await expect(preview.getByRole("heading", { name: title, exact: true })).toBeVisible();
  await expect(preview.getByText(sessionLocationVi.labels.facility, { exact: true })).toBeVisible();
  await expect(preview.getByText("Bể QA ngoài danh mục " + name, { exact: true })).toBeVisible();
  expect((await db.query("select game_id from sportmap.play_intents where id=$1", [intentId])).rows[0].game_id).toBeNull();
  if (mobile && original) {
    await page.setViewportSize({ width: original.height, height: original.width });
    await expect(preview.getByRole("button", { name: participationVi.create.submit, exact: true })).toBeInViewport();
    await screenshot("creation-review-landscape");
    await page.setViewportSize(original);
  }
  await press(preview.getByRole("button", { name: aaVi.cancel, exact: true }));
  await expect(previewButton).toBeFocused();
  await expect(page.locator("input[name=game_name]")).toHaveValue(title);
  await press(previewButton);
  await screenshot("creation-review");
  await press(preview.getByRole("button", { name: participationVi.create.submit, exact: true }));
  await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
  await expect(page.getByText(sessionLocationVi.labels.facility, { exact: true })).toBeVisible();
  await expect(page.getByText(sessionLocationVi.detailAddress.facility + ": " + address, { exact: true })).toBeVisible();
  await screenshot("coverage-unlisted-facility");
  const gameId = new URL(page.url()).pathname.split("/").at(-1);
  const [converted] = (await db.query(`select i.status,
    (select count(*)::int from sportmap.intent_interests r where r.intent_id=i.id) as interested,
    (select count(*)::int from sportmap.participations p where p.game_id=g.id) as participants,
    (select p.status from sportmap.venue_proposals p where p.session_venue_id=g.venue_id) as proposal
    from sportmap.play_intents i join sportmap.games g on g.id=i.game_id where i.id=$1 and g.id=$2`, [intentId, gameId])).rows;
  expect(converted).toEqual({ status: "converted", interested: 1, participants: 0, proposal: "pending" });
  await navigate(page, coveragePath);
  await expect(page.getByText(copy.noData, { exact: true })).toBeVisible();
}
