import { expect } from "@playwright/test";
import { courtFieldsVi } from "../../src/i18n/court-fields-vi.ts";
import { discoveryV2Vi } from "../../src/i18n/discovery-v2-vi.ts";
import { groupsVi } from "../../src/i18n/groups-vi.ts";
import { groupCalendarVi } from "../../src/i18n/group-calendar-vi.ts";
import { participationVi } from "../../src/i18n/participation-vi.ts";
import { productVi } from "../../src/i18n/product-vi.ts";
import { pairVi } from "../../src/i18n/pair-vi.ts";
import { courtRotationVi } from "../../src/i18n/court-rotation-vi.ts";
import { sessionPresetVi } from "../../src/i18n/session-presets-vi.ts";
import { sessionExpenseVi } from "../../src/i18n/session-expense-vi.ts";
import { sessionVi } from "../../src/i18n/session-vi.ts";
import { chatVi } from "../../src/i18n/chat-vi.ts";
import { tennisV5Vi as copy } from "../../src/i18n/tennis-v5-vi.ts";
import { vi } from "../../src/i18n/vi.ts";
import { domainCopy } from "../../src/modules/games/sport-domain.ts";
import { checkGroupCalendar } from "./v5-group-calendar-browser.mjs";
import { checkSessionTemplate } from "./v5-template-browser.mjs";
import { checkChatAndReport } from "./v5-chat-report-browser.mjs";
import { addSessionExpense } from "./v5-expense-browser.mjs";
import { cancelHostedSession, openCancellationNotice } from "./v5-game-lifecycle-browser.mjs";

