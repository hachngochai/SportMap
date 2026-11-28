import {test,expect} from "@playwright/test";
import {playersVi} from "../../src/i18n/players-vi.ts";
import {randomUUID} from "node:crypto";
import path from "node:path";
import fs from "node:fs/promises";
import {load,actorSession,browserState,saveManifest,qaRoot,rpc,database} from "./lib.mjs";
async function fixture(browser,info,index=70){
 const state=await load();
 test.skip(state.config.target!=="local","Product fixture mutations are isolated locally; hosted requires its own approval.");
 const actor=await actorSession(state,index+["chromium-desktop","chromium-mobile","webkit-mobile"].indexOf(info.project.name),{fresh:true});
 const context=await browser.newContext({...info.project.use,baseURL:state.config.origin,storageState:await browserState(state,actor)});
 return{state,actor,context,page:await context.newPage()};
}
async function screenshot(page,info,name){
 const directory=path.join(qaRoot,"local","product-artifacts");await fs.mkdir(directory,{recursive:true});
 await page.screenshot({path:path.join(directory,info.project.name+"-"+name+".png"),scale:"css"});
}
test("Nine sport forms use relevant units, clear stale fields and preserve errors and entered values",async({browser},info)=>{
 const f=await fixture(browser,info);
 try{
  const {page}=f;await page.goto("/games/new");
  const sport=page.locator('select[name="target_sport_id"]');await expect(sport.locator("option")).toHaveCount(9);
  for(const id of ["football","badminton","pickleball","basketball","tennis","running","cycling","swimming","billiards"]){
   await sport.selectOption(id);await expect(page.getByRole("button",{name:"Đăng kèo",exact:true})).toBeVisible();
   await expect(page.locator('input[name="brief-pace_min"]')).toHaveCount(id==="running"?1:0);
   await expect(page.locator('input[name="brief-speed_min"]')).toHaveCount(id==="cycling"?1:0);
   await expect(page.locator('input[name="brief-dupr_min"]')).toHaveCount(id==="pickleball"?1:0);
   await expect(page.locator('select[name="brief-booking"]')).toHaveCount(["running","cycling","swimming"].includes(id)?0:1);
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBeTruthy();
  }
  await sport.selectOption("running");
  await page.getByText("Bổ sung thời lượng và điều kiện buổi chơi",{exact:true}).click();
  await page.locator('input[name="brief-pace_min"]').fill("7:00");
  await sport.selectOption("cycling");await sport.selectOption("running");
  await page.getByText("Bổ sung thời lượng và điều kiện buổi chơi",{exact:true}).click();
  await expect(page.locator('input[name="brief-pace_min"]')).toHaveValue("");
  await sport.selectOption("badminton");
  await page.locator('input[name="local_start"]').fill(new Date(Date.now()-86400000).toISOString().slice(0,16));
  await page.locator('input[name="slots"]').fill("2");
  await page.locator('textarea[name="description"]').fill("Nội dung QA cần giữ khi lỗi.");
  await page.locator('select[name="brief-cost"]').selectOption("estimate");
  await page.locator('input[name="brief-amount"]').fill("60000");
  await page.locator('select[name="brief-unit"]').selectOption("session");
  const start = page.locator('input[name="local_start"]');
  const slots = page.locator('input[name="slots"]');
  const maximum = Number(await slots.getAttribute("max"));
  await slots.fill(String(maximum + 1));
  // Send a stale limit past the browser's native number check and exercise the DB rejection.
  await slots.evaluate(input => { input.form.noValidate = true; });
  await page.getByRole("button",{name:"Đăng kèo",exact:true}).click();
  await expect(start).toHaveAttribute("aria-invalid","true");
  await expect(start).toHaveAttribute("aria-describedby","local_start-error");
  await expect(page.locator("#local_start-error")).toContainText("trong 30 ngày tới");
  await expect(slots).toHaveAttribute("aria-invalid","true");
  await expect(page.locator("#slots-error")).toContainText("giới hạn của môn");
  await expect(slots).toHaveValue(String(maximum + 1));
  await slots.fill("2");
  await expect(page.locator('textarea[name="description"]')).toHaveValue("Nội dung QA cần giữ khi lỗi.");
  await expect(page.locator('input[name="brief-amount"]')).toHaveValue("60000");
  await expect(page.locator('select[name="brief-unit"]')).toHaveValue("session");
  const validTime = new Date(Date.now()+15*3600000).toISOString().slice(0,16);
  await page.locator('input[name="local_start"]').fill(validTime);
  const description = page.locator('textarea[name="description"]');
  await description.fill("Liên hệ qa@example.test");
  await page.getByRole("button",{name:"Đăng kèo",exact:true}).click();
  await expect(description).toHaveAttribute("aria-invalid","true");
  await expect(page.locator("#description-error")).toContainText("Hãy bỏ số điện thoại, email hoặc link");
  await expect(page.locator('input[name="local_start"]')).toHaveValue(validTime);
  await expect(page.locator('input[name="slots"]')).toHaveValue("2");
  await expect(description).toHaveValue("Liên hệ qa@example.test");
  await expect(page.locator('select[name="brief-cost"]')).toHaveValue("estimate");
  await expect(page.locator('select[name="brief-unit"]')).toHaveValue("session");
  await expect(page.locator('input[name="brief-amount"]')).toHaveValue("60000");

  await sport.selectOption("running");
  await expect(description).toHaveAttribute("aria-invalid","false");
  await description.fill("Mô tả QA cho buổi chạy.");
  await page.locator('input[name="local_start"]').fill(validTime);
  await page.getByText("Bổ sung thời lượng và điều kiện buổi chơi",{exact:true}).click();
  const lower = page.locator('input[name="brief-pace_min"]');
  const upper = page.locator('input[name="brief-pace_max"]');
  await lower.fill("7:00");
  await upper.fill("6:00");
  await page.getByRole("button",{name:"Đăng kèo",exact:true}).click();
  await expect(upper).toHaveAttribute("aria-invalid","true");
  await expect(page.locator("#brief-pace_max-error")).toBeVisible();
  await expect(lower).toHaveValue("7:00");
  await expect(upper).toHaveValue("6:00");
  await expect(description).toHaveValue("Mô tả QA cho buổi chạy.");
  await screenshot(page,info,"create-error");
 }finally{await f.context.close();}
});
test("Profile shows only selected sport levels and keeps optional details and radar secondary",async({browser},info)=>{
 const f=await fixture(browser,info,73);
 try{
  const {page}=f;await page.goto("/players/profile");
  const selected=await page.locator('input[name="sports"]:checked').count();
  await expect(page.locator('select[name^="level-"]')).toHaveCount(selected);
  await page.locator('input[name="sports"][value="billiards"]').check();
  await page.locator('select[name="preference-billiards"]').selectOption("carom-3");
  await expect(page.locator('select[name^="level-"]')).toHaveCount(selected+1);
  await expect(page.getByRole("textbox",{name:"Giới thiệu ngắn",exact:true})).toBeHidden();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBeTruthy();
  await screenshot(page,info,"profile");
  await page.getByRole("button",{name:"Lưu hồ sơ",exact:true}).click();
  await expect(page).toHaveURL(/\/players\?profile=saved$/);
  expect((await rpc(f.actor,"sportmap_my_player_details")).preferences.billiards).toBe("carom-3");
  const radar=page.locator("details").filter({has:page.getByText("Rảnh chơi ngay (tùy chọn)",{exact:true})});
  await expect(radar).not.toHaveAttribute("open");
 }finally{await f.context.close();}
});
test("Intent context preselects the same sport and atomic create returns to its actual game",async({browser},info)=>{
 const state=await load();test.skip(state.config.target!=="local"||info.project.name!=="chromium-desktop","One local mutation writer avoids manifest races.");
 const f=await fixture(browser,info,85);
 try{
  const id=randomUUID(),fresh=await load();fresh.manifest.intents.push({id,host:f.actor.actor.uuid});await saveManifest(fresh);
  expect(await rpc(f.actor,"sportmap_create_play_intent",{request_id:id,target_sport:"badminton",target_city:state.manifest.catalog.city,intent_text:"Lời rủ QA để chốt kèo.",preferred:"weekend"})).toBe("saved");
  const {page}=f;await page.goto("/games/new?from_intent="+id);
  await expect(page.getByRole("heading",{name:"Chốt lời rủ thành buổi chơi",exact:true})).toBeVisible();
  await expect(page.locator('select[name="target_sport_id"]')).toBeDisabled();
  await expect(page.locator('textarea[name="description"]')).toHaveValue("Lời rủ QA để chốt kèo.");
  const requestId=await page.locator('input[name="request_id"]').inputValue();
  const current=await load();current.manifest.games.push({id:"game-"+requestId,host:f.actor.actor.uuid,initialSlots:2,kind:"product-intent"});await saveManifest(current);
  await page.locator('input[name="local_start"]').fill(new Date(Date.now()+15*3600000).toISOString().slice(0,16));
  await page.locator('input[name="slots"]').fill("2");await page.locator('select[name="brief-cost"]').selectOption("free");
  await page.getByRole("button",{name:"Đăng kèo",exact:true}).click();
  await expect(page).toHaveURL(new RegExp("/games/game-"+requestId+"\\?created=1$"));
  await expect(page.getByText("Miễn phí",{exact:true})).toBeVisible();
  await expect(page.getByText("Đã đăng kèo. Chia sẻ link để tìm thêm người.",{exact:true})).toBeVisible();
  await expect(page.getByRole("link",{name:"Xin suất",exact:true})).toHaveCount(0);
  expect(await rpc(f.actor,"sportmap_intent_draft",{target_intent:id})).toBeNull();
  await screenshot(page,info,"converted-game");
 }finally{await f.context.close();}
});
test("Endurance filters and running detail compare declared pace", async ({ browser }, info) => {
  const f = await fixture(browser, info, 40);
  try {
    const { page } = f;
    await page.goto("/");
    const sport = page.getByRole("combobox", { name: "Lọc theo môn", exact: true });
    await expect(sport).toBeEnabled();
    await sport.selectOption("running");
    await expect(page.getByLabel("Pace bạn muốn chạy (phút:giây/km)", { exact: true })).toBeVisible();
    await page.getByLabel("Pace bạn muốn chạy (phút:giây/km)", { exact: true }).fill("4:30");
    await page.getByLabel("Cự ly tối đa (km)", { exact: true }).fill("5");
    const isFiltered = response => {
      if (!response.url().endsWith("/api/discovery/games")) return false;
      return response.request().postDataJSON()?.endurance != null;
    };
    const first = page.waitForResponse(isFiltered);
    await page.getByRole("button", { name: "Áp dụng điều kiện", exact: true }).click();
    expect((await (await first).json()).results).toEqual([]);
    await expect(page.locator("article[data-venue-id]")).toHaveCount(0);
    await page.getByLabel("Pace bạn muốn chạy (phút:giây/km)", { exact: true }).fill("7:00");
    const next = page.waitForResponse(isFiltered);
    await page.getByRole("button", { name: "Áp dụng điều kiện", exact: true }).click();
    const response = await next;
    expect(response.request().postDataJSON().endurance).toEqual({sport:"running", distanceKm:5, target:420});
    const { results } = await response.json();
    expect(results).toHaveLength(1);
    await expect(page.locator('article[data-venue-id="sample-running"]')).toHaveCount(1);
    await sport.selectOption("cycling");
    await expect(page.getByLabel("Tốc độ bạn muốn đạp (km/h)", { exact: true })).toHaveValue("");
    await expect(page.getByLabel("Pace bạn muốn chạy (phút:giây/km)", { exact: true })).toHaveCount(0);
    await page.goto("/games/" + results[0].game.id);
    await page.getByText("So với pace của bạn", { exact: true }).click();
    const comparison = page.getByRole("textbox", { name: "Pace bạn chạy thoải mái (phút:giây/km)", exact: true });
    const outcome = page.locator("details").filter({ has: comparison }).getByRole("status");
    await comparison.fill("8:00");
    await expect(outcome).toContainText("Buổi này nhanh hơn pace của bạn. Pace chậm nhất chủ kèo khai là 7:40 phút/km.");
    await comparison.fill("7:40");
    await expect(outcome).toContainText("Pace của bạn nằm trong khoảng");
    await comparison.fill("6:00");
    await expect(outcome).toContainText("Buổi này chậm hơn pace của bạn");
    await comparison.fill("7:75");
    await expect(comparison).toHaveAttribute("aria-invalid", "true");
    await expect(outcome).toContainText("Nhập theo phút:giây");
    await comparison.fill("");
    await expect(outcome).toBeEmpty();
    await comparison.fill("8:00");
    await page.reload();
    await page.getByText("So với pace của bạn", { exact: true }).click();
    await expect(comparison).toHaveValue("");
  } finally {
    await f.context.close();
  }
});

