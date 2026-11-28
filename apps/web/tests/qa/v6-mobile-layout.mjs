import assert from "node:assert/strict";
import {mkdir,writeFile} from "node:fs/promises";
import {join,resolve} from "node:path";
import {chromium,devices,expect,webkit} from "@playwright/test";
import {aaVi} from "../../src/i18n/aa-vi.ts";
import {discoveryV2Vi} from "../../src/i18n/discovery-v2-vi.ts";
import {feedbackVi} from "../../src/i18n/feedback-vi.ts";
import {uxV3Vi} from "../../src/i18n/ux-v3-vi.ts";
import {createV6LocalFixture,localBuildId} from "./v6-local-runtime.mjs";

const engine=process.env.SPORTMAP_V6_BROWSER ?? "webkit";
assert.ok(engine==="webkit"||engine==="chromium");
const device=engine==="webkit"?"iPhone 13":"Pixel 7";
const profile={...devices[device],viewport:{width:390,height:844},reducedMotion:"reduce"};
const output=resolve(process.env.SPORTMAP_V6_EVIDENCE_DIR ?? ".local/qa/v6/evidence");
const keyboard={height:355,offsetTop:46,safeBottom:28};
const fixture=await createV6LocalFixture();
let browser;

async function setKeyboard(page,visible) {
  await page.evaluate(state=>{
    const viewport=window.visualViewport;
    if (!viewport) throw new Error("VisualViewport is required for this simulation");
    if (state) {
      Object.defineProperty(viewport,"height",{value:state.height,configurable:true});
      Object.defineProperty(viewport,"offsetTop",{value:state.offsetTop,configurable:true});
      document.documentElement.style.setProperty("--safe-bottom",`${state.safeBottom}px`);
    } else {
      Reflect.deleteProperty(viewport,"height");
      Reflect.deleteProperty(viewport,"offsetTop");
      document.documentElement.style.removeProperty("--safe-bottom");
    }
    viewport.dispatchEvent(new Event("resize"));
  },visible?keyboard:null);
}

async function readLayout(dialog) {
  return dialog.evaluate(element=>{
    const {height,offsetTop}=window.visualViewport;
    const panel=element.getBoundingClientRect();
    const footer=element.querySelector("footer");
    const body=element.querySelector(".filter-dialog-body").getBoundingClientRect();
    const field=document.activeElement.getBoundingClientRect();
    const action=footer.querySelector("button:not(:disabled)");
    const rect=action.getBoundingClientRect();
    const hit=document.elementFromPoint(rect.left+rect.width/2,rect.top+rect.height/2);
    return {viewportTop:offsetTop,viewportBottom:offsetTop+height,
      panelTop:panel.top,panelBottom:panel.bottom,bodyTop:body.top,bodyBottom:body.bottom,
      fieldTop:field.top,fieldBottom:field.bottom,footerBottom:footer.getBoundingClientRect().bottom,
      footerPadding:parseFloat(getComputedStyle(footer).paddingBottom),actionHeight:rect.height,actionHit:action.contains(hit)};
  });
}

function expectKeyboardLayout(layout,name) {
  assert.ok(layout.panelBottom<=layout.viewportBottom+1,`${name} bottom exceeds the visual viewport: ${JSON.stringify(layout)}`);
  assert.ok(layout.panelTop>=layout.viewportTop-1,`${name} top exceeds the visual viewport`);
  assert.ok(layout.footerBottom<=layout.viewportBottom+1,`${name} footer is covered by the keyboard`);
  assert.ok(layout.footerPadding>=keyboard.safeBottom,`${name} footer ignores the bottom safe area`);
  assert.ok(layout.actionHeight>=44&&layout.actionHit,`${name} footer action misses the touch target`);
  assert.ok(Math.min(layout.fieldBottom,layout.bodyBottom)-Math.max(layout.fieldTop,layout.bodyTop)>=43,
    `${name} field is obscured inside the scrollable sheet: ${JSON.stringify(layout)}`);
}

