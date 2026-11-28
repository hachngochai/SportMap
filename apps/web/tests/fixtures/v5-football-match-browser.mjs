import { randomUUID } from "node:crypto";
import { expect } from "@playwright/test";
import { footballMatchVi as copy } from "../../src/i18n/football-match-vi.ts";
import { groupsVi } from "../../src/i18n/groups-vi.ts";
import { groupCalendarVi } from "../../src/i18n/group-calendar-vi.ts";
import { coreVi } from "../../src/i18n/core-vi.ts";
import { footballLineupVi } from "../../src/i18n/football-lineup-vi.ts";
import { participationVi } from "../../src/i18n/participation-vi.ts";
import { positionVi } from "../../src/i18n/position-vi.ts";
import { sessionVi } from "../../src/i18n/session-vi.ts";
import { sessionPresetVi } from "../../src/i18n/session-presets-vi.ts";
import { uxV3Vi } from "../../src/i18n/ux-v3-vi.ts";
import { uxV4Vi } from "../../src/i18n/ux-v4-vi.ts";
import { productVi } from "../../src/i18n/product-vi.ts";
import { notificationVi } from "../../src/i18n/notification-vi.ts";
import { discoveryV2Vi } from "../../src/i18n/discovery-v2-vi.ts";
import { vi } from "../../src/i18n/vi.ts";
import { domainCopy } from "../../src/modules/games/sport-domain.ts";
import { cancelHostedSession } from "./v5-game-lifecycle-browser.mjs";
import { checkSessionCardOrder } from "./v5-mobile-reading-states.mjs";

async function filterFootballRole({ tab, press, position, format = "futsal", level }) {
  await press(tab.locator(".discovery-toolbar").getByRole("button", { name: /^Trình độ/ }));
  const filters = tab.getByRole("dialog", { name: discoveryV2Vi.skillTitle });
  await filters.getByRole("combobox", { name: discoveryV2Vi.format, exact: true }).selectOption(format);
  const positionField = filters.getByRole("combobox", { name: "Vị trí", exact: true });
  await expect(positionField).toBeVisible();
  await positionField.selectOption(position);
  if (level) await press(filters.getByRole("button", { name: level, exact: true }));
  const result = tab.waitForResponse(response => {
    if (new URL(response.url()).pathname !== "/api/discovery/games" || response.request().method() !== "POST") return false;
    const criteria = response.request().postDataJSON()?.criteria;
    return criteria?.formatIds?.[0] === format && criteria.context?.position === position;
  });
  await press(filters.getByRole("button", { name: discoveryV2Vi.applySkill, exact: true }));
  const applied = await result;
  expect(applied.status()).toBe(200);
  expect(await applied.finished()).toBeNull();
  await expect(tab.locator(".discovery-results")).toHaveAttribute("aria-busy", "false");
}

async function findRecruitingGame({ tab, navigate, footballId }) {
  await navigate(tab, "/");
  await tab.getByRole("combobox", { name: vi.sportFilter, exact: true }).selectOption("football");
  const search = tab.getByRole("combobox", { name: uxV4Vi.search, exact: true });
  await search.fill("Futsal QA tuyển thủ môn");
  await search.press("Enter");
  const card = tab.locator("#game-card-" + footballId);
  await expect(card).toBeVisible();
  return card;
}

