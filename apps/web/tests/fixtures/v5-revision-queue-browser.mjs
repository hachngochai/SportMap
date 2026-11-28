import { expect } from "@playwright/test";
import { participationVi as participation } from "../../src/i18n/participation-vi.ts";
import { sessionCapacityVi } from "../../src/i18n/session-capacity-vi.ts";
import { sessionLocationVi } from "../../src/i18n/session-location-vi.ts";
import { sessionPresetVi } from "../../src/i18n/session-presets-vi.ts";
import { sessionTermsVi } from "../../src/i18n/session-terms-vi.ts";

export async function checkRevisionQueue({ page, guest, partner, playerId, partnerId, db, press, navigate, screenshot, name }) {
  const [times] = (await db.query(`select
    to_char((now()+interval '4 days') at time zone 'Asia/Ho_Chi_Minh','YYYY-MM-DD"T"HH24:MI') as first,
    to_char((now()+interval '5 days') at time zone 'Asia/Ho_Chi_Minh','YYYY-MM-DD"T"HH24:MI') as moved`)).rows;
  const title = "Cầu lông QA đổi điều kiện " + name + " HẹnNhómCầuLôngBuổiTốiTạiNhàThiĐấuCôngCộng";
  await navigate(page, "/games/new?venue=sample-thao-dien");
  await page.locator('select[name="target_sport_id"]').selectOption("badminton");
  await page.getByRole("combobox", { name: sessionPresetVi.purpose, exact: true }).selectOption("doubles-social");
  await page.locator('input[name="game_name"]').fill(title);
  await page.locator('input[name="local_start"]').fill(times.first);
  await page.locator('input[name="slots"]').fill("1");
  await page.locator('input[name="host_plays"]').check();
  await page.locator('input[name="participant_limit"]').fill("4");
  await press(page.getByRole("button", { name: participation.create.submit, exact: true }));
  await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
  const path = new URL(page.url()).pathname, id = path.split("/").at(-1);
  const edit = path + "/edit", join = path + "/join", slot = "/my-games#slot-" + id;
  const read = async () => (await db.query(`select g.schedule_revision as revision,g.open_slots,
    (select p.status from sportmap.participations p where p.game_id=g.id and p.player_id=$2) as confirmed_actor,
    (select p.status from sportmap.participations p where p.game_id=g.id and p.player_id=$3) as waiting_actor,
    (select count(*)::int from sportmap.game_events e where e.game_id=g.id and e.kind='GameRescheduled') as revisions
    from sportmap.games g where g.id=$1`, [id, playerId, partnerId])).rows[0];
  const states = (revision, confirmed, waiting) => ({ revision, open_slots: 0, confirmed_actor: confirmed, waiting_actor: waiting, revisions: revision });
  const joinWaitlist = async (revised = false) => {
    if (revised) {
      await navigate(partner, path);
      await expect(partner.getByText(participation.slots.reapplyAfterRevision, { exact: true })).toBeVisible();
      await press(partner.getByRole("link", { name: participation.slots.joinWaitlist, exact: true }));
    } else await navigate(partner, join);
    await press(partner.getByRole("button", { name: participation.slots.joinWaitlist, exact: true }));
  };
  const restoreRequests = async revision => {
    await navigate(guest, path);
    await expect(guest.getByText(participation.slots.messages.needs_reconfirmation, { exact: true })).toBeVisible();
    await expect(guest.getByRole("link", { name: participation.slots.joinWaitlist, exact: true })).toHaveCount(0);
    const review = guest.getByRole("link", { name: participation.slots.reconfirm, exact: true });
    await expect(review).toHaveAttribute("href", slot);
    if (revision === 3) await screenshot("held-seat-reconfirmation-detail", guest);
    await press(review);
    const card = guest.locator("#slot-" + id);
    const confirm = card.getByRole("button", { name: participation.slots.reconfirm, exact: true });
    await expect(confirm).toBeVisible();
    if (revision === 1) await screenshot("capacity-revision-held-seat", guest);
    await press(confirm);
    await joinWaitlist(true);
    await expect.poll(read).toEqual(states(revision, "confirmed", "waitlisted"));
  };
  const changed = revision => expect.poll(read).toEqual(states(revision, "needs_reconfirmation", "schedule_changed"));

  await navigate(guest, join);
  await press(guest.getByRole("button", { name: participation.slots.request, exact: true }));
  await expect.poll(async () => (await read()).confirmed_actor).toBe("pending");
  await navigate(page, "/my-games");
  await press(page.locator("#tab-activity-action"));
  const request = page.locator("li").filter({ has: page.getByRole("heading", { name: title, exact: true }) });
  await press(request.getByRole("button", { name: participation.slots.approve, exact: true }));
  await expect.poll(async () => (await read()).confirmed_actor).toBe("confirmed");
  await joinWaitlist();
  await expect.poll(read).toEqual(states(0, "confirmed", "waitlisted"));

  await navigate(page, path + "/guests");
  await press(page.locator("summary").filter({ hasText: sessionCapacityVi.heading }));
  const capacity = page.locator("form").filter({ has: page.getByRole("button", { name: sessionCapacityVi.save, exact: true }) });
  await capacity.locator('input[name="participant_limit"]').fill("3");
  await capacity.locator('input[name="simultaneous"]').fill("2");
  await capacity.getByLabel(sessionCapacityVi.confirm, { exact: true }).check();
  await press(capacity.getByRole("button", { name: sessionCapacityVi.save, exact: true }));
  await changed(1);
  await restoreRequests(1);

  await navigate(page, edit);
  await press(page.locator("summary").filter({ hasText: sessionTermsVi.heading }));
  const terms = page.locator("form").filter({ has: page.getByRole("button", { name: sessionTermsVi.submit, exact: true }) });
  await terms.locator('select[name="fee"]').selectOption("estimate");
  await terms.locator('input[name="amount"]').fill("25000");
  await terms.getByLabel(sessionTermsVi.confirmFee).check();
  await press(terms.getByRole("button", { name: sessionTermsVi.submit, exact: true }));
  await changed(2);
  await restoreRequests(2);

  await navigate(page, edit);
  const schedule = page.locator("#schedule-form");
  await schedule.locator('input[name="local_start"]').fill(times.moved);
  await schedule.locator('select[name="location_kind"]').selectOption("facility");
  await schedule.locator('select[name="location_city_id"]').selectOption("ho-chi-minh-city");
  await schedule.locator('input[name="location_name"]').fill("Nhà tập QA chuyển sân");
  await schedule.locator('input[name="location_address"]').fill("Nhà thi đấu công cộng, cổng bên hông");
  await schedule.locator('input[name="location_lng"]').fill("106.735");
  await schedule.locator('input[name="location_lat"]').fill("10.805");
  await schedule.getByLabel(sessionLocationVi.acknowledge, { exact: true }).check();
  await schedule.locator('input[name="confirm"]').check();
  await press(schedule.getByRole("button", { name: participation.schedule.submit, exact: true }));
  await changed(3);
  await navigate(guest, path);
  await expect(guest.getByText(/^Nhà tập QA chuyển sân · /)).toBeVisible();
  await expect(guest.getByText(sessionLocationVi.labels.facility, { exact: true })).toBeVisible();
  await expect(guest.locator("main article time").first())
    .toHaveAttribute("datetime", new Date(times.moved + ":00+07:00").toISOString());
  expect((await db.query(`select revision from sportmap.game_schedule_history where game_id=$1 order by revision`, [id])).rows)
    .toEqual([{ revision: 0 }, { revision: 1 }, { revision: 2 }]);
  await screenshot("location-and-time-revision", guest);
  await restoreRequests(3);
  return { path, title };
}
