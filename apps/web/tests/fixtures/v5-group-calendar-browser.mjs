import { expect } from "@playwright/test";
import { groupCalendarVi as copy } from "../../src/i18n/group-calendar-vi.ts";
import { groupHandoverVi as handoverVi } from "../../src/i18n/group-handover-vi.ts";
import { gameHandoverVi } from "../../src/i18n/game-handover-vi.ts";
import { coreVi } from "../../src/i18n/core-vi.ts";
import { groupsVi } from "../../src/i18n/groups-vi.ts";
import { participationVi } from "../../src/i18n/participation-vi.ts";
import { sessionPresetVi } from "../../src/i18n/session-presets-vi.ts";
import { tennisV5Vi } from "../../src/i18n/tennis-v5-vi.ts";
import { uxV4Vi } from "../../src/i18n/ux-v4-vi.ts";
import { vi } from "../../src/i18n/vi.ts";

export async function checkGroupCalendar({ page, guest, partner, partnerId, press, navigate, screenshot, db, club, groupId }) {
  const clubCard = tab => tab.locator("section").filter({ has: tab.getByRole("heading", { name: club, exact: true }) });
  const calendar = page.locator("#calendar");
  const series = calendar.locator("form").filter({ has: page.getByRole("button", { name: copy.saveSeries, exact: true }) });
  const path = "/groups/" + groupId;
  await press(clubCard(page).getByRole("link", { name: copy.heading, exact: true }));
  await expect(calendar.getByRole("heading", { name: copy.heading, exact: true })).toBeVisible();
  await press(calendar.locator("summary").filter({ hasText: copy.rule }));
  const [dates] = (await db.query(`
    select ((now() at time zone 'Asia/Ho_Chi_Minh')::date+21)::text as finish,
      ((now() at time zone 'Asia/Ho_Chi_Minh')::date+24)::text as move
  `)).rows;
  await series.locator("input[name=days][value='4']").check();
  await series.locator("input[name=end_day]").fill(dates.finish);
  await press(series.getByRole("button", { name: copy.saveSeries, exact: true }));
  await expect(series.getByRole("status")).toHaveText(copy.saved);
  await expect(calendar.getByText("Thứ Hai, Thứ Năm · 19:00", { exact: true })).toBeVisible();
  const memberName = "Thành viên lịch QA";
  await navigate(page, "/groups");
  const roster = clubCard(page).locator("details").filter({ has: page.locator("summary").filter({ hasText: groupsVi.roster }) });
  await press(roster.locator(":scope > summary"));
  const code = (await roster.locator("code").first().textContent()).trim();

  await navigate(guest, "/groups");
  await press(guest.locator("summary").filter({ hasText: groupsVi.join }));
  const request = guest.locator("form").filter({ has: guest.locator("input[name=alias]") });
  await request.locator("input[name=code]").fill(code);
  await request.locator("input[name=alias]").fill(memberName);
  await press(request.getByRole("button", { name: groupsVi.send, exact: true }));
  await expect(guest).toHaveURL(/result=saved/);
  await expect(clubCard(guest).getByText(new RegExp(groupsVi.pending + "$"))).toBeVisible();
  await expect(clubCard(guest).getByRole("link", { name: copy.heading, exact: true })).toHaveCount(0);
  await navigate(page, "/groups");
  await press(roster.locator(":scope > summary"));
  await press(roster.locator("li").filter({ hasText: memberName }).getByRole("button", { name: groupsVi.approve, exact: true }));
  await expect(page.getByRole("status").filter({ hasText: groupsVi.saved })).toBeVisible();
  await navigate(guest, "/groups");
  const [event] = (await db.query(`
    select id from sportmap.sport_group_occurrences where group_id=$1 and not cancelled and starts_at>now()
    order by starts_at limit 1
  `, [groupId])).rows;
  const privateSession = clubCard(guest).locator("li").filter({ has: guest.locator('input[name=item][value="' + event.id + '"]') });
  await press(privateSession.getByRole("button", { name: groupsVi.attend, exact: true }));
  await expect(privateSession.getByRole("button", { name: groupsVi.withdrawSeat, exact: true })).toBeVisible();
  await navigate(page, "/groups");
  await press(clubCard(page).getByRole("link", { name: groupsVi.publishOccurrence, exact: true })
    .and(page.locator('a[href="/games/new?occurrence=' + event.id + '"]')));
  await expect(page.getByRole("heading", { name: copy.publicationHeading, exact: true })).toBeVisible();
  await expect(page.getByText(copy.reserved(1), { exact: true })).toBeVisible();
  await expect(page.getByText(copy.clubPricing, { exact: true })).toBeVisible();
  await expect(page.locator("select[name=target_sport_id]")).toBeDisabled();
  await page.getByRole("combobox", { name: sessionPresetVi.purpose, exact: true }).selectOption("rally");
  const creation = page.locator("#creation-form");
  await press(creation.getByRole("button", { name: participationVi.create.submit, exact: true }));
  await expect(page).toHaveURL(/\/games\/game-[a-f0-9-]+\?created=1$/);
  const gamePath = new URL(page.url()).pathname;
  const [publishedGame] = (await db.query(`
    select g.brief,g.open_slots from sportmap.games g join sportmap.sport_group_occurrences o on o.game_id=g.id where o.id=$1
  `, [event.id])).rows;
  expect(publishedGame.brief).toMatchObject({ duration: 120, cost: "estimate", amount: 60000, unit: "person", tennis: { program: "rally" } });
  expect(publishedGame.open_slots).toBe(3);
  const published = clubCard(guest).locator("li").filter({ has: guest.getByRole("link", { name: groupsVi.occurrenceGame, exact: true }) });
  const confirm = async () => {
    await navigate(guest, "/groups");
    await press(published.getByRole("link", { name: groupsVi.reconfirmOccurrence, exact: true }));
    await press(guest.getByRole("button", { name: participationVi.slots.reconfirm, exact: true }));
    await expect(guest.getByRole("status").filter({ hasText: participationVi.slots.messages.confirmed })).toBeVisible();
  };
  await confirm();

  await navigate(guest, path);
  const pricing = guest.getByRole("heading", { name: tennisV5Vi.group.title, exact: true }).locator("..");
  await expect(pricing.getByText(/300\.000\s*₫\s*\/\s*tháng/i)).toBeVisible();
  await expect(pricing.getByText(/60\.000\s*₫/)).toBeVisible();
  await pricing.scrollIntoViewIfNeeded();
  await screenshot("tennis-member-prices", guest);
  await navigate(partner, "/");
  const search = partner.getByRole("combobox", { name: uxV4Vi.search, exact: true });
  await search.fill(club);
  await search.press("Enter");
  const gameId = gamePath.split("/").at(-1);
  const card = partner.locator("#game-card-" + gameId);
  await press(card.getByRole("link", { name: vi.requestSlotLink, exact: true }));
  await expect(partner.getByText(/Dự kiến 60\.000\s*₫\/người/)).toBeInViewport();
  await expect(partner.getByText(/300\.000\s*₫/)).toHaveCount(0);
  await press(partner.getByRole("button", { name: participationVi.slots.request, exact: true }));
  await expect(partner.getByRole("status").filter({ hasText: participationVi.slots.messages.pending })).toBeVisible();
  await navigate(page, "/my-games");
  const pending = page.locator("li").filter({ has: page.locator(`input[name=gameId][value="${gameId}"]`) })
    .filter({ has: page.getByRole("button", { name: participationVi.slots.approve, exact: true }) });
  await press(pending.getByRole("button", { name: participationVi.slots.approve, exact: true }));
  await expect.poll(async () => (await db.query(`select p.status,
    exists(select from sportmap.sport_group_members where group_id=$2 and user_id=$3) as member
    from sportmap.participations p where p.game_id=$1 and p.player_id=$3`, [gameId, groupId, partnerId])).rows)
    .toEqual([{ status: "confirmed", member: false }]);

  const changeUrl = path + "?occurrence=" + event.id + "#calendar";
  await navigate(page, gamePath + "/edit");
  await expect(page.locator("#schedule-form input[name=local_start]")).toHaveAttribute("readonly", "");
  const timeEditor = page.getByRole("link", { name: participationVi.schedule.groupCalendar, exact: true });
  await expect(timeEditor).toHaveAttribute("href", changeUrl);
  await press(timeEditor);
  const move = calendar.locator("form").filter({ has: page.getByRole("button", { name: copy.saveOne, exact: true }) });
  await move.locator("input[name=new_local_start]").fill(dates.move + "T20:30");
  await move.locator("input[name=reason]").fill("Dời giờ sân trong nhóm QA");
  await press(move.getByRole("button", { name: copy.saveOne, exact: true }));
  const reason = calendar.getByText("Dời giờ sân trong nhóm QA", { exact: true });
  await expect(reason).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    await page.evaluate(() => innerWidth),
  );
  await reason.scrollIntoViewIfNeeded();
  await screenshot("group-calendar");
  await confirm();

  await navigate(page, path);
  const other = calendar.getByRole("link", { name: copy.editOne, exact: true })
    .and(calendar.locator("a:not([href='" + changeUrl + "'])")).first();
  const selected = await other.getAttribute("href");
  await press(other);
  const single = calendar.locator("li").filter({ has: page.getByText(copy.backCalendar, { exact: true }) });
  await press(single.locator("summary").filter({ hasText: copy.cancelOne }));
  const cancel = single.locator("form").filter({ has: page.getByRole("button", { name: copy.cancelOne, exact: true }) });
  await cancel.locator("input[name=reason]").fill("Sân nghỉ trong lịch QA");
  await press(cancel.getByRole("button", { name: copy.cancelOne, exact: true }));
  await expect(calendar.getByText("Sân nghỉ trong lịch QA", { exact: true })).toBeVisible();
  const eventId = new URL(selected, page.url()).searchParams.get("occurrence");
  const [cancelled] = (await db.query("select cancelled,explicit_change from sportmap.sport_group_occurrences where id=$1", [eventId])).rows;
  expect(cancelled).toEqual({ cancelled: true, explicit_change: true });

  const handover = page.locator("#group-handover");
  await press(handover.locator("summary"));
  await handover.getByRole("combobox", { name: handoverVi.member }).selectOption({ label: memberName });
  await press(handover.getByRole("button", { name: handoverVi.offer, exact: true }));
  await expect(handover.getByRole("status")).toHaveText(handoverVi.offered);
  await navigate(guest, path);
  const offer = guest.locator("#group-handover");
  await expect(offer.getByRole("button", { name: handoverVi.accept, exact: true })).toBeVisible();
  await press(offer.getByRole("button", { name: handoverVi.accept, exact: true }));
  await expect(offer.getByRole("status")).toHaveText(handoverVi.saved);
  await expect(guest.locator("#calendar summary").filter({ hasText: copy.rule })).toBeVisible();
  await navigate(page, "/groups");
  await expect(clubCard(page).getByText(new RegExp(groupsVi.member + "$"))).toBeVisible();
  await press(clubCard(page).getByRole("button", { name: groupsVi.leave, exact: true }));
  await expect(clubCard(page)).toHaveCount(0);

  const gameOfferPath = gamePath + "/handover";
  await navigate(page, gamePath + "/edit");
  await press(page.getByRole("link", { name: gameHandoverVi.heading, exact: true }));
  await expect(page).toHaveURL(url => url.pathname === gameOfferPath);
  const recipient = page.getByRole("combobox", { name: gameHandoverVi.choose });
  const options = await recipient.locator("option").all();
  expect(options).toHaveLength(2);
  const only = await options[1].getAttribute("value");
  await recipient.selectOption(only);
  await press(page.getByRole("button", { name: gameHandoverVi.offer, exact: true }));
  await expect(page.getByRole("status").filter({ hasText: gameHandoverVi.offered })).toBeVisible();
  await navigate(guest, "/notifications");
  await press(guest.getByRole("tab", { name: coreVi.newNotices, exact: true }));
  const newOffer = guest.locator('a[href="' + gameOfferPath + '"]');
  await expect(newOffer).toHaveCount(1);
  const notice = guest.locator("li").filter({ has: newOffer });
  await expect(notice.getByText(coreVi.noticeKinds.game_ownership_offered, { exact: true })).toBeVisible();
  await press(newOffer);
  await expect(guest.getByRole("button", { name: gameHandoverVi.accept, exact: true })).toBeVisible();
  await press(guest.getByRole("button", { name: gameHandoverVi.accept, exact: true }));
  await expect(guest.getByRole("status").filter({ hasText: gameHandoverVi.saved })).toBeVisible();
  const formerHost = await page.request.get(gamePath + "/edit");
  expect(formerHost.status()).toBe(404);
  await navigate(guest, gamePath + "/edit");
  await expect(guest.getByRole("link", { name: participationVi.schedule.groupCalendar, exact: true })).toBeVisible();
}
