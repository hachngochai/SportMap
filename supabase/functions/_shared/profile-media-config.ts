function readKey(dictionary: string, legacy: string) {
  const raw = Deno.env.get(dictionary);
  const key = raw ? (JSON.parse(raw) as Record<string, string>).default : undefined;
  return key || Deno.env.get(legacy);
}

export function profileMediaConfig() {
  const url = Deno.env.get("SUPABASE_URL");
  const publishable = readKey("SUPABASE_PUBLISHABLE_KEYS", "SUPABASE_ANON_KEY");
  const secret = readKey("SUPABASE_SECRET_KEYS", "SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !publishable || !secret) throw new Error("Missing profile media processor configuration");
  return { url, publishable, secret };
}
