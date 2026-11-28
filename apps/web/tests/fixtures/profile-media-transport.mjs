import {createProfileMediaHandler} from '../../../../supabase/functions/_shared/profile-media.ts';

// Use the production processor and real DB functions; only Storage transport is
// in memory. This never connects to hosted Storage or uses a real service key.
export function profileMediaTransport({database,origin}){
 const objects=new Map(),service='local-media-processor-fixture';
 const handlers={};
 async function serviceRpc(name,body){
  const signatures={sportmap_avatar_begin:['actor','request_key','png_digest'],sportmap_avatar_activate:['actor','object_key'],sportmap_avatar_current:['actor'],sportmap_avatar_remove:['actor'],sportmap_avatar_finder_current:['actor','target_profile','target_sport']};
  const keys=signatures[name];if(!keys)return null;
  return database.begin(async tx=>{await tx.unsafe('set local role service_role');return (await tx.unsafe(`select public.${name}(${keys.map((_,i)=>'$'+(i+1)).join(',')}) value`,keys.map(key=>body[key])))[0].value;});
 }
 return async({request,response,url,bytes,body})=>{
  const serviceRequest=request.headers.apikey===service;
  if(url.pathname.startsWith('/storage/v1/object/')){
   if(!serviceRequest){response.writeHead(401);response.end();return true;}
   const id=url.pathname.split('/').at(-1);
   if(request.method==='POST'){objects.set(id,bytes);response.writeHead(200,{'content-type':'application/json'});response.end('{}');}
   else if(request.method==='GET'&&objects.has(id)){response.writeHead(200,{'content-type':'image/png'});response.end(objects.get(id));}
   else{response.writeHead(404);response.end();}return true;
  }
  const rpc=url.pathname.match(/^\/rest\/v1\/rpc\/(sportmap_avatar_[a-z_]+)$/)?.[1];
  if(serviceRequest&&rpc){const value=await serviceRpc(rpc,body);response.writeHead(200,{'content-type':'application/json'});response.end(JSON.stringify(value));return true;}
  const mode=url.pathname==='/functions/v1/sportmap-avatar'?'avatar':url.pathname==='/functions/v1/sportmap-finder-avatar'?'finder-avatar':null;
  if(!mode)return false;
  handlers[mode]??=createProfileMediaHandler({url:origin(),publishable:'sb_publishable_local_auth_test',secret:service},mode);
  const result=await handlers[mode](new Request(origin()+url.pathname,{method:request.method,headers:request.headers,...(['GET','HEAD'].includes(request.method)?{}:{body:bytes})}));
  response.writeHead(result.status,Object.fromEntries(result.headers));response.end(Buffer.from(await result.arrayBuffer()));return true;
 };
}
