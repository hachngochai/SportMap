-- Versioned AA sport catalog. Existing skill_level/level codes are retained without conversion.
create table sportmap.sport_domain_catalog(sport_id text not null references sportmap.sports,version integer not null,definition jsonb not null,primary key(sport_id,version));
alter table sportmap.sport_domain_catalog enable row level security;
grant select on sportmap.sport_domain_catalog to authenticated,sportmap_discovery_reader;
create policy sport_domain_catalog_read on sportmap.sport_domain_catalog for select using(true);
insert into sportmap.sport_domain_catalog(sport_id,version,definition)
select value->>'id',1,value from jsonb_array_elements($catalog$[{"id":"billiards","label":"Bi-a","help":"Quy ước tự khai SportMap v1, không phải chuẩn chung của CLB/giải. Cùng chữ hạng ở Pool và Carom không tương đương; không quy đổi sang FargoRate.","disciplines":[{"id":"pool","label":"Pool","formats":[{"id":"pool-8","label":"Pool 8 bi"},{"id":"pool-9","label":"Pool 9 bi"},{"id":"pool-10","label":"Pool 10 bi"}]},{"id":"carom","label":"Carom","formats":[{"id":"carom-free","label":"Carom tự do"},{"id":"carom-3","label":"Carom 3 băng"}]}],"systems":[{"id":"sportmap.pool.self","version":1,"source":"self","label":"SportMap Pool v1 · tự khai","disciplines":["pool"],"levels":[{"value":1,"label":"D","help":"Đang học ngắm, kiểm soát lực và luật; chuỗi bi ngắn, cần người hướng dẫn."},{"value":2,"label":"C","help":"Nắm luật, xử lý bi cơ bản và điều bi đơn giản; độ ổn định còn thay đổi."},{"value":3,"label":"B","help":"Điều bi có chủ đích, chọn đường chạy và xử lý tình huống an toàn tương đối ổn định."},{"value":4,"label":"A","help":"Duy trì chuỗi bi, kiểm soát vị trí và chiến thuật trong nhiều tình huống; vẫn là tự khai."}]},{"id":"sportmap.carom.self","version":1,"source":"self","label":"SportMap Carom v1 · tự khai","disciplines":["carom"],"levels":[{"value":1,"label":"D","help":"Đang học đường bi, lực và hiệu ứng theo phân môn đã chọn."},{"value":2,"label":"C","help":"Thực hiện được đường bi cơ bản; kiểm soát bi và độ lặp lại còn hạn chế."},{"value":3,"label":"B","help":"Chọn đường bi và hiệu ứng có chủ đích; duy trì kiểm soát tương đối ổn định."},{"value":4,"label":"A","help":"Đọc và xử lý nhiều thế bi, kiểm soát vị trí qua nhiều lượt; không phải chứng nhận thi đấu."}]}],"metrics":[{"id":"caromAverage","label":"caromAverage","min":0,"max":100,"disciplines":["carom"],"requires":["sampleGames"]},{"id":"sampleGames","label":"sampleGames","min":1,"max":10000,"integer":true,"disciplines":["carom"]}],"contexts":[]},{"id":"badminton","label":"Cầu lông","help":"Tự đánh giá cộng đồng theo mô tả SportMap v1, không phải xếp hạng liên đoàn. Khả năng đánh đơn và phối hợp đánh đôi được khai riêng.","disciplines":[{"id":"badminton","label":"Cầu lông","formats":[{"id":"singles","label":"Đánh đơn"},{"id":"doubles","label":"Đánh đôi"}]}],"systems":[{"id":"sportmap.badminton.community","version":1,"source":"self","label":"Cộng đồng SportMap v1","levels":[{"value":1,"label":"Mới chơi","help":"Đang học cầm vợt, luật và giao cầu; di chuyển và tiếp xúc cầu chưa ổn định."},{"value":2,"label":"TBY","help":"Giao cầu và trả cầu đơn giản được; di chuyển chậm, phối hợp đôi còn cần hướng dẫn."},{"value":3,"label":"TB−","help":"Giữ được một số pha cầu, biết về vị trí; giao cầu và phối hợp đôi chưa đều."},{"value":4,"label":"TB","help":"Giao cầu hợp lệ, di chuyển và phòng thủ cơ bản khá ổn định; biết phân chia sân đôi."},{"value":5,"label":"TB+","help":"Duy trì nhịp cầu, chủ động điều cầu, chuyển công/thủ và phối hợp đôi ổn định hơn."},{"value":6,"label":"Khá","help":"Chọn phương án trong pha cầu nhanh, di chuyển hiệu quả và phối hợp chiến thuật ổn định."}]}],"metrics":[],"contexts":[]},{"id":"tennis","label":"Tennis","help":"NTRP do bạn nhập chưa được USTA xác nhận trong SportMap. Không quy đổi NTRP, UTR hoặc WTN; hiện chưa tích hợp xác minh rating.","disciplines":[{"id":"tennis","label":"Tennis","formats":[{"id":"singles","label":"Đánh đơn"},{"id":"doubles","label":"Đánh đôi"}]}],"systems":[{"id":"sportmap.tennis.self","version":1,"source":"self","label":"Kỹ năng Tennis SportMap v1","levels":[{"value":1,"label":"Học cơ bản","help":"Đang học giao bóng, đánh thuận/trái tay và giữ bóng trong sân."},{"value":2,"label":"Giữ rally","help":"Duy trì rally vừa phải, giao bóng vào sân; di chuyển và điều hướng còn hạn chế."},{"value":3,"label":"Chủ động điều bóng","help":"Điều hướng, thay đổi độ sâu và lên lưới có chủ đích trong nhịp vừa."},{"value":4,"label":"Phối hợp chiến thuật","help":"Giữ giao/trả bóng và chiến thuật tương đối ổn định dưới áp lực."}]},{"id":"usta.ntrp.entered","version":1,"source":"external-unverified","label":"NTRP tự nhập · chưa xác minh","min":1.5,"max":7,"step":0.5}],"metrics":[],"contexts":[]},{"id":"pickleball","label":"Pickleball","help":"DUPR đánh đơn và đánh đôi là hai rating riêng. NR là chưa có rating, không phải 0 hoặc mới chơi. Rating tự nhập chưa được xác minh.","disciplines":[{"id":"pickleball","label":"Pickleball","formats":[{"id":"singles","label":"Đánh đơn"},{"id":"doubles","label":"Đánh đôi"}]}],"systems":[{"id":"sportmap.pickleball.self","version":1,"source":"self","label":"Kỹ năng Pickleball SportMap v1","levels":[{"value":1,"label":"Học luật và chạm bóng","help":"Đang học giao bóng, trả giao và quy tắc khu vực bếp."},{"value":2,"label":"Giữ nhịp cơ bản","help":"Giữ rally vừa, biết dink và vị trí; kiểm soát lực còn chưa đều."},{"value":3,"label":"Kiểm soát pha bóng","help":"Chuyển từ cuối sân lên bếp, điều hướng và phối hợp tương đối ổn định."},{"value":4,"label":"Chủ động chiến thuật","help":"Reset, drop và thay đổi nhịp có chủ đích; giữ phối hợp khi bị gây áp lực."}]},{"id":"dupr.entered","version":1,"source":"external-unverified","label":"DUPR tự nhập · chưa xác minh","min":2,"max":8,"step":0.001}],"metrics":[],"contexts":[]},{"id":"football","label":"Bóng đá","help":"Tự mô tả năng lực bóng đá phong trào SportMap v1; thể lực, vị trí và cường độ buổi là thông tin riêng. Giữ cơ chế tuyển người theo vị trí hiện có.","disciplines":[{"id":"football","label":"Bóng đá","formats":[{"id":"5v5","label":"Sân 5"},{"id":"7v7","label":"Sân 7"},{"id":"11v11","label":"Sân 11"}]}],"systems":[{"id":"sportmap.football.self","version":1,"source":"self","label":"Phối hợp bóng đá SportMap v1","levels":[{"value":1,"label":"Làm quen đội hình","help":"Biết luật cơ bản; đang học nhận/chuyền bóng và giữ vị trí."},{"value":2,"label":"Phối hợp phong trào","help":"Nhận/chuyền và giữ vị trí tương đối ổn định trong nhịp chơi vừa."},{"value":3,"label":"Chủ động phối hợp","help":"Quan sát, xử lý dưới áp lực và di chuyển hỗ trợ chiến thuật ổn định."}]}],"metrics":[],"contexts":[{"id":"position","label":"Vị trí","options":[{"id":"any","label":"Linh hoạt"},{"id":"goalkeeper","label":"Thủ môn"},{"id":"outfield","label":"Cầu thủ sân"}]}]},{"id":"basketball","label":"Bóng rổ","help":"Kỹ năng cá nhân và phối hợp bóng rổ theo SportMap v1; không phải thang bóng đá hay rating chính thức. Thể thức 3v3 và 5v5 được khai riêng.","disciplines":[{"id":"basketball","label":"Bóng rổ","formats":[{"id":"3v3","label":"3v3"},{"id":"5v5","label":"5v5"}]}],"systems":[{"id":"sportmap.basketball.self","version":1,"source":"self","label":"Kỹ năng bóng rổ SportMap v1","levels":[{"value":1,"label":"Học nền tảng","help":"Đang học dẫn bóng, chuyền, ném và luật bước/chạm bóng."},{"value":2,"label":"Chơi nhóm cơ bản","help":"Giữ bóng, chuyền/nhận và phòng thủ vị trí trong nhịp vừa."},{"value":3,"label":"Phối hợp có chiến thuật","help":"Đọc khoảng trống, screen/cut và bọc lót phòng thủ tương đối ổn định."}]}],"metrics":[],"contexts":[{"id":"position","label":"Vị trí","options":[{"id":"any","label":"Linh hoạt"},{"id":"guard","label":"Hậu vệ"},{"id":"forward","label":"Tiền phong"},{"id":"center","label":"Trung phong"}]}]},{"id":"running","label":"Chạy bộ","help":"Ưu tiên pace, cự ly, loại buổi và cách chờ nhau. Pace nhỏ hơn là nhanh hơn; thông số không phải xếp hạng cá nhân.","disciplines":[{"id":"running","label":"Chạy bộ","formats":[{"id":"road","label":"Đường bằng"},{"id":"trail","label":"Đường mòn"},{"id":"track","label":"Đường chạy"}]}],"systems":[],"metrics":[{"id":"distanceKm","label":"distance","min":0.5,"max":200},{"id":"paceMin","label":"paceMin","min":120,"max":1800,"pace":true,"pair":"paceMax"},{"id":"paceMax","label":"paceMax","min":120,"max":1800,"pace":true,"pair":"paceMin"}],"contexts":[{"id":"session","label":"Loại buổi","options":[{"id":"easy","label":"Chạy nhẹ"},{"id":"long","label":"Chạy dài"},{"id":"tempo","label":"Tempo"},{"id":"interval","label":"Biến tốc"}]},{"id":"regroup","label":"Cách chờ nhau","options":[{"id":"wait","label":"Chờ tại điểm hẹn"},{"id":"own-pace","label":"Mỗi người theo pace riêng"},{"id":"groups","label":"Chia nhóm pace"}]}]},{"id":"cycling","label":"Đạp xe","help":"Tốc độ tham khảo phụ thuộc địa hình, loại xe và cách đi nhóm; không bảo đảm mọi người đi cùng nhau trong mọi điều kiện.","disciplines":[{"id":"cycling","label":"Đạp xe","formats":[{"id":"road","label":"Đường nhựa"},{"id":"gravel","label":"Đường hỗn hợp"},{"id":"mtb","label":"Địa hình"}]}],"systems":[],"metrics":[{"id":"distanceKm","label":"distance","min":1,"max":1000},{"id":"speedMin","label":"speedMin","min":5,"max":80,"pair":"speedMax"},{"id":"speedMax","label":"speedMax","min":5,"max":80,"pair":"speedMin"}],"contexts":[{"id":"terrain","label":"Địa hình","options":[{"id":"flat","label":"Bằng phẳng"},{"id":"hills","label":"Đồi dốc"},{"id":"mixed","label":"Hỗn hợp"}]},{"id":"bike","label":"Loại xe","options":[{"id":"road","label":"Xe đua"},{"id":"hybrid","label":"Xe đường phố"},{"id":"mtb","label":"Xe địa hình"},{"id":"gravel","label":"Gravel"}]},{"id":"regroup","label":"Cách đi nhóm","options":[{"id":"wait","label":"Chờ tại điểm hẹn"},{"id":"no-drop","label":"Không bỏ người lại"},{"id":"own-pace","label":"Tự giữ tốc độ"}]}]},{"id":"swimming","label":"Bơi","help":"Khai kiểu bơi, cự ly và pace /100m theo ngữ cảnh buổi. Trình độ hoặc pace không chứng nhận an toàn dưới nước; tuân thủ quy định nơi bơi.","disciplines":[{"id":"swimming","label":"Bơi","formats":[{"id":"freestyle","label":"Bơi sải"},{"id":"breaststroke","label":"Bơi ếch"},{"id":"backstroke","label":"Bơi ngửa"},{"id":"butterfly","label":"Bơi bướm"},{"id":"mixed","label":"Hỗn hợp"}]}],"systems":[],"metrics":[{"id":"distanceM","label":"swimDistance","min":25,"max":50000},{"id":"swimPaceMin","label":"swimPaceMin","min":30,"max":1800,"pace":true,"pair":"swimPaceMax"},{"id":"swimPaceMax","label":"swimPaceMax","min":30,"max":1800,"pace":true,"pair":"swimPaceMin"}],"contexts":[{"id":"environment","label":"Môi trường","options":[{"id":"pool","label":"Bể bơi"},{"id":"open-water","label":"Nước mở · cần đánh giá điều kiện riêng"}]}]}]$catalog$::jsonb);
create function sportmap.valid_sport_assessment(sport text,assessment jsonb,kind text default 'game')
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
    or (system ? 'disciplines' and not (system->'disciplines' ? (assessment->>'disciplineId'))) then return false; end if;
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
  if spec is null or jsonb_typeof(item.value)<>'string' or not exists(select from jsonb_array_elements(spec->'options') o where o->'id'=item.value) then return false; end if;
 end loop;
 if assessment ? 'purpose' and (jsonb_typeof(assessment->'purpose') is distinct from 'string' or assessment->>'purpose' not in ('social','practice','competition')) then return false; end if;
 return true;
