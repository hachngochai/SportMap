import assert from "node:assert/strict";
import test from "node:test";
import { filterPlaces } from "../src/modules/map/places.ts";
import { gameCalendar } from "../src/modules/games/calendar.ts";
import { distanceKm, radiusRing, scanGames } from "../src/modules/map/search.ts";
import {approximateDevicePoint,selfDeviceLocation} from "../src/modules/map/device-location.ts";
import {deviceSearchCenter,deviceMapPoint} from "../src/modules/map/location-types.ts";
import {constrainMapFocus} from "../src/modules/map/camera.ts";
import {previewCountry} from "../src/modules/map/country.ts";
import {formatGameTime} from "../src/i18n/game-time.ts";
test("card time uses stable translated weekdays, venue timezone and actual duration across midnight",()=>{
  assert.equal(formatGameTime("2026-11-17T16:30:00Z","Asia/Ho_Chi_Minh","vi"),"23:30 Thứ 3, 17/11");
  assert.equal(formatGameTime("2026-11-17T16:30:00Z","Asia/Ho_Chi_Minh","vi",90),"23:30 Thứ 3, 17/11 – 01:00 (18/11)");
});

test("device coordinates are coarsened before use and unusable/outside fixes cannot move the map",()=>{
  const coords={longitude:106.71234567,latitude:10.81234567,accuracy:30};
  assert.deepEqual(approximateDevicePoint(coords,previewCountry.bounds),{lng:106.71,lat:10.81});
  assert.equal(approximateDevicePoint({...coords,longitude:2.35,latitude:48.85},previewCountry.bounds),"outside");
  assert.equal(approximateDevicePoint({...coords,accuracy:30_000},previewCountry.bounds),"imprecise");
  assert.equal(approximateDevicePoint({...coords,latitude:NaN},previewCountry.bounds),"unavailable");
});
test("self fix keeps device coordinates separate; only explicit camera/search projections use map Point shapes",()=>{
 const fix=selfDeviceLocation({longitude:106.71234567,latitude:10.81234567,accuracy:30},previewCountry.bounds,123);
 assert.equal(fix.kind,"device");assert.equal(fix.point,undefined);assert.equal(fix.accuracyMeters,30);
 assert.deepEqual(deviceMapPoint(fix),{lng:106.71234567,lat:10.81234567});assert.deepEqual(deviceSearchCenter(fix),{kind:"search",point:{lng:106.71,lat:10.81}});
});

test("map focus stays inside the Vietnam envelope without losing eastern island views",()=>{
  const bounds=previewCountry.bounds;
  assert.deepEqual(constrainMapFocus({lng:-74,lat:40},bounds),{lng:bounds.west,lat:bounds.north});
  assert.deepEqual(constrainMapFocus({west:-180,south:-85,east:180,north:85},bounds),bounds);
  assert.deepEqual(constrainMapFocus({west:0,south:40,east:10,north:50},bounds),bounds);
  assert.deepEqual(constrainMapFocus({lng:113.8,lat:10.45},bounds),{lng:113.8,lat:10.45});
});

const center = { lng: 106.735, lat: 10.805 };
const now = "2026-11-05T12:00:00.000Z";
const upcoming = "2026-11-05T13:00:00.000Z";
const makeGame = (id, point, overrides = {}) => ({
  id,
  sportId: "badminton",
  venue: { point },
  startsAt: upcoming,
  openSlots: 1,
  level: "intermediate",
  ...overrides,
});

test("radius includes the boundary and excludes a venue farther away", () => {
  const [edgeLng, edgeLat] = radiusRing(center, 3)[0];
  const edge = { lng: edgeLng, lat: edgeLat };
  const outside = { lng: edgeLng, lat: edgeLat + 0.0001 };
  const area = { mode: "radius", center, radiusKm: 3 };

  assert(Math.abs(distanceKm(center, edge) - 3) < 1e-9);
  const results = scanGames([makeGame("outside", outside), makeGame("edge", edge), makeGame("center", center)], area, {}, now);
  assert.deepEqual(results.map(({ game }) => game.id), ["center", "edge"]);
});

