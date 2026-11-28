import { createConnection } from "node:net";
import { pathToFileURL } from "node:url";

export function localPortIsListening(port) {
  if (!Number.isInteger(port) || port < 1 || port > 65535) return Promise.reject(new Error("Invalid local port."));
  return new Promise((resolve,reject)=>{
    const socket=createConnection({host:"127.0.0.1",port});
    const finish=(error,listening)=>{ socket.destroy(); error ? reject(error) : resolve(listening); };
    socket.once("connect",()=>finish(null,true));
    socket.once("error",error=>finish(error.code==="ECONNREFUSED" ? null : error,false));
    socket.setTimeout(1000,()=>finish(new Error("Local port probe timed out.")));
  });
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  try { process.exitCode=await localPortIsListening(Number(process.argv[2])) ? 1 : 0; }
  catch { console.error("Unable to check the local preview port."); process.exitCode=2; }
}
