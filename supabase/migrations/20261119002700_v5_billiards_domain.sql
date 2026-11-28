update sportmap.sport_domain_catalog set definition=$billiards$
{"id":"billiards","label":"Bi-a","help":"Quy ước tự khai SportMap v1, không phải chuẩn chung của CLB/giải. Cùng chữ hạng ở Pool và Carom không tương đương; không quy đổi sang FargoRate.","disciplines":[{"id":"pool","label":"Pool","formats":[{"id":"pool-8","label":"Pool 8 bi"},{"id":"pool-9","label":"Pool 9 bi"},{"id":"pool-10","label":"Pool 10 bi"}]},{"id":"carom","label":"Carom","formats":[{"id":"carom-free","label":"Carom tự do"},{"id":"carom-1","label":"Carom 1 băng"},{"id":"carom-3","label":"Carom 3 băng"}]}],"systems":[{"id":"sportmap.pool.self","version":1,"source":"self","label":"SportMap Pool v1 · tự khai","disciplines":["pool"],"levels":[{"value":1,"label":"D","help":"Đang học ngắm, kiểm soát lực và luật; chuỗi bi ngắn, cần người hướng dẫn."},{"value":2,"label":"C","help":"Nắm luật, xử lý bi cơ bản và điều bi đơn giản; độ ổn định còn thay đổi."},{"value":3,"label":"B","help":"Điều bi có chủ đích, chọn đường chạy và xử lý tình huống an toàn tương đối ổn định."},{"value":4,"label":"A","help":"Duy trì chuỗi bi, kiểm soát vị trí và chiến thuật trong nhiều tình huống; vẫn là tự khai."}]},{"id":"manup.pool9.high-rack.2023","version":1,"source":"external-unverified","label":"MANUP 9 bi xếp cao (2023) · tự khai","sourceUrl":"https://manup.zone/giai-dau/","disciplines":["pool"],"formats":["pool-9"],"levels":[{"value":6,"label":"G","help":"Hạng G theo thể lệ tham chiếu."},{"value":7,"label":"F","help":"Hạng F theo thể lệ tham chiếu."},{"value":8,"label":"E","help":"Hạng E theo thể lệ tham chiếu."}]},{"id":"sportmap.carom.self","version":1,"source":"self","label":"SportMap Carom v1 · tự khai","disciplines":["carom"],"levels":[{"value":1,"label":"D","help":"Đang học đường bi, lực và hiệu ứng theo phân môn đã chọn."},{"value":2,"label":"C","help":"Thực hiện được đường bi cơ bản; kiểm soát bi và độ lặp lại còn hạn chế."},{"value":3,"label":"B","help":"Chọn đường bi và hiệu ứng có chủ đích; duy trì kiểm soát tương đối ổn định."},{"value":4,"label":"A","help":"Đọc và xử lý nhiều thế bi, kiểm soát vị trí qua nhiều lượt; không phải chứng nhận thi đấu."}]}],"metrics":[{"id":"caromAverage","label":"caromAverage","min":0,"max":100,"disciplines":["carom"],"requires":["sampleGames"]},{"id":"sampleGames","label":"sampleGames","min":1,"max":10000,"integer":true,"disciplines":["carom"]}],"contexts":[{"id":"averageContext","label":"Ngữ cảnh các ván tính average","requiresMetric":"caromAverage","options":[{"id":"practice","label":"Tập luyện"},{"id":"casual","label":"Chơi phong trào"},{"id":"event","label":"Thi đấu"}]}]}
$billiards$::jsonb where sport_id='billiards' and version=1;

insert into sportmap.session_preset_catalog values
  ('billiards','pool-duel',1,'pool-9','competition'),
  ('billiards','carom-duel',1,'carom-3','competition'),
  ('billiards','practice',1,'pool-8','practice'),
  ('billiards','social',1,'pool-8','social'),
  ('billiards','rotation',1,'pool-9','social');

