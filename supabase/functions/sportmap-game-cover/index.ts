import { createProfileMediaHandler } from "../_shared/profile-media.ts";
import { profileMediaConfig } from "../_shared/profile-media-config.ts";

Deno.serve(Deno.env.get("SPORTMAP_GAME_COVER_ENABLED") === "true"
  ? createProfileMediaHandler({
    ...profileMediaConfig(),
    publicCoverEnabled: Deno.env.get("SPORTMAP_PUBLIC_GAME_COVER_ENABLED") === "true",
  }, "cover")
  : () => new Response(null, { status: 404, headers: { "Cache-Control": "private, no-store" } }));
