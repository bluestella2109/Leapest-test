import { getSharedAudioContext } from './audio';

export type AmbientTrackId = 'koto_waves' | 'ocean_waves' | 'koto_garden' | 'bamboo_rain';

export interface AmbientTrackMeta {
  id: AmbientTrackId;
  title: string;
  subtitle: string;
  badge: string;
}

export const AMBIENT_TRACKS: AmbientTrackMeta[] = [
  {
    id: 'koto_waves',
    title: '海辺の琴',
    subtitle: '寄せる白波と穏やかな箏の調べ',
    badge: '凪・箏',
  },
  {
    id: 'ocean_waves',
    title: '潮騒・静波',
    subtitle: '心を鎮める深い海の波音のみ',
    badge: '波音',
  },
  {
    id: 'koto_garden',
    title: '月夜の箏・風鈴',
    subtitle: '縁側に響く都節の箏と硝子風鈴',
    badge: '雅・風',
  },
  {
    id: 'bamboo_rain',
    title: '竹林の雨・鹿威し',
    subtitle: '静かな雨音と時を刻む鹿威し',
    badge: '雨・竹',
  },
];

const AMBIENT_PREFS_KEY = 'kobuntimer_ambient_bgm_v1';

interface AmbientState {
  isPlaying: boolean;
  trackId: AmbientTrackId;
  volume: number;
  pausedForSushi: boolean;
}

const loadPrefs = (): { trackId: AmbientTrackId; volume: number } => {
  try {
    const raw = localStorage.getItem(AMBIENT_PREFS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const validTrack = AMBIENT_TRACKS.some(t => t.id === parsed.trackId)
        ? (parsed.trackId as AmbientTrackId)
        : 'koto_waves';
      const vol =
        typeof parsed.volume === 'number' && Number.isFinite(parsed.volume)
          ? Math.max(0, Math.min(1, parsed.volume))
          : 0.45;
      return { trackId: validTrack, volume: vol };
    }
  } catch {
    // ignore
  }
  return { trackId: 'koto_waves', volume: 0.45 };
};

const initialPrefs = loadPrefs();
let state: AmbientState = {
  isPlaying: false,
  trackId: initialPrefs.trackId,
  volume: initialPrefs.volume,
  pausedForSushi: false,
};

const listeners = new Set<(s: AmbientState) => void>();

function savePrefs() {
  try {
    localStorage.setItem(
      AMBIENT_PREFS_KEY,
      JSON.stringify({ trackId: state.trackId, volume: state.volume })
    );
  } catch {
    // ignore
  }
}

function notify() {
  const snapshot = { ...state };
  listeners.forEach(fn => fn(snapshot));
}

export function subscribeAmbientState(fn: (s: AmbientState) => void): () => void {
  listeners.add(fn);
  fn({ ...state });
  return () => listeners.delete(fn);
}

export function getAmbientState(): AmbientState {
  return { ...state };
}

// Active Web Audio synthesis nodes & timers
let masterGainNode: GainNode | null = null;
let noiseSourceNode: AudioBufferSourceNode | null = null;
let lfoOscNode: OscillatorNode | null = null;
let melodyTimerId: number | null = null;
let fxTimerId: number | null = null;
let kotoStep = 0;
let resumeAfterSushi = false;

// Pre-generated pink-like warm noise buffer
let cachedPinkBuffer: AudioBuffer | null = null;
function getPinkNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (cachedPinkBuffer && cachedPinkBuffer.sampleRate === ctx.sampleRate) {
    return cachedPinkBuffer;
  }
  const length = ctx.sampleRate * 6; // 6-second seamless loop
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const output = buffer.getChannelData(0);
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.96900 * b2 + white * 0.1538520;
    b3 = 0.86650 * b3 + white * 0.3104856;
    b4 = 0.55000 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.0168980;
    output[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.075;
    b6 = white * 0.115926;
  }
  cachedPinkBuffer = buffer;
  return buffer;
}

