import { GameSettings, SeasonEnvironmentType, WeaponCategory } from '../types/game';

type MusicMode = 'off' | 'title' | 'combat';

// D-minor epic dark sci-fi military 4-bar chord & bass progression (Dm -> Bb -> Gm -> A)
interface TitleBarSpec {
  rootHz: number;
  fifthHz: number;
  padChords: number[];
  leadNotes: Array<number | null>; // 16 sixteenth-note slots
}

const TITLE_BARS: TitleBarSpec[] = [
  // Bar 1: Dm (D2=73.42, A2=110.0)
  {
    rootHz: 73.42,
    fifthHz: 110.0,
    padChords: [146.83, 220.0, 261.63, 349.23],
    leadNotes: [293.66, null, 349.23, null, 440.0, null, null, 392.0, 349.23, null, 329.63, null, 293.66, null, 261.63, null],
  },
  // Bar 2: Bbmaj7 (Bb1=58.27, F2=87.31)
  {
    rootHz: 58.27,
    fifthHz: 87.31,
    padChords: [116.54, 174.61, 220.0, 293.66],
    leadNotes: [349.23, null, 440.0, null, 466.16, null, null, 440.0, 392.0, null, 349.23, null, 329.63, null, 293.66, null],
  },
  // Bar 3: Gm7 (G1=49.00, D2=73.42)
  {
    rootHz: 49.0,
    fifthHz: 73.42,
    padChords: [98.0, 146.83, 196.0, 293.66],
    leadNotes: [392.0, null, 440.0, null, 466.16, null, 523.25, null, 466.16, null, 440.0, null, 392.0, null, 349.23, null],
  },
  // Bar 4: A7sus4 -> A (A1=55.00, E2=82.41)
  {
    rootHz: 55.0,
    fifthHz: 82.41,
    padChords: [110.0, 164.81, 220.0, 277.18],
    leadNotes: [440.0, null, null, 493.88, 554.37, null, 587.33, null, 554.37, null, 493.88, null, 440.0, null, 329.63, null],
  },
];

const COMBAT_PHRASES: number[][] = [
  [110.0, 130.81, 164.81, 196.0], // Am7
  [98.0, 116.54, 146.83, 174.61], // Gm7
  [103.83, 130.81, 155.56, 196.0], // Abmaj7 tension
  [92.5, 110.0, 138.59, 164.81], // F#m7
];

interface EnvAudioProfile {
  filterType: BiquadFilterType;
  freq: number;
  q: number;
  gainScale: number;
}

function getEnvAudioProfile(env: SeasonEnvironmentType): EnvAudioProfile {
  if (env === 'heavy_rain') {
    return { filterType: 'bandpass', freq: 1150, q: 0.45, gainScale: 0.22 };
  }
  if (env === 'winter_snow') {
    return { filterType: 'bandpass', freq: 520, q: 2.6, gainScale: 0.2 };
  }
  if (env === 'dense_fog') {
    return { filterType: 'lowpass', freq: 240, q: 1.4, gainScale: 0.16 };
  }
  if (env === 'autumn') {
    return { filterType: 'bandpass', freq: 640, q: 1.2, gainScale: 0.1 };
  }
  return { filterType: 'lowpass', freq: 380, q: 0.7, gainScale: 0.075 };
}

class TacticalAudioSystem {
  private ctx: AudioContext | null = null;
  private settings: GameSettings | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private ambientNoiseBuffer: AudioBuffer | null = null;

  private musicMode: MusicMode = 'off';
  private musicMasterGain: GainNode | null = null;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private nextNoteTime = 0;
  private activeMusicNodes = new Set<AudioScheduledSourceNode>();
  private unlockBound = false;

  // Environmental ambience bed
  private activeEnv: SeasonEnvironmentType | null = null;
  private transitionFromEnv: SeasonEnvironmentType | null = null;
  private transitionProgress = 1;
  private envActive = false;
  private envSource: AudioBufferSourceNode | null = null;
  private envFilter: BiquadFilterNode | null = null;
  private envGain: GainNode | null = null;
  private envPulseTimer: number | null = null;

  public updateSettings(settings: GameSettings) {
    this.settings = settings;
    if (settings.muted) {
      this.stopScheduledMusicNodes();
    }
    this.syncMusicGain();
    this.syncEnvGain();
  }