test("preview circle is closed and every vertex is the requested distance from the pin", () => {
  const ring = radiusRing(center, 10);
  assert.deepEqual(ring[0], ring.at(-1));
  for (const [lng, lat] of ring) {
    assert(Math.abs(distanceKm(center, { lng, lat }) - 10) < 1e-9);
  }
});

test("viewport scans include the boundary, support world wrap, and return chronological results", () => {
  const area = { mode: "bounds", bounds: { west: 170, east: -170, south: -10, north: 10 } };
  const games = [
    makeGame("later", { lng: -179, lat: 0 }, { startsAt: "2026-11-05T14:00:00.000Z" }),
    makeGame("edge", { lng: 170, lat: 10 }),
    makeGame("outside", { lng: 169.9, lat: 0 }),
  ];
  assert.deepEqual(scanGames(games, area, {}, now).map(({ game }) => game.id), ["edge", "later"]);
});

test("only upcoming games with open spots matching sport, level and time are shown", () => {
  const area = { mode: "radius", center, radiusKm: 1 };
  const games = [
    makeGame("full", center, { openSlots: 0 }),
    makeGame("past", center, { startsAt: "2026-11-05T11:59:00.000Z" }),
    makeGame("other-sport", center, { sportId: "pickleball" }),
    makeGame("intermediate", center),
    makeGame("all-levels", center, { level: "all",startsAt:"2026-11-05T12:59:59.999Z" }),
    makeGame("beginner", center, { level: "beginner",startsAt:"2026-11-05T12:59:59.999Z" }),
    makeGame("end-boundary", center, { level: "beginner",startsAt:upcoming }),
    makeGame("outside-time", center, { level: "beginner", startsAt: "2026-11-05T14:00:00.000Z" }),
  ];
  const filters = { sportId: "badminton", level: "beginner", endsAt: upcoming };
  assert.deepEqual(scanGames(games, area, filters, now).map(({ game }) => game.id), ["all-levels", "beginner"]);
});

test("place search matches Vietnamese names with or without accents and ignores empty searches", () => {
  const places = [
    { id: "a", label: "Sân Bình Thạnh · TP. Hồ Chí Minh", point: center },
    { id: "b", label: "Nhà thi đấu Đà Nẵng", point: center },
  ];
  assert.deepEqual(filterPlaces(places,"binh thanh").map(place=>place.id),["a"]);
  assert.deepEqual(filterPlaces(places,"ĐÀ NẴNG").map(place=>place.id),["b"]);
  assert.deepEqual(filterPlaces(places,"  "),[]);
  assert.deepEqual(filterPlaces(places,"khong co"),[]);
});

test("calendar keeps Vietnamese text, UTC times and prevents injected calendar properties", () => {
  const game = {
    title: "Cầu lông; giao lưu,\r\nATTENDEE:không được chèn",
    venue: "Sân cầu lông " + "Bình Thạnh ".repeat(12),
    city: "TP. Hồ Chí Minh",
    starts_at: "2026-11-06T20:00:00+07:00",
    state: "open",
    schedule_revision: 2,
  };
  const calendar=gameCalendar("game-safe",game,new Date(now));
  assert.match(calendar,/DTSTART:20261106T130000Z\r\n/);
  assert.match(calendar,/UID:game-safe@sportmap\r\n/);
  assert.ok(!calendar.includes("\r\nATTENDEE:"));
  assert.ok(calendar.includes("Cầu lông\\; giao lưu\\,\\nATTENDEE"));
  for (const line of calendar.split("\r\n")) assert.ok(Buffer.byteLength(line,"utf8")<=75);
  const canceled=gameCalendar("game-safe",{...game,state:"cancelled"},new Date(now));
  assert.match(canceled,/SEQUENCE:3\r\n/);
  assert.match(canceled,/STATUS:CANCELLED\r\n/);
});