export async function checkTennisSession({ page, guest, partner, db, playerId, partnerId, press, navigate, screenshot, name }) {
  const creation = "/games/new?venue=sample-tennis";
  const [time] = (await db.query(`select to_char((now()+interval '55 minutes') at time zone 'Asia/Ho_Chi_Minh','YYYY-MM-DD"T"HH24:MI') as start`)).rows;
  await db.exec(`insert into sportmap.verified_tennis_courts(venue_id,court_label,surface,source_url,version)
    values('sample-tennis','S1','hard','https://example.test/court',1) on conflict do nothing`);
  const choosePreset = (mode) => page.getByRole("combobox", { name:sessionPresetVi.purpose, exact:true }).selectOption(mode);
  const start = async (mode, title) => {
    await navigate(page,creation);
    await expect(page.locator("#creation-form")).toHaveAttribute("data-guard-ready", "true");
    await page.locator("select[name=target_sport_id]").selectOption("tennis");
    await choosePreset(mode);
    await page.locator("input[name=game_name]").fill(title);
    await page.locator("input[name=local_start]").fill(time.start);
  };
  const post = () => press(page.getByRole("button", { name:participationVi.create.submit,exact:true }));
  const ntrp = async (minimum, maximum) => {
    await page.getByRole("combobox", { name: domainCopy.system, exact: true }).selectOption("usta.ntrp.entered");
    await page.getByRole("combobox", { name: domainCopy.requirement, exact: true }).selectOption("range");
    await page.getByRole("spinbutton", { name: domainCopy.from, exact: true }).fill(minimum);
    await page.getByRole("spinbutton", { name: domainCopy.to, exact: true }).fill(maximum);
  };
  const approve = async (id, title) => {
    await navigate(page, "/my-games");
    const application = page.locator("li").filter({ has: page.getByRole("heading", { name: title, exact: true }) })
      .filter({ has: page.getByRole("button", { name: participationVi.slots.approve, exact: true }) });
    await press(application.getByRole("button", { name: participationVi.slots.approve, exact: true }));
    await expect(application).toHaveCount(0);
    await expect.poll(async () => (await db.query(`select g.open_slots,p.status from sportmap.games g
      join sportmap.participations p on p.game_id=g.id where g.id=$1 and p.player_id=$2`, [id, playerId])).rows[0])
      .toEqual({ status: "confirmed", open_slots: 0 });
  };
  const courtEnd = async id => (await db.query(`select to_char(
    (starts_at+(brief->>'duration')::int*interval '1 minute') at time zone 'Asia/Ho_Chi_Minh','HH24:MI') as ends
    from sportmap.games where id=$1`, [id])).rows[0].ends;
  const applySolo = async ({ card, id, title, label, program, range }) => {
    await press(card.getByRole("link", { name: vi.requestSlotLink, exact: true }));
    await expect(guest).toHaveURL(url => url.pathname === "/games/" + id + "/join");
    await expect(guest.getByRole("heading", { name: title, exact: true })).toBeVisible();
    await expect(guest.getByText(copy.programs[program] + " · " + copy.modes.singles, { exact: true })).toBeInViewport();
    await expect(guest.getByText(range + " · NTRP", { exact: false })).toBeInViewport();
    if (program === "rally") await expect(guest.getByText(copy.scoring, { exact: true })).toHaveCount(0);
    await screenshot(label, guest);
    await press(guest.getByRole("button", { name: participationVi.slots.request, exact: true }));
    await expect(guest.getByText(participationVi.slots.messages.pending, { exact: true })).toBeVisible();
    await approve(id, title);
    await cancelHostedSession({ page, db, press, id, title, reason: "other" });
  };

  const rallyName = "Tennis QA tập rally " + name;
  await start("rally",rallyName);
  await expect(page.locator("select[name=tennis_sets]")).toHaveCount(0);
  await page.locator("input[name=host_plays]").check();
  await ntrp("2.5", "3.5");
  await post();
  await expect(page.getByRole("heading", { name:rallyName,exact:true })).toBeVisible();
  await expect(page.getByText(/Tập rally · Đánh đơn/)).toBeVisible();
  await expect(page.getByText(copy.scoring, { exact:true })).toHaveCount(0);
  const rallyId = new URL(page.url()).pathname.split("/").at(-1);
  await navigate(guest,"/");
  await guest.getByRole("combobox", { name:vi.sportFilter,exact:true }).selectOption("tennis");
  const rallyCard = guest.locator("#game-card-" + rallyId);
  await expect(rallyCard).toBeVisible();
  const skill = guest.locator(".discovery-toolbar").getByRole("button", { name:/^Trình độ/ });
  const filter = async (rating, format) => {
    await press(skill);
    const dialog = guest.getByRole("dialog");
    if (format) await dialog.getByRole("combobox", { name: discoveryV2Vi.format, exact: true }).selectOption(format);
    await dialog.getByRole("combobox", { name:discoveryV2Vi.system,exact:true }).selectOption("usta.ntrp.entered");
    await dialog.getByRole("spinbutton", { name:discoveryV2Vi.from,exact:true }).fill(rating);
    await dialog.getByRole("spinbutton", { name:discoveryV2Vi.to,exact:true }).fill(rating);
    await press(dialog.getByRole("button", { name:discoveryV2Vi.applySkill,exact:true }));
    await expect(dialog).toHaveCount(0);
  };
  await filter("4");
  await expect(rallyCard).toHaveCount(0);
  await filter("3");
  await expect(rallyCard).toBeVisible();
  await applySolo({ card: rallyCard, id: rallyId, title: rallyName, label: "tennis-rally-request", program: "rally", range: "2.5 – 3.5" });

  const singlesTitle = "Tennis QA tìm bạn đánh đơn " + name;
  await start("singles", singlesTitle);
  await expect(page.getByRole("combobox", { name: domainCopy.format, exact: true })).toHaveValue("singles");
  await page.locator("input[name=host_plays]").check();
  await page.locator("input[name=slots]").fill("1");
  await ntrp("3", "3.5");
  await post();
  await expect(page.getByRole("heading", { name: singlesTitle, exact: true })).toBeVisible();
  const singles = new URL(page.url()).pathname.split("/").at(-1);
  await navigate(guest, "/");
  await guest.getByRole("combobox", { name: vi.sportFilter, exact: true }).selectOption("tennis");
  const singlesCard = guest.locator("#game-card-" + singles);
  await expect(singlesCard).toBeVisible();
  await filter("3.5", "doubles");
  await expect(singlesCard).toHaveCount(0);
  await filter("3.5", "singles");
  await expect(singlesCard).toBeVisible();
  await applySolo({ card: singlesCard, id: singles, title: singlesTitle, label: "tennis-singles-request", program: "match", range: "3 – 3.5" });

  const title = "Tennis QA người thứ tư " + name;
  await start("fill-fourth",title);
  await expect(page.locator("input[name=slots]")).toHaveValue("1");
  await expect(page.locator("input[name=guest_count]")).toHaveValue("2");
  await expect(page.locator("input[name=host_plays]")).toBeChecked();
  await expect(page.locator("input[name=participant_limit]")).toHaveValue("4");
  await expect(page.locator("input[name=simultaneous]")).toHaveValue("4");
  await page.locator("input[name=brief-duration]").fill("120");
  await page.locator("select[name=tennis_shelter]").selectOption("covered");
  await press(page.getByText(courtFieldsVi.labels, { exact:true }));
  await page.locator("input[name=tennis_court]").fill("S1");
  await press(page.getByText(copy.scoring, { exact:true }));
  await page.locator("select[name=tennis_sets]").selectOption("3");
  await page.locator("select[name=tennis_deuce]").selectOption("no-ad");
  await press(page.getByText(sessionVi.optional, { exact:true }));
  await page.locator("select[name=brief-booking]").selectOption("host-confirmed");
  await screenshot("tennis-creation");
  await post();
  await expect(page.getByRole("heading", { name:title,exact:true })).toBeVisible();
  await expect(page.getByText("S1 · " + copy.surfaces.hard, { exact:true })).toBeVisible();
  await expect(page.getByRole("link", { name:copy.venueEvidence,exact:true })).toHaveAttribute("href","https://example.test/court");
  const path = new URL(page.url()).pathname, id = path.split("/").at(-1);
  await screenshot("tennis-detail");

  await navigate(guest,path+"/join");
  const firstEnd = await courtEnd(id);
  await expect(guest.locator("main time")).toContainText(" – " + firstEnd);
  await expect(guest.getByText(pairVi.title, { exact: true })).toHaveCount(0);
  await press(guest.getByRole("button", { name:participationVi.slots.request,exact:true }));
  await expect(guest.getByText(participationVi.slots.messages.pending, { exact:true })).toBeVisible();
  await approve(id, title);
  const { chatPath, reply } = await checkChatAndReport({ page, guest, partner, db, partnerId, path, press, navigate, screenshot, name });

  await navigate(page,path+"/edit");
  await press(page.getByText(copy.courtChange.heading, { exact:true }));
  const edit = page.locator("details").filter({ hasText:copy.courtChange.heading });
  await edit.locator("input[name=slot_duration]").fill("75");
  await edit.getByLabel(copy.courtChange.confirm, { exact:true }).check();
  await press(edit.getByRole("button", { name:copy.courtChange.submit,exact:true }));
  await expect(edit.getByRole("status")).toHaveText(copy.courtChange.rescheduled);
  const laterEnd = await courtEnd(id);
  expect(laterEnd).not.toBe(firstEnd);
  await navigate(guest, chatPath);
  await expect(guest.getByRole("heading", { name: chatVi.unavailable, exact: true })).toBeVisible();
  await expect(guest.getByText(reply, { exact: true })).toHaveCount(0);
  await navigate(guest,"/my-games");
  const reserved = guest.locator("#slot-" + id);
  await press(reserved.getByRole("button", { name:participationVi.slots.reconfirm,exact:true }));
  await expect.poll(async () => (await db.query("select status from sportmap.participations where game_id=$1",[id])).rows[0].status).toBe("confirmed");
  await navigate(guest, chatPath);
  await expect(guest.getByText(reply, { exact: true })).toBeVisible();
  await navigate(guest, path);
  await expect(guest.locator("article time").first()).toContainText(" – " + laterEnd);

  await navigate(page,"/my-games");
  await press(page.getByRole("tab", { name:productVi.hosting,exact:true }));
  const hosted = page.locator("li").filter({has:page.getByRole("heading", { name:title,exact:true })})
    .filter({has:page.getByText(participationVi.lifecycle.cancel, { exact:true })});
  await press(hosted.getByText(participationVi.lifecycle.cancel,{exact:true}));
  await hosted.locator("select[name=reason]").selectOption("weather");
  await hosted.getByLabel(participationVi.lifecycle.confirm,{exact:true}).check();
  await press(hosted.getByRole("button", { name:participationVi.lifecycle.cancelSubmit,exact:true }));
  await expect.poll(async () => (await db.query("select status from sportmap.games where id=$1",[id])).rows[0].status).toBe("cancelled");
  await openCancellationNotice({ member: guest, path, press, navigate, reason: "weather" });

  const pairPath = await checkFixedPair({ page, guest, partner, playerId, partnerId, db, press, navigate, screenshot,
    start, post, title: "Tennis QA đối tập theo cặp " + name });
  await db.query("update sportmap.games set starts_at=now()-interval '3 hours' where id=$1", [pairPath.split("/").at(-1)]);
  await navigate(page, pairPath + "/expenses");
  const charges = [
    { label: "Bóng dùng thêm QA", total: "80000", share: /Phần của bạn · 20\.000/ },
    { label: "Đèn sân phát sinh QA", total: "40000", share: /Phần của bạn · 10\.000/ },
  ];
  for (const { label, total } of charges) await addSessionExpense({ page, press, label, total, people: 4 });
  await navigate(guest, pairPath + "/expenses");
  await expect(guest.getByText(sessionExpenseVi.offApp, { exact: true })).toBeVisible();
  for (const { label, share } of charges) {
    const item = guest.locator("main > ul > li").filter({ has: guest.getByRole("heading").filter({ hasText: label }) });
    await expect(item.getByRole("heading", { name: share })).toBeVisible();
  }
  await screenshot("tennis-extra-court-costs", guest);

  await navigate(page,creation);
  await choosePreset("regular");
  await press(page.getByRole("link", { name:/Hội tennis cố định/ }));
  await expect(page).toHaveURL(/\/groups\?sport=tennis$/);
  const club = "Hội tennis QA " + name;
  const groupForm = page.locator("form").filter({has:page.getByRole("button", { name:groupsVi.create,exact:true })});
  await groupForm.locator("input[name=name]").fill(club);
  await groupForm.locator("select[name=kind]").selectOption("club");
  await groupForm.locator("input[name=time]").fill("19:00");
  await groupForm.locator("input[name=seats]").fill("4");
  await press(groupForm.getByRole("button", { name:groupsVi.create,exact:true }));
  await expect(page.getByRole("heading", { name:club,exact:true })).toBeVisible();
  const groupId = new URL(page.url()).pathname.split("/").at(-1);
  await page.locator("select[name=chosen_period]").selectOption("month");
  await page.locator("input[name=member_price]").fill("300000");
  await page.locator("input[name=dropin_price]").fill("60000");
  await page.locator("input[name=slot_duration]").fill("120");
  await press(page.getByRole("button", { name:copy.group.submit,exact:true }));
  await expect(page.getByText(copy.group.saved, { exact:true })).toBeVisible();
  await screenshot("tennis-club");
  await navigate(page,"/groups");
  const clubPanel = page.locator("section").filter({has:page.getByRole("heading", { name:club,exact:true })});
  await press(clubPanel.getByRole("button", { name:groupCalendarVi.generate,exact:true }));
  await checkGroupCalendar({ page, guest, partner, partnerId, press, navigate, screenshot, db, club, groupId });
  await checkSessionTemplate({ page, guest, db, press, navigate, screenshot, sourcePath: path, title });
}

