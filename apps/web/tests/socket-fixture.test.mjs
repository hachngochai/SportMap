import test from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {PGLiteSocketServer} from '@electric-sql/pglite-socket';
import postgres from 'postgres';
import {serializeSocketExchanges} from './fixtures/serial-socket.mjs';

test('an abruptly disconnected transaction owner cannot strand another fixture client or leak its transaction', {timeout:15000},async()=>{
 const db=new PGlite();await db.exec('create table fixture_values(value text)');
 const server=new PGLiteSocketServer({db,host:'127.0.0.1',port:0,maxConnections:5});serializeSocketExchanges(server);await server.start();
 const url='postgres://postgres@'+server.getServerConn()+'/postgres?sslmode=disable';
 const owner=postgres(url,{max:1,prepare:true,fetch_types:false}),reader=postgres(url,{max:1,prepare:true,fetch_types:false});
 try{
  await owner.unsafe('begin');await owner.unsafe("insert into fixture_values values('must roll back')");
  // This is a pinned, isolated socket adapter. Destroy its first TCP handler
  // without a protocol Terminate message, as canceled Worker requests can do.
  const ownedHandler=[...server.handlers][0];assert.ok(ownedHandler.socket);
  const read=reader.unsafe('select count(*)::int n from fixture_values');
  ownedHandler.socket.destroy();
  let timer;try{const result=await Promise.race([read,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('Disconnected fixture owner stranded the next client')),3000);})]);assert.equal(result[0].n,0);}finally{clearTimeout(timer);}
 }finally{
  await owner.end({timeout:0});await reader.end({timeout:0});await server.stop();await db.close();
 }
});
