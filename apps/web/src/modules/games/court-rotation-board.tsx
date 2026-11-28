"use client";

import { startTransition, useActionState, useState, type ReactNode } from "react";
import { unstable_rethrow } from "next/navigation";
import { Check, Clock, Play, RotateCcw, Sparkles, Trophy, Users, X } from "lucide-react";
import { courtRotationVi as copy } from "@/i18n/court-rotation-vi";
import { basketballV5Vi } from "@/i18n/basketball-v5-vi";
import { billiardsV5Vi } from "@/i18n/billiards-v5-vi";
import { cueMascot } from "@/modules/ui/mascot-motion";
import { suggestRound, type CourtPicks, type CourtRotation } from "./court-rotation";
import { updateCourtRotation, type RotationError } from "./court-rotation-actions";
import { CourtGroupingFields, CourtSkillRating } from "./court-grouping-fields";

function monogram(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  if (parts.length === 1) return [...parts[0]].slice(0, 2).join("").toLocaleUpperCase("vi");
  return ([...parts[0]][0] + [...parts[parts.length - 1]][0]).toLocaleUpperCase("vi");
}

function RotationForm({
  board,
  gameId,
  requestId,
  children,
  label,
  operation,
  secondary,
  icon,
}: {
  board: CourtRotation;
  gameId: string;
  requestId: string;
  children?: ReactNode;
  label: string;
  operation: "presence" | "start" | "finish" | "discard" | "groups";
  secondary?: boolean;
  icon?: ReactNode;
}) {
  const [status, action, pending] = useActionState(async (prior: RotationError | null, data: FormData) => {
    try {
      return await updateCourtRotation(prior, data);
    } catch (error) {
      unstable_rethrow(error);
      return "error" as const;
    }
  }, null);
  return (
    <form
      className="grid gap-2.5"
      onSubmit={(event) => {
        event.preventDefault();
        if (pending) return;
        const fields = new FormData(event.currentTarget);
        startTransition(() => action(fields));
      }}
    >
      <input type="hidden" name="target_game" value={gameId} />
      <input type="hidden" name="request_id" value={requestId} />
      <input type="hidden" name="expected_version" value={board.version} />
      <input type="hidden" name="expected_revision" value={board.revision} />
      <input type="hidden" name="operation" value={operation} />
      {children}
      <button
        type="submit"
        className={(secondary ? "filter-button" : "primary-button") + " justify-self-start"}
        disabled={pending || status === "stale"}
      >
        {icon}
        {label}
      </button>
      {status && (
        <p role="alert" className="text-sm font-medium text-rose-800">
          {operation === "groups" && (status === "invalid" || status === "pairs")
            ? copy.skillGroups[status]
            : board.resource === "table" && status === "invalid"
            ? billiardsV5Vi.badPlacement
            : copy.rotationErrors[status]}
        </p>
      )}
    </form>
  );
}

type RequestIds = {
  presence: Record<string, string>;
  round: string;
  discard: string;
  groups: string;
};

