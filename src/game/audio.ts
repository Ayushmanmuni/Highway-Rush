import { BikeClassId } from './types';

export class HighwayAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineGain: GainNode | null = null;
  private engineOscA: OscillatorNode | null = null;
  private engineOscB: OscillatorNode | null = null;
  private engineOscPulse: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private tireFilter: BiquadFilterNode | null = null;
  private tireGain: GainNode | null = null;
  private tireSquealOsc: OscillatorNode | null = null;
  private tireSquealGain: GainNode | null = null;
  private crowdFilter: BiquadFilterNode | null = null;
  private crowdGain: GainNode | null = null;
  private curbOsc: OscillatorNode | null = null;
  private curbGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private muted = false;
  private volumeScale = 1.0;
  private initialized = false;

  // Built-in procedural rally soundtrack bus (active when musicEnabled && no custom track)
  private musicGain: GainNode | null = null;
  private musicEnabled = true;
  private musicVolume = 0.8;
  private customTrackActive = false;
  private musicInRace = false;
  private musicTimerId: number | null = null;
  private musicStep = 0;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.42 * this.volumeScale, this.ctx.currentTime, 0.04);
    }
    this.syncMusicBus();
  }

  public setVolumeScale(scale: number): void {
    this.volumeScale = Math.max(0, Math.min(1, scale));
    if (this.masterGain && this.ctx && !this.muted) {
      this.masterGain.gain.setTargetAtTime(0.42 * this.volumeScale, this.ctx.currentTime, 0.04);
    }
  }

  public setMusicMix(
    enabled: boolean,
    musicVolume: number,
    customTrackActive: boolean,
    inRace: boolean
  ): void {
    this.musicEnabled = enabled;
    this.musicVolume = Math.max(0, Math.min(1, musicVolume));
    this.customTrackActive = customTrackActive;
    this.musicInRace = inRace;
    this.syncMusicBus();
  }

  private syncMusicBus(): void {
    if (!this.ctx || !this.musicGain) return;
    const shouldPlay = this.musicEnabled && !this.muted && !this.customTrackActive;
    const level = shouldPlay ? this.musicVolume * (this.musicInRace ? 0.34 : 0.16) : 0;
    this.musicGain.gain.setTargetAtTime(level, this.ctx.currentTime, 0.06);
  }

  private startMusicSequencer(): void {
    if (this.musicTimerId !== null) return;
    // Driving 132 BPM 16th-note rally bass/kick/lead pulse (114 ms per 16th step)
    const bassPattern = [55, 55, 0, 55, 65.41, 0, 73.42, 55, 55, 55, 0, 82.41, 73.42, 0, 65.41, 61.74];
    const leadPattern = [220, 0, 261.63, 0, 293.66, 0, 329.63, 293.66, 220, 0, 329.63, 0, 392.0, 0, 329.63, 261.63];

    this.musicTimerId = window.setInterval(() => {
      if (
        !this.ctx ||
        !this.musicGain ||
        this.ctx.state !== 'running' ||
        !this.musicEnabled ||
        this.muted ||
        this.customTrackActive
      ) {
        return;
      }

      const now = this.ctx.currentTime;
      const step = this.musicStep % 16;
      this.musicStep = (this.musicStep + 1) % 64;

      // Kick drum on 0, 4, 8, 12
      if (step % 4 === 0) {
        const kick = this.ctx.createOscillator();
        const kGain = this.ctx.createGain();
        kick.type = 'sine';
        kick.frequency.setValueAtTime(128, now);
        kick.frequency.exponentialRampToValueAtTime(38, now + 0.11);
        kGain.gain.setValueAtTime(0.45, now);
        kGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
        kick.connect(kGain);
        kGain.connect(this.musicGain);
        kick.start(now);
        kick.stop(now + 0.14);
      }

      // Snare / hi-hat grit on off-beats during race
      if (this.musicInRace && (step % 4 === 2 || step % 8 === 4) && this.noiseBuffer) {
        const hat = this.ctx.createBufferSource();
        hat.buffer = this.noiseBuffer;
        const hp = this.ctx.createBiquadFilter();
        hp.type = step % 8 === 4 ? 'bandpass' : 'highpass';
        hp.frequency.value = step % 8 === 4 ? 1400 : 5200;
        const hGain = this.ctx.createGain();
        hGain.gain.setValueAtTime(step % 8 === 4 ? 0.16 : 0.08, now);
        hGain.gain.exponentialRampToValueAtTime(0.001, now + (step % 8 === 4 ? 0.11 : 0.045));
        hat.connect(hp);
        hp.connect(hGain);
        hGain.connect(this.musicGain);
        hat.start(now);
        hat.stop(now + 0.12);
      }

      // Gritty rally bassline
      const bassHz = bassPattern[step];
      if (bassHz > 0) {
        const bass = this.ctx.createOscillator();
        const bFilt = this.ctx.createBiquadFilter();
        const bGain = this.ctx.createGain();
        bass.type = 'sawtooth';
        bass.frequency.setValueAtTime(bassHz, now);
        bFilt.type = 'lowpass';
        bFilt.frequency.setValueAtTime(this.musicInRace ? 520 : 280, now);
        bGain.gain.setValueAtTime(0.24, now);
        bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.105);
        bass.connect(bFilt);
        bFilt.connect(bGain);
        bGain.connect(this.musicGain);
        bass.start(now);
        bass.stop(now + 0.11);
      }

      // Lead synth pulse during active race
      const leadHz = leadPattern[step];
      if (this.musicInRace && leadHz > 0) {
        const lead = this.ctx.createOscillator();
        const lFilt = this.ctx.createBiquadFilter();
        const lGain = this.ctx.createGain();
        lead.type = 'triangle';
        lead.frequency.setValueAtTime(leadHz, now);
        lFilt.type = 'lowpass';
        lFilt.frequency.setValueAtTime(1600, now);
        lGain.gain.setValueAtTime(0.11, now);
        lGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        lead.connect(lFilt);
        lFilt.connect(lGain);
        lGain.connect(this.musicGain);
        lead.start(now);
        lead.stop(now + 0.15);
      }
    }, 115);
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
      master.gain.value = this.muted ? 0 : 0.42 * this.volumeScale;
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

      // Sub-octave firing-pulse grain oscillator for granular engine throb
      const oscPulse = ctx.createOscillator();
      oscPulse.type = 'sawtooth';
      oscPulse.frequency.value = 30;
      const pulseGain = ctx.createGain();
      pulseGain.gain.value = 0.28;

      oscA.connect(engFilter);
      oscB.connect(engFilter);
      oscPulse.connect(pulseGain);
      pulseGain.connect(engFilter);
      engFilter.connect(engGain);
      engGain.connect(master);

      oscA.start();
      oscB.start();
      oscPulse.start();

      this.engineOscA = oscA;
      this.engineOscB = oscB;
      this.engineOscPulse = oscPulse;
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

      // Slip-angle tire scrub & squeal synthesizer (pre-allocated, modulated zero-GC)
      const tireNoise = ctx.createBufferSource();
      tireNoise.buffer = noiseBuffer;
      tireNoise.loop = true;

      const tireFilter = ctx.createBiquadFilter();
      tireFilter.type = 'bandpass';
      tireFilter.frequency.value = 1180;
      tireFilter.Q.value = 4.2;

      const tireGain = ctx.createGain();
      tireGain.gain.value = 0;

      tireNoise.connect(tireFilter);
      tireFilter.connect(tireGain);
      tireGain.connect(master);
      tireNoise.start();

      const squealOsc = ctx.createOscillator();
      squealOsc.type = 'triangle';
      squealOsc.frequency.value = 980;
      const squealGain = ctx.createGain();
      squealGain.gain.value = 0;
      squealOsc.connect(squealGain);
      squealGain.connect(master);
      squealOsc.start();

      this.tireFilter = tireFilter;
      this.tireGain = tireGain;
      this.tireSquealOsc = squealOsc;
      this.tireSquealGain = squealGain;

      // Ambient stadium crowd murmur bed (modulated continuously by crowd energy)
      const crowdNoise = ctx.createBufferSource();
      crowdNoise.buffer = noiseBuffer;
      crowdNoise.loop = true;
      const crowdFilter = ctx.createBiquadFilter();
      crowdFilter.type = 'bandpass';
      crowdFilter.frequency.value = 640;
      crowdFilter.Q.value = 0.85;
      const crowdGain = ctx.createGain();
      crowdGain.gain.value = 0;
      crowdNoise.connect(crowdFilter);
      crowdFilter.connect(crowdGain);
      crowdGain.connect(master);
      crowdNoise.start();
      this.crowdFilter = crowdFilter;
      this.crowdGain = crowdGain;

      // Tactile apex curb rumble oscillator
      const curbOsc = ctx.createOscillator();
      curbOsc.type = 'triangle';
      curbOsc.frequency.value = 48;
      const curbGain = ctx.createGain();
      curbGain.gain.value = 0;
      curbOsc.connect(curbGain);
      curbGain.connect(master);
      curbOsc.start();
      this.curbOsc = curbOsc;
      this.curbGain = curbGain;

      // Built-in music bus (routes straight to ctx.destination scaled by masterVolume * musicVolume)
      const mGain = ctx.createGain();
      mGain.gain.value = 0;
      mGain.connect(master);
      this.musicGain = mGain;
      this.syncMusicBus();
      this.startMusicSequencer();

      this.initialized = true;
    } catch {
      // Ignore if AudioContext blocked
    }
  }

  private lastGear = 1;
  private shiftDipTimer = 0;
  private lastThrottleLoad = 0;
  private lastOverrunAtMs = 0;

  public stopEngineImmediate(): void {
    if (!this.initialized || !this.ctx || !this.engineGain || !this.windGain) return;
    const now = this.ctx.currentTime;
    this.engineGain.gain.cancelScheduledValues(now);
    this.engineGain.gain.setValueAtTime(0, now);
    this.windGain.gain.cancelScheduledValues(now);
    this.windGain.gain.setValueAtTime(0, now);
    if (this.tireGain) {
      this.tireGain.gain.cancelScheduledValues(now);
      this.tireGain.gain.setValueAtTime(0, now);
    }
    if (this.tireSquealGain) {
      this.tireSquealGain.gain.cancelScheduledValues(now);
      this.tireSquealGain.gain.setValueAtTime(0, now);
    }
    if (this.crowdGain) {
      this.crowdGain.gain.cancelScheduledValues(now);
      this.crowdGain.gain.setTargetAtTime(0, now, 0.05);
    }
    if (this.curbGain) {
      this.curbGain.gain.cancelScheduledValues(now);
      this.curbGain.gain.setValueAtTime(0, now);
    }
  }

  public updateEngine(
    active: boolean,
    bikeClass: BikeClassId,
    rpmRatio: number,
    isBoosting: boolean,
    isDrafting: boolean,
    gear = 1,
    speedRatio = 0,
    throttleLoad = 0.6,
    tireSlipRatio = 0,
    tireTempC = 75
  ): void {
    if (
      !this.initialized ||
      !this.ctx ||
      !this.engineGain ||
      !this.engineOscA ||
      !this.engineOscB ||
      !this.engineFilter ||
      !this.windGain ||
      !this.windFilter
    ) {
      return;
    }

    const now = this.ctx.currentTime;
    if (!active || this.muted) {
      this.engineGain.gain.cancelScheduledValues(now);
      this.engineGain.gain.setTargetAtTime(0, now, 0.04);
      this.windGain.gain.cancelScheduledValues(now);
      this.windGain.gain.setTargetAtTime(0, now, 0.04);
      this.tireGain?.gain.setTargetAtTime(0, now, 0.04);
      this.tireSquealGain?.gain.setTargetAtTime(0, now, 0.04);
      this.lastThrottleLoad = throttleLoad;
      return;
    }

    const downshifted = gear < this.lastGear;
    if (gear !== this.lastGear) {
      this.lastGear = gear;
      this.shiftDipTimer = 0.11;
    } else if (this.shiftDipTimer > 0) {
      this.shiftDipTimer = Math.max(0, this.shiftDipTimer - 0.016);
    }

    const rpm = Math.max(0.08, Math.min(1.12, rpmRatio));
    const spd = Math.max(0, Math.min(1.25, speedRatio));
    const load = Math.max(0, Math.min(1, throttleLoad));

    // Trigger exhaust overrun crackle pops on throttle lift or high-RPM downshift
    const nowMs = performance.now();
    const liftedOffThrottle = this.lastThrottleLoad > 0.42 && load < 0.14;
    if ((liftedOffThrottle || downshifted) && rpm > 0.48 && spd > 0.22 && nowMs - this.lastOverrunAtMs > 240) {
      this.lastOverrunAtMs = nowMs;
      this.playOverrunPops(bikeClass === 'cruiser' || bikeClass === 'suv_4x4' ? 0.8 : 1.0);
    }
    this.lastThrottleLoad = load;

    let baseHz = 62;
    let harmonicRatio = 2.0;
    let filterMax = 580;
    if (bikeClass === 'cruiser' || bikeClass === 'suv_4x4') {
      baseHz = bikeClass === 'suv_4x4' ? 38 : 42;
      harmonicRatio = 1.5;
      filterMax = 390;
      this.engineOscA.type = 'sawtooth';
      this.engineOscB.type = 'sine';
    } else if (bikeClass === 'sport' || bikeClass === 'superbike') {
      baseHz = bikeClass === 'superbike' ? 104 : 88;
      harmonicRatio = 2.02;
      filterMax = bikeClass === 'superbike' ? 1120 : 940;
      this.engineOscA.type = 'sawtooth';
      this.engineOscB.type = 'square';
    } else if (bikeClass === 'sedan_turbo' || bikeClass === 'hatch_gt') {
      baseHz = bikeClass === 'sedan_turbo' ? 74 : 66;
      harmonicRatio = 1.75;
      filterMax = 700;
      this.engineOscA.type = 'sawtooth';
      this.engineOscB.type = 'triangle';
    } else {
      this.engineOscA.type = 'sawtooth';
      this.engineOscB.type = 'triangle';
    }

    // RPM-granular firing cadence & load-dependent intake resonance
    const tSec = nowMs * 0.001;
    const atRedline = rpm > 0.9 || spd > 0.94;
    const firingGrain = Math.sin(tSec * (28 + rpm * 74)) * 0.015;
    const revFlutter = atRedline
      ? Math.sin(tSec * 52) * 0.032 + Math.sin(tSec * 19) * 0.018
      : firingGrain;
    const shiftDip = this.shiftDipTimer > 0 ? 0.84 : 1.0;

    const boostMult = isBoosting ? 1.18 : 1.0;
    const freqA = baseHz * (0.72 + rpm * 1.65 + spd * 0.45) * (1 + revFlutter) * shiftDip * boostMult;
    this.engineOscA.frequency.setTargetAtTime(freqA, now, 0.025);
    this.engineOscB.frequency.setTargetAtTime(freqA * harmonicRatio, now, 0.025);
    if (this.engineOscPulse) {
      this.engineOscPulse.frequency.setTargetAtTime(freqA * 0.502, now, 0.025);
    }
    this.engineFilter.Q.setTargetAtTime(2.0 + load * 2.2, now, 0.04);
    this.engineFilter.frequency.setTargetAtTime(
      170 + rpm * filterMax * (0.68 + load * 0.45) + (atRedline ? Math.sin(tSec * 36) * 90 + 110 : 0) + (isBoosting ? 240 : 0),
      now,
      0.035
    );
    this.engineGain.gain.setTargetAtTime(
      (0.068 + rpm * 0.068 + load * 0.024) * (this.shiftDipTimer > 0 ? 0.65 : 1.0),
      now,
      0.035
    );

    const windVol = Math.max(0, spd - 0.2) * 0.095 + (isDrafting ? 0.055 : 0) + (isBoosting ? 0.07 : 0);
    this.windFilter.frequency.setTargetAtTime(320 + spd * 940 + (isBoosting ? 350 : 0), now, 0.06);
    this.windGain.gain.setTargetAtTime(windVol, now, 0.06);

    // Slip-angle tire scrub & squeal synth (tracks tireSlipRatio and thermal load)
    const slip = Math.max(0, Math.min(1, tireSlipRatio));
    const heatNorm = Math.max(0, Math.min(1, (tireTempC - 55) / 60));
    if (this.tireFilter && this.tireGain && this.tireSquealOsc && this.tireSquealGain) {
      const scrubVol = slip > 0.06 && spd > 0.08 ? Math.min(0.22, (slip - 0.06) * 0.28) : 0;
      const squealVol = slip > 0.16 && spd > 0.12 ? Math.min(0.065, (slip - 0.16) * 0.095) : 0;
      this.tireFilter.frequency.setTargetAtTime(880 + slip * 780 + heatNorm * 220, now, 0.04);
      this.tireGain.gain.setTargetAtTime(scrubVol, now, 0.035);
      this.tireSquealOsc.frequency.setTargetAtTime(920 + slip * 480 + heatNorm * 160, now, 0.04);
      this.tireSquealGain.gain.setTargetAtTime(squealVol, now, 0.04);
    }
  }

  private playOverrunPops(intensity = 1.0): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const count = Math.random() > 0.45 ? 3 : 2;
    for (let i = 0; i < count; i++) {
      const t0 = now + i * (0.045 + Math.random() * 0.05);
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(340 + Math.random() * 260, t0);
      filter.Q.value = 1.8;

      const gain = this.ctx.createGain();
      const peak = (0.14 + Math.random() * 0.09) * intensity;
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(peak, t0 + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.075);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      src.start(t0);
      src.stop(t0 + 0.085);
    }
  }

  public playDopplerFlyby(relativeSpeedMs: number, stereoPan = 0): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const rel = Math.max(4, Math.min(55, Math.abs(relativeSpeedMs)));
    const pan = Math.max(-0.95, Math.min(0.95, stereoPan));

    const panner = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
    if (panner) {
      panner.pan.setValueAtTime(pan, now);
      panner.connect(this.masterGain);
    }
    const dest: AudioNode = panner ?? this.masterGain;

    // Air whoosh + swept engine harmonic passby
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 1.5;
    bp.frequency.setValueAtTime(980 + rel * 16, now);
    bp.frequency.exponentialRampToValueAtTime(240, now + 0.28);

    const nGain = this.ctx.createGain();
    const vol = Math.min(0.24, 0.09 + rel * 0.003);
    nGain.gain.setValueAtTime(0.001, now);
    nGain.gain.linearRampToValueAtTime(vol, now + 0.07);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

    src.connect(bp);
    bp.connect(nGain);
    nGain.connect(dest);
    src.start(now);
    src.stop(now + 0.32);

    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190 + rel * 3.2, now);
    osc.frequency.exponentialRampToValueAtTime(88, now + 0.26);
    const oGain = this.ctx.createGain();
    oGain.gain.setValueAtTime(0.001, now);
    oGain.gain.linearRampToValueAtTime(vol * 0.42, now + 0.06);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(oGain);
    oGain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.3);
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

  public updateCrowdAndCurb(
    active: boolean,
    crowdEnergy: number,
    onCurb: boolean,
    speedRatio: number
  ): void {
    if (!this.initialized || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (!active || this.muted) {
      this.crowdGain?.gain.setTargetAtTime(0, now, 0.08);
      this.curbGain?.gain.setTargetAtTime(0, now, 0.04);
      return;
    }

    if (this.crowdGain && this.crowdFilter) {
      const e = Math.max(0, Math.min(1, crowdEnergy));
      this.crowdFilter.frequency.setTargetAtTime(520 + e * 620, now, 0.12);
      this.crowdGain.gain.setTargetAtTime(0.014 + e * 0.075, now, 0.12);
    }

    if (this.curbGain && this.curbOsc) {
      const spd = Math.max(0, Math.min(1.2, speedRatio));
      const rumbleVol = onCurb && spd > 0.14 ? Math.min(0.14, 0.05 + spd * 0.08) : 0;
      const rumbleHz = 38 + spd * 34;
      this.curbOsc.frequency.setTargetAtTime(rumbleHz, now, 0.03);
      this.curbGain.gain.setTargetAtTime(rumbleVol, now, 0.025);
    }
  }

  public playCountdownTone(isGo: boolean): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = isGo ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(isGo ? 880 : 440, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(isGo ? 0.24 : 0.16, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (isGo ? 0.34 : 0.16));
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + (isGo ? 0.36 : 0.18));
  }

  public playCrowdCheerBurst(
    kind: 'countdown' | 'overtake' | 'final_lap' | 'finish',
    intensity = 1.0
  ): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const dur = kind === 'finish' ? 1.85 : kind === 'final_lap' ? 1.35 : 0.85;
    const peak =
      (kind === 'finish' ? 0.28 : kind === 'final_lap' ? 0.22 : 0.16) *
      Math.max(0.4, Math.min(1.2, intensity));

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 0.7;
    bp.frequency.setValueAtTime(kind === 'overtake' ? 780 : 660, now);
    bp.frequency.linearRampToValueAtTime(kind === 'finish' ? 1240 : 980, now + dur * 0.45);
    bp.frequency.linearRampToValueAtTime(560, now + dur);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(peak, now + Math.min(0.22, dur * 0.28));
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    src.start(now);
    src.stop(now + dur + 0.05);
  }

  public dispose(): void {
    if (this.musicTimerId !== null) {
      window.clearInterval(this.musicTimerId);
      this.musicTimerId = null;
    }
    try {
      this.engineOscA?.stop();
      this.engineOscB?.stop();
      this.engineOscPulse?.stop();
      this.tireSquealOsc?.stop();
      this.curbOsc?.stop();
      void this.ctx?.close();
    } catch {
      // ignore cleanup errors
    }
    this.ctx = null;
    this.initialized = false;
  }
}
