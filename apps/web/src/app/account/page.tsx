import {IntentLink as Link} from "@/modules/ui/intent-link";
import {notFound,redirect} from "next/navigation";
import {authConfig} from "@/modules/auth/config";
import {createAuthClient,getSessionUser} from "@/modules/auth/server";
import {ownPlayerDetails} from "@/modules/players/own-details";
import {playerCatalog,playerDiscoveryEnabled} from "@/modules/players/service";
import type {Profile,ProfileDetails,DiscoveryMode} from "@/modules/players/types";
import {ProfileSummary} from "@/modules/players/profile-summary";
import {PageContainer,PageHeader} from "@/modules/ui/page";
import {profileVi as copy} from "@/i18n/profile-vi";
import {coreVi} from "@/i18n/core-vi";
import {coreFeaturesEnabled} from "@/config/features";
import { Award, Lock, Mail, MapPin, ShieldCheck, Trash2 } from "lucide-react";
import {aaEnabled} from "@/config/aa";
import {VisibilityQuickToggle} from "@/modules/players/visibility-quick-toggle";
import {signInDestination} from "@/modules/auth/destination";
import {sessionLocationsEnabled} from "@/config/session-locations";
import {pickleballV5Vi} from "@/i18n/pickleball-v5-vi";
import {readOnboarding} from "@/modules/onboarding/server";
import {onboardingPath} from "@/modules/onboarding/contract";
import {v6Vi} from "@/i18n/v6-vi";
import {MascotCelebration} from "@/modules/ui/mascot-celebration";
export const metadata={robots:{index:false,follow:false}};

