"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Flame, Leaf, Music, Rocket, Sparkles, Volume2, VolumeX, Zap } from "lucide-react";
import { v6Vi } from "@/i18n/v6-vi";
import { readMascotCompanion } from "./mascot-companion";
import {
  bgmTracks,
  getSoundEngine,
  playMascotSfx,
  readSoundPrefs,
  soundChangeEvent,
  writeSoundPrefs,
  type BgmTrackId,
  type SoundPrefs,
} from "./sound-engine";

const copy = v6Vi.sound;

const trackIcons: Record<BgmTrackId, typeof Leaf> = {
  breeze: Leaf,
  rally: Zap,
  matchpoint: Flame,
  sprint: Rocket,
};

export function useSoundPrefs(): [SoundPrefs, (patch: Partial<SoundPrefs>) => void] {
  const [prefs, setPrefs] = useState<SoundPrefs>({ bgm: true, sfx: true, volume: 0.65, track: "breeze" });

  useEffect(() => {
    const engine = getSoundEngine();
    engine.init();
    setPrefs(readSoundPrefs());
    const onChange = (event: Event) => {
      const detail = (event as CustomEvent<SoundPrefs>).detail;
      if (detail) setPrefs(detail);
      else setPrefs(readSoundPrefs());
    };
    window.addEventListener(soundChangeEvent, onChange);
    return () => window.removeEventListener(soundChangeEvent, onChange);
  }, []);

  function update(patch: Partial<SoundPrefs>) {
    setPrefs(writeSoundPrefs(patch));
  }

  return [prefs, update];
}