test("Host recruits two positions and a player selects one without exposing identifiers in the queue", async ({ browser }, info) => {
  const state = await load();
  test.skip(state.config.target !== "local" || info.project.name !== "chromium-desktop",
    "A single isolated mutation writer records the game for cleanup.");
  const host = await fixture(browser, info, 89);
  const player = await fixture(browser, info, 84);
  try {
    await host.page.goto("/games/new");
    await host.page.getByRole("combobox", { name: "Môn thể thao", exact: true }).selectOption("football");
    await host.page.getByRole("checkbox", { name: "Tuyển theo vị trí", exact: true }).check();
    await expect(host.page.getByRole("spinbutton", { name: "Số suất thủ môn", exact: true })).toHaveValue("1");
    await expect(host.page.getByRole("spinbutton", { name: "Số suất cầu thủ sân", exact: true })).toHaveValue("2");
    const requestId = await host.page.locator('input[name="request_id"]').inputValue();
    const id = "game-" + requestId;
    const run = await load();
    run.manifest.games.push({id,host:host.actor.actor.uuid,initialSlots:3,kind:"product-positions-ui"});
    await saveManifest(run);
    await host.page.locator('input[name="local_start"]').fill(new Date(Date.now() + 15*3600000).toISOString().slice(0,16));
    await host.page.getByRole("button", { name: "Đăng kèo", exact: true }).click();
    await expect(host.page).toHaveURL("/games/" + id + "?created=1");
    await expect(host.page.getByText("Thủ môn · Còn 1/1 suất", {exact:true})).toBeVisible();
    await player.page.goto("/games/" + id + "/join");
    const position = player.page.getByRole("combobox", { name: /Vị trí bạn muốn chơi/ });
    await position.selectOption("goalkeeper");
    await player.page.locator('button[value="request"]').click();
    await expect(player.page.getByRole("status")).toContainText(/Chờ duyệt|chờ chủ kèo/i);
    await host.page.goto("/my-games");
    const application = host.page.locator("li").filter({ has: host.page.locator('button[value="approve"]') })
      .filter({ hasText: /Thủ môn/ });
    await expect(application).toHaveCount(1);
    await expect(application).not.toContainText(player.actor.actor.uuid);
    await application.locator('button[value="approve"]').click();
    await expect(application).toHaveCount(0);
    await host.page.goto("/games/" + id);
    await expect(host.page.getByText("Thủ môn · Còn 0/1 suất", {exact:true})).toBeVisible();
    await screenshot(host.page, info, "football-positions");
    const thread = "/games/" + id + "/chat";
    await player.page.goto(thread);
    await expect(player.page.locator('textarea[name="message"]')).toBeVisible();
    expect(await rpc(host.actor, "sportmap_cancel_game", {target_game_id:id,reason:"weather"})).toBe("cancelled");
    for (const page of [host.page, player.page]) {
      await page.goto(thread);
      await expect(page.getByRole("heading",{name:"Bạn chưa có quyền vào chat kèo này."})).toBeVisible();
      await expect(page.locator('textarea[name="message"]')).toHaveCount(0);
    }
  } finally {
    await Promise.all([host.context.close(), player.context.close()]);
  }
});