export function RotationBoard({
  board,
  gameId,
  requests,
}: {
  board: CourtRotation;
  gameId: string;
  requests: RequestIds;
}) {
  const [selected, setSelected] = useState<CourtPicks>({});
  const [groupEditorOpened, setGroupEditorOpened] = useState(false);
  const ready = board.people.filter((person) => person.status === "ready");
  const readyKeys = new Set(ready.map((person) => person.key));
  const activeSelected: CourtPicks = Object.fromEntries(
    Object.entries(selected).filter(([key]) => readyKeys.has(key)),
  );
  const common = { board, gameId };
  const table = board.resource === "table";
  const courtName = (index: number) => board.courts[index - 1] || (table ? billiardsV5Vi.tableLabel(index) : copy.court(index));
  const placeCopy = (index: number, side: string) => (table ? billiardsV5Vi.onTable : copy.onCourt)(courtName(index), side);
  const activeCourts = board.liveCourts ?? [];

  const playingCount = board.people.filter((p) => p.pick !== null).length;
  const waitingCount = board.people.filter((p) => p.status === "ready" && p.pick === null).length;
  const restingCount = board.people.filter((p) => p.status === "rest").length;
  const absentCount = board.people.filter((p) => p.status === "absent").length;

  // Map players onto visual Court / Table cards (live if running, otherwise previewing draft picks!)
  const displayedPicks: Record<string, { court: number; side: "a" | "b" }> = board.running
    ? Object.fromEntries(board.people.filter((p) => p.pick).map((p) => [p.key, p.pick!]))
    : activeSelected;

  return (
    <div className="grid gap-4">
      <section className="sm-match-hero" aria-label={table ? billiardsV5Vi.tableTurns : copy.rotation}>
        <div className="grid gap-1">
          <p className="text-sm font-semibold text-slate-900">{table ? copy.purposeTable : copy.purposeCourt}</p>
          {board.canEdit && (
            <p className="flex items-center gap-1.5 text-xs text-slate-600">
              <Clock size={13} aria-hidden="true" className="shrink-0 text-emerald-700" />
              {board.canRun ? copy.rotationHint : copy.rotationWindow}
            </p>
          )}
        </div>
        <div className="sm-match-stats">
          <div className="sm-match-stat">
            <span className="sm-match-stat-label">{copy.rounds(board.rounds)}</span>
            <span className="sm-match-stat-value">#{board.rounds}</span>
          </div>
          <div className="sm-match-stat" data-tone="a">
            <span className="sm-match-stat-label">{copy.stats.playing}</span>
            <span className="sm-match-stat-value">{playingCount}</span>
          </div>
          <div className="sm-match-stat" data-tone="b">
            <span className="sm-match-stat-label">{copy.stats.waiting}</span>
            <span className="sm-match-stat-value">{waitingCount}</span>
          </div>
          <div className="sm-match-stat">
            <span className="sm-match-stat-label">{copy.stats.resting} / {copy.stats.absent}</span>
            <span className="sm-match-stat-value">{restingCount + absentCount}</span>
          </div>
        </div>
      </section>

      {/* Visual Live Courts / Billiards Tables Grid */}
      <section className="sm-court-grid" aria-label={table ? billiardsV5Vi.tableTurns : copy.rotation}>
        {board.courts.map((_, idx) => {
          const courtNo = idx + 1;
          const sideA = board.people.filter(
            (p) => displayedPicks[p.key]?.court === courtNo && displayedPicks[p.key]?.side === "a",
          );
          const sideB = board.people.filter(
            (p) => displayedPicks[p.key]?.court === courtNo && displayedPicks[p.key]?.side === "b",
          );
          const isLive = board.running && (sideA.length > 0 || sideB.length > 0);
          const groupLabel = board.grouping?.courts[String(courtNo)]
            ? board.grouping.groups[board.grouping.courts[String(courtNo)]]
            : undefined;
          return (
            <article
              key={courtNo}
              className="sm-court-card"
              data-resource={table ? "table" : "court"}
              data-live={isLive || undefined}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-extrabold">{courtName(courtNo)}</span>
                  {groupLabel && (
                    <span className="rounded-full bg-white/15 px-2 py-0.5 text-[11px] font-semibold">
                      {groupLabel}
                    </span>
                  )}
                </div>
                {isLive ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/25 px-2.5 py-0.5 text-[11px] font-bold text-emerald-100">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" aria-hidden="true" />
                    {copy.liveBadge}
                  </span>
                ) : (sideA.length > 0 || sideB.length > 0) ? (
                  <span className="rounded-full bg-amber-400/25 px-2.5 py-0.5 text-[11px] font-bold text-amber-100">
                    {copy.draftBadge}
                  </span>
                ) : null}
              </div>

              <div className="sm-court-sides">
                <div className="sm-court-side">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-200">{copy.sideA}</span>
                  {sideA.length > 0 ? (
                    <div className="grid gap-1.5">
                      {sideA.map((p) => (
                        <span key={p.key} className="sm-jersey-chip">
                          <span className="sm-jersey-dot" data-side="a" aria-hidden="true">{monogram(p.label)}</span>
                          <span className="truncate">{p.label}</span>
                        </span>
                      ))}
                    </div>
                  ) : (
                    <span className="text-xs text-white/60">{copy.emptySlot}</span>
                  )}
                </div>

                <div className="sm-court-net" aria-hidden="true" />

                <div className="sm-court-side">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-orange-200">{copy.sideB}</span>
                  {sideB.length > 0 ? (
                    <div className="grid gap-1.5">
                      {sideB.map((p) => (
                        <span key={p.key} className="sm-jersey-chip">
                          <span className="sm-jersey-dot" data-side="b" aria-hidden="true">{monogram(p.label)}</span>
                          <span className="truncate">{p.label}</span>
                        </span>
                      ))}
                    </div>
                  ) : (
                    <span className="text-xs text-white/60">{copy.emptySlot}</span>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </section>

      {/* Active Running Round Controls */}
      {board.canRun && board.running && (
        <section className="sm-surface grid gap-3 border-emerald-200 p-4">
          <div className="flex items-center gap-2">
            <Trophy size={18} aria-hidden="true" className="text-emerald-700" />
            <h2 className="text-base font-bold text-slate-900">{copy.roundRunning}</h2>
          </div>
          <RotationForm {...common} requestId={requests.round} operation="finish" label={copy.finishRound} icon={<Check size={16} aria-hidden="true" />}>
            {board.winnerStays &&
              activeCourts.map((court) => (
                <label key={court} className="grid gap-1 text-sm font-semibold">
                  {basketballV5Vi.winner(courtName(court))}
                  <select name={"winner-" + court} className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3" defaultValue="tie">
                    {Object.entries(basketballV5Vi.results).map(([value, label]) => (
                      <option key={value} value={value}>{label}</option>
                    ))}
                  </select>
                </label>
              ))}
          </RotationForm>
          <RotationForm {...common} requestId={requests.discard} operation="discard" label={copy.discardRound} secondary icon={<X size={15} aria-hidden="true" />} />
        </section>
      )}

      {/* Next Round Builder */}
      {board.canRun && !board.running && ready.length > 0 && (
        <section className="sm-surface grid gap-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <Play size={16} aria-hidden="true" className="text-emerald-700" />
              {copy.draftHeading}
            </h2>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                className="sm-btn-soft text-xs"
                onClick={() => {
                  setSelected(suggestRound(board));
                  cueMascot("whistle");
                }}
              >
                <Sparkles size={14} aria-hidden="true" />
                {copy.suggest}
              </button>
              {Object.keys(activeSelected).length > 0 && (
                <button type="button" className="sm-btn-secondary text-xs" onClick={() => setSelected({})}>
                  <RotateCcw size={14} aria-hidden="true" />
                  {copy.clearDraft}
                </button>
              )}
            </div>
          </div>
          {board.mode === "fixed" && <p className="text-xs text-slate-600">{copy.fixedPair}</p>}
          {board.winnerStays && <p className="text-xs text-slate-600">{basketballV5Vi.retained}</p>}
          <RotationForm {...common} requestId={requests.round} operation="start" label={copy.startRound} icon={<Play size={15} aria-hidden="true" />}>
            <input type="hidden" name="draft" value={JSON.stringify(activeSelected)} />
            <div className="grid gap-2">
              {ready.map((person) => (
                <label
                  key={person.key}
                  className="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(7.5rem,11rem)] items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm"
                >
                  <span className="min-w-0 truncate font-semibold text-slate-900">{person.label}</span>
                  <select
                    aria-label={(table ? billiardsV5Vi.assignTable : copy.placementLabel)(person.label)}
                    className="min-h-11 min-w-0 rounded-lg border border-slate-300 bg-white px-2 text-sm"
                    value={selected[person.key] ? selected[person.key].court + ":" + selected[person.key].side : ""}
                    onChange={(event) => {
                      const [raw, side] = event.target.value.split(":");
                      if (side === "a" || side === "b") {
                        setSelected((prior) => ({ ...prior, [person.key]: { court: Number(raw), side } }));
                      } else {
                        setSelected((prior) => {
                          const next = { ...prior };
                          delete next[person.key];
                          return next;
                        });
                      }
                    }}
                  >
                    <option value="">{table ? billiardsV5Vi.unassigned : copy.noCourt}</option>
                    {board.courts.flatMap((_, n) =>
                      (["a", "b"] as const).map((side) => (
                        <option key={n + ":" + side} value={n + 1 + ":" + side}>
                          {placeCopy(n + 1, side)}
                        </option>
                      )),
                    )}
                  </select>
                </label>
              ))}
            </div>
          </RotationForm>
        </section>
      )}

      {/* Optional Skill Groups Drawer */}
      {board.canRun && !board.running && board.grouping && (
        <details
          className="sm-create-accordion"
          onToggle={(event) => {
            if (event.currentTarget.open) setGroupEditorOpened(true);
          }}
        >
          <summary className="sm-create-accordion-summary font-bold text-slate-900">{copy.skillGroups.title}</summary>
          {groupEditorOpened && (
            <div className="sm-create-accordion-body">
              <RotationForm {...common} requestId={requests.groups} label={copy.skillGroups.save} operation="groups" secondary>
                <CourtGroupingFields grouping={board.grouping} courts={board.courts} people={board.people} />
              </RotationForm>
            </div>
          )}
        </details>
      )}

      {/* Roster & Presence Check-in List */}
      <section className="sm-surface grid gap-3 p-4">
        <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
          <Users size={17} aria-hidden="true" className="text-emerald-700" />
          {copy.rosterHeading}
          <span className="sm-count-badge">{board.people.length}</span>
        </h2>
        {!board.people.length ? (
          <p className="text-sm text-slate-600">{copy.emptyReadyList}</p>
        ) : (
          <ul className="divide-y divide-slate-200">
            {board.people.map((person) => {
              const badgeTone = person.pick
                ? "bg-emerald-100 text-emerald-900"
                : person.status === "ready"
                ? "bg-sky-100 text-sky-900"
                : person.status === "rest"
                ? "bg-amber-100 text-amber-900"
                : "bg-slate-100 text-slate-700";
              return (
                <li key={person.key} className="grid gap-2 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className="sm-jersey-dot"
                        data-side={person.pick ? person.pick.side : person.status === "ready" ? "a" : "none"}
                        aria-hidden="true"
                      >
                        {monogram(person.label)}
                      </span>
                      <div className="min-w-0">
                        <strong className="block break-words text-sm text-slate-900">{person.label}</strong>
                        {board.grouping?.seats[person.key] && (
                          <span className="mt-0.5 inline-block rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                            {board.grouping.groups[board.grouping.seats[person.key]]}
                          </span>
                        )}
                      </div>
                    </div>
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold tabular-nums text-slate-700">
                      {copy.rounds(person.played)}
                    </span>
                  </div>

                  <p className={`justify-self-start rounded-full px-2.5 py-0.5 text-xs font-bold ${badgeTone}`}>
                    {person.pick ? placeCopy(person.pick.court, person.pick.side) : copy.presence[person.status]}
                  </p>

                  <CourtSkillRating rating={person.pickleballRating} />

                  {board.canRun && !person.pick && (
                    <div className="pt-1">
                      <RotationForm {...common} requestId={requests.presence[person.key]} label={copy.updatePresence} operation="presence" secondary>
                        <input type="hidden" name="seat_key" value={person.key} />
                        <label className="grid gap-1 text-xs font-semibold text-slate-600">
                          <span className="sr-only">{person.label}</span>
                          <select
                            aria-label={copy.statusLabel(person.label)}
                            name="presence"
                            defaultValue={person.status}
                            className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-2.5 text-sm font-medium text-slate-900"
                          >
                            {Object.entries(copy.presence).map(([value, label]) => (
                              <option key={value} value={value}>{label}</option>
                            ))}
                          </select>
                        </label>
                      </RotationForm>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
