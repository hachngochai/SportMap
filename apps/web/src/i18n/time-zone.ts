import { redesignVi } from "./redesign-vi";
import { timeDomainVi } from "./time-domain-vi";

const vietnam = new Set(["Asia/Ho_Chi_Minh","Asia/Saigon"]);
const names: Record<string,string> = {
  "Asia/Bangkok":"Giờ Thái Lan",
  "Asia/Singapore":"Giờ Singapore",
  "Asia/Tokyo":"Giờ Nhật Bản",
  "Europe/London":"Giờ London",
  "America/New_York":"Giờ New York",
  UTC:"UTC",
};

export function sameTimeZone(left: string, right: string) {
  return left === right || (vietnam.has(left) && vietnam.has(right));
}

const offsetFormats = new Map<string, Intl.DateTimeFormat>();

export function timeZoneLabel(zone: string) {
  if (vietnam.has(zone)) return redesignVi.profile.vietnamTime;
  if (Object.hasOwn(names,zone)) return names[zone];
  try {
    let format = offsetFormats.get(zone);
    if (!format) {
      format = new Intl.DateTimeFormat("vi-VN",{timeZone:zone,timeZoneName:"shortOffset"});
      if (offsetFormats.size >= 32) offsetFormats.clear();
      offsetFormats.set(zone,format);
    }
    return format.formatToParts(new Date()).find(part => part.type === "timeZoneName")?.value ?? timeDomainVi.unknown;
  } catch { return timeDomainVi.unknown; }
}
