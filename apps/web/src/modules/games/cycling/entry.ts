import { z } from "zod";
import { cyclingV5Vi as copy } from "../../../i18n/cycling-v5-vi.ts";
import { rideBikes, type CyclingPlan } from "./plan.ts";

const arrival = z.enum(["start", "waypoint"]);
export const cyclingEntry = z.object({
  bike: z.enum(rideBikes), electric: z.boolean(), arrival, review: z.enum(["requested", "declined"]).nullable().optional(),
});
export type CyclingEntry = z.infer<typeof cyclingEntry>;
export const cyclingEntryIssues = [
  "cycling_entry_required", "cycling_bike_unavailable", "cycling_review_required", "cycling_entry_selected",
  "cycling_host_pending", "cycling_review_declined",
] as const;
export const hostedCyclingEntries = z.array(cyclingEntry.extend({
  gameId: z.string(), playerId: z.uuid(), waypoint: z.string().nullable(),
  title: z.string(), revision: z.number().int().nonnegative(), reviewToken: z.uuid().nullable(),
}));

export type CyclingEntryOptions = {
  bikes: CyclingPlan["bikes"];
  electric: CyclingPlan["electric"];
  waypoint: string | null;
  current?: CyclingEntry;
};

export function cyclingEntryOptions(plan: CyclingPlan, current?: CyclingEntry): CyclingEntryOptions {
  return { bikes: plan.bikes, electric: plan.electric, waypoint: plan.waypoint?.label ?? null, current };
}

export function cyclingEntryFromForm(form: FormData) {
  return cyclingEntry.safeParse({
    bike: form.get("cycling_entry_bike"), electric: form.get("cycling_entry_electric") === "on",
    arrival: form.get("cycling_entry_arrival") ?? "start",
  });
}

export const cyclingEntryMessages = {
  cycling_entry_required: copy.entry.required,
  cycling_bike_unavailable: copy.entry.incompatible,
  cycling_review_required: copy.entry.updated,
  cycling_entry_selected: copy.entry.selected,
  cycling_host_pending: copy.entry.hostPending,
  cycling_review_declined: copy.entry.hostDeclined,
};
