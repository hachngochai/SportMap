import {spawn} from "node:child_process";
import path from "node:path";
import {repo,delay} from "./lib.mjs";
export async function withLocalWeb(fn){
 const url="http://127.0.0.1:3310";
 const existing=await fetch(url,{signal:AbortSignal.timeout(700)}).then(()=>true,()=>false);
 if(existing)throw new Error("Port3310 is already in use. Stop only the owned QA web process before running this command.");
 const child=spawn(process.execPath,[path.join(repo,"apps/web/tests/qa/web.mjs")],{cwd:repo,env:process.env,stdio:"ignore"});
 let exited=false;child.once("exit",()=>{exited=true;});
 try{
  let ready=false;
  for(let i=0;i<100;i++){
   if(exited)throw new Error("Owned QA web server failed to start.");
   ready=await fetch(url,{signal:AbortSignal.timeout(1000)}).then(r=>r.ok,()=>false);
   if(ready)break;
   await delay(200);
  }
  if(!ready)throw new Error("QA server did not become ready.");
  return await fn();
 }finally{
  if(!exited)child.kill("SIGTERM");
  for(let i=0;i<20&&!exited;i++)await delay(100);
  if(!exited)child.kill("SIGKILL");
 }
}