test("Inbox sends no background refresh and lets the reader reload once", async ({ browser }, info) => {
  const f = await fixture(browser, info, 79);
  try {
    const { page } = f;
    await page.clock.install();
    await page.goto("/notifications");
    const refresh = page.getByRole("button", { name: "Làm mới thông báo", exact: true });
    await expect(refresh).toBeVisible();
    await expect(page.getByRole("heading",{name:"Hội thoại gần đây",exact:true})).toBeVisible();
    expect(await page.evaluate(() => document.visibilityState)).toBe("visible");
    const isInboxRefresh = request =>
      new URL(request.url()).pathname === "/notifications" && request.headers().rsc === "1";
    let requests = 0;
    page.on("request", request => { if (isInboxRefresh(request)) requests++; });
    await page.clock.runFor(46_000);
    expect(requests).toBe(0);
    const response = page.waitForResponse(result => isInboxRefresh(result.request()));
    await refresh.click();
    expect((await response).ok()).toBe(true);
    await expect(refresh).toBeEnabled();
    expect(requests).toBe(1);
  } finally {
    await f.context.close();
  }
});

test("Empty-state intent links preserve the chosen sport and filter form context",async({browser},info)=>{
 const f=await fixture(browser,info,76);
 try{
  await f.page.goto("/intents?sport=running&city=da-nang");
  await f.page.getByText("Đăng lời rủ",{exact:true}).first().click();
  await expect(f.page.locator('select[name="sport"]').first()).toHaveValue("running");
  await expect(f.page.locator('select[name="city"]').first()).toHaveValue("da-nang");
  await f.page.goto("/");
  await f.page.keyboard.press("Tab");
  await expect(f.page.getByRole("link",{name:"Đến nội dung",exact:true})).toBeFocused();
  await f.page.keyboard.press("Tab");
  await f.page.getByRole("combobox",{name:"Thời gian",exact:true}).selectOption("tonight");
  await expect(f.page.getByRole("combobox",{name:"Thời gian",exact:true})).toHaveValue("tonight");
  await screenshot(f.page,info,"explore");
  await f.page.goto("/my-games");await screenshot(f.page,info,"my-games");
 }finally{await f.context.close();}
});

