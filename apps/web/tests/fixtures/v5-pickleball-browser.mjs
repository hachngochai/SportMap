import { expect } from "@playwright/test";
import { chatVi } from "../../src/i18n/chat-vi.ts";
import { courtRotationVi as court } from "../../src/i18n/court-rotation-vi.ts";
import { directChatVi } from "../../src/i18n/direct-chat-vi.ts";
import { pickleballV5Vi as copy } from "../../src/i18n/pickleball-v5-vi.ts";
import { pairVi } from "../../src/i18n/pair-vi.ts";
import { participationVi } from "../../src/i18n/participation-vi.ts";
import { playersVi } from "../../src/i18n/players-vi.ts";
import { productVi } from "../../src/i18n/product-vi.ts";
import { discoveryV2Vi } from "../../src/i18n/discovery-v2-vi.ts";
import { sessionPresetVi } from "../../src/i18n/session-presets-vi.ts";
import { sessionTermsVi } from "../../src/i18n/session-terms-vi.ts";
import { uxV3Vi } from "../../src/i18n/ux-v3-vi.ts";
import { uxV4Vi } from "../../src/i18n/ux-v4-vi.ts";
import { vi } from "../../src/i18n/vi.ts";
import { saveCourtGroup } from "./v5-court-groups-browser.mjs";
import { cancelHostedSession } from "./v5-game-lifecycle-browser.mjs";

async function connectInFinder({ guest, partner, db, playerId, partnerId, press, navigate, screenshot }) {
  const { rows: [candidate] } = await db.query(`select city_id,play_cell,display_name from sportmap.player_profiles where user_id=$1`, [partnerId]);
  // The synthetic profiles start ready for Finder. The connection and pair always begin in the UI.
  await db.query(`insert into sportmap.player_profiles (user_id,city_id,display_name,play_cell,visible)
    values($1,$2,'Người chơi QA',$3,true) on conflict(user_id) do update
    set visible=true, city_id=excluded.city_id, play_cell=excluded.play_cell`, [playerId, candidate.city_id, candidate.play_cell]);
  await db.query("insert into sportmap.player_sports(user_id,sport_id) values($1,'pickleball') on conflict do nothing", [playerId]);
  await db.query("update sportmap.player_profiles set visible=true,disclose_profile=true where user_id=$1", [partnerId]);
  const relation = async () => (await db.query(`select id,status from sportmap.player_invites
    where sender_id=$1 and recipient_id=$2 and sport_id='pickleball'`, [playerId, partnerId])).rows[0];
  expect(await relation()).toBeUndefined();

  await navigate(guest, "/games/new?venue=sample-thao-dien");
  await guest.locator("select[name=target_sport_id]").selectOption("pickleball");
  await guest.getByRole("combobox", { name: sessionPresetVi.purpose, exact: true }).selectOption("find-partner");
  await press(guest.getByRole("link", { name: /Tìm bạn đánh cặp/ }));
  await expect(guest).toHaveURL(url => url.pathname === "/players" && url.searchParams.get("sport") === "pickleball");

  const finder = guest.locator("#player-search");
  await expect(finder.getByRole("combobox", { name: playersVi.sport, exact: true })).toHaveValue("pickleball");
  const area = finder.getByRole("searchbox", { name: uxV3Vi.region, exact: true });
  await area.fill("Sài Gòn");
  await area.press("Enter");
  await press(finder.getByRole("button", { name: "Thành phố Hồ Chí Minh", exact: true }));
  await press(finder.getByRole("button", { name: playersVi.search, exact: true }));
  const result = finder.locator("li").filter({ has: guest.getByRole("heading", { name: candidate.display_name, exact: true }) });
  await expect(result).toBeVisible();
  await expect(result.getByText(candidate.display_name, { exact: true })).toHaveCount(1);
  await result.scrollIntoViewIfNeeded();
  await screenshot("pickleball-finder-partner", guest);
  await press(result.getByRole("button", { name: directChatVi.contactPlayer, exact: true }));
  await expect(guest).toHaveURL(/\/players\/chat\/[a-f0-9-]{36}$/);
  const thread = new URL(guest.url()).pathname;
  const id = thread.split("/").at(-1);
  const message = "Chào bạn, mình tìm bạn đánh đôi pickleball để tập buổi tới.";
  await guest.getByRole("textbox", { name: chatVi.message, exact: true }).fill(message);
  await press(guest.getByRole("button", { name: chatVi.send, exact: true }));
  await expect(guest.getByText(directChatVi.waiting, { exact: true })).toBeVisible();
  await expect.poll(relation).toEqual({ id, status: "pending" });

  await navigate(partner, "/notifications");
  await press(partner.locator(`a[href="${thread}?from=inbox"]`));
  await expect(partner.locator("ol").getByText(message, { exact: false })).toBeVisible();
  await press(partner.getByRole("button", { name: directChatVi.accept, exact: true }));
  await expect.poll(relation).toEqual({ id, status: "accepted" });
  return id;
}

