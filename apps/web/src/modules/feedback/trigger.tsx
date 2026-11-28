"use client";

import { MessageSquarePlus } from "lucide-react";
import { feedbackVi } from "@/i18n/feedback-vi";
import { openFeedback } from "./launch-request";

export function FeedbackTrigger({ className = "" }: { className?: string }) {
  return <button className={"sm-btn-soft " + className} type="button" aria-haspopup="dialog"
    onClick={event => openFeedback(event.currentTarget)}>
    <MessageSquarePlus size={18} aria-hidden="true" />{feedbackVi.title}
  </button>;
}
