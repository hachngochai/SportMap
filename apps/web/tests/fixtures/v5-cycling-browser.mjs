import { expect } from "@playwright/test";
import { activityGroupsVi } from "../../src/i18n/activity-groups-vi.ts";
import { cyclingV5Vi as copy } from "../../src/i18n/cycling-v5-vi.ts";
import { discoveryV2Vi } from "../../src/i18n/discovery-v2-vi.ts";
import { outdoorRouteVi as route } from "../../src/i18n/outdoor-route-vi.ts";
import { participationVi } from "../../src/i18n/participation-vi.ts";
import { productVi } from "../../src/i18n/product-vi.ts";
import { sessionPresetVi } from "../../src/i18n/session-presets-vi.ts";
import { uxV4Vi } from "../../src/i18n/ux-v4-vi.ts";
import { vi } from "../../src/i18n/vi.ts";
import { chatVi } from "../../src/i18n/chat-vi.ts";
import { directChatVi } from "../../src/i18n/direct-chat-vi.ts";
import { cancelHostedSession, checkEarlyDeparture, openCancellationNotice } from "./v5-game-lifecycle-browser.mjs";

async function askRideHost({ page, guest, db, playerId, press, navigate, screenshot, path, id }) {
  try {
    await navigate(guest, path);
    const ask = guest.getByRole("link", { name: directChatVi.contactHost, exact: true });
    await press(ask);
    await expect(guest.getByRole("heading", { name: directChatVi.title, exact: true })).toBeVisible();
    await press(guest.getByRole("button", { name: directChatVi.contactHost, exact: true }));
    await expect(guest).toHaveURL(/\/players\/chat\/[a-f0-9-]{36}$/);
    const thread = new URL(guest.url()).pathname;
    const message = "Mình mới đi đoàn. Thuê xe và cần chuẩn bị gì cho buổi QA?";
    await guest.getByRole("textbox", { name: chatVi.message, exact: true }).fill(message);
    await press(guest.getByRole("button", { name: chatVi.send, exact: true }));
    await expect(guest.getByText(directChatVi.waiting, { exact: true })).toBeVisible();
    expect((await db.query(`select count(*)::int n from sportmap.participations where game_id=$1 and player_id=$2`, [id, playerId])).rows[0].n).toBe(0);

    await navigate(page, "/notifications");
    await press(page.locator(`a[href="${thread}?from=inbox"]`));
    await expect(page.locator("ol").getByText(message, { exact: false })).toBeVisible();
    await press(page.getByRole("button", { name: directChatVi.accept, exact: true }));
    const reply = "Nhóm có người chốt đoàn. Bạn liên hệ nơi cho thuê trước một ngày.";
    await page.getByRole("textbox", { name: chatVi.message, exact: true }).fill(reply);
    await press(page.getByRole("button", { name: chatVi.send, exact: true }));
    await expect(page.locator("ol").getByText(reply, { exact: false })).toBeVisible();
    await navigate(guest, thread);
    await expect(guest.locator("ol").getByText(reply, { exact: false })).toBeVisible();
    await screenshot("cycling-novice-conversation", guest);
    expect((await db.query(`select count(*)::int n from sportmap.participations where game_id=$1 and player_id=$2`, [id, playerId])).rows[0].n).toBe(0);
  } finally {
    const { rows } = await db.query(`select id from sportmap.player_invites where source_game_id=$1 and sender_id=$2`, [id, playerId]);
    for (const { id } of rows) {
      await db.query("delete from sportmap.user_notifications where target_path=$1", ["/players/chat/" + id]);
      await db.query("delete from sportmap.player_invites where id=$1", [id]);
    }
  }
}

