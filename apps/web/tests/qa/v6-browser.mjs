import assert from "node:assert/strict";
import {chromium,webkit,devices,expect} from "@playwright/test";
import {mkdir,writeFile,copyFile} from "node:fs/promises";
import {resolve,join} from "node:path";
import {setTimeout as delay} from "node:timers/promises";
import {discoveryV2Vi} from "../../src/i18n/discovery-v2-vi.ts";
import {v6Vi} from "../../src/i18n/v6-vi.ts";
import {createV6LocalFixture,localBuildId} from "./v6-local-runtime.mjs";
import {checkDiscoveryLinks} from "../fixtures/discovery-recovery-browser.mjs";
import {checkCreationPlans} from "../fixtures/creation-plan-loading-browser.mjs";

const fixture = await createV6LocalFixture();
const {origin,db,ids,accounts,fixtureName} = fixture;
const output = resolve(process.env.SPORTMAP_V6_EVIDENCE_DIR ?? ".local/qa/v6/evidence");
const scenario = process.env.SPORTMAP_V6_BROWSER ?? "chromium";
const variants = {chromium,webkit};
assert.ok(variants[scenario]);
const browser = await variants[scenario].launch();
const build = await localBuildId(origin);
const run = process.env.SPORTMAP_V6_PROFILE ?? "mobile";
const profile = run==="desktop" ? {viewport:{width:1440,height:960}} :
  {...devices[scenario==="webkit"?"iPhone 13":"Pixel 7"],viewport:{width:390,height:844}};
const recorded = process.env.SPORTMAP_V6_RECORD === "1";
const label = fixtureName+"-"+scenario+"-"+run;
const context = await browser.newContext({...profile, ...(recorded?{recordVideo:{dir:join(output,"video-tmp"),
  size:profile.viewport}}:{})});
const admin = await browser.newContext({viewport:{width:1440,height:960}});
const outsider = await browser.newContext({viewport:{width:390,height:844}});
const page = await context.newPage();
const operator = await admin.newPage();
const foreign = await outsider.newPage();
const tracker = [];
const liveLatency = [];
const contrast = [];
const consoleProblems = [];
for (const tab of [page,operator,foreign]) {
  if (scenario === "webkit") {
    // WebKit's inspector also reports cancelled fetches during navigation as JS console errors.
    // Check uncaught script errors and unhandled promises in the document itself.
    await tab.exposeFunction("reportUncaughtError",message=>consoleProblems.push(message));
    await tab.addInitScript(()=>{
      window.addEventListener("error",event=>window.reportUncaughtError(event.message));
      window.addEventListener("unhandledrejection",event=>window.reportUncaughtError(String(event.reason)));
    });
  } else {
    tab.on("pageerror",error=>consoleProblems.push(error.message));
  }
}
const check = (condition,message) => assert.ok(condition,message);
const button = (tab, name) => tab.getByRole("button",{name,exact:true});
const heading = (tab, name) => tab.getByRole("heading",{name,exact:true}).first();
async function go(tab,path) {
  // A direct address navigation moves the pointer away from links on the page.
  await tab.mouse.move(0,0);
  return tab.goto(origin+path,{waitUntil:"load"});
}
const timeout = {timeout:13000};
const evidence = async name => page.screenshot({path:join(output,`${label}-${name}.png`),animations:"disabled",scale:"css"});
let succeeded = false;

async function login(tab,user,next) {
  await go(tab,"/login?next="+encodeURIComponent(next));
  await tab.locator("main input[name=email]").fill(user.email);
  await tab.locator("main input[name=password]").fill(user.password);
  await tab.locator("main button[type=submit]").click();
}
function bodyScreenshotFit(tab) {
  return tab.evaluate(() => {
    const width = document.documentElement.clientWidth;
    return document.documentElement.scrollWidth-width;
  });
}

