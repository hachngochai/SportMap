"use client";

import {useEffect, useRef, useState, useTransition} from "react";
import {useRouter} from "next/navigation";
import {Check, Monitor, Moon, Palette, RotateCcw, Sparkles, Sun} from "lucide-react";
import {accountVi} from "@/i18n/account-vi";
import {v6Vi as copy} from "@/i18n/v6-vi";
import {
  mascotCompanions,
  readMascotCompanion,
  writeMascotCompanion,
  type MascotCompanion,
  type MascotPose,
} from "@/modules/ui/mascot-companion";
import type {MascotTrick} from "@/modules/ui/mascot-3d/animator";
import {cueMascot} from "@/modules/ui/mascot-motion";
import {PinoArt} from "@/modules/ui/pino-art";
import {SoundSettingsCard} from "@/modules/ui/sound-controls";
import {saveAppearance} from "./actions";
import {motionChoices, palettes, type Appearance} from "./appearance";
import {themes} from "./theme";

type StuntId =
  | "signature"
  | "smash"
  | "juggle"
  | "dunk"
  | "whistle"
  | "scout"
  | "somersault"
  | "backflip"
  | "twirl"
  | "cheer"
  | "peek";

const stuntButtons: { id: StuntId; label: keyof typeof copy.mascotTricks }[] = [
  { id: "signature", label: "signature" },
  { id: "smash", label: "smash" },
  { id: "juggle", label: "juggle" },
  { id: "dunk", label: "dunk" },
  { id: "whistle", label: "whistle" },
  { id: "scout", label: "scout" },
  { id: "somersault", label: "somersault" },
  { id: "backflip", label: "backflip" },
  { id: "twirl", label: "twirl" },
  { id: "cheer", label: "cheer" },
  { id: "peek", label: "peek" },
];
const themeIcons = { light: Sun, dark: Moon, system: Monitor } as const;

const syncChannel = "sportmap-v6-appearance";
const paletteColors: Record<Appearance["palette"], string> = {
  emerald: "#006b50",
  forest: "#2d6346",
  ocean: "#006d77",
  ivory: "#825334",
  mint: "#10b981",
};

function apply(value: Appearance) {
  const attributes = document.documentElement.dataset;
  attributes.palette = value.palette;
  attributes.theme = value.theme;
  attributes.motion = value.motion;
  attributes.mascot = value.mascotHidden ? "hidden" : "visible";
}

export function AppearanceSync({boundary,value}: {boundary: string | null; value: Appearance}) {
  const router = useRouter();
  useEffect(() => apply(value),[value.palette,value.theme,value.motion,value.mascotHidden]);
  useEffect(() => {
    if (!window.BroadcastChannel) return;
    const channel = new BroadcastChannel(syncChannel);
    channel.onmessage = ({data}) => {
      if (data?.boundary === boundary) router.refresh();
    };
    return () => channel.close();
  }, [boundary, router]);
  return null;
}

