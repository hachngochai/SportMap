import { randomUUID } from "node:crypto";
import { expect } from "@playwright/test";
import { notificationVi } from "../../src/i18n/notification-vi.ts";
import { participationVi } from "../../src/i18n/participation-vi.ts";

export async function checkExpiredOffer({ context, db, hostId, playerId, screenshot, name }) {
  const id = "game-" + randomUUID();
  const title = "Hạn giữ suất QA " + name;
  // Start with a valid offer so this isolated test can advance the server deadline
  // without the variable latency of a separate waitlist promotion job.
  await db.query(`with game as (
    insert into sportmap.games(id,sport_id,venue_id,title_vi,title_en,starts_at,open_slots,level,fee_minor,status,host_user_id)
    values($1,'badminton','sample-thao-dien',$2,$2,now()+interval '1 day',0,'all',0,'open',$3) returning id
  ) insert into sportmap.participations(game_id,player_id,status,offer_expires_at)
    select game.id,$4,'offered',now()+interval '10 minutes' from game`, [id, title, hostId, playerId]);
  const page = await context.newPage();
  try {
    await page.addInitScript(() => {
      const actualNow = Date.now;
      Date.now = () => actualNow() + 6 * 3600_000;
    });
    await page.goto("/notifications");
    await page.locator("#tab-inbox-information").tap();
    const newOffer = page.locator("li").filter({ has: page.getByRole("heading", { name: title, exact: true }) });
    const link = newOffer.getByRole("link", { name: notificationVi.claimOffer, exact: true });
    const href = await link.getAttribute("href");
    expect(href).toBe("/my-games#slot-" + id);
    await link.tap();
    const card = page.locator("#slot-" + id);
    const claim = card.locator('button[value="claim"]');
    await expect(claim).toBeVisible();
    await expect(card.getByText(/^Còn \d+:\d{2} để nhận suất$/)).toBeVisible();
    await db.query("update sportmap.participations set offer_expires_at=now()-interval '1 second' where game_id=$1 and player_id=$2", [id, playerId]);
    await claim.tap();
    await expect.poll(async () => (await db.query(`select p.status,g.open_slots from sportmap.games g
      join sportmap.participations p on p.game_id=g.id where g.id=$1 and p.player_id=$2`, [id, playerId])).rows[0]).toEqual({
      status: "expired", open_slots: 1,
    });
    await page.goto(href);
    await expect(card.getByText(participationVi.slots.messages.expired, { exact: true })).toBeVisible();
    await expect(claim).toHaveCount(0);
    await screenshot("offer-expired-clock-skew", page);
  } finally {
    await page.close();
  }
}
