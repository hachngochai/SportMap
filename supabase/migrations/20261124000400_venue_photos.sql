-- Add optional verified public photo URL to catalog venues.
-- Allows self-hosted /venues-media/* assets or our project's public venue-photos Storage bucket.
alter table sportmap.venues
  add column if not exists photo_url text
  check (
    photo_url is null or (
      length(photo_url) <= 500
      and (
        photo_url ~ '^/venues-media/[a-z0-9._/-]+\.(?:webp|jpg|jpeg|png)$'
        or photo_url ~ '^https://[a-z0-9.-]+\.supabase\.co/storage/v1/object/public/venue-photos/[a-zA-Z0-9._/-]+\.(?:webp|jpg|jpeg|png)$'
      )
    )
  );

-- Public read-only Storage bucket for verified catalog venue photographs.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('venue-photos', 'venue-photos', true, 524288, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects' and policyname = 'sportmap_venue_photos_public_read'
  ) then
    create policy sportmap_venue_photos_public_read on storage.objects
      for select to anon, authenticated
      using (bucket_id = 'venue-photos');
  end if;
end $$;
