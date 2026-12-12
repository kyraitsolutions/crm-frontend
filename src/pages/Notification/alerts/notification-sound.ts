// Notification tones, synthesised with the Web Audio API: no audio files to download,
// license or cache, and each tone is under a second. The chosen tone and volume are kept
// per device (a laptop and a phone can sound different).
//
// Browsers only allow sound after the user has interacted with the page; until then
// play() quietly does nothing.

export type ToneId = "chime" | "pop" | "bell" | "soft" | "none";

export const TONES: { id: ToneId; label: string; hint: string }[] = [
  { id: "chime", label: "Kyra chime", hint: "Two bright rising notes (default)" },
  { id: "pop", label: "Pop", hint: "One short, light tap" },
  { id: "bell", label: "Bell", hint: "A clear ring that fades out" },
  { id: "soft", label: "Soft", hint: "Low and gentle, for quiet offices" },
  { id: "none", label: "No sound", hint: "Silent on this device" },
];

const TONE_KEY = "_kyra-notification-tone";
const VOLUME_KEY = "_kyra-notification-volume";
const DEFAULT_TONE: ToneId = "chime";
const DEFAULT_VOLUME = 0.6;
/** Several notifications at once (e.g. an import) play one sound, not a burst. */
const MIN_GAP_MS = 1500;

let context: AudioContext | null = null;
let lastPlayed = 0;

const isTone = (value: unknown): value is ToneId => TONES.some((tone) => tone.id === value);

export function getTone(): ToneId {
  try {
    const saved = localStorage.getItem(TONE_KEY);
    return isTone(saved) ? saved : DEFAULT_TONE;
  } catch {
    return DEFAULT_TONE;
  }
}

export function setTone(tone: ToneId) {
  try {
    localStorage.setItem(TONE_KEY, tone);
  } catch {
    /* private mode: keep the default */
  }
}

export function getVolume(): number {
  try {
    const saved = Number(localStorage.getItem(VOLUME_KEY));
    return localStorage.getItem(VOLUME_KEY) !== null && Number.isFinite(saved) ? Math.min(1, Math.max(0, saved)) : DEFAULT_VOLUME;
  } catch {
    return DEFAULT_VOLUME;
  }
}

export function setVolume(volume: number) {
  try {
    localStorage.setItem(VOLUME_KEY, String(Math.min(1, Math.max(0, volume))));
  } catch {
    /* ignore */
  }
}

function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  context ??= new Ctor();
  if (context.state === "suspended") void context.resume().catch(() => undefined);
  return context;
}

type Note = { freq: number; at: number; length: number; type?: OscillatorType; gain?: number; glideTo?: number };

function playNotes(notes: Note[], volume: number) {
  const ctx = audio();
  if (!ctx || volume <= 0) return;
  const start = ctx.currentTime + 0.01;
  const master = ctx.createGain();
  master.gain.value = volume * 0.5;
  master.connect(ctx.destination);
  for (const note of notes) {
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    const t = start + note.at;
    osc.type = note.type ?? "sine";
    osc.frequency.setValueAtTime(note.freq, t);
    if (note.glideTo) osc.frequency.exponentialRampToValueAtTime(note.glideTo, t + note.length);
    // Fast attack, smooth exponential release: no clicks.
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(note.gain ?? 1, t + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, t + note.length);
    osc.connect(env).connect(master);
    osc.start(t);
    osc.stop(t + note.length + 0.05);
  }
}

const RECIPES: Record<Exclude<ToneId, "none">, Note[]> = {
  // E6 → A6, with a quiet octave on top for sparkle.
  chime: [
    { freq: 1318.5, at: 0, length: 0.28 },
    { freq: 2637, at: 0, length: 0.18, gain: 0.15 },
    { freq: 1760, at: 0.12, length: 0.5 },
    { freq: 3520, at: 0.12, length: 0.3, gain: 0.12 },
  ],
  pop: [{ freq: 880, glideTo: 520, at: 0, length: 0.12, type: "triangle" }],
  // A bell-like ring: fundamental plus inharmonic partials, long decay.
  bell: [
    { freq: 1046.5, at: 0, length: 0.9 },
    { freq: 2093, at: 0, length: 0.6, gain: 0.3 },
    { freq: 2794, at: 0, length: 0.4, gain: 0.15 },
  ],
  soft: [
    { freq: 523.25, at: 0, length: 0.35, type: "triangle", gain: 0.8 },
    { freq: 659.25, at: 0.16, length: 0.5, type: "triangle", gain: 0.8 },
  ],
};

/** Play a tone now. `force` skips the anti-burst gap (for the Preview button). */
export function playTone(tone: ToneId = getTone(), { volume = getVolume(), force = false } = {}) {
  if (tone === "none") return;
  const now = Date.now();
  if (!force && now - lastPlayed < MIN_GAP_MS) return;
  lastPlayed = now;
  try {
    playNotes(RECIPES[tone], volume);
  } catch {
    /* audio blocked or unavailable: notifications still show */
  }
}