async function checkFixedPair({ page, guest, partner, playerId, partnerId, db, press, navigate, screenshot, start, post, title }) {
  await start("fixed-pair", title);
  await expect(page.locator("select[name=tennis_mode]")).toHaveValue("fixed");
  await page.locator("input[name=slots]").fill("2");
  await page.locator("input[name=host_plays]").check();
  await page.locator("input[name=guest_count]").fill("1");
  await press(page.getByText(copy.scoring, { exact: true }));
  await page.locator("select[name=tennis_deuce]").selectOption("no-ad");
  await page.getByRole("combobox", { name: domainCopy.system, exact: true }).selectOption("usta.ntrp.entered");
  await page.getByRole("combobox", { name: domainCopy.requirement, exact: true }).selectOption("range");
  await page.getByRole("spinbutton", { name: domainCopy.from, exact: true }).fill("3");
  await page.getByRole("spinbutton", { name: domainCopy.to, exact: true }).fill("4");
  await post();
  await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
  await expect(page.getByText(/Một điểm quyết định/)).toBeVisible();
  const path = new URL(page.url()).pathname;
  const id = path.split("/").at(-1);
  const group = guest.locator("details").filter({ has: guest.getByText(pairVi.title, { exact: true }) });
  await navigate(guest, path + "/join");
  await press(group.locator("summary"));
  await expect(group.getByRole("link", { name: pairVi.findPartner, exact: true })).toHaveAttribute("href", "/players?sport=tennis");
  const { rows: [connection] } = await db.query(`update sportmap.player_invites set sport_id='tennis'
    where sender_id=$1 and recipient_id=$2 and sport_id='pickleball' and status='accepted' returning id`,
    [playerId, partnerId]);
  expect(connection?.id).toBeTruthy();
  try {
    await navigate(guest, path + "/join");
    await press(group.locator("summary"));
    await expect(group.getByText(copy.pairTerms, { exact: true })).toBeVisible();
    await group.getByRole("combobox", { name: pairVi.contact, exact: true }).selectOption(connection.id);
    await press(group.getByRole("button", { name: pairVi.invite, exact: true }));
    await expect(group.getByRole("status")).toHaveText(pairVi.status.invited);
    const row = tab => tab.locator('li[id^="pair-"]').filter({ has: tab.getByRole("heading", { name: title, exact: true }) });
    await navigate(page, "/my-games");
    await expect(row(page)).toHaveCount(0);
    await navigate(partner, "/my-games");
    await press(row(partner).getByRole("button", { name: pairVi.accept, exact: true }));
    await expect(row(partner).getByRole("button", { name: pairVi.accept, exact: true })).toHaveCount(0);
    await navigate(page, "/my-games");
    await press(row(page).getByRole("button", { name: pairVi.approve, exact: true }));
    await expect(row(page)).toHaveCount(0);

    const court = courtRotationVi;
    await navigate(page, path + "/court-turns");
    await expect(page.getByRole("heading", { name: court.rotation, exact: true })).toBeVisible();
    const players = page.locator("main li").filter({ has: page.locator("select[name=presence]") });
    await expect(players).toHaveCount(4);
    for (const row of await players.all()) {
      await row.locator("select[name=presence]").selectOption("ready");
      await press(row.getByRole("button", { name: court.updatePresence, exact: true }));
      await expect(row.locator(":scope > p").first()).toHaveText(court.presence.ready);
    }
    await press(page.getByRole("button", { name: court.suggest, exact: true }));
    await expect(page.getByText(court.fixedPair, { exact: true })).toBeVisible();
    await press(page.getByRole("button", { name: court.startRound, exact: true }));
    await expect(page.getByRole("heading", { name: court.roundRunning, exact: true })).toBeVisible();
    const [rowInfo] = (await db.query(`select g.open_slots,r.running,k.first_seat,k.second_seat
      from sportmap.games g join sportmap.session_court_rotations r on r.game_id=g.id
      cross join lateral sportmap.badminton_pair_seats(g) k where g.id=$1`, [id])).rows;
    expect(rowInfo.open_slots).toBe(0);
    expect(rowInfo.running[rowInfo.first_seat]).toBeTruthy();
    expect(rowInfo.running[rowInfo.first_seat]).toEqual(rowInfo.running[rowInfo.second_seat]);
    await screenshot("tennis-fixed-pair");
    await press(page.getByRole("button", { name: court.finishRound, exact: true }));
    await expect(page.getByRole("heading", { name: court.roundRunning, exact: true })).toHaveCount(0);
    return path;
  } finally {
    // The legacy connection is unique per account pair. Restore the shared fixture for the next browser.
    await db.query("update sportmap.player_invites set sport_id='pickleball' where id=$1", [connection.id]);
  }
}
