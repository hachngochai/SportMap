import {z} from "zod";

export const feedbackCursor = z.object({
  before: z.uuid().optional(),
  before_at: z.iso.datetime({offset:true}).optional(),
}).refine(cursor => !cursor.before_at || !!cursor.before);
export type FeedbackCursor = z.infer<typeof feedbackCursor>;

export function feedbackPageHref(path: string, id: string, submittedAt?: string | null) {
  const params = new URLSearchParams({before:id});
  if (submittedAt) params.set("before_at",submittedAt);
  return path + "?" + params;
}
