import assert from "node:assert/strict";
import {expect} from "@playwright/test";
import {deviceLocationVi} from "../../src/i18n/device-location-vi.ts";
import {discoveryV2Vi} from "../../src/i18n/discovery-v2-vi.ts";
import {v6Vi} from "../../src/i18n/v6-vi.ts";

const button=(page,name)=>page.getByRole("button",{name,exact:true});
const routes=["/","/players","/my-games","/notifications","/account","/settings"];

async function go(page,path) {
  await page.mouse.move(0,0);
  await page.goto(path,{waitUntil:"load"});
}

export async function checkThemeSurfaces({page,fixture,signIn,screenshot}) {
  await signIn(page,fixture.accounts.legacy);
  const themeChecks=[];
  for (const palette of Object.keys(v6Vi.palettes)) {
    for (const scheme of ["light","dark"]) {
      await go(page,"/settings");
      await page.locator("select[name=palette]").selectOption(palette);
      await page.locator(`input[name=theme][value=${scheme}]`).check();
      const save=button(page,v6Vi.save).first();
      await save.click();
      await expect(page.getByText(v6Vi.saved,{exact:true})).toBeVisible();
      await expect(save).toBeEnabled();
      for (const path of routes) {
        await go(page,path);
        await expect(page.locator("html")).toHaveAttribute("data-palette",palette);
        await expect(page.locator("html")).toHaveAttribute("data-theme",scheme);
        await expect(page.locator("main h1").first()).toBeVisible();
        const logoContrast=await page.locator(".brand-mark").evaluate(mark=>{
          const style=getComputedStyle(mark);
          const luminance=value=>{
            const channels=value.match(/\d+(?:\.\d+)?/g).slice(0,3).map(Number);
            return channels.reduce((total,byte,i)=>{
              const channel=byte/255;
              return total+[.2126,.7152,.0722][i]*(channel<=.04045?channel/12.92:((channel+.055)/1.055)**2.4);
            },.05);
          };
          const a=luminance(style.color),b=luminance(style.backgroundColor);
          return Math.max(a,b)/Math.min(a,b);
        });
        assert.ok(logoContrast>=3,`${palette} ${scheme} ${path}: brand icon contrast ${logoContrast}`);
        if (path!=="/") continue;
        await button(page,"Bản đồ").focus();
        await page.keyboard.press("Enter");
        const map=page.getByRole("dialog",{name:discoveryV2Vi.areaTitle,exact:true});
        await expect(map).toBeVisible();
        const canvas=map.locator(".area-map-canvas");
        await expect(canvas).toHaveAttribute("aria-busy","false",{timeout:22000});
        await expect(canvas.getByRole("alert")).toHaveCount(0);
        await expect(canvas.getByRole("button",{name:"Sân mẫu Thảo Điền",exact:true})).toBeVisible();
        await expect(map.getByRole("button",{name:deviceLocationVi.locate,exact:true})).toBeEnabled();
        await expect(map.getByRole("button",{name:discoveryV2Vi.applyArea,exact:true})).toBeDisabled();
        await expect(map.getByRole("button",{name:"3 km",exact:true})).toHaveAttribute("aria-pressed","true");
        await map.locator(".map-privacy-help summary").click();
        const legend=map.getByRole("list",{name:deviceLocationVi.legend,exact:true});
        const labels=[deviceLocationVi.selfMarker,deviceLocationVi.searchMarker,deviceLocationVi.venueMarker,deviceLocationVi.clusterMarker];
        const items=legend.getByRole("listitem");
        await expect(items).toHaveCount(labels.length);
        for (const label of labels) {
          await expect(items.filter({hasText:label})).toBeVisible();
        }
        const snapshot=await legend.ariaSnapshot();
        const accessibleItems=snapshot.split("\n").slice(1).map(line=>line.trim());
        assert.deepEqual(accessibleItems,labels.map(label=>`- listitem: ${label}`));
        if (palette==="mint"&&scheme==="dark") await screenshot("mint-dark-map");
        await page.keyboard.press("Escape");
        await expect(button(page,"Bản đồ")).toBeFocused();
      }
      themeChecks.push(`${palette}-${scheme}: ${routes.length} routes, loaded map, venue pin, controls and four marker labels`);
    }
  }
  await screenshot("mint-dark-settings");
  return themeChecks;
}
