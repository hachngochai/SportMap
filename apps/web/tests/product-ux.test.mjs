import test from "node:test";
import assert from "node:assert/strict";
import {dashboardGroups} from "../src/modules/games/dashboard-groups.ts";
import {activeOfferTargets} from "../src/modules/notifications/offer-targets.ts";
import {signInDestination} from "../src/modules/auth/destination.ts";
test("AA owner/public routes preserve bounded context and reject arbitrary returns or control suffixes",()=>{
 const id="12345678-1234-1234-1234-123456789abc";
 for(const path of ["/account/edit","/account/edit?from=players","/account?from=players",`/players/${id}`,"/account/edit?from=players&returnTo=%2Fplayers%3Fsport%3Dbadminton&section=sports"])assert.equal(signInDestination(path),path);
 for(const path of ["/account/edit\n",`/players/${id}\n`,"/account/edit?returnTo=https://evil.test","/account/edit?returnTo=%2Faccount%2Fedit","/account/edit?from=players&from=players","/account/edit?section=secret"])assert.equal(signInDestination(path),"/my-games");
});

test("offer login destinations preserve only bounded internal card anchors", () => {
  for (const path of ["/my-games#slot-sample-venue", "/my-games#pair-12345678-1234-1234-1234-123456789abc", "/my-games#action-heading"]) assert.equal(signInDestination(path), path);
  for (const path of ["//evil.test/#slot-a", "/my-games#slot-a\n", "/my-games#slot-a?next=//evil", "/my-games#pair-unknown", "/my-games#slot-<script>"]) assert.equal(signInDestination(path), "/my-games");
});

test("notice deadlines target only the current viewer's actionable single or pair offer", () => {
  const now = Date.parse("2026-11-09T12:00:00Z");
  const offer = (game_id, expires_at = "2026-11-09T12:15:00Z") => ({ game_id, expires_at, time_zone: "Asia/Ho_Chi_Minh" });
  const pair = (game, overrides = {}) => ({
    ...offer(game), id: game + "-pair", role: "partner", status: "offered", confirmed_offer: false, ...overrides,
  });
  const targets = activeOfferTargets(
    [offer("solo"), offer("expired", "2026-11-09T12:00:00Z")],
    [pair("doubles"), pair("host", { role: "host" }), pair("accepted", { confirmed_offer: true }), pair("queued", { status: "queued" })],
    now,
  );
  assert.deepEqual([...targets.keys()], ["solo", "doubles"]);
  assert.equal(targets.get("solo").anchor, "slot-solo");
  assert.equal(targets.get("doubles").anchor, "pair-doubles-pair");
  assert.equal(targets.get("doubles").expiresAt, "2026-11-09T12:15:00Z");
});
test("my games prioritizes actionable future slots and leaves past records in history",()=>{
 const now=Date.parse("2026-11-07T08:00:00Z"),future="2026-11-07T12:00:00Z",past="2026-11-06T12:00:00Z";
 const rows=[{id:"wait",status:"waitlisted",starts_at:future},{id:"offer",status:"offered",starts_at:future},{id:"pending",status:"pending",starts_at:future},{id:"old",status:"needs_reconfirmation",starts_at:past},{id:"cancel",status:"cancelled",starts_at:future}];
 const result=dashboardGroups(rows,now);
 assert.deepEqual(result.action.map(r=>r.id),["offer"]);
 assert.deepEqual(result.upcoming.map(r=>r.id),["wait","pending"]);
 assert.deepEqual(result.history.map(r=>r.id),["old","cancel"]);
 assert.equal(new Set(Object.values(result).flat().map(r=>r.id)).size,rows.length);
});

test("notice navigation preserves each stream independently and rejects malformed bigint cursors",async()=>{
 const {noticeCursor,noticePagePath}=await import("../src/modules/notifications/pagination.ts");
 assert.equal(noticeCursor("9223372036854775807"),"9223372036854775807");
 for(const input of ["0","-1","01","1e3","9223372036854775808",["1","2"],undefined]) assert.equal(noticeCursor(input),null);
 assert.equal(noticePagePath({game:"51",update:"102"}),"/notifications?game_before=51&update_before=102");
 assert.equal(noticePagePath({game:null,update:"102"}),"/notifications?update_before=102");
 assert.equal(noticePagePath({game:null,update:null}),"/notifications");
});

test("sign in returns to bounded notice history without allowing arbitrary redirect parameters",async()=>{
 const {signInDestination}=await import("../src/modules/auth/destination.ts");
 for(const input of ["/notifications?game_before=51","/notifications?game_before=51&update_before=102"]) assert.equal(signInDestination(input),input);
 for(const input of ["/notifications?next=https://evil.test","//evil.test/notifications?game_before=1","/notifications?game_before=0","/notifications?game_before=9223372036854775808","/notifications?game_before=1&game_before=2"]) assert.equal(signInDestination(input),"/my-games");
});
