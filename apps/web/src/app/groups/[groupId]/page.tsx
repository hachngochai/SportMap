import { notFound } from "next/navigation";
import { z } from "zod";
import { PageBackButton } from "@/app/page-back-button";
import { groupsVi } from "@/i18n/groups-vi";
import { groupProfileVi as copy } from "@/i18n/group-profile-vi";
import { requireUser } from "@/modules/auth/guard";
import { GameCover } from "@/modules/games/game-cover";
import { updateGroupProfile } from "@/modules/groups/profile-actions";
import { groupPhotosAvailable, sportGroupsEnabled } from "@/modules/groups/service";
import { discoveryCountryCode } from "@/modules/map/country-config";
import { GroupPhotoEditor } from "@/modules/media/photo-editor";
import { sessionLocationsEnabled } from "@/config/session-locations";
import { TennisTermsPanel } from "@/modules/groups/tennis-terms-panel";
import { tennisGroupTerms } from "@/modules/groups/tennis-terms";
import { CalendarPanel } from "@/modules/groups/calendar-panel";
import { groupCalendar, privateOccurrenceAttendees } from "@/modules/groups/calendar";
import { GroupHandoverPanel } from "@/modules/groups/handover-panel";
import { groupHandover, handoverOutcome } from "@/modules/groups/handover";

type Profile = {
  name: string; kind: keyof typeof groupsVi.kinds; introduction: string; sport: string; city: string; mine: boolean; canSchedule: boolean;
  members: { id: string; alias: string; canSchedule: boolean }[] | null;
};
type Photo = { version: string; review: "pending" | "approved"; waiting: number | null; subject: boolean; needsConsent: boolean; visible: boolean; canReport: boolean };

