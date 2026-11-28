import { ownPlayerDetails } from "@/modules/players/own-details";
import {ProfileEditForm} from "@/modules/players/profile-edit-form";
import {ProfileField,ProfileInput,ProfileTextarea,ProfileSelect} from "@/modules/players/profile-field";
import {PageContainer,PageHeader} from "@/modules/ui/page";
import {profileVi} from "@/i18n/profile-vi";
import {ProfileSports} from "@/modules/games/profile-sports";
import { PlayAreaPicker } from "@/modules/players/play-area-picker";
import { coreFeaturesEnabled } from "@/config/features";
import { coreVi } from "@/i18n/core-vi";
import {sessionVi} from "@/i18n/session-vi";
import type { ProfileDetails } from "@/modules/players/types";
import { accountVi } from "@/i18n/account-vi";
import { playersVi as copy } from "@/i18n/players-vi";
import { requirePlayers, playerCatalog } from "@/modules/players/service";
import { discoveryModes, times, styles, type DiscoveryMode, type Profile } from "@/modules/players/types";
import { PageBackButton } from "@/app/page-back-button";
import { productVi } from "@/i18n/product-vi";
import { AvatarEditor, ProfileGallery } from "@/modules/media/photo-editor";
import type { AvatarSharing } from "@/modules/media/avatar-sharing";
import {aaEnabled} from "@/config/aa";
import {DiscoveryVisibility} from "@/modules/players/discovery-visibility";
import {signInDestination} from "@/modules/auth/destination";
import type {SportAssessment} from "@/modules/games/sport-domain";
import {AvailabilityEditor} from "@/modules/games/time-fields";
import type {WeeklyAvailability} from "@/modules/games/time-domain";
import {CalendarDays, MapPin, ShieldCheck, Trophy, UserRound} from "lucide-react";
import {AccordionCard} from "@/modules/ui/accordion-card";
export const metadata={robots:{index:false,follow:false}};