function TrackGrid({
  selected,
  bgmOn,
  onSelect,
}: {
  selected: BgmTrackId;
  bgmOn: boolean;
  onSelect: (track: BgmTrackId) => void;
}) {
  return (
    <div className="grid gap-1.5">
      <span className="text-xs font-semibold text-slate-700">{copy.trackLabel}</span>
      <div className="sm-track-grid" role="group" aria-label={copy.trackLabel}>
        {bgmTracks.map((id) => {
          const Icon = trackIcons[id];
          const active = bgmOn && selected === id;
          return (
            <button
              key={id}
              type="button"
              className="sm-track-chip"
              aria-pressed={active}
              onClick={() => onSelect(id)}
            >
              <span className="flex items-center gap-1.5 font-bold">
                <Icon size={14} aria-hidden="true" className="shrink-0" />
                <span className="truncate">{copy.tracks[id].name}</span>
              </span>
              <span className="sm-track-hint">{copy.tracks[id].hint}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function HeaderSoundButton() {
  const [prefs, update] = useSoundPrefs();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const anyOn = prefs.bgm || prefs.sfx;

  useEffect(() => {
    if (!open) return;
    const onOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) {
        setOpen(false);
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onOutside);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onOutside);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="sm-sound-wrap">
      <button
        type="button"
        className="sm-sound-btn"
        aria-label={`${copy.buttonLabel} (${anyOn ? copy.on : copy.off})`}
        aria-expanded={open}
        aria-controls={panelId}
        data-active={anyOn ? "true" : undefined}
        onClick={() => setOpen((v) => !v)}
      >
        {anyOn ? <Volume2 size={18} aria-hidden="true" /> : <VolumeX size={18} aria-hidden="true" />}
        {prefs.bgm && <span className="sm-sound-dot" aria-hidden="true" />}
      </button>

      {open && (
        <section id={panelId} className="sm-sound-popover" aria-label={copy.heading}>
          <div className="flex items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
              <Music size={15} aria-hidden="true" className="text-emerald-700" />
              {copy.heading}
            </p>
            <button
              type="button"
              className="sm-action-link text-xs"
              onClick={() => {
                if (anyOn) update({ bgm: false, sfx: false });
                else {
                  update({ bgm: true, sfx: true });
                  playMascotSfx("wave", readMascotCompanion());
                }
              }}
            >
              {anyOn ? copy.muteAll : copy.enableAll}
            </button>
          </div>

          <label className="sm-sound-row">
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-slate-900">{copy.bgm}</span>
              <span className="block text-xs text-slate-500">{copy.bgmHelp}</span>
            </span>
            <input
              type="checkbox"
              className="sm-sound-checkbox"
              checked={prefs.bgm}
              onChange={(e) => update({ bgm: e.target.checked })}
            />
          </label>

          <TrackGrid
            selected={prefs.track}
            bgmOn={prefs.bgm}
            onSelect={(track) => update({ bgm: true, track })}
          />

          <label className="sm-sound-row">
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-slate-900">{copy.sfx}</span>
              <span className="block text-xs text-slate-500">{copy.sfxHelp}</span>
            </span>
            <input
              type="checkbox"
              className="sm-sound-checkbox"
              checked={prefs.sfx}
              onChange={(e) => {
                const enabled = e.target.checked;
                update({ sfx: enabled });
                if (enabled) playMascotSfx("wave", readMascotCompanion());
              }}
            />
          </label>

          <label className="grid gap-1.5 pt-1 text-xs font-semibold text-slate-700">
            <span className="flex items-center justify-between">
              <span>{copy.volume}</span>
              <span>{Math.round(prefs.volume * 100)}%</span>
            </span>
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.05}
              value={prefs.volume}
              disabled={!anyOn}
              onChange={(e) => update({ volume: Number(e.target.value) })}
              className="w-full accent-emerald-600"
            />
          </label>

          <button
            type="button"
            className="sm-btn-soft mt-1 w-full justify-center text-xs"
            onClick={() => {
              if (!prefs.sfx) update({ sfx: true });
              playMascotSfx("whistle", readMascotCompanion());
            }}
          >
            <Sparkles size={14} aria-hidden="true" />
            {copy.testChime}
          </button>
        </section>
      )}
    </div>
  );
}

export function SoundSettingsCard() {
  const [prefs, update] = useSoundPrefs();
  const anyOn = prefs.bgm || prefs.sfx;

  return (
    <div className="sm-sound-panel">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-sm font-bold text-slate-900">
          <Music size={16} aria-hidden="true" className="text-emerald-700" />
          {copy.heading}
        </span>
        <button
          type="button"
          className="sm-mascot-preview-btn"
          onClick={() => {
            if (!prefs.sfx) update({ sfx: true });
            playMascotSfx("whistle", readMascotCompanion());
          }}
        >
          <Volume2 size={13} aria-hidden="true" />
          {copy.testChime}
        </button>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        <label className="sm-sound-row">
          <span className="min-w-0">
            <span className="block text-sm font-semibold text-slate-900">{copy.bgm}</span>
            <span className="block text-xs text-slate-500">{copy.bgmHelp}</span>
          </span>
          <input
            type="checkbox"
            className="sm-sound-checkbox"
            checked={prefs.bgm}
            onChange={(e) => update({ bgm: e.target.checked })}
          />
        </label>

        <label className="sm-sound-row">
          <span className="min-w-0">
            <span className="block text-sm font-semibold text-slate-900">{copy.sfx}</span>
            <span className="block text-xs text-slate-500">{copy.sfxHelp}</span>
          </span>
          <input
            type="checkbox"
            className="sm-sound-checkbox"
            checked={prefs.sfx}
            onChange={(e) => {
              const enabled = e.target.checked;
              update({ sfx: enabled });
              if (enabled) playMascotSfx("wave", readMascotCompanion());
            }}
          />
        </label>
      </div>

      <TrackGrid
        selected={prefs.track}
        bgmOn={prefs.bgm}
        onSelect={(track) => update({ bgm: true, track })}
      />

      <label className="grid gap-1 text-xs font-semibold text-slate-700">
        <span className="flex items-center justify-between">
          <span>{copy.volume}</span>
          <span>{Math.round(prefs.volume * 100)}%</span>
        </span>
        <input
          type="range"
          min={0.1}
          max={1}
          step={0.05}
          value={prefs.volume}
          disabled={!anyOn}
          onChange={(e) => update({ volume: Number(e.target.value) })}
          className="w-full accent-emerald-600"
        />
      </label>
    </div>
  );
}
