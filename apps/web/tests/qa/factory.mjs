import { fakerVI as faker } from "@faker-js/faker";
import { randomBytes } from "node:crypto";

export function makeManifest(target, sourceSha, options = {}) {
  const seed = options.seed ?? 20261107;
  const runId = options.runId ?? "qa-" + randomBytes(6).toString("hex").replace(/\d/g, n => String.fromCharCode(103 + Number(n)));
  if (!/^qa-[a-z]{8,24}$/.test(runId)) throw new Error("Expected a QA run identifier.");
  faker.seed(seed);
  const t0 = options.t0 ?? new Date().toISOString();
  const actors = Array.from({ length: 100 }, (_, index) => {
    const number = index + 1;
    let cohort = "core";
    let mode = "stealth";
    let cell = null;
    if (number >= 5 && number <= 28) {
      cohort = "visible";
      mode = "profile";
      cell = "v1:" + (14335 + Math.floor((number - 5) / 8)) + ":4789";
    } else if (number >= 29 && number <= 44) {
      cohort = "anonymous";
      mode = "anonymous";
      cell = "v1:" + (14331 + Math.floor((number - 29) / 4)) + ":4789";
    } else if (number >= 45 && number <= 56) {
      cohort = "stealth";
      cell = "v1:" + (14335 + Math.floor((number - 45) / 3)) + ":4790";
    } else if (number >= 57 && number <= 64) {
      cohort = "boundary";
      cell = number === 63 ? null : "v1:" + (14330 + Math.floor((number - 57) / 3)) + ":4791";
    } else if (number >= 65 && number <= 80) cohort = "race";
    else if (number >= 81 && number <= 88) cohort = "intents";
    else if (number >= 89 && number <= 94) cohort = "trust";
    else if (number >= 95 && number <= 98) cohort = "safety";
    else if (number >= 99) cohort = "moderation";
    const logicalId = "U" + String(number).padStart(3, "0");
    return {
      logicalId, email: "e2e-" + runId + "-" + logicalId.toLowerCase() + "@sportmap.test",
      nickname: faker.person.firstName().slice(0, 18) + " " + logicalId,
      cohort, mode, cell, uuid: null,
    };
  });
  return {
    format: 1, owner: "sportmap-qa-v1", runId, target, sourceSha, seed,
    fakerVersion: "10.6.0", t0, timezone: "Asia/Ho_Chi_Minh",
    actors, games: [], intents: [], deletedActors: [], results: [],
    counts: { seededActors: 0, authenticatedActors: 0, exercisedActors: 0, peakConcurrentUsers: 0 },
    cleanup: { status: "pending" },
  };
}
