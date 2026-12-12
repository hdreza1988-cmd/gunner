import { GameSettings, WeaponCategory } from '../types/game';

const TITLE_CHORDS: number[][] = [
  [196.0, 246.94, 293.66, 369.99], // Gmaj7 warm pad
  [164.81, 246.94, 293.66, 392.0], // Em7
  [174.61, 220.0, 261.63, 329.63], // Fmaj7 gentle shift
  [146.83, 220.0, 261.63, 329.63], // Dm9
];

class TacticalAudioSystem {
  private ctx: AudioContext | null = null;
  private settings: GameSettings | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private musicActive = false;
  private musicMasterGain: GainNode | null = null;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private unlockBound = false;

  public updateSettings(settings: GameSettings) {
    this.settings = settings;
    this.syncMusicGain();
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
    const target = this.musicActive ? this.vol('music') * 0.14 : 0;
    this.musicMasterGain.gain.cancelScheduledValues(now);
    this.musicMasterGain.gain.setTargetAtTime(target, now, 0.22);
  }

  private handleUserUnlock = () => {
    if (!this.musicActive) {
      this.detachUnlockListeners();
      return;
    }
    const ctx = this.ensureContext(true);
    if (ctx && ctx.state === 'suspended') {
      ctx
        .resume()
        .then(() => {
          this.syncMusicGain();
        })
        .catch(() => {});
    } else {
      this.syncMusicGain();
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

  private triggerSoftTitleChord() {
    if (!this.musicActive || !this.ctx || !this.musicMasterGain) return;
    if (this.ctx.state !== 'running') return;
    if (this.vol('music') <= 0.01) return;

    const now = this.ctx.currentTime;
    const chord = TITLE_CHORDS[this.musicStep % TITLE_CHORDS.length];
    this.musicStep++;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(460, now);
    lp.Q.setValueAtTime(0.6, now);
    lp.connect(this.musicMasterGain);

    // Very soft atmospheric synth pad voices
    chord.forEach((freq, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);

      const peak = idx === 0 ? 0.22 : 0.095;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(peak, now + 1.35);
      g.gain.exponentialRampToValueAtTime(0.0005, now + 4.4);

      osc.connect(g);
      g.connect(lp);
      osc.start(now);
      osc.stop(now + 4.5);
    });

    // Delicate soft high chime note halfway through the phrase
    const chimeFreq = chord[2] * 2;
    const chimeDelay = 1.9;
    const chimeOsc = this.ctx.createOscillator();
    const chimeGain = this.ctx.createGain();
    chimeOsc.type = 'sine';
    chimeOsc.frequency.setValueAtTime(chimeFreq, now + chimeDelay);
    chimeGain.gain.setValueAtTime(0.0001, now + chimeDelay);
    chimeGain.gain.linearRampToValueAtTime(0.075, now + chimeDelay + 0.12);
    chimeGain.gain.exponentialRampToValueAtTime(0.0004, now + chimeDelay + 2.1);
    chimeOsc.connect(chimeGain);
    chimeGain.connect(this.musicMasterGain);
    chimeOsc.start(now + chimeDelay);
    chimeOsc.stop(now + chimeDelay + 2.2);
  }

  public setTitleMusicActive(active: boolean) {
    if (active === this.musicActive) return;
    this.musicActive = active;

    if (active) {
      this.attachUnlockListeners();
      const ctx = this.ensureContext(true);
      if (ctx) {
        if (!this.musicMasterGain) {
          this.musicMasterGain = ctx.createGain();
          this.musicMasterGain.gain.setValueAtTime(0, ctx.currentTime);
          this.musicMasterGain.connect(ctx.destination);
        }
        this.syncMusicGain();
        this.triggerSoftTitleChord();
        if (this.musicTimer) window.clearInterval(this.musicTimer);
        this.musicTimer = window.setInterval(() => {
          this.triggerSoftTitleChord();
        }, 4200);
      }
    } else {
      this.detachUnlockListeners();
      if (this.musicTimer) {
        window.clearInterval(this.musicTimer);
        this.musicTimer = null;
      }
      this.syncMusicGain();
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
      // Assault Rifle / LMG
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

  public playReload() {
    const ctx = this.ensureContext();
    const v = this.vol('weapons');
    if (!ctx || v <= 0.01) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.setValueAtTime(480, now + 0.06);
    g.gain.setValueAtTime(0.07 * v, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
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