test("Inbox history paginates each stream, retains read state and recovers to newest",async({browser},info)=>{
 const f=await fixture(browser,info,80);
 const db=database(f.state.config);
 try{
  const {page,state,actor}=f;
  const game=state.manifest.games[0];
  const events=await db.query(`with inserted as (
    insert into sportmap.game_events(game_id,kind,schedule_revision)
    select $1,'GameCancelled',0 from generate_series(1,55) returning id
  ) insert into sportmap.game_inbox(recipient_id,event_id)
    select $2::uuid,id from inserted on conflict do nothing returning event_id::text`,[game.id,actor.actor.uuid]);
  const updates=await db.query(`insert into sportmap.user_notifications(recipient_id,kind,target_path,dedup_key)
    select $1::uuid,'reminder','/my-games','browser-page:'||($1::uuid)::text||':'||n
    from generate_series(1,55) n returning id::text`,[actor.actor.uuid]);
  const oldestUpdate=updates.map(row=>row.id).sort((a,b)=>BigInt(a)<BigInt(b)?-1:1)[0];
  const oldestEvent=events.map(row=>row.event_id).sort((a,b)=>BigInt(a)<BigInt(b)?-1:1)[0];
  await page.goto("/notifications");
  await expect(page.locator('input[name="noticeId"]')).toHaveCount(50);
  await expect(page.locator('input[name="eventId"]')).toHaveCount(50);
  const updateNav=page.getByRole("navigation",{name:"Lịch sử cập nhật",exact:true});
  const gameNav=page.getByRole("navigation",{name:"Lịch sử thông báo kèo",exact:true});
  await updateNav.getByRole("link",{name:"Xem thông báo cũ hơn",exact:true}).click();
  await expect(page.locator('input[name="noticeId"][value="'+oldestUpdate+'"]')).toHaveCount(1);
  const updateCursor=new URL(page.url()).searchParams.get("update_before");
  await gameNav.getByRole("link",{name:"Xem thông báo cũ hơn",exact:true}).click();
  await expect(page.locator('input[name="eventId"][value="'+oldestEvent+'"]')).toHaveCount(1);
  expect(new URL(page.url()).searchParams.get("update_before")).toBe(updateCursor);
  const beforeMark=page.url();
  await page.locator("li").filter({has:page.locator('input[name="noticeId"][value="'+oldestUpdate+'"]')})
    .getByRole("button",{name:"Đã đọc",exact:true}).click();
  await expect(page.locator('input[name="noticeId"][value="'+oldestUpdate+'"]')).toHaveCount(0);
  await expect(page).toHaveURL(beforeMark);
  expect((await rpc(actor,"sportmap_notifications_page",{before_notice:updateCursor})).items.find(row=>row.id===oldestUpdate).is_read).toBe(true);
  await page.getByRole("button",{name:"Làm mới thông báo",exact:true}).click();
  await expect(page).toHaveURL(beforeMark);
  await gameNav.getByRole("link",{name:"Về thông báo mới nhất",exact:true}).click();
  await expect(page).toHaveURL("/notifications?update_before="+updateCursor);
  expect(new URL(page.url()).searchParams.get("update_before")).toBe(updateCursor);
  await updateNav.getByRole("link",{name:"Về thông báo mới nhất",exact:true}).click();
  await expect(page).toHaveURL("/notifications");
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
  await screenshot(page,info,"notice-history");
  const invalid=await page.goto("/notifications?game_before=9223372036854775808");
  expect(invalid.status()).toBe(404);
 }finally{await db.close();await f.context.close();}
});

