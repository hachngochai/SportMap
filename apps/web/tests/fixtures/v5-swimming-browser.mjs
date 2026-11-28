import { expect } from "@playwright/test";
import { activityGroupsVi } from "../../src/i18n/activity-groups-vi.ts";
import { coreVi } from "../../src/i18n/core-vi.ts";
import { discoveryV2Vi } from "../../src/i18n/discovery-v2-vi.ts";
import { groupCalendarVi } from "../../src/i18n/group-calendar-vi.ts";
import { groupsVi } from "../../src/i18n/groups-vi.ts";
import { participationVi } from "../../src/i18n/participation-vi.ts";
import { sessionPresetVi } from "../../src/i18n/session-presets-vi.ts";
import { swimmingV5Vi as copy } from "../../src/i18n/swimming-v5-vi.ts";
import { uxV4Vi } from "../../src/i18n/ux-v4-vi.ts";
import { vi } from "../../src/i18n/vi.ts";
import { cancelHostedSession, checkEarlyDeparture, openCancellationNotice } from "./v5-game-lifecycle-browser.mjs";
import { checkSessionCardOrder } from "./v5-mobile-reading-states.mjs";

async function checkPoolBuddy({ page, guest, db, playerId, press, navigate, screenshot, name, pool }) {
  const title = "Bơi cùng bạn QA " + name;
  const [time] = (await db.query(`select to_char((now()+interval '3 hours') at time zone 'Asia/Ho_Chi_Minh',
    'YYYY-MM-DD"T"HH24:MI') as starts`)).rows;
  await navigate(page, "/games/new?venue=" + pool);
  await expect(page.locator("#creation-form")).toHaveAttribute("data-guard-ready", "true");
  await page.locator("select[name=target_sport_id]").selectOption("swimming");
  await page.getByRole("combobox", { name: sessionPresetVi.purpose, exact: true }).selectOption("buddy");
  await page.locator("input[name=game_name]").fill(title);
  await page.locator("input[name=local_start]").fill(time.starts);
  await page.locator("input[name=slots]").fill("1");
  await page.locator("select[name=pool_length_kind]").selectOption("25");
  await page.locator("select[name=pool_access]").selectOption("public-shared");
  await page.locator("select[name=pool_ticket]").selectOption("buy-at-pool");
  await page.locator("input[name=pool_pace_fast]").fill("2:20");
  await page.locator("input[name=pool_pace_slow]").fill("2:45");
  await press(page.getByRole("button", { name: participationVi.create.submit, exact: true }));
  await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
  const path = new URL(page.url()).pathname, id = path.split("/").at(-1);

  await navigate(guest, "/");
  await guest.getByRole("combobox", { name: vi.sportFilter, exact: true }).selectOption("swimming");
  const search = guest.getByRole("combobox", { name: uxV4Vi.search, exact: true });
  await search.fill(title);
  const matchingSearch = guest.waitForResponse(response => new URL(response.url()).pathname === "/api/discovery/games"
    && response.request().method() === "POST" && response.request().postDataJSON()?.query === title);
  await search.press("Enter");
  expect((await matchingSearch).status()).toBe(200);
  await expect(guest.locator(".discovery-results")).toHaveAttribute("aria-busy", "false");
  const card = guest.locator("#game-card-" + id);
  const summary = [copy.lengthValue(25), copy.strokes.freestyle, "45 phút", "2:20–2:45/100m", copy.tickets["buy-at-pool"]].join(" · ");
  const facts = card.getByText(summary, { exact: true });
  await expect(facts).toBeVisible();
  await checkSessionCardOrder({ page: guest, card, price: "Chưa có thông tin chi phí", summary,
    width: 430, label: "swimming-card-comparison", screenshot });
  await guest.bringToFront();
  await facts.scrollIntoViewIfNeeded();
  await guest.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await screenshot("swimming-buddy-card", guest);
  await expect(facts).toBeInViewport();
  await press(card.locator(".card-actions a"));
  await expect(guest).toHaveURL(url => url.pathname === path + "/join");
  await press(guest.getByRole("button", { name: participationVi.slots.request, exact: true }));
  await expect(guest.getByRole("status").filter({ hasText: participationVi.slots.messages.pending })).toBeVisible();
  await navigate(page, "/my-games");
  const request = page.locator("li").filter({ has: page.locator('input[name=gameId][value="' + id + '"]') })
    .filter({ has: page.getByRole("button", { name: participationVi.slots.approve, exact: true }) });
  await press(request.getByRole("button", { name: participationVi.slots.approve, exact: true }));
  await expect.poll(async () => (await db.query(`select p.status,g.open_slots from sportmap.participations p
    join sportmap.games g on g.id=p.game_id where g.id=$1 and p.player_id=$2`, [id, playerId])).rows[0])
    .toEqual({ status: "confirmed", open_slots: 0 });
  await checkEarlyDeparture({ page, guest, db, path, press, navigate, screenshot, label: "swimming-departure" });
}

