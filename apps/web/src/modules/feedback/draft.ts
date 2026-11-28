import {z} from "zod";
import {feedbackInput, type FeedbackInput} from "./contract.ts";

export type FeedbackDraft = {
  message:string;
  kind:FeedbackInput["kind"];
  contact:boolean;
  email:string;
  image:string|null;
  attempt:FeedbackInput|null;
};

export const emptyFeedback: FeedbackDraft = {message:"",kind:null,contact:false,email:"",image:null,attempt:null};
const storageKey = "sportmap-v6-feedback";
const draftSchema = z.object({
  message:z.string().max(1500).default(""), kind:feedbackInput.shape.kind.default(null),
  contact:z.boolean().default(false), email:z.string().max(254).default(""),
  image:feedbackInput.shape.image.default(null), attempt:feedbackInput.nullable().default(null),
});

export function reconcileFeedbackDraft(boundary: string|null): FeedbackDraft {
  try {
    const raw = sessionStorage.getItem(storageKey);
    if (!raw) return emptyFeedback;
    const saved = JSON.parse(raw);
    if (saved?.boundary === boundary) {
      const parsed = draftSchema.safeParse(saved.draft);
      if (parsed.success && (!parsed.data.attempt || parsed.data.attempt.boundary === boundary)) return parsed.data;
    }
    sessionStorage.removeItem(storageKey);
  } catch { /* The form remains usable with memory only. */ }
  return emptyFeedback;
}

export function writeFeedbackDraft(boundary: string|null,draft: FeedbackDraft) {
  try {
    if (!draft.message && !draft.image && !draft.email) sessionStorage.removeItem(storageKey);
    else sessionStorage.setItem(storageKey,JSON.stringify({boundary,draft}));
  } catch { /* The form remains usable with memory only. */ }
}
