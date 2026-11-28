"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { ChevronRight, CircleHelp, MessageSquarePlus, Music, Palette, Sparkles, VolumeX, WandSparkles } from "lucide-react";
import { redesignVi } from "@/i18n/redesign-vi";
import { v6Vi } from "@/i18n/v6-vi";
import { openFeedback } from "@/modules/feedback/launch-request";
import { mascotArtSrc, useMascotCompanion, type MascotPose } from "./mascot-companion";
import { mascotAreaEvent, mascotCueEvent, type MascotCue, type MascotCueDetail } from "./mascot-motion";
import type { MascotTrick } from "./mascot-3d/animator";
import type { MascotStageController } from "./mascot-3d/mascot-3d-canvas";
import { PinoArt } from "./pino-art";
import { useSoundPrefs } from "./sound-controls";
import { bgmTracks, playMascotSfx } from "./sound-engine";

const Mascot3DCanvas = dynamic(
  () => import("./mascot-3d/mascot-3d-canvas").then((mod) => mod.Mascot3DCanvas),
  { ssr: false }
);

const copy = redesignVi.assistant;
const sections = {
  home: { ...copy.home, href: "/" },
  players: { ...copy.players, href: "/intents" },
  activity: { ...copy.activity, href: "/" },
  inbox: { ...copy.inbox, href: "/notifications#inbox-notifications" },
  profile: { ...copy.profile, href: "/account/edit?section=sports#profile-sports" },
  general: { ...copy.general, href: "/" },
};

const roamTricks: MascotTrick[] = [
  "smash",
  "juggle",
  "dunk",
  "somersault",
  "whistle",
  "backflip",
  "scout",
  "signature",
  "twirl",
  "cheer",
];

function assistantSection(path: string) {
  if (path === "/") return "home";
  if (/^\/(players|intents|groups)(\/|$)/.test(path)) return "players";
  if (path === "/my-games") return "activity";
  if (path === "/notifications") return "inbox";
  if (path === "/account") return "profile";
  return "general";
}

function cueToTrick(cue: MascotCue | "wave_welcome"): MascotTrick | undefined {
  if (cue === "signature") return "signature";
  if (cue === "smash") return "smash";
  if (cue === "juggle") return "juggle";
  if (cue === "dunk") return "dunk";
  if (cue === "whistle") return "whistle";
  if (cue === "scout") return "scout";
  if (cue === "somersault") return "somersault";
  if (cue === "backflip") return "backflip";
  if (cue === "twirl") return "twirl";
  if (cue === "cheer_celebrate") return "cheer";
  if (cue === "radar_hop") return "radar";
  if (cue === "wave" || cue === "wave_welcome") return "wave";
  return undefined;
}

function reactionDurationMs(cue: MascotCue | "wave_welcome"): number {
  if (cue === "peek_nudge") return 4000;
  if (cue === "smash" || cue === "juggle" || cue === "dunk" || cue === "signature") return 2750;
  return 2100;
}

function reactionTextFor(cue: MascotCue | "wave_welcome", custom?: string): string | null {
  if (custom) return custom;
  if (cue === "wave_welcome" || cue === "peek_nudge") return null;
  return v6Vi.mascotReactions[cue] ?? null;
}

function isMotionReduced() {
  if (typeof window === "undefined") return true;
  const attr = document.documentElement.dataset.motion;
  if (attr === "reduced" || attr === "off") return true;
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}

function viewportStageSize(): { width: number; height: number } {
  if (typeof window === "undefined") return { width: 1024, height: 360 };
  const width = Math.max(320, window.innerWidth || 1024);
  const height = Math.round(Math.min(420, Math.max(270, (window.innerHeight || 760) * 0.46)));
  return { width, height };
}

