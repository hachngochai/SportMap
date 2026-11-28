"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Camera, Check, Image, Trash2, Upload, UserRound, X } from "lucide-react";
import { avatarSharingVi, avatarVi as copy, galleryVi } from "@/i18n/avatar-vi";
import { gameCoverVi } from "@/i18n/game-cover-vi";
import { groupProfileVi } from "@/i18n/group-profile-vi";
import { AvatarSharingControl, type AvatarSharing } from "./avatar-sharing";
import { AccordionCard } from "@/modules/ui/accordion-card";
import { redesignVi } from "@/i18n/redesign-vi";
import { cueMascot } from "@/modules/ui/mascot-motion";
import { requestDeadline } from "@/modules/ui/request-deadline";
import { PhotoCropper, renderCroppedPng, type CropState } from "./photo-cropper";

const formats = ["image/jpeg", "image/png", "image/webp"];
const slots = [1, 2, 3] as const;

type DraftImage = {
  file: File;
  id: string;
  naturalWidth: number;
  naturalHeight: number;
};

type GroupPhotoConfig = { id: string; members: { id: string; alias: string }[]; hasVersion: boolean };

function PhotoEditor({ slot, gameId, group, avatarShareEnabled, initialPhoto, onChanged, children }: {
  slot?: (typeof slots)[number]; gameId?: string; avatarShareEnabled?: boolean; initialPhoto?: boolean; onChanged?: () => void; children?: ReactNode;
  group?: GroupPhotoConfig;
}) {
  const titleId = useId();
  const wide = Boolean(gameId || group);
  const avatar = !wide && !slot;
  const endpoint = group ? `/api/groups/${encodeURIComponent(group.id)}/photo` : gameId ? `/api/games/${encodeURIComponent(gameId)}/cover`
    : slot ? "/api/profile/gallery/" + slot : "/api/profile/avatar";
  const title = group ? groupProfileVi.photo : gameId ? gameCoverVi.title : slot ? galleryVi.slot(slot) : avatarShareEnabled ? avatarSharingVi.title : copy.title;
  const Placeholder = wide || slot ? Image : UserRound;
  const [draft, setDraft] = useState<DraftImage | null>(null);
  const [crop, setCrop] = useState<CropState>({ offsetX: 0, offsetY: 0, zoom: 1 });
  const [pending, setPending] = useState(false);
  const [hasPhoto, setHasPhoto] = useState(false);
  const [updateReceipt, setUpdateReceipt] = useState<{ version: number; present: boolean }>();
  const revision = updateReceipt?.version ?? 0;
  const loadSaved = (updateReceipt?.present ?? initialPhoto) !== false;
  const savedImage = useRef<HTMLImageElement>(null);
  const uploadRequest = useRef<AbortController | null>(null);
  useEffect(() => () => uploadRequest.current?.abort(), []);
  useEffect(() => {
    const image = savedImage.current;
    if (!loadSaved || image?.complete) setHasPhoto(loadSaved && !!image?.naturalWidth);
  }, [endpoint, revision, loadSaved]);
  const [subjects, setSubjects] = useState<string[]>([]);
  const [notice, setNotice] = useState<{ text: string; error?: boolean } | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useLayoutEffect(() => {
    const url = draft ? URL.createObjectURL(draft.file) : null;
    setPreviewUrl(url);
    return () => { if (url) URL.revokeObjectURL(url); };
  }, [draft]);

  async function choose(file?: File) {
    if (!file) return;
    setNotice(null);
    if (!formats.includes(file.type) || file.size > 8 * 1024 * 1024) {
      setNotice({ text: copy.invalid, error: true });
      return;
    }
    setPending(true);
    try {
      const bitmap = await createImageBitmap(file);
      const naturalWidth = bitmap.width;
      const naturalHeight = bitmap.height;
      bitmap.close();
      if (!naturalWidth || !naturalHeight || naturalWidth > 6000 || naturalHeight > 6000) {
        throw new Error("Image too large");
      }
      setSubjects([]);
      setCrop({ offsetX: 0, offsetY: 0, zoom: 1 });
      setDraft({ file, id: crypto.randomUUID(), naturalWidth, naturalHeight });
    } catch {
      setNotice({ text: copy.invalid, error: true });
    } finally {
      setPending(false);
    }
  }

  async function update(method: "PUT" | "DELETE") {
    if (method === "PUT" && !draft) return;
    uploadRequest.current?.abort();
    const controller = new AbortController();
    uploadRequest.current = controller;
    const deadline = requestDeadline(controller.signal, 30_000);
    setPending(true);
    setNotice(null);
    try {
      let body: Blob | undefined;
      if (method === "PUT" && draft) {
        body = await renderCroppedPng(draft.file, wide ? 512 : 256, wide ? 288 : 256, crop);
      }
      const response = await fetch(endpoint, method === "PUT" && draft && body ? {
        method, body, signal: deadline.signal, cache: "no-store",
        headers: {
          "Content-Type": "image/png",
          "X-Avatar-Request": draft.id,
          ...(gameId ? { "X-Cover-Consent": "true" } : {}),
          ...(group ? { "X-Group-Consent": "true", "X-Group-Subjects": subjects.join(",") } : {}),
        },
      } : { method, signal: deadline.signal, cache: "no-store" });
      if (controller.signal.aborted) return;
      if (response.status === 204) {
        setDraft(null);
        setCrop({ offsetX: 0, offsetY: 0, zoom: 1 });
        setHasPhoto(method === "PUT");
        setUpdateReceipt({ version: Date.now(), present: method === "PUT" });
        const feedback = group ? groupProfileVi : gameId ? gameCoverVi : slot ? galleryVi : copy;
        setNotice({ text: method === "PUT" ? feedback.saved : feedback.removed });
        if (method === "PUT") cueMascot(avatar ? "twirl" : "cheer_celebrate");
        onChanged?.();
      } else {
        const errors: Record<number, string> = {
          403: copy.forbidden, 409: copy.conflict, 413: copy.tooLarge,
          422: copy.invalidPng, 429: copy.limited,
        };
        setNotice({ error: true, text: errors[response.status] ?? copy.failed });
      }
    } catch {
      if (!controller.signal.aborted) setNotice({ text: copy.failed, error: true });
    } finally {
      deadline.dispose();
      if (uploadRequest.current === controller) uploadRequest.current = null;
      if (!controller.signal.aborted) setPending(false);
    }
  }

  const fileInput = <input type="file" aria-label={avatar ? redesignVi.profile.photoChange : copy.choose}
    accept={formats.join(",")} disabled={pending} className="sr-only"
    onChange={event => {
      const file = event.currentTarget.files?.[0];
      event.currentTarget.value = "";
      void choose(file);
    }}/>;

  const savedPreview = (
    <span className={`relative grid place-items-center overflow-hidden bg-slate-100 ${wide ? "aspect-video w-full rounded-xl" : slot ? "size-24 rounded-xl" : "size-24 rounded-full"}`}>
      {!(hasPhoto && loadSaved) && <Placeholder size={38} aria-hidden="true" />}
      {loadSaved && <img ref={savedImage} key={revision} src={endpoint + "?v=" + revision} alt="" width={wide ? 512 : 96} height={wide ? 288 : 96}
        loading={slot ? "lazy" : undefined}
        className={`absolute inset-0 size-full object-cover ${!hasPhoto ? "invisible" : ""}`}
        onLoad={() => setHasPhoto(true)} onError={() => setHasPhoto(false)} />}
    </span>
  );

  return (
    <section aria-labelledby={titleId} aria-busy={pending} className="sm-surface grid gap-3">
      {avatar ? (
        <div className="flex flex-wrap items-center gap-4">
          <label className="sm-photo-trigger">
            {savedPreview}{fileInput}<span className="sm-camera-badge"><Camera size={16} aria-hidden="true"/></span>
          </label>
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="font-bold">{title}</h2>
            <p className="mt-1 text-xs text-slate-600">{draft ? copy.dragHint : redesignVi.profile.photoChange}</p>
          </div>
        </div>
      ) : (
        <>
          {slot ? <h3 id={titleId} className="font-bold">{title}</h3> : <h2 id={titleId} className="text-xl font-bold">{title}</h2>}
          {wide && <p className="text-sm text-slate-600">{group ? groupProfileVi.photoHelp : gameCoverVi.help}</p>}
          {!draft && savedPreview}
          <label className="sm-btn-secondary sm-file-picker justify-self-start"><Upload size={17} aria-hidden="true"/>{copy.choose}{fileInput}</label>
        </>
      )}

      {draft && previewUrl && (
        <PhotoCropper
          previewUrl={previewUrl}
          naturalWidth={draft.naturalWidth}
          naturalHeight={draft.naturalHeight}
          circular={avatar}
          wide={wide}
          crop={crop}
          onChange={(next) => {
            setCrop(next);
            // Refresh idempotency request key whenever user adjusts crop
            setDraft((cur) => cur && { ...cur, id: crypto.randomUUID() });
          }}
          labels={{
            dragHint: copy.dragHint,
            zoom: copy.zoom,
            reset: copy.resetCrop,
          }}
        />
      )}

      {group && draft && group.members.length > 0 && (
        <details className="rounded-xl border border-slate-200 px-3 py-2 text-sm">
          <summary className="cursor-pointer font-semibold">{groupProfileVi.selectSubjects}</summary>
          <p className="mt-1 text-xs text-slate-600">{groupProfileVi.noSubjects}</p>
          <div className="mt-2 grid gap-1">
            {group.members.map(member => (
              <label key={member.id} className="flex min-h-9 items-center gap-2 text-sm">
                <input type="checkbox" checked={subjects.includes(member.id)}
                  disabled={pending || (subjects.length >= 12 && !subjects.includes(member.id))}
                  onChange={event => {
                    const checked = event.target.checked;
                    setSubjects(current => checked ? [...current, member.id] : current.filter(id => id !== member.id));
                    setDraft(current => current && { ...current, id: crypto.randomUUID() });
                  }} />
                {member.alias}
              </label>
            ))}
          </div>
        </details>
      )}

      <div className="flex flex-wrap gap-2">
        {draft && (
          <>
            <button type="button" className="sm-btn-primary" disabled={pending} onClick={() => void update("PUT")}>
              <Check size={16} aria-hidden="true" />
              {copy.save}
            </button>
            <button type="button" className="filter-button" disabled={pending} onClick={() => { setDraft(null); setCrop({ offsetX: 0, offsetY: 0, zoom: 1 }); }}>
              <X size={16} aria-hidden="true" />
              {copy.discard}
            </button>
          </>
        )}
        {(hasPhoto || group?.hasVersion) && !draft && (
          <button type="button" className="filter-button" disabled={pending} onClick={() => void update("DELETE")}>
            <Trash2 size={15} aria-hidden="true" />
            {copy.remove}
          </button>
        )}
      </div>
      {pending && <p role="status" className="text-sm">{copy.busy}</p>}
      {notice && <p role={notice.error ? "alert" : "status"} className={notice.error ? "text-sm text-red-800" : "text-sm font-medium text-emerald-800"}>{notice.text}</p>}
      {children}
    </section>
  );
}