exception when others then return false;
end $$;
create function sportmap.valid_sport_assessments(sport text,assessments jsonb) returns boolean
language plpgsql stable security definer set search_path='' as $$
begin
 if jsonb_typeof(assessments)<>'array' or jsonb_array_length(assessments)>8 then return false; end if;
 if exists(select from jsonb_array_elements(assessments) a where not sportmap.valid_sport_assessment(sport,a,'profile')) then return false; end if;
 return (select count(*)=count(distinct (a->>'disciplineId',a->>'formatId',a->>'systemId',a->>'systemVersion')) from jsonb_array_elements(assessments) a);
end $$;
alter table sportmap.games add column sport_domain jsonb;
alter table sportmap.games add constraint games_sport_domain_check check(sportmap.valid_sport_assessment(sport_id,sport_domain,'game'));
alter table sportmap.player_sports add column sport_domains jsonb not null default '[]';
alter table sportmap.player_sports add constraint player_sport_domains_check check(sportmap.valid_sport_assessments(sport_id,sport_domains));

create function sportmap.sport_domain_matches(candidate jsonb,filter jsonb) returns boolean
language plpgsql stable security definer set search_path='' as $$
declare wanted jsonb:=filter->'assessment'; item record; actual numeric;
begin
 if filter is null then return true; end if;
 if jsonb_typeof(filter->'includeUnclassified') is distinct from 'boolean' or not sportmap.valid_sport_assessment(wanted->>'sportId',wanted,'game') then return false; end if;
 if candidate is null then return (filter->>'includeUnclassified')::boolean; end if;
 if candidate->'sportId' is distinct from wanted->'sportId' or candidate->'version' is distinct from wanted->'version'
  or candidate->'disciplineId' is distinct from wanted->'disciplineId' or candidate->'formatId' is distinct from wanted->'formatId' then return false; end if;
 if wanted ? 'systemId' and candidate->>'requirement'<>'any' then
  if candidate->>'requirement'='unknown' then
   if not (filter->>'includeUnclassified')::boolean or (candidate ? 'systemId' and (
    candidate->'systemId' is distinct from wanted->'systemId' or candidate->'systemVersion' is distinct from wanted->'systemVersion'
    or candidate->'source' is distinct from wanted->'source')) then return false; end if;
  elsif candidate->'systemId' is distinct from wanted->'systemId' or candidate->'systemVersion' is distinct from wanted->'systemVersion'
    or candidate->'source' is distinct from wanted->'source' or candidate->>'requirement'<>'range' then return false; end if;
 end if;
 if wanted->>'requirement'='range' and candidate->>'requirement'<>'any'
  and not(candidate->>'requirement'='unknown' and (filter->>'includeUnclassified')::boolean)
  and ((candidate->>'min') is null or (candidate->>'max') is null or (candidate->>'max')::numeric<(wanted->>'min')::numeric or (candidate->>'min')::numeric>(wanted->>'max')::numeric) then return false; end if;
 for item in select * from jsonb_each(wanted->'metrics') loop
  actual:=(candidate->'metrics'->>item.key)::numeric;
  if actual is null then return false; end if;
  if right(item.key,3)='Min' then
   if (candidate->'metrics'->>(left(item.key,length(item.key)-3)||'Max')) is null or (candidate->'metrics'->>(left(item.key,length(item.key)-3)||'Max'))::numeric<item.value::text::numeric then return false; end if;
  elsif right(item.key,3)='Max' then
   if (candidate->'metrics'->>(left(item.key,length(item.key)-3)||'Min')) is null or (candidate->'metrics'->>(left(item.key,length(item.key)-3)||'Min'))::numeric>item.value::text::numeric then return false; end if;
  elsif actual>item.value::text::numeric then return false; end if;
 end loop;
 if exists(select from jsonb_each(wanted->'context') c where candidate->'context'->c.key is distinct from c.value) then return false; end if;
 return not wanted ? 'purpose' or candidate->'purpose'=wanted->'purpose';