export async function checkPickleballSocial({ page, guest, db, playerId, press, navigate, screenshot, name }) {
  const title = "Pickleball QA giao lưu đi lẻ " + name;
  const [time] = (await db.query(`select to_char((now()+interval '75 minutes') at time zone 'Asia/Ho_Chi_Minh',
    'YYYY-MM-DD"T"HH24:MI') as starts`)).rows;
  await navigate(page, "/games/new?venue=sample-thao-dien");
  await expect(page.locator("#creation-form")).toHaveAttribute("data-guard-ready", "true");
  await page.locator("select[name=target_sport_id]").selectOption("pickleball");
  await page.getByRole("combobox", { name: sessionPresetVi.purpose, exact: true }).selectOption("social-rotation");
  await expect(page.locator("select[name=pickleball_mode]")).toHaveValue("rotation");
  await page.locator("input[name=game_name]").fill(title);
  await page.locator("input[name=local_start]").fill(time.starts);
  await page.locator("input[name=slots]").fill("1");
  await page.locator("input[name=host_plays]").check();
  await page.locator("input[name=guest_count]").fill("2");
  await expect(page.locator("input[name=simultaneous]")).toHaveValue("4");
  await press(page.getByRole("button", { name: participationVi.create.submit, exact: true }));
  await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
  const path = new URL(page.url()).pathname, id = path.split("/").at(-1);

  await navigate(guest, "/");
  await guest.getByRole("combobox", { name: vi.sportFilter, exact: true }).selectOption("pickleball");
  const card = guest.locator("#game-card-" + id);
  await expect(card.getByText(new RegExp(copy.modes.rotation))).toBeVisible();
  await press(card.locator(".card-actions a"));
  await expect(guest).toHaveURL(url => url.pathname === path + "/join");
  await expect(guest.getByText(copy.pairRequired, { exact: true })).toHaveCount(0);
  await press(guest.getByRole("button", { name: participationVi.slots.request, exact: true }));
  await expect(guest.getByRole("status").filter({ hasText: participationVi.slots.messages.pending })).toBeVisible();
  await navigate(page, "/my-games");
  const application = page.locator("li").filter({ has: page.locator('input[name=gameId][value="' + id + '"]') })
    .filter({ has: page.getByRole("button", { name: participationVi.slots.approve, exact: true }) });
  await press(application.getByRole("button", { name: participationVi.slots.approve, exact: true }));
  await expect.poll(async () => (await db.query(`select status from sportmap.participations
    where game_id=$1 and player_id=$2`, [id, playerId])).rows[0]?.status).toBe("confirmed");

  await navigate(page, path);
  await press(page.getByRole("link", { name: court.rotation, exact: true }));
  const roster = page.locator("main section li").filter({ has: page.locator("select[name=presence]") });
  await expect(roster).toHaveCount(4);
  for (const person of await roster.all()) {
    await person.locator("select[name=presence]").selectOption("ready");
    await press(person.getByRole("button", { name: court.updatePresence, exact: true }));
    await expect(person.locator(":scope > p").first()).toHaveText(court.presence.ready);
  }
  await press(page.getByRole("button", { name: court.suggest, exact: true }));
  await press(page.getByRole("button", { name: court.startRound, exact: true }));
  const running = page.getByRole("heading", { name: court.roundRunning, exact: true });
  await expect(running).toBeVisible();
  await running.scrollIntoViewIfNeeded();
  await screenshot("pickleball-social-rotation");
  await press(page.getByRole("button", { name: court.finishRound, exact: true }));
  await expect(running).toHaveCount(0);
  const [state] = (await db.query(`select g.open_slots,
    (select count(*)::int from sportmap.game_pair_requests where game_id=g.id) pairs,
    (select count(*)::int from sportmap.session_court_rounds where game_id=g.id) rounds
    from sportmap.games g where g.id=$1`, [id])).rows;
  expect(state).toEqual({ open_slots: 0, pairs: 0, rounds: 1 });
  await navigate(page, "/my-games");
  await cancelHostedSession({ page, db, press, id, title, reason: "other" });
}

