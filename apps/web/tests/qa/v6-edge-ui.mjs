import assert from "node:assert/strict";
import {expect} from "@playwright/test";
import {checkSearchSemantics} from "../fixtures/v5-search-semantics-browser.mjs";
import {v6Vi} from "../../src/i18n/v6-vi.ts";
import {discoveryV2Vi} from "../../src/i18n/discovery-v2-vi.ts";
import {uxV4Vi} from "../../src/i18n/ux-v4-vi.ts";
import {vi} from "../../src/i18n/vi.ts";
import {aaVi} from "../../src/i18n/aa-vi.ts";
import {accountVi} from "../../src/i18n/account-vi.ts";

const button=(page,name)=>page.getByRole("button",{name,exact:true});
const heading=(page,name)=>page.getByRole("heading",{name,exact:true});
async function navigate(page,path) {
  await page.mouse.move(0,0);
  await page.goto(path,{waitUntil:"load"});
}
async function returnToDiscovery(page) {
  await page.getByRole("banner").getByRole("link",{name:accountVi.home,exact:true}).click();
  await expect(page).toHaveURL(url=>url.pathname==="/");
}
async function checkViewport(page) {
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
  assert.ok(overflow<=1,`Unexpected horizontal overflow: ${overflow} CSS px`);
}
async function saveAppearance(page,scheme,palette, motion="system") {
  if (new URL(page.url()).pathname!=="/settings") await navigate(page,"/settings");
  await page.locator("select[name=palette]").selectOption(palette);
  await page.locator(`input[name=theme][value=${scheme}]`).check();
  await page.locator("select[name=motion]").selectOption(motion);
  const save=button(page,v6Vi.save).first();
  await save.click();
  await expect(page.getByText(v6Vi.saved,{exact:true})).toBeVisible();
  await expect(save).toBeEnabled();
}

export async function checkSmallLayout({page,fixture,signIn,screenshot}) {
  const title="Buổi cầu lông cuối tuần dành cho những người mới tập muốn thử đánh đôi và làm quen cách đổi sân cùng nhóm";
  await fixture.db`update sportmap.games set title_vi=${title} where id=${fixture.ids.badminton}`;
  await page.setViewportSize({width:320,height:760});
  await page.addInitScript(()=>{
    const enlarge=()=>{document.documentElement.style.fontSize="125%";};
    if (document.documentElement) enlarge();
    else document.addEventListener("DOMContentLoaded",enlarge,{once:true});
  });
  await signIn(page,fixture.accounts.legacy);
  await saveAppearance(page,"dark","forest");
  await checkSearchSemantics({
    page,
    async navigate(tab,path) {
      assert.equal(path,"/");
      await returnToDiscovery(tab);
      await expect(tab.locator("html")).toHaveCSS("font-size","20px");
      const gameTitle=tab.locator("#game-card-"+fixture.ids.badminton).getByRole("heading",{name:title,exact:true});
      await expect(gameTitle).toBeVisible();
      await checkViewport(tab);
      await gameTitle.scrollIntoViewIfNeeded();
      await expect(gameTitle).toBeInViewport();
      await screenshot("long-title",tab);
    },
    press:locator=>locator.click(),
    screenshot,
  });
  await button(page,discoveryV2Vi.more).click();
  await page.getByRole("checkbox",{name:vi.soloFilter,exact:true}).check();
  await button(page,discoveryV2Vi.applyMore).click();
  const applied=page.locator(".discovery-active-chips .applied-filter");
  await expect.poll(()=>applied.count()).toBeGreaterThanOrEqual(4);
  await checkViewport(page);

  const search=page.getByRole("combobox",{name:uxV4Vi.search,exact:true});
  const query="Từ khóa QA không có kết quả 58921";
  const routePattern="**/api/discovery/games";
  const release=Promise.withResolvers();
  const handler=async route=>{
    if (route.request().postDataJSON()?.query!==query) return route.continue();
    await release.promise;
    await route.fulfill({status:503,json:{error:"unavailable"}});
  };
  await page.route(routePattern,handler);
  try {
    await search.fill(query);
    const sent=page.waitForRequest(request=>new URL(request.url()).pathname==="/api/discovery/games"&&request.postDataJSON()?.query===query);
    await search.press("Enter");
    await sent;
    await expect(page.locator(".discovery-results")).toHaveAttribute("aria-busy","true");
    const refresh=page.locator(".discovery-results .refresh-button");
    const during=await refresh.boundingBox();
    await expect(refresh).toBeDisabled();
    release.resolve();
    const failure=page.getByRole("alert").filter({hasText:vi.discoveryUnavailable});
    await expect(failure).toBeVisible();
    assert.deepEqual(await refresh.boundingBox(),during,"A late search response keeps the refresh target in place");
    await checkViewport(page);
    await failure.scrollIntoViewIfNeeded();
    await expect(failure).toBeInViewport();
    await screenshot("search-error");
  } finally {
    release.resolve();
    await page.unroute(routePattern,handler);
  }
  await button(page,vi.retry).click();
  await expect(heading(page,aaVi.empty)).toBeVisible();
  await checkViewport(page);
  return ["long-title-320px-125-percent","Vietnamese-IME-late-suggestion-and-back","many-applied-filters","loading-error-retry-empty-with-stable-controls"];
}

