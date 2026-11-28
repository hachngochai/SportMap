import {createReadStream} from 'node:fs';
import {createInterface} from 'node:readline';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import postgres from 'postgres';

const catalogVersion = 'vn-2026-11-17-8b78ba5';
const formerHoChiMinhDistrict = (number, members, extraAliases = []) => ({
 id: `vn:familiar:quan-${number}-cu`, label: `Quận ${number} (cũ)`, parent: 'vn:province:79',
 aliases: [`Quận ${number}`, `Q${number}`, `District ${number}`, `Former District ${number}`, ...extraAliases],
 source: 'https://datafiles.chinhphu.vn/cpp/files/vbpq/2025/6/1685-nq.signed.pdf',
 version: 'vn-familiar-1685-8b78ba5-v1',
 members: members.map(([code, name]) => ({ id: `vn:commune:${code}`, label: `Phường ${name}` })),
});

// Article 1, clauses 1–13. These unions account for all wards in each former district.
// District 6 is excluded because Bình Phú also contains territory from District 8.
const reviewedFamiliar = [
 formerHoChiMinhDistrict(1, [
  [26737, 'Tân Định'], [26740, 'Sài Gòn'], [26743, 'Bến Thành'], [26758, 'Cầu Ông Lãnh'],
 ], ['Quận Một']),
 formerHoChiMinhDistrict(3, [[27154, 'Bàn Cờ'], [27139, 'Xuân Hoà'], [27142, 'Nhiêu Lộc']]),
 formerHoChiMinhDistrict(4, [[27259, 'Xóm Chiếu'], [27265, 'Khánh Hội'], [27286, 'Vĩnh Hội']]),
 formerHoChiMinhDistrict(5, [[27301, 'Chợ Quán'], [27316, 'An Đông'], [27343, 'Chợ Lớn']]),
];

export async function importReviewedFamiliarRegions(db) {
 for (const region of reviewedFamiliar) {
  const { rows } = await db.query(`with footprint as (
    select extensions.st_multi(extensions.st_union(r.geometry)) as geometry
    from sportmap.search_regions r
    join jsonb_to_recordset($7::text::jsonb) member(id text,label text) on member.id=r.id and member.label=r.label
    where r.parent_id=$2 and r.kind='commune' and r.country_code='VN' and r.catalog_version=$6
    having count(*)=jsonb_array_length($7::text::jsonb)
   ) insert into sportmap.search_regions(id,country_code,kind,parent_id,label,aliases,catalog_version,source_url,geometry)
    select $1,'VN','familiar',parent.id,$3,$4::text::jsonb,$5,$8,footprint.geometry
    from footprint join sportmap.search_regions parent on parent.id=$2 and parent.kind='province' and parent.catalog_version=$6
    where extensions.st_covers(parent.geometry,footprint.geometry)
    on conflict(id) do update set geometry=excluded.geometry,label=excluded.label,aliases=excluded.aliases,
      catalog_version=excluded.catalog_version,source_url=excluded.source_url
      where search_regions.kind='familiar' and search_regions.country_code=excluded.country_code and search_regions.parent_id=excluded.parent_id
    returning id`, [region.id,region.parent,region.label,JSON.stringify(region.aliases),region.version,catalogVersion,
    JSON.stringify(region.members),region.source]);
  if (rows.length !== 1) throw new Error('Reviewed geographic source changed for ' + region.id);
 }
}

export async function importSearchRegions(db,path,{writeCities=false,withFamiliar=false}={}){
 let count=0,provinces=0,communes=0;const hash=createHash('sha256');
 const lines=createInterface({input:createReadStream(path),crlfDelay:Infinity});
 for await(const line of lines){
  if(!line.trim())continue;hash.update(line+'\n');const row=JSON.parse(line);
  if(!/^vn:(province|commune):\d{2,5}$/.test(row.id)||row.catalogVersion!==catalogVersion||!row.sourceUrl.endsWith('8b78ba5118715e1fa81769286724db79346abf52'))throw new Error('Unrecognized source record');
  if(db)await db.query(`insert into sportmap.search_regions(id,country_code,kind,parent_id,label,aliases,catalog_version,source_url,geometry)
   values($1,'VN',$2,$3,$4,$5::text::jsonb,$6,$7,extensions.st_multi(extensions.st_collectionextract(extensions.st_makevalid(extensions.st_setsrid(extensions.st_geomfromgeojson($8::text),4326)),3)))
   on conflict(id) do update set label=excluded.label,aliases=excluded.aliases,catalog_version=excluded.catalog_version,source_url=excluded.source_url,geometry=excluded.geometry`,[row.id,row.kind,row.parentId,row.label,JSON.stringify(row.aliases),row.catalogVersion,row.sourceUrl,JSON.stringify(row.geometry)]);
  count++;if(row.kind==='province')provinces++;else communes++;
 }
 if(count!==3355||provinces!==34||communes!==3321)throw new Error('Catalog coverage is incomplete');
 const sha256=hash.digest('hex');if(sha256!=='8923411e0ce26b8f01a2f4587fd2da680c2be5db1a0c7b8810566de1f68a3d15')throw new Error('Prepared catalog differs from pinned data');
 if(db&&writeCities)await db.exec(`insert into sportmap.cities(id,name_vi,name_en,time_zone,currency,center,bounds,country_code,search_region_id)
  select 'vn-province-'||split_part(id,':',3),label,label,'Asia/Ho_Chi_Minh','VND',extensions.st_pointonsurface(geometry),extensions.st_envelope(geometry),'VN',id from sportmap.search_regions where kind='province'
  on conflict(id) do nothing`);
 if(db&&withFamiliar)await importReviewedFamiliarRegions(db);
 return {count,provinces,communes,sha256,source:'8b78ba5118715e1fa81769286724db79346abf52',geometry:'reference polygons, repaired with PostGIS ST_MakeValid; no simplification',
  ...(withFamiliar?{reviewedFamiliar:reviewedFamiliar.map(({id,version,source})=>({id,version,source}))}:{})};
}
if(process.argv[1]&&resolve(process.argv[1])===resolve(fileURLToPath(import.meta.url))){
 const args=process.argv.slice(2),path=args.find(a=>!a.startsWith('--'));if(!path)throw new Error('Pass prepared NDJSON; default is dry-run. --apply-local imports only a loopback database, atomically.');
 const withFamiliar=args.includes('--with-familiar');
 let client;try{
  if(args.includes('--apply-local')){const url=new URL(process.env.DATABASE_URL??'');if(!['127.0.0.1','localhost','[::1]'].includes(url.hostname))throw new Error('This command accepts local databases only');client=postgres(url.href,{max:1});
   const result=await client.begin(async tx=>importSearchRegions({query:async(q,p=[])=>({rows:await tx.unsafe(q,p)}),exec:q=>tx.unsafe(q).simple()},path,{writeCities:true,withFamiliar}));console.log(JSON.stringify({...result,applied:true}));
  }else console.log(JSON.stringify({...await importSearchRegions(null,path,{withFamiliar}),applied:false}));
 }finally{await client?.end();}
}
