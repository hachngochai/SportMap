import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createProfileMediaHandler} from '../../../supabase/functions/_shared/profile-media.ts';
test('media rejects restricted users before service-role image access and fails closed',async t=>{
 let allow=false,status=200,reads=0;
 t.mock.method(console,'error',()=>{});
 t.mock.method(globalThis,'fetch',async url=>{
  const path=new URL(url).pathname;
  if(path==='/auth/v1/user')return Response.json({id:'8165e857-75a9-4a70-a455-e9c67762fc4b'});
  if(path==='/rest/v1/rpc/sportmap_account_access')return Response.json(allow,{status});
  reads++;throw new Error('Unexpected privileged read');
 });
 const handler=createProfileMediaHandler({url:'https://test.example',publishable:'sb_publishable_test',secret:'sb_secret_test'},'avatar');
 const request=()=>new Request('https://test.example/avatar',{headers:{Authorization:'Bearer test-token'}});
 assert.equal((await handler(request())).status,403);assert.equal(reads,0);
 status=503;assert.equal((await handler(request())).status,503);assert.equal(reads,0);
});
