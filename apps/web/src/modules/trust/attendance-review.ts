import { z } from "zod";
import { outdoorText } from "../games/outdoor-route.ts";

export const attendanceCaseKind = z.enum(["disputed", "host-absent"]);
export type AttendanceCaseKind = z.infer<typeof attendanceCaseKind>;
export const attendanceResolution = z.enum(["void", "dismissed"]);
const note = outdoorText(250, 5);
const game = z.string().regex(/^[a-zA-Z0-9-]{1,80}$/);
export const fileAttendanceCase = z.object({
  game, request: z.uuid(), kind: attendanceCaseKind, note,
});
export const reviewAttendanceCase = z.object({ case: z.uuid(), decision: attendanceResolution, note });
export const attendanceCaseOutcome = z.enum(["saved", "already_filed", "invalid", "unavailable", "stale", "error"]);
export type AttendanceCaseOutcome = z.infer<typeof attendanceCaseOutcome>;

export const attendanceCaseState = z.object({
  canReport: z.boolean(), disputed: z.boolean(),
  cases: z.array(z.object({ kind: attendanceCaseKind, resolution: attendanceResolution.nullable(), reviewNote: z.string().nullable() })),
});
export type AttendanceCaseState = z.infer<typeof attendanceCaseState>;

export const attendanceCaseQueue = z.array(z.object({
  id: z.uuid(), game, title: z.string(), kind: attendanceCaseKind, note: z.string(),
  host: z.boolean().nullable(), player: z.boolean().nullable(), createdAt: z.iso.datetime({ offset: true }),
}));
export type AttendanceCaseQueue = z.infer<typeof attendanceCaseQueue>;
