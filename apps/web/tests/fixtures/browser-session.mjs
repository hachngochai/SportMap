import { hasAuthCookie } from "../../src/modules/auth/config.ts";

export function browserSessionCookies(header, origin) {
  return header.split("; ").map(part => {
    const separator = part.indexOf("=");
    const name = part.slice(0, separator);
    return {name,value:part.slice(separator+1),url:origin,httpOnly:hasAuthCookie([{name}])};
  });
}
