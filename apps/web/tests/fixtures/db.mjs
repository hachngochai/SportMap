import { readdir, readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { postgis } from "@electric-sql/pglite-postgis";

const supabase = new URL("../../../../supabase/", import.meta.url);
const migrations = new URL("migrations/", supabase);

export async function initializeDatabase(db,{through}={}) {
  await db.exec(`
    create schema extensions;
    create schema auth;
    create table auth.users (id uuid primary key, raw_app_meta_data jsonb, email text, email_confirmed_at timestamptz);
    create table auth.sessions (id uuid primary key, user_id uuid not null references auth.users on delete cascade, not_after timestamptz);
    create role anon;
    create role authenticated;
    create role service_role;
    create schema storage;
    create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (bucket_id text);
    alter table storage.objects enable row level security;
    create function auth.uid() returns uuid language sql stable
    return nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
  `);
  for (const name of (await readdir(migrations)).filter((name) => name.endsWith(".sql")&&(!through||name<=through)).sort()) {
    await db.exec(await readFile(new URL(name, migrations), "utf8"));
  }
  await db.exec(await readFile(new URL("seed.sql", supabase), "utf8"));
}

export function newDatabase() {
  return new PGlite({ extensions: { postgis } });
}
