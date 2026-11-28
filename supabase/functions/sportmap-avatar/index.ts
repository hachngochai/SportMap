import { createProfileMediaHandler } from "../_shared/profile-media.ts";
import { profileMediaConfig } from "../_shared/profile-media-config.ts";

Deno.serve(createProfileMediaHandler({
  ...profileMediaConfig(), cleanupToken: Deno.env.get("SPORTMAP_AVATAR_CLEANUP_TOKEN"),
}, "avatar"));
