// OSM facility input only. Never accept player profiles, home notes or device location.
export type VenueCandidate = {
  source_key: string; source_url: string; source_name: string | null; aliases: string[]; sport_ids: string[];
  longitude: number; latitude: number; geometry_method: "point" | "bounds-center";
  source_version: number; source_updated_at: string; extract_at: string;
  access_tag: string; branch: string | null; locality: Record<string,string>;
};
const sports: Readonly<Record<string,string>> = {
  soccer:"football",football:"football",badminton:"badminton",basketball:"basketball",tennis:"tennis",pickleball:"pickleball",
  running:"running",athletics:"running",cycling:"cycling",swimming:"swimming",billiards:"billiards",snooker:"billiards",
};
const facilities = new Set(["pitch","sports_centre","stadium","swimming_pool","track","park"]);
function publicText(value: unknown, max=160): string | null {
  if (typeof value!=="string") return null;
  const text=value.normalize("NFC").trim();
  if (!text || text.length>max || /[\u0000-\u001f\u007f]|https?:|www\.|@|(?:\d[\s().+-]*){9}/i.test(text)) return null;
  return text;
}
function sourceIdentity(value: unknown) {
  if (typeof value!=="string" || !/^[nwra][1-9]\d{0,18}$/.test(value)) return null;
  let kind=value[0], id=BigInt(value.slice(1));
  // Osmium area IDs are way ID * 2 or relation ID * 2 + 1.
  if (kind==="a") { kind=id%BigInt(2)===BigInt(0) ? "w" : "r"; id/=BigInt(2); }
  if (id<=BigInt(0)) return null;
  const type=kind==="n" ? "node" : kind==="w" ? "way" : "relation";
  return {source_key:`osm:${type}/${id}`,source_url:`https://www.openstreetmap.org/${type}/${id}`};
}
export function venueCandidate(feature: unknown, extractAt: string): VenueCandidate | null {
  if (!feature || typeof feature!=="object" || !Number.isFinite(Date.parse(extractAt))) return null;
  const f=feature as {id?:unknown;geometry?:{type?:string;coordinates?:unknown};properties?:Record<string,unknown>};
  const identity=sourceIdentity(f.id), p=f.properties;
  if (!identity || !p || !facilities.has(String(p.leisure)) || ["private","no","military"].includes(String(p.access))) return null;
  const sportIds=[...new Set(String(p.sport ?? "").toLowerCase().split(";").map(s=>sports[s.trim()]).filter(Boolean))].sort();
  if (!sportIds.length) return null;
  const points: number[][]=[];
  const collect=(value:unknown,depth=0):void=>{
    if (depth>5 || !Array.isArray(value)) return;
    if (value.length>=2 && typeof value[0]==="number" && typeof value[1]==="number") points.push([value[0],value[1]]);
    else for(const item of value) collect(item,depth+1);
  };
  if (!f.geometry || !["Point","Polygon","MultiPolygon","LineString","MultiLineString"].includes(f.geometry.type ?? "")) return null;
  collect(f.geometry.coordinates);
  if (!points.length || points.some(([x,y])=>!Number.isFinite(x)||!Number.isFinite(y)||x<101.8||x>116||y<7.8||y>23.5)) return null;
  let west=Infinity,east=-Infinity,south=Infinity,north=-Infinity;
  for(const [x,y] of points) {west=Math.min(west,x);east=Math.max(east,x);south=Math.min(south,y);north=Math.max(north,y);}
  const longitude=(west+east)/2,latitude=(south+north)/2;
  const version=Number(p["@version"]), stamp=Number(p["@timestamp"]);
  if (!Number.isSafeInteger(version) || version<1 || !Number.isSafeInteger(stamp) || stamp<=0 || stamp*1000>Date.parse(extractAt)) return null;
  const name=publicText(p["name:vi"]) ?? publicText(p.name);
  const aliases=[...new Set([p.name,p["name:vi"],p.alt_name,p.short_name,p.old_name,p.official_name]
    .flatMap(value=>typeof value==="string" ? value.split(";") : []).map(value=>publicText(value)).filter((value):value is string=>value!==null && value!==name))].slice(0,12);
  const locality: Record<string,string>={};
  for(const key of ["addr:province","addr:city","addr:district","addr:street"]) {
    const value=publicText(p[key]); if(value) locality[key]=value;
  }
  return {...identity,source_name:name,aliases,sport_ids:sportIds,longitude,latitude,
    geometry_method:f.geometry.type==="Point" ? "point" : "bounds-center",source_version:version,
    source_updated_at:new Date(stamp*1000).toISOString(),extract_at:new Date(extractAt).toISOString(),
    access_tag:publicText(p.access,32) ?? "unknown",branch:publicText(p.branch),locality};
}

export function preferredCandidate(previous: VenueCandidate | undefined, next: VenueCandidate): VenueCandidate {
  if (!previous || next.source_version>previous.source_version) return next;
  if (next.source_version<previous.source_version) return previous;
  return {...previous,aliases:[...new Set([...previous.aliases,...next.aliases])].slice(0,12),
    sport_ids:[...new Set([...previous.sport_ids,...next.sport_ids])].sort()};
}
