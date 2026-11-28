-- Discovery query performance indexes for nationwide catalog (15k+ venues).
-- Compatible with both production Supabase PostgreSQL and local PGlite test runs.

create index if not exists venue_sports_sport_venue_idx
  on sportmap.venue_sports (sport_id, venue_id);

create index if not exists venues_public_sort_name_idx
  on sportmap.venues (left(name, 160), id)
  where is_public and session_kind is null;

create index if not exists venues_public_city_sort_idx
  on sportmap.venues (city_id, left(name, 160), id)
  where is_public and session_kind is null;

create index if not exists venues_public_photo_idx
  on sportmap.venues (city_id, id)
  where is_public and session_kind is null and photo_url is not null;

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_trgm') then
    create extension if not exists pg_trgm with schema extensions;
    execute $idx$
      create index if not exists venues_public_folded_trgm_idx
        on sportmap.venues
        using gin (
          translate(
            lower(normalize(name || ' ' || area)),
            'àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ',
            'aaaaaaaaaaaaaaaaaeeeeeeeeeeeiiiiiooooooooooooooooouuuuuuuuuuuyyyyyd'
          ) extensions.gin_trgm_ops
        )
        where is_public and session_kind is null
    $idx$;
  end if;
end $$;
