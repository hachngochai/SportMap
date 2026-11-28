import { expect } from "@playwright/test";
import { billiardsV5Vi as copy } from "../../src/i18n/billiards-v5-vi.ts";
import { courtRotationVi as court } from "../../src/i18n/court-rotation-vi.ts";
import { discoveryV2Vi } from "../../src/i18n/discovery-v2-vi.ts";
import { participationVi } from "../../src/i18n/participation-vi.ts";
import { sessionPresetVi } from "../../src/i18n/session-presets-vi.ts";
import { vi } from "../../src/i18n/vi.ts";
import { uxV3Vi } from "../../src/i18n/ux-v3-vi.ts";
import { uxV4Vi } from "../../src/i18n/ux-v4-vi.ts";
import { domainCopy } from "../../src/modules/games/sport-domain.ts";

export async function checkBilliardsSession({ page, guest, db, press, navigate, screenshot, name }) {
  const venue = "sample-billiards";
  const [time] = (await db.query("select to_char((now()+interval '55 minutes') at time zone 'Asia/Ho_Chi_Minh','YYYY-MM-DD\"T\"HH24:MI') as start")).rows;
  const create = async (preset, title) => {
    await navigate(page, "/games/new?venue=" + venue);
    await expect(page.locator("#creation-form")).toHaveAttribute("data-guard-ready", "true");
    await page.locator("select[name=target_sport_id]").selectOption("billiards");
    await page.getByRole("combobox", { name: sessionPresetVi.purpose, exact: true }).selectOption(preset);
    await page.locator("input[name=game_name]").fill(title);
    await page.locator("input[name=local_start]").fill(time.start);
  };
  const submit = () => press(page.getByRole("button", { name: participationVi.create.submit, exact: true }));
  const title = "Pool 9 bi QA " + name;
  await create("pool-duel", title);
  await expect(page.locator("input[name=slots]")).toHaveValue("1");
  await expect(page.locator("input[name=participant_limit]")).toHaveValue("2");
  await page.getByRole("combobox", { name: domainCopy.system, exact: true }).selectOption("manup.pool9.high-rack.2023");
  await page.getByRole("combobox", { name: domainCopy.requirement, exact: true }).selectOption("range");
  await page.getByRole("combobox", { name: domainCopy.from, exact: true }).selectOption("7");
  await page.getByRole("combobox", { name: domainCopy.to, exact: true }).selectOption("8");
  await expect(page.getByRole("link", { name: domainCopy.ratingReference, exact: true })).toHaveAttribute("href", "https://manup.zone/giai-dau/");
  await page.locator("input[name=billiards_target]").fill("7");
  await page.locator("select[name=billiards_breaks]").selectOption("alternate");
  await page.locator("input[name=billiards_handicap]").check();
  await page.locator("input[name=billiards_amount]").fill("2");
  await page.getByText(copy.handicapHelp, { exact: true }).scrollIntoViewIfNeeded();
  const viewportWidth = page.viewportSize().width;
  if (viewportWidth < 500) {
    await page.setViewportSize({ width: 320, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    await page.setViewportSize({ width: viewportWidth, height: 844 });
  }
  await screenshot("billiards-handicap");
  await submit();
  await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
  const path = new URL(page.url()).pathname, id = path.split("/").at(-1);
  await expect(page.getByText("Chạm 7 ván · Phá luân phiên", { exact: true })).toBeVisible();
  await expect(page.getByText(copy.handicapValue("racks", 2, copy.receivers.opponent), { exact: true })).toBeVisible();

  await navigate(guest, "/");
  await guest.getByRole("combobox", { name: vi.sportFilter, exact: true }).selectOption("billiards");
  const card = guest.locator("#game-card-" + id);
  await expect(card).toBeVisible();
  const filter = async rank => {
    await press(guest.locator(".discovery-toolbar").getByRole("button", { name: /^Trình độ/ }));
    const dialog = guest.getByRole("dialog");
    await dialog.getByRole("combobox", { name: discoveryV2Vi.discipline, exact: true }).selectOption("pool");
    await dialog.getByRole("combobox", { name: discoveryV2Vi.system, exact: true }).selectOption("manup.pool9.high-rack.2023");
    await expect(dialog.getByRole("combobox", { name: discoveryV2Vi.format, exact: true })).toHaveValue("pool-9");
    await press(dialog.getByRole("button", { name: rank, exact: true }));
    await press(dialog.getByRole("button", { name: discoveryV2Vi.applySkill, exact: true }));
    await expect(dialog).toHaveCount(0);
  };
  await filter("G");
  await expect(card).toHaveCount(0);
  await filter("F");
  await expect(card).toBeVisible();
  await press(card.locator(".card-actions a"));
  const request = guest.getByRole("button", { name: participationVi.slots.request, exact: true });
  await press(request);
  await expect(guest.getByLabel(copy.agree, { exact: true })).not.toBeChecked();
  expect((await db.query("select count(*)::int n from sportmap.participations where game_id=$1", [id])).rows[0].n).toBe(0);
  await guest.getByLabel(copy.agree, { exact: true }).check();
  await press(request);
  await expect(guest.getByText(participationVi.slots.messages.pending, { exact: true })).toBeVisible();
  await navigate(page, "/my-games");
  const pending = page.locator("li").filter({ has: page.getByRole("heading", { name: title, exact: true }) })
    .filter({ has: page.getByRole("button", { name: participationVi.slots.approve, exact: true }) });
  await press(pending.getByRole("button", { name: participationVi.slots.approve, exact: true }));
  await expect.poll(async () => (await db.query("select open_slots from sportmap.games where id=$1", [id])).rows[0].open_slots).toBe(0);
  await navigate(page, path + "/edit");
  await press(page.locator("summary").filter({ hasText: copy.revision.heading }));
  const edit = page.locator("form").filter({ has: page.getByRole("button", { name: copy.revision.submit, exact: true }) });
  await edit.locator("input[name=billiards_amount]").fill("1");
  await edit.getByLabel(copy.revision.confirm, { exact: true }).check();
  await press(edit.getByRole("button", { name: copy.revision.submit, exact: true }));
  await expect(edit.getByRole("status")).toHaveText(copy.revision.rescheduled);
  await navigate(guest, "/my-games");
  const reserved = guest.locator("#slot-" + id);
  const terms = reserved.getByRole("link", { name: copy.reviewTerms, exact: true });
  await expect(terms).toHaveAttribute("href", path + "/join?review=1");
  await guest.bringToFront();
  await terms.scrollIntoViewIfNeeded();
  await expect(terms).toBeInViewport();
  await press(terms);
  await expect(guest).toHaveURL(/\/join\?review=1$/);
  await expect(guest.getByText(copy.handicapValue("racks", 1, copy.receivers.opponent), { exact: true })).toBeVisible();
  await guest.getByLabel(copy.agree, { exact: true }).check();
  await press(guest.getByRole("button", { name: participationVi.slots.reconfirm, exact: true }));
  await expect.poll(async () => (await db.query("select status from sportmap.participations where game_id=$1", [id])).rows[0].status)
    .toBe("confirmed");

  await db.query("update sportmap.games set starts_at=now()-interval '1 minute' where id=$1", [id]);
  await navigate(page, path);
  await press(page.getByRole("link", { name: copy.result.optional, exact: true }));
  await expect(page.getByRole("heading", { name: copy.result.title, exact: true })).toBeVisible();
  await page.getByLabel(copy.result.host, { exact: true }).fill("7");
  await page.getByLabel(copy.result.opponent, { exact: true }).fill("5");
  await press(page.getByRole("button", { name: copy.result.submit, exact: true }));
  await expect(page.getByRole("status")).toHaveText(copy.result.saved);
  await navigate(guest, path + "/result");
  await expect(guest.getByText("Số ván · Chủ buổi 7 – 5 Đối tập", { exact: true })).toBeVisible();
  await expect(guest.getByRole("button", { name: copy.result.submit, exact: true })).toHaveCount(0);

  const rotation = "Xoay bàn QA " + name;
  await create("rotation", rotation);
  await page.locator("input[name=billiards_court_count]").fill("2");
  await page.locator("input[name=brief-duration]").fill("90");
  await page.locator("input[name=slots]").fill("1");
  await page.locator("input[name=host_plays]").check();
  await page.locator("input[name=guest_count]").fill("3");
  await expect(page.locator("input[name=participant_limit]")).toHaveValue("5");
  await expect(page.locator("input[name=simultaneous]")).toHaveValue("4");
  await submit();
  await expect(page.getByRole("heading", { name: rotation, exact: true })).toBeVisible();
  const rotationId = new URL(page.url()).pathname.split("/").at(-1);
  await press(page.getByRole("link", { name: copy.tableTurns, exact: true }));
  await expect(page.getByRole("heading", { name: copy.tableTurns, exact: true })).toBeVisible();
  const roster = page.locator("main section li").filter({ has: page.locator("select[name=presence]") });
  await expect(roster).toHaveCount(4);
  for (let index = 0; index < 4; index++) {
    const player = roster.nth(index);
    await player.locator("select[name=presence]").selectOption("ready");
    await press(player.getByRole("button", { name: court.updatePresence, exact: true }));
    await expect(player.locator(":scope > p")).toHaveText(court.presence.ready);
  }
  await press(page.getByRole("button", { name: court.suggest, exact: true }));
  await expect(page.getByRole("combobox", { name: /^Xếp bàn/ })).toHaveCount(4);
  const draft = JSON.parse(await page.locator("input[name=draft]").inputValue());
  expect(Object.values(draft).map(placement => placement.court).sort()).toEqual([1, 1, 2, 2]);
  await press(page.getByRole("button", { name: court.startRound, exact: true }));
  await expect(page.getByRole("heading", { name: court.roundRunning, exact: true })).toBeVisible();
  await screenshot("billiards-table-turns");
  await press(page.getByRole("button", { name: court.finishRound, exact: true }));
  await expect(page.getByRole("heading", { name: court.roundRunning, exact: true })).toHaveCount(0);
  expect((await db.query("select open_slots from sportmap.games where id=$1", [rotationId])).rows[0].open_slots).toBe(1);

  const practice = "Tập bi-a có hướng dẫn QA " + name;
  await create("practice", practice);
  await page.locator("input[name=brief-duration]").fill("60");
  await page.locator("input[name=slots]").fill("1");
  await page.getByLabel(copy.guide, { exact: true }).check();
  await press(page.locator("summary").filter({ hasText: copy.details }));
  await page.getByLabel(copy.cueLabel, { exact: true }).selectOption("host-loan");
  await submit();
  await expect(page.getByRole("heading", { name: practice, exact: true })).toBeVisible();
  const practicePath = new URL(page.url()).pathname;
  const practiceId = practicePath.split("/").at(-1);

  await navigate(guest, "/");
  await guest.getByRole("combobox", { name: vi.sportFilter, exact: true }).selectOption("billiards");
  const search = guest.getByRole("combobox", { name: uxV4Vi.search, exact: true });
  await search.fill(practice);
  await search.press("Enter");
  const practiceCard = guest.locator("#game-card-" + practiceId);
  await expect(practiceCard.getByText(copy.guideAvailable, { exact: false })).toBeVisible();
  await press(practiceCard.getByRole("link", { name: practice, exact: true }));
  const guide = guest.getByText(copy.guideAvailable, { exact: true });
  const cue = guest.getByText(copy.cues["host-loan"], { exact: true });
  await expect(guide).toBeVisible();
  await expect(cue).toBeVisible();
  await press(guest.getByRole("link", { name: vi.requestSlotLink, exact: true }));
  await expect(guest).toHaveURL(url => url.pathname === practicePath + "/join");
  await expect(guide).toBeVisible();
  await expect(cue).toBeVisible();
  await guest.bringToFront();
  await screenshot("billiards-guided-practice", guest);
  await press(request);
  await expect(guest.getByRole("status").filter({ hasText: participationVi.slots.messages.pending })).toBeVisible();
  const acceptance = () => db.query(`select p.status,g.open_slots from sportmap.participations p
    join sportmap.games g on g.id=p.game_id where p.game_id=$1`, [practiceId]).then(result => result.rows);
  expect(await acceptance()).toEqual([{ status: "pending", open_slots: 1 }]);
  await navigate(page, "/my-games");
  const approval = page.locator("li").filter({ has: page.getByRole("heading", { name: practice, exact: true }) })
    .getByRole("button", { name: participationVi.slots.approve, exact: true });
  await press(approval);
  await expect.poll(acceptance).toEqual([{ status: "confirmed", open_slots: 0 }]);

  const carom = "Đối tập Carom một băng QA " + name;
  await create("carom-duel", carom);
  await page.getByRole("combobox", { name: domainCopy.format, exact: true }).selectOption("carom-1");
  await page.getByRole("combobox", { name: domainCopy.system, exact: true }).selectOption("sportmap.carom.self");
  await page.getByRole("combobox", { name: domainCopy.requirement, exact: true }).selectOption("range");
  await page.getByRole("combobox", { name: domainCopy.from, exact: true }).selectOption("3");
  await page.getByRole("combobox", { name: domainCopy.to, exact: true }).selectOption("3");
  await page.locator("input[name=billiards_target]").fill("25");
  await page.locator("input[name=billiards_innings]").fill("40");
  await submit();
  await expect(page.getByRole("heading", { name: carom, exact: true })).toBeVisible();
  const caromPath = new URL(page.url()).pathname, caromId = caromPath.split("/").at(-1);

  await navigate(guest, "/");
  await guest.getByRole("combobox", { name: vi.sportFilter, exact: true }).selectOption("billiards");
  const caromCard = guest.locator("#game-card-" + caromId);
  await expect(caromCard).toBeVisible();
  const caromFilter = async (discipline, system, format) => {
    await press(guest.locator(".discovery-toolbar").getByRole("button", { name: /^Trình độ/ }));
    const dialog = guest.getByRole("dialog");
    const reset = dialog.getByRole("button", { name: discoveryV2Vi.clearSkill, exact: true });
    if (await reset.isVisible()) await press(reset);
    await dialog.getByRole("combobox", { name: discoveryV2Vi.discipline, exact: true }).selectOption(discipline);
    const systems = dialog.getByRole("combobox", { name: discoveryV2Vi.system, exact: true });
    if (discipline === "pool") await systems.selectOption(system);
    else await expect(systems).toHaveCount(0);
    await dialog.getByRole("combobox", { name: discoveryV2Vi.format, exact: true }).selectOption(format);
    await press(dialog.getByRole("button", { name: "B", exact: true }));
    const searchResult = guest.waitForResponse(response => {
      if (new URL(response.url()).pathname !== "/api/discovery/games" || response.request().method() !== "POST") return false;
      const criteria = response.request().postDataJSON()?.criteria;
      return criteria?.disciplineId === discipline && criteria.formatIds?.[0] === format;
    });
    await press(dialog.getByRole("button", { name: discoveryV2Vi.applySkill, exact: true }));
    const response = await searchResult;
    expect(response.status()).toBe(200);
    expect(response.request().postDataJSON().criteria.level).toMatchObject({ systemId: system, min: 3, max: 3 });
    expect(await response.finished()).toBeNull();
    await expect(dialog).toHaveCount(0);
    await expect(guest.locator(".discovery-results")).toHaveAttribute("aria-busy", "false");
  };
  await caromFilter("pool", "sportmap.pool.self", "pool-8");
  await expect(caromCard).toHaveCount(0);
  await caromFilter("carom", "sportmap.carom.self", "carom-3");
  await expect(caromCard).toHaveCount(0);
  await caromFilter("carom", "sportmap.carom.self", "carom-1");
  await expect(caromCard.getByText(copy.targetValue.carom(25), { exact: true })).toBeVisible();
  await press(caromCard.getByRole("link", { name: carom, exact: true }));
  await expect(guest.getByText("Chạm 25 điểm · Tối đa 40 lượt cơ", { exact: true })).toBeVisible();
  await press(guest.getByRole("link", { name: vi.requestSlotLink, exact: true }));
  await press(request);
  await expect(guest.getByRole("status").filter({ hasText: participationVi.slots.messages.pending })).toBeVisible();
  await navigate(page, "/my-games");
  await press(page.locator("li").filter({ has: page.getByRole("heading", { name: carom, exact: true }) })
    .getByRole("button", { name: participationVi.slots.approve, exact: true }));
  const current = async () => (await db.query(`select g.venue_id,g.schedule_revision,p.status
    from sportmap.games g join sportmap.participations p on p.game_id=g.id where g.id=$1`, [caromId])).rows[0];
  await expect.poll(current).toEqual({ venue_id: venue, schedule_revision: 0, status: "confirmed" });

  const replacement = "qa-carom-replacement-" + name;
  const replacementName = "CLB có bàn Carom QA " + name;
  try {
    await db.query(`insert into sportmap.venues(id,city_id,name,area,point,is_public)
      select $1,city_id,$2,area,point,true from sportmap.venues where id=$3`, [replacement, replacementName, venue]);
    await db.query("insert into sportmap.venue_sports(venue_id,sport_id) values($1,'billiards')", [replacement]);
    await db.query(`insert into sportmap.billiards_venue_tables(venue_id,disciplines,source_url,checked_at,version)
      values($1,array['pool'],'https://example.test/billiards-fixture',now(),1),
      ($2,array['carom'],'https://example.test/billiards-fixture',now(),1)`, [venue, replacement]);
    const [{ start }] = (await db.query(`select to_char((now()+interval '2 hours') at time zone 'Asia/Ho_Chi_Minh',
      'YYYY-MM-DD"T"HH24:MI') as start`)).rows;
    await navigate(page, caromPath + "/edit");
    const schedule = page.locator("#schedule-form");
    await schedule.locator("input[name=local_start]").fill(start);
    await schedule.locator("input[name=confirm]").check();
    const save = schedule.getByRole("button", { name: participationVi.schedule.submit, exact: true });
    await press(save);
    await expect(schedule.getByRole("alert")).toHaveText(copy.revision.incompatible);
    await expect(schedule.locator("select[name=location_kind]")).toBeFocused();
    expect(await current()).toEqual({ venue_id: venue, schedule_revision: 0, status: "confirmed" });
    await schedule.locator("select[name=location_kind]").selectOption("catalog");
    await press(schedule.getByRole("button", { name: uxV3Vi.chooseVenue, exact: true })
      .or(schedule.getByRole("button", { name: uxV3Vi.changeVenue, exact: true })));
    const picker = page.getByRole("dialog", { name: uxV3Vi.chooseVenue, exact: true });
    const venueSearch = picker.getByRole("searchbox", { name: uxV3Vi.venueSearch, exact: true });
    await venueSearch.fill(replacementName);
    await venueSearch.press("Enter");
    await press(picker.locator(".venue-choice").filter({ has: page.getByText(replacementName, { exact: true }) }));
    await press(picker.getByRole("button", { name: uxV3Vi.confirmVenue, exact: true }));
    await expect(picker).toHaveCount(0);
    await press(save);
    await expect(page).toHaveURL(/\/my-games\?rescheduled=1$/);
    await expect.poll(current).toEqual({ venue_id: replacement, schedule_revision: 1, status: "needs_reconfirmation" });
    await navigate(guest, "/my-games");
    await press(guest.locator("#slot-" + caromId).getByRole("button", { name: participationVi.slots.reconfirm, exact: true }));
    await expect.poll(current).toEqual({ venue_id: replacement, schedule_revision: 1, status: "confirmed" });
    await navigate(guest, caromPath);
    await expect(guest.getByText(replacementName, { exact: false })).toBeVisible();
    await screenshot("billiards-carom-club-change", guest);
  } finally {
    await db.query("delete from sportmap.games where id=$1", [caromId]);
    await db.query("delete from sportmap.billiards_venue_tables where venue_id=$1 and source_url='https://example.test/billiards-fixture'", [venue]);
    await db.query("delete from sportmap.venues where id=$1", [replacement]);
  }
}
