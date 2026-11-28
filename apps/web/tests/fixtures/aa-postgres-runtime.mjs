import assert from 'node:assert/strict';
import {execFile as callbackExecFile} from 'node:child_process';
import {promisify} from 'node:util';
import {randomUUID} from 'node:crypto';
import {setTimeout} from 'node:timers/promises';
import postgres from 'postgres';

const execFile=promisify(callbackExecFile);
// A brand-new ephemeral PostgreSQL cluster, with no existing volumes mounted. Existing Supabase
// containers/volumes and hosted DSNs are never read, reset, seeded or stopped.
export async function createAARealPostgres(t){
 assert.equal(process.platform,'linux','Run native Worker QA in Linux/WSL with Docker.');
 const endpoint=process.env.DOCKER_HOST??(await execFile('docker',['context','inspect','--format','{{.Endpoints.docker.Host}}'])).stdout.trim();
 assert.ok(endpoint.startsWith('unix://'),'Only a local Unix Docker daemon may run this fixture.');
 const name='sportmap-aa-runtime-'+randomUUID();
 const script='set -eu\numask 077\nprintf local-fixture-only > /tmp/aa-password\ninitdb -D /tmp/aa-pg -A scram-sha-256 -U postgres --pwfile=/tmp/aa-password >/dev/null\nprintf "host all all 0.0.0.0/0 scram-sha-256\\n" >> /tmp/aa-pg/pg_hba.conf\nexec postgres -D /tmp/aa-pg -c listen_addresses=* -c max_connections=100 -c shared_preload_libraries=pg_cron -c cron.database_name=postgres -c cron.launch_active_jobs=off';
 const {stdout}=await execFile('docker',['run','--detach','--rm','--pull=never','--name',name,'--label','sportmap.qa=aa-runtime','--user','postgres','--publish','127.0.0.1::5432','--entrypoint','/bin/sh','public.ecr.aws/supabase/postgres:17.11.0.011','-c',script]);
 const id=stdout.trim();assert.match(id,/^[a-f0-9]{64}$/);
 let client,closed=false;
 const close=async()=>{
  if(closed)return;closed=true;
  if(client)await client.end({timeout:1});
  // Only the exact container ID created above is eligible for cleanup.
  await execFile('docker',['stop','--time','2',id]);
 };
 t.after(close);
 const published=(await execFile('docker',['port',id,'5432/tcp'])).stdout.trim();assert.match(published,/^127\.0\.0\.1:\d+$/);
 const connection=new URL('postgres://postgres@'+published+'/postgres?sslmode=disable');connection.password='local-fixture-only';
 client=postgres(connection.href,{max:1,prepare:false,fetch_types:false,connect_timeout:1});
 try{
  for(let attempt=0;;attempt++){
   try{await client.unsafe('select 1');break;}catch(error){if(attempt>=80||['28000','28P01'].includes(error.code))throw error;await setTimeout(100);}
  }
 }catch(error){await close();throw error;}
 return {engine:{exec:sql=>client.unsafe(sql).simple(),query:async(sql,parameters=[])=>({rows:await client.unsafe(sql,parameters)}),close},
  server:{start:async()=>{},stop:async()=>{},getServerConn:()=>published,getStats:()=>({backend:'native PostgreSQL 17/PostGIS, independent sessions',ownedContainer:name})}};
}

export async function restoreFixtureDatabase(source,target) {
 const sourceName=source.server.getStats().ownedContainer;
 const targetName=target.server.getStats().ownedContainer;
 for (const name of [sourceName,targetName]) assert.match(name,/^sportmap-aa-runtime-[a-f0-9-]{36}$/);
 assert.notEqual(sourceName,targetName);

 // A database archive does not contain cluster roles. Create fixture roles
 // before restoring their object grants and RLS policies.
 const roles=(await source.engine.query("select rolname from pg_roles where rolname<>'postgres' and rolname !~ '^pg_' order by rolname")).rows;
 for (const {rolname} of roles) {
  assert.match(rolname,/^(anon|authenticated|service_role|sportmap_[a-z0-9_]+)$/);
  await target.engine.exec('create role "'+rolname+'" nologin');
 }
 const args=(name,command,interactive=false)=>[
  "exec",...(interactive?["-i"]:[]),name,"sh","-c",'export PGPASSWORD="$(cat /tmp/aa-password)"; exec "$@"',
  "fixture-db",...command,
 ];
 const archive=await execFile("docker",args(sourceName,["pg_dump","-U","postgres","-d","postgres","-Fc"]),
  {encoding:"buffer",maxBuffer:24*1024*1024});
 assert.ok(archive.stdout.length>10_000);
 await new Promise((resolve,reject)=>{
  const restore=callbackExecFile("docker",args(targetName,["pg_restore","-U","postgres","-d","postgres","--exit-on-error"],true),
   (error,_stdout,stderr)=>error?reject(new Error(stderr,{cause:error})):resolve());
  restore.stdin.on("error",reject);
  restore.stdin.end(archive.stdout);
 });
}
