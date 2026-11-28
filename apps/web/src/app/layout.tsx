import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { Suspense, type ReactNode } from "react";
import { TabScrollRestorer } from "./tab-scroll-restorer";
import {FormHistoryGuard} from "./form-history-guard";
import "@fontsource/be-vietnam-pro/400.css";
import "@fontsource/be-vietnam-pro/500.css";
import "@fontsource/be-vietnam-pro/600.css";
import "@fontsource/be-vietnam-pro/700.css";
import "@fontsource/be-vietnam-pro/800.css";
import { readAppearance } from "@/modules/preferences/server";
import { v6Capabilities } from "@/config/v6";
import { AppearanceSync } from "@/modules/preferences/appearance-controls";
import { DiscoveryMemoryProvider } from "@/modules/map/discovery-memory";
import { SiteHeader } from "./site-header";
import { getSessionUser, readSessionBoundary } from "@/modules/auth/server";
import { SessionBoundaryGuard } from "@/modules/auth/session-boundary-guard";
import { LiveProvider } from "@/modules/live/provider";
import { MascotAssistant } from "@/modules/ui/mascot-assistant";
import { FeedbackHost } from "@/modules/feedback/host";
import { feedbackAppVersion } from "@/modules/feedback/service";
import "./globals.css";
import "@/modules/preferences/appearance.css";
import "./v6.css";

export const metadata: Metadata = {
  title: "SportMap",
  description: "Tìm kèo và bạn chơi thể thao quanh khu vực bạn chọn.",
};

export async function generateViewport(): Promise<Viewport> {
  // This keyboard-resize hint is Chromium-specific. WebKit logs an error for
  // the unsupported directive; its sheets already follow visualViewport.
  const agent=(await headers()).get("user-agent")??"";
  const chromium=/(?:Chrome|Chromium|Edg|OPR)\//.test(agent)&&!/(?:CriOS|EdgiOS|OPiOS)\//.test(agent);
  return {viewportFit:"cover",...(chromium?{interactiveWidget:"resizes-content" as const}:{})};
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const [appearance, capability, user, boundary] = await Promise.all([readAppearance(), v6Capabilities(), getSessionUser(), readSessionBoundary()]);
  const {theme, palette, motion, mascotHidden} = appearance.value;
  const content = <>
    <SiteHeader feedback={capability.feedback} />
    <DiscoveryMemoryProvider key={user?.id ?? "guest"}>
      <Suspense fallback={null}><TabScrollRestorer /></Suspense>
      <div id="main-content" tabIndex={-1}>{children}</div>
    </DiscoveryMemoryProvider>
    {capability.enabled && <MascotAssistant feedback={capability.feedback}/>}
    {capability.feedback && <FeedbackHost key={boundary} boundary={boundary} member={!!user} palette={palette}
      version={feedbackAppVersion()} />}
  </>;
  return (
    <html lang="vi" data-theme={theme} data-palette={capability.enabled ? palette : undefined}
      data-motion={capability.enabled ? motion : undefined} data-mascot={capability.enabled ? mascotHidden ? "hidden" : "visible" : undefined}>
      <head>
        <link rel="preconnect" href="https://enxdriqjbrqqmcvlkqzn.supabase.co" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://enxdriqjbrqqmcvlkqzn.supabase.co" />
      </head>
      <body>
        <SessionBoundaryGuard boundary={boundary} />
        {capability.enabled && <AppearanceSync boundary={boundary ?? null} value={appearance.value}/>}
        <FormHistoryGuard/>
        {capability.live && user && boundary ? <LiveProvider key={boundary} boundary={boundary} stream={capability.stream}>{content}</LiveProvider> : content}
      </body>
    </html>
  );
}