export async function checkReducedEffects({page,fixture,signIn,screenshot}) {
  await signIn(page,fixture.accounts.legacy);
  await page.emulateMedia({reducedMotion:"no-preference"});
  await saveAppearance(page,"dark","mint");
  const header=page.locator(".site-header");
  await expect(header).toHaveCSS("backdrop-filter","blur(8px)");
  await page.emulateMedia({reducedMotion:"reduce"});
  await expect(header).toHaveCSS("backdrop-filter","none");
  await expect(header).toHaveCSS("background-color","rgb(29, 48, 40)");
  await page.emulateMedia({reducedMotion:"no-preference"});
  await saveAppearance(page,"dark","mint","off");
  await returnToDiscovery(page);
  await expect(page.locator("html")).toHaveAttribute("data-motion","off");
  await expect(header).toHaveCSS("backdrop-filter","none");
  await expect(header).toHaveCSS("background-color","rgb(29, 48, 40)");
  await button(page,"Bản đồ").click();
  const map=page.getByRole("dialog",{name:discoveryV2Vi.areaTitle,exact:true});
  await expect(map).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(button(page,"Bản đồ")).toBeFocused();
  await button(page,"Góp ý").first().click();
  await expect(page.getByRole("dialog",{name:"Góp ý về SportMap",exact:true})).toBeVisible();
  await screenshot("opaque-mint-dialog");
  return ["supported-backdrop-and-reduced-motion-surface","decorations-off-keeps-map-focus-and-feedback"];
}

export async function checkCompanionLifecycle({page,fixture,signIn,screenshot}) {
  await page.addInitScript(()=>Object.defineProperty(document,"visibilityState",{value:"hidden",configurable:true}));
  await page.setViewportSize({width:390,height:440});
  await page.emulateMedia({reducedMotion:"no-preference"});
  const requested=Promise.withResolvers();
  const release=Promise.withResolvers();
  let requestCount=0;
  const pattern="**/v6/companion.webp";
  const holdAsset=async route=>{
    requestCount++;
    requested.resolve();
    await release.promise;
    try { await route.continue(); }
    catch (error) {
      if (!error.message.includes("Route is already handled")) throw error;
    }
  };
  await page.route(pattern,holdAsset);
  try {
    await signIn(page,fixture.accounts.deferred);
    const companion=page.locator(".v6-companion");
    const layoutSize=()=>companion.evaluate(el=>({width:el.offsetWidth,height:el.offsetHeight}));
    await expect(companion).toHaveAttribute("data-running","false");
    await expect(companion.locator("svg")).toBeVisible();
    assert.equal(requestCount,0,"The hidden tab starts with the icon and makes no companion image request");
    await page.evaluate(()=>{
      Object.defineProperty(document,"visibilityState",{value:"visible",configurable:true});
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await expect(companion.locator("img")).toBeVisible();
    await requested.promise;
    const size=await layoutSize();
    assert.equal(await companion.locator("img").evaluate(img=>img.complete),false);
    await page.getByRole("textbox",{name:v6Vi.onboarding.name,exact:true}).fill("Người thử mạng chậm");
    await page.locator('input[name="sports"][value="badminton"]').check();
    await button(page,v6Vi.onboarding.next).click();
    await expect(heading(page,v6Vi.onboarding.steps[1])).toBeVisible();
    assert.deepEqual(await layoutSize(),size,"The animated artwork reserves the same layout box");
    await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
    await expect(companion).toHaveAttribute("data-running","false");
    await expect(companion).toHaveCSS("animation-play-state","paused");
    release.resolve();
    await companion.scrollIntoViewIfNeeded();
    await expect(companion).toHaveAttribute("data-running","true");
    await expect.poll(()=>companion.locator("img").evaluate(img=>img.complete&&img.naturalWidth>0)).toBe(true);
    await expect(companion).toHaveCSS("animation-iteration-count","1");
    await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent("pagehide")));
    await expect(companion).toHaveAttribute("data-running","false");
    await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent("pageshow")));
    await expect(companion).toHaveAttribute("data-running","true");
    assert.equal(requestCount,1);
    await screenshot("companion-resumed");
  } finally {
    release.resolve();
    await page.unroute(pattern,holdAsset);
  }
  return ["background-tab-zero-image-requests","held-image-does-not-block-onboarding","offscreen-and-pagehide-pause","resume-reuses-one-image-finite-animation"];
}
