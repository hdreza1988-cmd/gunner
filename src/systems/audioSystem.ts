import { GameSettings, WeaponCategory } from '../types/game';

class TacticalAudioSystem {
  private ctx: AudioContext | null = null;
  private settings: GameSettings | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  public updateSettings(settings: GameSettings) {
    this.settings = settings;
  }

  private ensureContext(): AudioContext | null {
    if (this.settings?.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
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
