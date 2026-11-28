"use client";

import { useActionState, useState } from "react";
import { Check, Crown, Minus, Plus, Trophy } from "lucide-react";
import { billiardsV5Vi } from "@/i18n/billiards-v5-vi";
import { redesignVi } from "@/i18n/redesign-vi";
import { cueMascot } from "@/modules/ui/mascot-motion";
import type { BilliardsDuelResult } from "./duel-result";
import { recordBilliardsResult } from "./duel-result-action";

const copy = billiardsV5Vi.result;
const ui = redesignVi.matchDay;

export function BilliardsDuelResultForm({
  result,
  gameId,
  requestId,
}: {
  result: BilliardsDuelResult;
  gameId: string;
  requestId: string;
}) {
  const [state, action, pending] = useActionState(recordBilliardsResult, null);
  const maxScore = result.target ?? 10000;
  const [host, setHost] = useState<string>(result.hostScore?.toString() ?? "0");
  const [opponent, setOpponent] = useState<string>(result.opponentScore?.toString() ?? "0");
  const hostNum = Number(host || 0);
  const oppNum = Number(opponent || 0);
  const hostLeading = hostNum > oppNum;
  const oppLeading = oppNum > hostNum;

  const bump = (setter: (v: string) => void, current: string, delta: number) => {
    const next = Math.max(0, Math.min(maxScore, (Number(current) || 0) + delta));
    setter(String(next));
  };

  return (
    <form
      action={action}
      onSubmit={() => cueMascot("cheer_celebrate")}
      onReset={(event) => event.preventDefault()}
      className="grid gap-4"
    >
      <input type="hidden" name="target_game" value={gameId} />
      <input type="hidden" name="request_id" value={requestId} />
      <input type="hidden" name="expected_revision" value={result.revision} />
      <input type="hidden" name="expected_version" value={result.version} />

      <div className="sm-scoreboard">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-200">
            <Trophy size={14} aria-hidden="true" />
            {copy.unit[result.discipline]}
          </span>
          {result.target !== null && (
            <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-semibold text-white">
              {ui.scoreboardTarget(result.target, copy.unit[result.discipline])}
            </span>
          )}
        </div>

        <fieldset className="sm-scoreboard-grid">
          <legend className="sr-only">{copy.unit[result.discipline]}</legend>

          <div className="sm-score-col" data-leading={hostLeading || undefined}>
            <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-100">
              {hostLeading && <Crown size={13} aria-hidden="true" className="text-amber-300" />}
              {copy.host}
            </span>
            <span className="sm-score-num">{hostNum}</span>
            <div className="sm-score-stepper">
              <button
                type="button"
                className="sm-score-step-btn"
                aria-label={ui.decreaseScore(copy.host)}
                onClick={() => bump(setHost, host, -1)}
              >
                <Minus size={16} aria-hidden="true" />
              </button>
              <input
                name="host_score"
                aria-label={copy.host}
                type="number"
                min={0}
                max={maxScore}
                value={host}
                onChange={(event) => setHost(event.target.value)}
                required
                className="min-h-10 w-16 rounded-xl border border-white/30 bg-white/15 px-2 text-center text-sm font-bold text-white"
              />
              <button
                type="button"
                className="sm-score-step-btn"
                aria-label={ui.increaseScore(copy.host)}
                onClick={() => bump(setHost, host, 1)}
              >
                <Plus size={16} aria-hidden="true" />
              </button>
            </div>
          </div>

          <span className="text-lg font-black text-white/60" aria-hidden="true">–</span>

          <div className="sm-score-col" data-leading={oppLeading || undefined}>
            <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-100">
              {oppLeading && <Crown size={13} aria-hidden="true" className="text-amber-300" />}
              {copy.opponent}
            </span>
            <span className="sm-score-num">{oppNum}</span>
            <div className="sm-score-stepper">
              <button
                type="button"
                className="sm-score-step-btn"
                aria-label={ui.decreaseScore(copy.opponent)}
                onClick={() => bump(setOpponent, opponent, -1)}
              >
                <Minus size={16} aria-hidden="true" />
              </button>
              <input
                name="opponent_score"
                aria-label={copy.opponent}
                type="number"
                min={0}
                max={maxScore}
                value={opponent}
                onChange={(event) => setOpponent(event.target.value)}
                required
                className="min-h-10 w-16 rounded-xl border border-white/30 bg-white/15 px-2 text-center text-sm font-bold text-white"
              />
              <button
                type="button"
                className="sm-score-step-btn"
                aria-label={ui.increaseScore(copy.opponent)}
                onClick={() => bump(setOpponent, opponent, 1)}
              >
                <Plus size={16} aria-hidden="true" />
              </button>
            </div>
          </div>
        </fieldset>
      </div>

      {state && <p role="alert" className="text-sm font-medium text-rose-800">{copy[state]}</p>}
      <button type="submit" disabled={pending || state === "stale"} className="primary-button justify-self-start">
        <Check size={16} aria-hidden="true" />
        {copy.submit}
      </button>
    </form>
  );
}