/**
 * Plucks a gentle Japanese Koto string using Karplus-inspired harmonic blend
 */
function pluckKotoNote(ctx: AudioContext, dest: AudioNode, freq: number, gainLevel = 0.16) {
  const now = ctx.currentTime;
  const noteGain = ctx.createGain();
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(Math.min(4800, freq * 5.2), now);
  filter.frequency.exponentialRampToValueAtTime(Math.max(400, freq * 1.4), now + 1.8);

  noteGain.gain.setValueAtTime(0.0001, now);
  noteGain.gain.linearRampToValueAtTime(gainLevel, now + 0.014);
  noteGain.gain.exponentialRampToValueAtTime(gainLevel * 0.38, now + 0.32);
  noteGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.6);

  // Fundamental + warm octave triangle + subtle 3rd harmonic shimmer
  const osc1 = ctx.createOscillator();
  osc1.type = 'triangle';
  osc1.frequency.setValueAtTime(freq, now);

  const osc2 = ctx.createOscillator();
  osc2.type = 'sine';
  osc2.frequency.setValueAtTime(freq * 2, now);
  const g2 = ctx.createGain();
  g2.gain.setValueAtTime(0.32, now);

  const osc3 = ctx.createOscillator();
  osc3.type = 'sine';
  osc3.frequency.setValueAtTime(freq * 3, now);
  const g3 = ctx.createGain();
  g3.gain.setValueAtTime(0.11, now);

  osc1.connect(filter);
  osc2.connect(g2);
  g2.connect(filter);
  osc3.connect(g3);
  g3.connect(filter);

  filter.connect(noteGain);
  noteGain.connect(dest);

  osc1.start(now);
  osc2.start(now);
  osc3.start(now);
  osc1.stop(now + 2.7);
  osc2.stop(now + 2.7);
  osc3.stop(now + 2.7);
}

/**
 * Delicate wind-chime (Furin) harmonic chime
 */
function playFurinChime(ctx: AudioContext, dest: AudioNode) {
  const now = ctx.currentTime;
  const baseFreqs = [1760, 1975.53, 2349.32, 2637.02];
  const f = baseFreqs[Math.floor(Math.random() * baseFreqs.length)];
  const osc = ctx.createOscillator();
  const oscOver = ctx.createOscillator();
  const g = ctx.createGain();
  const gOver = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(f, now);
  oscOver.type = 'sine';
  oscOver.frequency.setValueAtTime(f * 2.41, now);

  g.gain.setValueAtTime(0.0001, now);
  g.gain.linearRampToValueAtTime(0.045, now + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 1.85);

  gOver.gain.setValueAtTime(0.015, now);
  gOver.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);

  osc.connect(g);
  oscOver.connect(gOver);
  gOver.connect(g);
  g.connect(dest);

  osc.start(now);
  oscOver.start(now);
  osc.stop(now + 1.9);
  oscOver.stop(now + 0.6);
}

/**
 * Peaceful bamboo Shishi-odoshi knock
 */
function playShishiOdoshi(ctx: AudioContext, dest: AudioNode) {
  const now = ctx.currentTime;
  // Soft woody clack
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(420, now);
  osc.frequency.exponentialRampToValueAtTime(195, now + 0.14);

  g.gain.setValueAtTime(0.0001, now);
  g.gain.linearRampToValueAtTime(0.11, now + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);

  osc.connect(g);
  g.connect(dest);
  osc.start(now);
  osc.stop(now + 0.24);
}

function teardownNodes() {
  if (melodyTimerId !== null) {
    window.clearInterval(melodyTimerId);
    melodyTimerId = null;
  }
  if (fxTimerId !== null) {
    window.clearInterval(fxTimerId);
    fxTimerId = null;
  }
  if (noiseSourceNode) {
    try {
      noiseSourceNode.stop();
      noiseSourceNode.disconnect();
    } catch {
      // ignore
    }
    noiseSourceNode = null;
  }
  if (lfoOscNode) {
    try {
      lfoOscNode.stop();
      lfoOscNode.disconnect();
    } catch {
      // ignore
    }
    lfoOscNode = null;
  }
  if (masterGainNode) {
    try {
      masterGainNode.disconnect();
    } catch {
      // ignore
    }
    masterGainNode = null;
  }
}

