"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { ArrowLeftRight, Check, Lock, RotateCcw, Shield, Sparkles, UserPlus, Users } from "lucide-react";
import { footballLineupVi as copy } from "@/i18n/football-lineup-vi";
import { positionVi } from "@/i18n/position-vi";
import { cueMascot } from "@/modules/ui/mascot-motion";
import { suggestFootballLineup, type FootballLineup, type LineupSide } from "./lineup";
import { saveFootballLineup } from "./lineup-action";

function monogram(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  if (parts.length === 1) return [...parts[0]].slice(0, 2).join("").toLocaleUpperCase("vi");
  return ([...parts[0]][0] + [...parts[parts.length - 1]][0]).toLocaleUpperCase("vi");
}

function PitchSeatChip({
  label,
  side,
  position,
  self,
}: {
  label: string;
  side: LineupSide | "none";
  position: "goalkeeper" | "outfield" | null;
  self: boolean;
}) {
  return (
    <span className="sm-jersey-chip" data-self={self || undefined}>
      <span className="sm-jersey-dot" data-side={side} aria-hidden="true">
        {position === "goalkeeper" ? <Shield size={12} /> : monogram(label)}
      </span>
      <span className="truncate">{label}</span>
      {position === "goalkeeper" && (
        <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-900">GK</span>
      )}
    </span>
  );
}

