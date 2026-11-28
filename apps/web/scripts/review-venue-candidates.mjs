import {readFile,writeFile,stat} from "node:fs/promises";
import {parseArgs,parseEnv} from "node:util";
import postgres from "postgres";
async function main() {
const {values}=parseArgs({options:{list:{type:"boolean"},after:{type:"string"},sport:{type:"string"},source:{type:"string"},output:{type:"string"},review:{type:"string"},apply:{type:"boolean",default:false}}});
if (Number(Boolean(values.list))+Number(Boolean(values.source))+Number(Boolean(values.review))!==1 || (values.apply && !values.review)) throw new Error("Choose --list [--sport id] [--after source-key], --source key --output .local/file.json, or --review decision.json [--apply]. Review defaults to transaction rollback.");
const env=parseEnv(await readFile(new URL("../../../.local/supabase.env",import.meta.url),"utf8"));
const url=new URL(env.DB_URL);
if(url.protocol!=="postgresql:" || url.hostname!=="127.0.0.1" || url.port!=="54322" || url.pathname!=="/postgres" || url.username!=="postgres") throw new Error("Review only operates on the SportMap local database.");
const sql=postgres(url.toString(),{max:1,connect_timeout:5,onnotice(){}});
try {
  if(values.list) {
    const rows=await sql`select source_key,source_name,source_url,sport_ids,source_version,snapshot_hash,review_status
      from sportmap.venue_import_candidates where source_key>${values.after??''} and source_name is not null
      and review_status='pending' and (${values.sport??null}::text is null or ${values.sport??null}=any(sport_ids)) order by source_key limit 20`;
    console.log(JSON.stringify({candidates:rows,nextAfter:rows.length===20 ? rows.at(-1).source_key : null}));
  } else if(values.source) {
    if(!values.output) throw new Error("Use --output to save the public-facility details locally; coordinates are not printed to logs.");
    const [row]=await sql`select source_key,source_url,source_name,aliases,sport_ids,source_version,source_updated_at,extract_at,snapshot_hash,access_tag,branch,locality,
      geometry_method,extensions.st_x(point) as longitude,extensions.st_y(point) as latitude,review_status,venue_id
      from sportmap.venue_import_candidates where source_key=${values.source}`;
    if(!row) throw new Error("Candidate not found.");
    const nearby=await sql`select v.id,v.name,v.area,v.city_id from sportmap.venues v join sportmap.venue_import_candidates c on c.source_key=${values.source}
      where extensions.st_dwithin(v.point::extensions.geography,c.point::extensions.geography,500) order by v.id limit 30`;
    const cities=await sql`select c.id,c.name_vi from sportmap.cities c join sportmap.venue_import_candidates v on v.source_key=${values.source}
      where c.country_code=v.country_code and extensions.st_covers(c.bounds,v.point) order by c.id`;
    await writeFile(values.output,JSON.stringify({candidate:row,nearby,cities},null,2)+"\n",{flag:"wx"});
    console.log(JSON.stringify({exported:1,published:0}));
  } else {
    if((await stat(values.review)).size>16000) throw new Error("Review file is too large.");
    const review=JSON.parse(await readFile(values.review,"utf8"));
    if(!review || typeof review!=="object" || Object.keys(review).some(key=>!["source_key","expected_hash","decision","review"].includes(key))
      || typeof review.source_key!=="string" || typeof review.expected_hash!=="string" || !["approve","reject"].includes(review.decision)) throw new Error("Invalid review file.");
    class DryRun extends Error {constructor(result){super("dry-run");this.result=result;}}
    let result;
    try {
      await sql.begin(async tx=>{
        const [row]=await tx`select sportmap.review_venue_candidate(${review.source_key},${review.expected_hash},${review.decision},${tx.json(review.review??null)}) as result`;
        result=row.result;
        if(!values.apply) throw new DryRun(result);
      });
    } catch(error) {if(!(error instanceof DryRun)) throw error;result=error.result;}
    console.log(JSON.stringify({mode:values.apply?"applied-local":"dry-run-rolled-back",result}));
    if(!["approved","rejected"].includes(result)) process.exitCode=1;
  }
} finally {await sql.end();}

}
main().catch(()=>{console.error("Venue review failed. Check the command, local database and review file; no database parameters are logged.");process.exitCode=1;});