exception when others then return false;
end $$;
revoke all on function sportmap.valid_sport_assessment(text,jsonb,text),sportmap.valid_sport_assessments(text,jsonb),sportmap.sport_domain_matches(jsonb,jsonb) from public,anon,authenticated,sportmap_discovery_reader;
grant execute on function sportmap.sport_domain_matches(jsonb,jsonb) to sportmap_discovery_reader;

create function public.sportmap_my_sport_domains() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_object_agg(sport_id,sport_domains),'{}'::jsonb) from sportmap.player_sports where user_id=auth.uid()
$$;
create function public.sportmap_save_discovery_profile_v3(
 target_city text,discovery_mode text,target_time text,target_style text,sport_ids text[],area_note text,
 nickname text,introduction text,sport_levels jsonb,target_cell text,sport_preferences jsonb,sport_domains jsonb
) returns text language plpgsql security definer set search_path='' as $$
declare result text; item record;
begin
 if auth.uid() is null or not sportmap.aa_profile_policy() then return 'forbidden'; end if;
 if jsonb_typeof(sport_domains) is distinct from 'object' then return 'invalid'; end if;
 for item in select * from jsonb_each(sport_domains) loop
  if not item.key=any(sport_ids) or not sportmap.valid_sport_assessments(item.key,item.value) then return 'invalid'; end if;
 end loop;
 result:=public.sportmap_save_discovery_profile_v2(target_city,discovery_mode,target_time,target_style,sport_ids,area_note,nickname,introduction,sport_levels,target_cell,sport_preferences);
 if result<>'saved' then return result; end if;
 for item in select * from jsonb_each(sport_domains) loop
  update sportmap.player_sports set sport_domains=item.value where user_id=auth.uid() and sport_id=item.key;
 end loop;
 return 'saved';
