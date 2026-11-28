"use client";

import type { MascotCompanion } from "./mascot-companion";

export type MascotSoundId =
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
  | "cheer_celebrate"
  | "radar"
  | "radar_hop"
  | "wave"
  | "peek"
  | "peek_nudge";

export const bgmTracks = ["breeze", "rally", "matchpoint", "sprint"] as const;
export type BgmTrackId = (typeof bgmTracks)[number];

export interface SoundPrefs {
  bgm: boolean;
  sfx: boolean;
  volume: number; // 0.1 .. 1.0
  track: BgmTrackId;
}

const STORAGE_KEY = "sportmap:sound:v1";
export const soundChangeEvent = "sportmap:sound-change";

const DEFAULT_PREFS: SoundPrefs = {
  bgm: true,
  sfx: true,
  volume: 0.65,
  track: "breeze",
};

function isBgmTrack(value: unknown): value is BgmTrackId {
  return typeof value === "string" && (bgmTracks as readonly string[]).includes(value);
}

function clampVolume(value: number) {
  if (!Number.isFinite(value)) return DEFAULT_PREFS.volume;
  return Math.max(0.1, Math.min(1, Math.round(value * 20) / 20));
}

export function readSoundPrefs(): SoundPrefs {
  if (typeof window === "undefined") return { ...DEFAULT_PREFS };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(raw) as Partial<SoundPrefs>;
    return {
      bgm: typeof parsed.bgm === "boolean" ? parsed.bgm : DEFAULT_PREFS.bgm,
      sfx: typeof parsed.sfx === "boolean" ? parsed.sfx : DEFAULT_PREFS.sfx,
      volume: typeof parsed.volume === "number" ? clampVolume(parsed.volume) : DEFAULT_PREFS.volume,
      track: isBgmTrack(parsed.track) ? parsed.track : DEFAULT_PREFS.track,
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function writeSoundPrefs(patch: Partial<SoundPrefs>): SoundPrefs {
  const next: SoundPrefs = {
    ...readSoundPrefs(),
    ...patch,
  };
  next.volume = clampVolume(next.volume);
  if (!isBgmTrack(next.track)) next.track = DEFAULT_PREFS.track;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors in restricted browsing modes.
    }
    window.dispatchEvent(new CustomEvent(soundChangeEvent, { detail: next }));
    getSoundEngine().applyPrefs(next);
  }
  return next;
}

function midiToHz(midi: number) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// 1) BREEZE — Gentle sunny acoustic Lo-Fi ("Sáng trên sân", 76 BPM, 8-bar loop)
const BREEZE_BARS: { root: number; chord: number[]; melody: (number | null)[] }[] = [
  { root: 41, chord: [53, 57, 60, 64], melody: [72, null, 76, null, 79, null, 76, null] }, // Fmaj7
  { root: 40, chord: [52, 55, 59, 62], melody: [71, null, 74, null, 79, null, 74, null] }, // Em7
  { root: 38, chord: [50, 53, 57, 60, 64], melody: [69, null, 72, null, 77, null, 76, 74] }, // Dm9
  { root: 36, chord: [48, 52, 55, 59, 62], melody: [72, null, 76, null, 79, null, null, null] }, // Cmaj9
  { root: 41, chord: [53, 57, 60, 64, 67], melody: [76, null, 79, null, 81, null, 79, null] }, // Fmaj9
  { root: 40, chord: [52, 55, 59, 62], melody: [74, null, 76, null, 79, null, 74, null] }, // Em7
  { root: 45, chord: [57, 60, 64, 67], melody: [72, null, 76, null, 74, null, 72, null] }, // Am7
  { root: 43, chord: [55, 59, 62, 64], melody: [71, null, 74, null, 76, null, null, null] }, // G6
];

// 2) RALLY — Upbeat energetic sport pop-funk ("Nhịp sân sôi động", 118 BPM, 8-bar loop in G Major)
const RALLY_BARS: { bass: (number | null)[]; chord: number[]; lead: (number | null)[] }[] = [
  // Gmaj7
  { bass: [43, null, 55, 43, null, 43, 50, null], chord: [59, 62, 66, 67], lead: [74, null, 79, 78, null, 74, 76, null] },
  // A6
  { bass: [45, null, 57, 45, null, 45, 52, null], chord: [61, 64, 66, 69], lead: [76, null, 81, 79, null, 76, 74, null] },
  // Bm7
  { bass: [47, null, 59, 47, null, 47, 54, null], chord: [59, 62, 66, 69], lead: [78, null, 74, 78, null, 81, 79, 78] },
  // Dmaj9
  { bass: [38, null, 50, 38, 45, null, 50, 52], chord: [62, 66, 69, 73], lead: [74, null, 76, 78, 81, null, 78, null] },
  // Gmaj7 (second phrase — brighter hook!)
  { bass: [43, null, 55, 43, null, 43, 50, 55], chord: [59, 62, 66, 67], lead: [83, null, 81, 79, null, 74, 79, null] },
  // A7sus4 -> A
  { bass: [45, null, 57, 45, null, 45, 52, 55], chord: [61, 64, 67, 69], lead: [81, null, 79, 76, null, 79, 81, null] },
  // F#m7
  { bass: [42, null, 54, 42, null, 42, 49, null], chord: [57, 61, 64, 66], lead: [78, 81, null, 78, 76, null, 74, null] },
  // Bm7 -> D/A upbeat turnaround
  { bass: [47, null, 54, 47, 45, null, 50, 52], chord: [59, 62, 66, 69], lead: [74, null, 78, 81, 83, null, 81, null] },
];