export function FootballPitchPreview({
  seats,
  sideSize,
  assignments,
  useYourself = false,
}: {
  seats: FootballLineup["seats"];
  sideSize: number;
  assignments: Record<string, LineupSide | undefined>;
  useYourself?: boolean;
}) {
  const teamA = seats.filter((s) => assignments[s.key] === "a");
  const teamB = seats.filter((s) => assignments[s.key] === "b");
  const reserve = seats.filter((s) => assignments[s.key] === "reserve");
  const unassigned = seats.filter((s) => !assignments[s.key]);
  const displayName = (seat: FootballLineup["seats"][number]) => (useYourself && seat.self ? copy.yourself : seat.player);

  return (
    <div className="grid gap-3">
      <section className="sm-pitch-board" aria-label={copy.pitchLabel}>
        <div className="sm-pitch-half">
          <div className="flex items-center justify-between gap-2">
            {useYourself && teamA.length > 0 ? (
              <h2 className="text-sm font-extrabold tracking-wide text-white">{copy.groups.a}</h2>
            ) : (
              <span className="text-sm font-extrabold tracking-wide text-white">{copy.groups.a}</span>
            )}
            <span className="rounded-full bg-emerald-400/25 px-2.5 py-0.5 text-xs font-bold tabular-nums text-emerald-50">
              {teamA.length} / {sideSize}
            </span>
          </div>
          {teamA.length > 0 ? (
            <div className="sm-pitch-chips">
              {teamA.map((seat) => (
                <PitchSeatChip key={seat.key} label={displayName(seat)} side="a" position={seat.position} self={seat.self} />
              ))}
            </div>
          ) : (
            <p className="text-xs text-emerald-100/80">{copy.emptySide}</p>
          )}
        </div>

        <div className="sm-pitch-vs" aria-hidden="true">VS</div>

        <div className="sm-pitch-half">
          <div className="flex items-center justify-between gap-2">
            {useYourself && teamB.length > 0 ? (
              <h2 className="text-sm font-extrabold tracking-wide text-white">{copy.groups.b}</h2>
            ) : (
              <span className="text-sm font-extrabold tracking-wide text-white">{copy.groups.b}</span>
            )}
            <span className="rounded-full bg-orange-400/30 px-2.5 py-0.5 text-xs font-bold tabular-nums text-orange-50">
              {teamB.length} / {sideSize}
            </span>
          </div>
          {teamB.length > 0 ? (
            <div className="sm-pitch-chips">
              {teamB.map((seat) => (
                <PitchSeatChip key={seat.key} label={displayName(seat)} side="b" position={seat.position} self={seat.self} />
              ))}
            </div>
          ) : (
            <p className="text-xs text-emerald-100/80">{copy.emptySide}</p>
          )}
        </div>
      </section>

      {(reserve.length > 0 || unassigned.length > 0) && (
        <div className="grid gap-2.5 sm:grid-cols-2">
          {reserve.length > 0 && (
            <div className="sm-surface grid gap-2 p-3.5">
              <div className="flex items-center justify-between gap-2">
                {useYourself ? (
                  <h2 className="text-sm font-bold text-slate-900">{copy.groups.reserve}</h2>
                ) : (
                  <span className="text-sm font-bold text-slate-900">{copy.groups.reserve}</span>
                )}
                <span className="sm-count-badge">{reserve.length}</span>
              </div>
              <div className="sm-pitch-chips">
                {reserve.map((seat) => (
                  <PitchSeatChip key={seat.key} label={displayName(seat)} side="reserve" position={seat.position} self={seat.self} />
                ))}
              </div>
            </div>
          )}
          {unassigned.length > 0 && (
            <div className="sm-surface grid gap-2 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-slate-700">{copy.unassigned}</span>
                <span className="sm-count-badge">{unassigned.length}</span>
              </div>
              <div className="sm-pitch-chips">
                {unassigned.map((seat) => (
                  <PitchSeatChip key={seat.key} label={displayName(seat)} side="none" position={seat.position} self={seat.self} />
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function FootballLineupForm({
  plan,
  gameId,
  requestId,
}: {
  plan: FootballLineup;
  gameId: string;
  requestId: string;
}) {
  const [choices, setChoices] = useState<Record<string, LineupSide>>(() => {
    const assigned: Record<string, LineupSide> = {};
    for (const seat of plan.seats) if (seat.side) assigned[seat.key] = seat.side;
    return assigned;
  });
  const [status, action, pending] = useActionState(saveFootballLineup, null);
  const locked = new Set(plan.moveKeys);

  const countA = Object.values(choices).filter((s) => s === "a").length;
  const countB = Object.values(choices).filter((s) => s === "b").length;
  const countReserve = Object.values(choices).filter((s) => s === "reserve").length;
  const onPitch = countA + countB;
  const overLimit = onPitch > plan.simultaneous || countA > plan.sideSize || countB > plan.sideSize;

  function setSeatSide(key: string, value: string) {
    if (locked.has(key)) return;
    if (value === "a" || value === "b" || value === "reserve") {
      setChoices((prior) => ({ ...prior, [key]: value }));
    } else {
      setChoices((prior) => {
        const next = { ...prior };
        delete next[key];
        return next;
      });
    }
  }

  function swapTeams() {
    setChoices((prior) => {
      const next: Record<string, LineupSide> = {};
      for (const [k, v] of Object.entries(prior)) {
        if (locked.has(k)) next[k] = v;
        else next[k] = v === "a" ? "b" : v === "b" ? "a" : v;
      }
      return next;
    });
    cueMascot("juggle");
  }

  function clearUnlocked() {
    setChoices((prior) => {
      const next: Record<string, LineupSide> = {};
      for (const [k, v] of Object.entries(prior)) {
        if (locked.has(k)) next[k] = v;
      }
      return next;
    });
  }

  return (
    <form action={action} className="grid gap-4">
      <input type="hidden" name="target_game" value={gameId} />
      <input type="hidden" name="expected_revision" value={plan.revision} />
      <input type="hidden" name="expected_version" value={plan.version} />
      <input type="hidden" name="request_id" value={requestId} />

      <section className="sm-match-hero" aria-label={copy.title}>
        <div className="grid gap-1">
          <p className="text-sm font-semibold text-slate-900">{copy.purpose}</p>
          <p className="text-xs text-slate-600">{copy.limits(plan.sideSize, plan.simultaneous)} {copy.hint}</p>
        </div>
        <div className="sm-match-stats">
          <div className="sm-match-stat" data-tone="a">
            <span className="sm-match-stat-label">{copy.groups.a}</span>
            <span className="sm-match-stat-value">{countA} / {plan.sideSize}</span>
          </div>
          <div className="sm-match-stat" data-tone="b">
            <span className="sm-match-stat-label">{copy.groups.b}</span>
            <span className="sm-match-stat-value">{countB} / {plan.sideSize}</span>
          </div>
          <div className="sm-match-stat" data-tone={overLimit ? "warn" : undefined}>
            <span className="sm-match-stat-label">{overLimit ? copy.stats.overLimit : copy.stats.onPitch}</span>
            <span className="sm-match-stat-value">{onPitch} / {plan.simultaneous}</span>
          </div>
          <div className="sm-match-stat">
            <span className="sm-match-stat-label">{copy.groups.reserve}</span>
            <span className="sm-match-stat-value">{countReserve}</span>
          </div>
        </div>
      </section>

      {plan.seats.length < 2 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/85 p-4 text-sm text-amber-950">
          <p className="font-medium">{plan.seats.length === 0 ? copy.emptyHost : copy.soloNotice}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link prefetch={false} href={`/games/${gameId}/guests`} className="sm-btn-soft text-xs">
              <UserPlus size={15} aria-hidden="true" />
              {copy.addGuestsLink}
            </Link>
            <Link prefetch={false} href={`/games/${gameId}`} className="sm-btn-secondary text-xs">
              {copy.backToGameLink}
            </Link>
          </div>
        </div>
      )}

      {plan.seats.length > 0 && (
        <FootballPitchPreview seats={plan.seats} sideSize={plan.sideSize} assignments={choices} />
      )}

      {plan.seats.length > 0 && (
        <section className="sm-surface grid gap-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <Users size={17} aria-hidden="true" className="text-emerald-700" />
              {copy.rosterHeading}
              <span className="sm-count-badge">{plan.seats.length}</span>
            </h2>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                className="sm-btn-soft text-xs"
                disabled={pending || plan.seats.length === 0}
                onClick={() => {
                  setChoices(suggestFootballLineup(plan, choices));
                  cueMascot("juggle");
                }}
              >
                <Sparkles size={14} aria-hidden="true" />
                {copy.suggest}
              </button>
              {onPitch >= 2 && (
                <button type="button" className="sm-btn-secondary text-xs" disabled={pending} onClick={swapTeams}>
                  <ArrowLeftRight size={14} aria-hidden="true" />
                  {copy.swapSides}
                </button>
              )}
              {Object.keys(choices).length > locked.size && (
                <button type="button" className="sm-btn-secondary text-xs" disabled={pending} onClick={clearUnlocked}>
                  <RotateCcw size={14} aria-hidden="true" />
                  {copy.clearAll}
                </button>
              )}
            </div>
          </div>

          <ul className="divide-y divide-slate-200">
            {plan.seats.map((seat) => {
              const current = choices[seat.key] ?? "";
              const isLocked = locked.has(seat.key);
              return (
                <li key={seat.key} className="grid gap-2.5 py-3">
                  {isLocked && <input type="hidden" name={`seat-${seat.key}`} value={seat.side ?? ""} />}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="sm-jersey-dot" data-side={current || "none"} aria-hidden="true">
                        {seat.position === "goalkeeper" ? <Shield size={12} /> : monogram(seat.player)}
                      </span>
                      <div className="min-w-0">
                        <p className="break-words text-sm font-bold text-slate-900">{seat.player}</p>
                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-600">
                          {seat.position && <span>{positionVi.labels[seat.position]}</span>}
                          {isLocked && (
                            <span className="inline-flex items-center gap-1 text-amber-800">
                              <Lock size={11} aria-hidden="true" />
                              {copy.lockedHint}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <select
                      aria-label={seat.player}
                      name={`seat-${seat.key}`}
                      disabled={isLocked}
                      className="min-h-11 min-w-[7.25rem] rounded-xl border border-slate-300 bg-white px-2.5 text-sm font-semibold"
                      value={current}
                      onChange={(event) => setSeatSide(seat.key, event.target.value)}
                    >
                      <option value="">{copy.unassigned}</option>
                      <option value="a">{copy.groups.a}</option>
                      <option value="b">{copy.groups.b}</option>
                      <option value="reserve">{copy.groups.reserve}</option>
                    </select>
                  </div>

                  {!isLocked && (
                    <div className="sm-team-pills" role="group" aria-label={seat.player}>
                      {(["a", "b", "reserve"] as const).map((side) => (
                        <button
                          key={side}
                          type="button"
                          className="sm-team-pill"
                          data-side={side}
                          aria-pressed={current === side}
                          onClick={() => setSeatSide(seat.key, current === side ? "" : side)}
                        >
                          {copy.groups[side]}
                        </button>
                      ))}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>

          {status && (
            <p role="alert" className="text-sm font-medium text-rose-800">
              {copy.messages[status]}
            </p>
          )}
          <div className="pt-1">
            <button type="submit" disabled={pending || status === "stale"} className="primary-button">
              <Check size={16} aria-hidden="true" />
              {pending ? copy.saving : copy.save}
            </button>
          </div>
        </section>
      )}
    </form>
  );
}
