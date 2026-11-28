import Link from "next/link";
import { notFound } from "next/navigation";
import { coreVi as copy } from "@/i18n/core-vi";
import { safetyVi } from "@/i18n/safety-vi";
import { requireUser } from "@/modules/auth/guard";
import { resolveReport } from "@/modules/trust/core-actions";
import { GameCover } from "@/modules/games/game-cover";
import { coverPublicationVi } from "@/i18n/game-cover-vi";
import { publicCoversEnabled } from "@/modules/games/public-game";
import { reviewCoverPublication } from "@/modules/games/cover-publication-actions";
import { groupProfileVi } from "@/i18n/group-profile-vi";
import { reviewGroupPhoto } from "@/modules/groups/profile-actions";
import { groupPhotosAvailable } from "@/modules/groups/service";
import { sessionLocationsEnabled } from "@/config/session-locations";
import { AttendanceCasesQueue } from "@/modules/trust/attendance-review-panel";
import { attendanceCaseOutcome, attendanceCaseQueue } from "@/modules/trust/attendance-review";

type Report = { id: string; target_id: string; target_kind: keyof typeof copy.reportKinds; reason: keyof typeof safetyVi.reasons; evidence: string; status: keyof typeof copy.reportStates; created_at: string };
type GroupPhotoReview = { version_key: string; name: string; reason: "image_rights" | "sensitive_image" | "other" | null; can_approve: boolean };

export default async function ModerationPage({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string; attendance?: string }> }) {
  const { client } = await requireUser("/moderation");
  const allowed = await client.rpc("sportmap_is_moderator");
  if (allowed.error) throw new Error("Unable to verify moderation access.");
  if (allowed.data !== true) notFound();
  const [reports, publication, groupQueue, attendanceQueue] = await Promise.all([
    client.rpc("sportmap_moderation_queue"),
    publicCoversEnabled() ? client.rpc("sportmap_public_cover_review_queue") : null,
    (async () => await groupPhotosAvailable() ? client.rpc("sportmap_group_photo_queue") : null)(),
    (async () => await sessionLocationsEnabled() ? client.rpc("sportmap_attendance_case_queue") : null)(),
  ]);
  const { data, error } = reports;
  if (error) throw new Error("Unable to load moderation queue.");
  const rows = data as Report[];
  if (publication?.error) throw new Error("Unable to load cover review queue.");
  const covers = publication?.data as { cover_key: string; game_id: string; title: string }[] | undefined;
  if (groupQueue?.error) throw new Error("Unable to load group photo review queue.");
  const groupPhotos = groupQueue?.data as GroupPhotoReview[] | undefined;
  if (attendanceQueue?.error) throw new Error("Unable to load attendance review queue.");
  const attendance = attendanceQueue ? attendanceCaseQueue.parse(attendanceQueue.data) : null;
  const feedback = await searchParams;
  return (
    <section className="mx-auto max-w-5xl">
      <h1 className="text-3xl font-bold">{copy.moderation}</h1>
      <p className="mt-2 text-sm text-slate-600">{copy.moderationHelp}</p>
      {feedback.error && <p role="alert" className="mt-3 text-red-800">{copy.failed}</p>}
      {feedback.saved && <p role="status" className="mt-3 text-emerald-800">{copy.saved}</p>}
      {attendance && <AttendanceCasesQueue rows={attendance} result={attendanceCaseOutcome.safeParse(feedback.attendance).data} />}
      {covers && <section className="mt-5 grid gap-3">
        <h2 className="text-xl font-bold">{coverPublicationVi.queue}</h2>
        {!covers.length && <p>{coverPublicationVi.empty}</p>}
        {covers.map((cover) => <article key={cover.cover_key} className="rounded-xl border border-slate-200 bg-white p-4">
          <Link href={`/games/${cover.game_id}`} className="sm-action-link mb-2">{cover.title}</Link>
          <div className="max-w-sm"><GameCover imageUrl={`/api/moderation/cover-review/${cover.cover_key}`} fallback={copy.noCoverEvidence} /></div>
          <form action={reviewCoverPublication} className="flex flex-wrap gap-2">
            <input type="hidden" name="version" value={cover.cover_key} />
            <button className="primary-button" name="approve" value="true">{coverPublicationVi.approve}</button>
            <button className="filter-button" name="approve" value="false">{coverPublicationVi.reject}</button>
          </form>
        </article>)}
      </section>}
      {groupPhotos && <section className="mt-5 grid gap-3">
        <h2 className="text-xl font-bold">{groupProfileVi.queue}</h2>
        <p className="text-sm text-slate-600">{groupProfileVi.reviewHelp}</p>
        {!groupPhotos.length && <p>{groupProfileVi.emptyQueue}</p>}
        {groupPhotos.map(photo => <article key={photo.version_key} className="rounded-xl border border-slate-200 bg-white p-4">
          <h3 className="mb-2 font-semibold wrap-anywhere">{photo.name}</h3>
          {photo.reason && <p className="mb-2 text-sm">{safetyVi.reasons[photo.reason]}</p>}
          <div className="max-w-sm"><GameCover imageUrl={`/api/moderation/group-photos/${photo.version_key}`} alt={groupProfileVi.photo} fallback={copy.noCoverEvidence} /></div>
          <form action={reviewGroupPhoto} className="flex flex-wrap gap-2">
            <input type="hidden" name="version" value={photo.version_key} />
            {photo.can_approve && <button className="primary-button" name="decision" value="approve">{groupProfileVi.approve}</button>}
            <button className="filter-button" name="decision" value="remove">{groupProfileVi.remove}</button>
            {photo.reason && <button className="filter-button" name="decision" value="dismiss">{groupProfileVi.dismiss}</button>}
          </form>
        </article>)}
      </section>}
      {rows.length === 0 && <p className="mt-5">{copy.noReports}</p>}
      <ul className="mt-5 grid gap-3">
        {rows.map(report => <li key={report.id} className="rounded-xl border border-slate-200 bg-white p-4">
          <h2 className="font-semibold">{copy.reportKinds[report.target_kind]} · {safetyVi.reasons[report.reason]}</h2>
          <p className="mt-1 text-sm text-slate-600">{copy.reportStates[report.status]}</p>
          {report.target_kind === "game" && <Link href={`/games/${report.target_id}`} className="sm-action-link mt-2">{copy.open}</Link>}
          <h3 className="mt-3 text-sm font-semibold">{copy.evidence}</h3>
          {report.target_kind === "game_cover" && report.status === "pending"
            ? <div className="mt-2 max-w-sm"><GameCover imageUrl={`/api/moderation/covers/${report.id}`} fallback={copy.noCoverEvidence} /></div>
            : <p className="mt-1 wrap-anywhere whitespace-pre-wrap text-sm text-slate-700">{report.evidence || copy.noEvidence}</p>}
          {report.status === "pending" && <form action={resolveReport} className="mt-3 flex flex-wrap gap-2">
            <input type="hidden" name="report" value={report.id} />
            <button className="primary-button" name="decision" value="reviewed">{copy.reviewed}</button>
            <button className="filter-button" name="decision" value="dismissed">{copy.dismissed}</button>
            {report.target_kind === "game_cover" && <button className="filter-button" name="decision" value="remove-cover">{copy.removeReportedCover}</button>}
          </form>}
        </li>)}
      </ul>
    </section>
  );
}