// 3) MATCHPOINT — Dramatic championship finals tension ("Match Point", 132 BPM, 8-bar loop in D Minor)
const MATCHPOINT_BARS: { root: number; ostinato: number[]; brass: number[]; lead: (number | null)[] }[] = [
  // Dm — heroic stadium opening
  { root: 38, ostinato: [50, 57, 53, 57, 50, 57, 53, 57], brass: [50, 53, 57, 62], lead: [74, null, null, 77, 81, null, 79, 77] },
  // Bb — rising tension
  { root: 34, ostinato: [46, 53, 50, 53, 46, 53, 50, 53], brass: [46, 50, 53, 58], lead: [77, null, 74, null, 70, null, 74, 77] },
  // Gm — dark pivot
  { root: 43, ostinato: [43, 50, 46, 50, 43, 50, 46, 50], brass: [43, 46, 50, 55], lead: [79, null, 77, 74, 70, null, 74, null] },
  // A7 — dramatic dominant climax!
  { root: 45, ostinato: [45, 52, 49, 52, 45, 52, 55, 52], brass: [45, 49, 52, 57], lead: [76, null, 79, 81, 85, null, 81, null] },
  // Dm — soaring championship peak!
  { root: 38, ostinato: [50, 57, 62, 57, 50, 57, 62, 57], brass: [50, 57, 62, 65], lead: [86, null, 81, 82, 81, null, 77, 79] },
  // C — triumphant momentum
  { root: 36, ostinato: [48, 55, 60, 55, 48, 55, 60, 55], brass: [48, 52, 55, 60], lead: [84, null, 81, 79, 76, null, 79, 81] },
  // Bb — final push
  { root: 34, ostinato: [46, 53, 58, 53, 46, 53, 58, 53], brass: [46, 50, 53, 58], lead: [82, null, 81, 79, 77, null, 74, 77] },
  // A7sus4 -> A7 — thunderous fill turnaround
  { root: 45, ostinato: [45, 52, 57, 52, 45, 49, 52, 57], brass: [45, 49, 52, 55], lead: [79, 77, 76, null, 81, null, 76, null] },
];

// 4) SPRINT — High-energy neon night-run synthwave ("Bứt tốc", 126 BPM, 8-bar loop in A Minor / C Major)
const SPRINT_BARS: { bass: number; arp: number[]; pad: number[]; hook: (number | null)[] }[] = [
  // Am
  { bass: 45, arp: [57, 60, 64, 69, 64, 60, 64, 69], pad: [57, 60, 64], hook: [76, null, 79, 81, null, 76, null, 72] },
  // Fmaj7
  { bass: 41, arp: [53, 57, 60, 64, 60, 57, 60, 64], pad: [53, 57, 60], hook: [74, null, 76, 72, null, 69, null, null] },
  // Cmaj7
  { bass: 36, arp: [48, 52, 55, 60, 55, 52, 55, 60], pad: [52, 55, 60], hook: [76, null, 79, 84, null, 83, 79, null] },
  // G
  { bass: 43, arp: [55, 59, 62, 67, 62, 59, 62, 67], pad: [55, 59, 62], hook: [79, null, 74, 76, 79, null, 74, null] },
  // Am (higher drive)
  { bass: 45, arp: [57, 64, 60, 69, 72, 69, 64, 60], pad: [57, 60, 64], hook: [81, null, 84, 83, null, 81, 79, 76] },
  // F
  { bass: 41, arp: [53, 60, 57, 65, 69, 65, 60, 57], pad: [53, 57, 60], hook: [77, null, 76, 72, null, 76, 77, null] },
  // Dm7
  { bass: 38, arp: [50, 53, 57, 60, 62, 60, 57, 53], pad: [50, 53, 57], hook: [74, 76, 77, null, 81, null, 79, null] },
  // E7/G -> G lift
  { bass: 43, arp: [55, 59, 62, 67, 71, 67, 62, 59], pad: [55, 59, 62], hook: [79, null, 83, 81, 79, null, 76, null] },
];

const TRACK_CONFIG: Record<BgmTrackId, { stepMs: number; filterHz: number; targetGain: number; delaySec: number }> = {
  breeze: { stepMs: 395, filterHz: 1950, targetGain: 0.56, delaySec: 0.34 },
  rally: { stepMs: 254, filterHz: 3200, targetGain: 0.48, delaySec: 0.254 },
  matchpoint: { stepMs: 227, filterHz: 2850, targetGain: 0.50, delaySec: 0.227 },
  sprint: { stepMs: 238, filterHz: 3400, targetGain: 0.48, delaySec: 0.357 },
};

