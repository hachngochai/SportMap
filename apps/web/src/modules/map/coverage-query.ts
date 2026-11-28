import { sql } from "drizzle-orm";

export function coverageQuery(country: string) {
  return sql`
    with provinces as (
      select id,label,geometry from sportmap.search_regions where country_code=${country} and kind='province'
    ), location_coverage as materialized (
      select v.id,v.session_kind,case when match.matches=1 then match.province end as province,
        (exists(select from sportmap.venue_public_sources s where s.venue_id=v.id)
          or exists(select from sportmap.venue_editorial_sources s where s.venue_id=v.id)) as sourced
      from sportmap.discovery_game_locations v join sportmap.cities c on c.id=v.city_id and c.country_code=${country}
      cross join lateral (select count(*) matches,min(p.id) province from provinces p
        where extensions.st_covers(p.geometry,v.point)) match
      where v.id not like 'sample-%'
    ), sport_catalog as (
      select id,name_vi as label from sportmap.sports
    ), catalog_totals as (
      select l.province,count(*)::int venues,count(*) filter(where l.sourced)::int sourced
      from location_coverage l where l.session_kind is null and exists(select from sportmap.venue_sports s where s.venue_id=l.id)
      group by l.province
    ), by_sport as (
      select l.province,s.sport_id,count(*)::int venues,count(*) filter(where l.sourced)::int sourced
      from location_coverage l join sportmap.venue_sports s on s.venue_id=l.id
      where l.session_kind is null group by l.province,s.sport_id
    ), activity as (
      select l.province,g.sport_id,count(*)::int sessions
      from sportmap.games g join location_coverage l on l.id=g.venue_id
      where g.status='open' and g.open_slots>0 and g.accepts_requests and g.id not like 'sample-%'
        and g.starts_at>=now() and g.starts_at<now()+interval '720 hours'
      group by l.province,g.sport_id
    )
    select jsonb_build_object(
      'administrative',(select jsonb_build_object(
        'provinces',count(*) filter(where kind='province'),'communes',count(*) filter(where kind='commune'),
        'familiar',count(*) filter(where kind='familiar'),
        'versions',coalesce(jsonb_agg(distinct catalog_version),'[]'::jsonb))
        from sportmap.search_regions where country_code=${country}),
      'unassignedVenues',coalesce((select venues from catalog_totals where province is null),0),
      'unassignedSessions',coalesce((select sum(sessions) from activity where province is null),0),
      'sports',(select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'label',s.label) order by s.id),'[]'::jsonb) from sport_catalog s),
      'provinces',(select coalesce(jsonb_agg(jsonb_build_object(
        'id',p.id,'label',p.label,'cityId',(select min(c.id) from sportmap.cities c
          where c.country_code=${country} and c.search_region_id=p.id having count(*)=1),
        'venues',coalesce(t.venues,0),'sourced',coalesce(t.sourced,0),
        'sessions',coalesce((select sum(a.sessions) from activity a where a.province=p.id),0),
        'sports',(select coalesce(jsonb_agg(jsonb_build_object(
          'id',s.id,'venues',coalesce(b.venues,0),'sourced',coalesce(b.sourced,0),'sessions',coalesce(a.sessions,0))
          order by s.id),'[]'::jsonb)
          from sport_catalog s left join by_sport b on b.province=p.id and b.sport_id=s.id
          left join activity a on a.province=p.id and a.sport_id=s.id)
        ) order by p.label,p.id),'[]'::jsonb)
        from provinces p left join catalog_totals t on t.province=p.id)
    ) as coverage
  `;
}
