import { Suspense } from "react";
import { connection } from "next/server";
import { discoveryV2Vi } from "@/i18n/discovery-v2-vi";
import { loadDiscoveryPage } from "@/modules/map/discovery-service";
import { Explore } from "@/modules/map/explore";
import { RouteSkeleton } from "./route-skeleton";

async function HomeContent({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}) {
  await connection();
  const params=await searchParams,query=new URLSearchParams();
  for(const key of ['q','filters','view','tab','sport'])if(typeof params[key]==='string')query.set(key,params[key]);
  return <Explore data={await loadDiscoveryPage('https://sportmap.invalid/?'+query.toString())} />;
}

export default function HomePage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}) {
  return <Suspense fallback={<RouteSkeleton title={discoveryV2Vi.title} />}><HomeContent searchParams={searchParams} /></Suspense>;
}
