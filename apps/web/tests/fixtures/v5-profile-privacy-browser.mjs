import { expect } from "@playwright/test";
import { avatarSharingVi, avatarVi } from "../../src/i18n/avatar-vi.ts";
import { chatVi } from "../../src/i18n/chat-vi.ts";
import { playersVi } from "../../src/i18n/players-vi.ts";
import { profileVi } from "../../src/i18n/profile-vi.ts";
import { productVi } from "../../src/i18n/product-vi.ts";

export async function checkProfilePrivacy({ partner, guest, db, playerId, partnerId, press, navigate, screenshot, name }) {
  const id = "qa-organizer-" + name;
  const [profile] = (await db.query("select id,display_name,visible,disclose_profile from sportmap.player_profiles where user_id=$1", [partnerId])).rows;
  await db.query(`insert into sportmap.games(id,sport_id,venue_id,title_vi,title_en,starts_at,open_slots,level,fee_minor,status,host_user_id)
    values($1,'pickleball','sample-thao-dien','Hồ sơ chủ buổi QA','QA organizer',now()+interval '3 days',1,'all',0,'open',$2)`, [id, partnerId]);
  const [connection] = (await db.query(`select id from sportmap.player_invites where sender_id=$1 and recipient_id=$2
    and sport_id='pickleball' and status='accepted'`, [playerId, partnerId])).rows;
  const profilePath = "/players/" + profile.id;
  const avatarPath = "/api/players/avatar/" + profile.id + "/pickleball";
  const chatPath = "/players/chat/" + connection.id;
  const viewer = await guest.context().newPage();
  const uncaught = [];
  viewer.on("pageerror", error => uncaught.push(error.message));
  const unavailable = viewer.getByRole("heading", { name: productVi.unavailablePage, exact: true });
  try {
    await navigate(partner, "/account/edit");
    const picture = await partner.evaluate(() => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 256;
      const paint = canvas.getContext("2d");
      paint.fillStyle = "#126347";
      paint.fillRect(0, 0, 256, 256);
      return canvas.toDataURL("image/png").split(",")[1];
    });
    const editor = partner.getByRole("region", { name: avatarSharingVi.title, exact: true });
    await expect(partner.locator('header img[src^="/api/profile/avatar"]')).toHaveCount(0);
    await expect(editor.locator('img[src^="/api/profile/avatar"]')).toHaveCount(0);
    await editor.locator('input[type="file"]').setInputFiles({ name: "qa-avatar.png", mimeType: "image/png", buffer: Buffer.from(picture, "base64") });
    await press(editor.getByRole("button", { name: avatarVi.save, exact: true }));
    await expect.poll(async () => (await db.query("select count(*)::int as n from sportmap.avatar_uploads where owner_id=$1 and state='active'", [partnerId])).rows[0].n).toBe(1);
    await navigate(partner, "/account/edit");
    await press(partner.getByRole("button", { name: avatarSharingVi.start, exact: true }));
    await expect(partner.getByRole("button", { name: avatarSharingVi.stop, exact: true })).toBeVisible();

    await viewer.goto("/games/" + id);
    const organizer = viewer.getByRole("link", { name: profile.display_name, exact: true });
    await expect(organizer).toHaveAttribute("href", profilePath);
    await expect.poll(() => organizer.locator("img").evaluate(img => img.complete && img.naturalWidth === 256)).toBe(true);
    await screenshot("organizer-avatar-with-consent", viewer);
    const permitted = await viewer.request.get(avatarPath);
    expect(permitted.status()).toBe(200);
    const etag = permitted.headers().etag;
    expect(etag).toBeTruthy();
    await press(partner.getByRole("button", { name: avatarSharingVi.stop, exact: true }));
    await expect(partner.getByRole("button", { name: avatarSharingVi.start, exact: true })).toBeVisible();
    const revoked = await viewer.request.get(avatarPath, { headers: { "If-None-Match": etag } });
    expect(revoked.status(), "the revoked avatar cannot return a cached image").toBe(404);
    expect(revoked.headers()["cache-control"]).toContain("no-store");

    await navigate(partner, "/account");
    await press(partner.getByRole("button", { name: profileVi.hideAction, exact: true }));
    await expect(partner.getByText(profileVi.hidden, { exact: true })).toBeVisible();
    await press(organizer);
    await expect(viewer).toHaveURL(url => url.pathname === profilePath);
    // Streaming may already have committed the status before the permission
    // read completes. The page must render the unavailable UI and no profile.
    await expect(unavailable).toBeVisible();
    await expect(viewer.getByRole("heading", { name: profile.display_name, exact: true })).toHaveCount(0);
    await press(partner.getByRole("button", { name: profileVi.showAction, exact: true }));
    await expect(partner.getByText(profileVi.visible, { exact: true })).toBeVisible();

    await viewer.goto(chatPath);
    await expect(viewer.getByRole("textbox", { name: chatVi.message, exact: true })).toBeVisible();
    await navigate(partner, chatPath);
    const block = partner.locator("details").filter({ has: partner.getByText(playersVi.block, { exact: true }) });
    await press(block.locator("summary"));
    await block.locator("input[name=confirm]").check();
    await press(block.getByRole("button", { name: playersVi.block, exact: true }));
    await expect.poll(async () => (await db.query("select status from sportmap.player_invites where id=$1", [connection.id])).rows[0].status).toBe("blocked");
    await viewer.goto(chatPath);
    await expect(unavailable).toBeVisible();
    await expect(viewer.getByRole("textbox", { name: chatVi.message, exact: true })).toHaveCount(0);
    await viewer.goto(profilePath);
    await expect(unavailable).toBeVisible();
    await expect(viewer.getByRole("heading", { name: profile.display_name, exact: true })).toHaveCount(0);
    expect(uncaught).toEqual([]);
  } finally {
    await viewer.close();
    await db.query("update sportmap.player_invites set status='accepted' where id=$1 and status='blocked'", [connection.id]);
    await db.query("update sportmap.player_profiles set visible=$1,disclose_profile=$2 where id=$3 and user_id=$4",
      [profile.visible, profile.disclose_profile, profile.id, partnerId]);
    await db.query("update sportmap.avatar_uploads set state='retired',retired_at=now() where owner_id=$1 and media_slot=0 and state='active'", [partnerId]);
    await db.query("update sportmap.games set status='closed' where id=$1 and host_user_id=$2", [id, partnerId]);
  }
}
