import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { chromium, devices, expect } from "@playwright/test";
import { browserState } from "./lib.mjs";
import { probeMediaReads } from "./media-load-local.mjs";

export async function verifySportGroups({ config, host, member, opponent, moderator, db }) {
  const guest = await fetch(config.origin + "/groups", { redirect: "manual" });
  assert.equal(guest.status, 307);
  assert.match(guest.headers.get("location"), /\/login\?next=%2Fgroups$/);
  const source = randomUUID();
  await db`
    insert into sportmap.play_intents(id,host_id,sport_id,city_id,description,preferred_time,purpose)
    values (${source},${host.actor.uuid},'football','ho-chi-minh-city','Tìm đội đá giao hữu','weekend','opponent')
  `;
  const browser = await chromium.launch();
  try {
    const open = async (identity) => {
      const storageState = await browserState({ config }, identity);
      const context = await browser.newContext({ ...devices["Pixel 7"], baseURL: config.origin, storageState });
      return context.newPage();
    };
    const [home, player, away] = await Promise.all([open(host), open(member), open(opponent)]);
    async function create(page, name) {
      await page.getByLabel("Tên nhóm hoặc đội").fill(name);
      await page.getByLabel("Loại hình").selectOption("team");
      await page.getByLabel("Môn thể thao").selectOption("football");
      await page.getByLabel("Sân chơi").selectOption("sample-binh-thanh");
      await page.getByLabel("Giờ địa phương", { exact: true }).fill("19:00");
      await page.getByLabel("Số suất mỗi buổi").fill("2");
      await page.getByRole("button", { name: "Tạo nhóm, CLB hoặc đội" }).click();
      await expect(page.getByRole("heading", { name })).toBeVisible();
    }
    await home.goto("/intents");
    await home.getByRole("link", { name: "Tạo từ lời rủ đã đăng" }).click();
    await expect(home.getByLabel("Loại hình")).toHaveValue("team");
    await create(home, "Đội QA Sân Nhà");
    await away.goto("/groups");
    await away.locator("summary").filter({ hasText: "Tạo nhóm, CLB hoặc đội" }).click();
    await create(away, "Đội QA Sân Khách");
    const [{ data: [homeGroup] }, { data: [awayGroup] }] = await Promise.all([
      host.client.rpc("sportmap_my_sport_groups", { country: "VN" }),
      opponent.client.rpc("sportmap_my_sport_groups", { country: "VN" }),
    ]);
    await home.getByRole("button", { name: "Tạo tối đa 4 buổi tiếp theo" }).click();
    await expect(home.getByRole("button", { name: "Đăng ký buổi này" })).toHaveCount(4);

    await player.goto("/groups");
    await player.getByText("Xin gia nhập bằng mã", { exact: true }).click();
    await player.getByLabel("Mã gia nhập").fill(homeGroup.joinCode);
    await player.getByLabel("Tên hiển thị với chủ nhóm").fill("Người chơi QA");
    await player.getByRole("button", { name: "Gửi yêu cầu" }).click();
    await expect(player.getByText("Đội QA Sân Nhà")).toBeVisible();
    await expect(player.getByRole("heading", { name: "Buổi sắp tới" })).toHaveCount(0);
    await home.goto("/groups");
    await home.getByText("Thành viên và yêu cầu gia nhập", { exact: true }).click();
    await home.getByRole("button", { name: "Duyệt", exact: true }).click();
    await expect(home.getByRole("status")).toHaveText("Đã cập nhật.");
    await player.reload();
    await expect(player.getByRole("button", { name: "Đăng ký buổi này" })).toHaveCount(4);
    await player.getByRole("button", { name: "Đăng ký buổi này" }).first().click();
    await expect(player.getByRole("button", { name: "Rút suất" })).toHaveCount(1);

    await home.goto("/groups");
    await home.locator("summary").filter({ hasText: "Mời đội giao hữu" }).click();
    await home.getByLabel("Mã của đội nhận").fill(awayGroup.teamCode);
    const [{ local_start }] = await db`
      select to_char(now() at time zone 'Asia/Ho_Chi_Minh' + interval '1 day', 'YYYY-MM-DD"T"HH24:MI') as local_start
    `;
    await home.getByLabel("Giờ giao hữu tại địa phương").fill(local_start);
    await home.getByRole("button", { name: "Mời đội giao hữu" }).click();
    await expect(home.getByRole("status")).toHaveText("Đã cập nhật.");
    await away.goto("/groups");
    await away.locator("summary").filter({ hasText: "Mời đội giao hữu" }).click();
    await away.getByRole("button", { name: "Xác nhận giao hữu" }).click();
    await expect(away.getByRole("status")).toHaveText("Đã cập nhật.");
    await home.reload();
    await home.locator("summary").filter({ hasText: "Mời đội giao hữu" }).click();
    await expect(home.getByText(/Đội QA Sân Khách.*Hai đội đã chốt/)).toBeVisible();
    console.log("Groups UI passed: create from an intent, generate, approve, RSVP and confirm a team invite");

    const profilePath = "/groups/" + homeGroup.id;
    await home.goto(profilePath);
    await home.getByLabel("Giới thiệu nhóm và cách chơi").fill("Tập phối hợp chuyền bóng cuối tuần");
    await home.getByRole("button", { name: "Lưu giới thiệu" }).click();
    await expect(home.getByRole("status")).toHaveText("Đã cập nhật.");
    await home.goto(profilePath);
    await home.getByRole("button", { name: "Cấp quyền điều phối" }).click();
    await expect(home.getByRole("button", { name: "Thu hồi quyền điều phối" })).toBeVisible();
    await player.goto(profilePath);
    await expect(player.getByText("Tập phối hợp chuyền bóng cuối tuần")).toBeVisible();
    await player.goto("/groups");
    await expect(player.getByRole("button", { name: "Hủy buổi" })).toHaveCount(4);
    assert.equal((await away.goto(profilePath)).status(), 404);

    const { data: join } = await opponent.client.rpc("sportmap_request_group_membership", { country: "VN", code: homeGroup.joinCode, nickname: "Đội khách" });
    assert.equal(join, "saved");
    const { data: [listing] } = await host.client.rpc("sportmap_my_sport_groups", { country: "VN" });
    assert.equal((await host.client.rpc("sportmap_manage_sport_group", {
      country: "VN", target_group: homeGroup.id, operation: "approve", item_key: listing.members.find(m => m.alias === "Đội khách").id,
    })).data, "saved");
    await home.goto(profilePath);
    const panel = home.getByRole("region", { name: "Ảnh nhóm" });
    const png = await home.evaluate(() => {
      const canvas = document.createElement("canvas");
      canvas.width = 512;
      canvas.height = 288;
      const context = canvas.getContext("2d");
      context.fillStyle = "#164e63";
      context.fillRect(0, 0, 512, 288);
      context.fillStyle = "#fff";
      context.fillRect(104, 100, 200, 50);
      return canvas.toDataURL("image/png").split(",")[1];
    });
    await panel.locator('input[type="file"]').setInputFiles({ name: "group.png", mimeType: "image/png", buffer: Buffer.from(png, "base64") });
    await panel.getByRole("checkbox", { name: "Người chơi QA", exact: true }).check();
    await panel.getByRole("checkbox", { name: /^Tôi có quyền sử dụng ảnh/ }).check();
    await panel.getByRole("button", { name: "Lưu ảnh" }).click();
    await expect(home.getByText("Đang chờ 1 người trong ảnh đồng ý.")).toBeVisible();
    const { data: photo } = await host.client.rpc("sportmap_group_photo_summary", { target_group: homeGroup.id });
    const endpoint = "/api" + profilePath + "/photo?version=" + photo.version;
    assert.equal((await fetch(config.origin + endpoint)).status, 401);
    assert.equal((await away.request.get(endpoint)).status(), 404);
    await player.goto(profilePath);
    await expect(player.getByRole("img", { name: "Ảnh nhóm" })).toBeVisible();

    await db`insert into sportmap.moderators(user_id,country_code) values (${moderator.actor.uuid},'VN') on conflict do nothing`;
    const reviewer = await open(moderator);
    const reviewEndpoint = "/api/moderation/group-photos/" + photo.version;
    assert.equal((await reviewer.request.get(reviewEndpoint)).status(), 404);
    await player.getByRole("button", { name: "Tôi đồng ý cho nhóm xem ảnh này" }).click();
    await expect(player.getByRole("status")).toHaveText("Đã cập nhật.");
    await reviewer.goto("/moderation");
    await expect(reviewer.getByRole("img", { name: "Ảnh nhóm" })).toBeVisible();
    await reviewer.getByRole("button", { name: "Duyệt ảnh nhóm" }).click();
    await expect(reviewer.getByText("Chưa có ảnh nhóm cần xử lý.")).toBeVisible();
    const read = await away.request.get(endpoint);
    assert.equal(read.status(), 200);
    assert.match(read.headers()["cache-control"], /no-cache.*must-revalidate/);
    await probeMediaReads("group-photo", away.request, endpoint);
    await player.goto(profilePath);
    await player.getByRole("button", { name: "Từ chối hoặc rút quyền xem ảnh" }).click();
    await expect(player.getByRole("status")).toHaveText("Đã cập nhật.");
    assert.equal((await away.request.get(endpoint)).status(), 404);
    await db`delete from sportmap.moderators where user_id = ${moderator.actor.uuid} and country_code = 'VN'`;
    console.log("Group profiles and photos passed: delegate, consent, moderate and revoke version access");
  } finally {
    await browser.close();
  }
}
