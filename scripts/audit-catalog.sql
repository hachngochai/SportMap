-- Read-only operator audit. Aggregate public facility/provenance metadata only.
begin read only;
select catalog_version,kind,count(*) as records,count(*) filter(where jsonb_array_length(aliases)>0) as with_aliases,count(*) filter(where not extensions.st_isvalid(geometry)) as invalid_geometry from sportmap.search_regions group by 1,2 order by 1,2;
select label,count(*) as ambiguous_names from sportmap.search_regions group by label having count(*)>1 order by count(*) desc,label limit 30;
select c.id as city_id,c.name_vi as catalog_area,vs.sport_id,count(*) filter(where v.is_public) as public_venues,count(*) filter(where not v.is_public) as hidden_venues,
 count(*) filter(where v.is_public and src.venue_id is null and editorial.venue_id is null) as untracked_legacy_source,
 count(*) filter(where v.is_public and coalesce(editorial.verified_at,src.verified_at)<now()-interval '90 days') as review_older_than_90_days
from sportmap.venues v join sportmap.cities c on c.id=v.city_id join sportmap.venue_sports vs on vs.venue_id=v.id
left join sportmap.venue_public_sources src on src.venue_id=v.id left join sportmap.venue_editorial_sources editorial on editorial.venue_id=v.id group by 1,2,3 order by 2,3;
select count(*) as potential_same_name_nearby_pairs from sportmap.venues a join sportmap.venues b on a.id<b.id and lower(btrim(a.name))=lower(btrim(b.name)) and extensions.st_dwithin(a.point::extensions.geography,b.point::extensions.geography,250);
select review_status,count(*) from sportmap.venue_import_candidates group by 1;
select status,kind,count(*) from sportmap.venue_proposals group by 1,2;
commit;
