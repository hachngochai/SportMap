export const feedbackLaunchEvent = "sportmap:feedback-open";

export function openFeedback(returnFocus: HTMLElement | null) {
  window.dispatchEvent(new CustomEvent(feedbackLaunchEvent, { detail: returnFocus }));
}