export default async function AccountPage({searchParams}:{searchParams:Promise<{profile?:string;from?:string;returnTo?:string}>}){
 const params=await searchParams,context=new URLSearchParams();if(params.from==="players")context.set("from","players");if(params.returnTo&&signInDestination(params.returnTo)===params.returnTo)context.set("returnTo",params.returnTo);
 const editPath="/account/edit"+(context.size?"?"+context.toString():"");
 if(!authConfig())notFound();
 const [user,client,enabled,hasCore,hasSessionPlans,aa,catalog]=await Promise.all([
  getSessionUser(),createAuthClient(),playerDiscoveryEnabled(),coreFeaturesEnabled(),sessionLocationsEnabled(),aaEnabled(),playerCatalog(),
 ]);
 if(!user)redirect("/login?next="+encodeURIComponent("/account"+(context.size?"?"+context.toString():"")));
 const avatarEnabled = process.env.SPORTMAP_AVATAR_ENABLED === "true";
 type AccountSnapshot = {
  profile: Profile | null;
  details: ProfileDetails | null;
  mode: DiscoveryMode | null;
  trust: { score: number | null; attended: number; absent: number } | null;
  availability: unknown;
  domains: unknown;
 };
 let profile: Profile | null = null;
 let rawDetails: ProfileDetails | null = null;
 let visibility: DiscoveryMode = "hidden";
 let trust: { score: number | null; attended: number; absent: number } | null = null;
 let availabilityData: unknown = null;
 let domainsData: unknown = null;
 const snapshot = (enabled || hasCore || aa) && client
  ? await client.rpc<AccountSnapshot | null>("sportmap_my_account_snapshot", {
    include_profile: enabled,
    include_details: enabled,
    include_avatar: enabled && avatarEnabled,
    include_avatar_sharing: false,
    include_core: hasCore,
    include_aa: aa,
    include_area: false,
   })
  : null;
 if (snapshot && !snapshot.error && snapshot.data) {
  profile = snapshot.data.profile ?? null;
  rawDetails = snapshot.data.details ?? null;
  visibility = (snapshot.data.mode ?? "hidden") as DiscoveryMode;
  trust = snapshot.data.trust ?? null;
  availabilityData = snapshot.data.availability ?? null;
  domainsData = snapshot.data.domains ?? null;
 } else if (!snapshot || snapshot.error?.code === "PGRST202") {
  const [mine,details,mode,trustResult,availability,domains]=await Promise.all([
   enabled?client?.rpc("sportmap_my_player_profile"):null,enabled?ownPlayerDetails():null,
   enabled?client?.rpc("sportmap_my_discovery_mode"):null,hasCore?client?.rpc("sportmap_my_trust"):null,
   aa?client?.rpc("sportmap_my_availability"):null,
   enabled&&aa?client?.rpc("sportmap_my_sport_domains"):null,
  ]);
  if(mine?.error||details?.error||mode?.error)throw new Error("Unable to load own profile.");
  if(availability?.error)throw new Error("Unable to load availability.");
  if(domains?.error)throw new Error("Unable to load sports.");
  profile=(mine?.data?.[0]??null)as Profile|null;
  rawDetails=details?.data as ProfileDetails|null;
  visibility=(mode?.data??"hidden")as DiscoveryMode;
  trust=trustResult?.data as {score:number|null;attended:number;absent:number}|null;
  availabilityData=availability?.data;
  domainsData=domains?.data;
 } else {
  throw new Error("Unable to load own profile.");
 }
 const onboarding=enabled&&!profile?await readOnboarding():null;
 const ownDetails=rawDetails?(aa?{...rawDetails,assessments:domainsData as ProfileDetails["assessments"]}:rawDetails):null;
 const avatar = avatarEnabled && ownDetails?.has_avatar !== false ? "/api/profile/avatar" : undefined;
 return <PageContainer><PageHeader title={copy.title}/>
  {params.profile==="saved"&&<><MascotCelebration/><p role="status" className="mb-5 text-emerald-800">{copy.saved}</p></>}
  {enabled&&profile&&catalog?<>
   <ProfileSummary owner editPath={editPath} avatar={avatar} sports={catalog.sports}
    visibility={aa?<VisibilityQuickToggle initial={visibility}/>:<span className="text-sm font-semibold">{visibility==="profile"?copy.visible:visibility==="area"?copy.area:copy.hidden}</span>}
    profile={{availability:availabilityData as Parameters<typeof ProfileSummary>[0]["profile"]["availability"],name:ownDetails?.display_name||copy.title,bio:ownDetails?.bio??"",city:catalog.cities.find(c=>c.id===profile.city_id)?.label??copy.unknown,sports:profile.sports,details:ownDetails,time:profile.play_time,style:profile.play_style}}/>
  </>:enabled&&<section className="rounded-xl border border-slate-200 bg-white p-5"><p>{copy.missing}</p>
    <Link warm={false} href={onboarding ? onboardingPath(params.returnTo ?? (params.from === "players" ? "/players" : "/")) : editPath} className="primary-button mt-4">
      {onboarding?.status === "deferred" || onboarding?.status === "in_progress" ? v6Vi.onboarding.resume : copy.create}
    </Link></section>}
  {hasSessionPlans&&profile?.sports.includes("pickleball")&&<Link warm={false} className="sm-btn-soft mt-4" href="/account/pickleball-rating"><Award size={17} aria-hidden="true"/>{pickleballV5Vi.enterRating}</Link>}
  {trust&&<section className="sm-surface mt-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2">
        <ShieldCheck size={20} aria-hidden="true" className="text-emerald-700"/>
        <h2 className="text-lg font-bold">{coreVi.trust}</h2>
      </div>
      <span className="sm-trust-score">{trust.score===null?coreVi.insufficient:trust.score+"%"}</span>
    </div>
    <p className="mt-2 text-sm font-semibold text-slate-700">{coreVi.trustCounts(trust.attended,trust.absent)}</p>
    <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{coreVi.trustHelp}</p>
  </section>}
  <section id="account-privacy" className="sm-surface mt-6">
    <div className="flex items-center gap-2">
      <Lock size={19} aria-hidden="true" className="text-emerald-700"/>
      <h2 className="text-lg font-bold">{copy.privacy}</h2>
    </div>
    {user.email&&<p className="mt-3 flex items-center gap-2 break-all text-sm text-slate-700"><Mail size={15} aria-hidden="true" className="shrink-0 text-slate-500"/>{user.email}</p>}
    {profile?.private_area_note&&<p className="mt-2 flex items-start gap-2 whitespace-pre-line wrap-anywhere text-sm text-slate-700"><MapPin size={15} aria-hidden="true" className="mt-0.5 shrink-0 text-slate-500"/>{profile.private_area_note}</p>}
    {hasCore&&<Link warm={false} href="/account/delete" className="sm-action-danger mt-4"><Trash2 size={16} aria-hidden="true"/>{coreVi.deleteAccount}</Link>}
  </section>
 </PageContainer>;
}