async function checkPoolGroup({ page, db, press, navigate, screenshot, name, pool }) {
  const title = "Lịch nhóm bơi QA " + name;
  await navigate(page, "/games/new?venue=" + pool);
  await expect(page.locator("#creation-form")).toHaveAttribute("data-guard-ready", "true");
  await page.locator("select[name=target_sport_id]").selectOption("swimming");
  const preset = page.getByRole("combobox", { name: sessionPresetVi.purpose, exact: true });
  await preset.selectOption("regular");
  await press(page.getByRole("link", { name: sessionPresetVi.follow + " · Lịch nhóm bơi", exact: true }));
  await expect(page).toHaveURL(/\/groups\?sport=swimming$/);
  const create = page.locator("form").filter({ has: page.getByRole("button", { name: groupsVi.create, exact: true }) });
  await create.locator("input[name=name]").fill(title);
  await create.locator("select[name=venue]").selectOption(pool);
  await create.locator("select[name=day]").selectOption("1");
  await create.locator("input[name=time]").fill("19:00");
  await create.locator("input[name=seats]").fill("4");
  await press(create.getByRole("button", { name: groupsVi.create, exact: true }));
  const group = page.locator("section").filter({ has: page.getByRole("heading", { name: title, exact: true }) });
  await expect(group).toBeVisible();
  const [{ id: groupId }] = (await db.query("select id from sportmap.sport_groups where sport_id='swimming' and name=$1", [title])).rows;
  try {
    await press(group.getByRole("button", { name: groupCalendarVi.generate, exact: true }));
    const publish = group.getByRole("link", { name: groupsVi.publishOccurrence, exact: true });
    await expect(publish.nth(1)).toBeVisible();
    const [occurrence, following] = (await db.query(`select id from sportmap.sport_group_occurrences
      where group_id=$1 and not cancelled order by starts_at limit 2`, [groupId])).rows;
    await press(publish.and(page.locator(`a[href="/games/new?occurrence=${occurrence.id}"]`)));
    await expect(page.locator("input[name=group_occurrence_id]")).toHaveValue(occurrence.id);
    await preset.selectOption("lane");
    await page.locator("select[name=pool_length_kind]").selectOption("50");
    await page.locator("select[name=pool_access]").selectOption("host-reserved");
    await page.locator("input[name=pool_reserved_lanes]").fill("Làn nhóm 2");
    await page.getByLabel(copy.reserveConfirm, { exact: true }).check();
    await page.locator("textarea[name=pool_sets]").fill("Bơi đều và tập nhịp thở cùng nhóm");
    await page.getByLabel(copy.laneGroupLabel, { exact: true }).fill("Nhịp nhẹ");
    await expect(page.locator("input[name=participant_limit]")).toHaveValue("4");
    await press(page.getByRole("button", { name: participationVi.create.submit, exact: true }));
    await expect(page).toHaveURL(/\/games\/game-[a-f0-9-]+\?created=1$/);
    const id = new URL(page.url()).pathname.split("/").at(-1);
    const access = page.getByText(copy.accesses["host-reserved"] + " · Làn nhóm 2", { exact: true });
    await expect(access).toBeVisible();
    await expect(page.getByText(copy.groupCapacity, { exact: true })).toBeVisible();
    await access.scrollIntoViewIfNeeded();
    await screenshot("swimming-group-lane");
    expect((await db.query(`select g.sport_id,c.participant_limit,o.game_id as published,n.game_id as next
      from sportmap.games g join sportmap.session_capacity c on c.game_id=g.id
      join sportmap.sport_group_occurrences o on o.game_id=g.id and o.id=$2
      join sportmap.sport_group_occurrences n on n.group_id=o.group_id and n.id=$3
      where g.id=$1`, [id, occurrence.id, following.id])).rows[0])
      .toEqual({ sport_id: "swimming", participant_limit: 4, published: id, next: null });
  } finally {
    await db.query("delete from sportmap.sport_groups where id=$1", [groupId]);
  }
}

