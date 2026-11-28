import { expect } from "@playwright/test";
import { activityGroupsVi as groups } from "../../src/i18n/activity-groups-vi.ts";
import { outdoorRouteVi as route } from "../../src/i18n/outdoor-route-vi.ts";
import { participationVi } from "../../src/i18n/participation-vi.ts";
import { productVi } from "../../src/i18n/product-vi.ts";
import { runningV5Vi as copy } from "../../src/i18n/running-v5-vi.ts";
import { sessionPresetVi } from "../../src/i18n/session-presets-vi.ts";
import { discoveryV2Vi } from "../../src/i18n/discovery-v2-vi.ts";
import { vi } from "../../src/i18n/vi.ts";
import { uxV4Vi } from "../../src/i18n/ux-v4-vi.ts";
import { checkEarlyDeparture } from "./v5-game-lifecycle-browser.mjs";

export async function checkRunningSession({ page, guest, db, playerId, press, navigate, screenshot, name }) {
  const [time] = (await db.query("select to_char((now()+interval '2 hours') at time zone 'Asia/Ho_Chi_Minh','YYYY-MM-DD\"T\"HH24:MI') as starts")).rows;
  const title = "Chạy dài ven hồ QA " + name;
  const town = "can-tho";
  await navigate(page, "/games/new");
  await page.locator("select[name=target_sport_id]").selectOption("running");
  await page.getByRole("combobox", { name: sessionPresetVi.purpose, exact: true }).selectOption("long");
  await page.locator("input[name=game_name]").fill(title);
  await page.locator("select[name=location_kind]").selectOption("meeting");
  await page.locator("select[name=location_city_id]").selectOption(town);
  await page.locator("input[name=location_name]").fill("Lối đi ven hồ QA");
  await page.locator("input[name=location_address]").fill("Cổng công cộng phía Tây");
  await page.locator("input[name=location_lng]").fill("105.783");
  await page.locator("input[name=location_lat]").fill("10.034");
  await page.locator("input[name=location_ack]").check();
  await page.locator("input[name=local_start]").fill(time.starts);
  await page.locator("input[name=slots]").fill("3");
  await page.locator("select[name=running_goal]").selectOption("groups");
  const ids = await page.locator("input[name=running_group]").evaluateAll(items => items.map(item => item.value));
  const setGroup = async (index, label, fast, slow, distance, quota) => {
    const prefix = "running_" + ids[index];
    for (const [field, value] of Object.entries({ label, fast, slow, short: distance, quota })) {
      await page.locator("input[name=" + prefix + "_" + field + "]").fill(value);
    }
  };
  await setGroup(0, "Nhóm Chậm", "7:30", "8:10", "5", "1");
  await setGroup(1, "Nhóm Dài", "5:30", "6:15", "14", "2");
  await page.locator("select[name=running_goal]").selectOption("duration");
  await expect(page.getByRole("spinbutton", { name: copy.minutes, exact: true })).toBeVisible();
  await expect(page.getByLabel(copy.groupLabel, { exact: true }).first()).toBeHidden();
  await page.locator("select[name=running_goal]").selectOption("groups");
  await expect(page.getByLabel(copy.groupLabel, { exact: true }).first()).toHaveValue("Nhóm Chậm");
  await page.locator("select[name=route_regroup]").selectOption("wait");
  await page.locator("input[name=route_regroup_at]").fill("Trạm nước cạnh lối đi");
  await page.locator("input[name=route_landmark]").fill("Cổng Tây, gặp nhóm bên đường dạo");
  await page.locator("input[name=route_link]").fill("https://example.test/loop");
  const startWidth = page.viewportSize().width;
  if (startWidth < 500) {
    await page.setViewportSize({ width: 320, height: 844 });
    await page.getByText(copy.newPaceGroup(1), { exact: true }).scrollIntoViewIfNeeded();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    await screenshot("running-create-320");
    await page.setViewportSize({ width: startWidth, height: 844 });
  } else {
    await page.getByText(copy.newPaceGroup(1), { exact: true }).scrollIntoViewIfNeeded();
    await screenshot("running-create");
  }
  await press(page.getByRole("button", { name: participationVi.create.submit, exact: true }));
  await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
  const path = new URL(page.url()).pathname, id = path.split("/").at(-1);
  await expect(page.getByText(route.gatheringTime, { exact: false })).toBeVisible();
  await expect(page.getByText(route.departure, { exact: false })).toBeVisible();
  await expect(page.getByText("Nhóm Chậm · 7:30–8:10/km", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: route.routeLink, exact: true })).toHaveAttribute("href", "https://example.test/loop");
  await screenshot("running-detail");

  await navigate(guest, "/");
  await guest.getByRole("combobox", { name: vi.sportFilter, exact: true }).selectOption("running");
  const query = guest.getByRole("combobox", { name: uxV4Vi.search, exact: true });
  await query.fill(title);
  await query.press("Enter");
  const card = guest.locator("article#game-card-" + id);
  await expect(card).toBeVisible();
  const filterBy = async (fast, slow) => {
    await press(guest.locator(".discovery-toolbar").getByRole("button", { name: /^Pace & cự ly/ }));
    const dialog = guest.getByRole("dialog");
    await dialog.getByLabel(discoveryV2Vi.distanceKm).fill("7");
    await dialog.getByLabel(discoveryV2Vi.paceMin).fill(fast);
    await dialog.getByLabel(discoveryV2Vi.paceMax).fill(slow);
    await press(dialog.getByRole("button", { name: discoveryV2Vi.applyMetrics, exact: true }));
    await expect(dialog).toHaveCount(0);
  };
  await filterBy("5:30", "6:00");
  await expect(card).toHaveCount(0);
  await filterBy("7:45", "8:00");
  await expect(card).toBeVisible();
  await press(card.locator(".card-actions a"));
  await guest.locator("select[name=chosen_group]").selectOption(ids[0]);
  await press(guest.getByRole("button", { name: participationVi.slots.request, exact: true }));
  await expect(guest.getByText(participationVi.slots.messages.pending, { exact: true })).toBeVisible();

  await navigate(page, "/my-games");
  const pending = page.locator("li").filter({ has: page.getByRole("heading", { name: title, exact: true }) })
    .filter({ has: page.getByRole("button", { name: participationVi.slots.approve, exact: true }) });
  await expect(pending.getByText("Nhóm Chậm", { exact: true })).toBeVisible();
  await press(pending.getByRole("button", { name: participationVi.slots.approve, exact: true }));
  const slot = async () => (await db.query("select p.status,g.open_slots,s.group_id from sportmap.games g "
    + "join sportmap.participations p on p.game_id=g.id join sportmap.activity_group_selections s on s.game_id=p.game_id and s.player_id=p.player_id "
    + "where g.id=$1 and p.player_id=$2", [id, playerId])).rows[0];
  await expect.poll(slot).toEqual({ status: "confirmed", open_slots: 2, group_id: ids[0] });

  await navigate(guest, "/my-games");
  const playerCard = guest.locator("#slot-" + id);
  await press(guest.getByRole("tab", { name: productVi.upcoming, exact: true }));
  await press(playerCard.getByRole("link", { name: groups.change, exact: true }));
  await expect(guest.locator("select[name=chosen_group]")).toHaveValue(ids[0]);
  await guest.locator("select[name=chosen_group]").selectOption(ids[1]);
  await press(guest.getByRole("button", { name: groups.save, exact: true }));
  await expect(guest.getByRole("status").filter({ hasText: groups.saved })).toBeVisible();
  await expect.poll(slot).toEqual({ status: "confirmed", open_slots: 2, group_id: ids[1] });

  await navigate(page, path + "/edit");
  const revision = page.locator("summary").filter({ hasText: copy.revision.heading });
  await press(revision);
  const edit = page.locator("form").filter({ has: page.getByRole("button", { name: copy.revision.submit, exact: true }) });
  await edit.locator("select[name=route_shape]").selectOption("one-way");
  await edit.locator("input[name=route_finish]").fill("Mái che phía Đông");
  await edit.locator("input[name=route_landmark]").fill("Tránh đoạn đường đang đóng");
  await edit.getByLabel(copy.revision.confirm, { exact: true }).check();
  await press(edit.getByRole("button", { name: copy.revision.submit, exact: true }));
  await expect(edit.getByRole("status")).toHaveText(copy.revision.rescheduled);
  await expect.poll(slot).toMatchObject({ status: "needs_reconfirmation", open_slots: 2 });

  await navigate(guest, "/my-games");
  await press(playerCard.getByRole("link", { name: groups.review, exact: true }));
  await expect(guest.getByText("Một chiều · Mái che phía Đông", { exact: true })).toBeVisible();
  await expect(guest.getByText("Tránh đoạn đường đang đóng", { exact: true })).toBeVisible();
  await expect(guest.locator("select[name=chosen_group]")).toHaveValue(ids[1]);
  await press(guest.getByRole("button", { name: participationVi.slots.reconfirm, exact: true }));
  await expect(guest.getByText(participationVi.slots.messages.confirmed, { exact: true })).toBeVisible();
  await expect.poll(slot).toEqual({ status: "confirmed", open_slots: 2, group_id: ids[1] });

  await checkEarlyDeparture({ page, guest, db, path, press, navigate, screenshot, label: "running-departure" });
  return path;
}