class SportMapSoundEngine {
  private ctx: AudioContext | null = null;
  private bgmBus: BiquadFilterNode | null = null;
  private bgmMaster: GainNode | null = null;
  private bgmDelay: DelayNode | null = null;
  private sfxBus: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private prefs: SoundPrefs = { ...DEFAULT_PREFS };
  private activeTrack: BgmTrackId | null = null;
  private gestureBound = false;
  private bgmTimer: number | null = null;
  private stepIndex = 0;
  private unlocked = false;
  private lastSfxAt = 0;

  init() {
    if (typeof window === "undefined") return;
    this.prefs = readSoundPrefs();
    if (this.gestureBound) return;
    this.gestureBound = true;

    const unlock = () => {
      this.unlocked = true;
      if (this.prefs.bgm || this.prefs.sfx) {
        this.ensureContext();
        if (this.ctx && this.ctx.state === "suspended") {
          void this.ctx.resume().then(() => this.syncBgmLoop());
        } else {
          this.syncBgmLoop();
        }
      }
      window.removeEventListener("pointerdown", unlock, true);
      window.removeEventListener("keydown", unlock, true);
      window.removeEventListener("touchstart", unlock, true);
    };

    window.addEventListener("pointerdown", unlock, { capture: true, passive: true });
    window.addEventListener("keydown", unlock, { capture: true, passive: true });
    window.addEventListener("touchstart", unlock, { capture: true, passive: true });
    document.addEventListener("visibilitychange", this.onVisibility);
  }

  private onVisibility = () => {
    if (!this.ctx || !this.bgmBus) return;
    if (document.visibilityState === "hidden") {
      this.stopBgmLoop(true);
    } else if (this.prefs.bgm && this.unlocked) {
      if (this.ctx.state === "suspended") {
        void this.ctx.resume().then(() => this.syncBgmLoop());
      } else {
        this.syncBgmLoop();
      }
    }
  };

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (this.ctx) return this.ctx;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      const ctx = new AudioCtx();
      this.ctx = ctx;

      const bgmMaster = ctx.createGain();
      bgmMaster.gain.value = 0.0001;

      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -14;
      compressor.knee.value = 12;
      compressor.ratio.value = 4;
      compressor.attack.value = 0.008;
      compressor.release.value = 0.18;

      const bgmFilter = ctx.createBiquadFilter();
      bgmFilter.type = "lowpass";
      bgmFilter.frequency.value = TRACK_CONFIG[this.prefs.track].filterHz;
      bgmFilter.Q.value = 0.55;

      const delay = ctx.createDelay(1.0);
      delay.delayTime.value = TRACK_CONFIG[this.prefs.track].delaySec;
      const delayFb = ctx.createGain();
      delayFb.gain.value = 0.22;
      const delayFilter = ctx.createBiquadFilter();
      delayFilter.type = "lowpass";
      delayFilter.frequency.value = 1450;
      const wet = ctx.createGain();
      wet.gain.value = 0.22;

      bgmFilter.connect(bgmMaster);
      bgmFilter.connect(delay);
      delay.connect(delayFilter);
      delayFilter.connect(delayFb);
      delayFb.connect(delay);
      delayFilter.connect(wet);
      wet.connect(bgmMaster);
      bgmMaster.connect(compressor);
      compressor.connect(ctx.destination);

      this.bgmBus = bgmFilter;
      this.bgmMaster = bgmMaster;
      this.bgmDelay = delay;

      const sfxMaster = ctx.createGain();
      sfxMaster.gain.value = 0.62 * this.prefs.volume;
      sfxMaster.connect(compressor);
      this.sfxBus = sfxMaster;

      const sr = ctx.sampleRate;
      const buf = ctx.createBuffer(1, sr, sr);
      const data = buf.getChannelData(0);
      for (let i = 0; i < sr; i += 1) data[i] = Math.random() * 2 - 1;
      this.noiseBuffer = buf;

