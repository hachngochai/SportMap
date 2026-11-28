export const navigationPaths = {
  explore: "/",
  players: "/players",
  activity: "/my-games",
  inbox: "/notifications",
  intents: "/intents",
  account: "/account",
} as const;

export type NavigationSource = keyof typeof navigationPaths;
type NavigationSection = Exclude<NavigationSource, "intents">;

export function navigationSource(value: unknown): NavigationSource | undefined {
  return typeof value === "string" && Object.hasOwn(navigationPaths, value)
    ? value as NavigationSource
    : undefined;
}

export function gameNavigationSource(value: unknown) {
  const source = navigationSource(value);
  return source === "explore" || source === "activity" || source === "inbox" || source === "intents" ? source : undefined;
}

export function withNavigationSource(path: string, source?: NavigationSource) {
  if (!source) return path;
  return path + (path.includes("?") ? "&" : "?") + "from=" + source;
}

export function currentSection(path: string, source?: NavigationSource): NavigationSection | undefined {
  if (path === "/" || path === "/games/new") return "explore";
  if (path === "/intents") return "players";
  if (path === "/players/profile") return source === "players" ? "players" : "account";
  if (path.startsWith("/players/chat/") && source === "inbox") return "inbox";
  if (path === "/players" || path.startsWith("/players/")) return "players";
  if (path === "/my-games") return "activity";
  if (path === "/notifications") return "inbox";
  if (path === "/account" || path.startsWith("/account/") || path === "/settings" || path === "/moderation" || path.startsWith("/admin")) return "account";
  if (path.startsWith("/games/")) {
    if (source === "activity" || source === "inbox") return source;
    if (source === "intents") return "players";
    if (path.endsWith("/edit") || path.endsWith("/attendance")) return "activity";
    return "explore";
  }
}