  private ensureContext(allowWhenMuted = false): AudioContext | null {
    if (!allowWhenMuted && this.settings?.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.noiseBuffer && this.ctx) {
      const sr = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, sr * 0.5, sr);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
    }
    if (!this.ambientNoiseBuffer && this.ctx) {
      const sr = this.ctx.sampleRate;
      const len = sr * 2;
      const buf = this.ctx.createBuffer(1, len, sr);
      const data = buf.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        lastOut = (lastOut + 0.03 * white) / 1.03;
        data[i] = lastOut * 2.8;
      }
      this.ambientNoiseBuffer = buf;
    }
    return this.ctx;
  }

  private vol(channel: 'weapons' | 'environment' | 'ui' | 'music'): number {
    if (!this.settings || this.settings.muted) return 0;
    if (channel === 'weapons') return this.settings.weaponVolume;
    if (channel === 'environment') return this.settings.environmentVolume;
    if (channel === 'music') return this.settings.musicVolume;
    return this.settings.uiVolume;
  }

  private registerMusicNode(node: AudioScheduledSourceNode) {
    this.activeMusicNodes.add(node);
    node.onended = () => {
      this.activeMusicNodes.delete(node);
      try {
        node.disconnect();
      } catch {
        // already disconnected
      }
    };
  }

  private stopScheduledMusicNodes() {
    for (const node of this.activeMusicNodes) {
      try {
        node.stop();
      } catch {
        // node may already have stopped
      }
      try {
        node.disconnect();
      } catch {
        // ignore disconnect errors
      }
    }
    this.activeMusicNodes.clear();
  }

  private syncMusicGain() {
    if (!this.ctx || !this.musicMasterGain) return;
    const now = this.ctx.currentTime;
    const base = this.musicMode === 'combat' ? 0.13 : 0.24;
    const target = this.musicMode !== 'off' ? this.vol('music') * base : 0;
    this.musicMasterGain.gain.cancelScheduledValues(now);
    this.musicMasterGain.gain.setTargetAtTime(target, now, 0.12);
  }

  private syncEnvGain() {
    if (!this.ctx || !this.envGain || !this.envFilter) return;
    const now = this.ctx.currentTime;
    const envVol = this.vol('environment');
    if (!this.envActive || !this.activeEnv || envVol <= 0.01) {
      this.envGain.gain.setTargetAtTime(0, now, 0.35);
      return;
    }

    const toParams = getEnvAudioProfile(this.activeEnv);
    const fromParams = this.transitionFromEnv ? getEnvAudioProfile(this.transitionFromEnv) : toParams;
    const f = Math.max(0, Math.min(1, this.transitionProgress));

    this.envFilter.type = f >= 0.5 ? toParams.filterType : fromParams.filterType;
    const freq = fromParams.freq + (toParams.freq - fromParams.freq) * f;
    const q = fromParams.q + (toParams.q - fromParams.q) * f;
    const gainScale = fromParams.gainScale + (toParams.gainScale - fromParams.gainScale) * f;

    this.envFilter.frequency.setTargetAtTime(freq, now, 0.25);
    this.envFilter.Q.setTargetAtTime(q, now, 0.25);
    this.envGain.gain.setTargetAtTime(envVol * gainScale, now, 0.28);
  }

  private handleUserUnlock = () => {
    if (this.musicMode === 'off' && !this.envActive) {
      this.detachUnlockListeners();
      return;
    }
    const ctx = this.ensureContext(true);
    if (ctx && ctx.state === 'suspended') {
      ctx
        .resume()
        .then(() => {
          if (this.musicMode === 'title' && ctx.currentTime > this.nextNoteTime) {
            this.nextNoteTime = ctx.currentTime + 0.03;
          }
          this.syncMusicGain();
          this.syncEnvGain();
        })
        .catch(() => {});
    } else {
      if (ctx && this.musicMode === 'title' && ctx.currentTime > this.nextNoteTime) {
        this.nextNoteTime = ctx.currentTime + 0.03;
      }
      this.syncMusicGain();
      this.syncEnvGain();
    }
  };

  private attachUnlockListeners() {
    if (this.unlockBound || typeof window === 'undefined') return;
    this.unlockBound = true;
    window.addEventListener('pointerdown', this.handleUserUnlock, { passive: true });
    window.addEventListener('keydown', this.handleUserUnlock, { passive: true });
  }

  private detachUnlockListeners() {
    if (!this.unlockBound || typeof window === 'undefined') return;
    this.unlockBound = false;
    window.removeEventListener('pointerdown', this.handleUserUnlock);
    window.removeEventListener('keydown', this.handleUserUnlock);
  }

  private scheduleKick(time: number, accent = 1) {
    if (!this.ctx || !this.musicMasterGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(128, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.11);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(0.46 * accent, time + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0008, time + 0.2);
    osc.connect(g);
    g.connect(this.musicMasterGain);
    this.registerMusicNode(osc);
    osc.start(time);
    osc.stop(time + 0.22);
  }

  private scheduleSnare(time: number, accent = 1) {
    if (!this.ctx || !this.musicMasterGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1900, time);
    bp.Q.setValueAtTime(0.9, time);
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.24 * accent, time);
    ng.gain.exponentialRampToValueAtTime(0.001, time + 0.14);
    src.connect(bp);
    bp.connect(ng);
    ng.connect(this.musicMasterGain);
    this.registerMusicNode(src);
    src.start(time);
    src.stop(time + 0.16);

    const body = this.ctx.createOscillator();
    const bg = this.ctx.createGain();
    body.type = 'triangle';
    body.frequency.setValueAtTime(190, time);
    body.frequency.exponentialRampToValueAtTime(95, time + 0.08);
    bg.gain.setValueAtTime(0.18 * accent, time);
    bg.gain.exponentialRampToValueAtTime(0.001, time + 0.09);
    body.connect(bg);
    bg.connect(this.musicMasterGain);
    this.registerMusicNode(body);
    body.start(time);
    body.stop(time + 0.1);
  }

  private scheduleHat(time: number, open = false) {
    if (!this.ctx || !this.musicMasterGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(open ? 5800 : 7600, time);
    const g = this.ctx.createGain();
    const dur = open ? 0.12 : 0.04;
    g.gain.setValueAtTime(open ? 0.085 : 0.055, time);
    g.gain.exponentialRampToValueAtTime(0.0008, time + dur);
    src.connect(hp);
    hp.connect(g);
    g.connect(this.musicMasterGain);
    this.registerMusicNode(src);
    src.start(time);
    src.stop(time + dur + 0.01);
  }

  private scheduleBassOstinato(time: number, freq: number, dur: number, accent: boolean) {
    if (!this.ctx || !this.musicMasterGain) return;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(accent ? 540 : 380, time);
    lp.frequency.exponentialRampToValueAtTime(190, time + dur);
    lp.Q.setValueAtTime(2.4, time);
    lp.connect(this.musicMasterGain);

    const saw = this.ctx.createOscillator();
    saw.type = 'sawtooth';
    saw.frequency.setValueAtTime(freq, time);
    const sub = this.ctx.createOscillator();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(freq * 0.5, time);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(accent ? 0.24 : 0.17, time + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);

    saw.connect(g);
    sub.connect(g);
    g.connect(lp);
    this.registerMusicNode(saw);
    this.registerMusicNode(sub);
    saw.start(time);
    sub.start(time);
    saw.stop(time + dur + 0.02);
    sub.stop(time + dur + 0.02);
  }

  private schedulePadBar(time: number, freqs: number[], barDur: number) {
    if (!this.ctx || !this.musicMasterGain) return;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(520, time);
    lp.frequency.linearRampToValueAtTime(840, time + barDur * 0.6);
    lp.frequency.linearRampToValueAtTime(480, time + barDur);
    lp.Q.setValueAtTime(0.9, time);
    lp.connect(this.musicMasterGain);

    freqs.forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = idx % 2 === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(f, time);
      osc.detune.setValueAtTime(idx % 2 === 0 ? -6 : 6, time);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(0.055, time + 0.35);
      g.gain.setValueAtTime(0.048, time + barDur - 0.25);
      g.gain.exponentialRampToValueAtTime(0.0006, time + barDur);
      osc.connect(g);
      g.connect(lp);
      this.registerMusicNode(osc);
      osc.start(time);
      osc.stop(time + barDur + 0.03);
    });
  }

  private scheduleEpicLead(time: number, freq: number, dur: number) {
    if (!this.ctx || !this.musicMasterGain) return;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1650, time);
    lp.frequency.exponentialRampToValueAtTime(620, time + dur);
    lp.Q.setValueAtTime(1.6, time);
    lp.connect(this.musicMasterGain);

    const oscA = this.ctx.createOscillator();
    oscA.type = 'sawtooth';
    oscA.frequency.setValueAtTime(freq, time);
    oscA.detune.setValueAtTime(-7, time);

    const oscB = this.ctx.createOscillator();
    oscB.type = 'sawtooth';
    oscB.frequency.setValueAtTime(freq, time);
    oscB.detune.setValueAtTime(7, time);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(0.095, time + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);

    oscA.connect(g);
    oscB.connect(g);
    g.connect(lp);
    this.registerMusicNode(oscA);
    this.registerMusicNode(oscB);
    oscA.start(time);
    oscB.start(time);
    oscA.stop(time + dur + 0.02);
    oscB.stop(time + dur + 0.02);
  }

  private scheduleTitleSixteenth(time: number, step64: number) {
    const barIdx = Math.floor(step64 / 16) % TITLE_BARS.length;
    const stepInBar = step64 % 16;
    const bar = TITLE_BARS[barIdx];
    const sixteenthSec = 60 / 122 / 4; // 122 BPM driving tempo

    // Full-bar dark harmonic pad
    if (stepInBar === 0) {
      this.schedulePadBar(time, bar.padChords, sixteenthSec * 16);
    }

    // Driving military drum pattern
    if (stepInBar === 0 || stepInBar === 6 || stepInBar === 8 || stepInBar === 14) {
      this.scheduleKick(time, stepInBar === 0 || stepInBar === 8 ? 1.0 : 0.78);
    }
    if (stepInBar === 4 || stepInBar === 12) {
      this.scheduleSnare(time, 1.0);
    } else if (stepInBar === 15 && barIdx % 2 === 1) {
      this.scheduleSnare(time, 0.45);
    }
    if (stepInBar % 2 === 0 || stepInBar === 15) {
      this.scheduleHat(time, stepInBar === 10 || stepInBar === 14);
    }

    // Driving rhythmic synth bass ostinato (root + fifth + octave punch)
    const bassFreq =
      stepInBar === 3 || stepInBar === 11
        ? bar.fifthHz
        : stepInBar === 7 || stepInBar === 15
          ? bar.rootHz * 2
          : bar.rootHz;
    this.scheduleBassOstinato(time, bassFreq, sixteenthSec * 0.85, stepInBar % 4 === 0);

    // Heroic sci-fi brass/synth lead motif
    const leadHz = bar.leadNotes[stepInBar];
    if (leadHz) {
      this.scheduleEpicLead(time, leadHz, sixteenthSec * 2.1);
    }
  }

  private runTitleLookahead = () => {
    if (this.musicMode !== 'title' || !this.ctx || !this.musicMasterGain) return;
    if (this.ctx.state !== 'running' || this.vol('music') <= 0.01) {
      this.nextNoteTime = this.ctx.currentTime + 0.04;
      return;
    }

    const sixteenthSec = 60 / 122 / 4;
    if (this.nextNoteTime < this.ctx.currentTime - 0.25) {
      this.nextNoteTime = this.ctx.currentTime + 0.02;
    }

    while (this.nextNoteTime < this.ctx.currentTime + 0.14) {
      this.scheduleTitleSixteenth(this.nextNoteTime, this.musicStep % 64);
      this.nextNoteTime += sixteenthSec;
      this.musicStep = (this.musicStep + 1) % 64;
    }
  };

  private triggerDarkAtmospherePhrase() {
    if (this.musicMode !== 'combat' || !this.ctx || !this.musicMasterGain) return;
    if (this.ctx.state !== 'running' || this.vol('music') <= 0.01) return;

    const now = this.ctx.currentTime;
    const phrase = COMBAT_PHRASES[this.musicStep % COMBAT_PHRASES.length];
    const stepIndex = this.musicStep++;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(540, now);
    lp.Q.setValueAtTime(0.85, now);
    lp.connect(this.musicMasterGain);

    phrase.forEach((freq, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : idx === 1 ? 'sine' : 'sawtooth';
      osc.frequency.setValueAtTime(freq * (idx === 0 ? 0.5 : 1), now);

      const peak = idx === 0 ? 0.22 : idx === 1 ? 0.13 : 0.04;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(peak, now + 0.9);
      g.gain.exponentialRampToValueAtTime(0.0004, now + 3.4);

      osc.connect(g);
      g.connect(lp);
      this.registerMusicNode(osc);
      osc.start(now);
      osc.stop(now + 3.5);
    });

    const arpPattern = [0, 2, 1, 3];
    arpPattern.forEach((chordIdx, i) => {
      if (!this.ctx || !this.musicMasterGain) return;
      const noteDelay = 0.5 + i * 0.65 + (stepIndex % 2) * 0.12;
      const noteFreq = phrase[chordIdx % phrase.length] * (i === 1 ? 2 : 1);
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(noteFreq, now + noteDelay);
      g.gain.setValueAtTime(0.0001, now + noteDelay);
      g.gain.linearRampToValueAtTime(0.065, now + noteDelay + 0.06);
      g.gain.exponentialRampToValueAtTime(0.0003, now + noteDelay + 1.2);
      osc.connect(g);
      g.connect(this.musicMasterGain);
      this.registerMusicNode(osc);
      osc.start(now + noteDelay);
      osc.stop(now + noteDelay + 1.25);
    });
  }

  public setMusicMode(mode: MusicMode) {
    if (mode === this.musicMode) return;
    this.musicMode = mode;

    if (this.musicTimer) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    this.stopScheduledMusicNodes();

    if (mode !== 'off') {
      this.attachUnlockListeners();
      const ctx = this.ensureContext(true);
      if (ctx) {
        if (!this.musicMasterGain) {
          this.musicMasterGain = ctx.createGain();
          this.musicMasterGain.gain.setValueAtTime(0, ctx.currentTime);
          this.musicMasterGain.connect(ctx.destination);
        }
        this.musicStep = 0;
        this.syncMusicGain();
        if (mode === 'title') {
          this.nextNoteTime = ctx.currentTime + 0.04;
          this.runTitleLookahead();
          this.musicTimer = window.setInterval(this.runTitleLookahead, 35);
        } else {
          this.triggerDarkAtmospherePhrase();
          this.musicTimer = window.setInterval(() => {
            this.triggerDarkAtmospherePhrase();
          }, 3200);
        }
      }
    } else {
      if (!this.envActive) this.detachUnlockListeners();
      this.syncMusicGain();
    }
  }

  public setTitleMusicActive(active: boolean) {
    this.setMusicMode(active ? 'title' : 'off');
  }

  public setEnvironmentTransition(
    fromEnv: SeasonEnvironmentType,
    toEnv: SeasonEnvironmentType,
    progress01: number,
    active: boolean
  ) {
    this.transitionFromEnv = fromEnv;
    this.transitionProgress = Math.max(0, Math.min(1, progress01));
    this.setEnvironmentAudio(toEnv, active);
  }

  public setEnvironmentAudio(env: SeasonEnvironmentType | null, active: boolean) {
    this.activeEnv = env;
    if (!env || env === this.transitionFromEnv) {
      this.transitionProgress = 1;
    }
    this.envActive = active && Boolean(env);

    if (this.envActive) {
      this.attachUnlockListeners();
      const ctx = this.ensureContext(true);
      if (ctx && this.ambientNoiseBuffer) {
        if (!this.envSource) {
          const src = ctx.createBufferSource();
          src.buffer = this.ambientNoiseBuffer;
          src.loop = true;
          const filter = ctx.createBiquadFilter();
          const gain = ctx.createGain();
          gain.gain.setValueAtTime(0, ctx.currentTime);
          src.connect(filter);
          filter.connect(gain);
          gain.connect(ctx.destination);
          src.start();
          this.envSource = src;
          this.envFilter = filter;
          this.envGain = gain;
        }
        if (!this.envPulseTimer) {
          this.envPulseTimer = window.setInterval(() => {
            if (!this.envActive || !this.ctx || this.ctx.state !== 'running') return;
            const envVol = this.vol('environment');
            if (envVol <= 0.01) return;
            if (this.envFilter && (this.activeEnv === 'winter_snow' || this.activeEnv === 'autumn')) {
              const base = this.activeEnv === 'winter_snow' ? 480 : 620;
              this.envFilter.frequency.setTargetAtTime(base + Math.random() * 260, this.ctx.currentTime, 0.9);
            } else if (this.activeEnv === 'heavy_rain' && Math.random() < 0.35 && this.noiseBuffer) {
              const now = this.ctx.currentTime;
              const src = this.ctx.createBufferSource();
              src.buffer = this.noiseBuffer;
              const lp = this.ctx.createBiquadFilter();
              lp.type = 'lowpass';
              lp.frequency.setValueAtTime(140, now);
              const g = this.ctx.createGain();
              g.gain.setValueAtTime(0.001, now);
              g.gain.linearRampToValueAtTime(0.16 * envVol * this.transitionProgress, now + 0.18);
              g.gain.exponentialRampToValueAtTime(0.001, now + 1.4);
              src.connect(lp);
              lp.connect(g);
              g.connect(this.ctx.destination);
              src.start(now);
              src.stop(now + 1.45);
            }
          }, 4600);
        }
        this.syncEnvGain();
      }
    } else {
      if (this.musicMode === 'off') this.detachUnlockListeners();
      if (this.envPulseTimer) {
        window.clearInterval(this.envPulseTimer);
        this.envPulseTimer = null;
      }
      this.syncEnvGain();
    }
  }

  public playGunshot(category: WeaponCategory) {
    const ctx = this.ensureContext();
    const v = this.vol('weapons');
    if (!ctx || v <= 0.01 || !this.noiseBuffer) return;

    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';

    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    const noiseGain = ctx.createGain();

    let dur = 0.09;
    if (category === 'Pistol') {
      filter.frequency.setValueAtTime(1400, now);
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(55, now + 0.07);
      dur = 0.08;
    } else if (category === 'Submachine Gun') {
      filter.frequency.setValueAtTime(1850, now);
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(75, now + 0.05);
      dur = 0.06;
    } else if (category === 'Shotgun') {
      filter.frequency.setValueAtTime(720, now);
      osc.frequency.setValueAtTime(120, now);
      osc.frequency.exponentialRampToValueAtTime(32, now + 0.16);
      dur = 0.19;
    } else if (category === 'Sniper Rifle') {
      filter.frequency.setValueAtTime(1100, now);
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(36, now + 0.18);
      dur = 0.22;
    } else {
      filter.frequency.setValueAtTime(1250, now);
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(48, now + 0.09);
      dur = 0.1;
    }

    noiseGain.gain.setValueAtTime(0.24 * v, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    oscGain.gain.setValueAtTime(0.2 * v, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(ctx.destination);

    osc.type = 'triangle';
    osc.connect(oscGain);
    oscGain.connect(ctx.destination);

    src.start(now);
    src.stop(now + dur);
    osc.start(now);
    osc.stop(now + dur);
  }

  public playReload(stage: 'start' | 'finish' = 'start') {
    const ctx = this.ensureContext();
    const v = this.vol('weapons');
    if (!ctx || v <= 0.01) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    if (stage === 'start') {
      osc.frequency.setValueAtTime(360, now);
      osc.frequency.exponentialRampToValueAtTime(210, now + 0.08);
    } else {
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.setValueAtTime(640, now + 0.05);
    }
    g.gain.setValueAtTime(0.085 * v, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playHit(isCrit = false) {
    const ctx = this.ensureContext();
    const v = this.vol('weapons');
    if (!ctx || v <= 0.01) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = isCrit ? 'sawtooth' : 'sine';
    osc.frequency.setValueAtTime(isCrit ? 880 : 480, now);
    osc.frequency.exponentialRampToValueAtTime(180, now + 0.06);
    g.gain.setValueAtTime((isCrit ? 0.14 : 0.08) * v, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  public playImpact(isObstacle = false) {
    const ctx = this.ensureContext();
    const v = this.vol('environment');
    if (!ctx || v <= 0.01 || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(isObstacle ? 1650 : 680, now);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.07 * v, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    src.connect(bp);
    bp.connect(g);
    g.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.06);
  }

  public playDoorSlide() {
    const ctx = this.ensureContext();
    const v = this.vol('environment');
    if (!ctx || v <= 0.01) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.18);
    g.gain.setValueAtTime(0.09 * v, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  public playExplosion() {
    const ctx = this.ensureContext();
    const v = this.vol('environment');
    if (!ctx || v <= 0.01 || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(420, now);
    lp.frequency.exponentialRampToValueAtTime(70, now + 0.42);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.45 * v, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    src.connect(lp);
    lp.connect(g);
    g.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.46);
  }

  public playUiClick(pitch = 620) {
    const ctx = this.ensureContext();
    const v = this.vol('ui');
    if (!ctx || v <= 0.01) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(pitch, now);
    g.gain.setValueAtTime(0.06 * v, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  public playLootChime() {
    const ctx = this.ensureContext();
    const v = this.vol('ui');
    if (!ctx || v <= 0.01) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.06);
      g.gain.setValueAtTime(0.09 * v, now + idx * 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.06 + 0.16);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + idx * 0.06);
      osc.stop(now + idx * 0.06 + 0.17);
    });
  }
}

export const audioSystem = new TacticalAudioSystem();