      return ctx;
    } catch {
      return null;
    }
  }

  applyPrefs(next: SoundPrefs) {
    const trackChanged = next.track !== this.prefs.track;
    this.prefs = next;
    this.unlocked = true;
    if (next.bgm || next.sfx) {
      this.ensureContext();
      if (this.ctx && this.ctx.state === "suspended") {
        void this.ctx.resume().then(() => this.syncBgmLoop(trackChanged));
      }
    }
    const now = this.ctx?.currentTime ?? 0;
    if (this.sfxBus && this.ctx) {
      this.sfxBus.gain.cancelScheduledValues(now);
      this.sfxBus.gain.setTargetAtTime(next.sfx ? 0.62 * next.volume : 0.0001, now, 0.04);
    }
    this.syncBgmLoop(trackChanged);
  }

  private syncBgmLoop(restart = false) {
    if (!this.ctx || !this.bgmMaster || !this.bgmBus || !this.bgmDelay) return;
    const now = this.ctx.currentTime;
    const shouldPlay = this.prefs.bgm && this.unlocked && document.visibilityState === "visible";

    if (shouldPlay) {
      const cfg = TRACK_CONFIG[this.prefs.track];
      const needsReset = restart || this.activeTrack !== this.prefs.track || this.bgmTimer === null;

      this.bgmBus.frequency.cancelScheduledValues(now);
      this.bgmBus.frequency.setTargetAtTime(cfg.filterHz, now, 0.14);
      this.bgmDelay.delayTime.cancelScheduledValues(now);
      this.bgmDelay.delayTime.setTargetAtTime(cfg.delaySec, now, 0.14);

      this.bgmMaster.gain.cancelScheduledValues(now);
      this.bgmMaster.gain.setTargetAtTime(cfg.targetGain * this.prefs.volume, now, restart ? 0.18 : 0.45);

      if (needsReset) {
        if (this.bgmTimer !== null) {
          window.clearInterval(this.bgmTimer);
          this.bgmTimer = null;
        }
        if (this.activeTrack !== this.prefs.track) {
          this.stepIndex = 0;
        }
        this.activeTrack = this.prefs.track;
        this.playAmbientStep();
        this.bgmTimer = window.setInterval(() => this.playAmbientStep(), cfg.stepMs);
      }
    } else {
      this.stopBgmLoop(false);
    }
  }

  private stopBgmLoop(immediate: boolean) {
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    if (this.bgmMaster && this.ctx) {
      const now = this.ctx.currentTime;
      this.bgmMaster.gain.cancelScheduledValues(now);
      this.bgmMaster.gain.setTargetAtTime(0.0001, now, immediate ? 0.08 : 0.22);
    }
  }

  private playAmbientStep() {
    if (!this.ctx || !this.bgmBus || this.ctx.state !== "running") return;
    const ctx = this.ctx;
    const dest = this.bgmBus;
    const now = ctx.currentTime + 0.03;
    const step = this.stepIndex;
    this.stepIndex = (this.stepIndex + 1) % 64;

    if (this.prefs.track === "breeze") {
      this.stepBreeze(ctx, dest, now, step);
    } else if (this.prefs.track === "rally") {
      this.stepRally(ctx, dest, now, step);
    } else if (this.prefs.track === "matchpoint") {
      this.stepMatchPoint(ctx, dest, now, step);
    } else {
      this.stepSprint(ctx, dest, now, step);
    }
  }

  private stepBreeze(ctx: AudioContext, dest: AudioNode, now: number, step: number) {
    const bar = BREEZE_BARS[Math.floor(step / 8) % BREEZE_BARS.length];
    const beat = step % 8;

    if (beat === 0) {
      this.playPadTone(ctx, dest, midiToHz(bar.root), now, 3.1, 0.22, "sine");
      bar.chord.forEach((midi, idx) => {
        this.playFeltKey(ctx, dest, midiToHz(midi), now + idx * 0.048, 2.85, 0.13);
      });
    } else if (beat === 4) {
      bar.chord.slice(1, 4).forEach((midi, idx) => {
        this.playFeltKey(ctx, dest, midiToHz(midi), now + idx * 0.035, 1.55, 0.07);
      });
    }

    const note = bar.melody[beat];
    if (note !== null) {
      this.playKalimbaNote(ctx, dest, midiToHz(note), now, 0.9, 0.12);
    }
  }

  private stepRally(ctx: AudioContext, dest: AudioNode, now: number, step: number) {
    const barIdx = Math.floor(step / 8) % RALLY_BARS.length;
    const bar = RALLY_BARS[barIdx];
    const beat = step % 8;

    // Punchy, bouncy pop-funk sport beat!
    if (beat === 0 || beat === 3 || beat === 4) {
      this.playKick(ctx, dest, now, beat === 3 ? 0.24 : 0.38, false);
    }
    if (beat === 2 || beat === 6) {
      this.playSnare(ctx, dest, now, 0.24);
    }
    if (beat % 2 === 1) {
      this.playHiHat(ctx, dest, now, 0.13, beat === 7 && barIdx % 2 === 1);
    } else {
      this.playHiHat(ctx, dest, now, 0.06, false);
    }

    // Syncopated octave-jumping funky bassline
    const bassMidi = bar.bass[beat];
    if (bassMidi !== null) {
      this.playFunkPluck(ctx, dest, midiToHz(bassMidi), now, 0.24, 0.26, "triangle");
    }

    // Bright upbeat chord stabs on offbeats ("and" of 1, beat 3, "and" of 4)
    if (beat === 1 || beat === 4 || beat === 7) {
      const peak = beat === 4 ? 0.095 : 0.075;
      bar.chord.forEach((midi, idx) => {
        this.playFeltKey(ctx, dest, midiToHz(midi), now + idx * 0.014, 0.34, peak);
      });
    }

    // Joyful catchy marimba/synth lead melody
    const leadMidi = bar.lead[beat];
    if (leadMidi !== null) {
      this.playFunkPluck(ctx, dest, midiToHz(leadMidi), now, 0.34, 0.16, "sine");
    }
  }

  private stepMatchPoint(ctx: AudioContext, dest: AudioNode, now: number, step: number) {
    const barIdx = Math.floor(step / 8) % MATCHPOINT_BARS.length;
    const bar = MATCHPOINT_BARS[barIdx];
    const beat = step % 8;
    const stepSec = TRACK_CONFIG.matchpoint.stepMs / 1000;

    // Cinematic stadium taiko / bass-drum pulse + dramatic fills on bar 4 & bar 8!
    if (beat === 0 || beat === 4 || (beat === 6 && barIdx % 2 === 1)) {
      this.playKick(ctx, dest, now, beat === 0 ? 0.44 : 0.34, true);
    }
    if (beat === 2 || beat === 6) {
      this.playSnare(ctx, dest, now, 0.22);
    }
    // Epic tension snare/tom crescendo roll on end of phrase (bar 3 & bar 7)
    if ((barIdx === 3 || barIdx === 7) && beat >= 5) {
      this.playSnare(ctx, dest, now, 0.18 + (beat - 5) * 0.06);
      this.playSnare(ctx, dest, now + stepSec * 0.5, 0.16 + (beat - 5) * 0.05);
    }
    // Crisp ticking urgency hi-hat
    this.playHiHat(ctx, dest, now, beat % 2 === 0 ? 0.07 : 0.11, false);

    // Sweeping orchestral brass/string chord pad on downbeat
    if (beat === 0) {
      this.playPadTone(ctx, dest, midiToHz(bar.root), now, 1.85, 0.26, "sine");
      bar.brass.forEach((midi, idx) => {
        this.playBrassPad(ctx, dest, midiToHz(midi), now + idx * 0.015, 1.78, 0.068);
      });
    }

    // Driving heroic 8th-note ostinato string-synth pulse!
    const ostMidi = bar.ostinato[beat];
    this.playFunkPluck(ctx, dest, midiToHz(ostMidi), now, 0.20, 0.17, "sawtooth");

    // Soaring championship minor lead theme
    const leadMidi = bar.lead[beat];
    if (leadMidi !== null) {
      this.playBrassPad(ctx, dest, midiToHz(leadMidi), now, 0.46, 0.13);
      this.playKalimbaNote(ctx, dest, midiToHz(leadMidi), now, 0.42, 0.12);
    }
  }

  private stepSprint(ctx: AudioContext, dest: AudioNode, now: number, step: number) {
    const barIdx = Math.floor(step / 8) % SPRINT_BARS.length;
    const bar = SPRINT_BARS[barIdx];
    const beat = step % 8;

    // Four-on-the-floor energetic running / cycling pulse
    if (beat % 2 === 0) {
      this.playKick(ctx, dest, now, 0.36, false);
    }
    if (beat === 2 || beat === 6) {
      this.playSnare(ctx, dest, now, 0.22);
    }
    if (beat % 2 === 1) {
      this.playHiHat(ctx, dest, now, 0.14, beat === 7);
    }

    // Rolling pumping synth bass on every 8th note (pumps subtly on off-beats!)
    const bassPeak = beat % 2 === 1 ? 0.25 : 0.16;
    const bassPitch = beat === 7 && barIdx % 2 === 1 ? bar.bass + 12 : bar.bass;
    this.playFunkPluck(ctx, dest, midiToHz(bassPitch), now, 0.21, bassPeak, "sawtooth");

    // Warm wide neon pad on bar start
    if (beat === 0) {
      bar.pad.forEach((midi, idx) => {
        this.playBrassPad(ctx, dest, midiToHz(midi), now + idx * 0.02, 1.85, 0.055);
      });
    }

    // Sparkling neon arpeggio
    const arpMidi = bar.arp[beat];
    this.playKalimbaNote(ctx, dest, midiToHz(arpMidi), now, 0.28, 0.11);

    // Bright lifting sprint melody hook
    const hookMidi = bar.hook[beat];
    if (hookMidi !== null) {
      this.playFunkPluck(ctx, dest, midiToHz(hookMidi), now, 0.36, 0.15, "triangle");
    }
  }

  private playKick(ctx: AudioContext, dest: AudioNode, start: number, peak: number, deep: boolean) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(deep ? 118 : 148, start);
    osc.frequency.exponentialRampToValueAtTime(deep ? 38 : 48, start + (deep ? 0.14 : 0.095));
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(peak, start + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, start + (deep ? 0.30 : 0.19));
    osc.connect(g);
    g.connect(dest);
    osc.start(start);
    osc.stop(start + (deep ? 0.34 : 0.22));
  }

  private playSnare(ctx: AudioContext, dest: AudioNode, start: number, peak: number) {
    this.playNoiseBurst(ctx, dest, start, 0.12, "bandpass", 1900, 1200, 1.2, peak);
    this.playTone(ctx, dest, "triangle", 230, 130, start, 0.065, peak * 0.55);
  }

  private playHiHat(ctx: AudioContext, dest: AudioNode, start: number, peak: number, open: boolean) {
    this.playNoiseBurst(ctx, dest, start, open ? 0.12 : 0.036, "highpass", 6400, 7400, 1.0, peak);
  }

  private playBrassPad(ctx: AudioContext, dest: AudioNode, freq: number, start: number, dur: number, peak: number) {
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.type = "sawtooth";
    osc2.type = "sawtooth";
    osc1.frequency.setValueAtTime(freq, start);
    osc2.frequency.setValueAtTime(freq * 1.0035, start);

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(420, start);
    filter.frequency.linearRampToValueAtTime(Math.min(1800, freq * 3.2), start + Math.min(0.24, dur * 0.35));
    filter.frequency.exponentialRampToValueAtTime(520, start + dur);
    filter.Q.value = 0.9;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(peak, start + Math.min(0.14, dur * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(g);
    g.connect(dest);
    osc1.start(start);
    osc2.start(start);
    osc1.stop(start + dur + 0.05);
    osc2.stop(start + dur + 0.05);
  }

  private playFunkPluck(
    ctx: AudioContext,
    dest: AudioNode,
    freq: number,
    start: number,
    dur: number,
    peak: number,
    type: OscillatorType
  ) {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(Math.min(2800, freq * 5.2), start);
    filter.frequency.exponentialRampToValueAtTime(Math.max(240, freq * 1.4), start + dur);
    filter.Q.value = 1.2;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(peak, start + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);

    osc.connect(filter);
    filter.connect(g);
    g.connect(dest);
    osc.start(start);
    osc.stop(start + dur + 0.04);
  }

  private playPadTone(
    ctx: AudioContext,
    dest: AudioNode,
    freq: number,
    start: number,
    dur: number,
    peak: number,
    type: OscillatorType
  ) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(peak, start + 0.22);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(g);
    g.connect(dest);
    osc.start(start);
    osc.stop(start + dur + 0.05);
  }

  private playFeltKey(ctx: AudioContext, dest: AudioNode, freq: number, start: number, dur: number, peak: number) {
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const g = ctx.createGain();
    osc1.type = "sine";
    osc2.type = "triangle";
    osc1.frequency.setValueAtTime(freq, start);
    osc2.frequency.setValueAtTime(freq * 2, start);
    const overtone = ctx.createGain();
    overtone.gain.value = 0.09;

    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(peak, start + 0.045);
    g.gain.exponentialRampToValueAtTime(peak * 0.35, start + dur * 0.45);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);

    osc1.connect(g);
    osc2.connect(overtone);
    overtone.connect(g);
    g.connect(dest);
    osc1.start(start);
    osc2.start(start);
    osc1.stop(start + dur + 0.06);
    osc2.stop(start + dur + 0.06);
  }

  private playKalimbaNote(ctx: AudioContext, dest: AudioNode, freq: number, start: number, dur: number, peak: number) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, start);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(peak, start + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(g);
    g.connect(dest);
    osc.start(start);
    osc.stop(start + dur + 0.05);
  }

  private playNoiseBurst(
    ctx: AudioContext,
    dest: AudioNode,
    start: number,
    dur: number,
    filterType: BiquadFilterType,
    freqStart: number,
    freqEnd: number,
    q: number,
    peak: number
  ) {
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(freqStart, start);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), start + dur);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(peak, start + Math.min(0.025, dur * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);

    src.connect(filter);
    filter.connect(g);
    g.connect(dest);
    src.start(start);
    src.stop(start + dur + 0.04);
  }

  private playTone(
    ctx: AudioContext,
    dest: AudioNode,
    type: OscillatorType,
    freqStart: number,
    freqEnd: number,
    start: number,
    dur: number,
    peak: number
  ) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, start);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), start + dur);
    }
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(peak, start + Math.min(0.018, dur * 0.22));
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(g);
    g.connect(dest);
    osc.start(start);
    osc.stop(start + dur + 0.05);
  }

  private playWhistleBlast(ctx: AudioContext, dest: AudioNode, start: number, dur: number, pitchScale: number) {
    const f1 = 2780 * pitchScale;
    const f2 = 2990 * pitchScale;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.type = "sine";
    osc2.type = "triangle";
    osc1.frequency.setValueAtTime(f1 * 0.96, start);
    osc1.frequency.exponentialRampToValueAtTime(f1, start + 0.035);
    osc2.frequency.setValueAtTime(f2 * 0.96, start);
    osc2.frequency.exponentialRampToValueAtTime(f2, start + 0.035);

    const osc2Gain = ctx.createGain();
    osc2Gain.gain.value = 0.24;

    const lfo = ctx.createOscillator();
    lfo.type = "sine";
    lfo.frequency.setValueAtTime(32, start);

    const fmDepth = ctx.createGain();
    fmDepth.gain.value = 72;
    lfo.connect(fmDepth);
    fmDepth.connect(osc1.frequency);
    fmDepth.connect(osc2.frequency);

    const carrier = ctx.createGain();
    carrier.gain.setValueAtTime(0.0001, start);
    carrier.gain.linearRampToValueAtTime(0.32, start + 0.025);
    carrier.gain.setValueAtTime(0.30, start + dur - 0.045);
    carrier.gain.exponentialRampToValueAtTime(0.0001, start + dur);

    const amNode = ctx.createGain();
    amNode.gain.value = 0.72;
    const amDepth = ctx.createGain();
    amDepth.gain.value = 0.28;
    lfo.connect(amDepth);
    amDepth.connect(amNode.gain);

    osc1.connect(carrier);
    osc2.connect(osc2Gain);
    osc2Gain.connect(carrier);
    carrier.connect(amNode);
    amNode.connect(dest);

    this.playNoiseBurst(ctx, dest, start, dur, "bandpass", 2850 * pitchScale, 2600 * pitchScale, 5, 0.12);

    osc1.start(start);
    osc2.start(start);
    lfo.start(start);
    osc1.stop(start + dur + 0.04);
    osc2.stop(start + dur + 0.04);
    lfo.stop(start + dur + 0.04);
  }

  playMascotSfx(rawId: MascotSoundId, companion: MascotCompanion = "pino") {
    if (typeof window === "undefined") return;
    this.prefs = readSoundPrefs();
    if (!this.prefs.sfx) return;

    const perfNow = performance.now();
    if (perfNow - this.lastSfxAt < 110) return;
    this.lastSfxAt = perfNow;

    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    this.unlocked = true;
    if (ctx.state === "suspended") {
      void ctx.resume().then(() => {
        this.syncBgmLoop();
        this.scheduleSfx(rawId, companion);
      });
      return;
    }
    this.syncBgmLoop();
    this.scheduleSfx(rawId, companion);
  }

  private scheduleSfx(rawId: MascotSoundId, companion: MascotCompanion) {
    if (!this.ctx || !this.sfxBus) return;
    const ctx = this.ctx;
    const dest = this.sfxBus;
    const t = ctx.currentTime + 0.015;
    const pScale = companion === "kiko" ? 1.12 : companion === "bibi" ? 0.94 : 1.0;

    const id: MascotSoundId =
      rawId === "signature"
        ? companion === "bibi"
          ? "dunk"
          : companion === "kiko"
          ? "smash"
          : "juggle"
        : rawId;

    if (id === "whistle") {
      this.playWhistleBlast(ctx, dest, t + 0.2, 0.34, pScale);
      this.playWhistleBlast(ctx, dest, t + 0.72, 0.42, pScale * 1.03);
      return;
    }

    if (id === "scout") {
      this.playNoiseBurst(ctx, dest, t + 0.06, 0.22, "bandpass", 520, 1850, 2.2, 0.16);
      this.playTone(ctx, dest, "triangle", 523 * pScale, 659 * pScale, t + 0.24, 0.14, 0.24);
      this.playTone(ctx, dest, "triangle", 659 * pScale, 784 * pScale, t + 0.48, 0.16, 0.24);
      this.playTone(ctx, dest, "sine", 988 * pScale, 988 * pScale, t + 0.98, 0.26, 0.26);
      this.playTone(ctx, dest, "sine", 1318 * pScale, 1318 * pScale, t + 1.08, 0.38, 0.28);
      return;
    }

    if (id === "smash") {
      // Toss swoosh -> overhead whip smash -> crisp shuttlecock cork landing & 2nd floor bounce!
      this.playTone(ctx, dest, "sine", 340 * pScale, 680 * pScale, t + 0.12, 0.24, 0.18);
      this.playNoiseBurst(ctx, dest, t + 0.64, 0.18, "bandpass", 650, 2900, 1.8, 0.32);
      this.playTone(ctx, dest, "triangle", 580 * pScale, 145 * pScale, t + 0.78, 0.085, 0.44);
      this.playNoiseBurst(ctx, dest, t + 0.78, 0.06, "highpass", 1900, 3200, 1.4, 0.30);
      this.playTone(ctx, dest, "sine", 1175 * pScale, 1568 * pScale, t + 0.88, 0.22, 0.18);
      // Ground landing cork-tock #1 (p ≈ 0.65) + soft 2nd bounce (p ≈ 0.77)
      this.playTone(ctx, dest, "triangle", 410 * pScale, 190 * pScale, t + 1.65, 0.065, 0.32);
      this.playNoiseBurst(ctx, dest, t + 1.65, 0.045, "bandpass", 1200, 620, 2.2, 0.16);
      this.playTone(ctx, dest, "triangle", 460 * pScale, 250 * pScale, t + 1.96, 0.05, 0.18);
      return;
    }

    if (id === "juggle") {
      [0.1, 0.48, 0.84].forEach((offset, idx) => {
        const pitch = (195 + idx * 18) * pScale;
        this.playTone(ctx, dest, "sine", pitch, pitch * 0.46, t + offset, 0.11, 0.38);
        this.playNoiseBurst(ctx, dest, t + offset, 0.045, "bandpass", 420, 220, 1.5, 0.18);
      });
      this.playTone(ctx, dest, "sine", 260 * pScale, 92 * pScale, t + 1.24, 0.16, 0.48);
      this.playNoiseBurst(ctx, dest, t + 1.24, 0.24, "bandpass", 500, 2200, 1.8, 0.28);
      this.playTone(ctx, dest, "sine", 1046 * pScale, 1318 * pScale, t + 1.34, 0.24, 0.20);
      // 3 decreasing soccer ball bounces across the bottom floor!
      this.playTone(ctx, dest, "sine", 185 * pScale, 74 * pScale, t + 1.90, 0.11, 0.36);
      this.playTone(ctx, dest, "sine", 205 * pScale, 92 * pScale, t + 2.22, 0.09, 0.24);
      this.playTone(ctx, dest, "sine", 230 * pScale, 118 * pScale, t + 2.44, 0.07, 0.15);
      return;
    }

    if (id === "dunk") {
      [0.08, 0.36].forEach((offset) => {
        this.playTone(ctx, dest, "sine", 172 * pScale, 76 * pScale, t + offset, 0.13, 0.42);
        this.playNoiseBurst(ctx, dest, t + offset, 0.04, "bandpass", 650, 240, 2.0, 0.15);
      });
      this.playNoiseBurst(ctx, dest, t + 0.72, 0.34, "bandpass", 420, 1600, 2.0, 0.2);
      // Power floor slam + 2 crisp wide court rebounds!
      this.playTone(ctx, dest, "triangle", 220 * pScale, 78 * pScale, t + 1.56, 0.16, 0.46);
      this.playNoiseBurst(ctx, dest, t + 1.58, 0.22, "highpass", 2400, 5200, 1.1, 0.26);
      this.playTone(ctx, dest, "sine", 784 * pScale, 1046 * pScale, t + 1.62, 0.26, 0.20);
      this.playTone(ctx, dest, "sine", 178 * pScale, 82 * pScale, t + 1.96, 0.11, 0.30);
      this.playTone(ctx, dest, "sine", 196 * pScale, 98 * pScale, t + 2.26, 0.08, 0.18);
      return;
    }

    if (id === "somersault" || id === "backflip") {
      const startHz = id === "backflip" ? 310 : 260;
      this.playTone(ctx, dest, "sine", startHz * pScale, startHz * 2.5 * pScale, t + 0.22, 0.24, 0.3);
      this.playNoiseBurst(ctx, dest, t + 0.42, 0.38, "bandpass", 480, 1500, 1.6, 0.18);
      [523, 659, 784, 1046].forEach((hz, i) => {
        this.playTone(ctx, dest, "sine", hz * pScale, hz * pScale, t + 1.08 + i * 0.055, 0.26, 0.2);
      });
      return;
    }

    if (id === "twirl") {
      [523, 587, 659, 784, 880, 1046].forEach((hz, i) => {
        this.playTone(ctx, dest, "sine", hz * pScale, hz * pScale, t + i * 0.075, 0.32, 0.22);
      });
      return;
    }

    if (id === "cheer" || id === "cheer_celebrate") {
      const notes = [523, 659, 784, 1046];
      notes.forEach((hz, i) => {
        const at = t + i * 0.085;
        this.playTone(ctx, dest, "triangle", hz * pScale, hz * pScale, at, 0.36, 0.24);
        this.playTone(ctx, dest, "sine", hz * 2 * pScale, hz * 2 * pScale, at, 0.28, 0.1);
      });
      return;
    }

    if (id === "radar" || id === "radar_hop") {
      this.playTone(ctx, dest, "sine", 880 * pScale, 880 * pScale, t + 0.08, 0.28, 0.24);
      this.playTone(ctx, dest, "sine", 1318 * pScale, 1318 * pScale, t + 0.34, 0.34, 0.22);
      return;
    }

    if (id === "peek" || id === "peek_nudge") {
      this.playTone(ctx, dest, "sine", 440 * pScale, 587 * pScale, t + 0.04, 0.14, 0.22);
      return;
    }

    if (companion === "kiko") {
      this.playTone(ctx, dest, "sine", 1046, 1568, t + 0.04, 0.11, 0.24);
      this.playTone(ctx, dest, "sine", 1175, 1760, t + 0.18, 0.13, 0.22);
    } else {
      this.playTone(ctx, dest, "sine", 659 * pScale, 880 * pScale, t + 0.04, 0.14, 0.24);
      this.playTone(ctx, dest, "sine", 880 * pScale, 1046 * pScale, t + 0.17, 0.18, 0.22);
    }
  }
}

let singleton: SportMapSoundEngine | null = null;
export function getSoundEngine(): SportMapSoundEngine {
  if (!singleton) singleton = new SportMapSoundEngine();
  return singleton;
}

export function playMascotSfx(id: MascotSoundId, companion?: MascotCompanion) {
  if (typeof window === "undefined") return;
  getSoundEngine().playMascotSfx(id, companion);
}