create or replace function sportmap.valid_sport_assessment(sport text,assessment jsonb,kind text default 'game')
returns boolean language plpgsql stable security definer set search_path='' as $$
declare catalog jsonb; discipline jsonb; system jsonb; item record; spec jsonb; n numeric; requirement text;
begin
 if assessment is null then return kind='game'; end if;
 if jsonb_typeof(assessment)<>'object' or assessment->'version'<>'1'::jsonb or assessment->>'sportId' is distinct from sport
  or not assessment ?& array['version','sportId','disciplineId','formatId','requirement','metrics','context']
  or assessment-array['version','sportId','disciplineId','formatId','requirement','systemId','systemVersion','source','min','max','metrics','context','purpose']<>'{}'::jsonb
  or jsonb_typeof(assessment->'metrics')<>'object' or jsonb_typeof(assessment->'context')<>'object' then return false; end if;
 select definition into catalog from sportmap.sport_domain_catalog where sport_id=sport and version=1;
 if catalog is null then return false; end if;
 select d into discipline from jsonb_array_elements(catalog->'disciplines') d where d->>'id'=assessment->>'disciplineId';
 if discipline is null or not exists(select from jsonb_array_elements(discipline->'formats') f where f->>'id'=assessment->>'formatId') then return false; end if;
 requirement:=assessment->>'requirement';
 if requirement not in ('unknown','any','newcomers','range') or (kind='profile' and requirement in ('any','newcomers')) then return false; end if;
 if assessment ? 'systemId' then
  select s into system from jsonb_array_elements(catalog->'systems') s where s->>'id'=assessment->>'systemId';
  if system is null or system->'version' is distinct from assessment->'systemVersion' or system->'source' is distinct from assessment->'source'
    or (system ? 'disciplines' and not (system->'disciplines' ? (assessment->>'disciplineId')))
    or (system ? 'formats' and not (system->'formats' ? (assessment->>'formatId'))) then return false; end if;
 elsif assessment ?| array['systemVersion','source'] then return false; end if;
 if requirement='range' then
  if system is null or jsonb_typeof(assessment->'min') is distinct from 'number' or jsonb_typeof(assessment->'max') is distinct from 'number' or (assessment->>'min')::numeric>(assessment->>'max')::numeric then return false; end if;
  for n in select (assessment->>'min')::numeric union all select (assessment->>'max')::numeric loop
   if system ? 'levels' then
    if not exists(select from jsonb_array_elements(system->'levels') l where (l->>'value')::numeric=n) then return false; end if;
   elsif n<(system->>'min')::numeric or n>(system->>'max')::numeric or mod(n-(system->>'min')::numeric,(system->>'step')::numeric)<>0 then return false; end if;
  end loop;
 elsif assessment ?| array['min','max'] then return false; end if;
 for item in select * from jsonb_each(assessment->'metrics') loop
  select m into spec from jsonb_array_elements(catalog->'metrics') m where m->>'id'=item.key;
  if spec is null or jsonb_typeof(item.value)<>'number' then return false; end if;
  n:=item.value::text::numeric;
  if n<(spec->>'min')::numeric or n>(spec->>'max')::numeric
   or ((spec->>'integer'='true' or spec->>'pace'='true') and trunc(n)<>n)
   or (spec ? 'disciplines' and not (spec->'disciplines' ? (assessment->>'disciplineId'))) then return false; end if;
  if spec ? 'pair' and (not (assessment->'metrics' ? (spec->>'pair')) or (right(item.key,3)='Min' and n>(assessment->'metrics'->>(spec->>'pair'))::numeric)) then return false; end if;
  if spec ? 'requires' and exists(select from jsonb_array_elements_text(spec->'requires') r where not (assessment->'metrics' ? r)) then return false; end if;
 end loop;
 for item in select * from jsonb_each(assessment->'context') loop
  select c into spec from jsonb_array_elements(catalog->'contexts') c where c->>'id'=item.key;
  if spec is null or jsonb_typeof(item.value)<>'string' or not exists(select from jsonb_array_elements(spec->'options') o where o->'id'=item.value)
   or (spec?'requiresMetric' and not (assessment->'metrics' ? (spec->>'requiresMetric'))) then return false; end if;
 end loop;
 if assessment ? 'purpose' and (jsonb_typeof(assessment->'purpose') is distinct from 'string' or assessment->>'purpose' not in ('social','practice','competition')) then return false; end if;
 return true;
exception when others then return false;
end $$;

