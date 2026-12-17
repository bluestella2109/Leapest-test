import { SoundType } from '../types';

let audioCtx: AudioContext | null = null;

export function getSharedAudioContext(): AudioContext | null {
  try {
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioContextClass) {
        audioCtx = new AudioContextClass();
      }
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
    return audioCtx;
  } catch (e) {
    console.warn('AudioContext not available:', e);
    return null;
  }
}

function getAudioContext(): AudioContext | null {
  return getSharedAudioContext();
}

/**
 * Play a synthesized chime / tone when the word timer completes
 */
export function playAlertSound(type: SoundType = 'chime', volume: number = 0.8) {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const masterGain = ctx.createGain();
  masterGain.gain.setValueAtTime(Math.max(0.01, Math.min(1.0, volume)), now);
  masterGain.connect(ctx.destination);

  switch (type) {
    case 'chime': {
      // Pleasant double bell chime (G5, C6)
      const notes = [
        { freq: 783.99, delay: 0, duration: 0.35 },
        { freq: 1046.5, delay: 0.1, duration: 0.55 },
      ];
      notes.forEach(({ freq, delay, duration }) => {
        const osc = ctx.createOscillator();
        const noteGain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + delay);

        noteGain.gain.setValueAtTime(0, now + delay);
        noteGain.gain.linearRampToValueAtTime(0.3, now + delay + 0.02);
        noteGain.gain.exponentialRampToValueAtTime(0.001, now + delay + duration);

        osc.connect(noteGain);
        noteGain.connect(masterGain);
        osc.start(now + delay);
        osc.stop(now + delay + duration);
      });
      break;
    }

    case 'marimba': {
      // Mellow wooden percussive triad (E5, G#5, B5)
      const notes = [659.25, 830.61, 987.77];
      notes.forEach((freq, idx) => {
        const delay = idx * 0.04;
        const osc = ctx.createOscillator();
        const noteGain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + delay);

        noteGain.gain.setValueAtTime(0.4, now + delay);
        noteGain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.28);

        osc.connect(noteGain);
        noteGain.connect(masterGain);
        osc.start(now + delay);
        osc.stop(now + delay + 0.3);
      });
      break;
    }

    case 'bell': {
      // High harmonic chime / Rin bell feel
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();
      osc1.type = 'sine';
      osc2.type = 'sine';
      osc1.frequency.setValueAtTime(1174.66, now); // D6
      osc2.frequency.setValueAtTime(2349.32, now); // D7

      gain.gain.setValueAtTime(0.35, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.7);

      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(masterGain);
      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + 0.7);
      osc2.stop(now + 0.7);
      break;
    }

    case 'beep': {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, now);

      gain.gain.setValueAtTime(0.3, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.12);
      break;
    }

    case 'ping': {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1318.51, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.15);

      gain.gain.setValueAtTime(0.25, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.18);
      break;
    }

    case 'whistle': {
      const freq1 = 2520;
      const freq2 = 2880;
      const duration = 0.35;

      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.setValueAtTime(28, now);
      lfoGain.gain.setValueAtTime(110, now);

      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const whistleGain = ctx.createGain();

      osc1.type = 'triangle';
      osc2.type = 'sine';
      osc1.frequency.setValueAtTime(freq1, now);
      osc2.frequency.setValueAtTime(freq2, now);

      lfo.connect(lfoGain);
      lfoGain.connect(osc1.frequency);
      lfoGain.connect(osc2.frequency);

      whistleGain.gain.setValueAtTime(0.001, now);
      whistleGain.gain.linearRampToValueAtTime(0.42, now + 0.018);
      whistleGain.gain.setValueAtTime(0.42, now + duration - 0.06);
      whistleGain.gain.exponentialRampToValueAtTime(0.001, now + duration);

      osc1.connect(whistleGain);
      osc2.connect(whistleGain);
      whistleGain.connect(masterGain);

      lfo.start(now);
      osc1.start(now);
      osc2.start(now);

      lfo.stop(now + duration);
      osc1.stop(now + duration);
      osc2.stop(now + duration);
      break;
    }
  }
}

/**
 * クイズ・ゲーム正解時の「ピンポーン♪」効果音
 */
