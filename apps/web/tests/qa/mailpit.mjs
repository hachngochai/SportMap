import {delay} from "./lib.mjs";
export async function mailpitCode(config,email,since) {
 if(config.target!=="local"||config.mailpit!=="http://127.0.0.1:55324")throw new Error("Mailpit is isolated-local only.");
 for(let n=0;n<30;n++){
  const response=await fetch(config.mailpit+"/api/v1/messages");
  if(!response.ok)throw new Error("Mailpit unavailable.");
  const data=await response.json();
  const message=data.messages.find(m=>(m.To??[]).some(to=>to.Address===email)&&Date.parse(m.Created)>=since-1000);
  if(message){
   const detail=await(await fetch(config.mailpit+"/api/v1/message/"+message.ID)).json();
   const code=detail.Text?.match(/\b(\d{6})\b/)?.[1]??detail.HTML?.match(/\b(\d{6})\b/)?.[1];
   if(code)return code;
  }
  await delay(300);
 }
 throw new Error("No fresh OTP arrived in isolated Mailpit.");
}