end $$;
revoke all on function public.sportmap_my_sport_domains(),public.sportmap_save_discovery_profile_v3(text,text,text,text,text[],text,text,text,jsonb,text,jsonb,jsonb) from public,anon,authenticated,sportmap_discovery_reader;
grant execute on function public.sportmap_my_sport_domains(),public.sportmap_save_discovery_profile_v3(text,text,text,text,text[],text,text,text,jsonb,text,jsonb,jsonb) to authenticated;

create function public.sportmap_find_players_v3(
 country text,target_sport text,search_cell text,radius_km integer,target_level text default null,target_time text default null,target_style text default null,
 domain_filter jsonb default null,include_avatar boolean default false
) returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb; cards jsonb; entry jsonb; assessments jsonb; output jsonb:='[]';
begin
 if auth.uid() is null or not sportmap.aa_profile_policy() then return jsonb_build_object('status','forbidden'); end if;
 if domain_filter is not null and (length(domain_filter::text)>6000 or jsonb_typeof(domain_filter)<>'object'
  or domain_filter-array['assessment','includeUnclassified']<>'{}'::jsonb or jsonb_typeof(domain_filter->'includeUnclassified') is distinct from 'boolean'
  or not sportmap.valid_sport_assessment(target_sport,domain_filter->'assessment','game') or target_level is not null)
 then return jsonb_build_object('status','invalid'); end if;
 result:=public.sportmap_find_players_in_area_v2(country,target_sport,search_cell,radius_km,target_level,target_time,target_style);
 if result->>'status'<>'ok' then return result; end if;
 for entry in select * from jsonb_array_elements(result->'players') loop
  if entry->>'anonymous'='true' then
   if domain_filter is null then output:=output||jsonb_build_array(entry); end if;
  else
   select ps.sport_domains into assessments from sportmap.player_profiles p join sportmap.player_sports ps on ps.user_id=p.user_id and ps.sport_id=target_sport where p.id=(entry->>'id')::uuid;
   if domain_filter is null or (jsonb_array_length(assessments)=0 and (domain_filter->>'includeUnclassified')::boolean)
    or exists(select from jsonb_array_elements(assessments) a where sportmap.sport_domain_matches(a,domain_filter)) then
    entry:=entry||jsonb_build_object('assessments',assessments);
    if include_avatar and public.sportmap_avatar_finder_current(auth.uid(),(entry->>'id')::uuid,target_sport) is not null then entry:=entry||'{"has_avatar":true}'::jsonb; end if;
    output:=output||jsonb_build_array(entry);
   end if;
  end if;
 end loop;
 return jsonb_set(result,'{players}',output);
