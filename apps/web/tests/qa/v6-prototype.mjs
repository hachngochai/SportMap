import {mkdir,writeFile} from "node:fs/promises";
import {resolve,join} from "node:path";
import {chromium,devices,expect} from "@playwright/test";

const output=resolve(process.env.SPORTMAP_V6_EVIDENCE_DIR ?? ".local/qa/v6/evidence");
await mkdir(output,{recursive:true});
const prototype=new URL("../../../../docs/product-ux/v6-prototype/index.html",import.meta.url);
const browser=await chromium.launch();
const result={browser:browser.version(),source:process.env.SPORTMAP_V6_SOURCE ?? null,checks:[]};
const button=(page,name)=>page.getByRole("button",{name,exact:true});
const heading=(page,name)=>page.getByRole("heading",{name,exact:true});

try {
  const phone=await browser.newPage({...devices["Pixel 7"],viewport:{width:390,height:844}});
  await phone.goto(prototype.href);
  await expect(heading(phone,"Phù hợp với bạn")).toBeVisible();
  await button(phone,"Thử thiết lập hồ sơ").click();
  await phone.getByRole("textbox",{name:"Tên hiển thị"}).fill("Mai thử thiết lập");
  await button(phone,"Tiếp tục").click();
  await expect(heading(phone,"Bạn thường chơi ở đâu?")).toBeVisible();
  await button(phone,"Quay lại").click();
  await expect(phone.getByRole("textbox",{name:"Tên hiển thị"})).toHaveValue("Mai thử thiết lập");
  await button(phone,"Tiếp tục").click();
  await phone.locator("#city").selectOption({label:"Điện Biên"});
  await button(phone,"Tiếp tục").click();
  await button(phone,"Bỏ qua bước này").click();
  await phone.getByRole("link",{name:"Đánh đôi sau giờ làm",exact:true}).click();
  await button(phone,"Xin suất (mẫu)").click();
  await expect(phone.locator("#requested")).toBeVisible();
  await phone.getByRole("link",{name:"Về Khám phá"}).click();
  await phone.locator("#fixture-state").selectOption("empty");
  await expect(heading(phone,"Chưa có kèo phù hợp")).toBeVisible();
  await phone.screenshot({path:join(output,"prototype-mobile-empty.png"),scale:"css",animations:"disabled"});
  await phone.locator("#fixture-state").selectOption("error");
  await expect(phone.getByRole("alert")).toContainText("Chưa tải được kèo");
  await button(phone,"Thử lại").click();
  await expect(heading(phone,"Đánh đôi sau giờ làm")).toBeVisible();
  await phone.getByRole("searchbox").fill("Rally");
  await expect(heading(phone,"Rally cuối tuần")).toBeVisible();
  await expect(heading(phone,"Đánh đôi sau giờ làm")).toHaveCount(0);
  result.checks.push("mobile-onboarding-back-skip-game-detail-empty-error-search");

  const desktop=await browser.newPage({viewport:{width:1440,height:960}});
  for(const palette of ["forest","ivory","ocean","mint","emerald"]) {
    await desktop.goto(prototype.href+"#settings");
    await desktop.locator("[name=palette]").selectOption(palette);
    await desktop.locator("[name=theme]").selectOption("dark");
    await desktop.getByRole("checkbox",{name:"Ẩn linh vật"}).check();
    await button(desktop,"Lưu giao diện mẫu").click();
    for(const [tab,path] of [["Khám phá","explore"],["Bạn chơi","players"],["Hoạt động","activity"]]) {
      await desktop.locator(`nav a[href='#${path}']`).click();
      await expect(heading(desktop,tab)).toBeVisible();
      await expect(desktop.locator("html")).toHaveAttribute("data-palette",palette);
      await expect(desktop.locator("html")).toHaveAttribute("data-theme","dark");
    }
  }
  await button(desktop,"Xác nhận giờ mới (mẫu)").click();
  await expect(desktop.locator("#confirmed")).toBeVisible();
  await desktop.goto(prototype.href+"#settings");
  await button(desktop,"Góp ý").click();
  const sheet=desktop.getByRole("dialog");
  await expect(sheet).toBeVisible();
  await desktop.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await button(desktop,"Góp ý").click();
  await sheet.getByRole("textbox").fill("Thử bố cục trên desktop.");
  await sheet.getByRole("button",{name:"Thử gửi mẫu",exact:true}).click();
  await expect(sheet.getByRole("status")).toHaveText(/Đã thử gửi/);
  await desktop.screenshot({path:join(output,"prototype-desktop-feedback.png"),animations:"disabled"});
  result.checks.push("five-palettes-across-three-screens-activity-confirm-feedback-escape");
  await writeFile(join(output,"prototype.json"),JSON.stringify(result,null,2)+"\n");
  console.log(JSON.stringify(result));
} finally {await browser.close();}