try {
  await mkdir(output,{recursive:true});
  await checkDiscoveryLinks(foreign,origin);
  tracker.push("discovery-recovery-history-venue-ssr");
  const guestReply = await page.request.post(origin+"/api/live",{headers:{Origin:origin},data:{scope:"inbox",target:null,cards:[]}});
  assert.equal(guestReply.status(),401);
  const forgedLiveOrigin = await page.request.post(origin+"/api/live",{headers:{Origin:"https://example.test"},data:{}});
  assert.equal(forgedLiveOrigin.status(),403);
  const crossOrigin = await page.request.post(origin+"/api/feedback",{headers:{Origin:"https://example.test"},data:{}});
  assert.equal(crossOrigin.status(),403);
  if (run==="mobile"&&scenario==="chromium") {
    await go(page,"/");
    await button(page,"Góp ý").click();
    await page.getByRole("textbox",{name:"Bạn muốn cải thiện điều gì?"}).fill("Phản hồi thử từ khách chưa đăng nhập.");
    await button(page,"Gửi góp ý").click();
    await expect(page.getByText("Đã gửi góp ý. Cảm ơn bạn!",{exact:true})).toBeVisible(timeout);
    await page.getByRole("dialog").locator("header button").click();
    tracker.push("guest-feedback");
  }

  if (run==="desktop") {
    await login(page,accounts.legacy,"/account");
    await expect(page).toHaveURL(/\/account$/,timeout);
    await expect(page.getByText("Người chơi V5",{exact:true}).last()).toBeVisible(timeout);
    tracker.push("legacy-kept");
    await go(page,"/");
    await expect(heading(page,"Phù hợp với bạn")).toBeVisible(timeout);
  } else {
    const redirect = "/games/"+ids.badminton+"/join";
    await login(page,accounts.player,redirect);
    await expect(page).toHaveURL(/\/onboarding\?next=/,timeout);
    await expect(heading(page,"Bạn muốn chơi gì?")).toBeVisible(timeout);
    await expect(page.locator(".v6-companion img")).toBeVisible(timeout);
    await evidence("onboarding");
    await page.emulateMedia({reducedMotion:"reduce"});
    await expect(page.locator(".v6-companion")).toHaveCSS("animation-name","none");
    await page.emulateMedia({reducedMotion:"no-preference"});
    if (scenario === "chromium") {
      await page.route("**/v6/companion.webp",route=>route.abort());
      const failed = page.waitForEvent("requestfailed", request=>request.url().endsWith("/v6/companion.webp"));
      await page.reload({waitUntil:"domcontentloaded"});
      await failed;
      await expect(page.locator(".v6-companion svg")).toBeVisible(timeout);
      await expect(page.locator(".v6-companion img")).toHaveCount(0);
      await page.unroute("**/v6/companion.webp");
      tracker.push("companion-static-fallback");
    }
    await page.getByRole("textbox",{name:"Tên hiển thị"}).fill("Mai V6 QA");
    await button(page,"Tiếp tục").click();
    await expect(page.getByText(/Chọn ít nhất|Chọn từ 1|Bạn cần chọn/).last()).toBeVisible(timeout);
    await page.getByRole("checkbox",{name:"Cầu lông"}).check();
    await page.getByRole("checkbox",{name:"Chạy bộ"}).check();
    if (scenario==="chromium") {
      const preventCommit=route=>route.request().method()==="POST" && route.request().headers()["next-action"]
        ? route.abort("failed") : route.continue();
      await page.route("**/onboarding?**",preventCommit);
      await button(page,"Tiếp tục").click();
      await expect(page.getByText(/Chưa xác nhận được thay đổi/)).toBeVisible(timeout);
      assert.equal((await db`select count(*)::int n from sportmap.v6_onboarding where user_id=${accounts.player.id}`)[0].n,0);
      await expect(page.locator(".v6-companion")).toHaveAttribute("data-companion-state","idle");
      await expect(page.getByRole("checkbox",{name:"Chạy bộ"})).toBeChecked();
      await page.unroute("**/onboarding?**",preventCommit);
      let lost=false;
      const ack = async route => {
        if (!lost && route.request().method()==="POST" && route.request().headers()["next-action"]) {
          lost=true;
          const response = await route.fetch();
          assert.ok(response.ok(),"The save must commit before the response is dropped");
          return route.abort("failed");
        }
        return route.continue();
      };
      await page.route("**/onboarding?**",ack);
      await button(page,"Tiếp tục").click();
      await expect(page.getByText(/Chưa xác nhận được thay đổi/)).toBeVisible(timeout);
      assert.equal((await db`select step from sportmap.v6_onboarding where user_id=${accounts.player.id}`)[0].step,2);
      await page.unroute("**/onboarding?**",ack);
      tracker.push("onboarding-disconnect-before-and-after-commit");
    }
    await button(page,"Tiếp tục").click();
    await expect(heading(page,"Bạn thường chơi ở đâu?")).toBeVisible(timeout);
    await expect(page.locator(".v6-companion")).toHaveAttribute("data-companion-state","react");
    await page.reload({waitUntil:"domcontentloaded"});
    await expect(heading(page,"Bạn thường chơi ở đâu?")).toBeVisible(timeout);
    await expect(page.locator(".v6-companion")).toHaveAttribute("data-companion-state","idle");
    await button(page,"Quay lại").click();
    await expect(page.getByRole("textbox",{name:"Tên hiển thị"})).toHaveValue("Mai V6 QA");
    await expect(page.locator(".v6-companion")).toHaveAttribute("data-companion-state","idle");
    await button(page,"Tiếp tục").click();
    await expect(heading(page,"Bạn thường chơi ở đâu?")).toBeVisible(timeout);
    if (scenario==="chromium") {
      await context.grantPermissions(["geolocation"]);
      await context.setGeolocation({latitude:10.776912,longitude:106.694831,accuracy:35});
      const requestPromise = page.waitForRequest(request=>request.url().endsWith("/api/discovery/play-area"));
      await button(page,"Dùng vị trí để gợi ý quanh đây").click();
      const request = await requestPromise;
      assert.match(request.postData(),/^"v1:[\d:.-]+"$/);
      assert.ok(!request.postData().includes("10.776912")&&!request.postData().includes("106.694831"));
    }
    await page.locator("select[name=city]").selectOption("ho-chi-minh-city");
    await button(page,"Tiếp tục").click();
    await expect(heading(page,"Kèo nào hợp với bạn?")).toBeVisible(timeout);
    await button(page,"Bỏ qua bước này").click();
    await expect(page).toHaveURL(new URL(redirect,origin).href,timeout);
    const [persisted] = await db`select display_name,visible,play_cell,weekly_availability from sportmap.player_profiles where user_id=${accounts.player.id}`;
    assert.deepEqual({...persisted},{display_name:"Mai V6 QA",visible:false,play_cell:null,weekly_availability:null});
    await go(page,"/");
    await expect(heading(page,"Phù hợp với bạn")).toBeVisible(timeout);
    tracker.push("onboarding-step-retry-resume-join");
    tracker.push("companion-reacts-to-save-keeps-resume-and-back-static");
  }
  await expect(page.getByRole("link",{name:"Đánh đôi sau giờ làm",exact:true}).first()).toBeVisible(timeout);
  await expect(page.locator(".v6-reasons").filter({hasText:"Môn bạn thường chơi"}).first()).toBeVisible(timeout);
  await evidence("kham-pha");
  await page.locator(".sport-control select").selectOption("tennis");
  await expect(page.getByRole("link",{name:"Rally cuối tuần",exact:true}).first()).toBeVisible(timeout);
  await expect(page.locator(".v6-reasons")).toHaveCount(0);
  await page.goBack();
  await expect(heading(page,"Phù hợp với bạn")).toBeVisible(timeout);
  tracker.push("recommendations-and-manual-filter");
  if (run === "mobile") {
    const game = page.locator(`.v6-reasons`).filter({hasText:"Môn bạn thường chơi"}).first();
    await expect(game).toBeVisible(timeout);
    await db`insert into sportmap.player_invites(id,sender_id,recipient_id,sport_id,status,source_game_id)
      values(gen_random_uuid(),${accounts.admin.id},${accounts.player.id},'badminton','blocked',${ids.badminton})`;
    const blocked = page.locator(`a[href='/games/${ids.badminton}']`);
    await expect(blocked).toHaveCount(0,timeout);
    await db`delete from sportmap.player_invites where source_game_id=${ids.badminton} and status='blocked'`;
    await expect(blocked.first()).toBeVisible(timeout);
    tracker.push("block-removes-cached-recommendation");

    const [quietCity]=await db`select c.id from sportmap.cities c where c.country_code='VN' and not exists(
      select from sportmap.venues v join sportmap.games g on g.venue_id=v.id where v.city_id=c.id) order by c.id limit 1`;
    assert.ok(quietCity,"The fixture needs a province without games");
    await db`update sportmap.player_profiles set city_id=${quietCity.id} where user_id=${accounts.player.id}`;
    await go(page,"/");
    await expect(page.getByText("Chưa có kèo phù hợp trong khu vực thường chơi.",{exact:true})).toBeVisible(timeout);
    await evidence("vung-it-keo");
    const sparseActions=[
      [v6Vi.recommendations.changeTime,discoveryV2Vi.time],
      [v6Vi.recommendations.expand,discoveryV2Vi.areaTitle],
    ];
    const readQuery=()=>page.evaluate(()=>history.state?.sportmapDiscovery?.query);
    await expect.poll(readQuery).toMatchObject({area:{mode:"bounds"}});
    const originalQuery=await readQuery();
    for (const [label,title] of sparseActions) {
      const opener=button(page,label);
      await opener.click();
      await expect(page.getByRole("dialog",{name:title,exact:true})).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(opener).toBeFocused();
      assert.deepEqual(await readQuery(),originalQuery);
    }
    tracker.push("sparse-province-explicit-time-and-area-controls");
    await button(page,"Xem tất cả kèo").click();
    await expect(page.getByRole("link",{name:"Đánh đôi sau giờ làm",exact:true}).first()).toBeVisible(timeout);
    await page.goBack();
    await button(page,v6Vi.recommendations.changeTime).click();
    const timeDialog=page.getByRole("dialog",{name:discoveryV2Vi.time,exact:true});
    await timeDialog.getByRole("combobox").first().selectOption("tomorrow");
    await button(timeDialog,discoveryV2Vi.applyTime).click();
    await expect(timeDialog).toHaveCount(0);
    await expect(page.locator(".discovery-results h2")).toBeFocused();
    await expect.poll(()=>page.evaluate(()=>history.state?.sportmapDiscovery?.query.time?.preset)).toBe("tomorrow");
    await db`update sportmap.player_profiles set city_id='ho-chi-minh-city' where user_id=${accounts.player.id}`;
    tracker.push("sparse-province-and-public-fallback");
  }

  for (const width of run==="desktop"?[1440]:[320,360,390,430]) {
    await page.setViewportSize({width,height:844});
    for (const path of ["/","/players","/my-games","/notifications","/account","/settings"]) {
      await go(page,path);
      await expect(page.locator("main h1").first()).toBeVisible(timeout);
      check(await bodyScreenshotFit(page)<=1,`${path} overflows at ${width}`);
    }
    if (run==="mobile") {
      await go(page,"/");
      await button(page,"Sân chơi").click();
      await expect(page.locator(".discovery-results h2")).toBeVisible(timeout);
      check(await bodyScreenshotFit(page)<=1,"Venue results overflow");
    }
  }
  await page.setViewportSize(profile.viewport);
  tracker.push("responsive-shell");
  if (run === "desktop") {
    await go(page,"/");
    const results = page.locator(".discovery-results");
    const fillsDiscovery = () => results.evaluate(section => {
      const container = section.closest(".discovery-body");
      return Math.abs(container.getBoundingClientRect().width - section.getBoundingClientRect().width) <= 1;
    });
    await expect.poll(fillsDiscovery).toBe(true);
    await button(page,"Bản đồ").click();
    const map = page.locator("aside.discovery-map-panel");
    await expect(map).toBeVisible(timeout);
    await expect.poll(fillsDiscovery).toBe(false);
    await button(map,discoveryV2Vi.closeMap).click();
    await expect(map).toHaveCount(0);
    await expect.poll(fillsDiscovery).toBe(true);
    tracker.push("desktop-discovery-uses-full-width-when-map-is-closed");
  }
  if (run === "mobile") {
    await go(page,"/");
    const mapButton=button(page,"Bản đồ");
    await expect(page.getByRole("link",{name:"Đánh đôi sau giờ làm",exact:true}).first()).toBeVisible(timeout);
    await expect.poll(async()=>{
      await page.locator("main footer").scrollIntoViewIfNeeded();
      return mapButton.getAttribute("data-floating");
    },{message:"Map launcher floats after its anchor scrolls above the viewport"}).toBe("true");
    const mapBox=await mapButton.boundingBox();
    const navBox=await page.locator(".primary-nav").boundingBox();
    check(mapBox.height>=44 && mapBox.y+mapBox.height<=navBox.y,"The map launcher clears mobile navigation");
    await mapButton.click();
    await expect(page.getByRole("dialog",{name:"Chọn khu vực"})).toBeVisible(timeout);
    await expect(mapButton).toBeHidden();
    await page.getByRole("button",{name:"Đóng bản đồ",exact:true}).click();
    await expect(mapButton).toBeFocused();
    tracker.push("mobile-map-overlay-focus");
  }
  await go(page,"/settings");
  if (run==="desktop") {
    for (const palette of ["emerald","forest","ocean","ivory","mint"]) {
      await page.locator("select[name=palette]").selectOption(palette);
      for (const [scheme,name] of [["light","Sáng"],["dark","Tối"]]) {
        await page.getByRole("radio",{name,exact:true}).check();
        await expect(page.locator("html")).toHaveAttribute("data-theme",scheme);
        const ratios = await page.evaluate(() => {
          const sample=document.createElement("span");
          document.body.append(sample);
          const rgb=value=>value.match(/[\d.]+/g).slice(0,3).map(Number);
          const read=token=>{
            sample.style.color="var(--sm-"+token+")";
            return rgb(getComputedStyle(sample).color);
          };
          const luminance=rgb=>rgb.map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4)
            .reduce((sum,v,index)=>sum+v*[.2126,.7152,.0722][index],0);
          const ratio=(a,b)=>{
            const first=luminance(a),second=luminance(b);
            return (Math.max(first,second)+.05)/(Math.min(first,second)+.05);
          };
          const pairs=[["text","background",4.5],["text","surface",4.5],["muted","surface",4.5],
            ["on-primary","primary",4.5],["focus","surface",3],["border","surface",3],["text","tint",4.5],
            ["on-disabled","disabled",4.5],["danger","danger-bg",4.5],["warning","warning-bg",4.5],["success","success-bg",4.5]];
          const result=pairs.map(([fg,bg,minimum])=>({fg,bg,minimum,ratio:ratio(read(fg),read(bg))}));
          sample.remove();
          const settings=document.querySelector("select[name=palette]").closest("form");
          const composed=[["save button",settings.querySelector("button[type=submit]"),"color","backgroundColor",4.5],
            ["selected theme",settings.querySelector("label:has(input[name=theme]:checked)"),"color","backgroundColor",4.5],
            ["palette select border",settings.querySelector("select[name=palette]"),"borderTopColor","backgroundColor",3]];
          for (const [label,node,fg,bg,minimum] of composed) {
            const style=getComputedStyle(node);
            result.push({fg:label,bg,minimum,ratio:ratio(rgb(style[fg]),rgb(style[bg]))});
          }
          return result;
        });
        for (const item of ratios) assert.ok(item.ratio>=item.minimum,`${palette} ${scheme} ${item.fg}/${item.bg}: ${item.ratio}`);
        contrast.push({palette,scheme,ratios});
      }
    }
    await button(page,"Hoàn tác").click();
    tracker.push("five-palettes-contrast");
  }
  await page.locator("select[name=palette]").selectOption("ocean");
  await expect(page.locator("html")).toHaveAttribute("data-palette","ocean");
  if (run === "mobile" && scenario === "chromium") {
    const unavailable = route=>route.request().method()==="POST" ? route.abort("failed") : route.continue();
    await page.route("**/settings",unavailable);
    await button(page,"Lưu thay đổi").first().click();
    await expect(page.getByText(/Chưa xác nhận được thay đổi/)).toBeVisible(timeout);
    await expect(page.locator("html")).toHaveAttribute("data-palette","emerald");
    await page.unroute("**/settings",unavailable);
    tracker.push("appearance-failed-save-restores-preview");
  }
  await button(page,"Hoàn tác").click();
  await expect(page.locator("html")).toHaveAttribute("data-palette","emerald");
  const peer = await context.newPage();
  await go(peer,"/settings");
  await page.locator("select[name=palette]").selectOption("mint");
  await page.getByRole("radio",{name:"Tối",exact:true}).check();
  await page.getByRole("checkbox",{name:"Ẩn linh vật"}).check();
  await expect(peer.locator("html")).toHaveAttribute("data-palette","emerald");
  await button(page,"Lưu thay đổi").first().click();
  await expect(page.getByText("Đã lưu thay đổi.",{exact:true})).toBeVisible(timeout);
  await expect(peer.locator("html")).toHaveAttribute("data-palette","mint",timeout);
  await peer.close();
  const ssr = await page.request.get(origin+"/settings");
  const settingsHtml = await ssr.text();
  check(/data-palette="mint"/.test(settingsHtml) && /data-theme="dark"/.test(settingsHtml),"SSR must match stored palette and scheme");
  await page.reload({waitUntil:"domcontentloaded"});
  await expect(page.locator("html")).toHaveAttribute("data-mascot","hidden");
  await evidence("theme");
  tracker.push("appearance-preview-undo-store");

  if (run==="mobile") {
    await button(page,"Góp ý").click();
    await expect(page.getByRole("dialog",{name:"Góp ý về SportMap"})).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(button(page,"Góp ý")).toBeFocused();
    await button(page,"Góp ý").click();
    const message = "Góp ý từ thành viên " + fixture.tag;
    await page.getByRole("textbox",{name:"Bạn muốn cải thiện điều gì?"}).fill(message);
    await page.setViewportSize({width:390,height:420});
    await expect.poll(async()=>{
      const box=await button(page,"Gửi góp ý").boundingBox();
      return !!box && box.y>=0 && box.y+box.height<=420;
    },{message:"Feedback submit fits the shortened visual viewport"}).toBe(true);
    await page.setViewportSize(profile.viewport);
    await page.locator("input[type=file]").setInputFiles({name:"court.png",mimeType:"image/png",
      buffer:Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAEAAAAAwCAIAAAAuKetIAAAAgklEQVR4nO3XsQmEUAAE0XEQrgBrsgp7MLQIw+vzerAF4YLPiC/eYGGjnT7bSpnESZzESZzESZzESZzESZzEzXdCv3NnhOX4Pn8BiZO46f0Dg0mcxEmcxEmcxEmcxEmcxEmcxEmcxEmcxEmcxEmcxEmcxEmcxEmcxEmcxEmcowv86wLdKgSvqtO8QQAAAABJRU5ErkJggg==","base64")});
    await expect(page.getByAltText("Xem ảnh đã chọn")).toBeVisible(timeout);
    await page.getByText("Thông tin gửi kèm",{exact:true}).click();
    await expect(page.getByText("/settings",{exact:true})).toBeVisible();
    await evidence("gop-y");
    if (scenario==="chromium") {
      const drop = async route => {
        const response=await route.fetch();
        assert.equal(response.status(),200);
        return route.abort("failed");
      };
      await page.route("**/api/feedback",drop);
      await button(page,"Gửi góp ý").click();
      await expect(page.getByText("Chưa xác nhận được góp ý. Thử lại để kiểm tra kết quả gửi.",{exact:true})).toBeVisible(timeout);
      await page.unroute("**/api/feedback",drop);
      await button(page,"Thử lại").click();
    } else await button(page,"Gửi góp ý").click();
    await expect(page.getByText("Đã gửi góp ý. Cảm ơn bạn!",{exact:true})).toBeVisible(timeout);
    const [ticket] = await db`select id from sportmap.v6_feedback where message=${message}`;
    assert.equal((await db`select count(*)::int n from sportmap.v6_feedback where message=${message}`)[0].n,1);
    const imagePath = "/api/feedback/"+ticket.id+"/image";
    assert.equal((await page.request.get(origin+imagePath)).status(),200);
    assert.equal((await foreign.request.get(origin+imagePath)).status(),404);
    await login(operator,accounts.admin,"/admin/feedback");
    await expect(heading(operator,"Hộp góp ý")).toBeVisible(timeout);
    const entry=operator.locator("details.v6-panel").filter({has:operator.locator("summary").filter({hasText:message})});
    await entry.locator(":scope > summary").click();
    await entry.locator("select[name=status]").selectOption("in_progress");
    await entry.locator("input[name=tags]").fill("settings, mint");
    await entry.locator("textarea[name=note]").fill("Ghi chú nội bộ QA");
    await entry.locator("textarea[name=reply]").fill("Bên mình đã nhận và đang xem xét.");
    await entry.getByRole("button",{name:"Lưu thay đổi",exact:true}).click();
    await expect.poll(async ()=>(await db`select revision from sportmap.v6_feedback where id=${ticket.id}`)[0]?.revision).toBe(1);
    await operator.screenshot({path:join(output,label+"-admin.png"),animations:"disabled"});
    await go(page,"/feedback");
    await expect(page.getByText("Bên mình đã nhận và đang xem xét.",{exact:true})).toBeVisible(timeout);
    await expect(page.getByText("Ghi chú nội bộ QA",{exact:true})).toHaveCount(0);
    tracker.push("private-feedback-operator-reply");
    const draftKey="sportmap-v6-feedback";
    await go(page,"/settings");
    await button(page,"Góp ý").click();
    const feedbackDraft="Góp ý chưa gửi từ thành viên QA";
    await page.getByRole("textbox",{name:"Bạn muốn cải thiện điều gì?"}).fill(feedbackDraft);
    await page.keyboard.press("Escape");
    assert.match(await page.evaluate(key=>sessionStorage.getItem(key),draftKey),new RegExp(feedbackDraft));

    const chat = "/games/"+ids.badminton+"/chat";
    await db`insert into sportmap.participations(game_id,player_id,status) values (${ids.badminton},${accounts.player.id},'confirmed')`;
    let rejectedStreams=0;
    let secondFailureAt;
    const refuseStream = route => {
      if (route.request().headers()["x-sportmap-live"] !== "stream") return route.continue();
      rejectedStreams++;
      if (rejectedStreams===2) secondFailureAt=performance.now();
      return route.fulfill({status:503});
    };
    await page.route("**/api/live",refuseStream);
    const periodic = page.waitForResponse(response=>response.url().endsWith("/api/live") && response.ok() &&
      response.request().headers()["x-sportmap-live"] !== "stream",{timeout:35000});
    await go(page,chat);
    await expect(page.locator("[data-live-state=periodic]")).toBeVisible(timeout);
    await expect.poll(()=>rejectedStreams).toBeGreaterThanOrEqual(2);
    assert.equal((await (await periodic).json()).value.access,true);
    const fallbackToSnapshotMs=Math.round(performance.now()-secondFailureAt);
    assert.ok(fallbackToSnapshotMs<6000,`Fallback snapshot took ${fallbackToSnapshotMs} ms after the second failed stream`);
    tracker.push(`live-fallback-first-snapshot-${fallbackToSnapshotMs}ms`);
    await page.unroute("**/api/live",refuseStream);
    await go(page,chat);
    await expect(page.locator("[data-live-state=connected]")).toBeVisible(timeout);
    for (let iteration=0;iteration<5;iteration++) {
      const body = "Cập nhật từ chủ kèo " + iteration;
      await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
      await db`insert into sportmap.game_messages(game_id,sender_id,request_id,body) values (${ids.badminton},${accounts.admin.id},gen_random_uuid(),${body})`;
      const start = performance.now();
      await expect(page.getByText(body,{exact:true})).toBeVisible(timeout);
      liveLatency.push(Math.round(performance.now()-start));
    }
    const draft = page.locator("textarea[name=message]");
    const draftText="Tin nhắn đang soạn";
    const whileTyping="Tin đến khi đang soạn";
    await draft.fill(draftText);
    await db`insert into sportmap.game_messages(game_id,sender_id,request_id,body) values (${ids.badminton},${accounts.admin.id},gen_random_uuid(),${whileTyping})`;
    await expect(button(page,"Có tin nhắn mới")).toBeVisible(timeout);
    await expect(draft).toHaveValue(draftText);
    await expect(page.getByText(whileTyping,{exact:true})).toHaveCount(0);
    await button(page,"Có tin nhắn mới").click();
    await expect(page.getByText(whileTyping,{exact:true})).toBeVisible(timeout);
    await expect(draft).toHaveValue(draftText);
    await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
    tracker.push("live-fallback-and-chat-draft");
    await context.setOffline(true);
    await expect(page.locator("[data-live-state=offline]")).toBeVisible(timeout);
    const missed="Tin nhắn trong lúc mất mạng";
    await db`insert into sportmap.game_messages(game_id,sender_id,request_id,body) values (${ids.badminton},${accounts.admin.id},gen_random_uuid(),${missed})`;
    await context.setOffline(false);
    await expect(page.getByText(missed,{exact:true})).toBeVisible(timeout);
    await db`update sportmap.participations set status='withdrawn' where game_id=${ids.badminton} and player_id=${accounts.player.id}`;
    await expect(page.getByText("Quyền xem cuộc trò chuyện đã thay đổi.",{exact:true})).toBeVisible(timeout);
    await expect(page.getByText(missed,{exact:true})).toHaveCount(0);
    await evidence("chat-revoked");
    tracker.push("live-reconnect-revoke");

    const otherTab = await context.newPage();
    await go(otherTab,"/account");
    await button(otherTab,"Đăng xuất").click();
    await expect(otherTab).toHaveURL(origin+"/",timeout);
    await expect(page).toHaveURL(/\/login\?next=/,timeout);
    await expect.poll(()=>page.evaluate(key=>sessionStorage.getItem(key),draftKey)).toBeNull();
    tracker.push("feedback-draft-erased-on-session-change-outside-launcher");
    await login(otherTab,accounts.legacy,"/account");
    await expect(otherTab).toHaveURL(/\/account$/,timeout);
    await expect(otherTab.locator("html")).toHaveAttribute("data-mascot","visible");
    await expect(otherTab.locator("html")).toHaveAttribute("data-palette","emerald");
    tracker.push("logout-and-account-isolation");
  }
  if (run==="desktop") {
    await checkCreationPlans(page,origin);
    tracker.push("lazy-sport-plans-keep-draft-and-restart-expired-venues");
  }
  await delay(150);
  assert.deepEqual(consoleProblems,[],"Browser JavaScript errors");
  assert.doesNotMatch(fixture.diagnostic(),/Unable to enqueue/,"Live response cancellation must not throw in Worker");
  succeeded = true;
  await writeFile(join(output,label+".json"),JSON.stringify({build,source:fixture.version,runtime:fixtureName,
    browser:scenario,browserVersion:browser.version(),profile:run,artifacts:tracker,liveLatency,contrast},null,2));
  console.log(JSON.stringify({build,label,tracker,liveLatency}));
} catch (error) {
  console.error(fixture.diagnostic());
  await page.screenshot({path:join(output,label+"-failure.png")}).catch(()=>{});
  await operator.screenshot({path:join(output,label+"-operator-failure.png")}).catch(()=>{});
  throw error;
} finally {
  const video=page.video();
  await Promise.all([context.close(),admin.close(),outsider.close()]);
  if (succeeded && video) await copyFile(await video.path(),join(output,label+".webm"));
  await browser.close();
  await fixture.close();
}