export async function checkTrailRun({ page, guest, db, playerId, press, navigate, screenshot, name }) {
  const [{ starts }] = (await db.query(`select to_char((now()+interval '5 hours')
    at time zone 'Asia/Ho_Chi_Minh','YYYY-MM-DD"T"HH24:MI') as starts`)).rows;
  const title = "Chạy đường mòn QA " + name;
  const turnaround = "Trạm gác trên đỉnh dốc";
  const elevationSource = "Bản đo từ tuyến QA";
  await navigate(page, "/games/new");
  await page.locator("select[name=target_sport_id]").selectOption("running");
  await page.getByRole("combobox", { name: sessionPresetVi.purpose, exact: true }).selectOption("trail");
  await page.locator("select[name=location_kind]").selectOption("meeting");
  await page.locator("select[name=location_city_id]").selectOption("can-tho");
  const fields = {
    game_name: title, local_start: starts, slots: "2", location_name: "Lối vào đường mòn QA",
    location_address: "Cổng công cộng cạnh lối đi", location_lng: "105.783", location_lat: "10.034",
  };
  for (const [key, value] of Object.entries(fields)) await page.locator(`input[name=${key}]`).fill(value);
  await page.locator("input[name=location_ack]").check();
  await page.locator("select[name=running_goal]").selectOption("distance");
  await page.locator("input[name=running_distance_short]").fill("6,25");
  await page.locator("select[name=route_shape]").selectOption("out-and-back");
  await page.locator("input[name=route_turnaround]").fill(turnaround);
  await expect(page.locator("select[name=running_surface]")).toHaveValue("trail");
  await page.locator("input[name=running_elevation]").fill("310");
  const source = page.locator("input[name=running_elevation_source]");
  await expect(source).toBeVisible();
  expect(await source.evaluate(input => input.validity.valueMissing)).toBe(true);
  await source.fill(elevationSource);
  await press(page.getByRole("button", { name: participationVi.create.submit, exact: true }));
  await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
  const id = new URL(page.url()).pathname.split("/").at(-1);

  await navigate(guest, "/");
  await guest.getByRole("combobox", { name: vi.sportFilter, exact: true }).selectOption("running");
  const query = guest.getByRole("combobox", { name: uxV4Vi.search, exact: true });
  await query.fill(title);
  await query.press("Enter");
  const card = guest.locator("article#game-card-" + id);
  await expect(card).toBeVisible();
  const filterFormat = async value => {
    await press(guest.locator(".discovery-toolbar").getByRole("button", { name: /^Pace & cự ly/ }));
    const dialog = guest.getByRole("dialog");
    await dialog.getByRole("combobox", { name: discoveryV2Vi.format, exact: true }).selectOption(value);
    await press(dialog.getByRole("button", { name: discoveryV2Vi.applyMetrics, exact: true }));
    await expect(dialog).toHaveCount(0);
  };
  await filterFormat("road");
  await expect(card).toHaveCount(0);
  await filterFormat("trail");
  await expect(card).toBeVisible();
  await press(card.getByRole("link", { name: title, exact: true }));
  await expect(guest.getByRole("heading", { name: title, exact: true })).toBeVisible();
  const summary = guest.getByText(/^Trail · 6,25 km · /);
  await expect(summary).toHaveCount(1);
  await expect(summary).toBeVisible();
  await expect(guest.locator("[data-game-actions]")).toHaveAttribute("aria-busy", "false");
  expect(await summary.evaluate(node => Boolean(node.compareDocumentPosition(document.querySelector("[data-game-actions]"))
    & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
  await expect(guest.getByText(copy.surfaces.trail, { exact: true })).toBeVisible();
  await expect(guest.getByText(copy.elevationValue(310) + " · " + elevationSource, { exact: true })).toBeVisible();
  const turn = guest.getByText(route.turnaround + " · " + turnaround, { exact: true });
  await expect(turn).toBeVisible();
  await turn.scrollIntoViewIfNeeded();
  await screenshot("trail-terrain-and-turnaround", guest);
  await press(guest.getByRole("link", { name: vi.requestSlotLink, exact: true }));
  await press(guest.getByRole("button", { name: participationVi.slots.request, exact: true }));
  await expect(guest.getByText(participationVi.slots.messages.pending, { exact: true })).toBeVisible();
  await navigate(page, "/my-games");
  const request = page.locator("li").filter({ has: page.getByRole("heading", { name: title, exact: true }) })
    .filter({ has: page.getByRole("button", { name: participationVi.slots.approve, exact: true }) });
  await press(request.getByRole("button", { name: participationVi.slots.approve, exact: true }));
  await expect.poll(async () => (await db.query(`select p.status, g.open_slots from sportmap.participations p
    join sportmap.games g on g.id=p.game_id where p.game_id=$1 and p.player_id=$2`, [id, playerId])).rows[0])
    .toEqual({ status: "confirmed", open_slots: 1 });
}

export async function checkRunningWorkouts({ page, guest, db, playerId, press, navigate, screenshot, name }) {
  const [times] = (await db.query(`select
    to_char((now()+interval '6 hours') at time zone 'Asia/Ho_Chi_Minh','YYYY-MM-DD"T"HH24:MI') as easy,
    to_char((now()+interval '7 hours') at time zone 'Asia/Ho_Chi_Minh','YYYY-MM-DD"T"HH24:MI') as interval`)).rows;
  const keyword = "Chạy QA cùng công viên " + name;
  const titleEasy = keyword + " nhẹ";
  const titleInterval = keyword + " biến tốc";
  const workout = "Khởi động 10 phút. Chạy nhanh 6 lượt, đi nhẹ giữa các lượt.";
  const meeting = "Quầy nước trước cổng chính";
  const easyEntrance = "Cổng chính công viên QA";
  const intervalEntrance = "Cổng Tây công viên QA";
  const createRun = async ({ preset, title, minutes, start, entrance, longitude }, setPlan) => {
    await navigate(page, "/games/new");
    await page.locator("select[name=target_sport_id]").selectOption("running");
    await page.getByRole("combobox", { name: sessionPresetVi.purpose, exact: true }).selectOption(preset);
    await page.locator("select[name=location_kind]").selectOption("meeting");
    await page.locator("select[name=location_city_id]").selectOption("can-tho");
    const fields = {
      game_name: title, local_start: start, slots: "2", location_name: entrance,
      location_address: "Lối đi công cộng cạnh công viên", location_lng: longitude, location_lat: "10.034",
      running_minutes: minutes,
    };
    for (const [field, value] of Object.entries(fields)) await page.locator(`input[name=${field}]`).fill(value);
    await page.locator("input[name=location_ack]").check();
    await setPlan();
    await press(page.getByRole("button", { name: participationVi.create.submit, exact: true }));
    await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
    return new URL(page.url()).pathname.split("/").at(-1);
  };
  const setPace = async parts => {
    await press(page.locator("summary").filter({ hasText: copy.pace }));
    for (const [field, value] of Object.entries(parts)) await page.locator(`input[name=running_${field}]`).fill(value);
  };
  const easy = await createRun({ preset: "easy", title: titleEasy, minutes: "40", start: times.easy,
    entrance: easyEntrance, longitude: "105.783" }, async () => {
    await expect(page.getByLabel(copy.welcome, { exact: true })).toBeChecked();
    await expect(page.getByLabel(copy.runWalk, { exact: true })).toBeChecked();
    await page.locator("select[name=route_regroup]").selectOption("wait");
    await page.locator("input[name=route_regroup_at]").fill(meeting);
    await setPace({ steady_fast: "8:00", steady_slow: "8:45" });
  });
  const interval = await createRun({ preset: "workout", title: titleInterval, minutes: "55", start: times.interval,
    entrance: intervalEntrance, longitude: "105.785" }, async () => {
    await expect(page.locator("select[name=running_program]")).toHaveValue("interval");
    await expect(page.locator("input[name=running_steady_fast]")).toHaveCount(0);
    await page.locator("textarea[name=running_workout]").fill(workout);
    await setPace({ fast_fast: "4:00", fast_slow: "4:25", recovery_fast: "7:00", recovery_slow: "7:30" });
  });

  await navigate(guest, "/");
  await guest.getByRole("combobox", { name: vi.sportFilter, exact: true }).selectOption("running");
  const query = guest.getByRole("combobox", { name: uxV4Vi.search, exact: true });
  await query.fill("Cần Thơ");
  const regions = guest.getByRole("group", { name: uxV4Vi.groups.region, exact: true });
  await press(regions.getByRole("option", { name: "Thành phố Cần Thơ", exact: true }));
  await query.fill(keyword);
  await query.press("Enter");
  const easyCard = guest.locator("#game-card-" + easy);
  const intervalCard = guest.locator("#game-card-" + interval);
  await expect(easyCard).toBeVisible();
  await expect(intervalCard).toBeVisible();
  await expect(easyCard.locator("time")).toHaveAttribute("datetime", new Date(times.easy + ":00+07:00").toISOString());
  await expect(intervalCard.locator("time")).toHaveAttribute("datetime", new Date(times.interval + ":00+07:00").toISOString());
  await expect(easyCard.locator(".card-venue")).toContainText(easyEntrance);
  await expect(intervalCard.locator(".card-venue")).toContainText(intervalEntrance);
  const paceFilter = async (fast, slow) => {
    await press(guest.locator(".discovery-toolbar").getByRole("button", { name: /^Pace & cự ly/ }));
    const dialog = guest.getByRole("dialog");
    await dialog.getByLabel(discoveryV2Vi.paceMin).fill(fast);
    await dialog.getByLabel(discoveryV2Vi.paceMax).fill(slow);
    await press(dialog.getByRole("button", { name: discoveryV2Vi.applyMetrics, exact: true }));
    await expect(dialog).toHaveCount(0);
    await expect(guest.locator(".discovery-results")).toHaveAttribute("aria-busy", "false");
  };
  await paceFilter("4:05", "4:20");
  await expect(intervalCard).toHaveCount(0);
  await expect(easyCard).toHaveCount(0);
  await paceFilter("8:10", "8:25");
  await expect(easyCard).toBeVisible();
  await expect(intervalCard).toHaveCount(0);
  await press(easyCard.getByRole("link", { name: titleEasy, exact: true }));
  const welcome = guest.getByText(copy.welcome + " · " + copy.runWalk, { exact: true });
  await expect(welcome).toBeVisible();
  await welcome.scrollIntoViewIfNeeded();
  await screenshot("running-easy-run-walk", guest);
  await expect(guest.getByText(route.regroups.wait + " · " + meeting, { exact: true })).toBeVisible();
  await press(guest.getByRole("link", { name: vi.requestSlotLink, exact: true }));
  await press(guest.getByRole("button", { name: participationVi.slots.request, exact: true }));
  await expect(guest.getByText(participationVi.slots.messages.pending, { exact: true })).toBeVisible();

  await navigate(guest, "/");
  await guest.getByRole("combobox", { name: vi.sportFilter, exact: true }).selectOption("running");
  await query.fill(titleInterval);
  await query.press("Enter");
  await press(intervalCard.getByRole("link", { name: titleInterval, exact: true }));
  const main = guest.getByRole("main");
  await expect(main.getByText(workout, { exact: true })).toBeVisible();
  await expect(main.getByText("Pace đoạn nhanh · 4:00–4:25/km", { exact: true })).toBeVisible();
  const recovery = main.getByText("Pace hồi phục · 7:00–7:30/km", { exact: true });
  await expect(recovery).toBeVisible();
  await recovery.scrollIntoViewIfNeeded();
  await screenshot("running-interval-segments", guest);
  await press(guest.getByRole("link", { name: vi.requestSlotLink, exact: true }));
  await press(guest.getByRole("button", { name: participationVi.slots.request, exact: true }));
  await expect(guest.getByText(participationVi.slots.messages.pending, { exact: true })).toBeVisible();

  await navigate(page, "/my-games");
  await press(page.locator("#tab-activity-action"));
  for (const [gameId, title] of [[easy, titleEasy], [interval, titleInterval]]) {
    const request = page.locator("#activity-action li")
      .filter({ has: page.getByRole("heading", { name: title, exact: true }) });
    await press(request.getByRole("button", { name: participationVi.slots.approve, exact: true }));
    await expect.poll(async () => (await db.query(`select p.status, g.open_slots from sportmap.participations p
      join sportmap.games g on g.id=p.game_id where p.game_id=$1 and p.player_id=$2`, [gameId, playerId])).rows[0])
      .toEqual({ status: "confirmed", open_slots: 1 });
    await expect(request).toHaveCount(0);
  }
}
