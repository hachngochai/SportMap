import {createHash} from "node:crypto";
import {createReadStream} from "node:fs";
import {readFile,stat,writeFile} from "node:fs/promises";
import {createInterface} from "node:readline";
import {resolve} from "node:path";
import {parseArgs,parseEnv} from "node:util";
import postgres from "postgres";
import {venueCandidate,preferredCandidate} from "../src/modules/map/venue-import.ts";

const {values}=parseArgs({options:{input:{type:"string"},"extract-at":{type:"string"},output:{type:"string"},apply:{type:"boolean",default:false}}});
if (!values.input || !values["extract-at"]) throw new Error("Use --input sports.geojsonseq --extract-at <source timestamp> [--output candidates.jsonl] [--apply]. Default is dry-run.");
if ((await stat(values.input)).size>100_000_000) throw new Error("Input exceeds the bounded sport-only import size.");
const candidates=new Map(); let features=0, rejected=0;
for await(const line of createInterface({input:createReadStream(values.input),crlfDelay:Infinity})) {
  if (!line.trim()) continue;
  features++;
  const candidate=venueCandidate(JSON.parse(line.replace(/^\u001e/,"")),values["extract-at"]);
  if (!candidate) {rejected++;continue;}
  candidates.set(candidate.source_key,preferredCandidate(candidates.get(candidate.source_key),candidate));
}
const rows=[...candidates.values()].sort((a,b)=>a.source_key.localeCompare(b.source_key));
if (rows.length>50_000) throw new Error("Candidate count exceeds the bounded import size.");
if (values.output) {
  if (resolve(values.output)===resolve(values.input)) throw new Error("Output must not replace the source extract.");
  await writeFile(values.output,rows.map(row=>JSON.stringify(row)).join("\n")+"\n",{flag:"wx"});
}
if (values.apply) {
  const env=parseEnv(await readFile(new URL("../../../.local/supabase.env",import.meta.url),"utf8"));
  const url=new URL(env.DB_URL);
  if (url.protocol!=="postgresql:" || url.hostname!=="127.0.0.1" || url.port!=="54322" || url.pathname!=="/postgres" || url.username!=="postgres") throw new Error("This importer only stages candidates on the SportMap local database.");
  const sql=postgres(url.toString(),{max:1,connect_timeout:5,onnotice(){}});
  try {
    await sql.begin(async tx=>{
      const validSports=new Set((await tx`select id from sportmap.sports`).map(row=>row.id));
      if (rows.some(row=>row.sport_ids.some(id=>!validSports.has(id)))) throw new Error("Apply the sport catalog migrations first.");
      for(let i=0;i<rows.length;i+=200) {
        const batch=rows.slice(i,i+200).map(row=>({...row,snapshot_hash:createHash("sha256").update(JSON.stringify({...row,extract_at:undefined})).digest("hex")}));
        await tx`insert into sportmap.venue_import_candidates as current
          (source_key,country_code,source_url,source_name,aliases,sport_ids,point,geometry_method,source_version,source_updated_at,extract_at,access_tag,branch,locality,snapshot_hash)
          select item.source_key,'VN',item.source_url,item.source_name,item.aliases,item.sport_ids,
            extensions.st_setsrid(extensions.st_makepoint(item.longitude,item.latitude),4326),item.geometry_method,
            item.source_version,item.source_updated_at,item.extract_at,item.access_tag,item.branch,item.locality,item.snapshot_hash
          from jsonb_to_recordset(${tx.json(batch)}) as item(source_key text,source_url text,source_name text,aliases jsonb,sport_ids text[],longitude float8,latitude float8,
            geometry_method text,source_version bigint,source_updated_at timestamptz,extract_at timestamptz,access_tag text,branch text,locality jsonb,snapshot_hash text)
          on conflict(source_key) do update set source_url=excluded.source_url,source_name=excluded.source_name,aliases=excluded.aliases,sport_ids=excluded.sport_ids,
            point=excluded.point,geometry_method=excluded.geometry_method,source_version=excluded.source_version,source_updated_at=excluded.source_updated_at,
            extract_at=excluded.extract_at,access_tag=excluded.access_tag,branch=excluded.branch,locality=excluded.locality,snapshot_hash=excluded.snapshot_hash,last_seen_at=clock_timestamp(),
            review_status=case when current.snapshot_hash=excluded.snapshot_hash then current.review_status else 'pending' end,
            review_note=case when current.snapshot_hash=excluded.snapshot_hash then current.review_note else '' end
          where excluded.source_version>=current.source_version`;
      }
    });
  } finally {await sql.end();}
}
const bySport={};for(const row of rows)for(const id of row.sport_ids)bySport[id]=(bySport[id]??0)+1;
console.log(JSON.stringify({mode:values.apply ? "staged-local" : "dry-run",features,rejected,candidates:rows.length,named:rows.filter(row=>row.source_name).length,bySport,published:0}));