function buildTrackEngine(trackId: AmbientTrackId) {
  teardownNodes();
  const ctx = getSharedAudioContext();
  if (!ctx) return;

  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, ctx.currentTime);
  master.gain.linearRampToValueAtTime(Math.max(0.001, state.volume * 0.72), ctx.currentTime + 0.65);
  master.connect(ctx.destination);
  masterGainNode = master;

  // Gentle echo delay bus for koto & chimes
  const delayNode = ctx.createDelay(1.5);
  delayNode.delayTime.setValueAtTime(0.38, ctx.currentTime);
  const feedback = ctx.createGain();
  feedback.gain.setValueAtTime(0.32, ctx.currentTime);
  const wetGain = ctx.createGain();
  wetGain.gain.setValueAtTime(0.42, ctx.currentTime);
  const reverbFilter = ctx.createBiquadFilter();
  reverbFilter.type = 'lowpass';
  reverbFilter.frequency.setValueAtTime(1900, ctx.currentTime);

  const instrumentBus = ctx.createGain();
  instrumentBus.connect(master);
  instrumentBus.connect(delayNode);
  delayNode.connect(reverbFilter);
  reverbFilter.connect(feedback);
  feedback.connect(delayNode);
  reverbFilter.connect(wetGain);
  wetGain.connect(master);

  // Environmental noise layer (waves or rain)
  if (trackId === 'koto_waves' || trackId === 'ocean_waves' || trackId === 'bamboo_rain') {
    const noise = ctx.createBufferSource();
    noise.buffer = getPinkNoiseBuffer(ctx);
    noise.loop = true;

    const filter = ctx.createBiquadFilter();
    const noiseGain = ctx.createGain();

    if (trackId === 'bamboo_rain') {
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1650, ctx.currentTime);
      filter.Q.setValueAtTime(0.55, ctx.currentTime);
      noiseGain.gain.setValueAtTime(0.22, ctx.currentTime);
    } else {
      // Ocean surf swells via slow LFO modulating lowpass cutoff + volume
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(trackId === 'ocean_waves' ? 380 : 320, ctx.currentTime);
      filter.Q.setValueAtTime(0.7, ctx.currentTime);

      const baseLevel = trackId === 'ocean_waves' ? 0.34 : 0.24;
      noiseGain.gain.setValueAtTime(baseLevel, ctx.currentTime);

      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(0.11, ctx.currentTime); // ~9 sec wave cycle

      const lfoFilterDepth = ctx.createGain();
      lfoFilterDepth.gain.setValueAtTime(trackId === 'ocean_waves' ? 460 : 320, ctx.currentTime);
      lfo.connect(lfoFilterDepth);
      lfoFilterDepth.connect(filter.frequency);

      const lfoGainDepth = ctx.createGain();
      lfoGainDepth.gain.setValueAtTime(trackId === 'ocean_waves' ? 0.22 : 0.14, ctx.currentTime);
      lfo.connect(lfoGainDepth);
      lfoGainDepth.connect(noiseGain.gain);

      lfo.start();
      lfoOscNode = lfo;
    }

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(master);
    noise.start();
    noiseSourceNode = noise;
  }

  kotoStep = 0;

  if (trackId === 'koto_waves') {
    // Serene Yo pentatonic D major (D4, E4, G4, A4, B4, D5, E5)
    const pattern = [
      293.66, 0, 392.0, 440.0, 0, 587.33, 493.88, 440.0,
      329.63, 0, 392.0, 0, 493.88, 587.33, 659.25, 0,
      440.0, 392.0, 329.63, 0, 293.66, 0, 220.0, 293.66,
      0, 392.0, 440.0, 587.33, 0, 440.0, 329.63, 0,
    ];
    const playStep = () => {
      const freq = pattern[kotoStep % pattern.length];
      kotoStep += 1;
      if (freq > 0) {
        pluckKotoNote(ctx, instrumentBus, freq, 0.14 + Math.random() * 0.04);
      }
    };
    playStep();
    melodyTimerId = window.setInterval(playStep, 780);
  } else if (trackId === 'koto_garden') {
    // Hirajoshi nocturnal scale (D4, Eb4, G4, A4, Bb4, D5, Eb5, G5)
    const pattern = [
      293.66, 311.13, 392.0, 0, 440.0, 0, 466.16, 440.0,
      392.0, 0, 587.33, 0, 466.16, 440.0, 392.0, 311.13,
      293.66, 0, 233.08, 293.66, 0, 392.0, 440.0, 0,
      587.33, 622.25, 587.33, 440.0, 392.0, 0, 311.13, 0,
    ];
    const playStep = () => {
      const freq = pattern[kotoStep % pattern.length];
      kotoStep += 1;
      if (freq > 0) {
        pluckKotoNote(ctx, instrumentBus, freq, 0.15 + Math.random() * 0.03);
      }
    };
    playStep();
    melodyTimerId = window.setInterval(playStep, 860);
    fxTimerId = window.setInterval(() => {
      if (Math.random() < 0.65) {
        playFurinChime(ctx, instrumentBus);
      }
    }, 5200);
  } else if (trackId === 'bamboo_rain') {
    // Sparse tranquil koto drops + shishi-odoshi knock
    const notes = [293.66, 329.63, 440.0, 493.88, 587.33, 659.25];
    melodyTimerId = window.setInterval(() => {
      if (Math.random() < 0.68) {
        const freq = notes[Math.floor(Math.random() * notes.length)];
        pluckKotoNote(ctx, instrumentBus, freq, 0.11);
      }
    }, 1900);
    fxTimerId = window.setInterval(() => {
      playShishiOdoshi(ctx, instrumentBus);
    }, 9200);
  }
}