end $$;
revoke all on function public.sportmap_find_players_v3(text,text,text,integer,text,text,text,jsonb,boolean) from public,anon,authenticated,sportmap_discovery_reader;
grant execute on function public.sportmap_find_players_v3(text,text,text,integer,text,text,text,jsonb,boolean) to authenticated;

create function public.sportmap_create_game_v3(
 request_id uuid,target_sport_id text,target_venue_id text,local_start timestamp without time zone,slots integer,game_level text,
 game_choices jsonb,game_description text,game_brief jsonb,source_intent uuid,game_domain jsonb,
 goalkeepers integer default null,outfield_players integer default null
) returns text language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid();new_id text:='game-'||request_id::text;previous sportmap.games%rowtype;result text;pair record;metrics jsonb:=coalesce(game_domain->'metrics','{}');
begin
 if actor is null or not sportmap.aa_profile_policy() then return 'forbidden'; end if;
 if not sportmap.valid_sport_assessment(target_sport_id,game_domain,'game') or game_domain is null then return 'invalid'; end if;
 if game_brief ?| array['dupr_min','dupr_max'] then return 'invalid_brief';end if;
 if game_choices ? 'format' and game_choices->>'format' is distinct from game_domain->>'formatId' then return 'invalid'; end if;
 if game_choices ? 'position' then
  if game_domain->'context' ? 'position' and game_domain->'context'->'position'<>game_choices->'position' then return 'invalid';end if;
  game_domain:=jsonb_set(game_domain,'{context,position}',game_choices->'position');
 end if;
 if (goalkeepers is null)<>(outfield_players is null) or (goalkeepers is not null and target_sport_id<>'football') then return 'invalid'; end if;
 if target_sport_id in ('running','cycling') then
  for pair in select * from (values('distanceKm','distance_km'),('paceMin','pace_min'),('paceMax','pace_max'),('speedMin','speed_min'),('speedMax','speed_max')) as mapping(domain_key,brief_key) loop
   if metrics ? pair.domain_key and game_brief ? pair.brief_key and metrics->pair.domain_key<>game_brief->pair.brief_key then return 'invalid_brief'; end if;
   if metrics ? pair.domain_key then game_brief:=game_brief||jsonb_build_object(pair.brief_key,metrics->pair.domain_key);
   elsif game_brief ? pair.brief_key then metrics:=metrics||jsonb_build_object(pair.domain_key,game_brief->pair.brief_key); end if;
  end loop;
  game_domain:=jsonb_set(game_domain,'{metrics}',metrics);
 end if;
 if not sportmap.valid_sport_assessment(target_sport_id,game_domain,'game') then return 'invalid'; end if;
 perform pg_advisory_xact_lock(hashtextextended('sportmap:create-game:'||actor::text,0));
 select * into previous from sportmap.games where id=new_id;
 if found and (previous.host_user_id is distinct from actor or previous.sport_id<>target_sport_id or previous.sport_domain is distinct from game_domain) then return 'invalid'; end if;
 if goalkeepers is not null then
  result:=public.sportmap_create_football_recruitment(request_id,target_venue_id,local_start,game_level,game_choices,game_description,game_brief,source_intent,goalkeepers,outfield_players);
 else result:=public.sportmap_create_game_v2(request_id,target_sport_id,target_venue_id,local_start,slots,game_level,game_choices,game_description,game_brief,source_intent); end if;
 if result='created' then update sportmap.games set sport_domain=game_domain where id=new_id and host_user_id=actor; end if;
 return result;
