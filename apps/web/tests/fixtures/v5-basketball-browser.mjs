import { randomUUID } from "node:crypto";
import { expect } from "@playwright/test";
import { basketballV5Vi as copy } from "../../src/i18n/basketball-v5-vi.ts";
import { courtRotationVi as court } from "../../src/i18n/court-rotation-vi.ts";
import { coreVi } from "../../src/i18n/core-vi.ts";
import { discoveryV2Vi } from "../../src/i18n/discovery-v2-vi.ts";
import { footballMatchVi as match } from "../../src/i18n/football-match-vi.ts";
import { groupsVi } from "../../src/i18n/groups-vi.ts";
import { participationVi } from "../../src/i18n/participation-vi.ts";
import { sessionPresetVi } from "../../src/i18n/session-presets-vi.ts";
import { sessionVi } from "../../src/i18n/session-vi.ts";
import { uxV3Vi } from "../../src/i18n/ux-v3-vi.ts";
import { uxV4Vi } from "../../src/i18n/ux-v4-vi.ts";
import { vi } from "../../src/i18n/vi.ts";
import { domainCopy } from "../../src/modules/games/sport-domain.ts";
import { cancelHostedSession, openCancellationNotice } from "./v5-game-lifecycle-browser.mjs";

export async function checkBasketballSession({ page, guest, db, hostId, playerId, press, navigate, screenshot, name }) {
  const [time] = (await db.query(`select
    to_char((now()+interval '55 minutes') at time zone 'Asia/Ho_Chi_Minh','YYYY-MM-DD"T"HH24:MI') start,
    to_char((now()+interval '75 minutes') at time zone 'Asia/Ho_Chi_Minh','YYYY-MM-DD"T"HH24:MI') moved,
    to_char((now()+interval '3 days') at time zone 'Asia/Ho_Chi_Minh','YYYY-MM-DD"T"HH24:MI') match`)).rows;
  const approve = async (title) => {
    await navigate(page, "/my-games");
    const pending = page.locator("li").filter({ has: page.getByRole("heading", { name: title, exact: true }) })
      .filter({ has: page.getByRole("button", { name: participationVi.slots.approve, exact: true }) });
    await press(pending.getByRole("button", { name: participationVi.slots.approve, exact: true }));
    await expect(pending).toHaveCount(0);
  };
  const title = "Pickup bóng rổ QA " + name;
  await navigate(page, "/games/new?venue=sample-basketball");
  await page.locator("select[name=target_sport_id]").selectOption("basketball");
  const preset = page.getByRole("combobox", { name: sessionPresetVi.purpose, exact: true });
  await preset.selectOption("skills");
  await expect(page.locator("select[name=basketball_rotation]")).toHaveCount(0);
  await preset.selectOption("recruit");
  await expect(page.locator("select[name=basketball_court_kind]")).toHaveValue("full");
  await expect(page.locator("input[name=basketball_hoops]")).toHaveValue("2");
  await preset.selectOption("pickup");
  await expect(page.locator("select[name=basketball_court_kind]")).toHaveValue("half");
  await page.locator("input[name=game_name]").fill(title);
  await page.locator("input[name=local_start]").fill(time.start);
  await page.locator("select[name=basketball_access]").selectOption("public-shared");
  await page.locator("select[name=basketball_environment]").selectOption("outdoor");
  await page.locator("select[name=basketball_rotation]").selectOption("winner-stays");
  await page.locator("select[name=basketball_end]").selectOption("points");
  await page.locator("input[name=basketball_end_value]").fill("11");
  await page.locator("input[name=host_plays]").check();
  await page.locator("input[name=guest_count]").fill("5");
  await page.locator("input[name=slots]").fill("2");
  await expect(page.locator("input[name=participant_limit]")).toHaveValue("8");
  await expect(page.locator("input[name=simultaneous]")).toHaveValue("6");
  const width = page.viewportSize().width;
  if (width < 500) {
    await page.setViewportSize({ width: 320, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    await page.setViewportSize({ width, height: 844 });
  }
  await page.getByText(copy.setup, { exact: true }).scrollIntoViewIfNeeded();
  await screenshot("basketball-pickup");
  await press(page.getByRole("button", { name: participationVi.create.submit, exact: true }));
  await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
  await expect(page.getByText(/Sân công cộng, dùng chung/)).toBeVisible();
  await expect(page.getByText(/Đội thắng ở lại · Đánh tới 11 điểm/)).toBeVisible();
  const path = new URL(page.url()).pathname, id = path.split("/").at(-1);

  await navigate(guest, "/");
  const search = guest.getByRole("combobox", { name: uxV4Vi.search, exact: true });
  await search.fill(title);
  await search.press("Enter");
  const card = guest.locator("#game-card-" + id);
  await expect(card.getByText(/Nửa sân.*Đội thắng ở lại.*Ngoài trời/)).toBeVisible();
  await press(card.locator(".card-actions a"));
  await press(guest.getByRole("button", { name: participationVi.slots.request, exact: true }));
  await expect(guest.getByText(participationVi.slots.messages.pending, { exact: true })).toBeVisible();
  await approve(title);
  await expect.poll(async () => (await db.query("select open_slots from sportmap.games where id=$1", [id])).rows[0].open_slots).toBe(1);

  await navigate(page, path);
  await press(page.getByRole("link", { name: court.rotation, exact: true }));
  await expect(page.getByRole("heading", { name: court.rotation, exact: true })).toBeVisible();
  const roster = page.locator("main section li").filter({ has: page.locator("select[name=presence]") });
  await expect(roster).toHaveCount(7);
  for (let index = 0; index < 7; index++) {
    const person = roster.nth(index);
    await person.locator("select[name=presence]").selectOption("ready");
    await press(person.getByRole("button", { name: court.updatePresence, exact: true }));
    await expect(person.locator(":scope > p")).toHaveText(court.presence.ready);
  }
  const suggest = page.getByRole("button", { name: court.suggest, exact: true });
  await press(suggest);
  const getDraft = async () => JSON.parse(await page.locator("input[name=draft]").inputValue());
  const first = await getDraft();
  expect(Object.keys(first)).toHaveLength(6);
  expect(Object.values(first).filter(pick => pick.side === "a")).toHaveLength(3);
  await press(page.getByRole("button", { name: court.startRound, exact: true }));
  await expect(page.getByRole("heading", { name: court.roundRunning, exact: true })).toBeVisible();
  await page.locator("select[name=winner-1]").selectOption("a");
  await screenshot("basketball-winner");
  await press(page.getByRole("button", { name: court.finishRound, exact: true }));
  await expect(page.getByRole("heading", { name: court.roundRunning, exact: true })).toHaveCount(0);
  await press(suggest);
  const next = await getDraft();
  for (const [seat, placement] of Object.entries(first).filter(([, pick]) => pick.side === "a")) {
    expect(next[seat]).toEqual(placement);
  }
  expect(Object.keys(next).filter(seat => !first[seat])).toHaveLength(1);
  expect((await db.query("select winners from sportmap.session_court_rounds where game_id=$1", [id])).rows).toEqual([{ winners: { 1: "a" } }]);

  await navigate(page, path + "/edit");
  await page.locator("input[name=local_start]").fill(time.moved);
  await page.locator("input[name=confirm]").check();
  await press(page.getByRole("button", { name: participationVi.schedule.submit }));
  await expect(page).toHaveURL(/\/my-games\?rescheduled=1$/);
  await navigate(guest, "/my-games");
  const held = guest.locator("#slot-" + id);
  await press(held.getByRole("button", { name: participationVi.slots.reconfirm, exact: true }));
  await expect.poll(async () => (await db.query("select status from sportmap.participations where game_id=$1", [id])).rows[0].status)
    .toBe("confirmed");
  await cancelHostedSession({ page, db, press, id, title, reason: "venue" });
  await openCancellationNotice({ member: guest, path, press, navigate, reason: "venue" });
  await expect(guest.getByText(copy.accessOptions["public-shared"], { exact: false })).toBeVisible();
  await expect(guest.getByRole("link", { name: vi.requestSlotLink, exact: true })).toHaveCount(0);
  await screenshot("basketball-public-court-closure", guest);

  const { rows: [home, away] } = await db.query(`insert into sportmap.sport_groups
    (id,owner_id,kind,name,venue_id,sport_id,weekday,local_time,capacity,team_code) values
    ($1,$2,'team',$5,'sample-basketball','basketball',1,'19:00',10,gen_random_uuid()),
    ($3,$4,'team',$6,'sample-basketball','basketball',1,'19:00',10,gen_random_uuid()) returning id`,
    [randomUUID(), hostId, randomUUID(), playerId, "Bóng rổ nhà QA " + name, "Bóng rổ khách QA " + name]);
  const boardPath = "/intents?sport=basketball&purpose=opponent&city=ho-chi-minh-city";
  await navigate(guest, boardPath);
  await press(guest.locator("summary").filter({ hasText: coreVi.createIntent }));
  const post = guest.locator("form").filter({ has: guest.locator("input[name=requestId]") });
  await post.locator("select[name=team]").selectOption(away.id);
  await post.locator("select[name=format]").selectOption("5v5");
  const seeking = "Tìm đội 5v5 bóng rổ QA " + name;
  await post.locator("textarea[name=description]").fill(seeking);
  await press(post.getByRole("button", { name: coreVi.createIntent, exact: true }));
  await expect(guest.getByText(seeking, { exact: true })).toBeVisible();
  await navigate(page, boardPath + "&format=3v3");
  await expect(page.getByText(seeking, { exact: true })).toHaveCount(0);
  await navigate(page, boardPath + "&format=5v5");
  const publicPost = page.locator("li").filter({ has: page.getByText(seeking, { exact: true }) });
  await press(publicPost.getByRole("link", { name: match.openProposal, exact: true }));
  const opponentPanel = page.locator("section").filter({ has: page.getByRole("heading", { name: match.chooseOwnTeam, exact: true }) });
  const represent = opponentPanel.getByRole("link", { name: "Bóng rổ nhà QA " + name, exact: true });
  await expect(represent).toHaveAttribute("href", new RegExp("/groups/" + home.id + "/matches/new\\?opponent="));
  await press(represent);
  await expect(page.getByRole("heading", { name: match.newBasketball, exact: true })).toBeVisible();
  await expect(page.getByLabel(match.otherTeamCode, { exact: true })).toHaveCount(0);
  await expect(page.getByText("Bóng rổ khách QA " + name, { exact: true })).toBeVisible();
  await expect(page.locator("select[name=format]")).toHaveValue("5v5");
  await page.locator("input[name=start]").fill(time.match);
  await expect(page.locator("select[name=basketball_court_kind]")).toHaveValue("full");
  await page.locator("select[name=basketball_access]").selectOption("public-shared");
  await page.locator("select[name=basketball_end]").selectOption("minutes");
  await page.locator("input[name=basketball_end_value]").fill("12");
  await page.getByRole("combobox", { name: sessionVi.cost, exact: true }).selectOption("shared");
  await press(page.getByRole("button", { name: match.chooseVenue, exact: true }));
  const picker = page.getByRole("dialog", { name: uxV3Vi.chooseVenue, exact: true });
  const choice = picker.getByRole("searchbox", { name: uxV3Vi.venueSearch, exact: true });
  const [venue] = (await db.query("select name from sportmap.venues where id='sample-basketball'")).rows;
  await choice.fill(venue.name);
  await choice.press("Enter");
  await press(picker.locator(".venue-choice").filter({ has: page.getByText(venue.name, { exact: true }) }));
  await press(picker.getByRole("button", { name: uxV3Vi.confirmVenue, exact: true }));
  await expect(picker).toHaveCount(0);
  await press(page.getByRole("button", { name: match.send, exact: true }));
  await expect(page).toHaveURL(/\/groups\/matches\/[a-f0-9-]+\?saved=1$/);
  const matchPath = new URL(page.url()).pathname;
  await expect(page.getByText(match.awaiting, { exact: true })).toBeVisible();
  await navigate(guest, "/groups");
  const awayCard = guest.locator("#team-" + away.id);
  await press(awayCard.getByText(groupsVi.invite, { exact: true }));
  await press(awayCard.getByRole("link", { name: match.view, exact: true }));
  await expect(guest).toHaveURL(url => url.pathname === matchPath);
  await expect(guest.getByText(/Toàn sân · Sân công cộng, dùng chung · 12 phút mỗi lượt/)).toBeVisible();
  await press(guest.getByRole("button", { name: groupsVi.accept, exact: true }));
  await expect(guest.getByText(/Hai đội đã chốt · Bản 1/)).toBeVisible();
  await navigate(page, matchPath);
  await expect(page.getByText(/Hai đội đã chốt · Bản 1/)).toBeVisible();
  await screenshot("basketball-team-match");
  expect((await db.query("select count(*)::int n from sportmap.participations where game_id=$1", [id])).rows[0].n).toBe(1);

  const prepare = async (program, title) => {
    await navigate(page, "/games/new?venue=sample-basketball");
    await expect(page.locator("#creation-form")).toHaveAttribute("data-guard-ready", "true");
    await page.locator("select[name=target_sport_id]").selectOption("basketball");
    await preset.selectOption(program);
    await page.locator("input[name=game_name]").fill(title);
    await page.locator("input[name=local_start]").fill(time.start);
    await page.locator("input[name=slots]").fill("1");
  };
  const publish = async title => {
    await press(page.getByRole("button", { name: participationVi.create.submit, exact: true }));
    await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
    return new URL(page.url()).pathname.split("/").at(-1);
  };
  const skills = "Tập ném cho người mới QA " + name;
  await prepare("skills", skills);
  await expect(page.getByLabel(copy.newcomers, { exact: true })).toBeChecked();
  await page.getByRole("combobox", { name: domainCopy.requirement, exact: true }).selectOption("range");
  await page.getByRole("combobox", { name: domainCopy.from, exact: true }).selectOption("1");
  await page.getByRole("combobox", { name: domainCopy.to, exact: true }).selectOption("1");
  const practiceId = await publish(skills);

  await navigate(guest, "/");
  await guest.getByRole("combobox", { name: vi.sportFilter, exact: true }).selectOption("basketball");
  const practiceCard = guest.locator("#game-card-" + practiceId);
  await expect(practiceCard.getByText(copy.newcomers, { exact: false })).toBeVisible();
  const filter = async (level) => {
    const toolbar = guest.locator(".discovery-toolbar");
    await press(toolbar.getByRole("button", { name: /^Trình độ/ }));
    const dialog = guest.getByRole("dialog");
    await press(dialog.getByRole("button", { name: level, exact: true }));
    await press(dialog.getByRole("button", { name: discoveryV2Vi.applySkill, exact: true }));
    await expect(dialog).toHaveCount(0);
  };
  await filter("Chơi nhóm cơ bản");
  await expect(practiceCard).toHaveCount(0);
  await filter("Học nền tảng");
  await expect(practiceCard.getByText(/^Học nền tảng ·/)).toBeVisible();
  await press(practiceCard.getByRole("link", { name: vi.requestSlotLink, exact: true }));
  await expect(guest.getByText("Tập kỹ năng · Cường độ nhẹ · Chào người mới", { exact: true })).toBeInViewport();
  await screenshot("basketball-skills-request", guest);
  await press(guest.getByRole("button", { name: participationVi.slots.request, exact: true }));
  await expect(guest.getByRole("status").filter({ hasText: participationVi.slots.messages.pending })).toBeVisible();
  await approve(skills);
  await expect.poll(async () => (await db.query(`select g.open_slots,p.status from sportmap.games g
    join sportmap.participations p on p.game_id=g.id where g.id=$1 and p.player_id=$2`, [practiceId, playerId])).rows)
    .toEqual([{ open_slots: 0, status: "confirmed" }]);

  const recruit = "Bổ sung người thứ mười QA " + name;
  await prepare("recruit", recruit);
  await page.locator("input[name=host_plays]").check();
  await page.locator("input[name=guest_count]").fill("8");
  await expect(page.locator("input[name=participant_limit]")).toHaveValue("10");
  await expect(page.locator("input[name=simultaneous]")).toHaveValue("10");
  await expect(page.locator("select[name=basketball_court_kind]")).toHaveValue("full");
  const recruitId = await publish(recruit);
  await navigate(guest, "/");
  await search.fill(recruit);
  await search.press("Enter");
  const recruitCard = guest.locator("#game-card-" + recruitId);
  await expect(recruitCard.getByText(vi.spots(1), { exact: true })).toBeVisible();
  await expect(recruitCard.getByText(copy.courts.full, { exact: false })).toBeVisible();
  await press(recruitCard.getByRole("link", { name: vi.requestSlotLink, exact: true }));
  await press(guest.getByRole("button", { name: participationVi.slots.request, exact: true }));
  await expect(guest.getByRole("status").filter({ hasText: participationVi.slots.messages.pending })).toBeVisible();
  await approve(recruit);
  await expect.poll(async () => (await db.query(`select g.open_slots,c.participant_limit,c.simultaneous,p.status
    from sportmap.games g join sportmap.session_capacity c on c.game_id=g.id
    join sportmap.participations p on p.game_id=g.id and p.player_id=$2 where g.id=$1`, [recruitId, playerId])).rows)
    .toEqual([{ open_slots: 0, participant_limit: 10, simultaneous: 10, status: "confirmed" }]);
  await navigate(guest, "/games/" + recruitId);
  await expect(guest.getByText(participationVi.slots.messages.confirmed, { exact: true })).toBeVisible();
  await screenshot("basketball-tenth-player", guest);
}
