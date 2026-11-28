import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,readFile,stat,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {setTimeout} from 'node:timers/promises';

// Switch the existing isolated HTTP fixture to the actual OpenNext/workerd
// bundle after its synthetic Auth sessions are prepared. Never reads pilot
// credentials/config, binds public routes, or invokes remote Wrangler mode.
export async function startAAWorkerRuntime({origin,providerUrl,databaseAddress,onOutput,geocoderUrl,databaseUsername='postgres',
  databasePassword='local-fixture-only',localVars={}}){
 assert.equal(process.platform,'linux','Run the Worker fixture in Linux/WSL.');
 const local=url=>{const value=new URL(url);assert.equal(value.hostname,'127.0.0.1');assert.equal(value.protocol,'http:');return value;};
 const target=local(origin);local(providerUrl);
 assert.match(databaseAddress,/^127\.0\.0\.1:\d+$/);
 const app=fileURLToPath(new URL('../../',import.meta.url));
 await stat(join(app,'.open-next/worker.js'));
 const sample=JSON.parse(await readFile(join(app,'wrangler.jsonc'),'utf8'));
 const folder=await mkdtemp(join(tmpdir(),'sportmap-aa-worker-'));
 const connection=new URL(`postgres://postgres@${databaseAddress}/postgres?sslmode=disable`);connection.password=databasePassword;
 connection.username=databaseUsername;
 const config={name:'sportmap-aa-local-fixture',main:join(app,'cloudflare-worker.mjs'),
  compatibility_date:sample.compatibility_date,compatibility_flags:sample.compatibility_flags,
  minify:sample.minify,workers_dev:false,preview_urls:false,
  assets:{directory:join(app,'.open-next/assets'),binding:'ASSETS'},
  vars:{...sample.vars,DISCOVERY_SOURCE:'database',SPORTMAP_AUTH_ENABLED:'true',SPORTMAP_AA_ENABLED:'true',SPORTMAP_SESSION_LOCATIONS_ENABLED:process.env.SPORTMAP_V5_LOCATIONS_UI==='1'?'true':'false',SPORTMAP_GROUPS_ENABLED:process.env.SPORTMAP_V5_LOCATIONS_UI==='1'?'true':'false',SPORTMAP_REQUEST_METRICS_ENABLED:process.env.SPORTMAP_V5_LOCATIONS_UI==='1'?'true':'false',SPORTMAP_DISCOVERY_V2_ENABLED:process.env.SPORTMAP_V2_UI==='1'?'true':'false',DISCOVERY_WAITLIST_ENABLED:'true',SPORTMAP_AVATAR_ENABLED:'true',SUPABASE_PUBLISHABLE_KEY:'sb_publishable_local_auth_test',...localVars,APP_ORIGIN:origin,SUPABASE_URL:providerUrl},
  ratelimits:sample.ratelimits,
  hyperdrive:[{binding:'SPORTMAP_DB',id:'00000000000000000000000000000000',localConnectionString:connection.href}]};
 if (process.env.SPORTMAP_V5_LOCATIONS_UI === "1" || process.env.SPORTMAP_V4_COMPLETE_UI === "1") config.vars.SPORTMAP_FINDER_AVATAR_ENABLED = "true";
 if (geocoderUrl) {
  assert.equal(geocoderUrl,"https://"+local(providerUrl).host+"/search");
  config.vars.GEOCODER_PROVIDER = "nominatim";
  config.vars.GEOCODER_NOMINATIM_SEARCH_URL = geocoderUrl;
 }
 const path=join(folder,'wrangler.json');await writeFile(path,JSON.stringify(config),{mode:0o600});
 const child=spawn(process.execPath,[join(app,'node_modules/wrangler/bin/wrangler.js'),'dev','--local','--config',path,'--ip','127.0.0.1','--port',target.port,'--inspector-port','0','--persist-to',join(folder,'state'),'--local-protocol','http','--show-interactive-dev-session=false'],{
  cwd:app,detached:true,stdio:['ignore','pipe','pipe'],
  env:{...process.env,CLOUDFLARE_API_TOKEN:'',CLOUDFLARE_ACCOUNT_ID:'',WRANGLER_SEND_METRICS:'false',CI:'true'},
 });
 let output='';for(const stream of [child.stdout,child.stderr])stream.on('data',data=>{output=(output+data).slice(-20000);onOutput?.(String(data));});
 const close=async()=>{if(child.exitCode===null&&child.signalCode===null){process.kill(-child.pid,'SIGTERM');await once(child,'exit');}};
 try{
  for(let attempt=0;;attempt++){
   if(await fetch(origin+'/login',{redirect:'manual',signal:AbortSignal.timeout(2000)}).then(r=>r.status===200,()=>false))break;
   assert.ok(attempt<120&&child.exitCode===null,'Local Worker failed to start.\n'+output);
   await setTimeout(100);
  }
 }catch(error){await close();throw error;}
 return {close};
}
