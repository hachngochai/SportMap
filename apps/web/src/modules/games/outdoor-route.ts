import { z } from "zod";

export const routeShapes = ["loop", "out-and-back", "one-way"] as const;
export const regroupModes = ["no-drop", "wait", "own-pace"] as const;
export const publicRouteLink = z.string().max(400)
  .regex(/^https:\/\/(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z](?:[a-z0-9-]*[a-z0-9])?(?:[/?#][^\s\\]*)?$/i)
  .refine(value => !/[\s\\]/.test(value));

export const outdoorText = (maximum: number, minimum = 0) => z.string().refine(value =>
  value === value.trim() && [...value].length >= minimum && [...value].length <= maximum
  && !/\p{Cc}/u.test(value.replaceAll("\n", ""))
  && !/(@|[\p{L}\p{N}]:\/\/|www\.|(^|[^\p{L}\p{N}])(zalo|facebook|telegram|whatsapp)([^\p{L}\p{N}]|$)|[\p{L}\p{N}-]+\.(com|net|org|vn|me|io|link)([^\p{L}\p{N}]|$))/iu.test(value)
  && !/(^|[^0-9])([+]?84|0)([ .()/-]*[0-9]){8,10}([^0-9]|$)/.test(value));
export const outdoorRoute = z.strictObject({
  shape: z.enum(routeShapes),
  gatherBefore: z.number().int().min(0).max(180),
  finish: outdoorText(160),
  turnaround: outdoorText(160),
  landmark: outdoorText(180),
  link: publicRouteLink.nullable(),
  regroup: z.enum(regroupModes),
  regroupAt: outdoorText(160),
  leader: outdoorText(80),
  sweep: outdoorText(80),
  returnEarly: outdoorText(200),
}).refine(route =>
  (route.shape !== "one-way" || !!route.finish)
  && (route.shape === "out-and-back" || !route.turnaround)
  && (route.regroup !== "wait" || !!route.regroupAt)
  && (route.regroup !== "no-drop" || (!!route.leader && !!route.sweep && !!route.returnEarly)));
export type OutdoorRoute = z.infer<typeof outdoorRoute>;

export const publicTextFromForm = (form: FormData, name: string) => {
  const value = form.get(name);
  return typeof value === "string" ? value.trim() : "";
};

export const wholeNumberFromForm = (form: FormData, name: string) => {
  const value = publicTextFromForm(form, name);
  if (!value) return null;
  return /^\d{1,5}$/.test(value) ? Number(value) : NaN;
};

export function outdoorRouteFromForm(form: FormData) {
  return {
    shape: form.get("route_shape"), gatherBefore: wholeNumberFromForm(form, "route_gather"),
    finish: publicTextFromForm(form, "route_finish"), turnaround: publicTextFromForm(form, "route_turnaround"),
    landmark: publicTextFromForm(form, "route_landmark"), link: publicTextFromForm(form, "route_link") || null,
    regroup: form.get("route_regroup"), regroupAt: publicTextFromForm(form, "route_regroup_at"),
    leader: publicTextFromForm(form, "route_leader"), sweep: publicTextFromForm(form, "route_sweep"),
    returnEarly: publicTextFromForm(form, "route_return_early"),
  };
}

export function distanceMeters(value: string) {
  if (!/^\d{1,3}(?:[.,]\d{1,3})?$/.test(value)) return NaN;
  const [whole, decimal = ""] = value.replace(",", ".").split(".");
  return Number(whole) * 1000 + Number(decimal.padEnd(3, "0"));
}