export function playQuizPinponSound(volume: number = 0.8) {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(Math.max(0.01, Math.min(1.0, volume)), now);
    masterGain.connect(ctx.destination);

    // Classic bright two-tone Japanese quiz chime ("ピン・ポーン")
    const notes = [
      { freq: 880.0, delay: 0, duration: 0.16, peak: 0.34 },       // ピン (A5)
      { freq: 1174.66, delay: 0.105, duration: 0.48, peak: 0.38 }, // ポーン (D6)
    ];

    notes.forEach(({ freq, delay, duration, peak }) => {
      const fundamental = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const noteGain = ctx.createGain();
      const overtoneGain = ctx.createGain();

      fundamental.type = 'sine';
      fundamental.frequency.setValueAtTime(freq, now + delay);

      overtone.type = 'sine';
      overtone.frequency.setValueAtTime(freq * 2, now + delay);

      noteGain.gain.setValueAtTime(0.001, now + delay);
      noteGain.gain.linearRampToValueAtTime(peak, now + delay + 0.01);
      noteGain.gain.exponentialRampToValueAtTime(0.001, now + delay + duration);

      overtoneGain.gain.setValueAtTime(0.001, now + delay);
      overtoneGain.gain.linearRampToValueAtTime(peak * 0.22, now + delay + 0.008);
      overtoneGain.gain.exponentialRampToValueAtTime(0.001, now + delay + duration * 0.55);

      fundamental.connect(noteGain);
      overtone.connect(overtoneGain);
      overtoneGain.connect(noteGain);
      noteGain.connect(masterGain);

      fundamental.start(now + delay);
      overtone.start(now + delay);
      fundamental.stop(now + delay + duration + 0.02);
      overtone.stop(now + delay + duration + 0.02);
    });
  } catch (e) {
    console.warn('Pinpon sound failed:', e);
  }
}

/**
 * クイズ・ゲーム不正解時の「ブブー」効果音
 */
export function playQuizBubuuSound(volume: number = 0.8) {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(Math.max(0.01, Math.min(1.0, volume)), now);
    masterGain.connect(ctx.destination);

    // Warm low-passed studio buzzer ("ブッ・ブー")
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(640, now);
    filter.connect(masterGain);

    const pulses = [
      { freqStart: 146.83, freqEnd: 142.0, delay: 0, duration: 0.11 },
      { freqStart: 138.59, freqEnd: 124.0, delay: 0.145, duration: 0.27 },
    ];

    pulses.forEach(({ freqStart, freqEnd, delay, duration }) => {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const pulseGain = ctx.createGain();

      osc1.type = 'sawtooth';
      osc2.type = 'square';

      osc1.frequency.setValueAtTime(freqStart, now + delay);
      osc1.frequency.linearRampToValueAtTime(freqEnd, now + delay + duration);

      osc2.frequency.setValueAtTime(freqStart * 1.02, now + delay);
      osc2.frequency.linearRampToValueAtTime(freqEnd * 1.02, now + delay + duration);

      pulseGain.gain.setValueAtTime(0.001, now + delay);
      pulseGain.gain.linearRampToValueAtTime(0.24, now + delay + 0.012);
      pulseGain.gain.setValueAtTime(0.24, now + delay + duration - 0.035);
      pulseGain.gain.exponentialRampToValueAtTime(0.001, now + delay + duration);

      osc1.connect(pulseGain);
      osc2.connect(pulseGain);
      pulseGain.connect(filter);

      osc1.start(now + delay);
      osc2.start(now + delay);
      osc1.stop(now + delay + duration + 0.02);
      osc2.stop(now + delay + duration + 0.02);
    });
  } catch (e) {
    console.warn('Bubuu sound failed:', e);
  }
}

/**
 * 和風演出・拍子木（ひょうしぎ）「カンッ！カンッ！」合成効果音
 */
export function playHyoshigiSound(volume: number = 0.85, strikes: 1 | 2 = 2) {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(Math.max(0.01, Math.min(1.0, volume)), now);
    masterGain.connect(ctx.destination);

    const strikeOffsets = strikes === 1 ? [0] : [0, 0.16];

    strikeOffsets.forEach((offset, idx) => {
      const t = now + offset;
      // Sharp wooden click noise burst
      const bufferSize = Math.floor(ctx.sampleRate * 0.045);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.008));
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(idx === 0 ? 1850 : 1960, t);
      bp.Q.setValueAtTime(3.2, t);

      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(0.85, t);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, t + 0.05);

      noise.connect(bp);
      bp.connect(noiseGain);
      noiseGain.connect(masterGain);
      noise.start(t);

      // Resonant oak wood partials ("カァーン")
      const freqs = idx === 0 ? [1460, 2240, 3180] : [1520, 2320, 3280];
      freqs.forEach((freq, fIdx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = fIdx === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, t);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.96, t + 0.12);

        const amp = fIdx === 0 ? 0.36 : fIdx === 1 ? 0.2 : 0.11;
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(amp, t + 0.003);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);

        osc.connect(g);
        g.connect(masterGain);
        osc.start(t);
        osc.stop(t + 0.14);
      });
    });
  } catch (e) {
    console.warn('Hyoshigi sound failed:', e);
  }
}

