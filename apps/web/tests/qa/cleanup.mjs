import fs from "node:fs/promises";
import path from "node:path";
import { load, database, sdk, qaRoot, saveManifest } from "./lib.mjs";

export async function cleanup(state = null) {
  state ??= await load();
  const { config, manifest, manifestPath } = state;
  if (manifest.cleanup.status === "complete") {
    console.log("This run is already clean.");
    return;
  }
  const admin = sdk(config, config.adminKey);
  const ownedIds = manifest.actors.map(a => a.uuid).filter(Boolean);
  for (const actor of manifest.actors.filter(a => a.uuid && !manifest.deletedActors.includes(a.logicalId))) {
    const result = await admin.auth.admin.getUserById(actor.uuid);
    if (result.error || result.data.user.app_metadata.qa_owner !== manifest.owner
      || result.data.user.app_metadata.qa_run !== manifest.runId
      || result.data.user.email !== actor.email || !actor.email.endsWith("@sportmap.test")) {
      throw new Error("Cleanup refused because an actor ownership marker does not match.");
    }
  }
  manifest.cleanup.startedAt ??= new Date().toISOString();
  await saveManifest(state);
  const db = database(config);
  try {
    const games = [...new Set(manifest.games.map(g => g.id))];
    if (games.length) {
      const rows = await db.query("select id,host_user_id from sportmap.games where id=any($1::text[])", [games], { readOnly: true });
      if (rows.some(r => r.host_user_id ? !ownedIds.includes(r.host_user_id) : !ownedIds.includes(manifest.games.find(g => g.id === r.id)?.host))) throw new Error("Cleanup refused a game with a different owner.");
      await db.query("delete from sportmap.games where id=any($1::text[])", [games]);
    }
    await db.query("delete from sportmap.play_intents where host_id=any($1::uuid[])", [ownedIds]);
    for (const actor of manifest.actors.filter(a => a.uuid && !manifest.deletedActors.includes(a.logicalId))) {
      const result = await admin.auth.admin.deleteUser(actor.uuid);
      if (result.error) throw new Error("Synthetic account cleanup failed: " + result.error.code);
      manifest.deletedActors.push(actor.logicalId);
      await saveManifest(state);
    }
    const remaining = await db.query("select count(*)::int as count from auth.users where id=any($1::uuid[])", [ownedIds], { readOnly: true });
    if (remaining[0].count !== 0) throw new Error("Cleanup still has owned users.");
    const remainingGames = games.length ? await db.query("select count(*)::int as count from sportmap.games where id=any($1::text[])", [games], { readOnly: true }) : [{ count: 0 }];
    if (remainingGames[0].count !== 0) throw new Error("Cleanup still has owned games.");
    manifest.cleanup = { remainingGames: 0, status: "complete", at: new Date().toISOString(), remainingUsers: 0, removedGameIds: games.length };
    await saveManifest(state);
    const sessionDir = path.resolve(qaRoot, config.target, "sessions");
    if (!sessionDir.startsWith(path.resolve(qaRoot) + path.sep)) throw new Error("Invalid session cleanup path.");
    if (manifestPath === path.join(qaRoot, config.target, "manifest.json")) await fs.rm(sessionDir, { recursive: true, force: true });
    console.log("Cleanup complete for " + manifest.runId + ".");
  } finally { await db.close(); }
}
