import { expect } from "@playwright/test";
import { discoveryVi } from "../../src/i18n/discovery-vi.ts";
import { uxV4Vi as copy } from "../../src/i18n/ux-v4-vi.ts";

export async function checkVenueReview({ page, guest, partner, db, press, navigate, screenshot, name }) {
  const venueId = "qa-review-" + name;
  const label = "Sân kiểm duyệt QA " + name;
  const [venue] = (await db.query(`insert into sportmap.venues(id,city_id,name,area,point,is_public)
    select $1,v.city_id,$2,'Địa chỉ sân QA công cộng',v.point,true from sportmap.venues v where v.id='sample-thao-dien'
    returning id,city_id,area,extensions.st_x(point) as lng,extensions.st_y(point) as lat`, [venueId, label])).rows;
  await db.query("insert into sportmap.venue_sports(venue_id,sport_id) values($1,'badminton')", [venueId]);
  for (const actor of [guest, partner]) {
    expect(await (await actor.request.get("/admin/venues")).text()).not.toContain(copy.admin.title);
  }
  const source = "https://example.test/venue-evidence";
  const submit = async (tab, kind, target = "") => {
    await navigate(tab, "/venues/propose" + (target ? "?venue=" + target : ""));
    await tab.locator("select[name=proposal_kind]").selectOption(kind);
    await tab.locator("input[name=venue_name]").fill(label);
    await tab.locator("input[name=venue_address]").fill(venue.area);
    await tab.locator("input[name=evidence_url]").fill(source);
    await tab.locator("textarea[name=proposal_note]").fill("Đã có thông tin công khai để đối chiếu trong fixture QA.");
    const id = await tab.locator("input[name=request_id]").inputValue();
    await press(tab.getByRole("button", { name: copy.submitProposal, exact: true }));
    await expect(tab.getByRole("status").filter({ hasText: copy.proposalSent })).toBeVisible();
    return id;
  };
  const review = (tab, id) => tab.locator('[data-proposal-id="' + id + '"]');
  const reviewNote = "Đã đối chiếu nguồn sân công cộng trong dữ liệu thử.";
  const fill = async (row, decision, fields) => {
    await row.locator("select[name=decision]").selectOption(decision);
    await row.locator("textarea[name=review]").fill(JSON.stringify({ note: reviewNote, ...fields }));
    await row.locator("input[name=confirm]").check();
  };
  const save = row => press(row.getByRole("button", { name: copy.admin.save, exact: true }));
  const duplicate = await submit(guest, "new");
  await navigate(page, "/admin/venues");
  const row = review(page, duplicate);
  await fill(row, "publish", { name: label, address: venue.area, city_id: venue.city_id, lng: venue.lng, lat: venue.lat,
    sports: ["badminton"], source_url: source, licence: "permission", public_access_confirmed: true });
  await save(row);
  await expect(row.getByRole("status")).toHaveText(copy.admin.failed("duplicate"));
  expect((await db.query("select count(*)::int as n from sportmap.venues where name=$1", [label])).rows[0].n).toBe(1);

  const second = await page.context().newPage();
  try {
    await second.goto("/admin/venues");
    const concurrent = review(second, duplicate);
    await fill(concurrent, "merge", { venue_id: venueId });
    await save(concurrent);
    await expect(second.getByText(copy.admin.saved, { exact: true })).toBeVisible();
  } finally {
    await second.close();
  }
  await fill(row, "reject", {});
  await save(row);
  await expect(row.getByRole("status")).toHaveText(copy.admin.failed("stale"));
  await screenshot("venue-review-conflict");

  const closed = await submit(partner, "closed", venueId);
  await navigate(page, "/admin/venues");
  const closing = review(page, closed);
  await fill(closing, "closed", {});
  await save(closing);
  await expect(page.getByText(copy.admin.saved, { exact: true })).toBeVisible();
  expect((await db.query("select is_public from sportmap.venues where id=$1", [venueId])).rows[0].is_public).toBe(false);
  await navigate(guest, "/");
  const search = guest.getByRole("combobox", { name: copy.search, exact: true });
  await search.fill(label);
  await search.press("Enter");
  await press(guest.getByRole("button", { name: discoveryVi.venues, exact: true }));
  await expect(guest.locator('[data-venue-id="' + venueId + '"]')).toHaveCount(0);
  await expect(guest.getByText(copy.venueEmpty, { exact: true })).toBeVisible();
}