/**
 * 短冊・めくり札の立体フリップ音（「シュッ」）
 */
export function playCardFlipSound(volume: number = 0.45) {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const bufferSize = Math.floor(ctx.sampleRate * 0.07);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.sin((i / bufferSize) * Math.PI);
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(2400, now + 0.065);
    filter.Q.setValueAtTime(1.4, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(Math.max(0.01, Math.min(0.6, volume * 0.25)), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
  } catch {
    // ignore
  }
}

/**
 * ボス撃破・昇段・全問達成時の華やかな和風ファンファーレ
 */
export function playDojoFanfareSound(volume: number = 0.85) {
  playHyoshigiSound(volume, 2);
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime + 0.24;
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(Math.max(0.01, Math.min(1.0, volume)), now);
    masterGain.connect(ctx.destination);

    // Japanese Yo pentatonic celebratory arpeggio: D5, E5, G5, A5, D6
    const notes = [
      { freq: 587.33, delay: 0, dur: 0.22 },
      { freq: 659.25, delay: 0.08, dur: 0.22 },
      { freq: 783.99, delay: 0.16, dur: 0.24 },
      { freq: 880.0, delay: 0.24, dur: 0.28 },
      { freq: 1174.66, delay: 0.33, dur: 0.65 },
    ];

    notes.forEach(({ freq, delay, dur }) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + delay);

      g.gain.setValueAtTime(0.001, now + delay);
      g.gain.linearRampToValueAtTime(0.26, now + delay + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);

      osc.connect(g);
      g.connect(masterGain);
      osc.start(now + delay);
      osc.stop(now + delay + dur + 0.02);
    });
  } catch (e) {
    console.warn('Dojo fanfare failed:', e);
  }
}

/**
 * 寿司打：小気味よいタイプ音（「カッ」という軽い木製打鍵音・入力文字数で音程が少し上がる）
 */
export function playSushiKeyClickSound(volume: number = 0.55, stepIndex: number = 0) {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();
    const pitchFactor = Math.min(1.45, 1 + (stepIndex % 8) * 0.045);

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1080 * pitchFactor, now);
    osc.frequency.exponentialRampToValueAtTime(520 * pitchFactor, now + 0.032);

    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(1620 * pitchFactor, now);

    const amp = Math.max(0.01, Math.min(0.32, volume * 0.24));
    gain.gain.setValueAtTime(amp, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);

    osc.connect(gain);
    osc2.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc2.start(now);
    osc.stop(now + 0.045);
    osc2.stop(now + 0.045);
  } catch {
    // ignore
  }
}

/**
 * 寿司打：バックスペース／訂正時の軽い低め木音
 */
export function playSushiBackspaceSound(volume: number = 0.5) {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(480, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.045);

    const amp = Math.max(0.01, Math.min(0.24, volume * 0.18));
    gain.gain.setValueAtTime(amp, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.055);
  } catch {
    // ignore
  }
}

/**
 * 寿司打：残り時間わずかのカウントダウン拍子木チック音
 */
export function playSushiUrgentTickSound(volume: number = 0.55) {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1560, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.025);

    const amp = Math.max(0.01, Math.min(0.18, volume * 0.14));
    gain.gain.setValueAtTime(amp, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.035);
  } catch {
    // ignore
  }
}

/**
 * 寿司打：不正解決定時の鈍いエラー音
 */
export function playSushiErrorTapSound(volume: number = 0.65) {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(195, now);
    osc.frequency.linearRampToValueAtTime(140, now + 0.14);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(520, now);

    const amp = Math.max(0.01, Math.min(0.28, volume * 0.22));
    gain.gain.setValueAtTime(amp, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);
  } catch {
    // ignore
  }
}

/**
 * 寿司打：お皿がレーンに登場する音（「へいお待ち！」の軽い鈴音）
 */
export function playSushiServeSound(volume: number = 0.6) {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.exponentialRampToValueAtTime(1046.5, now + 0.085);

    const amp = Math.max(0.01, Math.min(0.32, volume * 0.22));
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(amp, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);
  } catch {
    // ignore
  }
}

/**
 * 寿司打：一皿完食！+100円チャリン＆レジスター音（コンボで豪華に！）
 */