export async function checkCyclingSession({ page, guest, db, playerId, press, navigate, screenshot, name }) {
  const [time] = (await db.query("select to_char((now()+interval '4 hours') at time zone 'Asia/Ho_Chi_Minh','YYYY-MM-DD\"T\"HH24:MI') as starts")).rows;
  const title = "Đạp ven sông QA " + name;
  await navigate(page, "/games/new");
  await page.locator("select[name=target_sport_id]").selectOption("cycling");
  await page.getByRole("combobox", { name: sessionPresetVi.purpose, exact: true }).selectOption("road");
  await page.locator("input[name=game_name]").fill(title);
  await page.locator("select[name=location_kind]").selectOption("meeting");
  await page.locator("select[name=location_city_id]").selectOption("can-tho");
  await page.locator("input[name=location_name]").fill("Cổng bờ kè QA");
  await page.locator("input[name=location_address]").fill("Lối vào công cộng");
  await page.locator("input[name=location_lng]").fill("105.783");
  await page.locator("input[name=location_lat]").fill("10.034");
  await page.locator("input[name=location_ack]").check();
  await page.locator("input[name=local_start]").fill(time.starts);
  await page.locator("input[name=slots]").fill("3");
  await page.locator("select[name=ride_speed_kind]").selectOption("groups");
  await page.locator("select[name=ride_speed_basis]").selectOption("moving-average");
  const ids = await page.locator("input[name=ride_group]").evaluateAll(items => items.map(item => item.value));
  for (const [index, values] of [[0, { label: "Nhóm Đều", low: "20", high: "22", distance: "25", quota: "1" }],
    [1, { label: "Nhóm Nhanh", low: "28", high: "31", distance: "50", quota: "2" }]]) {
    for (const [field, value] of Object.entries(values)) await page.locator("input[name=ride_" + ids[index] + "_" + field + "]").fill(value);
  }
  await page.locator("select[name=ride_electric]").selectOption("host-review");
  await page.locator("input[name=ride_beginner]").check();
  await page.locator("select[name=route_shape]").selectOption("one-way");
  await page.locator("input[name=route_finish]").fill("Bến phà QA");
  await page.locator("input[name=ride_return]").fill("Xe buýt tuyến địa phương");
  await page.locator("select[name=route_regroup]").selectOption("no-drop");
  await page.locator("input[name=route_leader]").fill("An");
  await page.locator("input[name=route_sweep]").fill("Hà");
  await page.locator("input[name=route_return_early]").fill("Báo chủ buổi trong chat");
  await press(page.locator("summary").filter({ hasText: copy.arrival }));
  await page.locator("input[name=ride_has_waypoint]").check();
  await page.locator("input[name=ride_waypoint]").fill("Cầu nhỏ QA");
  await page.locator("input[name=ride_waypoint_after]").fill("35");
  await press(page.locator("summary").filter({ hasText: copy.logistics }));
  await page.locator("input[name=ride_has_rental]").check();
  await page.locator("input[name=ride_rental_name]").fill("Đơn vị thuê QA");
  await page.locator("input[name=ride_rental_link]").fill("https://example.test/rental");
  await page.locator("input[name=ride_rental_advance]").fill("Liên hệ trước một ngày");
  await page.locator("select[name=ride_support]").selectOption("peer-repair");
  const width = page.viewportSize().width;
  if (width < 500) {
    await page.setViewportSize({ width: 320, height: 844 });
    await page.locator("input[name=ride_waypoint]").scrollIntoViewIfNeeded();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    await screenshot("cycling-create-320");
    await page.setViewportSize({ width, height: 844 });
  }
  await press(page.getByRole("button", { name: participationVi.create.submit, exact: true }));
  await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
  const path = new URL(page.url()).pathname, id = path.split("/").at(-1);
  await expect(page.getByText("Một chiều · Bến phà QA", { exact: true })).toBeVisible();
  await expect(page.getByText("Xe buýt tuyến địa phương", { exact: false })).toBeVisible();
  await expect(page.getByText(copy.speedBases["moving-average"], { exact: true })).toBeVisible();
  await expect(page.getByText("Nhóm Đều · 20–22 km/h", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Đơn vị thuê QA", exact: true })).toHaveAttribute("href", "https://example.test/rental");
  await screenshot("cycling-detail");
  await askRideHost({ page, guest, db, playerId, press, navigate, screenshot, path, id });

  await navigate(guest, "/");
  await guest.getByRole("combobox", { name: vi.sportFilter, exact: true }).selectOption("cycling");
  const search = guest.getByRole("combobox", { name: uxV4Vi.search, exact: true });
  await search.fill(title);
  await search.press("Enter");
  const card = guest.locator("article#game-card-" + id);
  await expect(card).toBeVisible();
  const filter = async (speed, distance) => {
    await press(guest.locator(".discovery-toolbar").getByRole("button", { name: /^Tốc độ & cự ly/ }));
    const dialog = guest.getByRole("dialog");
    await dialog.getByLabel(discoveryV2Vi.distanceKm).fill(distance);
    await dialog.getByLabel(discoveryV2Vi.speedMin).fill(speed);
    await press(dialog.getByRole("button", { name: discoveryV2Vi.applyMetrics, exact: true }));
    await expect(dialog).toHaveCount(0);
  };
  await filter("27", "30");
  await expect(card).toHaveCount(0);
  await filter("21", "30");
  await expect(card).toBeVisible();
  await press(card.locator(".card-actions a"));
  await expect(guest).toHaveURL(url => url.pathname === path + "/join");
  await expect(guest.getByText(copy.beginnerHelp, { exact: false })).toBeVisible();
  await expect(guest.getByRole("link", { name: "Đơn vị thuê QA", exact: true })).toHaveAttribute("href", "https://example.test/rental");
  const rentalTerms = guest.getByText(copy.rentalIntro + " Liên hệ trước một ngày", { exact: true });
  await expect(rentalTerms).toBeVisible();
  await rentalTerms.scrollIntoViewIfNeeded();
  await screenshot("cycling-novice-rental", guest);
  await guest.locator("select[name=cycling_entry_bike]").selectOption("road");
  await guest.locator("input[name=cycling_entry_electric]").check();
  await guest.locator("select[name=cycling_entry_arrival]").selectOption("waypoint");
  await guest.locator("select[name=chosen_group]").selectOption(ids[0]);
  await expect(guest.getByText(copy.entry.review, { exact: true })).toBeVisible();
  await press(guest.getByRole("button", { name: participationVi.slots.request, exact: true }));
  await expect(guest.getByText(participationVi.slots.messages.pending, { exact: true })).toBeVisible();

  await navigate(page, "/my-games");
  const item = page.locator("li").filter({ has: page.getByRole("heading", { name: title, exact: true }) });
  const application = item.filter({ has: page.getByRole("button", { name: participationVi.slots.approve, exact: true }) });
  await expect(application.getByText(copy.entry.waypoint + " · Cầu nhỏ QA", { exact: true })).toBeVisible();
  await press(application.getByRole("button", { name: participationVi.slots.approve, exact: true }));
  const state = async () => (await db.query("select p.status,g.open_slots,e.arrival,e.review from sportmap.games g "
    + "join sportmap.participations p on p.game_id=g.id join sportmap.cycling_entries e on e.game_id=g.id and e.player_id=p.player_id "
    + "where g.id=$1 and p.player_id=$2", [id, playerId])).rows[0];
  await expect.poll(state).toEqual({ status: "confirmed", open_slots: 2, arrival: "waypoint", review: null });

  await navigate(page, path + "/edit");
  await press(page.locator("summary").filter({ hasText: copy.revision.heading }));
  const edit = page.locator("form").filter({ has: page.getByRole("button", { name: copy.revision.submit, exact: true }) });
  await press(edit.locator("summary").filter({ hasText: copy.arrival }));
  await edit.locator("input[name=ride_waypoint]").fill("Cầu phía Đông QA");
  await edit.locator("input[name=route_landmark]").fill("Đường ven sông đóng, đi đường tránh phía Đông");
  await edit.getByLabel(copy.revision.confirm, { exact: true }).check();
  await press(edit.getByRole("button", { name: copy.revision.submit, exact: true }));
  await expect(edit.getByRole("status")).toHaveText(copy.revision.rescheduled);
  await expect.poll(state).toMatchObject({ status: "needs_reconfirmation", open_slots: 2 });
  await navigate(guest, "/my-games");
  const reservation = guest.locator("#slot-" + id);
  await press(reservation.getByRole("link", { name: activityGroupsVi.review, exact: true }));
  await expect(guest.locator("select[name=cycling_entry_arrival]")).toHaveValue("waypoint");
  await expect(guest.getByText(/^Cầu phía Đông QA ·/).first()).toBeVisible();
  await expect(guest.getByText("Đường ven sông đóng, đi đường tránh phía Đông", { exact: true })).toBeVisible();
  await press(guest.getByRole("button", { name: participationVi.slots.reconfirm, exact: true }));
  await expect(guest.getByRole("status").filter({ hasText: copy.entry.hostPending })).toBeVisible();
  await expect.poll(state).toMatchObject({ status: "needs_reconfirmation", review: "requested", open_slots: 2 });

  await navigate(page, "/my-games");
  const review = item.filter({ has: page.getByRole("button", { name: copy.entry.hostReview, exact: true }) });
  await expect(review.getByText(copy.entry.waypoint + " · Cầu phía Đông QA", { exact: true })).toBeVisible();
  await screenshot("cycling-host-review");
  await press(review.getByRole("button", { name: copy.entry.hostReview, exact: true }));
  await expect.poll(state).toEqual({ status: "confirmed", open_slots: 2, arrival: "waypoint", review: null });

  await navigate(guest, "/my-games");
  await press(guest.getByRole("tab", { name: productVi.upcoming, exact: true }));
  await expect(reservation.getByText(participationVi.slots.messages.confirmed, { exact: true })).toBeVisible();
  await navigate(page, path);
  await expect(page.getByText(route.gatheringTime, { exact: false })).toBeVisible();
  await checkEarlyDeparture({ page, guest, db, path, press, navigate, screenshot, label: "cycling-departure" });
}

export async function checkCyclingFormats({ page, guest, partner, db, playerId, press, navigate, screenshot, name }) {
  const [time] = (await db.query(`select to_char((now()+interval '1 day') at time zone 'Asia/Ho_Chi_Minh','YYYY-MM-DD"T"HH24:MI') as start`)).rows;
  const titlePrefix = "Đạp QA ba tuyến " + name;
  const rides = [
    { host: page, preset: "social", format: "road", terrain: "flat", technical: null, regroup: "no-drop",
      bikes: ["road", "hybrid", "gravel", "mtb"], rider: "hybrid", electric: "allowed" },
    { host: partner, preset: "gravel", format: "gravel", terrain: "mixed", technical: "uneven", regroup: "own-pace",
      bikes: ["gravel", "mtb"], rider: "gravel", electric: "allowed" },
    { host: partner, preset: "mtb", format: "mtb", terrain: "hills", technical: "technical", regroup: "own-pace",
      bikes: ["mtb"], rider: "mtb", electric: "excluded" },
  ];
  for (const ride of rides) {
    const host = ride.host;
    ride.title = titlePrefix + " · " + copy.programs[ride.preset];
    await navigate(host, "/games/new?venue=sample-cycling");
    await host.locator("select[name=target_sport_id]").selectOption("cycling");
    await host.getByRole("combobox", { name: sessionPresetVi.purpose, exact: true }).selectOption(ride.preset);
    await host.locator("input[name=game_name]").fill(ride.title);
    await host.locator("input[name=local_start]").fill(time.start);
    await host.locator("input[name=slots]").fill("2");
    await expect(host.locator("[name=ride_format]")).toHaveValue(ride.format);
    await host.locator("select[name=ride_terrain]").selectOption(ride.terrain);
    if (ride.technical) await host.locator("select[name=ride_technical]").selectOption(ride.technical);
    else await expect(host.locator("select[name=ride_technical]")).toBeDisabled();
    expect(await host.locator("input[name=ride_bike]:checked").evaluateAll(fields => fields.map(field => field.value))).toEqual(ride.bikes);
    await host.locator("select[name=ride_electric]").selectOption(ride.electric);
    await host.locator("select[name=ride_speed_kind]").selectOption("range");
    await host.locator("input[name=ride_speed_low]").fill("17,5");
    await host.locator("input[name=ride_speed_high]").fill("20");
    await host.locator("select[name=route_regroup]").selectOption(ride.regroup);
    if (ride.regroup === "no-drop") {
      await expect(host.locator("input[name=route_sweep]")).toHaveAttribute("required", "");
      await host.locator("input[name=route_leader]").fill("Dẫn đoàn QA");
      await host.locator("input[name=route_sweep]").fill("Chốt đoàn QA");
      await host.locator("input[name=route_return_early]").fill("Báo chốt đoàn trước khi rời");
    }
    await press(host.getByRole("button", { name: participationVi.create.submit, exact: true }));
    await expect(host.getByRole("heading", { name: ride.title, exact: true })).toBeVisible();
    ride.id = new URL(host.url()).pathname.split("/").at(-1);
    const [stored] = (await db.query(`select sport_domain,brief->'cycling' as ride from sportmap.games where id=$1`, [ride.id])).rows;
    expect(stored.sport_domain).toMatchObject({ formatId: ride.format, context: { terrain: ride.terrain, regroup: ride.regroup } });
    expect(stored.sport_domain).not.toHaveProperty("systemId");
    expect(stored.ride).toMatchObject({ bikes: ride.bikes, terrain: ride.terrain, technical: ride.technical, electric: ride.electric,
      speed: { kind: "range", basis: "rolling", range: { low: 175, high: 200 } }, route: { regroup: ride.regroup } });
  }

  for (const ride of rides) {
    await navigate(guest, "/");
    await guest.getByRole("combobox", { name: vi.sportFilter, exact: true }).selectOption("cycling");
    const search = guest.getByRole("combobox", { name: uxV4Vi.search, exact: true });
    await search.fill(titlePrefix);
    await search.press("Enter");
    const card = item => guest.locator("#game-card-" + item.id);
    for (const item of rides) await expect(card(item)).toBeVisible();
    await press(guest.locator(".discovery-toolbar").getByRole("button", { name: /^Tốc độ & cự ly/ }));
    const picker = guest.getByRole("dialog");
    await picker.getByLabel(discoveryV2Vi.speedMin).fill("18");
    await press(picker.getByText(discoveryV2Vi.context, { exact: true }));
    await picker.getByRole("combobox", { name: "Cách đi nhóm", exact: true }).selectOption(ride.regroup);
    if (ride.technical) {
      await picker.getByRole("combobox", { name: discoveryV2Vi.format, exact: true }).selectOption(ride.format);
      await picker.getByRole("combobox", { name: "Loại xe", exact: true }).selectOption(ride.rider);
    }
    await press(picker.getByRole("button", { name: discoveryV2Vi.applyMetrics, exact: true }));
    for (const item of rides.filter(item => item !== ride)) await expect(card(item)).toHaveCount(0);
    const summary = card(ride).getByText(new RegExp("^" + copy.programs[ride.preset] + " ·"));
    await expect(summary).toContainText(route.regroups[ride.regroup]);
    if (ride.technical) await expect(summary).toContainText(copy.technicalLevels[ride.technical]);
    await press(card(ride).getByRole("link", { name: vi.requestSlotLink, exact: true }));
    await expect(guest).toHaveURL(url => url.pathname === "/games/" + ride.id + "/join");
    await expect(guest.getByRole("heading", { name: ride.title, exact: true })).toBeVisible();
    const bike = guest.locator("select[name=cycling_entry_bike]");
    await expect(bike).toBeVisible();
    expect(await bike.locator("option:not([disabled])").evaluateAll(options => options.map(option => option.value))).toEqual(ride.bikes);
    await bike.selectOption(ride.rider);
    if (ride.electric === "excluded") await expect(guest.locator("input[name=cycling_entry_electric]")).toHaveCount(0);
    await screenshot("cycling-" + ride.preset + "-request", guest);
    await press(guest.getByRole("button", { name: participationVi.slots.request, exact: true }));
    await expect(guest.getByRole("status").filter({ hasText: participationVi.slots.messages.pending })).toBeVisible();

    await navigate(ride.host, "/my-games");
    const application = ride.host.locator("li").filter({ has: ride.host.getByRole("heading", { name: ride.title, exact: true }) });
    await press(application.getByRole("button", { name: participationVi.slots.approve, exact: true }));
    await expect.poll(async () => (await db.query(`select e.bike,p.status,g.open_slots from sportmap.cycling_entries e
      join sportmap.participations p using (game_id,player_id) join sportmap.games g on g.id=e.game_id
      where e.game_id=$1 and e.player_id=$2`, [ride.id, playerId])).rows[0])
      .toEqual({ bike: ride.rider, status: "confirmed", open_slots: 1 });
  }
  const mtb = rides.find(ride => ride.preset === "mtb");
  const { rows } = await db.query(`update sportmap.games set starts_at=now()+interval '10 minutes'
    where id=$1 and starts_at>now() returning id`, [mtb.id]);
  expect(rows).toEqual([{ id: mtb.id }]);
  await navigate(mtb.host, "/my-games");
  await cancelHostedSession({ page: mtb.host, db, press, id: mtb.id, title: mtb.title, reason: "weather" });
  await openCancellationNotice({ member: guest, path: "/games/" + mtb.id, press, navigate, reason: "weather" });
  await screenshot("cycling-weather-cancelled", guest);
}
