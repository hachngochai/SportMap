export const cancellationReasons = ["weather", "venue", "attendance", "other"] as const;
export type CancellationReason = (typeof cancellationReasons)[number];