import {uxV3Vi as v3} from "@/i18n/ux-v3-vi";
import {readOnboarding} from "@/modules/onboarding/server";
import {onboardingPath} from "@/modules/onboarding/contract";
import {redirect} from "next/navigation";
const field = "rounded-lg border border-slate-300 bg-white px-3 py-2";

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ error?: string; from?: string | string[];returnTo?:string;section?:string }> }) {
  const params = await searchParams;
  const fromPlayers = params.from === "players";
  const section=params.section??"identity";
  const context=new URLSearchParams();if(fromPlayers)context.set("from","players");if(params.returnTo&&signInDestination(params.returnTo)===params.returnTo)context.set("returnTo",params.returnTo);
  const avatarEnabled = process.env.SPORTMAP_AVATAR_ENABLED === "true";
  const avatarSharingEnabled = avatarEnabled && process.env.SPORTMAP_FINDER_AVATAR_ENABLED === "true";
  const [client, { cities, sports, bounds }, aa, hasDetails] = await Promise.all([
    requirePlayers("/account/edit"+(context.size?"?"+context.toString():"")),
    playerCatalog(),
    aaEnabled(),
    coreFeaturesEnabled(),
  ]);
  type EditAccountSnapshot = {
    profile: Profile | null;
    details: ProfileDetails | null;
    mode: DiscoveryMode | null;
    area: string | null;
    sharing: AvatarSharing | null;
    availability: WeeklyAvailability | null;
    domains: Record<string, SportAssessment[]> | null;
  };
  let areaData: string | null = null;
  let modeData: DiscoveryMode | null = null;
  let profile: Profile | null = null;
  let error: unknown = null;
  let sharingData: AvatarSharing | null = null;
  let details: ProfileDetails | null = null;
  let domainData: Record<string, SportAssessment[]> | null = null;
  let availabilityData: WeeklyAvailability | null = null;
  const snapshot = await client.rpc<EditAccountSnapshot | null>("sportmap_my_account_snapshot", {
    include_profile: true,
    include_details: hasDetails,
    include_avatar: avatarEnabled,
    include_avatar_sharing: avatarSharingEnabled,
    include_core: false,
    include_aa: aa,
    include_area: true,
  });
  if (!snapshot.error && snapshot.data) {
    areaData = snapshot.data.area ?? null;
    modeData = snapshot.data.mode ?? null;
    profile = snapshot.data.profile ?? null;
    sharingData = snapshot.data.sharing ?? null;
    details = snapshot.data.details ?? null;
    domainData = snapshot.data.domains ?? null;
    availabilityData = snapshot.data.availability ?? null;
  } else if (snapshot.error?.code === "PGRST202") {
    const [areaResult, modeResult, mine, sharing, detailsResult, domainResult, availabilityResult] = await Promise.all([
      client.rpc("sportmap_my_play_area"),
      client.rpc("sportmap_my_discovery_mode"),
      client.rpc("sportmap_my_player_profile"),
      avatarSharingEnabled ? client.rpc("sportmap_my_avatar_sharing") : null,
      hasDetails || avatarEnabled ? ownPlayerDetails() : null,
      aa ? client.rpc("sportmap_my_sport_domains") : null,
      aa ? client.rpc("sportmap_my_availability") : null,
    ]);
    if (areaResult.error || modeResult.error) throw new Error("Unable to load play area settings.");
    if (hasDetails && detailsResult?.error) throw new Error("Unable to load player details.");
    if (availabilityResult?.error) throw new Error("Unable to load availability.");
    if (domainResult?.error) throw new Error("Unable to load sport domains.");
    areaData = (areaResult.data ?? null) as string | null;
    modeData = (modeResult.data ?? null) as DiscoveryMode | null;
    error = mine.error;
    profile = (mine.data?.[0] ?? null) as Profile | null;
    sharingData = (sharing?.data ?? null) as AvatarSharing | null;
    details = (detailsResult?.data ?? null) as ProfileDetails | null;
    domainData = (domainResult?.data ?? null) as Record<string, SportAssessment[]> | null;
    availabilityData = (availabilityResult?.data ?? null) as WeeklyAvailability | null;
  } else {
    throw new Error("Unable to load play area settings.");
  }
  const onboarding = !profile ? await readOnboarding() : null;
  if (!profile && onboarding) redirect(onboardingPath(params.returnTo ?? (fromPlayers ? "/players" : "/account")));
  const mode = (!profile&&aa?"profile":modeData ?? "hidden") as DiscoveryMode;

  return (
    <PageContainer>
      <PageBackButton href={params.returnTo&&signInDestination(params.returnTo)===params.returnTo?params.returnTo:fromPlayers ? "/players" : "/account"} label={fromPlayers ? productVi.sections.players : profileVi.title} />
      <PageHeader title={profileVi.edit}/>
      <div className="max-w-4xl">
      {avatarEnabled && <AvatarEditor sharing={avatarSharingEnabled ? sharingData : undefined} initialPhoto={details?.has_avatar} />}
      {process.env.SPORTMAP_GALLERY_ENABLED === "true" && <ProfileGallery />}
      {(Boolean(error) || params.error) && <p role="alert" className="mt-3 text-sm text-red-800">{copy.failed}</p>}
      {!error && <ProfileEditForm returnTo={params.returnTo??(fromPlayers?"/players":"/account")}>
        <AccordionCard title={profileVi.sports} icon={<Trophy size={19} aria-hidden="true"/>}
          summary={profile?.sports.map(id=>sports.find(sport=>sport.id===id)?.name.vi).filter(Boolean).join(", ")}
          open={section==="sports"||!profile||!profile.sports.length}>
          <section id="profile-sports"><ProfileField name="sport_ids"><ProfileSports sports={sports} selected={profile?.sports??[]} levels={details?.levels??{}} preferences={details?.preferences??{}} hasDetails={hasDetails} aa={aa} domains={domainData??{}}/></ProfileField></section>
        </AccordionCard>
        {hasDetails && <AccordionCard title={profileVi.identity} icon={<UserRound size={19} aria-hidden="true"/>}
          summary={details?.display_name} open={section==="identity"}>
        <section id="profile-identity" className="grid gap-3"><ProfileField name="nickname"><label className="grid gap-1 text-sm font-semibold">{coreVi.nickname} · {v3.optional}
          <ProfileInput errorField="nickname" id="profile-nickname" name="nickname" maxLength={32} defaultValue={details?.display_name ?? ""} className={field} />
        </label></ProfileField>
        <ProfileField name="introduction"><label className="grid gap-1 text-sm font-semibold">{coreVi.bio} · {v3.optional}
          <ProfileTextarea errorField="introduction" name="bio" rows={3} maxLength={180} defaultValue={details?.bio ?? ""} className={field} />
        </label></ProfileField>
        </section></AccordionCard>}

        <AccordionCard title={v3.areaTitle} icon={<MapPin size={19} aria-hidden="true"/>}
          summary={cities.find(city=>city.id===profile?.city_id)?.label??v3.required}
          open={!profile||!profile.city_id||!areaData||section==="area"}>
          <section id="profile-area"><PlayAreaPicker cities={cities} bounds={bounds} initialCity={profile?.city_id ?? ""} initialCell={areaData} /></section>
        </AccordionCard>
        <AccordionCard title={v3.schedule} icon={<CalendarDays size={19} aria-hidden="true"/>} summary={v3.optional} open={section==="schedule"}>
        <section id="profile-schedule"/>
        {aa&&<ProfileField name="availability"><AvailabilityEditor initial={availabilityData} legacy={copy.times[profile?.play_time??"flexible"]}/></ProfileField>}
        {!aa?<ProfileField name="target_time"><label className="grid gap-1 text-sm font-semibold">{copy.time}
          <ProfileSelect errorField="target_time" name="time" className={field} defaultValue={profile?.play_time}>
            {times.map((time) => <option key={time} value={time}>{copy.times[time]}</option>)}
          </ProfileSelect>
        </label></ProfileField>:<input type="hidden" name="time" value={profile?.play_time??"flexible"}/>}
        <ProfileField name="target_style"><label className="grid gap-1 text-sm font-semibold">{copy.style}
          <ProfileSelect errorField="target_style" name="style" className={field} defaultValue={profile?.play_style}>
            {styles.map((style) => <option key={style} value={style}>{copy.styles[style]}</option>)}
          </ProfileSelect>
        </label></ProfileField></AccordionCard>

        <AccordionCard title={profileVi.privacy} icon={<ShieldCheck size={19} aria-hidden="true"/>} open={section==="privacy"||!profile}>
        <div className="grid gap-1"><ProfileField name="area_note">
          <label htmlFor="private-address" className="text-sm font-semibold">{copy.privateAddress}</label>
          <ProfileInput errorField="area_note" name="address" id="private-address" className={field} placeholder={sessionVi.privateOptional} maxLength={180} defaultValue={profile?.private_area_note} />
        </ProfileField></div>
        {!profile&&aa&&<p className="mb-3 text-sm text-slate-600">{profileVi.newPreset}</p>}
        <ProfileField name="discovery_mode">{aa?<DiscoveryVisibility initial={mode}/>:<fieldset id="profile-privacy" className="grid gap-2">
          <legend className="mb-2 text-sm font-semibold">{copy.visibility}</legend>
          {discoveryModes.map(value => (
            <label key={value} className="flex min-h-11 items-start gap-3 rounded-lg border border-slate-200 p-3 text-sm">
              <input type="radio" name="discovery_mode" value={value} className="mt-1" defaultChecked={mode === value} required />
              <span><span className="block font-semibold">{copy.discoveryModes[value].label}</span>
                <span className="block text-xs text-slate-600">{copy.discoveryModes[value].help}</span></span>
            </label>
          ))}
        </fieldset>}</ProfileField>
        </AccordionCard>
      </ProfileEditForm>}
      </div>
    </PageContainer>
  );
}
