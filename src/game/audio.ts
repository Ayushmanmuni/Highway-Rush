import { BikeClassId } from './types';

export class HighwayAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineGain: GainNode | null = null;
  private engineOscA: OscillatorNode | null = null;
  private engineOscB: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private muted = false;
  private initialized = false;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.42, this.ctx.currentTime, 0.04);
    }
  }

  public unlock(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 0.42;
      master.connect(ctx.destination);
      this.masterGain = master;

      // White noise buffer for wind, surface grit/water, crashes, and tire scrub
      const bufferSize = ctx.sampleRate * 2;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = noiseBuffer;

      // Engine synthesizer
      const engFilter = ctx.createBiquadFilter();
      engFilter.type = 'lowpass';
      engFilter.frequency.value = 260;
      engFilter.Q.value = 2.4;

      const engGain = ctx.createGain();
      engGain.gain.value = 0;

      const oscA = ctx.createOscillator();
      oscA.type = 'sawtooth';
      oscA.frequency.value = 60;

      const oscB = ctx.createOscillator();
      oscB.type = 'triangle';
      oscB.frequency.value = 120;

      oscA.connect(engFilter);
      oscB.connect(engFilter);
      engFilter.connect(engGain);
      engGain.connect(master);

      oscA.start();
      oscB.start();

      this.engineOscA = oscA;
      this.engineOscB = oscB;
      this.engineFilter = engFilter;
      this.engineGain = engGain;

      // Slipstream / speed wind noise
      const windSource = ctx.createBufferSource();
      windSource.buffer = noiseBuffer;
      windSource.loop = true;

      const windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 480;
      windFilter.Q.value = 1.2;

      const windGain = ctx.createGain();
      windGain.gain.value = 0;

      windSource.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(master);
      windSource.start();

      this.windFilter = windFilter;
      this.windGain = windGain;

      this.initialized = true;
    } catch {
      // Ignore if AudioContext blocked
    }
  }

  private lastGear = 1;
  private shiftDipTimer = 0;

  public stopEngineImmediate(): void {
    if (!this.initialized || !this.ctx || !this.engineGain || !this.windGain) return;
    const now = this.ctx.currentTime;
    this.engineGain.gain.cancelScheduledValues(now);
    this.engineGain.gain.setValueAtTime(0, now);
    this.windGain.gain.cancelScheduledValues(now);
    this.windGain.gain.setValueAtTime(0, now);
  }

  public updateEngine(
    active: boolean,
    bikeClass: BikeClassId,
    rpmRatio: number,
    isBoosting: boolean,
    isDrafting: boolean,
    gear = 1,
    speedRatio = 0
  ): void {
    if (!this.initialized || !this.ctx || !this.engineGain || !this.engineOscA || !this.engineOscB || !this.engineFilter || !this.windGain || !this.windFilter) {
      return;
    }

    const now = this.ctx.currentTime;
    if (!active || this.muted) {
      this.engineGain.gain.cancelScheduledValues(now);
      this.engineGain.gain.setTargetAtTime(0, now, 0.04);
      this.windGain.gain.cancelScheduledValues(now);
      this.windGain.gain.setTargetAtTime(0, now, 0.04);
      return;
    }

    if (gear !== this.lastGear) {
      this.lastGear = gear;
      this.shiftDipTimer = 0.11;
    } else if (this.shiftDipTimer > 0) {
      this.shiftDipTimer = Math.max(0, this.shiftDipTimer - 0.016);
    }

    const rpm = Math.max(0.08, Math.min(1.1, rpmRatio));
    const spd = Math.max(0, Math.min(1.25, speedRatio));

    let baseHz = 62;
    let harmonicRatio = 2.0;
    let filterMax = 580;
    if (bikeClass === 'cruiser') {
      baseHz = 42;
      harmonicRatio = 1.5;
      filterMax = 390;
      this.engineOscA.type = 'sawtooth';
      this.engineOscB.type = 'sine';
    } else if (bikeClass === 'sport') {
      baseHz = 88;
      harmonicRatio = 2.02;
      filterMax = 940;
      this.engineOscA.type = 'sawtooth';
      this.engineOscB.type = 'square';
    } else {
      this.engineOscA.type = 'sawtooth';
      this.engineOscB.type = 'triangle';
    }

    // Rev-limiter cadence & exhaust flutter when pinned near max speed
    const tSec = performance.now() * 0.001;
    const atRedline = rpm > 0.9 || spd > 0.94;
    const revFlutter = atRedline
      ? Math.sin(tSec * 52) * 0.032 + Math.sin(tSec * 19) * 0.018
      : Math.sin(tSec * 12) * 0.008;
    const shiftDip = this.shiftDipTimer > 0 ? 0.84 : 1.0;

    const boostMult = isBoosting ? 1.18 : 1.0;
    const freqA = baseHz * (0.72 + rpm * 1.65 + spd * 0.45) * (1 + revFlutter) * shiftDip * boostMult;
    this.engineOscA.frequency.setTargetAtTime(freqA, now, 0.03);
    this.engineOscB.frequency.setTargetAtTime(freqA * harmonicRatio, now, 0.03);
    this.engineFilter.frequency.setTargetAtTime(
      180 + rpm * filterMax + (atRedline ? Math.sin(tSec * 36) * 90 + 110 : 0) + (isBoosting ? 240 : 0),
      now,
      0.04
    );
    this.engineGain.gain.setTargetAtTime(
      (0.08 + rpm * 0.075) * (this.shiftDipTimer > 0 ? 0.65 : 1.0),
      now,
      0.04
    );

    const windVol = Math.max(0, spd - 0.2) * 0.095 + (isDrafting ? 0.05 : 0) + (isBoosting ? 0.07 : 0);
    this.windFilter.frequency.setTargetAtTime(320 + spd * 940 + (isBoosting ? 350 : 0), now, 0.06);
    this.windGain.gain.setTargetAtTime(windVol, now, 0.06);
  }

  public playHorn(bikeClass: BikeClassId): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;

    const now = this.ctx.currentTime;
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = bikeClass === 'cruiser' ? 780 : 1080;
    filter.Q.value = 1.5;

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc2.type = 'sawtooth';

    // Authentic Indian dual-tone roots horn chord
    const f1 = bikeClass === 'cruiser' ? 370 : 440;
    const f2 = bikeClass === 'cruiser' ? 466 : 554.37;
    osc1.frequency.setValueAtTime(f1, now);
    osc2.frequency.setValueAtTime(f2, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.02);
    gain.gain.setValueAtTime(0.26, now + 0.14);
    gain.gain.linearRampToValueAtTime(0.03, now + 0.19);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.23);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.46);
    osc2.stop(now + 0.46);
  }

  public playTrafficHonkBack(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(310, now + 0.08);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.setValueAtTime(0.0001, now + 0.08);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.1);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now + 0.08);
    osc.stop(now + 0.3);
  }

  public playHighBeamClick(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1450, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.055);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  public playSpeedBreakerThump(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(118, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.16);
    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public playOvertakeWhoosh(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(280, now + 0.16);
    filter.Q.value = 1.6;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.2);
  }

  public playCrash(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1400, now);
    filter.frequency.exponentialRampToValueAtTime(180, now + 0.38);

    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.45, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);

    src.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.44);

    const thud = this.ctx.createOscillator();
    const tGain = this.ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(110, now);
    thud.frequency.exponentialRampToValueAtTime(32, now + 0.3);
    tGain.gain.setValueAtTime(0.42, now);
    tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    thud.connect(tGain);
    tGain.connect(this.masterGain);
    thud.start(now);
    thud.stop(now + 0.34);
  }

  public playThunder(intensity = 1.0): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(520, now);
    filter.frequency.exponentialRampToValueAtTime(68, now + 1.45);

    const gain = this.ctx.createGain();
    const peak = Math.min(0.45, 0.24 * intensity);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(peak * 0.55, now + 0.45);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.65);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
    src.stop(now + 1.7);
  }

  public dispose(): void {
    try {
      this.engineOscA?.stop();
      this.engineOscB?.stop();
      void this.ctx?.close();
    } catch {
      // ignore cleanup errors
    }
    this.ctx = null;
    this.initialized = false;
  }
}