test("Billiards discovery separates pool matches from carom and unclassified cards", async ({ browser }, info) => {
  const state = await load();
  test.skip(state.config.target !== "local" || info.project.name !== "chromium-desktop",
    "One local fixture writer prepares shared discovery groups.");
  const f = await fixture(browser, info, 54);
  try {
    const profiles = [
      [54, "profile", "Pool QA", "pool-8"],
      [55, "profile", "Pool chín", "pool-9"],
      [56, "profile", "Carom QA", "carom-3"],
      [57, "profile", "Chưa chọn", null],
      [58, "area", "Riêng tư A", "pool-8"],
      [59, "area", "Riêng tư B", "carom-3"],
      [60, "area", "Riêng tư C", "pool-9"],
    ];
    await Promise.all(profiles.map(async ([index, mode, name, preference]) => {
      const actor = index === 54 ? f.actor : await actorSession(state, index, { fresh: true });
      expect(await rpc(actor, "sportmap_save_discovery_profile_v2", {
        target_city: state.manifest.catalog.city, discovery_mode: mode, target_time: "weekend",
        target_style: "social", sport_ids: ["billiards"], area_note: "", nickname: name,
        introduction: "", sport_levels: { billiards: "intermediate" },
        target_cell: "v1:14335:4789",
        sport_preferences: preference ? { billiards: preference } : {},
      })).toBe("saved");
    }));

    const { page } = f;
    await page.goto("/players");
    await page.getByRole("button", { name: playersVi.search, exact: true }).click();
    const pool = page.getByRole("region", { name: "Cùng phân môn · Pool", exact: true });
    await expect(pool.getByRole("heading", { name: /^Pool chín(?:\s*Hồ sơ thử)?$/ })).toBeVisible();
    await expect(pool.getByRole("listitem")).toHaveCount(1);
    await page.getByRole("checkbox", { name: "Ưu tiên bạn hợp cách chơi" }).check();
    await expect(pool.getByText("3/3 tiêu chí phù hợp", { exact: true })).toBeVisible();

    const others = page.locator("details").filter({ has: page.getByText("Khác phân môn hoặc chưa xác định", { exact: true }) });
    await expect(others).not.toHaveAttribute("open");
    await expect(page.getByRole("heading", { name: /^Carom QA(?:\s*Hồ sơ thử)?$/ })).toBeHidden();
    await others.getByText("Khác phân môn hoặc chưa xác định", { exact: true }).click();
    await expect(others.getByRole("heading", { name: /^Carom QA(?:\s*Hồ sơ thử)?$/ })).toBeVisible();
    await expect(others.getByRole("heading", { name: /^Chưa chọn(?:\s*Hồ sơ thử)?$/ })).toBeVisible();
    await expect(others.getByRole("heading", { name: "Bạn chơi ẩn danh", exact: true })).toHaveCount(3);
    await expect(others).not.toContainText(/tiêu chí phù hợp|Riêng tư [ABC]/);

    await page.getByRole("combobox", { name: "Môn thể thao", exact: true }).selectOption("badminton");
    await expect(pool).toHaveCount(0);
    await expect(others).toHaveCount(0);
  } finally {
    await f.context.close();
  }
});