export function AvatarEditor({ sharing, initialPhoto }: { sharing?: AvatarSharing | null; initialPhoto?: boolean }) {
  const router = useRouter();
  const enabled = sharing !== undefined;
  return <div className="mt-5"><PhotoEditor avatarShareEnabled={enabled} initialPhoto={initialPhoto} onChanged={() => { window.dispatchEvent(new Event("sportmap-avatar-changed")); router.refresh(); }}>
    {sharing && <AvatarSharingControl key={sharing.request_id} sharing={sharing} />}
  </PhotoEditor></div>;
}

export function GameCoverEditor({ gameId, refreshPublication }: { gameId: string; refreshPublication?: boolean }) {
  const router = useRouter();
  return <PhotoEditor gameId={gameId} onChanged={refreshPublication ? () => router.refresh() : undefined} />;
}

export function GroupPhotoEditor({ group }: { group: GroupPhotoConfig }) {
  const router = useRouter();
  return <PhotoEditor group={group} onChanged={() => router.refresh()} />;
}

export function ProfileGallery() {
  return (
    <AccordionCard className="mt-5" title={galleryVi.title} icon={<Image size={19} aria-hidden="true"/>}>
      <p className="mb-3 mt-2 text-sm text-slate-600">{galleryVi.help}</p>
      <div className="grid gap-3">
        {slots.map((slot) => <PhotoEditor key={slot} slot={slot} />)}
      </div>
    </AccordionCard>
  );
}