export async function checkFootballRecruitment({ page, guest, db, playerId, press, navigate, screenshot }) {
  const title = "Sân 7 QA cần thêm người";
  const kickoff = (await db.query(`select to_char((now()+interval '90 minutes') at time zone 'Asia/Ho_Chi_Minh',
    'YYYY-MM-DD"T"HH24:MI') as start`)).rows[0].start;
  const name = page.locator("input[name=game_name]");
  const form = page.locator("#creation-form");
  const chunks = /\/_next\/static\/chunks\/[^?]+\.js(?:\?.*)?$/;
  const { promise: resumeChunks, resolve } = Promise.withResolvers();
  const holdChunk = async (route) => {
    await resumeChunks;
    await route.continue();
  };
  await page.route(chunks, holdChunk);
  try {
    await navigate(page, "/games/new?venue=sample-binh-thanh", { waitUntil: "commit" });
    await name.fill(title);
    await expect(form).not.toHaveAttribute("data-guard-ready", "true");
  } finally {
    resolve();
    await page.unrouteAll({ behavior: "wait" });
  }
  await expect(form).toHaveAttribute("data-guard-ready", "true");
  await expect(name).toHaveValue(title);
  const leave = page.waitForEvent("dialog");
  const back = press(page.locator("a.page-back"));
  const dialog = await leave;
  expect(dialog.message()).toBe(productVi.leaveForm);
  await dialog.dismiss();
  await back;
  await expect(name).toHaveValue(title);
  await page.getByRole("combobox", { name: domainCopy.format, exact: true }).selectOption("7v7");
  await page.getByRole("combobox", { name: domainCopy.requirement, exact: true }).selectOption("range");
  await page.getByRole("combobox", { name: domainCopy.to, exact: true }).selectOption("2");
  await page.getByRole("combobox", { name: domainCopy.from, exact: true }).selectOption("2");
  await page.getByLabel(positionVi.enable, { exact: true }).check();
  await page.getByLabel(positionVi.counts.goalkeeper, { exact: true }).fill("1");
  await page.getByLabel(positionVi.counts.outfield, { exact: true }).fill("2");
  await page.locator("input[name=host_plays]").check();
  await page.locator("input[name=guest_goalkeepers]").fill("1");
  await page.locator("input[name=guest_outfield]").fill("9");
  await expect(page.locator("input[name=participant_limit]")).toHaveValue("14");
  await page.locator("input[name=local_start]").fill(kickoff);
  await page.locator("select[name=choice-intensity]").selectOption("moderate");
  await page.getByRole("combobox", { name: sessionVi.cost, exact: true }).selectOption("estimate");
  await page.getByLabel(sessionVi.amount, { exact: true }).fill("50000");
  await press(page.getByText(sessionVi.optional, { exact: true }));
  await page.locator("select[name=brief-booking]").selectOption("host-confirmed");
  await page.getByLabel(sessionVi.duration, { exact: true }).fill("90");
  await expect(name).toHaveValue(title);
  await press(page.getByRole("button", { name: participationVi.create.submit, exact: true }));
  await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
  const path = new URL(page.url()).pathname;
  expect(path).toMatch(/^\/games\/game-[a-f0-9-]{36}$/);
  const id = path.split("/").at(-1);
  await expect(page.getByText(sessionVi.hostClaim, { exact: true })).toBeVisible();

  await navigate(guest, "/");
  await guest.getByRole("combobox", { name: vi.sportFilter, exact: true }).selectOption("football");
  const card = guest.locator("#game-card-" + id);
  await expect(card).toBeVisible();
  const selectArea = async (venueId) => {
    const { rows: [{ name, area: district, city }] } = await db.query(`select v.name,v.area,c.name_vi as city
      from sportmap.venues v join sportmap.cities c on c.id=v.city_id where v.id=$1`, [venueId]);
    const mobile = guest.viewportSize().width < 768;
    await press(guest.getByRole("button", { name: uxV3Vi.floatingMap, exact: true }));
    const area = mobile ? guest.getByRole("dialog", { name: discoveryV2Vi.areaTitle }) : guest.getByRole("complementary", { name: discoveryV2Vi.map });
    const search = area.getByRole("searchbox", { name: vi.placeSearch, exact: true });
    await search.fill(name + " " + city);
    await press(area.getByRole("button", { name: vi.placeSubmit, exact: true }));
    await press(area.locator(".area-editor > div").first().getByRole("button", { name: [name, district, city].join(" · "), exact: true }));
    await press(area.getByRole("button", { name: "5 km", exact: true }));
    const result = guest.waitForResponse(response => new URL(response.url()).pathname === "/api/discovery/games"
      && response.request().method() === "POST" && response.request().postDataJSON()?.area?.mode === "radius");
    await press(area.getByRole("button", { name: discoveryV2Vi.applyArea, exact: true }));
    const response = await result;
    expect(response.status()).toBe(200);
    expect(response.request().postDataJSON()).toMatchObject({ sportId: "football", area: { mode: "radius", radiusKm: 5 } });
    if (!mobile) await press(area.getByRole("button", { name: discoveryV2Vi.closeMap, exact: true }));
  };
  await selectArea("sample-venue-ha-noi");
  await expect(card).toHaveCount(0);
  await selectArea("sample-binh-thanh");
  await expect(card).toBeVisible();

  const search = { tab: guest, press, position: "outfield", format: "7v7" };
  await filterFootballRole({ ...search, level: "Chủ động phối hợp" });
  await expect(card).toHaveCount(0);
  await filterFootballRole({ ...search, level: "Phối hợp phong trào" });
  await expect(card.getByText("Cần 1 thủ môn + 2 cầu thủ sân", { exact: true })).toBeVisible();
  await expect(card.getByText("Bóng đá · Sân 7", { exact: true })).toBeVisible();
  const price = /Dự kiến 50\.000\s*₫\/người/;
  await checkSessionCardOrder({ page: guest, card, level: /^Phối hợp phong trào ·/, price,
    width: 360, label: "football-card-comparison", screenshot });
  await card.scrollIntoViewIfNeeded();
  await screenshot("football-seven-role-card", guest);
  await press(card.getByRole("link", { name: vi.requestSlotLink, exact: true }));
  await expect(guest).toHaveURL(url => url.pathname === path + "/join");
  await expect(guest.getByText(price)).toBeInViewport();
  await guest.getByLabel(positionVi.select).selectOption("outfield");
  const { slots } = participationVi;
  await press(guest.getByRole("button", { name: slots.request, exact: true }));
  await expect(guest.getByRole("status").filter({ hasText: slots.messages.pending })).toBeVisible();
  await navigate(page, "/my-games");
  const request = page.locator("li").filter({ has: page.locator('input[name=gameId][value="' + id + '"]') })
    .filter({ has: page.getByRole("button", { name: slots.approve, exact: true }) });
  await press(request.getByRole("button", { name: slots.approve, exact: true }));
  await expect.poll(async () => (await db.query(`select status,recruitment_position from sportmap.participations
    where game_id=$1 and player_id=$2`, [id, playerId])).rows[0]).toEqual({ status: "confirmed", recruitment_position: "outfield" });
  await navigate(guest, "/notifications");
  await press(guest.locator("#tab-inbox-information"));
  const approved = guest.locator("li").filter({ has: guest.locator('a[href="' + path + '?from=inbox"]') })
    .filter({ has: guest.getByText(notificationVi.kinds.PlayerJoined, { exact: true }) });
  await expect(approved).toBeVisible();
  await navigate(guest, path);
  await expect(guest.getByText("Thủ môn · Còn 1/2 suất", { exact: true })).toBeVisible();
  await expect(guest.getByText("Cầu thủ sân · Còn 1/11 suất", { exact: true })).toBeVisible();
  await cancelHostedSession({ page, db, press, id, title, reason: "weather" });
}