export function MascotAssistant({ feedback }: { feedback: boolean }) {
  const path = usePathname();
  const panelId = useId();
  const root = useRef<HTMLDivElement>(null);
  const moverRef = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const stageCtrlRef = useRef<MascotStageController | null>(null);
  const roamXRef = useRef(0);
  const altDirRef = useRef<-1 | 1>(1);

  const [hidden, setHidden] = useState(false);
  const [foreground, setForeground] = useState(true);
  const [open, setOpen] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [help, setHelp] = useState(false);
  const [stageLive, setStageLive] = useState(false);
  const [mount3D, setMount3D] = useState(false);
  const [stageDims, setStageDims] = useState(viewportStageSize);
  const [cue, setCue] = useState<MascotCue | "wave_welcome" | null>(null);
  const [reactionText, setReactionText] = useState<string | null>(null);
  const [trickState, setTrickState] = useState<{ trick?: MascotTrick; shootDir: -1 | 1; key: number }>({
    shootDir: 1,
    key: 0,
  });
  const showIndex = useRef(0);
  const [walkDir, setWalkDir] = useState<-1 | 0 | 1>(0);
  const [soundPrefs, updateSound] = useSoundPrefs();
  const companion = useMascotCompanion();
  const companionLabel = copy.companionName[companion];
  const section = assistantSection(path);
  const guide = sections[section];

  // Hide roaming buddy where a dedicated 3D stage or bottom chat composer already owns the screen.
  const isStageRoute = /^\/(login|register|forgot-password|settings|players\/chat|games\/[^/]+\/chat)(\/|$)/.test(path);
  const hasMap = path === "/" || path === "/players";
  const currentState = open ? "listen_feedback" : cue ?? "idle_breathe";
  const activePose: MascotPose = open
    ? "think"
    : cue === "radar_hop"
      ? "radar"
      : cue === "cheer_celebrate"
        ? "cheer"
        : cue === "peek_nudge"
          ? "peek"
          : "wave";

  const pickShootDir = useCallback((): -1 | 1 => {
    const x = roamXRef.current;
    if (x > 24) return -1;
    if (x < -24) return 1;
    altDirRef.current = altDirRef.current === 1 ? -1 : 1;
    return altDirRef.current;
  }, []);

  const syncPosition = useCallback((x: number) => {
    roamXRef.current = x;
    if (moverRef.current) {
      moverRef.current.style.transform = `translate3d(${x.toFixed(1)}px, 0, 0)`;
    }
    stageCtrlRef.current?.setRoamPx(x);
  }, []);

  const handleStageController = useCallback((ctrl: MascotStageController | null) => {
    stageCtrlRef.current = ctrl;
    if (ctrl) ctrl.setRoamPx(roamXRef.current);
  }, []);

  useEffect(() => {
    const onResize = () => {
      const next = viewportStageSize();
      setStageDims(next);
      // Keep mascot cleanly inside the new viewport bounds when rotating or resizing desktop <-> mobile!
      const w = next.width;
      const minX = w >= 1024 ? -Math.min(460, Math.round(w * 0.36)) : -Math.min(200, Math.max(54, Math.round(w * 0.42 - 36)));
      const maxX = w >= 1024
        ? Math.min(460, Math.round(w * 0.36))
        : hasMap
        ? Math.max(-24, Math.round(w * 0.5 - 182))
        : Math.min(200, Math.max(54, Math.round(w * 0.42 - 36)));
      const clamped = Math.min(maxX, Math.max(minX, roamXRef.current));
      if (clamped !== roamXRef.current) syncPosition(clamped);
    };
    onResize();
    window.addEventListener("resize", onResize, { passive: true });
    return () => window.removeEventListener("resize", onResize);
  }, [hasMap, syncPosition]);

  useEffect(() => {
    const html = document.documentElement;
    const sync = () => { setHidden(html.dataset.mascot === "hidden"); };
    const visibility = () => { setForeground(document.visibilityState === "visible"); };
    sync();
    visibility();
    const observer = new MutationObserver(sync);
    observer.observe(html, { attributes: true, attributeFilter: ["data-mascot"] });
    document.addEventListener("visibilitychange", visibility);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", visibility);
    };
  }, []);

  useEffect(() => {
    let welcome = false;
    try {
      welcome = !sessionStorage.getItem("sportmap:pino-welcomed");
      if (welcome) sessionStorage.setItem("sportmap:pino-welcomed", "1");
    } catch { /* Cosmetic state never blocks the assistant. */ }
    let timer: number | undefined;
    function show(raw: MascotCueDetail | "wave_welcome") {
      window.clearTimeout(timer);
      const next = typeof raw === "string" ? raw : raw.cue;
      const customLabel = typeof raw === "string" ? undefined : raw.label;
      setCue(next);
      setReactionText(reactionTextFor(next, customLabel));
      const mapped = cueToTrick(next);
      if (mapped) {
        const dir = pickShootDir();
        setTrickState((prev) => ({ trick: mapped, shootDir: dir, key: prev.key + 1 }));
      }
      timer = window.setTimeout(() => {
        setCue(null);
        setReactionText(null);
      }, reactionDurationMs(next));
    }
    const onCue = (event: Event) => show((event as CustomEvent<MascotCueDetail>).detail);
    window.addEventListener(mascotCueEvent, onCue);
    if (welcome) show("signature");
    return () => {
      window.removeEventListener(mascotCueEvent, onCue);
      window.clearTimeout(timer);
    };
  }, [pickShootDir]);

  // Free-roaming full-viewport patrol (zero React re-renders per frame!) & unbounded 3D stunts!
  useEffect(() => {
    if (hidden || isStageRoute || !foreground || open || hovered || cue || isMotionReduced()) {
      setWalkDir(0);
      return;
    }

    const bounds = () => {
      const w = window.innerWidth || 1024;
      if (w >= 1024) {
        const half = Math.min(460, Math.round(w * 0.36));
        return { minX: -half, maxX: half };
      }
      const leftHalf = Math.min(200, Math.max(54, Math.round(w * 0.42 - 36)));
      if (hasMap) {
        // Stay cleanly left of the floating mobile "Bản đồ" button while walking the bottom shelf.
        const maxRight = Math.max(-24, Math.round(w * 0.5 - 182));
        return { minX: -leftHalf, maxX: maxRight };
      }
      return { minX: -leftHalf, maxX: leftHalf };
    };

    let rafId = 0;
    let last = performance.now();
    const initialBounds = bounds();
    let x = Math.min(initialBounds.maxX, Math.max(initialBounds.minX, roamXRef.current));
    syncPosition(x);
    let mode: "walk" | "perform" = "perform";
    let phaseTimer = 1.6;
    let targetX = x;
    let dir: -1 | 0 | 1 = 0;
    let trickIdx = 0;

    const pickTarget = (currentX: number) => {
      const { minX, maxX } = bounds();
      const mid = (minX + maxX) * 0.5;
      const span = Math.max(48, (maxX - minX) * 0.5);
      const goRight = currentX <= mid;
      const offset = span * (0.42 + Math.random() * 0.58);
      const next = goRight ? mid + offset : mid - offset;
      return Math.min(maxX, Math.max(minX, next));
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;

      if (mode === "perform") {
        phaseTimer -= dt;
        if (phaseTimer <= 0) {
          targetX = pickTarget(x);
          dir = targetX >= x ? 1 : -1;
          setWalkDir(dir);
          mode = "walk";
        }
      } else {
        const speed = window.innerWidth >= 1024 ? 86 : 54;
        const delta = targetX - x;
        const step = dir * speed * dt;
        if (Math.abs(delta) <= Math.abs(step) + 2) {
          x = targetX;
          syncPosition(x);
          dir = 0;
          setWalkDir(0);
          mode = "perform";
          phaseTimer = 3.05;
          const stunt = roamTricks[trickIdx % roamTricks.length];
          trickIdx += 1;
          const shoot = pickShootDir();
          setTrickState((prev) => ({ trick: stunt, shootDir: shoot, key: prev.key + 1 }));
        } else {
          x += step;
          syncPosition(x);
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [hidden, isStageRoute, hasMap, foreground, open, hovered, cue, pickShootDir, syncPosition]);

  useEffect(() => { setOpen(false); setHelp(false); }, [hidden, path]);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  // Defer loading the heavy Three.js 3D mascot bundle until after hydration + browser idle
  // so initial mobile/desktop page paint, search, and venue photos load at maximum speed.
  useEffect(() => {
    if (hidden || isStageRoute || mount3D) return;
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof win.requestIdleCallback === "function") {
      const id = win.requestIdleCallback(() => setMount3D(true), { timeout: 1400 });
      return () => win.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(() => setMount3D(true), 900);
    return () => window.clearTimeout(timer);
  }, [hidden, isStageRoute, mount3D]);

  if (hidden || isStageRoute) return null;
  return (
    <div
      ref={root}
      className="sm-assistant sm-animated-pino"
      data-has-map={hasMap}
      data-mascot-state={currentState}
      data-foreground={foreground}
      onKeyDown={event => {
        if (event.key === "Escape" && open) { event.stopPropagation(); setOpen(false); trigger.current?.focus(); }
      }}
      onBlur={event => {
        if (event.relatedTarget instanceof Node && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      {/* Full-viewport unbounded transparent 3D stage mounted lazily after idle */}
      {mount3D && (
        <Mascot3DCanvas
          companion={companion}
          pose={activePose}
          walkDir={open || hovered ? 0 : walkDir}
          shootDir={trickState.shootDir}
          autonomous={false}
          fullStage
          trick={trickState.trick}
          trickKey={trickState.key}
          canvasWidth={stageDims.width}
          canvasHeight={stageDims.height}
          onReady={() => setStageLive(true)}
          onController={handleStageController}
        />
      )}

      <div
        ref={moverRef}
        className="sm-assistant-mover"
        style={{ transform: `translate3d(${roamXRef.current.toFixed(1)}px, 0, 0)` }}
        onPointerEnter={() => setHovered(true)}
        onPointerLeave={() => setHovered(false)}
      >
        <button
          ref={trigger}
          type="button"
          className="sm-pino-trigger sm-interactive"
          aria-label={companionLabel}
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => {
            const next = !open;
            setOpen(next);
            setHelp(false);
            if (next) playMascotSfx("wave", companion);
          }}
        >
          {!stageLive && (
            <span className="sm-pino-character" style={{ width: 66, height: 66 }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={mascotArtSrc(companion, activePose)}
                alt=""
                width={66}
                height={66}
                decoding="async"
                draggable={false}
                className="sm-pino-img"
              />
            </span>
          )}
          {cue === "peek_nudge" && !open && <span className="sm-pino-nudge" aria-hidden="true" />}
        </button>
        {cue === "peek_nudge" && !open && <span className="sm-pino-hint">{copy.hasSuggestions}</span>}
        {cue && cue !== "peek_nudge" && reactionText && !open && (
          <span className="sm-pino-reaction" aria-hidden="true">{reactionText}</span>
        )}
      </div>

      {open && (
        <section id={panelId} className="sm-pino-popover" aria-label={companionLabel}>
          <div className="sm-pino-popover-head">
            <PinoArt pose="wave" size={44} interactive3D={false} />
            <p className="sm-pino-title">{companionLabel}</p>
          </div>
          <button
            type="button"
            className="sm-menu-item"
            onClick={() => {
              const stunt = roamTricks[showIndex.current % roamTricks.length];
              showIndex.current += 1;
              setOpen(false);
              const dir = pickShootDir();
              setTrickState((prev) => ({ trick: stunt, shootDir: dir, key: prev.key + 1 }));
              playMascotSfx(stunt, companion);
            }}
          >
            <WandSparkles size={18} aria-hidden="true" />{v6Vi.mascotShowtime}<ChevronRight aria-hidden="true" size={15} />
          </button>
          <button
            type="button"
            className="sm-menu-item"
            onClick={() => updateSound({ bgm: !soundPrefs.bgm })}
          >
            {soundPrefs.bgm ? <Music size={18} aria-hidden="true" /> : <VolumeX size={18} aria-hidden="true" />}
            {soundPrefs.bgm ? v6Vi.sound.quickBgmOn : v6Vi.sound.quickBgmOff}
          </button>
          <button
            type="button"
            className="sm-menu-item"
            onClick={() => {
              const idx = bgmTracks.indexOf(soundPrefs.track);
              const nextTrack = bgmTracks[(idx + 1) % bgmTracks.length];
              updateSound({ bgm: true, track: nextTrack });
            }}
          >
            <Sparkles size={18} aria-hidden="true" />
            {v6Vi.sound.quickNextTrack(v6Vi.sound.tracks[soundPrefs.track].name)}
          </button>
          {feedback && (
            <button
              type="button"
              className="sm-menu-item"
              aria-haspopup="dialog"
              onClick={() => { setOpen(false); openFeedback(trigger.current); }}
            >
              <MessageSquarePlus size={18} aria-hidden="true" />{copy.feedback}<ChevronRight aria-hidden="true" size={15} />
            </button>
          )}
          {section === "home" ? (
            <button
              type="button"
              className="sm-menu-item"
              onClick={() => {
                setOpen(false);
                window.dispatchEvent(new CustomEvent(mascotAreaEvent, { detail: trigger.current }));
              }}
            >
              <Sparkles size={18} aria-hidden="true" />{guide.action}<ChevronRight aria-hidden="true" size={15} />
            </button>
          ) : (
            <Link href={guide.href} prefetch={false} className="sm-menu-item" onClick={() => setOpen(false)}>
              <Sparkles size={18} aria-hidden="true" />{guide.action}<ChevronRight aria-hidden="true" size={15} />
            </Link>
          )}
          <Link href="/settings" prefetch={false} className="sm-menu-item" onClick={() => setOpen(false)}>
            <Palette size={18} aria-hidden="true" />{copy.customize}<ChevronRight aria-hidden="true" size={15} />
          </Link>
          <button type="button" className="sm-menu-item" aria-expanded={help} onClick={() => setHelp(!help)}>
            <CircleHelp size={18} aria-hidden="true" />{copy.help}
          </button>
          {help && <ul className="sm-pino-tips">{guide.tips.map(tip => <li key={tip}>{tip}</li>)}</ul>}
        </section>
      )}
    </div>
  );
}
