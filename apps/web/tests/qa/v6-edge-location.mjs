import assert from "node:assert/strict";
import {expect} from "@playwright/test";
import {v6Vi} from "../../src/i18n/v6-vi.ts";
import {deviceLocationVi} from "../../src/i18n/device-location-vi.ts";
import {discoveryV2Vi} from "../../src/i18n/discovery-v2-vi.ts";
import {radarVi} from "../../src/i18n/radar-vi.ts";
import {sessionVi} from "../../src/i18n/session-vi.ts";
import {playCell} from "../../src/modules/players/play-area.ts";

const copy=v6Vi.onboarding;

export async function checkLocationPermission({page,fixture,signIn,screenshot}) {
  await page.addInitScript(()=>{
    const permission = {state:"prompt",onchange:null};
    const geo={calls:0,mode:"timeout",late:null};
    const position={coords:{latitude:10.81234567,longitude:106.71234567,accuracy:35},timestamp:Date.now()};
    const query=navigator.permissions.query.bind(navigator.permissions);
    navigator.permissions.query=descriptor=>descriptor.name==="geolocation"?Promise.resolve(permission):query(descriptor);
    navigator.geolocation.getCurrentPosition=success=>{
      geo.calls++;
      if (geo.mode==="timeout") geo.late=()=>success(position);
      else queueMicrotask(()=>success(position));
    };
    window.qaLocation={geo,permission,next(state,mode){geo.mode=mode;permission.state=state;permission.onchange?.();}};
  });
  const requests=[];
  page.on("request",request=>{
    if (new URL(request.url()).pathname==="/api/discovery/play-area"&&request.method()==="POST") requests.push(request.postData());
  });
  await signIn(page,fixture.accounts.player);
  await page.getByRole("textbox",{name:copy.name,exact:true}).fill("Bình QA");
  await page.locator('input[name="sports"][value="badminton"]').check();
  await page.getByRole("button",{name:copy.next,exact:true}).click();
  await expect(page.getByRole("heading",{name:copy.steps[1],exact:true})).toBeVisible();
  const locate=page.getByRole("button",{name:copy.gps,exact:true});
  const unavailable=page.getByText(copy.gpsUnavailable,{exact:true});
  assert.equal(await page.evaluate(()=>window.qaLocation.geo.calls),0,"Opening onboarding does not request fresh location");

  await page.evaluate(()=>window.qaLocation.next("denied","timeout"));
  await locate.click();
  await expect(unavailable).toBeVisible();
  assert.equal(await page.evaluate(()=>window.qaLocation.geo.calls),0,"A denied permission does not call the native API");
  assert.deepEqual(requests,[]);
  await page.evaluate(()=>window.qaLocation.next("prompt","timeout"));
  await locate.click();
  await expect(page.getByRole("button",{name:copy.gpsWorking,exact:true})).toBeDisabled();
  await expect(unavailable).toBeVisible({timeout:17000});
  await page.evaluate(()=>window.qaLocation.geo.late());
  await expect(locate).toBeEnabled();
  assert.deepEqual(requests,[],"A timeout discards the delayed position");

  await page.evaluate(()=>window.qaLocation.next("granted","position"));
  await locate.click();
  const suggestion=page.getByRole("button",{name:/^Chọn .*Hồ Chí Minh$/u});
  await expect(suggestion).toBeVisible({timeout:8000});
  assert.equal(requests.length,1);
  assert.match(JSON.parse(requests[0]),/^v1:-?\d+:-?\d+$/);
  assert.doesNotMatch(requests[0],/10\.81234567|106\.71234567/);
  await page.evaluate(()=>window.qaLocation.next("denied","position"));
  await expect(suggestion).toHaveCount(0);
  await expect(unavailable).toBeVisible();

  await page.locator('select[name="city"]').selectOption("ha-noi");
  await screenshot("manual-after-revocation");
  await page.getByRole("button",{name:copy.next,exact:true}).click();
  await expect(page.getByRole("heading",{name:copy.steps[2],exact:true})).toBeVisible();
  await page.getByRole("button",{name:copy.skipStep,exact:true}).click();
  await expect(page).toHaveURL(/\/account\??$/,{timeout:12000});
  const [profile]=await fixture.db`select city_id,play_cell,visible from sportmap.player_profiles where user_id=${fixture.accounts.player.id}`;
  assert.deepEqual({...profile},{city_id:"ha-noi",play_cell:null,visible:false});
  return ["fresh-permission-no-automatic-gps","denied-and-timeout-late-position-discarded","granted-coarse-request-and-revocation","manual-province-saved-without-play-cell"];
}