export async function checkFootballMatch({ page, guest, db, hostId, playerId, press, navigate, screenshot, name }) {
  const { rows: [home, away] } = await db.query(`insert into sportmap.sport_groups
    (id,owner_id,kind,name,venue_id,sport_id,weekday,local_time,capacity,team_code) values
    ($1,$2,'team','Đội QA Sài Gòn','sample-binh-thanh','football',1,'19:00',7,gen_random_uuid()),
    ($3,$4,'team','Đội QA Hà Nội','sample-venue-ha-noi','football',1,'19:00',7,gen_random_uuid())
    returning id`, [randomUUID(), hostId, randomUUID(), playerId]);
  const { rows: [time] } = await db.query(`select to_char((now()+interval '2 days') at time zone 'Asia/Ho_Chi_Minh','YYYY-MM-DD"T"HH24:MI') as start`);

  const board = "/intents?sport=football&purpose=opponent&city=ha-noi";
  const seeking = "Tìm đội sân 7 giao hữu QA " + name;
  await navigate(guest, board);
  await press(guest.locator("summary").filter({ hasText: coreVi.createIntent }));
  const intentForm = guest.locator("form").filter({ has: guest.locator("input[name=requestId]") });
  await intentForm.locator("select[name=team]").selectOption(away.id);
  await intentForm.locator("select[name=format]").selectOption("7v7");
  await intentForm.locator("select[name=intensity]").selectOption("friendly");
  await intentForm.locator("textarea[name=description]").fill(seeking);
  await press(intentForm.getByRole("button", { name: coreVi.createIntent, exact: true }));
  await expect(guest.getByText(seeking, { exact: true })).toBeVisible();
  await navigate(page, board + "&format=7v7&intensity=competitive");
  await expect(page.getByText(seeking, { exact: true })).toHaveCount(0);
  await navigate(page, board + "&format=7v7&intensity=friendly");
  const publicPost = page.locator("li").filter({ has: page.getByText(seeking, { exact: true }) });
  await press(publicPost.getByRole("link", { name: copy.openProposal, exact: true }));
  const opponentPanel = page.locator("section").filter({ has: page.getByRole("heading", { name: copy.chooseOwnTeam, exact: true }) });
  const representative = opponentPanel.getByRole("link", { name: "Đội QA Sài Gòn", exact: true });
  await expect(representative).toHaveAttribute("href", new RegExp("/groups/" + home.id + "/matches/new\\?opponent="));
  await press(representative);
  await expect(page.getByRole("heading", { name: copy.new, exact: true })).toBeVisible();
  await expect(page.getByLabel(copy.otherTeamCode, { exact: true })).toHaveCount(0);
  await expect(page.getByText("Đội QA Hà Nội", { exact: true })).toBeVisible();
  await expect(page.locator("select[name=format]")).toHaveValue("7v7");
  await expect(page.locator("select[name=intensity]")).toHaveValue("friendly");
  await page.locator("input[name=start]").fill(time.start);
  await expect(page.locator("input[name=start]")).toHaveValue(time.start);
  await press(page.getByRole("button", { name: copy.send, exact: true }));
  await expect(page).toHaveURL(/\/groups\/matches\/[a-f0-9-]+\?saved=1$/);
  const matchPath = new URL(page.url()).pathname;
  await expect(page.getByText(copy.chooseTerms, { exact: true })).toBeVisible();

  await navigate(guest, "/groups");
  const awayCard = guest.locator("#team-" + away.id);
  await press(awayCard.getByText(groupsVi.invite, { exact: true }));
  await press(awayCard.getByRole("link", { name: copy.view, exact: true }));
  await expect(guest).toHaveURL(url => url.pathname === matchPath);
  await expect(guest.getByRole("button", { name: groupsVi.accept, exact: true })).toHaveCount(0);
  await press(guest.getByText(copy.suggestChanges, { exact: true }));
  const intensity = guest.getByRole("combobox", { name: copy.intensity, exact: true });
  await expect(intensity).toBeVisible();
  await intensity.selectOption("moderate");
  await press(guest.getByRole("button", { name: copy.chooseVenue, exact: true }));
  const venue = guest.getByRole("dialog", { name: uxV3Vi.chooseVenue, exact: true });
  const search = venue.getByRole("searchbox", { name: uxV3Vi.venueSearch, exact: true });
  const { rows: [matchVenue] } = await db.query(`select v.name,v.area,c.name_vi city from sportmap.venues v
    join sportmap.cities c on c.id=v.city_id where v.id='sample-venue-ha-noi'`);
  await search.fill(matchVenue.name);
  await search.press("Enter");
  const awayVenue = venue.locator(".venue-choice")
    .filter({ has: guest.getByText(matchVenue.name, { exact: true }) })
    .filter({ hasText: "Hà Nội" });
  await expect(awayVenue).toBeEnabled();
  await press(awayVenue);
  await press(venue.getByRole("button", { name: uxV3Vi.confirmVenue, exact: true }));
  await expect(venue).toHaveCount(0);
  await guest.getByRole("combobox", { name: sessionVi.cost, exact: true }).selectOption("shared");
  await press(guest.getByRole("button", { name: copy.saveChanges, exact: true }));
  await expect(guest.getByText(copy.awaiting, { exact: true })).toBeVisible();
  await expect(guest.getByText(/Chờ xác nhận · Bản 2/)).toBeVisible();

  await navigate(page, matchPath);
  await press(page.getByRole("button", { name: groupsVi.accept, exact: true }));
  await expect(page.getByText(/Hai đội đã chốt · Bản 2/)).toBeVisible();
  await expect(page.getByText([matchVenue.name, matchVenue.city, matchVenue.area].join(" · "), { exact: true }).filter({ visible: true })).toBeVisible();
  await expect(page.getByText("Chia chi phí thực tế", { exact: true })).toBeVisible();
  const originalWidth = page.viewportSize().width;
  if (originalWidth < 500) {
    await page.setViewportSize({ width: 320, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    await page.setViewportSize({ width: originalWidth, height: 844 });
  }
  await screenshot("football-match");
  await press(page.locator("summary").filter({ hasText: groupsVi.cancelMatch }));
  await page.getByLabel(copy.confirmCancel, { exact: true }).check();
  await press(page.getByRole("button", { name: groupsVi.cancelMatch, exact: true }));
  await expect(page.getByText(/Đã hủy · Bản 2/)).toBeVisible();
  const { rows: [stored] } = await db.query("select status,terms_revision from sportmap.sport_team_invites where id=$1",
    [matchPath.split("/").at(-1)]);
  expect(stored).toEqual({ status: "cancelled", terms_revision: 1 });
  const matchId = matchPath.split("/").at(-1);
  const { rows: cancelledNotices } = await db.query(`select id::text,recipient_id from sportmap.user_notifications
    where target_path=$1 and dedup_key=$2`, [matchPath, "team:" + matchId + ":cancelled:1"]);
  expect(cancelledNotices).toHaveLength(1);
  expect(cancelledNotices[0].recipient_id).toBe(playerId);
  await navigate(guest, "/notifications");
  await press(guest.getByRole("tab", { name: coreVi.newNotices, exact: true }));
  const cancellation = guest.locator("li").filter({ has: guest.locator('input[name=noticeId][value="' + cancelledNotices[0].id + '"]') });
  await expect(cancellation.getByText(coreVi.noticeKinds.team_match, { exact: true })).toBeVisible();
  await press(cancellation.getByRole("link", { name: coreVi.open, exact: true }));
  await expect(guest.getByText(/Đã hủy · Bản 2/)).toBeVisible();

  await navigate(page, "/intents?sport=football&purpose=opponent");
  await press(page.locator("summary").filter({ hasText: coreVi.createIntent }));
  const newIntent = page.locator("details form").filter({ has: page.locator("input[name=requestId]") });
  await newIntent.locator("select[name=city]").selectOption("ha-noi");
  await newIntent.locator("select[name=format]").selectOption("futsal");
  await newIntent.locator("select[name=intensity]").selectOption("moderate");
  const post = "Đội QA tìm đối Futsal cuối tuần " + name;
  await newIntent.locator("textarea[name=description]").fill(post);
  await press(newIntent.getByRole("button", { name: coreVi.createIntent, exact: true }));
  await expect(page.getByText(post, { exact: true })).toBeVisible();
  const filters = "/intents?purpose=opponent&sport=football&city=ha-noi&format=futsal";
  await navigate(guest, filters + "&intensity=moderate");
  const card = guest.locator("li").filter({ has: guest.getByText(post, { exact: true }) });
  await expect(card.getByText("Futsal · Vừa", { exact: true })).toBeVisible();
  await navigate(guest, filters + "&intensity=competitive");
  await expect(guest.getByText(post, { exact: true })).toHaveCount(0);
}

export async function checkFootballWeekly({ page, guest, partner, db, hostId, playerId, partnerId, press, navigate, screenshot, name }) {
  const title = "Đội bóng đá hàng tuần QA " + name;
  const alias = "Cầu thủ đội QA";
  await navigate(page, "/games/new?venue=sample-binh-thanh");
  await expect(page.locator("#creation-form")).toHaveAttribute("data-guard-ready", "true");
  const preset = page.getByRole("combobox", { name: sessionPresetVi.purpose, exact: true });
  await preset.selectOption("regular");
  await press(page.getByRole("link", { name: sessionPresetVi.follow + " · Đội cố định", exact: true }));
  await expect(page).toHaveURL(/\/groups\?sport=football$/);
  const create = page.locator("form").filter({ has: page.getByRole("button", { name: groupsVi.create, exact: true }) });
  await create.locator("input[name=name]").fill(title);
  await create.locator("select[name=kind]").selectOption("team");
  await create.locator("select[name=venue]").selectOption("sample-binh-thanh");
  await create.locator("select[name=day]").selectOption("1");
  await create.locator("input[name=time]").fill("20:00");
  await create.locator("input[name=seats]").fill("4");
  await press(create.getByRole("button", { name: groupsVi.create, exact: true }));
  await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
  const [{ id: groupId }] = (await db.query("select id from sportmap.sport_groups where owner_id=$1 and name=$2", [hostId, title])).rows;
  const team = tab => tab.locator("#team-" + groupId);
  try {
    await db.query("insert into sportmap.sport_group_members(group_id,user_id,alias,approved) values($1,$2,$3,true)",
      [groupId, playerId, alias]);
    await navigate(page, "/groups");
    await press(team(page).getByRole("button", { name: groupCalendarVi.generate, exact: true }));
    await expect(team(page).getByRole("link", { name: groupsVi.publishOccurrence, exact: true }).nth(1)).toBeVisible();
    const [day, following] = (await db.query(`select id from sportmap.sport_group_occurrences
      where group_id=$1 and starts_at>now() and not cancelled order by starts_at limit 2`, [groupId])).rows;
    const privateRow = tab => team(tab).locator("li").filter({ has: tab.locator(`input[name=item][value="${day.id}"]`) });
    await navigate(guest, "/groups");
    await press(privateRow(guest).getByRole("button", { name: groupsVi.attend, exact: true }));
    await expect(privateRow(guest).getByRole("button", { name: groupsVi.withdrawSeat, exact: true })).toBeVisible();

    await press(team(page).getByRole("link", { name: groupCalendarVi.heading, exact: true }));
    const managePath = "/groups/" + groupId + "?occurrence=" + day.id + "#calendar";
    const manageDay = page.getByRole("link", { name: groupCalendarVi.editOne, exact: true })
      .and(page.locator(`a[href="${managePath}"]`));
    await press(manageDay);
    const list = page.locator("#calendar");
    await expect(list.getByRole("heading", { name: groupCalendarVi.attendees, exact: true })).toBeVisible();
    const attendee = list.getByText(alias, { exact: true });
    await expect(attendee).toBeVisible();
    await attendee.scrollIntoViewIfNeeded();
    await screenshot("football-weekly-attendees");
    await navigate(guest, managePath);
    await expect(guest.getByRole("heading", { name: groupCalendarVi.heading, exact: true })).toBeVisible();
    await expect(guest.getByRole("heading", { name: groupCalendarVi.attendees, exact: true })).toHaveCount(0);

    await press(list.getByRole("link", { name: groupsVi.publishOccurrence, exact: true }));
    await expect(page.getByText(groupCalendarVi.reserved(1), { exact: true })).toBeVisible();
    await expect(page.locator("select[name=target_sport_id]")).toHaveValue("football");
    await press(page.getByRole("button", { name: participationVi.create.submit, exact: true }));
    await expect(page).toHaveURL(/\/games\/game-[a-f0-9-]+\?created=1$/);
    const path = new URL(page.url()).pathname, id = path.split("/").at(-1);
    await navigate(guest, "/groups");
    await press(team(guest).getByRole("link", { name: groupsVi.reconfirmOccurrence, exact: true }));
    await press(guest.getByRole("button", { name: participationVi.slots.reconfirm, exact: true }));
    await expect(guest.getByRole("status").filter({ hasText: participationVi.slots.messages.confirmed })).toBeVisible();

    await navigate(partner, "/");
    const search = partner.getByRole("combobox", { name: uxV4Vi.search, exact: true });
    await search.fill(title);
    await search.press("Enter");
    await press(partner.locator("#game-card-" + id).getByRole("link", { name: vi.requestSlotLink, exact: true }));
    await press(partner.getByRole("button", { name: participationVi.slots.request, exact: true }));
    await expect(partner.getByRole("status").filter({ hasText: participationVi.slots.messages.pending })).toBeVisible();
    await navigate(page, "/my-games");
    const pending = page.locator("li").filter({ has: page.locator(`input[name=gameId][value="${id}"]`) })
      .filter({ has: page.getByRole("button", { name: participationVi.slots.approve, exact: true }) });
    await press(pending.getByRole("button", { name: participationVi.slots.approve, exact: true }));
    const participation = actor => db.query("select status from sportmap.participations where game_id=$1 and player_id=$2", [id, actor])
      .then(result => result.rows[0]?.status);
    await expect.poll(() => participation(partnerId)).toBe("confirmed");
    await navigate(guest, "/groups");
    await press(privateRow(guest).getByRole("button", { name: groupsVi.withdrawSeat, exact: true }));
    await expect.poll(() => participation(playerId)).toBe("withdrawn");
    expect((await db.query(`select
      exists(select from sportmap.sport_group_members where group_id=$1 and user_id=$2 and approved) as member_remains,
      exists(select from sportmap.sport_group_members where group_id=$1 and user_id=$3) as dropin_member,
      (select game_id from sportmap.sport_group_occurrences where id=$4) as following_game`,
    [groupId, playerId, partnerId, following.id])).rows[0]).toEqual({ member_remains: true, dropin_member: false, following_game: null });
  } finally {
    await db.query("delete from sportmap.sport_groups where id=$1", [groupId]);
  }
}

export async function checkFootballSideMove({ page, guest, db, footballId, playerId, press, navigate, screenshot }) {
  const slot = participationVi.slots;
  const lineup = footballLineupVi;
  const detail = "/games/" + footballId;
  const path = detail + "/lineup";
  const card = await findRecruitingGame({ tab: guest, navigate, footballId });
  await filterFootballRole({ tab: guest, press, position: "goalkeeper" });
  await expect(card.getByText("Cần 1 thủ môn + 2 cầu thủ sân", { exact: true })).toBeVisible();
  await screenshot("football-position-search", guest);
  await press(card.getByRole("link", { name: vi.requestSlotLink, exact: true }));
  await expect(guest).toHaveURL(url => url.pathname === detail + "/join");
  await guest.getByLabel(positionVi.select).selectOption("goalkeeper");
  await press(guest.getByRole("button", { name: slot.request, exact: true }));
  await expect(guest.getByRole("status").filter({ hasText: slot.messages.pending })).toBeVisible();
  await navigate(page, "/my-games");
  const request = page.locator("li").filter({ has: page.locator('input[name=gameId][value="' + footballId + '"]') })
    .filter({ has: page.getByRole("button", { name: slot.approve, exact: true }) });
  await press(request.getByRole("button", { name: slot.approve, exact: true }));
  await expect(request).toHaveCount(0);

  await navigate(page, path);
  const edit = page.locator('select[name^="seat-"]');
  await expect(edit).toHaveCount(4);
  const [seat] = (await db.query("select s.seat_key from sportmap.games g cross join lateral sportmap.football_lineup_seats(g) s"
    + " where g.id=$1 and s.user_id=$2", [footballId, playerId])).rows;
  expect(seat?.seat_key).toMatch(/^[a-f0-9]{64}$/);
  for (const field of await edit.all()) await field.selectOption("reserve");
  const goalkeeper = page.locator('select[name="seat-' + seat.seat_key + '"]');
  await goalkeeper.selectOption("a");
  await press(page.getByRole("button", { name: lineup.save, exact: true }));
  await expect(page.getByRole("status").filter({ hasText: lineup.saved })).toBeVisible();
  await expect(goalkeeper).toBeDisabled();

  const stored = async () => (await db.query(`select g.open_slots,p.status,p.recruitment_position,l.assignments->>$3 as side
    from sportmap.games g join sportmap.participations p on p.game_id=g.id and p.player_id=$2
    join sportmap.football_lineups l on l.game_id=g.id where g.id=$1`, [footballId, playerId, seat.seat_key])).rows[0];
  const before = await stored();
  expect(before).toMatchObject({ side: "a", status: "confirmed", recruitment_position: "goalkeeper" });
  await page.locator("select[name=member_seat]").selectOption(seat.seat_key);
  await page.locator("select[name=new_side]").selectOption("b");
  await press(page.getByRole("button", { name: lineup.moves.offer, exact: true }));
  await expect(page.getByRole("status").filter({ hasText: lineup.moves.results.offered })).toBeVisible();
  expect(await stored()).toEqual(before);

  await navigate(guest, "/notifications");
  await press(guest.getByRole("tab", { name: coreVi.newNotices, exact: true }));
  const notice = guest.locator("li").filter({ has: guest.getByRole("heading", { name: coreVi.noticeKinds.football_side_offered, exact: true }) })
    .filter({ has: guest.locator('a[href="' + path + '"]') });
  await press(notice.getByRole("link", { name: coreVi.open, exact: true }));
  await expect(guest).toHaveURL(url => url.pathname === path);
  const offer = guest.getByRole("heading", { name: lineup.moves.incoming, exact: true });
  await expect(offer).toBeVisible();
  if (guest.viewportSize().width < 500) {
    await guest.setViewportSize({ width: 320, height: 844 });
    expect(await guest.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    await guest.setViewportSize({ width: 390, height: 844 });
  }
  await offer.scrollIntoViewIfNeeded();
  await screenshot("football-side-offer", guest);
  await press(guest.getByRole("button", { name: lineup.moves.accept, exact: true }));
  await expect(guest.getByRole("status").filter({ hasText: lineup.moves.results.accepted })).toBeVisible();
  await expect(guest.getByRole("heading", { name: lineup.groups.b, exact: true })).toBeVisible();
  expect(await stored()).toEqual({ ...before, side: "b" });
}

export async function checkFootballReplacement({ page, guest, replacement, db, footballId, playerId, partnerId, press, navigate, screenshot }) {
  const detail = "/games/" + footballId;
  const title = "Futsal QA tuyển thủ môn";
  const { slots } = participationVi;
  const state = async () => (await db.query(`select player_id,status,recruitment_position from sportmap.participations
    where game_id=$1 order by player_id`, [footballId])).rows;
  const missingKeeper = await findRecruitingGame({ tab: replacement, navigate, footballId });
  await filterFootballRole({ tab: replacement, press, position: "goalkeeper" });
  await expect(missingKeeper).toHaveCount(0);
  await filterFootballRole({ tab: replacement, press, position: "outfield" });
  await expect(missingKeeper.getByText("Cần 2 cầu thủ sân", { exact: true })).toBeVisible();

  await navigate(guest, "/my-games");
  await press(guest.getByRole("tab", { name: productVi.upcoming, exact: true }));
  const held = guest.locator("#slot-" + footballId);
  await press(held.getByRole("button", { name: slots.withdraw, exact: true }));
  await expect.poll(async () => (await state()).find(row => row.player_id === playerId)?.status).toBe("withdrawn");

  const card = await findRecruitingGame({ tab: replacement, navigate, footballId });
  await filterFootballRole({ tab: replacement, press, position: "goalkeeper" });
  await expect(card.getByText("Cần 1 thủ môn + 2 cầu thủ sân", { exact: true })).toBeVisible();
  const join = card.getByRole("link", { name: vi.requestSlotLink, exact: true });
  await replacement.bringToFront();
  await join.scrollIntoViewIfNeeded();
  await expect(join).toBeInViewport();
  await press(join);
  await expect(replacement).toHaveURL(url => url.pathname === detail + "/join");
  const position = replacement.getByLabel(positionVi.select);
  await expect(position.locator('option[value="goalkeeper"]')).toBeEnabled();
  await position.selectOption("goalkeeper");
  await screenshot("football-goalkeeper-replacement", replacement);
  await press(replacement.getByRole("button", { name: slots.request, exact: true }));
  await expect(replacement.getByRole("status").filter({ hasText: slots.messages.pending })).toBeVisible();

  await navigate(page, "/my-games");
  const offered = page.locator("li").filter({ has: page.locator('input[name=gameId][value="' + footballId + '"]') })
    .filter({ has: page.getByRole("button", { name: slots.approve, exact: true }) });
  await press(offered.getByRole("button", { name: slots.approve, exact: true }));
  await expect.poll(async () => (await state()).filter(row => row.status === "confirmed")).toEqual([
    { player_id: partnerId, status: "confirmed", recruitment_position: "goalkeeper" },
  ]);
  await cancelHostedSession({ page, db, press, id: footballId, title, reason: "weather" });
  await navigate(replacement, "/notifications");
  await press(replacement.locator("#tab-inbox-information"));
  const cancelled = replacement.locator("li").filter({ has: replacement.getByRole("heading", { name: title, exact: true }) })
    .filter({ has: replacement.locator('a[href="' + detail + '?from=inbox"]') })
    .filter({ has: replacement.getByText(notificationVi.kinds.GameCancelled, { exact: true }) });
  await expect(cancelled).toBeVisible();
  await screenshot("football-weather-notice", replacement);
}
