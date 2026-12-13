import { GameSettings, SeasonEnvironmentType, WeaponCategory } from '../types/game';

type MusicMode = 'off' | 'title' | 'combat';

// Dark Fantasy / Sci-Fi Survival harmonic cycle (8 rotating minor/modal voicings)
const DARK_TITLE_PHRASES: number[][] = [
  [146.83, 174.61, 220.0, 277.18], // Dm(maj7) atmospheric dark mystery
  [130.81, 155.56, 196.0, 246.94], // Cm(maj7) deep cosmos
  [116.54, 146.83, 174.61, 220.0], // Bbmaj7/D minor tension
  [110.0, 138.59, 164.81, 207.65], // A eerie suspended shift
  [146.83, 164.81, 220.0, 261.63], // Dm9 cold frontier
  [123.47, 146.83, 185.0, 220.0], // Bm7b5 desolate ruin
  [130.81, 164.81, 196.0, 233.08], // C7sus dark drift
  [110.0, 130.81, 164.81, 220.0], // Am hollow drone
];

const COMBAT_PHRASES: number[][] = [
  [110.0, 130.81, 164.81, 196.0], // Am7
  [98.0, 116.54, 146.83, 174.61], // Gm7
  [103.83, 130.81, 155.56, 196.0], // Abmaj7 tension
  [92.5, 110.0, 138.59, 164.81], // F#m7
];

class TacticalAudioSystem {
  private ctx: AudioContext | null = null;
  private settings: GameSettings | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private ambientNoiseBuffer: AudioBuffer | null = null;

  private musicMode: MusicMode = 'off';
  private musicMasterGain: GainNode | null = null;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private unlockBound = false;

  // Environmental ambience bed
  private activeEnv: SeasonEnvironmentType | null = null;
  private envActive = false;
  private envSource: AudioBufferSourceNode | null = null;
  private envFilter: BiquadFilterNode | null = null;
  private envGain: GainNode | null = null;
  private envPulseTimer: number | null = null;