export function playSushiCashSound(volume: number = 0.85, combo: number = 1) {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(Math.max(0.01, Math.min(1.0, volume)), now);
    masterGain.connect(ctx.destination);

    const pitchBoost = Math.min(1.32, 1 + Math.max(0, combo - 1) * 0.025);
    const notes = [
      { freq: 1174.66 * pitchBoost, delay: 0, dur: 0.08, peak: 0.25 },
      { freq: 1567.98 * pitchBoost, delay: 0.045, dur: 0.12, peak: 0.28 },
      { freq: 2093.0 * pitchBoost, delay: 0.09, dur: 0.36, peak: 0.34 },
      { freq: 3135.96 * pitchBoost, delay: 0.1, dur: 0.24, peak: 0.15 },
    ];

    notes.forEach(({ freq, delay, dur, peak }) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + delay);

      g.gain.setValueAtTime(0.001, now + delay);
      g.gain.linearRampToValueAtTime(peak, now + delay + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);

      osc.connect(g);
      g.connect(masterGain);
      osc.start(now + delay);
      osc.stop(now + delay + dur + 0.02);
    });
  } catch {
    // ignore
  }
}

/**
 * 寿司打：連続コンボ達成（5の倍数など）の和風フィーバー音
 */
export function playSushiComboFeverSound(volume: number = 0.85) {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(Math.max(0.01, Math.min(1.0, volume)), now);
    masterGain.connect(ctx.destination);

    // Joyful Yo-scale upward arpeggio
    const notes = [587.33, 783.99, 880, 1174.66, 1567.98];
    notes.forEach((freq, i) => {
      const t = now + i * 0.05;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.24, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(g);
      g.connect(masterGain);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  } catch {
    // ignore
  }
}

/**
 * 寿司打：お皿が流れてしまった音（シュル〜ッ＆ドン）
 */
export function playSushiMissSound(volume: number = 0.75) {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.exponentialRampToValueAtTime(125, now + 0.3);

    const amp = Math.max(0.01, Math.min(0.42, volume * 0.32));
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(amp, now + 0.018);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.32);

    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.34);
  } catch {
    // ignore
  }
}

/**
 * 寿司打：江戸前お祭り和風BGMループ制御（軽量Web Audioシンセサイザー）
 */
let sushiBgmTimerId: number | null = null;
let sushiBgmStep = 0;
let sushiBgmVolume = 0.5;
let sushiBgmFever = false;

export function setSushiBgmOptions(volume: number, isFever: boolean) {
  sushiBgmVolume = Math.max(0, Math.min(1, volume));
  sushiBgmFever = isFever;
}

export function stopSushiBgm() {
  if (sushiBgmTimerId !== null) {
    window.clearInterval(sushiBgmTimerId);
    sushiBgmTimerId = null;
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('kobuntimer:sushi-bgm-state', { detail: { active: false } }));
  }
}

export function startSushiBgm(volume: number = 0.5, isFever: boolean = false) {
  stopSushiBgm();
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('kobuntimer:sushi-bgm-state', { detail: { active: true } }));
  }
  sushiBgmVolume = Math.max(0, Math.min(1, volume));
  sushiBgmFever = isFever;
  sushiBgmStep = 0;

  // Cheerful Japanese Yo pentatonic melody (D, E, G, A, B, D5, E5)
  const melody = [
    587.33, 0, 783.99, 880.0,
    987.77, 880.0, 783.99, 659.25,
    587.33, 659.25, 783.99, 0,
    880.0, 1174.66, 987.77, 880.0,
  ];
  const bass = [
    146.83, 0, 220.0, 0,
    196.0, 0, 220.0, 0,
    146.83, 0, 196.0, 0,
    220.0, 0, 146.83, 0,
  ];

  const playStep = () => {
    const ctx = getAudioContext();
    if (!ctx || sushiBgmVolume <= 0.01) return;

    const now = ctx.currentTime;
    const idx = sushiBgmStep % melody.length;
    sushiBgmStep += 1;

    const mFreq = melody[idx] * (sushiBgmFever ? 1.05946 : 1); // +1 semitone in Fever!
    const bFreq = bass[idx] * (sushiBgmFever ? 1.05946 : 1);

    if (mFreq > 0) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(mFreq, now);
      const peak = 0.055 * sushiBgmVolume;
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(peak, now + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.17);
    }

    if (bFreq > 0) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(bFreq, now);
      const peak = 0.075 * sushiBgmVolume;
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(peak, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.19);
    }

    // Subtle wooden taiko rim pulse on every 2nd step
    if (idx % 2 === 1) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(sushiBgmFever ? 190 : 150, now);
      osc.frequency.exponentialRampToValueAtTime(70, now + 0.055);
      g.gain.setValueAtTime(0.05 * sushiBgmVolume, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.07);
    }
  };

  playStep();
  sushiBgmTimerId = window.setInterval(playStep, 200);
}