try {
  browser=await (engine==="webkit"?webkit:chromium).launch();
  const context=await browser.newContext({...profile,baseURL:fixture.origin});
  const page=await context.newPage();
  const errors=[];
  context.on("weberror",error=>errors.push(error.error().message));
  await mkdir(output,{recursive:true});
  const prefix=`${fixture.fixtureName}-${engine}-mobile-layout`;
  const capture=label=>page.screenshot({path:join(output,`${prefix}-${label}.png`),scale:"css",animations:"disabled"});
  const button=(root,name)=>root.getByRole("button",{name,exact:true});

  await page.goto("/");
  const mapLauncher=button(page,uxV3Vi.floatingMap);
  await mapLauncher.focus();
  await page.keyboard.press("Enter");
  const map=page.getByRole("dialog",{name:discoveryV2Vi.areaTitle,exact:true});
  await expect(map).toBeVisible();
  const place=map.locator('input[type="search"]');
  await place.focus();
  await setKeyboard(page,true);
  const mapLayout=await readLayout(map);
  expectKeyboardLayout(mapLayout,"Map");
  await capture("map-keyboard-geometry");
  await setKeyboard(page,false);
  const mapClose=button(map,discoveryV2Vi.closeMap);
  await mapClose.focus();
  await page.keyboard.press("Shift+Tab");
  await expect(button(map,aaVi.cancel)).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(mapClose).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(map).toHaveCount(0);
  await expect(mapLauncher).toBeFocused();

  const feedbackLauncher=button(page,feedbackVi.title).first();
  await page.evaluate(()=>{document.documentElement.dataset.mascot="hidden";});
  await feedbackLauncher.focus();
  await page.keyboard.press("Enter");
  const feedback=page.getByRole("dialog",{name:feedbackVi.heading,exact:true});
  const textbox=feedback.getByRole("textbox",{name:feedbackVi.message,exact:true});
  await textbox.fill("Góp ý QA về bố cục khi bàn phím đang mở");
  await setKeyboard(page,true);
  const feedbackLayout=await readLayout(feedback);
  expectKeyboardLayout(feedbackLayout,"Feedback");
  assert.match(await feedback.ariaSnapshot(),/textbox/);
  await capture("feedback-keyboard-geometry");
  await button(feedback,feedbackVi.send).click();
  await expect(feedback.getByRole("status").filter({hasText:feedbackVi.guestSent})).toBeVisible();
  await setKeyboard(page,false);
  await page.keyboard.press("Escape");
  await expect(feedback).toHaveCount(0);
  await expect(feedbackLauncher).toBeFocused();

  await page.evaluate(()=>{document.documentElement.style.fontSize="200%";});
  await expect(page.locator("html")).toHaveCSS("font-size","32px");
  await mapLauncher.focus();
  await page.keyboard.press("Enter");
  await expect(mapClose).toBeFocused();
  await expect(map.getByRole("button",{name:discoveryV2Vi.applyArea,exact:true})).toBeDisabled();
  const [panelOverflow,bodyOverflow]=await map.evaluate(el=>[el,el.querySelector(".filter-dialog-body")].map(node=>node.scrollWidth-node.clientWidth));
  assert.ok(panelOverflow<=1&&bodyOverflow<=1,`Horizontal overflow at 200% text: ${panelOverflow}, ${bodyOverflow}`);
  await page.keyboard.press("Escape");
  await expect(mapLauncher).toBeFocused();
  assert.deepEqual(errors,[],"Browser JavaScript errors");

  const receipt={source:fixture.version,build:await localBuildId(fixture.origin),runtime:fixture.fixtureName,
    browser:engine,browserVersion:browser.version(),device,viewport:profile.viewport,
    scope:"Simulated visual viewport and safe area. Physical OS keyboard, screen reader audio and device gestures are outside this run.",
    checks:["V6-UI03 visual viewport keeps map and feedback sheet controls usable","V6-TH05 keyboard loop, escape return, accessible labels and 200% text","V6-FB06 submit through the map-to-feedback flow with mascot hidden"],
    keyboard,mapLayout,feedbackLayout};
  await writeFile(join(output,`${prefix}.json`),JSON.stringify(receipt,null,2)+"\n");
  console.log(JSON.stringify(receipt));
} finally {
  try {await browser?.close();}
  finally {await fixture.close();}
}