test("Regular recruitment can be posted, filtered and managed without creating a game", async ({ browser }, info) => {
  const state = await load();
  test.skip(state.config.target !== "local" || info.project.name !== "chromium-desktop",
    "One local fixture writer registers the intent for cleanup.");
  const host = await fixture(browser, info, 91);
  const player = await fixture(browser, info, 92);
  const route = "/intents?city=" + state.manifest.catalog.city + "&sport=badminton&purpose=regular";
  const description = "Nhóm QA cần thêm người chơi đều cuối tuần.";
  const findCard = page => page.locator("main li").filter({ hasText: description });
  try {
    await host.page.goto(route);
    await host.page.getByText("Đăng lời rủ", { exact: true }).first().click();
    const form = host.page.locator("details form").filter({ has: host.page.locator('input[name="requestId"]') });
    await expect(form.locator('select[name="purpose"]')).toHaveValue("regular");
    const id = await form.locator('input[name="requestId"]').inputValue();
    const active = await load();
    active.manifest.intents.push({ id, host: host.actor.actor.uuid });
    await saveManifest(active);
    await form.locator('textarea[name="description"]').fill(description);
    await form.getByRole("button", { name: "Đăng lời rủ", exact: true }).click();
    await expect(host.page).toHaveURL(route + "&saved=1");
    const hostCard = findCard(host.page);
    await expect(hostCard.getByText("Tuyển người chơi thường xuyên", { exact: true })).toBeVisible();
    await expect(hostCard.getByText("Chốt thành kèo", { exact: true })).toHaveCount(0);
    await expect(hostCard.locator('a[href*="/games/"]')).toHaveCount(0);

    await player.page.goto(route.replace("purpose=regular", "purpose=session"));
    await expect(findCard(player.page)).toHaveCount(0);
    const filters = player.page.locator('form[method="get"]');
    await filters.locator('select[name="purpose"]').selectOption("regular");
    await filters.getByRole("button", { name: "Lọc lời rủ", exact: true }).click();
    const playerCard = findCard(player.page);
    await expect(playerCard).toBeVisible();
    await playerCard.getByRole("button", { name: "Mình muốn chơi", exact: true }).click();
    await expect(player.page).toHaveURL(route + "&saved=1");
    await expect(playerCard.getByText(/1 người quan tâm/)).toBeVisible();
    await expect(playerCard.getByRole("button", { name: "Rút quan tâm", exact: true })).toBeVisible();

    await host.page.reload();
    await expect(hostCard.getByText(/1 người quan tâm/)).toBeVisible();
    await hostCard.getByRole("button", { name: "Hủy lời rủ", exact: true }).click();
    await expect(hostCard).toHaveCount(0);
    await player.page.reload();
    await expect(playerCard).toHaveCount(0);
  } finally {
    await Promise.all([host.context.close(), player.context.close()]);
  }
});

