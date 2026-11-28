"use client";

import { useEffect, useRef, useState } from "react";
import { v6Vi } from "@/i18n/v6-vi";
import { BrandMark, BrandWordmark } from "@/modules/ui/brand-mark";
import { readMascotCompanion, type MascotPose } from "@/modules/ui/mascot-companion";
import type { MascotTrick } from "@/modules/ui/mascot-3d/animator";
import { PinoArt } from "@/modules/ui/pino-art";
import { playMascotSfx } from "@/modules/ui/sound-engine";

const copy = v6Vi.authMascot;

function classifyField(target: EventTarget | null): { pose: MascotPose; peekOne: boolean } | null {
  if (!(target instanceof HTMLInputElement)) return null;
  if (target.type === "password") return { pose: "peek", peekOne: false };
  if (target.name.toLowerCase().includes("password") && target.type === "text") {
    return { pose: "peek", peekOne: true };
  }
  if (["email", "text", "tel", "number"].includes(target.type)) {
    return { pose: "radar", peekOne: false };
  }
  return null;
}

export function AuthMascot({
  variant = "login",
  celebrate = false,
}: {
  variant?: "login" | "register" | "recovery";
  celebrate?: boolean;
}) {
  const root = useRef<HTMLDivElement>(null);
  const flipToggle = useRef(0);
  const basePose: MascotPose = celebrate ? "cheer" : variant === "recovery" ? "think" : "wave";
  const [pose, setPose] = useState<MascotPose>(basePose);
  const [peekOne, setPeekOne] = useState(false);
  const [focusedField, setFocusedField] = useState(false);
  const [trickState, setTrickState] = useState<{ trick?: MascotTrick; key: number }>(() =>
    celebrate ? { trick: "somersault", key: 1 } : { key: 0 }
  );

  useEffect(() => {
    setPose(basePose);
    setPeekOne(false);
  }, [basePose]);

  useEffect(() => {
    const card = root.current?.closest(".sm-auth-card");
    if (!card) return;
    let resetTimer: number | undefined;

    const syncFromFocus = () => {
      window.clearTimeout(resetTimer);
      const next = classifyField(document.activeElement);
      if (next && card.contains(document.activeElement)) {
        setFocusedField(true);
        setPose(next.pose);
        setPeekOne(next.peekOne);
      } else {
        setFocusedField(false);
        setPose(basePose);
        setPeekOne(false);
      }
    };

    const onFocusIn = (event: Event) => {
      window.clearTimeout(resetTimer);
      const next = classifyField(event.target);
      if (next) {
        setFocusedField(true);
        setPose(next.pose);
        setPeekOne(next.peekOne);
      }
    };

    const onFocusOut = () => {
      window.clearTimeout(resetTimer);
      resetTimer = window.setTimeout(syncFromFocus, 90);
    };

    const onClick = (event: Event) => {
      const target = event.target;
      if (!(target instanceof HTMLElement)) return;
      const toggle = target.closest<HTMLButtonElement>("button[aria-controls][aria-pressed]");
      if (!toggle) return;
      window.setTimeout(() => {
        const controlled = toggle.getAttribute("aria-controls");
        const input = controlled ? document.getElementById(controlled) : null;
        if (input instanceof HTMLInputElement) {
          setFocusedField(true);
          setPose("peek");
          setPeekOne(input.type !== "password");
        }
      }, 20);
    };

    card.addEventListener("focusin", onFocusIn);
    card.addEventListener("focusout", onFocusOut);
    card.addEventListener("click", onClick);
    return () => {
      window.clearTimeout(resetTimer);
      card.removeEventListener("focusin", onFocusIn);
      card.removeEventListener("focusout", onFocusOut);
      card.removeEventListener("click", onClick);
    };
  }, [basePose]);

  const caption =
    pose === "peek"
      ? peekOne
        ? copy.peekOne
        : copy.peek
      : pose === "radar"
        ? copy.radar
        : pose === "cheer"
          ? copy.cheer
          : pose === "think"
            ? copy.think
            : variant === "register"
              ? copy.register
              : copy.welcome;

  return (
    <div ref={root} className="sm-auth-head">
      <div className="sm-auth-brand">
        <BrandMark size={36} />
        <BrandWordmark className="text-[16px]" />
      </div>
      <div className="sm-auth-mascot">
        <button
          type="button"
          className="sm-auth-mascot-stage"
          aria-label={copy.waveLabel}
          onClick={() => {
            const stunts: MascotTrick[] = ["signature", "somersault", "whistle", "scout", "backflip", "twirl", "cheer"];
            const next = stunts[flipToggle.current % stunts.length];
            flipToggle.current += 1;
            setTrickState((prev) => ({ trick: next, key: prev.key + 1 }));
            playMascotSfx(next, readMascotCompanion());
          }}
        >
          <PinoArt
            pose={pose}
            peekOne={peekOne}
            autonomous={!focusedField}
            trick={trickState.trick}
            trickKey={trickState.key}
            size={118}
            decorativeAura
          />
        </button>
        <p className="sm-auth-whisper" aria-live="polite">{caption}</p>
      </div>
    </div>
  );
}
