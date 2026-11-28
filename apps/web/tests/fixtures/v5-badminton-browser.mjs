import { expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { badmintonVi as copy } from "../../src/i18n/badminton-vi.ts";
import { courtRotationVi as court } from "../../src/i18n/court-rotation-vi.ts";
import { participationVi } from "../../src/i18n/participation-vi.ts";
import { sessionPresetVi } from "../../src/i18n/session-presets-vi.ts";
import { uxV4Vi } from "../../src/i18n/ux-v4-vi.ts";
import { guestSeatVi } from "../../src/i18n/guest-seats-vi.ts";
import { pairVi } from "../../src/i18n/pair-vi.ts";
import { playersVi } from "../../src/i18n/players-vi.ts";
import { discoveryV2Vi } from "../../src/i18n/discovery-v2-vi.ts";
import { groupCalendarVi } from "../../src/i18n/group-calendar-vi.ts";
import { groupsVi } from "../../src/i18n/groups-vi.ts";
import { productVi } from "../../src/i18n/product-vi.ts";
import { vi } from "../../src/i18n/vi.ts";
import { domainCopy } from "../../src/modules/games/sport-domain.ts";
import { saveCourtGroup } from "./v5-court-groups-browser.mjs";
import { cancelHostedSession, openCancellationNotice } from "./v5-game-lifecycle-browser.mjs";

async function approveRequest({ page, navigate, press, title }) {
  await navigate(page, "/my-games");
  const pending = page.locator("li").filter({ has: page.getByRole("heading", { name: title, exact: true }) })
    .getByRole("button", { name: participationVi.slots.approve, exact: true });
  await press(pending);
  await expect(pending).toHaveCount(0);
}

export async function checkBadmintonSession({ page, guest, db, press, navigate, screenshot, name }) {
  const { rows: [time] } = await db.query(`select to_char((now()+interval '55 minutes') at time zone 'Asia/Ho_Chi_Minh','YYYY-MM-DD"T"HH24:MI') as start`);
  const title = "Hai sân cầu lông QA " + name;
  await navigate(page, "/games/new?venue=sample-thao-dien");
  await page.locator("select[name=target_sport_id]").selectOption("badminton");
  const preset = page.getByRole("combobox", { name: sessionPresetVi.purpose, exact: true });
  await preset.selectOption("singles-partner");
  await expect(page.locator("select[name=badminton_mode]")).toHaveCount(0);
  await preset.selectOption("doubles-social");
  await page.locator("input[name=game_name]").fill(title);
  await page.locator("input[name=local_start]").fill(time.start);
  await page.locator("input[name=badminton_court_count]").fill("2");
  await expect(page.locator("select[name=badminton_mode]")).toHaveValue("rotation");
  await page.getByRole("combobox", { name: domainCopy.requirement, exact: true }).selectOption("range");
  await page.getByRole("combobox", { name: domainCopy.from, exact: true }).selectOption("3");
  await page.getByRole("combobox", { name: domainCopy.to, exact: true }).selectOption("5");
  await page.locator("input[name=badminton_guide]").check();
  await press(page.locator("summary").filter({ hasText: copy.gear }));
  await page.locator("select[name=badminton_score]").selectOption("bwf-3x21-v1");
  await page.locator("select[name=badminton_shuttle_fee]").selectOption("included");
  await page.locator("input[name=slots]").fill("9");
  await page.locator("input[name=host_plays]").check();
  await page.locator("input[name=guest_count]").fill("2");
  await expect(page.locator("input[name=participant_limit]")).toHaveValue("12");
  await expect(page.locator("input[name=simultaneous]")).toHaveValue("8");
  await page.locator("input[name=badminton_court_count]").scrollIntoViewIfNeeded();
  await screenshot("badminton-create");
  await press(page.getByRole("button", { name: participationVi.create.submit, exact: true }));
  await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
  await expect(page.getByText(copy.guideSummary, { exact: true })).toBeVisible();
  const path = new URL(page.url()).pathname;
  const id = path.split("/").at(-1);
  const roster = page.locator("main section li").filter({ has: page.locator("select[name=presence]") });
  const checkIn = async () => {
    await expect(roster).toHaveCount(4);
    for (let i = 0; i < 4; i++) {
      const person = roster.nth(i);
      await person.locator("select[name=presence]").selectOption("ready");
      await press(person.getByRole("button", { name: court.updatePresence, exact: true }));
      await expect(person.locator(":scope > p").first()).toHaveText(court.presence.ready);
    }
  };

  await navigate(guest, "/");
  await guest.getByRole("combobox", { name: vi.sportFilter, exact: true }).selectOption("badminton");
  const search = guest.getByRole("combobox", { name: uxV4Vi.search, exact: true });
  await search.fill(title);
  await search.press("Enter");
  const card = guest.locator("#game-card-" + id);
  await expect(card.getByText("Đôi xoay · 2 sân · Phí gồm cầu", { exact: true })).toBeVisible();
  const filterLevel = async (label, value) => {
    await press(guest.locator(".discovery-toolbar").getByRole("button", { name: /^Trình độ/ }));
    const filter = guest.getByRole("dialog", { name: discoveryV2Vi.skillTitle });
    if (await filter.getByRole("button", { name: discoveryV2Vi.clearSkill, exact: true }).isVisible()) {
      await press(filter.getByRole("button", { name: discoveryV2Vi.clearSkill, exact: true }));
    }
    await filter.getByRole("combobox", { name: discoveryV2Vi.format, exact: true }).selectOption("doubles");
    await press(filter.getByRole("button", { name: label, exact: true }));
    const applied = guest.waitForResponse(response => new URL(response.url()).pathname === "/api/discovery/games"
      && response.request().method() === "POST" && response.request().postDataJSON()?.criteria?.level?.min === value);
    await press(filter.getByRole("button", { name: discoveryV2Vi.applySkill, exact: true }));
    const response = await applied;
    expect(response.status()).toBe(200);
    expect(response.request().postDataJSON().criteria).toMatchObject({ formatIds: ["doubles"],
      level: { systemId: "sportmap.badminton.community", source: "self", min: value, max: value } });
  };
  await filterLevel("Khá", 6);
  await expect(card).toHaveCount(0);
  await filterLevel("TB", 4);
  await expect(card.getByText(/TB−.*TB\+.*Cộng đồng SportMap/)).toBeVisible();
  await screenshot("badminton-guest-skill", guest);
  await press(card.locator(".card-actions a"));
  await press(guest.getByRole("button", { name: participationVi.slots.request, exact: true }));
  await expect(guest.getByRole("status").filter({ hasText: participationVi.slots.messages.pending })).toBeVisible();
  await approveRequest({ page, navigate, press, title });
  await navigate(page, path + "/court-turns");
  const group = await saveCourtGroup({ page, press, screenshot, name: "badminton-skill-groups", label: "Đón người mới", courtNumber: 2 });
  await checkIn();
  await press(page.getByRole("button", { name: court.suggest, exact: true }));
  await press(page.getByRole("button", { name: court.startRound, exact: true }));
  await expect(page.getByRole("heading", { name: court.roundRunning, exact: true })).toBeVisible();
  const [rotation] = (await db.query("select grouping,running from sportmap.session_court_rotations where game_id=$1", [id])).rows;
  expect(rotation.grouping.courts).toEqual({ 2: group });
  expect(Object.values(rotation.running).map(pick => pick.court)).toEqual([2, 2, 2, 2]);
  await press(page.getByRole("button", { name: court.finishRound, exact: true }));
  await expect(page.getByRole("heading", { name: court.roundRunning, exact: true })).toHaveCount(0);
  await navigate(page, path + "/edit");
  await press(page.locator("summary").filter({ hasText: copy.revise }));
  const editing = page.locator("form").filter({ has: page.getByRole("button", { name: copy.save, exact: true }) });
  await editing.locator("input[name=badminton_court_count]").fill("1");
  await editing.locator("input[name=playing]").fill("4");
  await press(editing.locator("summary").filter({ hasText: copy.gear }));
  await editing.locator("select[name=badminton_shuttle_fee]").selectOption("separate");
  await editing.getByLabel(copy.reviseConfirm, { exact: true }).check();
  await press(editing.getByRole("button", { name: copy.save, exact: true }));
  await expect(editing.getByRole("status")).toHaveText(copy.messages.rescheduled);
  const [stored] = (await db.query(`select g.schedule_revision,u.status,c.simultaneous, jsonb_array_length(g.brief->'badminton'->'courts') courts,
    g.brief#>>'{badminton,shuttleFee}' as shuttle_fee,h.brief#>>'{badminton,shuttleFee}' as prior_fee
    from sportmap.games g join sportmap.session_capacity c on c.game_id=g.id
    join sportmap.participations u on u.game_id=g.id
    join sportmap.game_schedule_history h on h.game_id=g.id and h.revision=0 where g.id=$1`, [id])).rows;
  expect(stored).toEqual({ schedule_revision: 1, status: "needs_reconfirmation", simultaneous: 4, courts: 1,
    shuttle_fee: "separate", prior_fee: "included" });
  await navigate(page, path);
  await expect(page.getByText(participationVi.schedule.updated, { exact: true })).toBeVisible();
  await expect(page.getByText(copy.shuttleFees.separate, { exact: true })).toBeInViewport();
  await screenshot("badminton-detail");

  await navigate(guest, "/my-games");
  const memberCard = guest.locator("#slot-" + id);
  await press(memberCard.getByRole("button", { name: participationVi.slots.reconfirm, exact: true }));
  await expect.poll(async () => (await db.query("select status from sportmap.participations where game_id=$1", [id])).rows[0].status).toBe("confirmed");
  await press(page.getByRole("link", { name: court.rotation, exact: true }));
  await expect(page.getByRole("heading", { name: court.rotation, exact: true })).toBeVisible();
  await expect(page.getByText(court.skillGroups.title, { exact: true })).toHaveCount(0);
  await checkIn();
  await press(page.getByRole("button", { name: court.suggest, exact: true }));
  await press(page.getByRole("button", { name: court.startRound, exact: true }));
  await expect(page.getByRole("heading", { name: court.roundRunning, exact: true })).toBeVisible();
  const width = page.viewportSize().width;
  if (width < 500) {
    await page.setViewportSize({ width: 320, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    await page.setViewportSize({ width, height: 844 });
  }
  await screenshot("badminton-court-turns");
  await press(page.getByRole("button", { name: court.finishRound, exact: true }));
  await expect(page.getByRole("heading", { name: court.roundRunning, exact: true })).toHaveCount(0);
  const rounds = (await db.query("select revision from sportmap.session_court_rounds where game_id=$1 order by round_number", [id])).rows;
  expect(rounds).toEqual([{ revision: 0 }, { revision: 1 }]);
  expect((await db.query("select open_slots from sportmap.games where id=$1", [id])).rows[0].open_slots).toBe(8);
  return { socialGame: id, socialTitle: title };
}

export async function checkBadmintonPractice({ page, guest, db, playerId, press, navigate, screenshot, socialGame, socialTitle }) {
  const [time] = (await db.query(`select to_char((now()+interval '1 day') at time zone 'Asia/Ho_Chi_Minh','YYYY-MM-DD"T"HH24:MI') as start`)).rows;
  const title = socialTitle + " · Tập kỹ thuật";
  await navigate(page, "/games/new?venue=sample-thao-dien");
  await page.locator("select[name=target_sport_id]").selectOption("badminton");
  await page.getByRole("combobox", { name: sessionPresetVi.purpose, exact: true }).selectOption("drills");
  await page.locator("input[name=game_name]").fill(title);
  await page.locator("input[name=local_start]").fill(time.start);
  await expect(page.getByRole("combobox", { name: domainCopy.purpose, exact: true })).toHaveValue("practice");
  await page.getByRole("combobox", { name: domainCopy.requirement, exact: true }).selectOption("newcomers");
  await expect(page.locator("input[name=badminton_guide]")).not.toBeChecked();
  await page.locator("input[name=badminton_guide]").check();
  await press(page.getByRole("button", { name: participationVi.create.submit, exact: true }));
  await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
  const path = new URL(page.url()).pathname, game = path.split("/").at(-1);
  expect((await db.query(`select sport_domain->>'purpose' as purpose,sport_domain->>'requirement' as requirement,
    brief#>'{badminton,hostGuides}' as guides from sportmap.games where id=$1`, [game])).rows[0])
    .toEqual({ purpose: "practice", requirement: "newcomers", guides: true });

  await navigate(guest, "/");
  await guest.getByRole("combobox", { name: vi.sportFilter, exact: true }).selectOption("badminton");
  const search = guest.getByRole("combobox", { name: uxV4Vi.search, exact: true });
  await search.fill(socialTitle);
  await search.press("Enter");
  const card = guest.locator("#game-card-" + game), social = guest.locator("#game-card-" + socialGame);
  await expect(card).toBeVisible();
  await expect(social).toBeVisible();
  await press(guest.locator(".discovery-toolbar").getByRole("button", { name: discoveryV2Vi.skill, exact: true }));
  const filter = guest.getByRole("dialog", { name: discoveryV2Vi.skillTitle });
  await filter.getByRole("combobox", { name: discoveryV2Vi.purpose, exact: true }).selectOption("practice");
  await press(filter.getByRole("button", { name: discoveryV2Vi.applySkill, exact: true }));
  await expect(social).toHaveCount(0);
  await expect(card.getByText(copy.guideCard, { exact: true })).toBeVisible();
  await expect(card.getByText(domainCopy.newcomers, { exact: true })).toBeVisible();
  await screenshot("badminton-practice-result", guest);

  await press(card.getByRole("link", { name: title, exact: true }));
  const guide = guest.getByText(copy.guideSummary, { exact: true });
  await expect(guide).toBeVisible();
  const action = guest.getByRole("link", { name: vi.requestSlotLink, exact: true });
  await expect(action).toBeVisible();
  expect(await guide.evaluate(element => {
    const actions = document.querySelector('[data-game-actions][aria-busy="false"]');
    return !!actions && !!(element.compareDocumentPosition(actions) & Node.DOCUMENT_POSITION_FOLLOWING);
  })).toBe(true);
  await press(action);
  await expect(guide).toBeVisible();
  await screenshot("badminton-practice-request", guest);
  await press(guest.getByRole("button", { name: participationVi.slots.request, exact: true }));
  await expect(guest.getByRole("status").filter({ hasText: participationVi.slots.messages.pending })).toBeVisible();
  await approveRequest({ page, navigate, press, title });
  await expect.poll(async () => (await db.query(`select status from sportmap.participations
    where game_id=$1 and player_id=$2`, [game, playerId])).rows[0]?.status).toBe("confirmed");

  const { rows } = await db.query(`update sportmap.games set starts_at=now()+interval '5 minutes'
    where id=$1 and starts_at>now() returning id`, [socialGame]);
  expect(rows).toEqual([{ id: socialGame }]);
  await cancelHostedSession({ page, db, press, id: socialGame, title: socialTitle, reason: "venue" });
  await openCancellationNotice({ member: guest, path: "/games/" + socialGame, press, navigate, reason: "venue" });
  await screenshot("badminton-late-court-closure", guest);
}

export async function checkBadmintonClub({ page, guest, partner, db, hostId, playerId, partnerId, press, navigate, screenshot, name }) {
  const title = "Nhóm cầu lông QA hai sân " + name;
  const memberName = "Thành viên cầu lông QA";
  const group = tab => tab.locator("section").filter({ has: tab.getByRole("heading", { name: title, exact: true }) });
  try {
    await navigate(page, "/games/new?venue=sample-thao-dien");
    await page.locator("select[name=target_sport_id]").selectOption("badminton");
    const preset = page.getByRole("combobox", { name: sessionPresetVi.purpose, exact: true });
    const notes = page.locator("textarea[name=description]");
    const openGroups = page.getByRole("link", { name: sessionPresetVi.follow + " · Nhóm cố định", exact: true });
    await notes.fill("Giữ ghi chú buổi cầu lông QA");
    await preset.selectOption("regular");
    await expect(notes).toBeHidden();
    const warning = page.waitForEvent("dialog");
    page.once("dialog", dialog => dialog.dismiss());
    await press(openGroups);
    expect((await warning).message()).toBe(productVi.leaveForm);
    await expect(page).toHaveURL(/\/games\/new\?venue=sample-thao-dien$/);
    await preset.selectOption("doubles-social");
    await expect(notes).toBeVisible();
    await expect(notes).toHaveValue("Giữ ghi chú buổi cầu lông QA");
    await notes.clear();
    await preset.selectOption("regular");
    await press(openGroups);
    await expect(page).toHaveURL(/\/groups\?sport=badminton$/);
    const create = page.locator("form").filter({ has: page.getByRole("button", { name: groupsVi.create, exact: true }) });
    await create.locator("input[name=name]").fill(title);
    await create.locator("select[name=venue]").selectOption("sample-thao-dien");
    await create.locator("select[name=day]").selectOption("1");
    await create.locator("input[name=time]").fill("19:00");
    await create.locator("input[name=seats]").fill("12");
    await press(create.getByRole("button", { name: groupsVi.create, exact: true }));
    await expect(group(page)).toBeVisible();
    const [club] = (await db.query("select id from sportmap.sport_groups where owner_id=$1 and name=$2", [hostId, title])).rows;
    await press(group(page).getByRole("button", { name: groupCalendarVi.generate, exact: true }));
    await expect(group(page).getByRole("link", { name: groupsVi.publishOccurrence, exact: true }).nth(1)).toBeVisible();
    const [occurrence, following] = (await db.query(`select id from sportmap.sport_group_occurrences
      where group_id=$1 and starts_at>now() and not cancelled order by starts_at limit 2`, [club.id])).rows;
    const roster = group(page).getByText(groupsVi.roster, { exact: true });
    await press(roster);
    const code = (await group(page).locator("code").first().textContent()).trim();

    await navigate(guest, "/groups");
    await press(guest.getByText(groupsVi.join, { exact: true }));
    await guest.locator("input[name=code]").fill(code);
    await guest.locator("input[name=alias]").fill(memberName);
    await press(guest.getByRole("button", { name: groupsVi.send, exact: true }));
    await expect(group(guest)).toContainText(groupsVi.pending);
    await navigate(page, "/groups");
    await press(roster);
    const pendingMember = group(page).locator("li").filter({ hasText: memberName });
    await press(pendingMember.getByRole("button", { name: groupsVi.approve, exact: true }));
    await expect(pendingMember).toContainText(groupsVi.member);
    await navigate(guest, "/groups");
    const occurrenceRow = id => group(guest).locator("li").filter({ has: guest.locator(`input[name=item][value="${id}"]`) });
    await press(occurrenceRow(occurrence.id).getByRole("button", { name: groupsVi.attend, exact: true }));
    await expect(occurrenceRow(occurrence.id).getByRole("button", { name: groupsVi.withdrawSeat, exact: true })).toBeVisible();

    await press(group(page).getByRole("link", { name: groupsVi.publishOccurrence, exact: true })
      .and(page.locator(`a[href="/games/new?occurrence=${occurrence.id}"]`)));
    await expect(page.getByText(groupCalendarVi.reserved(1), { exact: true })).toBeVisible();
    await page.locator("input[name=badminton_court_count]").fill("2");
    await expect(page.locator("input[name=participant_limit]")).toHaveValue("12");
    await expect(page.locator("input[name=simultaneous]")).toHaveValue("8");
    await press(page.getByRole("button", { name: participationVi.create.submit, exact: true }));
    await expect(page).toHaveURL(/\/games\/game-[a-f0-9-]+\?created=1$/);
    const path = new URL(page.url()).pathname, game = path.split("/").at(-1);
    const read = async () => (await db.query(`select g.open_slots,c.participant_limit,c.simultaneous,o.game_id,
      p.status as member_status,p.group_occurrence_id,f.game_id as following_game
      from sportmap.games g join sportmap.session_capacity c on c.game_id=g.id
      join sportmap.sport_group_occurrences o on o.game_id=g.id
      join sportmap.sport_group_occurrences f on f.group_id=o.group_id and f.id=$3
      join sportmap.participations p on p.game_id=g.id and p.player_id=$2 where g.id=$1`, [game, playerId, following.id])).rows[0];
    expect(await read()).toEqual({ open_slots: 11, participant_limit: 12, simultaneous: 8,
      game_id: game, member_status: "needs_reconfirmation", group_occurrence_id: occurrence.id, following_game: null });
    await screenshot("badminton-club-published");

    await navigate(guest, "/groups");
    await press(group(guest).getByRole("link", { name: groupsVi.reconfirmOccurrence, exact: true }));
    await press(guest.getByRole("button", { name: participationVi.slots.reconfirm, exact: true }));
    await expect.poll(read).toMatchObject({ member_status: "confirmed", open_slots: 11 });
    await expect(guest.getByText(participationVi.slots.messages.confirmed, { exact: true })).toBeVisible();
    await partner.bringToFront();
    await navigate(partner, "/");
    const search = partner.getByRole("combobox", { name: uxV4Vi.search, exact: true });
    await search.fill(title);
    const searchResult = partner.waitForResponse(response => new URL(response.url()).pathname === "/api/discovery/games"
      && response.request().method() === "POST" && response.request().postDataJSON()?.query === title);
    await search.press("Enter");
    const result = await searchResult;
    expect(result.status()).toBe(200);
    expect(await result.finished()).toBeNull();
    await expect(partner.locator(".discovery-results")).toHaveAttribute("aria-busy", "false");
    await press(partner.locator("#game-card-" + game).getByRole("link", { name: vi.requestSlotLink, exact: true }));
    await expect(partner).toHaveURL(url => url.pathname === path + "/join");
    await press(partner.getByRole("button", { name: participationVi.slots.request, exact: true }));
    await expect(partner.getByRole("status").filter({ hasText: participationVi.slots.messages.pending })).toBeVisible();
    await approveRequest({ page, navigate, press, title });
    await expect.poll(read).toMatchObject({ member_status: "confirmed", open_slots: 10 });
    expect((await db.query(`select p.status,exists(select from sportmap.sport_group_members where group_id=$3 and user_id=$2) as member
      from sportmap.participations p where p.game_id=$1 and p.player_id=$2`, [game, partnerId, club.id])).rows[0])
      .toEqual({ status: "confirmed", member: false });

    await navigate(guest, "/groups");
    await press(occurrenceRow(occurrence.id).getByRole("button", { name: groupsVi.withdrawSeat, exact: true }));
    await expect.poll(read).toMatchObject({ member_status: "withdrawn", open_slots: 11, following_game: null });
    await press(occurrenceRow(following.id).getByRole("button", { name: groupsVi.attend, exact: true }));
    await expect(occurrenceRow(following.id).getByRole("button", { name: groupsVi.withdrawSeat, exact: true })).toBeVisible();
    await screenshot("badminton-club-next-week", guest);
  } finally {
    await db.query("delete from sportmap.sport_groups where owner_id=$1 and name=$2", [hostId, title]);
  }
}

export async function checkBadmintonPair({ page, guest, partner, db, hostId, playerId, partnerId, press, navigate, reload, screenshot, name }) {
  const [{ id: connection }] = (await db.query(`select id from sportmap.player_invites where sender_id=$1 and recipient_id=$2
    and sport_id='pickleball' and status='accepted'`, [playerId, partnerId])).rows;
  await db.query("update sportmap.player_invites set sport_id='badminton' where id=$1", [connection]);
  try {
    const [time] = (await db.query(`select to_char((now()+interval '65 minutes') at time zone 'Asia/Ho_Chi_Minh','YYYY-MM-DD"T"HH24:MI') as start`)).rows;
    const title = "Cầu lông QA chờ đủ cặp " + name;
    await navigate(page, "/games/new?venue=sample-thao-dien");
    await page.locator("select[name=target_sport_id]").selectOption("badminton");
    await page.getByRole("combobox", { name: sessionPresetVi.purpose, exact: true }).selectOption("doubles-social");
    await page.locator("select[name=badminton_mode]").selectOption("fixed");
    await page.locator("input[name=game_name]").fill(title);
    await page.locator("input[name=local_start]").fill(time.start);
    await page.locator("input[name=slots]").fill("1");
    await page.locator("input[name=host_plays]").check();
    await page.locator("input[name=guest_count]").fill("2");
    await expect(page.locator("input[name=participant_limit]")).toHaveValue("4");
    await press(page.getByRole("button", { name: participationVi.create.submit, exact: true }));
    await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
    const path = new URL(page.url()).pathname, game = path.split("/").at(-1);

    const invite = async () => {
      await navigate(guest, path + "/join");
      await press(guest.locator("summary").filter({ hasText: pairVi.title }));
      await expect(guest.getByText(copy.fixedPair, { exact: true })).toBeVisible();
      await guest.getByRole("combobox", { name: pairVi.contact, exact: true }).selectOption(connection);
      await press(guest.getByRole("button", { name: pairVi.invite, exact: true }));
      await expect(guest.getByText(pairVi.status.invited, { exact: true })).toBeVisible();
      return (await db.query("select id from sportmap.game_pair_requests where game_id=$1 and status='invited'", [game])).rows[0].id;
    };
    const pair = await invite();
    const openActivity = async (tab, anchor, panel) => {
      const current = new URL(tab.url());
      // Refresh another actor's change with one document request. Changing the fragment
      // immediately before reloading can start a background fetch that WebKit then cancels.
      if (current.pathname === "/my-games" && !current.search) {
        await reload(tab);
        await press(tab.locator("#tab-activity-" + panel));
      } else {
        await navigate(tab, "/my-games#" + anchor);
      }
      return tab.locator("#" + anchor);
    };
    const openPair = (tab, id = pair) => openActivity(tab, "pair-" + id, "action");
    const readSeats = async (id = pair) => (await db.query(`select r.status,g.open_slots,
      (select count(*)::int from sportmap.participations p where p.game_id=g.id and p.status='confirmed') as confirmed
      from sportmap.game_pair_requests r join sportmap.games g on g.id=r.game_id where r.id=$1`, [id])).rows[0];
    await navigate(page, "/my-games");
    await expect(page.locator("#pair-" + pair).getByRole("button", { name: pairVi.approve, exact: true })).toHaveCount(0);
    expect(await readSeats()).toEqual({ status: "invited", open_slots: 1, confirmed: 0 });

    const incoming = await openPair(partner);
    await press(incoming.getByRole("button", { name: pairVi.accept, exact: true }));
    await expect.poll(readSeats).toMatchObject({ status: "pending", confirmed: 0 });
    const pairRow = await openPair(page);
    await press(pairRow.getByRole("button", { name: pairVi.approve, exact: true }));
    await expect(pairRow.getByRole("status")).toHaveText(pairVi.status.full);
    await screenshot("badminton-pair-one-seat");
    await press(pairRow.getByRole("button", { name: pairVi.queue, exact: true }));
    await expect.poll(readSeats).toEqual({ status: "queued", open_slots: 1, confirmed: 0 });

    await navigate(page, path + "/guests");
    const held = page.locator("li").filter({ has: page.getByText("Khách 1", { exact: true }) });
    await press(held.getByRole("button", { name: guestSeatVi.release, exact: true }));
    await expect.poll(readSeats).toEqual({ status: "offered", open_slots: 0, confirmed: 0 });
    const offered = await openPair(guest);
    await press(offered.getByRole("button", { name: pairVi.confirm, exact: true }));
    await press(guest.locator("#tab-activity-upcoming"));
    await expect(offered.getByText(pairVi.offeredConfirmed, { exact: true })).toBeVisible();
    expect(await readSeats()).toEqual({ status: "offered", open_slots: 0, confirmed: 0 });
    await screenshot("badminton-pair-waiting-partner", guest);
    const partnerOffer = await openPair(partner);
    await press(partnerOffer.getByRole("button", { name: pairVi.confirm, exact: true }));
    await expect.poll(readSeats).toEqual({ status: "approved", open_slots: 0, confirmed: 2 });
    expect((await db.query("select count(*)::int n from sportmap.participations where game_id=$1 and court_pair_id=$2", [game, pair])).rows[0].n).toBe(2);
    await navigate(page, path + "/court-turns");
    await expect(page.getByRole("heading", { name: court.rotation, exact: true })).toBeVisible();
    await expect(page.locator("select[name=presence]")).toHaveCount(4);

    for (const [index, tab] of [guest, partner].entries()) {
      const slot = await openActivity(tab, "slot-" + game, "upcoming");
      await press(slot.getByRole("button", { name: participationVi.slots.withdraw, exact: true }));
      await expect.poll(readSeats).toMatchObject({ open_slots: index + 1, confirmed: 1 - index });
    }
    const blockedPair = await invite();
    await press((await openPair(partner, blockedPair)).getByRole("button", { name: pairVi.accept, exact: true }));
    await expect.poll(() => readSeats(blockedPair)).toMatchObject({ status: "pending" });
    await press((await openPair(page, blockedPair)).getByRole("button", { name: pairVi.queue, exact: true }));
    await expect.poll(() => readSeats(blockedPair)).toEqual({ status: "offered", open_slots: 0, confirmed: 0 });
    const waiting = await openPair(guest, blockedPair);
    await press(waiting.getByRole("button", { name: pairVi.confirm, exact: true }));
    const stale = await openPair(partner, blockedPair);
    const confirm = stale.getByRole("button", { name: pairVi.confirm, exact: true });
    await expect(confirm).toBeVisible();

    const contact = randomUUID();
    await db.query(`insert into sportmap.player_invites(id,sender_id,recipient_id,sport_id,status)
      values($1,$2,$3,'cycling','accepted')`, [contact, hostId, partnerId]);
    try {
      await navigate(page, "/players/chat/" + contact);
      const block = page.locator("details").filter({ has: page.getByText(playersVi.block, { exact: true }) });
      await press(block.locator("summary"));
      await block.getByLabel(playersVi.blockConfirm, { exact: true }).check();
      await press(block.getByRole("button", { name: playersVi.block, exact: true }));
      await expect.poll(async () => (await db.query("select status from sportmap.player_invites where id=$1", [contact])).rows[0].status).toBe("blocked");
      await press(confirm);
      await expect(stale.getByRole("status")).toHaveText(pairVi.status.unavailable);
      await expect.poll(() => readSeats(blockedPair)).toEqual({ status: "expired", open_slots: 2, confirmed: 0 });
      await screenshot("badminton-blocked-stale-offer", partner);
      await openPair(partner, blockedPair);
      await expect(stale).toHaveCount(0);
    } finally {
      await db.query("delete from sportmap.player_invites where id=$1", [contact]);
    }
  } finally {
    await db.query("update sportmap.player_invites set sport_id='pickleball' where id=$1", [connection]);
  }
}