export default async function GroupProfilePage({ params, searchParams }: {
  params: Promise<{ groupId: string }>; searchParams: Promise<{ result?: string; pricing?: string; occurrence?: string; handover?: string }>;
}) {
  const group = z.uuid().safeParse((await params).groupId);
  if (!group.success || !(await sportGroupsEnabled())) notFound();
  const { client } = await requireUser("/groups/" + group.data);
  const [hasPhotos,hasSessionPlans,query] = await Promise.all([groupPhotosAvailable(), sessionLocationsEnabled(), searchParams]);
  const selected = z.uuid().safeParse(query.occurrence).data;
  const scope = { country: discoveryCountryCode(), target_group: group.data };
  const [profileResult, photoResult, pricingResult, calendarResult, handoverResult, attendeeResult] = await Promise.all([
    client.rpc("sportmap_group_profile", scope),
    hasPhotos ? client.rpc("sportmap_group_photo_summary", { target_group: group.data }) : null,
    hasSessionPlans ? client.rpc("sportmap_tennis_group_terms", scope) : null,
    hasSessionPlans ? client.rpc("sportmap_group_calendar", scope) : null,
    hasSessionPlans ? client.rpc("sportmap_group_handover", scope) : null,
    hasSessionPlans && selected ? client.rpc("sportmap_private_occurrence_attendees", { ...scope, target_occurrence: selected }) : null,
  ]);
  if (profileResult.error || photoResult?.error || pricingResult?.error || calendarResult?.error || handoverResult?.error)
    throw new Error("Unable to load group profile.");
  const profile = profileResult.data as Profile | null;
  const photo = photoResult?.data as Photo | null | undefined;
  const pricing = pricingResult?.data ? tennisGroupTerms.parse(pricingResult.data) : null;
  const calendar = calendarResult?.data ? groupCalendar.parse(calendarResult.data) : null;
  const attendees = profile?.mine && attendeeResult
    ? (attendeeResult.error ? "unavailable" : privateOccurrenceAttendees.nullable().parse(attendeeResult.data)) : null;
  const handover = handoverResult?.data ? groupHandover.parse(handoverResult.data) : null;
  if (!profile && !photo?.subject) notFound();
  const result = z.enum(["saved", "invalid", "unavailable", "limited"]).safeParse(query.result).data;
  return <main className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
    <PageBackButton href="/groups" label={groupsVi.title} />
    <h1 className="mt-3 text-3xl font-extrabold wrap-anywhere">{profile?.name ?? copy.photo}</h1>
    {profile && <p className="mt-2 text-sm">{groupsVi.kinds[profile.kind]} · {profile.sport} · {profile.city}{profile.canSchedule && " · " + copy.coordinator}</p>}
    {result && <p role={result === "saved" ? "status" : "alert"} className="mt-3 text-sm font-semibold">{groupsVi[result]}</p>}
    {calendar && <CalendarPanel group={group.data} calendar={calendar} selected={selected} attendees={attendees} />}
    {profile && <section className="my-4 rounded-xl border border-slate-200 bg-white p-4">
      <h2 className="text-xl font-bold">{copy.title}</h2>
      {profile.mine ? <form action={updateGroupProfile} className="mt-2 grid gap-2">
        <input type="hidden" name="group" value={group.data} />
        <label className="grid gap-1 text-sm">{copy.introduction}
          <textarea name="bio" maxLength={240} rows={3} defaultValue={profile.introduction} className="rounded-lg border border-slate-300 p-2" />
        </label>
        <button name="operation" value="profile" className="primary-button justify-self-start">{copy.saveProfile}</button>
      </form> : <p className="mt-2 whitespace-pre-wrap wrap-anywhere text-sm">{profile.introduction || copy.noIntroduction}</p>}
    </section>}
    {pricing && <TennisTermsPanel key={pricing.version} terms={pricing} groupId={group.data} requestId={crypto.randomUUID()} saved={query.pricing === "saved"} />}
    {handover && <GroupHandoverPanel group={group.data} state={handover} outcome={handoverOutcome.safeParse(query.handover).data} />}
    {profile?.mine && profile.members && profile.members.length > 0 && <section className="my-4 rounded-xl border border-slate-200 bg-white p-4">
      <h2 className="font-bold">{copy.roles}</h2>
      <p className="my-2 text-sm text-slate-600">{copy.roleHelp}</p>
      <ul className="grid gap-2">{profile.members.map(member => <li key={member.id} className="flex flex-wrap items-center justify-between gap-2">
        <span className="wrap-anywhere">{member.alias}</span>
        <form action={updateGroupProfile}>
          <input type="hidden" name="group" value={group.data} />
          <input type="hidden" name="member" value={member.id} />
          <button name="operation" value={member.canSchedule ? "revoke" : "assign"} className="filter-button">{member.canSchedule ? copy.revoke : copy.assign}</button>
        </form>
      </li>)}</ul>
    </section>}
    {profile?.mine && hasPhotos && <GroupPhotoEditor group={{ id: group.data, members: profile.members ?? [], hasVersion: Boolean(photo) }} />}
    {photo && <section className="mt-4 rounded-xl border border-slate-200 bg-white p-4">
      {!profile?.mine && photo.visible && <GameCover imageUrl={`/api/groups/${group.data}/photo?version=${photo.version}`} alt={copy.photo} />}
      {!photo.visible && photo.subject && <p className="text-sm">{copy.hidden}</p>}
      {profile?.mine && <p className="text-sm">{photo.review === "approved" ? copy.approved : photo.waiting ? copy.waiting(photo.waiting) : copy.pending}</p>}
      {photo.subject && <form action={updateGroupProfile} className="grid gap-2">
        <p className="text-sm">{copy.subject}</p>
        <input type="hidden" name="group" value={group.data} />
        <input type="hidden" name="version" value={photo.version} />
        <div className="flex flex-wrap gap-2">
          {photo.needsConsent && photo.visible && <button name="operation" value="consent" className="primary-button">{copy.confirm}</button>}
          <button name="operation" value="withdraw" className="filter-button">{copy.withdraw}</button>
        </div>
      </form>}
      {photo.canReport && <details className="mt-3">
        <summary className="cursor-pointer font-semibold">{copy.report}</summary>
        <form action={updateGroupProfile} className="mt-2 grid gap-2">
          <input type="hidden" name="group" value={group.data} />
          <input type="hidden" name="version" value={photo.version} />
          <label className="grid gap-1 text-sm">{copy.reportReason}
            <select name="reason" className="min-h-11 rounded-lg border border-slate-300 p-2">
              <option value="image_rights">{copy.imageRights}</option>
              <option value="sensitive_image">{copy.sensitiveImage}</option>
              <option value="other">{copy.other}</option>
            </select>
          </label>
          <button name="operation" value="report" className="filter-button justify-self-start">{copy.report}</button>
        </form>
      </details>}
    </section>}
  </main>;
}