  public updateSettings(settings: GameSettings) {
    this.settings = settings;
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

  private syncMusicGain() {
    if (!this.ctx || !this.musicMasterGain) return;
    const now = this.ctx.currentTime;
    const base = this.musicMode === 'combat' ? 0.12 : 0.16;
    const target = this.musicMode !== 'off' ? this.vol('music') * base : 0;
    this.musicMasterGain.gain.cancelScheduledValues(now);
    this.musicMasterGain.gain.setTargetAtTime(target, now, 0.25);
  }

  private syncEnvGain() {
    if (!this.ctx || !this.envGain || !this.envFilter) return;
    const now = this.ctx.currentTime;
    const envVol = this.vol('environment');
    if (!this.envActive || !this.activeEnv || envVol <= 0.01) {
      this.envGain.gain.setTargetAtTime(0, now, 0.35);
      return;
    }
    let gainScale = 0.08;
    if (this.activeEnv === 'heavy_rain') {
      this.envFilter.type = 'bandpass';
      this.envFilter.frequency.setTargetAtTime(1150, now, 0.4);
      this.envFilter.Q.setTargetAtTime(0.45, now, 0.4);
      gainScale = 0.22;
    } else if (this.activeEnv === 'winter_snow') {
      this.envFilter.type = 'bandpass';
      this.envFilter.frequency.setTargetAtTime(520, now, 0.5);
      this.envFilter.Q.setTargetAtTime(2.6, now, 0.5);
      gainScale = 0.2;
    } else if (this.activeEnv === 'dense_fog') {
      this.envFilter.type = 'lowpass';
      this.envFilter.frequency.setTargetAtTime(240, now, 0.5);
      this.envFilter.Q.setTargetAtTime(1.4, now, 0.5);
      gainScale = 0.16;
    } else if (this.activeEnv === 'autumn') {
      this.envFilter.type = 'bandpass';
      this.envFilter.frequency.setTargetAtTime(640, now, 0.4);
      this.envFilter.Q.setTargetAtTime(1.2, now, 0.4);
      gainScale = 0.1;
    } else {
      // spring / summer soft natural air
      this.envFilter.type = 'lowpass';
      this.envFilter.frequency.setTargetAtTime(380, now, 0.5);
      this.envFilter.Q.setTargetAtTime(0.7, now, 0.5);
      gainScale = 0.075;
    }
    this.envGain.gain.setTargetAtTime(envVol * gainScale, now, 0.45);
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
          this.syncMusicGain();
          this.syncEnvGain();
        })
        .catch(() => {});
    } else {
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

  private triggerDarkAtmospherePhrase() {
    if (this.musicMode === 'off' || !this.ctx || !this.musicMasterGain) return;
    if (this.ctx.state !== 'running' || this.vol('music') <= 0.01) return;

    const now = this.ctx.currentTime;
    const bank = this.musicMode === 'combat' ? COMBAT_PHRASES : DARK_TITLE_PHRASES;
    const phrase = bank[this.musicStep % bank.length];
    const stepIndex = this.musicStep++;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    const cutoff = this.musicMode === 'combat' ? 540 : 410;
    lp.frequency.setValueAtTime(cutoff, now);
    lp.Q.setValueAtTime(0.85, now);
    lp.connect(this.musicMasterGain);

    // Deep sub-pad + brooding dark fantasy chord
    phrase.forEach((freq, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : idx === 1 ? 'sine' : 'sawtooth';
      osc.frequency.setValueAtTime(freq * (idx === 0 ? 0.5 : 1), now);

      const peak = idx === 0 ? 0.24 : idx === 1 ? 0.14 : 0.045;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(peak, now + 1.15);
      g.gain.exponentialRampToValueAtTime(0.0004, now + 4.3);

      osc.connect(g);
      g.connect(lp);
      osc.start(now);
      osc.stop(now + 4.4);
    });

    // Haunting sparse dark arpeggio notes (pattern shifts each phrase so it feels organic)
    const arpPattern = this.musicMode === 'combat' ? [0, 2, 1, 3] : [2, 3, 1];
    arpPattern.forEach((chordIdx, i) => {
      if (!this.ctx || !this.musicMasterGain) return;
      const noteDelay = 0.75 + i * (this.musicMode === 'combat' ? 0.65 : 1.05) + (stepIndex % 2) * 0.15;
      const noteFreq = phrase[chordIdx % phrase.length] * (i === 1 ? 2 : 1);
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(noteFreq, now + noteDelay);
      g.gain.setValueAtTime(0.0001, now + noteDelay);
      g.gain.linearRampToValueAtTime(this.musicMode === 'combat' ? 0.07 : 0.055, now + noteDelay + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0003, now + noteDelay + 1.6);
      osc.connect(g);
      g.connect(this.musicMasterGain);
      osc.start(now + noteDelay);
      osc.stop(now + noteDelay + 1.7);
    });
  }

  public setMusicMode(mode: MusicMode) {
    if (mode === this.musicMode) return;
    this.musicMode = mode;

    if (mode !== 'off') {
      this.attachUnlockListeners();
      const ctx = this.ensureContext(true);
      if (ctx) {
        if (!this.musicMasterGain) {
          this.musicMasterGain = ctx.createGain();
          this.musicMasterGain.gain.setValueAtTime(0, ctx.currentTime);
          this.musicMasterGain.connect(ctx.destination);
        }
        this.syncMusicGain();
        this.triggerDarkAtmospherePhrase();
        if (this.musicTimer) window.clearInterval(this.musicTimer);
        const intervalMs = mode === 'combat' ? 3200 : 4100;
        this.musicTimer = window.setInterval(() => {
          this.triggerDarkAtmospherePhrase();
        }, intervalMs);
      }
    } else {
      if (!this.envActive) this.detachUnlockListeners();
      if (this.musicTimer) {
        window.clearInterval(this.musicTimer);
        this.musicTimer = null;
      }
      this.syncMusicGain();
    }
  }

  public setTitleMusicActive(active: boolean) {
    this.setMusicMode(active ? 'title' : 'off');
  }

  public setEnvironmentAudio(env: SeasonEnvironmentType | null, active: boolean) {
    this.activeEnv = env;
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
            // Subtle wind swell / distant thunder modulation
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
              g.gain.linearRampToValueAtTime(0.16 * envVol, now + 0.18);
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