test("Doubles partners consent in separate sessions and compete for capacity as a pair", async ({ browser }, info) => {
  const state = await load();
  test.skip(state.config.target !== "local" || info.project.name !== "chromium-desktop",
    "One fixture writer performs the pair approval and capacity race.");
  const host = await fixture(browser, info, 62);
  const inviter = await fixture(browser, info, 63);
  const partner = await fixture(browser, info, 64);
  for (const f of [host, inviter, partner]) f.page.setDefaultTimeout(10000);
  const db = database(state.config);
  try {
    const contact = randomUUID();
    const people = [inviter.actor.actor.uuid, partner.actor.actor.uuid];
    await db.query("insert into sportmap.player_profiles(user_id,city_id) values($1,$3),($2,$3) on conflict do nothing",
      [...people, state.manifest.catalog.city]);
    await db.query("insert into sportmap.player_invites(id,sender_id,recipient_id,sport_id,status) values($1,$2,$3,'badminton','accepted')",
      [contact,...people]);

    const create = async () => {
      const request = randomUUID(), id = "game-" + request;
      const active = await load();
      active.manifest.games.push({ id, host:host.actor.actor.uuid, initialSlots:2, kind:"product-pair" });
      await saveManifest(active);
      expect(await rpc(host.actor,"sportmap_create_game_v2", {
        request_id:request, target_sport_id:"badminton", target_venue_id:state.manifest.catalog.venue,
        local_start:new Date(Date.now()+15*3600000).toISOString().slice(0,16),
        slots:2, game_level:"all", game_choices:{format:"doubles"}, game_description:"Kèo đôi QA",
        game_brief:{}, source_intent:null,
      })).toBe("created");
      return id;
    };
    const game = await create();
    await inviter.page.goto("/games/" + game + "/join");
    await inviter.page.getByText("Đăng ký theo cặp",{exact:true}).click();
    await inviter.page.getByLabel("Bạn chơi đã kết nối",{exact:true}).selectOption(contact);
    await inviter.page.getByRole("button",{name:"Mời chơi cùng cặp",exact:true}).click();
    await expect(inviter.page.getByRole("status")).toContainText("Đã gửi lời mời");

    await host.page.goto("/my-games");
    await expect(host.page.getByRole("button",{name:"Duyệt cả hai suất",exact:true})).toHaveCount(0);
    await partner.page.goto("/my-games");
    await partner.page.getByRole("button",{name:"Đồng ý chơi theo cặp",exact:true}).click();
    await expect(partner.page.getByText("Cả hai đã đồng ý và đang chờ chủ kèo duyệt.",{exact:true})).toBeVisible();
    await expect(partner.page.getByRole("button",{name:"Hủy yêu cầu cặp",exact:true})).toBeVisible();
    await host.page.reload();
    await host.page.getByRole("button",{name:"Đưa cặp vào hàng chờ",exact:true}).click();
    await expect(host.page.getByText("Đang giữ hai suất để cặp xác nhận",{exact:true})).toBeVisible();
    await inviter.page.goto("/notifications");
    await inviter.page.getByRole("link",{name:"Xác nhận suất trong Kèo của tôi",exact:true}).first().click();
    await expect(inviter.page).toHaveURL(/\/my-games#pair-[a-f0-9-]+$/i);
    await inviter.page.getByRole("button",{name:"Xác nhận suất theo cặp",exact:true}).click();
    await expect(inviter.page.getByText("Bạn đã xác nhận. Đang chờ người còn lại.",{exact:true})).toBeVisible();
    await expect(inviter.page.getByRole("button",{name:"Hủy yêu cầu cặp",exact:true})).toBeVisible();
    expect((await rpc(inviter.actor,"sportmap_my_slots")).some(row=>row.game_id===game)).toBe(false);
    await partner.page.reload();
    await partner.page.getByRole("button",{name:"Xác nhận suất theo cặp",exact:true}).click();
    await expect(partner.page.getByRole("button",{name:"Xác nhận suất theo cặp",exact:true})).toHaveCount(0);
    for (const f of [inviter,partner]) {
      await f.page.goto("/my-games");
      const slots = await rpc(f.actor,"sportmap_my_slots");
      expect(slots.find(row=>row.game_id===game)?.status).toBe("confirmed");
    }
    const target = id => ({target_game_id:id,expected_revision:0});
    expect(await rpc(inviter.actor,"sportmap_withdraw_slot",target(game))).toBe("withdrawn");
    expect((await rpc(partner.actor,"sportmap_my_slots")).find(row=>row.game_id===game)?.status).toBe("confirmed");

    const race = await create();
    const change = (actor,op,id) => rpc(actor,"sportmap_change_game_pair",{...target(race),operation:op,target_id:id});
    expect(await change(inviter.actor,"invite",contact)).toBe("invited");
    const pair = (await rpc(partner.actor,"sportmap_my_game_pairs")).find(row=>row.game_id===race);
    expect(await change(partner.actor,"accept",pair.id)).toBe("pending");
    const solo = await actorSession(state,65,{fresh:true});
    expect(await rpc(solo,"sportmap_request_slot",target(race))).toBe("pending");
    const [paired, individual] = await Promise.all([
      change(host.actor,"approve",pair.id),
      rpc(host.actor,"sportmap_decide_slot",{...target(race),target_player_id:solo.actor.uuid,approve:true}),
    ]);
    expect([paired,individual]).toEqual(paired==="approved" ? ["approved","full"] : ["full","confirmed"]);
    const [capacity] = await db.query(`select open_slots,(select count(*)::int from sportmap.participations
      where game_id=$1 and status='confirmed') as confirmed from sportmap.games where id=$1`,[race]);
    expect(capacity).toEqual(paired==="approved" ? {open_slots:0,confirmed:2} : {open_slots:1,confirmed:1});

    const offered = await create();
    const pairOp = (actor,operation,id) => rpc(actor,"sportmap_change_game_pair",{...target(offered),operation,target_id:id});
    expect(await pairOp(inviter.actor,"invite",contact)).toBe("invited");
    const waiting = (await rpc(partner.actor,"sportmap_my_game_pairs_v2")).find(row=>row.game_id===offered);
    expect(await pairOp(partner.actor,"accept",waiting.id)).toBe("pending");
    expect(await pairOp(host.actor,"queue",waiting.id)).toBe("offered");
    const confirmation = await Promise.all([
      pairOp(inviter.actor,"confirm",waiting.id),
      pairOp(partner.actor,"confirm",waiting.id),
      db.query("select sportmap.sweep_waitlists()"),
      db.query("select sportmap.sweep_waitlists()"),
    ]);
    expect(confirmation.slice(0,2).sort()).toEqual(["approved","pair_confirmed_waiting"]);
    const [reserved] = await db.query(`select open_slots,
      (select count(*)::int from sportmap.participations where game_id=$1 and status='confirmed') as confirmed,
      (select count(*)::int from sportmap.game_events where game_id=$1 and kind='WaitlistOffered') as notices
      from sportmap.games where id=$1`,[offered]);
    expect(reserved).toEqual({open_slots:0,confirmed:2,notices:2});
  } finally {
    await db.close();
    await Promise.all([host.context.close(),inviter.context.close(),partner.context.close()]);
  }
});

test("Football teams can post and find an opponent without requesting individual seats", async ({ browser }, info) => {
  const state = await load();
  test.skip(state.config.target !== "local" || info.project.name !== "chromium-desktop",
    "One local fixture writer registers the opponent intent for cleanup.");
  const host = await fixture(browser, info, 61);
  const responder = await fixture(browser, info, 94);
  const city = state.manifest.catalog.city;
  const route = "/intents?city=" + city + "&sport=football&purpose=opponent";
  const description = "Đội QA sân 7 muốn tìm đối giao hữu cuối tuần.";
  const card = page => page.locator("main li").filter({ hasText: description });
  try {
    await host.page.goto("/intents?city=" + city + "&sport=badminton");
    await host.page.getByText("Đăng lời rủ", { exact: true }).first().click();
    const form = host.page.locator("details form").filter({ has: host.page.locator('input[name="requestId"]') });
    const purpose = form.locator('select[name="purpose"]');
    const sport = form.locator('select[name="sport"]');
    await purpose.selectOption("opponent");
    await expect(sport).toBeDisabled();
    await expect(sport).toHaveValue("football");
    await purpose.selectOption("session");
    await expect(sport).toBeEnabled();
    await expect(sport).toHaveValue("badminton");
    await purpose.selectOption("opponent");
    const id = await form.locator('input[name="requestId"]').inputValue();
    const active = await load();
    active.manifest.intents.push({ id, host: host.actor.actor.uuid });
    await saveManifest(active);
    await form.locator('textarea[name="description"]').fill(description);
    await form.getByRole("button", { name: "Đăng lời rủ", exact: true }).click();
    await expect(host.page).toHaveURL(route + "&saved=1");
    const posted = card(host.page);
    await expect(posted.getByText("Tìm đội giao hữu", { exact: true })).toBeVisible();
    await expect(posted.getByText("Chốt thành kèo", { exact: true })).toHaveCount(0);
    await expect(posted.locator('a[href*="/games/"]')).toHaveCount(0);

    await responder.page.setViewportSize({ width: 390, height: 844 });
    await responder.page.goto(route.replace("purpose=opponent", "purpose=session"));
    const found = card(responder.page);
    await expect(found).toHaveCount(0);
    const filters = responder.page.locator('form[method="get"]');
    await filters.locator('select[name="purpose"]').selectOption("opponent");
    await filters.getByRole("button", { name: "Lọc lời rủ", exact: true }).click();
    await expect(found).toBeVisible();
    await found.getByRole("button", { name: "Đội tôi quan tâm", exact: true }).click();
    await expect(responder.page).toHaveURL(route + "&saved=1");
    await expect(found.getByText(/1 lượt quan tâm/)).toBeVisible();
    await expect(found.locator('a[href*="/games/"]')).toHaveCount(0);
    expect(await responder.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();

    await host.page.reload();
    await expect(posted.getByText(/1 lượt quan tâm/)).toBeVisible();
    await posted.getByRole("button", { name: "Hủy lời rủ", exact: true }).click();
    await expect(posted).toHaveCount(0);
    await responder.page.reload();
    await expect(found).toHaveCount(0);
  } finally {
    await Promise.all([host.context.close(), responder.context.close()]);
  }
});

test("Sport detail explains pool safety and declared ratings and preserves badminton level notes", async ({ browser }, info) => {
  const state = await load();
  test.skip(state.config.target !== "local" || info.project.name !== "chromium-desktop",
    "One local fixture writer registers the rated session for cleanup.");
  const player = await fixture(browser, info, 66);
  const { page } = player;
  const example = sport => state.manifest.games.find(row => row.kind === "product-sport-" + sport)?.id;
  try {
    await page.goto("/games/" + example("badminton"));
    await expect(page.getByText(/Nhóm tuyển hai người TB\/TB\+/)).toBeVisible();
    await expect(page.getByText("Đánh đôi", { exact: true })).toBeVisible();
    await page.goto("/games/" + example("swimming"));
    await expect(page.getByText(/hỏi địa điểm về giờ có cứu hộ/)).toBeVisible();
    await page.goto("/games/" + example("pickleball"));
    await expect(page.getByText(/vẫn có thể xin suất khi chưa có DUPR/)).toBeVisible();

    const request = randomUUID(), id = "game-" + request;
    const active = await load();
    active.manifest.games.push({ id, host: player.actor.actor.uuid, initialSlots: 2, kind: "product-rated" });
    await saveManifest(active);
    expect(await rpc(player.actor, "sportmap_create_game_v2", {
      request_id: request, target_sport_id: "pickleball", target_venue_id: "sample-thao-dien",
      local_start: new Date(Date.now() + 15 * 3600000).toISOString().slice(0, 16),
      slots: 2, game_level: "all", game_choices: { format: "doubles" }, game_description: "Điều kiện rating QA",
      game_brief: { dupr_min: 3, dupr_max: 4 }, source_intent: null,
    })).toBe("created");
    await page.goto("/games/" + id);
    await expect(page.getByText(/DUPR 3–4 · tự khai, chưa xác minh/)).toBeVisible();
    await expect(page.getByText(/điều kiện do chủ kèo công bố/)).toBeVisible();
    await expect(page.getByText(/vẫn có thể xin suất khi chưa có DUPR/)).toHaveCount(0);
  } finally {
    await player.context.close();
  }
});