create or replace function sportmap.valid_base_game_search_criteria(criteria jsonb) returns boolean
language plpgsql stable security definer set search_path='' as $$
declare catalog jsonb; disc jsonb; system jsonb; spec jsonb; item record; number numeric; formats jsonb;
begin
 if criteria is null then return true;end if;
 if jsonb_typeof(criteria) is distinct from 'object' or length(criteria::text)>6000
  or criteria-array['version','sportId','disciplineId','formatIds','level','metrics','context','purpose','includeUnclassified']<>'{}'
  or criteria->'version' is distinct from '2'::jsonb or jsonb_typeof(criteria->'sportId') is distinct from 'string' then return false;end if;
 select definition into catalog from sportmap.sport_domain_catalog where sport_id=criteria->>'sportId' and version=1;
 if catalog is null then return false;end if;
 if criteria ? 'disciplineId' then
  if jsonb_typeof(criteria->'disciplineId') is distinct from 'string' then return false;end if;
  select d into disc from jsonb_array_elements(catalog->'disciplines') d where d->'id'=criteria->'disciplineId';if disc is null then return false;end if;
 end if;
 if criteria ? 'formatIds' then
  formats:=criteria->'formatIds';
  if jsonb_typeof(formats) is distinct from 'array' or jsonb_array_length(formats) not between 1 and 8 then return false;end if;
  if (select count(*)<>count(distinct f) from jsonb_array_elements(formats) f) then return false;end if;
  for item in select value from jsonb_array_elements(formats) loop
   if jsonb_typeof(item.value)<>'string' or not exists(select from jsonb_array_elements(catalog->'disciplines') d cross join lateral jsonb_array_elements(d->'formats') f where (disc is null or d->'id'=disc->'id') and f->'id'=item.value) then return false;end if;
  end loop;
 end if;
 if criteria ? 'includeUnclassified' and (jsonb_typeof(criteria->'includeUnclassified') is distinct from 'boolean' or (criteria->>'includeUnclassified')::boolean and not criteria ? 'level') then return false;end if;
 if criteria ? 'level' then
  if jsonb_typeof(criteria->'level') is distinct from 'object' or not (criteria->'level' ?& array['systemId','systemVersion','source','min','max'])
   or (criteria->'level')-array['systemId','systemVersion','source','min','max']<>'{}' then return false;end if;
  select s into system from jsonb_array_elements(catalog->'systems') s where s->'id'=criteria->'level'->'systemId';
  if system is null or system->'version' is distinct from criteria->'level'->'systemVersion' or system->'source' is distinct from criteria->'level'->'source'
   or jsonb_typeof(criteria->'level'->'min')<>'number' or jsonb_typeof(criteria->'level'->'max')<>'number'
   or (criteria->'level'->>'min')::numeric>(criteria->'level'->>'max')::numeric then return false;end if;
  if jsonb_array_length(catalog->'disciplines')>1 and disc is null then return false;end if;
  if system ? 'disciplines' and exists(select from jsonb_array_elements(catalog->'disciplines') d where (disc is null or d->'id'=disc->'id') and not system->'disciplines' @> jsonb_build_array(d->'id')) then return false;end if;
  if system ? 'formats' and (formats is null or not (system->'formats' @> formats)) then return false;end if;
  if system->>'id'='dupr.entered' and coalesce(jsonb_array_length(formats),0)<>1 then return false;end if;
  for number in select (criteria->'level'->>'min')::numeric union all select (criteria->'level'->>'max')::numeric loop
   if system ? 'levels' then
    if not exists(select from jsonb_array_elements(system->'levels') l where (l->>'value')::numeric=number) then return false;end if;
   elsif number<(system->>'min')::numeric or number>(system->>'max')::numeric or abs((number-(system->>'min')::numeric)/(system->>'step')::numeric-round((number-(system->>'min')::numeric)/(system->>'step')::numeric))>0.00001 then return false;end if;
  end loop;
 end if;
 if criteria ? 'metrics' then
  if jsonb_typeof(criteria->'metrics') is distinct from 'object' then return false;end if;
  for item in select * from jsonb_each(criteria->'metrics') loop
   select m into spec from jsonb_array_elements(catalog->'metrics') m where m->>'id'=item.key;
   if spec is null or jsonb_typeof(item.value)<>'number' then return false;end if;number:=item.value::text::numeric;
   if number<(spec->>'min')::numeric or number>(spec->>'max')::numeric or ((spec->>'integer')::boolean or (spec->>'pace')::boolean) and trunc(number)<>number then return false;end if;
   if spec ? 'disciplines' and (disc is null or not spec->'disciplines' @> jsonb_build_array(disc->'id')) then return false;end if;
   if right(item.key,3)='Min' and spec ? 'pair' and criteria->'metrics' ? (spec->>'pair') and number>(criteria->'metrics'->>(spec->>'pair'))::numeric then return false;end if;
   if spec ? 'requires' and exists(select from jsonb_array_elements_text(spec->'requires') r where not criteria->'metrics' ? r) then return false;end if;
  end loop;
 end if;
 if criteria ? 'context' then
  if jsonb_typeof(criteria->'context') is distinct from 'object' then return false;end if;
  for item in select * from jsonb_each(criteria->'context') loop
   select c into spec from jsonb_array_elements(catalog->'contexts') c where c->>'id'=item.key;
   if spec is null or jsonb_typeof(item.value)<>'string' or not exists(select from jsonb_array_elements(spec->'options') o where o->'id'=item.value) then return false;end if;
  end loop;
 end if;
 if criteria ? 'purpose' and (jsonb_typeof(criteria->'purpose') is distinct from 'string' or criteria->>'purpose' not in ('social','practice','competition')) then return false;end if;
 return true;
exception when others then return false;
end $$;
