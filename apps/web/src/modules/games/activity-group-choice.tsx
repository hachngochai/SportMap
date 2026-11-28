import { activityGroupsVi as copy } from "@/i18n/activity-groups-vi";
import type { ActivityGroupChoice } from "./activity-groups";

export function ActivityGroupSelect({ choices, current }: { choices: ActivityGroupChoice[]; current?: string | null }) {
  const saved = choices.find(item => item.id === current && item.available);
  return <label className="mb-3 grid gap-1 text-sm font-semibold">
    {copy.choose}
    <select required name="chosen_group" defaultValue={saved?.id ?? ""}
      className="min-h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 font-normal">
      <option value="" disabled>{copy.placeholder}</option>
      {choices.map(item => <option key={item.id} value={item.id} disabled={!item.available}>
        {item.label}{!item.available ? " · " + copy.full : ""}
      </option>)}
    </select>
  </label>;
}
