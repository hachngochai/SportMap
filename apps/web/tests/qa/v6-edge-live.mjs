import assert from "node:assert/strict";
import {expect} from "@playwright/test";
import {checkExpiredOffer} from "../fixtures/v5-expired-offer-browser.mjs";
import {v6Vi} from "../../src/i18n/v6-vi.ts";
import {participationVi} from "../../src/i18n/participation-vi.ts";

const connected = (page) => page.locator("[data-live-state=connected]");
const getPosition = (locator) => locator.evaluate(el=>({scrollY:window.scrollY,top:el.getBoundingClientRect().top}));

export async function checkOfferAuthority({context,page,fixture,screenshot,signIn}) {
  const {db,accounts,ids}=fixture;
  const {id:player}=accounts.legacy;
  await signIn(page,accounts.legacy);
  await page.addInitScript(()=>{
    const actual=Date.now;
    Date.now=()=>actual()-6*3_600_000;
  });
  try {
    await db`update sportmap.games set open_slots=0 where id=${ids.badminton}`;
    await db`insert into sportmap.participations(game_id,player_id,status,offer_expires_at)
      values (${ids.badminton},${player},'offered',clock_timestamp()+interval '6 seconds')`;
    await page.goto("/my-games#slot-"+ids.badminton);
    const card=page.locator("#slot-"+ids.badminton);
    await expect(connected(page)).toBeVisible({timeout:8000});
    await expect(card.locator('button[value="claim"]')).toBeVisible();
    await expect(card.getByText(/^Còn \d+:\d{2} để nhận suất$/)).toBeVisible();
    await expect(card.locator('button[value="claim"]')).toHaveCount(0,{timeout:11000});
    const [expired]=await db`select p.status,g.open_slots from sportmap.games g join sportmap.participations p on p.game_id=g.id
      where g.id=${ids.badminton} and p.player_id=${player}`;
    assert.deepEqual({...expired},{status:"offered",open_slots:0},"Countdown display does not mutate the server");
    await page.goto("/my-games#slot-"+ids.badminton);
    const history=page.locator("details").filter({has:card});
    if (await history.getAttribute("open")===null) await history.locator(":scope > summary").click();
    await expect(card.getByText(participationVi.slots.messages.expired,{exact:true})).toBeVisible();
    await screenshot("offer-expired",page);

    await checkExpiredOffer({context,db:{query:async(sql,args)=>({rows:await db.unsafe(sql,args)})},
      hostId:accounts.admin.id,playerId:player,screenshot,name:fixture.tag});
  } finally {
    await db`delete from sportmap.participations where game_id=${ids.badminton} and player_id=${player}`;
    await db`update sportmap.games set open_slots=3 where id=${ids.badminton}`;
    await db`delete from sportmap.games where title_vi=${"Hạn giữ suất QA "+fixture.tag} and host_user_id=${accounts.admin.id}`;
  }
  return ["negative-client-skew-natural-expiry","positive-client-skew-stale-claim-refused"];
}

