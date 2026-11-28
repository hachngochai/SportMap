import test from "node:test";
import assert from "node:assert/strict";
import { intentDestination } from "../src/modules/matching/destination.ts";
import { playerSearchPath, signInDestination } from "../src/modules/auth/destination.ts";
import { currentSection, gameNavigationSource } from "../src/app/navigation.ts";
test("intent redirects preserve the opponent purpose and football filter", () => {
  assert.equal(intentDestination("/intents?purpose=opponent&sport=football", "saved"), "/intents?sport=football&purpose=opponent&saved=1");
});

test("intent mutations preserve supported filters, cursor and save status", () => {
  assert.equal(intentDestination("/intents?city=ho-chi-minh&sport=badminton&purpose=regular&mine=1&before=12345678-abcd-1234-abcd-123456789abc", "saved"), "/intents?city=ho-chi-minh&sport=badminton&purpose=regular&mine=1&before=12345678-abcd-1234-abcd-123456789abc&saved=1");
});
test("intent mutation destinations reject external paths and strip unsupported input", () => {
  for (const path of ["https://evil.test/intents", "//evil.test/intents", "/intents-other?city=hanoi", null]) assert.equal(intentDestination(path,"error"), "/intents?error=1");
  assert.equal(intentDestination("/intents?city=../private&sport=badminton&next=https://evil.test&purpose=team&saved=1"), "/intents?sport=badminton");
});

test("navigation maps nested pages to their section and ignores invalid sources", () => {
  assert.equal(currentSection("/games/game-id"), "explore");
  assert.equal(currentSection("/games/game-id", "activity"), "activity");
  assert.equal(currentSection("/games/game-id", "inbox"), "inbox");
  assert.equal(currentSection("/players/profile", "players"), "players");
  assert.equal(currentSection("/players/profile"), "account");
  assert.equal(currentSection("/players/chat/player-id", "inbox"), "inbox");
  assert.equal(currentSection("/intents"), "players");
  for (const value of ["__proto__", "/notifications", "https://other.test", ["inbox"], "account"]) {
    assert.equal(gameNavigationSource(value), undefined);
  }
});

test("OTP return accepts known navigation contexts only on matching internal routes", () => {
  for (const path of ["/games/game-id/join", "/games/game-id/join?from=inbox", "/games/game-id/cover", "/games/game-id/contact", "/games/game-id/contact?from=inbox", "/players/profile?from=players"]) {
    assert.equal(signInDestination(path), path);
  }
  for (const path of ["//example.test/games/game-id?from=inbox", "/games/game-id/join?from=//outside.test",
    "/games/game-id/join?from=inbox&next=//outside.test", "/games/game-id/join?from=inbox&from=activity",
    "/players/profile?from=inbox", "/games/game-id/contact?next=https://outside.test", "/games/game-id/contact/../../account", "/games/game-id/join?from=inbox\n"]) {
    assert.equal(signInDestination(path), "/my-games");
  }
});

test("the player radar carries only a valid sport across login", () => {
  assert.equal(playerSearchPath("badminton"), "/players?sport=badminton");
  assert.equal(signInDestination("/players?sport=badminton"), "/players?sport=badminton");
  for (const value of ["basketball&lat=10.5", "billiards\n", ["tennis"], "x".repeat(65)]) {
    assert.equal(playerSearchPath(value), "/players");
  }
  for (const path of ["/players?sport=football&cell=v1:123:456", "/players?sport=//outside.test"]) {
    assert.equal(signInDestination(path), "/my-games");
  }
});

test("auth round trips preserve swimming information and the exact participation review", () => {
  for (const path of ["/intents?sport=swimming&purpose=open-water-info", "/intents?sport=swimming&purpose=learn-swimming",
    "/games/game-id/join?group=reconfirm", "/games/game-id/join?group=change", "/games/game-id/join?review=1",
    "/my-games#activity-action"]) {
    assert.equal(signInDestination(path), path);
  }
  for (const path of ["/games/game-id/join?group=//external.test", "/games/game-id/join?review=1&review=2",
    "/intents?sport=swimming&purpose=open-water-info&next=https://external.test", "/intents?purpose=learn-swimming#extra"]) {
    assert.equal(signInDestination(path), "/my-games");
  }
});

test("login keeps safe onboarding/account chains and group match links", () => {
  const match = "/groups/matches/ABCDEF12-ABCD-1234-ABCD-123456789ABC";
  const account = "/account/edit?returnTo=" + encodeURIComponent(match);
  const onboarding = "/onboarding?next=" + encodeURIComponent(account);
  for (const path of [match, account, onboarding, "/account/pickleball-rating?game=sample-pickleball"]) {
    assert.equal(signInDestination(path), path);
  }
  assert.equal(signInDestination("/account?returnTo=" + encodeURIComponent(onboarding)), "/my-games");
  assert.equal(signInDestination("/onboarding?next=" + encodeURIComponent(onboarding)), "/my-games");
  assert.equal(signInDestination("/account?returnTo=" + encodeURIComponent("//outside.test")), "/my-games");
});
