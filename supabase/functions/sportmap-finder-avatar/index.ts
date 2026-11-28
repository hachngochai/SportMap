import { createProfileMediaHandler } from "../_shared/profile-media.ts";
import { profileMediaConfig } from "../_shared/profile-media-config.ts";

Deno.serve(Deno.env.get("SPORTMAP_FINDER_AVATAR_ENABLED") === "true"
  ? createProfileMediaHandler(profileMediaConfig(), "finder-avatar")
  : () => new Response(null, { status: 404, headers: { "Cache-Control": "private, no-store" } }));