export async function checkReadingPosition({page,fixture,screenshot,signIn}) {
  const {db,accounts,ids}=fixture;
  const {id:player}=accounts.legacy;
  await signIn(page,accounts.legacy);
  const chat="/games/"+ids.tennis+"/chat";
  await db`insert into sportmap.participations(game_id,player_id,status) values (${ids.tennis},${player},'confirmed')`;
  await db`insert into sportmap.game_messages(game_id,sender_id,request_id,body)
    select ${ids.tennis},${accounts.admin.id},gen_random_uuid(),'Tin trong lịch sử số '||n from generate_series(1,24) as n`;
  await page.goto(chat);
  await expect(connected(page)).toBeVisible();
  await page.evaluate(()=>document.fonts.ready.then(()=>undefined));
  await page.evaluate(()=>window.scrollTo(0,0));
  const messages=page.locator("main ol");
  await expect(messages.locator("li").last()).toContainText("Tin trong lịch sử số 24");
  const original=await getPosition(messages);
  const news=page.getByRole("button",{name:v6Vi.live.newMessages,exact:true});
  await expect(news).toHaveCount(0);
  await db`insert into sportmap.game_messages(game_id,sender_id,request_id,body)
    values (${ids.tennis},${accounts.admin.id},gen_random_uuid(),'Tin mới khi đang đọc lịch sử')`;
  await expect(news).toBeVisible({timeout:8000});
  assert.deepEqual(await getPosition(messages),original,"The chat toolbar must not move the reading anchor");
  const notice=page.locator(".v6-chat-live-toolbar").getByRole("status").filter({hasText:v6Vi.live.newMessages});
  await expect(notice).toHaveCount(1);
  assert.match(await notice.ariaSnapshot(),/^- status:/);
  await expect(messages.getByText("Tin mới khi đang đọc lịch sử",{exact:true})).toHaveCount(0);
  await db`insert into sportmap.game_messages(game_id,sender_id,request_id,body)
    values (${ids.tennis},${accounts.admin.id},gen_random_uuid(),'Tin thứ hai khi đang đọc')`;
  await expect(news).toHaveCount(1);
  await expect(notice).toHaveCount(1);
  await screenshot("chat-reading",page);
  await news.click();
  await expect(messages.getByText("Tin thứ hai khi đang đọc",{exact:true})).toBeVisible({timeout:8000});
  await expect(news).toHaveCount(0);

  await page.goto("/");
  await expect(connected(page)).toBeVisible({timeout:8000});
  await page.evaluate(()=>document.fonts.ready.then(()=>undefined));
  const originalCard=page.locator("#game-card-"+ids.badminton);
  await expect(originalCard).toBeVisible();
  const originalResult=await getPosition(originalCard);
  const newId="v6-new-"+fixture.tag;
  const closedId="v6-full-"+fixture.tag;
  const refresh=page.locator(".discovery-results .refresh-button");
  const checkedPage=()=>page.waitForResponse(response=>new URL(response.url()).pathname==="/api/discovery/recommendations" &&
    response.request().method()==="POST"&&response.ok(),{timeout:8000});
  try {
    const edited=checkedPage();
    await db`update sportmap.games set title_vi='Đánh đôi sau giờ làm · sửa tiêu đề QA' where id=${ids.badminton}`;
    assert.ok((await (await edited).json()).results.some(row=>row.game.id===ids.badminton));
    await expect(refresh).not.toHaveAttribute("data-update-available","true");
    const full=checkedPage();
    await db`insert into sportmap.games(id,sport_id,venue_id,title_vi,title_en,starts_at,open_slots,level,fee_minor,status,host_user_id)
      values (${closedId},'badminton','sample-thao-dien','Kèo V6 đã đầy','Full V6 game',now()+interval '19 hours',0,'all',0,'open',${accounts.admin.id})`;
    assert.ok((await (await full).json()).results.every(row=>row.game.id!==closedId));
    await expect(refresh).not.toHaveAttribute("data-update-available","true");

    await db`insert into sportmap.games(id,sport_id,venue_id,title_vi,title_en,starts_at,open_slots,level,fee_minor,status,host_user_id)
      values (${newId},'badminton','sample-thao-dien','Kèo V6 mới mở','New V6 game',now()+interval '20 hours',2,'all',0,'open',${accounts.admin.id})`;
    const recommendationNotice=page.getByRole("status").filter({hasText:v6Vi.live.changed(1)});
    await expect(recommendationNotice).toBeVisible({timeout:8000});
    assert.deepEqual(await getPosition(originalCard),originalResult,"The live catalog notice must not push existing cards");
    await expect(page.locator("#game-card-"+newId)).toHaveCount(0);
    await expect(refresh).toHaveAttribute("data-update-available","true");
    await recommendationNotice.scrollIntoViewIfNeeded();
    await screenshot("recommendations-new",page);
    await refresh.click();
    await expect(page.locator("#game-card-"+newId)).toBeVisible({timeout:8000});
    await expect(refresh).not.toHaveAttribute("data-update-available","true");
  } finally {
    await db`delete from sportmap.games where id in (${newId},${closedId})`;
    await db`update sportmap.games set title_vi='Đánh đôi sau giờ làm' where id=${ids.badminton}`;
  }
  return ["chat-anchor-and-single-accessible-notice","full-game-and-title-edit-do-not-show-new-results",
    "real-number-of-new-ranked-results-without-moving-cards"];
}