export async function checkPickleballSession({ page, guest, partner, db, playerId, partnerId, press, navigate, screenshot, name }) {
  const [time] = (await db.query(`select to_char((now()+interval '45 minutes') at time zone 'Asia/Ho_Chi_Minh','YYYY-MM-DD"T"HH24:MI') as start`)).rows;
  const connection = await connectInFinder({ guest, partner, db, playerId, partnerId, press, navigate, screenshot });
  await db.query("delete from sportmap.pickleball_ratings where user_id=$1 and rating_type='gender-doubles'", [partnerId]);
  const title = "Pickleball QA điều lệ đôi " + name;
  await navigate(page, "/games/new?venue=sample-thao-dien");
  const sport = page.locator("select[name=target_sport_id]");
  await sport.selectOption("pickleball");
  const preset = page.getByRole("combobox", { name: sessionPresetVi.purpose, exact: true });
  await preset.selectOption("drills");
  await expect(page.locator("select[name=pickleball_program]")).toHaveValue("dink");
  await preset.selectOption("find-partner");
  await expect(page.getByRole("link", { name: /Tìm bạn đánh cặp/ })).toHaveAttribute("href", "/players?sport=pickleball");
  await preset.selectOption("fixed-pair");
  await expect(page.locator("select[name=pickleball_mode]")).toHaveValue("fixed");
  await page.locator("input[name=game_name]").fill(title);
  await page.locator("input[name=local_start]").fill(time.start);
  await page.locator("input[name=slots]").fill("4");
  await page.locator("input[name=pickleball_court_count]").fill("2");
  await page.locator("select[name=pickleball_cover]").selectOption("covered");
  await page.locator("input[name=pickleball_team_rule]").check();
  await expect(page.locator("input[name=guest_count]")).toHaveCount(0);
  await page.locator("input[name=pickleball_individual_max]").fill("4.400");
  await page.locator("input[name=pickleball_team_max]").fill("3.800");
  await screenshot("pickleball-fixed-creation");
  await press(page.getByRole("button", { name: participationVi.create.submit, exact: true }));
  await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
  await expect(page.getByText(copy.individualRange("2","4,4"), { exact: true })).toBeVisible();
  const path = new URL(page.url()).pathname, id = path.split("/").at(-1);

  await navigate(guest, "/");
  await guest.getByRole("combobox", { name: vi.sportFilter, exact: true }).selectOption("pickleball");
  const card = guest.locator("#game-card-" + id);
  await expect(card).toBeVisible();
  const skill = guest.locator(".discovery-toolbar").getByRole("button", { name: /^Trình độ/ });
  const filter = async rating => {
    await press(skill);
    const dialog = guest.getByRole("dialog");
    const fields = dialog.locator("details").filter({ has: guest.getByText(copy.sessionFilters, { exact:true }) });
    if (await fields.getAttribute("open") === null) await press(fields.locator("summary"));
    await fields.getByRole("combobox", { name: copy.ratingType, exact: true }).selectOption("gender-doubles");
    await fields.getByRole("textbox", { name: copy.declaredValue, exact: true }).fill(rating);
    await fields.getByRole("checkbox", { name: copy.nrOnly, exact: true }).check();
    await press(dialog.getByRole("button", { name: discoveryV2Vi.applySkill, exact: true }));
    await expect(dialog).toHaveCount(0);
  };
  await filter("4,500");
  await expect(card).toHaveCount(0);
  await filter("4,250");
  await expect(card).toBeVisible();
  await press(card.getByRole("link", { name: title, exact: true }));
  await expect(guest).toHaveURL(url => url.pathname === path);
  await press(guest.locator("[data-game-actions]").getByRole("link", { name: vi.requestSlotLink, exact: true }));
  await expect(guest.getByText(copy.pairRequired, { exact: true })).toBeVisible();
  await press(guest.getByRole("link", { name: copy.enterRating, exact: true }));
  const ratingForm = guest.locator("#gender-doubles");
  await ratingForm.getByRole("textbox", { name: copy.declaredValue, exact:true }).fill("3,450");
  await press(ratingForm.getByRole("button", { name: copy.saveRating, exact: true }));
  await expect(ratingForm.getByRole("status")).toHaveText(copy.ratingMessages.saved);
  const back = guest.locator("a.page-back");
  await expect(back).toHaveAttribute("href", path + "/join");
  await press(back);
  const pairContact = guest.getByRole("combobox", { name: pairVi.contact, exact: true });
  await expect(pairContact).toBeVisible();
  await pairContact.selectOption(connection);
  await press(guest.getByRole("button", { name: pairVi.invite, exact: true }));
  await expect(guest.getByText(pairVi.status.invited, { exact: true })).toBeVisible();

  const partnerRow = partner.locator("li[id^=pair-]").filter({ has: partner.getByRole("heading", { name:title, exact:true }) });
  await navigate(partner, "/my-games");
  await expect(partnerRow.getByText(copy.pairTerms, { exact:true })).toBeVisible();
  await press(partnerRow.getByRole("button", { name: pairVi.accept, exact:true }));
  await expect(partnerRow.getByRole("button", { name: pairVi.accept, exact:true })).toHaveCount(0);
  await navigate(page, "/my-games");
  const pending = page.locator("li[id^=pair-]").filter({ has: page.getByRole("heading", { name:title, exact:true }) });
  await expect(pending.getByRole("checkbox", { name:copy.reviewMissing, exact:true })).toBeVisible();
  await press(pending.getByRole("button", { name:pairVi.approve, exact:true }));
  await expect(pending.getByText(pairVi.status.rating_review_required, { exact:true })).toBeVisible();
  await pending.getByRole("checkbox", { name:copy.reviewMissing, exact:true }).check();
  await screenshot("pickleball-host-review");
  await press(pending.getByRole("button", { name:pairVi.approve, exact:true }));
  await expect(pending).toHaveCount(0);
  const [approved] = (await db.query(`select g.open_slots,r.status,d.decision from sportmap.games g
    join sportmap.game_pair_requests r on r.game_id=g.id join sportmap.pickleball_pair_reviews d on d.pair_id=r.id where g.id=$1`,[id])).rows;
  expect(approved).toEqual({ open_slots:2,status:"approved",decision:"missing-accepted" });

  await navigate(page, path);
  await press(page.getByRole("link", { name:court.rotation, exact:true }));
  await expect(page.getByRole("heading", { name:court.rotation, exact:true })).toBeVisible();
  await expect(page.getByText(copy.courtRating("3,45"), { exact:true })).toBeVisible();
  await expect(page.locator("select[name=presence]")).toHaveCount(2);
  await expect(page.getByText(copy.ratingUnknown, { exact:true })).toBeVisible();
  if (page.viewportSize().width < 500) {
    await page.setViewportSize({ width:320,height:844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    await page.setViewportSize({ width:390,height:844 });
  }
  await screenshot("pickleball-court-turns");

  await navigate(partner, "/account/pickleball-rating#gender-doubles");
  const unrated = partner.locator("#gender-doubles");
  await unrated.getByLabel(copy.declareNr, { exact: true }).check();
  await press(unrated.getByRole("button", { name: copy.saveRating, exact: true }));
  await expect(unrated.getByRole("status")).toHaveText(copy.ratingMessages.saved);
  await navigate(page, path + "/court-turns");
  const group = await saveCourtGroup({ page, press, screenshot, name: "pickleball-skill-groups", label: "Nhóm đón NR", courtNumber: 2,
    checkFields: async editor => {
      await expect(editor.getByText(copy.courtRating("3,45"), { exact: true })).toBeVisible();
      await expect(editor.getByText(copy.declareNr, { exact: true })).toBeVisible();
    },
  });
  const [board] = (await db.query("select grouping from sportmap.session_court_rotations where game_id=$1", [id])).rows;
  expect(Object.values(board.grouping.seats)).toEqual([group, group]);
  expect(board.grouping.courts).toEqual({ 2: group });
  await navigate(guest, path + "/court-turns");
  await expect(guest.getByRole("heading", { name: court.rotation, exact: true })).toBeVisible();
  await expect(guest.getByText("Nhóm đón NR", { exact: true })).toHaveCount(0);

  await navigate(page, path + "/edit");
  await press(page.getByText(sessionTermsVi.heading, { exact:true }));
  const terms = page.locator("details").filter({ hasText:sessionTermsVi.heading });
  await terms.locator("select[name=fee]").selectOption("estimate");
  await terms.locator("input[name=amount]").fill("40000");
  await terms.locator("select[name=unit]").selectOption("person");
  await terms.getByLabel(sessionTermsVi.confirmFee, { exact:true }).check();
  await press(terms.getByRole("button", { name:sessionTermsVi.submit, exact:true }));
  await expect(terms.getByRole("status")).toHaveText(sessionTermsVi.messages.rescheduled);
  await navigate(guest, "/my-games");
  const firstSeat = guest.locator("#slot-" + id);
  const confirmedInDb = async () => (await db.query("select count(*)::int n from sportmap.participations where game_id=$1 and status='confirmed'", [id])).rows[0].n;
  await press(firstSeat.getByRole("button", { name:participationVi.slots.reconfirm, exact:true }));
  await expect(firstSeat.getByRole("status")).toHaveText(pairVi.status.pair_confirmed_waiting);
  expect(await confirmedInDb()).toBe(0);
  await navigate(partner, "/my-games");
  const secondSeat = partner.locator("#slot-" + id);
  await press(secondSeat.getByRole("button", { name:participationVi.slots.reconfirm, exact:true }));
  await expect.poll(confirmedInDb).toBe(2);
  await navigate(guest, "/my-games");
  await press(guest.getByRole("tab", { name: productVi.upcoming, exact: true }));
  const approvedRow = guest.locator("li[id^=pair-]").filter({ has: guest.getByRole("heading", { name:title,exact:true }) });
  await approvedRow.getByRole("checkbox", { name:pairVi.releaseConfirm, exact:true }).check();
  await press(approvedRow.getByRole("button", { name:pairVi.release, exact:true }));
  await expect(approvedRow).toHaveCount(0);
  const [released] = (await db.query("select r.status,g.open_slots from sportmap.games g join sportmap.game_pair_requests r on r.game_id=g.id where g.id=$1",[id])).rows;
  expect(released).toEqual({ status:"cancelled",open_slots:4 });

  const declare = async (account, value) => {
    await navigate(account, "/account/pickleball-rating#gender-doubles");
    const declaration = account.locator("#gender-doubles");
    await declaration.getByLabel(copy.declareNr, { exact: true }).setChecked(false);
    await declaration.getByRole("textbox", { name: copy.declaredValue, exact: true }).fill(value);
    await press(declaration.getByRole("button", { name: copy.saveRating, exact: true }));
    await expect(declaration.getByRole("status")).toHaveText(copy.ratingMessages.saved);
  };
  await declare(partner, "4,300");
  await navigate(guest, path + "/join");
  await guest.getByRole("combobox", { name: pairVi.contact, exact: true }).selectOption(connection);
  await press(guest.getByRole("button", { name: pairVi.invite, exact: true }));
  await expect(guest.getByText(pairVi.status.invited, { exact: true })).toBeVisible();
  await navigate(partner, "/my-games");
  const consent = partnerRow.getByRole("button", { name: pairVi.accept, exact: true });
  await press(consent);
  await expect(consent).toHaveCount(0);

  const reconsider = pending.filter({ has: page.getByRole("button", { name: pairVi.approve, exact: true }) });
  const checkRefusal = async () => {
    await navigate(page, "/my-games");
    await press(reconsider.getByRole("button", { name: pairVi.approve, exact: true }));
    await expect(reconsider.getByRole("status")).toHaveText(pairVi.status.rating_out_of_range);
    expect(await confirmedInDb()).toBe(0);
    expect((await db.query("select open_slots from sportmap.games where id=$1", [id])).rows[0].open_slots).toBe(4);
  };
  // Both ratings fit individually. Their average 3.875 exceeds the event's 3.8 cap.
  await checkRefusal();
  await declare(guest, "2,600");
  await declare(partner, "4,550");
  // The average fits, but one player exceeds the individual 4.4 cap.
  await checkRefusal();
  await declare(partner, "3,800");
  await navigate(page, "/my-games");
  await expect(reconsider.getByText(copy.pairChecked, { exact: true })).toBeVisible();
  await press(reconsider.getByRole("button", { name: pairVi.approve, exact: true }));
  await expect.poll(confirmedInDb).toBe(2);

  await navigate(page, path + "/court-turns");
  const roster = page.locator("main section li").filter({ has: page.locator("select[name=presence]") });
  const absent = roster.filter({ has: page.getByText(copy.courtRating("3,8"), { exact: true }) });
  await expect(absent.locator(":scope > p").first()).toHaveText(court.presence.absent);
  const presence = absent.locator("select[name=presence]");
  const update = absent.getByRole("button", { name: court.updatePresence, exact: true });
  await presence.selectOption("ready");
  await press(update);
  await expect(absent.locator(":scope > p").first()).toHaveText(court.presence.ready);
  await presence.selectOption("rest");
  await press(update);
  await expect(absent.locator(":scope > p").first()).toHaveText(court.presence.rest);
  await screenshot("pickleball-rated-pair-rest");
  expect(await confirmedInDb()).toBe(2);
  return id;
}

export async function checkPickleballPractice({ page, guest, db, playerId, press, navigate, screenshot, name, competition }) {
  const [time] = (await db.query(`select to_char((now()+interval '1 day') at time zone 'Asia/Ho_Chi_Minh','YYYY-MM-DD"T"HH24:MI') as start`)).rows;
  const title = "Pickleball QA tập kỹ thuật " + name;
  await navigate(page, "/games/new?venue=sample-thao-dien");
  await page.locator("select[name=target_sport_id]").selectOption("pickleball");
  await page.getByRole("combobox", { name: sessionPresetVi.purpose, exact: true }).selectOption("drills");
  const program = page.locator("select[name=pickleball_program]");
  await expect(program).toHaveValue("dink");
  await program.selectOption("serve");
  await expect(program).toHaveValue("serve");
  await program.selectOption("drop");
  await page.locator("input[name=game_name]").fill(title);
  await page.locator("input[name=local_start]").fill(time.start);
  await page.locator("input[name=slots]").fill("2");
  await press(page.getByRole("button", { name: participationVi.create.submit, exact: true }));
  await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
  const path = new URL(page.url()).pathname, id = path.split("/").at(-1);
  expect((await db.query(`select sport_domain->>'purpose' as purpose,brief#>>'{pickleball,program}' as program
    from sportmap.games where id=$1`, [id])).rows[0]).toEqual({ purpose: "practice", program: "drop" });

  await navigate(guest, "/");
  await guest.getByRole("combobox", { name: vi.sportFilter, exact: true }).selectOption("pickleball");
  const search = guest.getByRole("combobox", { name: uxV4Vi.search, exact: true });
  await search.fill("Pickleball QA " + name);
  await search.press("Enter");
  const practice = guest.locator("#game-card-" + id);
  const match = guest.locator("#game-card-" + competition);
  await expect(practice).toBeVisible();
  await expect(match).toBeVisible();
  const filterProgram = async program => {
    await press(guest.locator(".discovery-toolbar").getByRole("button", { name: /^Trình độ/ }));
    const dialog = guest.getByRole("dialog", { name: discoveryV2Vi.skillTitle });
    const fields = dialog.locator("details").filter({ has: guest.getByText(copy.sessionFilters, { exact: true }) });
    if (await fields.getAttribute("open") === null) await press(fields.locator("summary"));
    await fields.getByRole("combobox", { name: copy.program, exact: true }).selectOption(program);
    await press(dialog.getByRole("button", { name: discoveryV2Vi.applySkill, exact: true }));
  };
  await filterProgram("match");
  await expect(practice).toHaveCount(0);
  await expect(match.getByText(new RegExp("^" + copy.programs.match + " ·"))).toBeVisible();
  await filterProgram("drop");
  await expect(match).toHaveCount(0);
  await expect(practice.getByText(new RegExp("^" + copy.programs.drop + " ·"))).toBeVisible();
  await screenshot("pickleball-practice-result", guest);
  await press(practice.getByRole("link", { name: vi.requestSlotLink, exact: true }));
  await expect(guest.getByText(copy.programs.drop, { exact: true })).toBeVisible();
  await screenshot("pickleball-practice-request", guest);
  await press(guest.getByRole("button", { name: participationVi.slots.request, exact: true }));
  await expect(guest.getByRole("status").filter({ hasText: participationVi.slots.messages.pending })).toBeVisible();
  await navigate(page, "/my-games");
  const pending = page.locator("li").filter({ has: page.getByRole("heading", { name: title, exact: true }) });
  await press(pending.getByRole("button", { name: participationVi.slots.approve, exact: true }));
  await expect.poll(async () => (await db.query(`select p.status,g.open_slots from sportmap.participations p
    join sportmap.games g on g.id=p.game_id where p.game_id=$1 and p.player_id=$2`, [id, playerId])).rows[0])
    .toEqual({ status: "confirmed", open_slots: 1 });
}