export async function checkSwimmingSession({ page, guest, db, playerId, press, navigate, screenshot, name }) {
  const [pool] = (await db.query("select v.id from sportmap.venues v join sportmap.venue_sports s on s.venue_id=v.id "
    + "where s.sport_id='swimming' and v.is_public order by v.id limit 1")).rows;
  const [time] = (await db.query("select to_char((now()+interval '5 hours') at time zone 'Asia/Ho_Chi_Minh','YYYY-MM-DD\"T\"HH24:MI') as starts")).rows;
  const title = "Bơi theo nhịp QA " + name;
  await db.query("insert into sportmap.pool_depth_evidence values($1,50,140,180,'https://example.test/pool-board',now()) "
    + "on conflict(venue_id,length_m) do nothing", [pool.id]);
  await navigate(page, "/games/new?venue=" + pool.id);
  await page.locator("select[name=target_sport_id]").selectOption("swimming");
  await page.getByRole("combobox", { name: sessionPresetVi.purpose, exact: true }).selectOption("lane");
  await page.locator("input[name=game_name]").fill(title);
  await page.locator("input[name=local_start]").fill(time.starts);
  await page.locator("input[name=slots]").fill("3");
  await page.locator("select[name=pool_length_kind]").selectOption("50");
  await page.locator("select[name=pool_environment]").selectOption("indoor");
  await page.locator("input[name=pool_hours]").fill("Ca tối đã hẹn");
  await page.locator("select[name=pool_access]").selectOption("host-reserved");
  await page.locator("input[name=pool_reserved_lanes]").fill("Làn 3, Làn 4");
  await expect(page.getByLabel(copy.reserveConfirm, { exact: true })).not.toBeChecked();
  await page.getByLabel(copy.reserveConfirm, { exact: true }).check();
  await page.locator("select[name=pool_target]").selectOption("distance");
  await page.locator("input[name=pool_meters]").fill("1500");
  await page.locator("input[name=pool_minimum]").fill("200");
  await page.locator("textarea[name=pool_sets]").fill("Khởi động và năm lượt bơi sải");
  await page.locator("input[name=pool_rest]").fill("Nghỉ 30 giây giữa lượt");
  await page.locator("select[name=pool_ticket]").selectOption("included");
  await page.locator("select[name=pool_pass_fee]").selectOption("amount");
  await page.locator("input[name=pool_pass_amount]").fill("20000");
  await press(page.getByRole("button", { name: copy.addGroup, exact: true }));
  const ids = await page.locator("input[name=pool_group]").evaluateAll(inputs => inputs.map(input => input.value));
  for (const [index, values] of [[0, { label: "Nhịp Đều", fast: "2:00", slow: "2:30", quota: "1" }],
    [1, { label: "Nhịp Nhanh", fast: "1:00", slow: "1:30", quota: "2" }]]) {
    for (const [field, value] of Object.entries(values)) await page.locator("input[name=pool_" + ids[index] + "_" + field + "]").fill(value);
  }
  const width = page.viewportSize().width;
  if (width < 500) {
    await page.setViewportSize({ width: 320, height: 844 });
    await page.locator("input[name=pool_reserved_lanes]").scrollIntoViewIfNeeded();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    await screenshot("swimming-create-320");
    await page.setViewportSize({ width, height: 844 });
  }
  await press(page.getByRole("button", { name: participationVi.create.submit, exact: true }));
  await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
  const path = new URL(page.url()).pathname, id = path.split("/").at(-1);
  await expect(page.getByText(copy.accesses["host-reserved"] + " · Làn 3, Làn 4", { exact: true })).toBeVisible();
  await expect(page.getByText("Nhịp Đều · 2:00–2:30/100m", { exact: true })).toBeVisible();
  await expect(page.getByText(copy.tickets.included, { exact: true })).toBeVisible();
  await expect(page.getByText(copy.passFee + " · " + copy.passValue(20000), { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: copy.depth, exact: true })).toHaveAttribute("href", "https://example.test/pool-board");
  await screenshot("swimming-detail");

  await navigate(guest, "/");
  await guest.getByRole("combobox", { name: vi.sportFilter, exact: true }).selectOption("swimming");
  const search = guest.getByRole("combobox", { name: uxV4Vi.search, exact: true });
  await search.fill(title);
  await search.press("Enter");
  const card = guest.locator("article#game-card-" + id);
  await expect(card).toBeVisible();
  const filter = async (fast, slow) => {
    await press(guest.locator(".discovery-toolbar").getByRole("button", { name: /^Pace & cự ly bơi/ }));
    const dialog = guest.getByRole("dialog");
    await dialog.getByLabel(discoveryV2Vi.distanceM).fill("1600");
    await dialog.getByLabel(discoveryV2Vi.swimPaceMin).fill(fast);
    await dialog.getByLabel(discoveryV2Vi.swimPaceMax).fill(slow);
    await expect(dialog.getByLabel(discoveryV2Vi.paceMin, { exact: true })).toHaveCount(0);
    await press(dialog.getByRole("button", { name: discoveryV2Vi.applyMetrics, exact: true }));
    await expect(dialog).toHaveCount(0);
  };
  await filter("1:40", "1:50");
  await expect(card).toHaveCount(0);
  await filter("2:10", "2:25");
  await expect(card).toBeVisible();
  await press(card.getByRole("link", { name: title, exact: true }));
  await expect(guest).toHaveURL(url => url.pathname === path);
  const minimum = guest.getByText(copy.minimumValue(200), { exact: true });
  await expect(minimum).toHaveCount(1);
  await expect(minimum).toBeVisible();
  await expect(guest.locator("[data-game-actions]")).toHaveAttribute("aria-busy", "false");
  expect(await minimum.evaluate(node => Boolean(node.compareDocumentPosition(document.querySelector("[data-game-actions]"))
    & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
  await minimum.scrollIntoViewIfNeeded();
  await screenshot("swimming-overview-before-registration", guest);
  await guest.goBack();
  await expect(card).toBeVisible();
  await press(card.locator(".card-actions a"));
  await expect(guest).toHaveURL(url => url.pathname === path + "/join");
  await guest.locator("select[name=chosen_group]").selectOption(ids[0]);
  const request = guest.getByRole("button", { name: participationVi.slots.request, exact: true });
  await press(request);
  await expect(guest.getByLabel(copy.acceptMinimum(200), { exact: true })).not.toBeChecked();
  expect((await db.query("select count(*)::int n from sportmap.participations where game_id=$1", [id])).rows[0].n).toBe(0);
  await expect(guest.getByRole("link", { name: copy.guide.learn, exact: true })).toHaveAttribute("href", "/swimming/guide#learn-swimming");
  await guest.getByLabel(copy.acceptMinimum(200), { exact: true }).check();
  await press(request);
  await expect(guest.getByText(participationVi.slots.messages.pending, { exact: true })).toBeVisible();
  const slot = async () => (await db.query("select p.status,g.open_slots from sportmap.games g join sportmap.participations p on p.game_id=g.id "
    + "where g.id=$1 and p.player_id=$2", [id, playerId])).rows[0];

  await navigate(page, "/my-games");
  const pending = page.locator("li").filter({ has: page.getByRole("heading", { name: title, exact: true }) })
    .filter({ has: page.getByRole("button", { name: participationVi.slots.approve, exact: true }) });
  await expect(pending.getByText("Nhịp Đều", { exact: true })).toBeVisible();
  await press(pending.getByRole("button", { name: participationVi.slots.approve, exact: true }));
  await expect.poll(slot).toEqual({ status: "confirmed", open_slots: 2 });

  await navigate(page, path + "/edit");
  await press(page.locator("summary").filter({ hasText: copy.revision.heading }));
  const edit = page.locator("form").filter({ has: page.getByRole("button", { name: copy.revision.submit, exact: true }) });
  await edit.locator("select[name=pool_access]").selectOption("public-shared");
  await edit.locator("input[name=pool_minimum]").fill("300");
  await edit.getByLabel(copy.revision.confirm, { exact: true }).check();
  await press(edit.getByRole("button", { name: copy.revision.submit, exact: true }));
  await expect(edit.getByRole("status")).toHaveText(copy.revision.rescheduled);

  await navigate(guest, "/my-games");
  await press(guest.locator("#slot-" + id).getByRole("link", { name: activityGroupsVi.review, exact: true }));
  await expect(guest.getByText(copy.accesses["public-shared"], { exact: true })).toBeVisible();
  await expect(guest.getByText(copy.accesses["host-reserved"], { exact: false })).toHaveCount(0);
  await guest.getByLabel(copy.acceptMinimum(300), { exact: true }).check();
  await press(guest.getByRole("button", { name: participationVi.slots.reconfirm, exact: true }));
  await expect(guest.getByRole("status").filter({ hasText: participationVi.slots.messages.confirmed })).toBeVisible();
  await expect.poll(slot).toEqual({ status: "confirmed", open_slots: 2 });

  await navigate(page, "/my-games");
  await cancelHostedSession({ page, db, press, id, title, reason: "venue" });
  await openCancellationNotice({ member: guest, path, press, navigate, reason: "venue" });
  await expect(guest.getByRole("link", { name: vi.requestSlotLink, exact: true })).toHaveCount(0);
  expect((await db.query("select brief#>>'{swimming,mode}' as mode from sportmap.games where id=$1", [id])).rows[0].mode).toBe("pool");
  await screenshot("swimming-pool-closed", guest);
  await checkPoolBuddy({ page, guest, db, playerId, press, navigate, screenshot, name, pool: pool.id });

  await navigate(page, "/games/new");
  await page.locator("select[name=target_sport_id]").selectOption("swimming");
  await page.getByRole("combobox", { name: sessionPresetVi.purpose, exact: true }).selectOption("swim-guide");
  const guide = page.getByRole("link", { name: sessionPresetVi.follow + " · " + copy.guide.title, exact: true });
  await expect(guide).toHaveAttribute("href", "/swimming/guide");
  await press(guide);
  await expect(page.getByRole("heading", { name: copy.guide.title, exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: copy.guide.learnPosts, exact: true })).toHaveAttribute("href", "/intents?sport=swimming&purpose=learn-swimming");
  await expect(page.getByRole("link", { name: copy.guide.school, exact: true })).toHaveAttribute("href", "https://anhvienswimclub.com/gioi-thieu/");
  await expect(page.getByText(copy.guide.waterScope, { exact: true })).toBeVisible();
  await expect(page.getByText(copy.guide.waterHelp, { exact: true })).toBeVisible();
  await screenshot("swimming-guide");
  const publishFromGuide = async ({ link, purpose, message, help }) => {
    await press(page.getByRole("link", { name: link, exact: true }));
    await expect(page).toHaveURL(url => url.pathname === "/intents" && url.searchParams.get("purpose") === purpose);
    const create = page.locator("summary").filter({ hasText: coreVi.createIntent });
    await press(create);
    const newPost = page.locator("details").filter({ has: create }).locator("form");
    await newPost.locator("textarea[name=description]").fill(message);
    await press(newPost.getByRole("button", { name: coreVi.createIntent, exact: true }));
    await expect(page).toHaveURL(/saved=1/);
    const post = page.locator("li").filter({ hasText: message });
    await expect(post.getByText(help, { exact: true })).toBeVisible();
    await expect(post.getByText(coreVi.convertIntent, { exact: true })).toHaveCount(0);
    expect((await db.query("select purpose,game_id from sportmap.play_intents where description=$1", [message])).rows[0])
      .toEqual({ purpose, game_id: null });
  };
  await publishFromGuide({ link: copy.guide.learnPosts, purpose: "learn-swimming",
    message: "Tìm lớp bơi cho người mới QA " + name, help: copy.guide.needsInstruction });
  await screenshot("swimming-learning-request");
  await navigate(page, "/swimming/guide");
  await publishFromGuide({ link: copy.guide.waterPosts, purpose: "open-water-info",
    message: "Hỏi thông tin tổ chức bơi nước mở QA " + name, help: copy.guide.waterScope });
  await checkPoolGroup({ page, db, press, navigate, screenshot, name, pool: pool.id });
}