export function startAmbientBgm(trackId?: AmbientTrackId) {
  if (trackId) {
    state.trackId = trackId;
    savePrefs();
  }
  state.isPlaying = true;
  state.pausedForSushi = false;
  buildTrackEngine(state.trackId);
  notify();
}

export function stopAmbientBgm() {
  teardownNodes();
  state.isPlaying = false;
  state.pausedForSushi = false;
  resumeAfterSushi = false;
  notify();
}

export function toggleAmbientBgm() {
  if (state.isPlaying) {
    stopAmbientBgm();
  } else {
    startAmbientBgm();
  }
}

export function setAmbientTrack(trackId: AmbientTrackId) {
  state.trackId = trackId;
  savePrefs();
  if (state.isPlaying) {
    buildTrackEngine(trackId);
  }
  notify();
}

export function setAmbientVolume(volume: number) {
  const clamped = Math.max(0, Math.min(1, volume));
  state.volume = clamped;
  savePrefs();
  const ctx = getSharedAudioContext();
  if (masterGainNode && ctx) {
    masterGainNode.gain.setTargetAtTime(Math.max(0.0001, clamped * 0.72), ctx.currentTime, 0.08);
  }
  notify();
}

// Coordinate automatically with Sushida festive BGM so the two tracks don't clash
if (typeof window !== 'undefined') {
  window.addEventListener('kobuntimer:sushi-bgm-state', (e: Event) => {
    const active = Boolean((e as CustomEvent<{ active?: boolean }>).detail?.active);
    if (active && state.isPlaying) {
      resumeAfterSushi = true;
      teardownNodes();
      state.isPlaying = false;
      state.pausedForSushi = true;
      notify();
    } else if (!active && resumeAfterSushi) {
      resumeAfterSushi = false;
      state.pausedForSushi = false;
      startAmbientBgm(state.trackId);
    }
  });
}
