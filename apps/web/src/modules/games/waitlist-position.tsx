import { uiVi } from "@/i18n/ui-vi";
import { positionVi } from "@/i18n/position-vi";
import type { Position } from "./positions";
export type WaitlistPositionRow = { game_id: string; pair_id: string | null; position: number; recruitment_position: Position | null };
export function WaitlistPosition({ row }: { row?: WaitlistPositionRow }) {
  if (!row) return null;
  return <div className="mt-2 text-sm"><p className="font-semibold">{uiVi.queuePosition(row.position)}</p>
    <p className="mt-1 text-xs text-slate-600">{row.pair_id ? uiVi.pairQueue : row.recruitment_position ? uiVi.positionQueue(positionVi.labels[row.recruitment_position]) : uiVi.individualQueue}</p>
  </div>;
}