export async function checkTravelAndRadar({browser,page,context,fixture,signIn,screenshot}) {
  const {db,accounts,origin}=fixture;
  const city="ho-chi-minh-city";
  const cell=playCell({lat:10.81,lng:106.71});
  const [previous]=await db`select city_id,play_cell,visible from sportmap.player_profiles where user_id=${accounts.legacy.id}`;
  const visibleProfile=async user=>db.begin(async tx=>{
    await tx`select set_config('request.jwt.claim.sub',${user.id},true)`;
    const [saved]=await tx`select public.sportmap_save_discovery_profile_v5(${city},'profile','weekend','practice',
      array['badminton'],'','Vùng chơi QA','','{}',${cell},'{}','{}',null) as status`;
    assert.equal(saved.status,"saved");
  });
  try {
    await db`update sportmap.cities set ready_radar_enabled=true where id=${city}`;
    await db`update sportmap.countries set player_discovery_enabled=true where code='VN'`;
    await visibleProfile(accounts.legacy);
    await visibleProfile(accounts.other);
    await signIn(page,accounts.legacy);
    await page.goto("/players");
    await page.getByText(sessionVi.radarOptional,{exact:true}).click();
    const radar=page.getByRole("region",{name:radarVi.title,exact:true});
    await radar.getByRole("button",{name:radarVi.start,exact:true}).click();
    await expect(radar.getByText(new RegExp(radarVi.active,"u"))).toBeVisible();

    await context.grantPermissions(["geolocation"],{origin});
    await context.setGeolocation({latitude:21.0298137,longitude:105.8401276,accuracy:37});
    await page.goto("/");
    await expect(page.getByRole("heading",{name:v6Vi.recommendations.heading,exact:true})).toBeVisible();
    await page.getByRole("button",{name:"Bản đồ",exact:true}).click();
    const map=page.getByRole("dialog",{name:discoveryV2Vi.areaTitle,exact:true});
    const apply=map.getByRole("button",{name:discoveryV2Vi.applyArea,exact:true});
    await expect(apply).toBeDisabled();
    await map.getByRole("button",{name:deviceLocationVi.locate,exact:true}).click();
    await expect(map.getByText(deviceLocationVi.statuses.located,{exact:true})).toBeVisible();
    await expect(apply).toBeDisabled();
    await map.getByRole("button",{name:deviceLocationVi.searchHere,exact:true}).click();
    await apply.click();
    await expect(map).toHaveCount(0);
    const selected=await page.evaluate(()=>window.history.state.sportmapDiscovery.query.area);
    assert.deepEqual(selected,{mode:"radius",center:{lat:21.03,lng:105.84},radiusKm:3});
    assert.doesNotMatch(page.url(),/21\.0298137|105\.8401276/);
    const [profile]=await db`select p.city_id,p.play_cell,r.active from sportmap.player_profiles p
      join sportmap.ready_radar r on r.user_id=p.user_id where p.user_id=${accounts.legacy.id}`;
    assert.deepEqual({...profile},{city_id:city,play_cell:cell,active:true});
    await screenshot("travel-search");

    await db`update sportmap.ready_radar set expires_at=clock_timestamp()+interval '6 seconds' where user_id=${accounts.legacy.id}`;
    await page.goto("/players");
    await page.getByText(sessionVi.radarOptional,{exact:true}).click();
    await expect(radar.getByText(new RegExp(radarVi.active,"u"))).toBeVisible();
    await page.evaluate(()=>Object.defineProperty(document,"visibilityState",{value:"hidden",configurable:true}));
    await expect.poll(async()=>{
      const [result]=await db`select expires_at < clock_timestamp() as expired from sportmap.ready_radar where user_id=${accounts.legacy.id}`;
      return result.expired;
    },{timeout:9000}).toBe(true);
    await page.evaluate(()=>{
      Object.defineProperty(document,"visibilityState",{value:"visible",configurable:true});
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await expect(radar.getByRole("button",{name:radarVi.start,exact:true})).toBeVisible();
    await expect(radar.getByRole("button",{name:radarVi.scan,exact:true})).toHaveCount(0);

    const peer=await browser.newContext({baseURL:origin});
    try {
      const other=await peer.newPage();
      await signIn(other,accounts.other);
      await other.goto("/players");
      await other.getByText(sessionVi.radarOptional,{exact:true}).click();
      await expect(other.getByRole("button",{name:radarVi.start,exact:true})).toBeVisible();
      const rows=await db`select user_id from sportmap.ready_radar where user_id=${accounts.other.id}`;
      assert.equal(rows.length,0,"Signing in and browsing does not opt in to readiness");
    } finally {await peer.close();}
  } finally {
    await db`delete from sportmap.ready_radar where user_id=${accounts.legacy.id}`;
    await db`update sportmap.player_profiles set city_id=${previous.city_id},play_cell=${previous.play_cell},visible=${previous.visible}
      where user_id=${accounts.legacy.id}`;
  }
  return ["GPS-apply-changes-only-travel-search","saved-area-and-radar-stay-owned","expired-radar-clears-on-resume","second-account-online-without-readiness"];
}