end $$;
revoke all on function public.sportmap_create_game_v3(uuid,text,text,timestamp,integer,text,jsonb,text,jsonb,uuid,jsonb,integer,integer) from public,anon,authenticated,sportmap_discovery_reader;
grant execute on function public.sportmap_create_game_v3(uuid,text,text,timestamp,integer,text,jsonb,text,jsonb,uuid,jsonb,integer,integer) to authenticated;

create or replace function public.sportmap_public_player_profile(target_profile uuid)
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('id',p.id,'name',coalesce(nullif(p.display_name,''),'SportMap'), 'bio',p.bio,
 'city',c.name_vi,'time',p.play_time,'style',p.play_style,'trust',sportmap.trust_summary(p.user_id),
 'has_avatar',not p.is_demo and exists(select from sportmap.avatar_uploads a where a.owner_id=p.user_id and a.media_slot=0 and a.state='active' and a.share_in_finder),
 'sports',coalesce((select jsonb_agg(jsonb_build_object('id',ps.sport_id,'level',ps.skill_level,'preference',ps.preference,'assessments',ps.sport_domains) order by ps.sport_id)
 from sportmap.player_sports ps where ps.user_id=p.user_id),'[]'::jsonb))
 from sportmap.player_profiles p join sportmap.cities c on c.id=p.city_id
 where p.user_id=sportmap.aa_public_recipient(auth.uid(),target_profile)
$$;

create or replace view sportmap.discovery_waitlist_games with (security_barrier = true) as
select g.id, g.sport_id, g.venue_id, g.title_vi, g.title_en, g.starts_at,
  g.open_slots, g.level, g.brief, g.game_choices, g.accepts_requests, g.sport_domain
from sportmap.games g
join sportmap.venues v on v.id = g.venue_id
join sportmap.cities c on c.id = v.city_id
join sportmap.countries country on country.code = c.country_code
where v.is_public
  and country.waitlist_enabled
  and g.status = 'open'
  and g.accepts_requests
  and g.open_slots = 0
  and g.starts_at > statement_timestamp()
  and g.starts_at <= statement_timestamp() + interval '30 days';
grant select(sport_domain) on sportmap.games to sportmap_discovery_reader;

create function sportmap.public_game_domain(target_game text) returns jsonb language sql stable security definer set search_path='' as $$
 select g.sport_domain from sportmap.games g where g.id=target_game and exists(select from sportmap.public_game(target_game))
$$;
revoke all on function sportmap.public_game_domain(text) from public,anon,authenticated,sportmap_discovery_reader;
grant execute on function sportmap.public_game_domain(text) to sportmap_discovery_reader;
notify pgrst,'reload schema';