export function AppearanceControls({value, revision, boundary}: {value: Appearance; revision: number; boundary: string | null}) {
  const router = useRouter();
  const [draft, setDraft] = useState(value);
  const [companion, setCompanion] = useState<MascotCompanion>("pino");
  const [previewPose, setPreviewPose] = useState<MascotPose | null>(null);
  const [trickState, setTrickState] = useState<{ trick?: MascotTrick; key: number }>({ key: 0 });
  const [notice, setNotice] = useState("");
  const [pending, startTransition] = useTransition();
  const saved = useRef(value);
  const savedCompanion = useRef<MascotCompanion>("pino");
  const version = useRef(revision);
  const previewing = useRef(false);
  const poseTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    const initial = readMascotCompanion();
    setCompanion(initial);
    savedCompanion.current = initial;
    return () => {
      window.clearTimeout(poseTimer.current);
      if (previewing.current) apply(saved.current);
    };
  }, []);
  useEffect(() => {
    saved.current = value;
    version.current = revision;
    if (!previewing.current) setDraft(value);
  }, [value.palette,value.theme,value.motion,value.mascotHidden,revision]);

  function preview(next: Appearance) {
    previewing.current = JSON.stringify(next) !== JSON.stringify(saved.current);
    setDraft(next);
    apply(next);
    setNotice("");
  }

  function runStunt(stunt: StuntId) {
    window.clearTimeout(poseTimer.current);
    if (stunt === "peek") {
      setPreviewPose("peek");
      cueMascot("peek_nudge");
      poseTimer.current = window.setTimeout(() => setPreviewPose(null), 1900);
      return;
    }
    setPreviewPose(null);
    setTrickState((prev) => ({ trick: stunt, key: prev.key + 1 }));
    cueMascot(stunt === "cheer" ? "cheer_celebrate" : stunt);
  }

  function selectCompanion(next: MascotCompanion) {
    setCompanion(next);
    writeMascotCompanion(next);
    runStunt("signature");
    setNotice("");
  }

  function undoAll() {
    preview(saved.current);
    setCompanion(savedCompanion.current);
    writeMascotCompanion(savedCompanion.current);
    setPreviewPose(null);
  }

  function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    startTransition(async () => {
      writeMascotCompanion(companion);
      const result = await saveAppearance(draft, version.current, boundary).catch(() => "network" as const);
      if (result === "saved") {
        if (JSON.stringify(saved.current) !== JSON.stringify(draft)) version.current += 1;
        saved.current = draft;
        savedCompanion.current = companion;
        previewing.current = false;
        apply(draft);
        setNotice("saved");
        cueMascot("cheer_celebrate");
        if (window.BroadcastChannel) {
          const channel = new BroadcastChannel(syncChannel);
          channel.postMessage({boundary, companion});
          channel.close();
        }
        router.refresh();
      } else {
        apply(saved.current);
        previewing.current = false;
        setNotice(result);
      }
    });
  }

  return <form className="v6-panel mt-6" onSubmit={save}>
    <h2 className="flex items-center gap-2 text-lg font-bold"><Palette size={20} aria-hidden="true" className="text-emerald-700"/>{accountVi.appearance}</h2>
    <fieldset disabled={pending} className="mt-4 grid gap-4">
      <legend className="sr-only">{accountVi.appearance}</legend>
      <div className="grid gap-2">
        <div className="sm-palette-swatches" role="group" aria-label={copy.palette}>
          {palettes.map(palette => (
            <button key={palette} type="button" className="sm-palette-swatch"
              aria-pressed={draft.palette === palette}
              onClick={() => preview({...draft, palette})}>
              <span className="sm-swatch-dot" style={{background: paletteColors[palette]}} aria-hidden="true"/>
              <span className="truncate">{copy.palettes[palette].replace(/^SportMap\s+/,"")}</span>
            </button>
          ))}
        </div>
        <label className="field-label">{copy.palette}
          <select name="palette" value={draft.palette} onChange={event => preview({...draft, palette:event.target.value as Appearance["palette"]})}>
            {palettes.map(palette => <option key={palette} value={palette}>{copy.palettes[palette]}</option>)}
          </select>
        </label>
      </div>
      <fieldset className="grid gap-2">
        <legend className="mb-2 text-sm font-semibold">{copy.theme}</legend>
        <div className="flex flex-wrap gap-2">
          {themes.map(theme => {
            const Icon = themeIcons[theme];
            return <label key={theme} className="v6-choice">
              <input type="radio" name="theme" value={theme} checked={draft.theme === theme} onChange={() => preview({...draft, theme})}/>
              <Icon size={15} aria-hidden="true" className="shrink-0 text-emerald-700"/>
              {copy.modes[theme]}
            </label>;
          })}
        </div>
      </fieldset>
      <label className="field-label">{copy.motion}
        <select name="motion" value={draft.motion} onChange={event => preview({...draft, motion:event.target.value as Appearance["motion"]})}>
          {motionChoices.map(motion => <option key={motion} value={motion}>{copy.motions[motion]}</option>)}
        </select>
      </label>
      <div id="appearance-mascot" className="sm-mascot-picker" data-dimmed={draft.mascotHidden || undefined}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-semibold">{copy.mascotCompanion}</span>
          <span className="text-xs font-semibold text-slate-600">{copy.mascotPreview}</span>
        </div>
        <div className="sm-trick-bar" role="group" aria-label={copy.mascotPreview}>
          {stuntButtons.map((stunt) => (
            <button
              key={stunt.id}
              type="button"
              className="sm-mascot-preview-btn"
              onClick={() => runStunt(stunt.id)}
              disabled={draft.mascotHidden}
            >
              <Sparkles size={13} aria-hidden="true" />
              {copy.mascotTricks[stunt.label]}
            </button>
          ))}
        </div>
        <div className="sm-mascot-grid" role="group" aria-label={copy.mascotCompanion}>
          {mascotCompanions.map((id) => {
            const active = companion === id;
            const pose: MascotPose = active && previewPose ? previewPose : "wave";
            return (
              <button
                key={id}
                type="button"
                className="sm-mascot-card"
                aria-pressed={active}
                onClick={() => selectCompanion(id)}
              >
                <PinoArt
                  companion={id}
                  pose={pose}
                  autonomous={active && !draft.mascotHidden}
                  trick={active ? trickState.trick : undefined}
                  trickKey={active ? trickState.key : 0}
                  size={74}
                />
                <span className="sm-mascot-name">{copy.mascots[id].name}</span>
                <span className="sm-mascot-tag">{copy.mascots[id].tagline}</span>
              </button>
            );
          })}
        </div>
      </div>
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input type="checkbox" name="mascot" checked={draft.mascotHidden} onChange={event => preview({...draft, mascotHidden:event.target.checked})}/>
        {copy.hideMascot}
      </label>
      <SoundSettingsCard />
      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" className="primary-button"><Check size={16} aria-hidden="true"/>{pending ? copy.saving : copy.save}</button>
        <button type="button" className="filter-button" onClick={undoAll}><RotateCcw size={15} aria-hidden="true"/>{copy.undo}</button>
      </div>
    </fieldset>
    {notice === "saved" && <p role="status" className="mt-3 text-sm">{copy.saved}</p>}
    {notice && notice !== "saved" && <p role="alert" className="mt-3 text-sm text-red-800">
      {notice === "conflict" ? copy.conflict : notice === "session" ? copy.session : copy.network}
      {notice === "conflict" && <button type="button" className="sm-action-link" onClick={() => location.reload()}>{copy.reload}</button>}
    </p>}
  </form>;
}
