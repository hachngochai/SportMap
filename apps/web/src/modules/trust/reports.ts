export const reportKinds = ["game", "profile", "direct_message", "game_message", "game_cover"] as const;
export type ReportKind = (typeof reportKinds)[number];
export const reportReasons = ["harassment", "spam", "fraud", "unsafe_location", "incorrect_details", "other"] as const;
export const coverReportReasons = ["image_rights", "sensitive_image", "other"] as const;
export type ReportStatus = "saved" | "limited" | "failed";
