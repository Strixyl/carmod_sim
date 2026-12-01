import type { VehicleAudioProfile } from '../vehicles/types';
import type { SurfaceType } from './DriveWorld';

const DEFAULT_AUDIO_PROFILE: VehicleAudioProfile = {
  firingDivisor: 20,
  bankDetuneRatio: 1.0065,
  harmonic15Gain: 0.44,
  harmonic20Gain: 0.22,
  cabinDroneHz: [96, 215],
  titaniumPipeHz: [420, 1560],
  hasTurbo: true,
  maxBoostPsi: 24.5,
  shiftCutStyle: 'dct',
};

export interface EngineAudioFrame {
  rpm: number;
  throttle: number; // 0..1
  boostPsi: number; // 0..25
  gear: number; // 0 = Reverse, 1..6
  speedKmh: number;
  slipIntensity: number; // 0..1
  surfaceType: SurfaceType;
  isRevLimiting?: boolean;
  dt: number;
}

/**
 * Generates an asymmetric soft-clipping transfer curve for realistic titanium exhaust saturation:
 * warm harmonic richness at cruise, aggressive asymmetric rasp under full throttle load.
 */
function createExhaustSaturationCurve(samples = 1024): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(new ArrayBuffer(samples * 4));
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / (samples - 1) - 1;
    // Slight even-harmonic asymmetry mimics unequal-length V6 exhaust manifold pulses
    const shaped = Math.tanh(x * 2.6 + 0.14 * x * x) / Math.tanh(2.6);
    curve[i] = Math.max(-1, Math.min(1, shaped));
  }
  return curve;
}

/**
 * Generates a pink-weighted noise buffer (warmer low-mid energy for intake roar, wind rush & snow crunch).
 */
function createPinkNoiseBuffer(ctx: AudioContext, seconds = 2.5): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const out = buffer.getChannelData(0);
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
    out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.12;
    b6 = white * 0.115926;
  }
  return buffer;
}

/**
 * Generates a white noise buffer for turbo hiss, tire squeal, and crisp backfire pops.
 */
function createWhiteNoiseBuffer(ctx: AudioContext, seconds = 2.0): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const out = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    out[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

/**
 * Procedural acoustic synthesizer for the Nissan GT-R R35 VR38DETT 3.8L Twin-Turbo V6.
 *
 * Signal architecture:
 * - Dual slightly-detuned V6 firing-order banks + 1.5x V6 growl harmonic + 0.5x sub rumble
 * - Nonlinear WaveShaperNode exhaust saturation feeding parallel cabin-drone & titanium-pipe formant filters
 * - Throttle-linked high-RPM air-intake induction roar opening above 4,000 RPM
 * - Lagged twin-turbocharger spool pitch + pressurized hiss + boost-scaled "stututu" compressor flutter BOV
 * - Ignition-cut GR6 DCT upshift "brap", downshift bark, and randomized titanium exhaust crackle/backfire pops
 * - High-speed wind rush (> 140 km/h), pitch-modulated asphalt tire squeal vs. granular snow crunch,
 *   and low-frequency suspension/kerb impact thump pulses.
 */
export class EngineAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private ignitionCutGain: GainNode | null = null;

  // Shared noise buffers (allocated once at start)
  private whiteNoiseBuf: AudioBuffer | null = null;
  private pinkNoiseBuf: AudioBuffer | null = null;

  // Layer 1: Multi-oscillator VR38DETT V6 combustion synthesis
  private oscBankA: OscillatorNode | null = null;
  private oscBankB: OscillatorNode | null = null;
  private oscHarmonic15: OscillatorNode | null = null;
  private oscHarmonic20: OscillatorNode | null = null;
  private harm15GainNode: GainNode | null = null;
  private harm20GainNode: GainNode | null = null;
  private oscSub: OscillatorNode | null = null;
  private oscIdleLfo: OscillatorNode | null = null;
  private idleLfoDepth: GainNode | null = null;

  private exhaustDriveGain: GainNode | null = null;
  private cabinDroneFilter: BiquadFilterNode | null = null;
  private cabinDroneGain: GainNode | null = null;
  private titaniumPipeFilter: BiquadFilterNode | null = null;
  private titaniumPipeGain: GainNode | null = null;
  private exhaustBodyFilter: BiquadFilterNode | null = null;
  private exhaustBodyGain: GainNode | null = null;
  private subGain: GainNode | null = null;

  // Layer 2: Throttle-linked >4,000 RPM air-intake induction roar
  private intakeFilter: BiquadFilterNode | null = null;
  private intakeGain: GainNode | null = null;

  // Layer 3: Lagged twin-turbo spool whine + intake pressure hiss
  private oscTurboWhine: OscillatorNode | null = null;
  private turboWhineGain: GainNode | null = null;
  private turboHissFilter: BiquadFilterNode | null = null;
  private turboHissGain: GainNode | null = null;

  // Layer 4: Surface & speed immersion (wind rush, asphalt tire squeal, snow crunch)
  private windFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;

  private squealFilterPrimary: BiquadFilterNode | null = null;
  private squealFilterUpper: BiquadFilterNode | null = null;
  private squealGain: GainNode | null = null;

  private snowLowFilter: BiquadFilterNode | null = null;
  private snowHighFilter: BiquadFilterNode | null = null;
  private snowGain: GainNode | null = null;
  private snowModOsc: OscillatorNode | null = null;
  private snowModDepth: GainNode | null = null;

  // Continuous playback state & acoustic lag memory
  private profile: VehicleAudioProfile = DEFAULT_AUDIO_PROFILE;
  private active = false;
  private muted = false;
  private backgroundSuspended = false;
  private laggedSpool = 0; // 0..1 turbo shaft inertia lag
  private prevThrottle = 0;
  private peakBoostBeforeLift = 0;
  private bovCooldown = 0;
  private shiftCutTimer = 0;
  private kerbThumpCooldown = 0;
  private bumpThumpCooldown = 0;

  private ensureOneShotContext(): AudioContext | null {
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      const ctx = this.ctx;
      if (!this.backgroundSuspended && ctx.state === 'suspended') {
        void ctx.resume();
      }
      if (!this.whiteNoiseBuf) {
        this.whiteNoiseBuf = createWhiteNoiseBuffer(ctx, 2.2);
      }
      if (!this.pinkNoiseBuf) {
        this.pinkNoiseBuf = createPinkNoiseBuffer(ctx, 2.8);
      }
      if (!this.sfxGain) {
        const sfx = ctx.createGain();
        sfx.gain.value = this.muted ? 0 : 0.62;
        sfx.connect(ctx.destination);
        this.sfxGain = sfx;
      }
      return ctx;
    } catch {
      return null;
    }
  }

  public start() {
    if (this.active) {
      if (this.ctx && !this.backgroundSuspended && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      this.applyMasterGain();
      return;
    }

    try {
      const ctx = this.ensureOneShotContext();
      if (!ctx) return;

      // Soft bus dynamics compressor -> master gain -> output
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -10;
      compressor.knee.value = 18;
      compressor.ratio.value = 4.2;
      compressor.attack.value = 0.004;
      compressor.release.value = 0.12;

      const master = ctx.createGain();
      master.gain.value = 0;
      compressor.connect(master);
      master.connect(ctx.destination);
      this.compressor = compressor;
      this.masterGain = master;

      // Ignition-cut gate (briefly ducks combustion on DCT upshifts & rev-limiter!)
      const igCut = ctx.createGain();
      igCut.gain.value = 1.0;
      igCut.connect(compressor);
      this.ignitionCutGain = igCut;

      // =====================================================================
      // 1. MULTI-LAYER VR38DETT V6 COMBUSTION + WAVESHAPER + DUAL FORMANTS
      // =====================================================================
      const driveGain = ctx.createGain();
      driveGain.gain.value = 0.65;
      this.exhaustDriveGain = driveGain;

      const shaper = ctx.createWaveShaper();
      shaper.curve = createExhaustSaturationCurve(1024);
      shaper.oversample = '4x';
      driveGain.connect(shaper);

      // Formant A: Deep Bass Cabin Drone (resonant low-mid chest resonance)
      const cabinFilter = ctx.createBiquadFilter();
      cabinFilter.type = 'bandpass';
      cabinFilter.frequency.value = 110;
      cabinFilter.Q.value = 2.1;
      const cabinGain = ctx.createGain();
      cabinGain.gain.value = 0.34;
      shaper.connect(cabinFilter);
      cabinFilter.connect(cabinGain);
      cabinGain.connect(igCut);
      this.cabinDroneFilter = cabinFilter;
      this.cabinDroneGain = cabinGain;

      // Formant B: Titanium Exhaust Pipe Resonance (metallic GT-R rasp)
      const pipeFilter = ctx.createBiquadFilter();
      pipeFilter.type = 'bandpass';
      pipeFilter.frequency.value = 540;
      pipeFilter.Q.value = 3.0;
      const pipeGain = ctx.createGain();
      pipeGain.gain.value = 0.16;
      shaper.connect(pipeFilter);
      pipeFilter.connect(pipeGain);
      pipeGain.connect(igCut);
      this.titaniumPipeFilter = pipeFilter;
      this.titaniumPipeGain = pipeGain;

      // Warm Exhaust Body Lowpass (glues the two resonant formants cleanly)
      const bodyFilter = ctx.createBiquadFilter();
      bodyFilter.type = 'lowpass';
      bodyFilter.frequency.value = 310;
      bodyFilter.Q.value = 1.3;
      const bodyGain = ctx.createGain();
      bodyGain.gain.value = 0.20;
      shaper.connect(bodyFilter);
      bodyFilter.connect(bodyGain);
      bodyGain.connect(igCut);
      this.exhaustBodyFilter = bodyFilter;
      this.exhaustBodyGain = bodyGain;

      // Dual slightly-detuned V6 firing-order banks (left + right cylinder banks)
      const bankA = ctx.createOscillator();
      bankA.type = 'sawtooth';
      bankA.frequency.value = 52;
      bankA.detune.value = -4.5;
      const bankAGain = ctx.createGain();
      bankAGain.gain.value = 0.56;
      bankA.connect(bankAGain);
      bankAGain.connect(driveGain);
      bankA.start();
      this.oscBankA = bankA;

      const bankB = ctx.createOscillator();
      bankB.type = 'sawtooth';
      bankB.frequency.value = 52.35;
      bankB.detune.value = 5.5;
      const bankBGain = ctx.createGain();
      bankBGain.gain.value = 0.52;
      bankB.connect(bankBGain);
      bankBGain.connect(driveGain);
      bankB.start();
      this.oscBankB = bankB;

      // 1.5x firing harmonic (V6/Flat-6/V8 growl interval)
      const harm15 = ctx.createOscillator();
      harm15.type = 'triangle';
      harm15.frequency.value = 78;
      const harm15Gain = ctx.createGain();
      harm15Gain.gain.value = this.profile.harmonic15Gain;
      harm15.connect(harm15Gain);
      harm15Gain.connect(driveGain);
      harm15.start();
      this.oscHarmonic15 = harm15;
      this.harm15GainNode = harm15Gain;

      // 2.0x upper combustion harmonic for high-RPM scream definition (stronger on V12 & flat-plane V8)
      const harm20 = ctx.createOscillator();
      harm20.type = 'sawtooth';
      harm20.frequency.value = 104;
      const harm20Gain = ctx.createGain();
      harm20Gain.gain.value = this.profile.harmonic20Gain;
      harm20.connect(harm20Gain);
      harm20Gain.connect(driveGain);
      harm20.start();
      this.oscHarmonic20 = harm20;
      this.harm20GainNode = harm20Gain;

      // 0.5x crankshaft fundamental sub-rumble (clean direct warmth into ignition gate)
      const subOsc = ctx.createOscillator();
      subOsc.type = 'sine';
      subOsc.frequency.value = 26;
      const subFilter = ctx.createBiquadFilter();
      subFilter.type = 'lowpass';
      subFilter.frequency.value = 165;
      const subGain = ctx.createGain();
      subGain.gain.value = 0.24;
      subOsc.connect(subFilter);
      subFilter.connect(subGain);
      subGain.connect(igCut);
      subOsc.start();
      this.oscSub = subOsc;
      this.subGain = subGain;

      // Subtle mechanical cam-lobe idle pulse modulation (alive rumble at low RPM)
      const idleLfo = ctx.createOscillator();
      idleLfo.type = 'sine';
      idleLfo.frequency.value = 9.5;
      const idleLfoDepth = ctx.createGain();
      idleLfoDepth.gain.value = 0.045;
      idleLfo.connect(idleLfoDepth);
      idleLfoDepth.connect(driveGain.gain);
      idleLfo.start();
      this.oscIdleLfo = idleLfo;
      this.idleLfoDepth = idleLfoDepth;

      // =====================================================================
      // 2. THROTTLE-LINKED AIR-INTAKE INDUCTION ROAR (OPENS > 4,000 RPM)
      // =====================================================================
      const intakeSrc = ctx.createBufferSource();
      intakeSrc.buffer = this.pinkNoiseBuf;
      intakeSrc.loop = true;

      const intakeFilter = ctx.createBiquadFilter();
      intakeFilter.type = 'bandpass';
      intakeFilter.frequency.value = 900;
      intakeFilter.Q.value = 2.3;

      const intakeGain = ctx.createGain();
      intakeGain.gain.value = 0;

      intakeSrc.connect(intakeFilter);
      intakeFilter.connect(intakeGain);
      intakeGain.connect(igCut);
      intakeSrc.start();
      this.intakeFilter = intakeFilter;
      this.intakeGain = intakeGain;

      // =====================================================================
      // 3. TWIN-TURBOCHARGER SPOOL WHINE + PRESSURIZED INTAKE HISS
      // =====================================================================
      const turboOsc = ctx.createOscillator();
      turboOsc.type = 'sine';
      turboOsc.frequency.value = 1850;
      const turboWhineGain = ctx.createGain();
      turboWhineGain.gain.value = 0;
      turboOsc.connect(turboWhineGain);
      turboWhineGain.connect(compressor);
      turboOsc.start();
      this.oscTurboWhine = turboOsc;
      this.turboWhineGain = turboWhineGain;

      const hissSrc = ctx.createBufferSource();
      hissSrc.buffer = this.whiteNoiseBuf;
      hissSrc.loop = true;
      const hissFilter = ctx.createBiquadFilter();
      hissFilter.type = 'bandpass';
      hissFilter.frequency.value = 3400;
      hissFilter.Q.value = 3.8;
      const hissGain = ctx.createGain();
      hissGain.gain.value = 0;
      hissSrc.connect(hissFilter);
      hissFilter.connect(hissGain);
      hissGain.connect(compressor);
      hissSrc.start();
      this.turboHissFilter = hissFilter;
      this.turboHissGain = hissGain;

      // =====================================================================
      // 4. SURFACE & HIGH-SPEED IMMERSION (WIND, ASPHALT SQUEAL, SNOW CRUNCH)
      // =====================================================================
      // 4a. High-speed aerodynamic wind rush (> 140 km/h)
      const windSrc = ctx.createBufferSource();
      windSrc.buffer = this.pinkNoiseBuf;
      windSrc.loop = true;
      const windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 420;
      windFilter.Q.value = 0.75;
      const windGain = ctx.createGain();
      windGain.gain.value = 0;
      windSrc.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(compressor);
      windSrc.start();
      this.windFilter = windFilter;
      this.windGain = windGain;

      // 4b. Pitch-modulated dual-formant asphalt tire squeal
      const squealSrc = ctx.createBufferSource();
      squealSrc.buffer = this.whiteNoiseBuf;
      squealSrc.loop = true;

      const squealPrimary = ctx.createBiquadFilter();
      squealPrimary.type = 'bandpass';
      squealPrimary.frequency.value = 1120;
      squealPrimary.Q.value = 8.0;

      const squealUpper = ctx.createBiquadFilter();
      squealUpper.type = 'bandpass';
      squealUpper.frequency.value = 2150;
      squealUpper.Q.value = 6.2;

      const squealUpperGain = ctx.createGain();
      squealUpperGain.gain.value = 0.42;

      const squealGain = ctx.createGain();
      squealGain.gain.value = 0;

      squealSrc.connect(squealPrimary);
      squealSrc.connect(squealUpper);
      squealPrimary.connect(squealGain);
      squealUpper.connect(squealUpperGain);
      squealUpperGain.connect(squealGain);
      squealGain.connect(compressor);
      squealSrc.start();
      this.squealFilterPrimary = squealPrimary;
      this.squealFilterUpper = squealUpper;
      this.squealGain = squealGain;

      // 4c. Granular alpine snow crunch (Hakone Snow Pass)
      const snowSrc = ctx.createBufferSource();
      snowSrc.buffer = this.pinkNoiseBuf;
      snowSrc.loop = true;

      const snowLow = ctx.createBiquadFilter();
      snowLow.type = 'bandpass';
      snowLow.frequency.value = 360;
      snowLow.Q.value = 1.1;

      const snowHigh = ctx.createBiquadFilter();
      snowHigh.type = 'bandpass';
      snowHigh.frequency.value = 2100;
      snowHigh.Q.value = 1.6;
      const snowHighMix = ctx.createGain();
      snowHighMix.gain.value = 0.72;

      const snowGain = ctx.createGain();
      snowGain.gain.value = 0;

      // Fast granular amplitude flutter makes snow tire noise crunch realistically!
      const snowModOsc = ctx.createOscillator();
      snowModOsc.type = 'triangle';
      snowModOsc.frequency.value = 26;
      const snowModDepth = ctx.createGain();
      snowModDepth.gain.value = 0;
      snowModOsc.connect(snowModDepth);
      snowModDepth.connect(snowGain.gain);
      snowModOsc.start();

      snowSrc.connect(snowLow);
      snowSrc.connect(snowHigh);
      snowLow.connect(snowGain);
      snowHigh.connect(snowHighMix);
      snowHighMix.connect(snowGain);
      snowGain.connect(compressor);
      snowSrc.start();
      this.snowLowFilter = snowLow;
      this.snowHighFilter = snowHigh;
      this.snowGain = snowGain;
      this.snowModOsc = snowModOsc;
      this.snowModDepth = snowModDepth;

      this.active = true;
      this.applyMasterGain();
    } catch {
      // Gracefully skip audio if browser restricts Web Audio
    }
  }

  public stop() {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(0, now, 0.08);
    this.laggedSpool = 0;
    this.prevThrottle = 0;
    this.peakBoostBeforeLift = 0;
  }

  public setAudioProfile(profile: VehicleAudioProfile) {
    this.profile = profile;
    if (this.ctx) {
      const now = this.ctx.currentTime;
      if (this.harm15GainNode) {
        this.harm15GainNode.gain.setTargetAtTime(profile.harmonic15Gain, now, 0.04);
      }
      if (this.harm20GainNode) {
        this.harm20GainNode.gain.setTargetAtTime(profile.harmonic20Gain, now, 0.04);
      }
      if (!profile.hasTurbo) {
        this.laggedSpool = 0;
        this.peakBoostBeforeLift = 0;
        this.turboWhineGain?.gain.setTargetAtTime(0, now, 0.04);
        this.turboHissGain?.gain.setTargetAtTime(0, now, 0.04);
      }
    }
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    this.applyMasterGain();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setBackgroundSuspended(suspended: boolean) {
    this.backgroundSuspended = suspended;
    if (!this.ctx) return;
    if (suspended) {
      if (this.ctx.state === 'running') {
        void this.ctx.suspend();
      }
    } else if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  private applyMasterGain() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.masterGain) {
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.46, now, 0.07);
    }
    if (this.sfxGain) {
      this.sfxGain.gain.cancelScheduledValues(now);
      this.sfxGain.gain.setTargetAtTime(this.muted ? 0 : 0.62, now, 0.04);
    }
  }

  /**
   * Synthesizes an authentic AirRex pneumatic air-suspension solenoid dump ("psssshhhh")
   * when airing out, or a crisp compressor air-fill pulse when raising back to drive height.
   */
  public triggerAirSuspensionDump(dropping: boolean) {
    if (this.muted || this.backgroundSuspended) return;
    const ctx = this.ensureOneShotContext();
    if (!ctx || !this.sfxGain || !this.whiteNoiseBuf || !this.pinkNoiseBuf) return;

    const now = ctx.currentTime;

    // Subtle metallic solenoid valve click transient
    const clickOsc = ctx.createOscillator();
    clickOsc.type = 'triangle';
    clickOsc.frequency.setValueAtTime(dropping ? 420 : 520, now);
    clickOsc.frequency.exponentialRampToValueAtTime(110, now + 0.024);
    const clickGain = ctx.createGain();
    clickGain.gain.setValueAtTime(0.001, now);
    clickGain.gain.linearRampToValueAtTime(0.14, now + 0.003);
    clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.028);
    clickOsc.connect(clickGain);
    clickGain.connect(this.sfxGain);
    clickOsc.start(now);
    clickOsc.stop(now + 0.032);

    if (dropping) {
      // Pressurized high-velocity air exhaust dump ("PSSSSSHHHHH...")
      const hissSrc = ctx.createBufferSource();
      hissSrc.buffer = this.whiteNoiseBuf;

      const hissBand = ctx.createBiquadFilter();
      hissBand.type = 'bandpass';
      hissBand.frequency.setValueAtTime(4600, now);
      hissBand.frequency.exponentialRampToValueAtTime(1250, now + 0.68);
      hissBand.Q.value = 1.35;

      const hissGain = ctx.createGain();
      hissGain.gain.setValueAtTime(0.001, now);
      hissGain.gain.linearRampToValueAtTime(0.28, now + 0.022);
      hissGain.gain.exponentialRampToValueAtTime(0.09, now + 0.34);
      hissGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.72);

      hissSrc.connect(hissBand);
      hissBand.connect(hissGain);
      hissGain.connect(this.sfxGain);
      hissSrc.start(now, Math.random() * 0.7, 0.76);

      // Soft pneumatic body-settle whoosh underneath
      const lowSrc = ctx.createBufferSource();
      lowSrc.buffer = this.pinkNoiseBuf;
      const lowFilter = ctx.createBiquadFilter();
      lowFilter.type = 'lowpass';
      lowFilter.frequency.setValueAtTime(720, now);
      lowFilter.frequency.exponentialRampToValueAtTime(220, now + 0.55);
      const lowGain = ctx.createGain();
      lowGain.gain.setValueAtTime(0.001, now);
      lowGain.gain.linearRampToValueAtTime(0.18, now + 0.04);
      lowGain.gain.exponentialRampToValueAtTime(0.001, now + 0.58);

      lowSrc.connect(lowFilter);
      lowFilter.connect(lowGain);
      lowGain.connect(this.sfxGain);
      lowSrc.start(now, Math.random() * 0.8, 0.62);
    } else {
      // Pressurized intake lift fill + brief electric air-tank compressor hum
      const fillSrc = ctx.createBufferSource();
      fillSrc.buffer = this.whiteNoiseBuf;
      const fillFilter = ctx.createBiquadFilter();
      fillFilter.type = 'bandpass';
      fillFilter.frequency.setValueAtTime(1500, now);
      fillFilter.frequency.exponentialRampToValueAtTime(3400, now + 0.42);
      fillFilter.Q.value = 2.2;

      const fillGain = ctx.createGain();
      fillGain.gain.setValueAtTime(0.001, now);
      fillGain.gain.linearRampToValueAtTime(0.14, now + 0.05);
      fillGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.46);

      fillSrc.connect(fillFilter);
      fillFilter.connect(fillGain);
      fillGain.connect(this.sfxGain);
      fillSrc.start(now, Math.random() * 0.6, 0.5);

      const compOsc = ctx.createOscillator();
      compOsc.type = 'sawtooth';
      compOsc.frequency.setValueAtTime(132, now);
      compOsc.frequency.linearRampToValueAtTime(154, now + 0.48);
      const compFilter = ctx.createBiquadFilter();
      compFilter.type = 'lowpass';
      compFilter.frequency.value = 420;
      const compGain = ctx.createGain();
      compGain.gain.setValueAtTime(0.001, now);
      compGain.gain.linearRampToValueAtTime(0.075, now + 0.05);
      compGain.gain.exponentialRampToValueAtTime(0.001, now + 0.52);

      compOsc.connect(compFilter);
      compFilter.connect(compGain);
      compGain.connect(this.sfxGain);
      compOsc.start(now);
      compOsc.stop(now + 0.55);
    }
  }

  /**
   * Authentic off-throttle twin-turbo blow-off valve / compressor surge flutter ("stututu"),
   * scaled dynamically by boostPsi!
   */
  public triggerBlowOffValve(boostPsi = 18) {
    if (
      !this.profile.hasTurbo ||
      !this.ctx ||
      !this.compressor ||
      !this.whiteNoiseBuf ||
      this.muted ||
      !this.active
    ) {
      return;
    }

    // Prevent double-triggering if update() detects off-throttle lift on the same frame
    this.bovCooldown = 0.45;
    this.peakBoostBeforeLift = 0;

    const ctx = this.ctx;
    const now = ctx.currentTime;
    const boostNorm = Math.max(0.22, Math.min(1.15, boostPsi / 22));
    const pulseCount = boostPsi > 15 ? 5 : boostPsi > 9 ? 4 : 3;

    // 1. Initial crisp BOV release hiss
    const hissSrc = ctx.createBufferSource();
    hissSrc.buffer = this.whiteNoiseBuf;
    const hissFilter = ctx.createBiquadFilter();
    hissFilter.type = 'bandpass';
    hissFilter.frequency.setValueAtTime(4200 + boostNorm * 1400, now);
    hissFilter.frequency.exponentialRampToValueAtTime(1650, now + 0.16);
    hissFilter.Q.value = 3.2;

    const hissGain = ctx.createGain();
    hissGain.gain.setValueAtTime(0.001, now);
    hissGain.gain.linearRampToValueAtTime(0.11 * boostNorm, now + 0.012);
    hissGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.18);

    hissSrc.connect(hissFilter);
    hissFilter.connect(hissGain);
    hissGain.connect(this.compressor);
    hissSrc.start(now, Math.random() * 0.8, 0.20);

    // 2. Rhythmic decaying compressor surge flutter ("stu-tu-tu-tu-tu")
    const flutterSrc = ctx.createBufferSource();
    flutterSrc.buffer = this.whiteNoiseBuf;

    const flutterFilter = ctx.createBiquadFilter();
    flutterFilter.type = 'bandpass';
    flutterFilter.Q.value = 4.6;
    flutterFilter.frequency.setValueAtTime(2950 + boostNorm * 900, now + 0.02);

    const flutterGain = ctx.createGain();
    flutterGain.gain.setValueAtTime(0.0005, now);

    let cursor = now + 0.022;
    let step = 0.056; // ~18 Hz initial flutter slowing organically to ~11.5 Hz
    for (let i = 0; i < pulseCount; i++) {
      const decay = Math.pow(0.68, i);
      const peakAmp = 0.165 * boostNorm * decay;
      const pitchHz = Math.max(1050, (2850 + boostNorm * 820) * Math.pow(0.84, i));

      flutterFilter.frequency.setTargetAtTime(pitchHz, cursor, 0.014);
      flutterGain.gain.setValueAtTime(0.001, cursor);
      flutterGain.gain.linearRampToValueAtTime(peakAmp, cursor + step * 0.26);
      flutterGain.gain.exponentialRampToValueAtTime(0.001, cursor + step * 0.92);

      cursor += step;
      step *= 1.15;
    }

    flutterSrc.connect(flutterFilter);
    flutterFilter.connect(flutterGain);
    flutterGain.connect(this.compressor);
    flutterSrc.start(now, Math.random() * 0.6, cursor - now + 0.06);
  }

  /**
   * Triggers a brief ignition-cut GR6 DCT upshift "brap" or crisp downshift rev-match bark.
   */
  public triggerDctShift(direction: 'up' | 'down', rpm: number, boostPsi: number) {
    if (!this.ctx || !this.compressor || !this.ignitionCutGain || this.muted || !this.active) return;

    const ctx = this.ctx;
    const now = ctx.currentTime;
    const loadScale = Math.max(0.35, Math.min(1.15, (rpm - 2200) / 5200));

    if (direction === 'up') {
      // 1. Crisp 55ms ignition-cut torque-drop dip (protected from update() override via shiftCutTimer)
      this.shiftCutTimer = 0.088;
      const ig = this.ignitionCutGain.gain;
      ig.cancelScheduledValues(now);
      ig.setValueAtTime(1.0, now);
      ig.linearRampToValueAtTime(0.16, now + 0.014);
      ig.setValueAtTime(0.16, now + 0.052);
      ig.linearRampToValueAtTime(1.0, now + 0.082);

      // 2. Iconic GT-R dual-clutch exhaust "BRAP!" (low-mid bark burst)
      if (this.pinkNoiseBuf) {
        const brapSrc = ctx.createBufferSource();
        brapSrc.buffer = this.pinkNoiseBuf;

        const brapFilter = ctx.createBiquadFilter();
        brapFilter.type = 'bandpass';
        brapFilter.frequency.setValueAtTime(240 + loadScale * 170, now);
        brapFilter.frequency.exponentialRampToValueAtTime(115, now + 0.085);
        brapFilter.Q.value = 2.4;

        const brapGain = ctx.createGain();
        brapGain.gain.setValueAtTime(0.001, now);
        brapGain.gain.linearRampToValueAtTime(0.38 * loadScale, now + 0.01);
        brapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);

        brapSrc.connect(brapFilter);
        brapFilter.connect(brapGain);
        brapGain.connect(this.compressor);
        brapSrc.start(now, Math.random() * 0.9, 0.11);
      }

      // 3. Punchy titanium pop + boost-scaled BOV flutter on hard upshifts
      if (rpm > 5200) {
        this.triggerExhaustPop(0.65 * loadScale, 1);
      }
      if (boostPsi > 6.5) {
        this.triggerBlowOffValve(boostPsi * 0.85);
      }
    } else {
      // Downshift rev-match exhaust bark + overrun crackle
      this.triggerExhaustPop(0.55 * loadScale, 2, 0.07);
    }
  }

  /**
   * Synthesizes crisp, organic titanium exhaust backfire / overrun crackle pops.
   */
  public triggerExhaustPop(intensity = 0.8, count = 1, spacingSec = 0.082) {
    if (
      !this.ctx ||
      !this.compressor ||
      !this.whiteNoiseBuf ||
      !this.pinkNoiseBuf ||
      this.muted ||
      !this.active
    ) {
      return;
    }

    const ctx = this.ctx;
    const baseNow = ctx.currentTime;
    const clampedInt = Math.max(0.2, Math.min(1.15, intensity));

    for (let i = 0; i < count; i++) {
      const jitter = i === 0 ? 0 : (Math.random() - 0.35) * 0.032;
      const t = baseNow + i * spacingSec + Math.max(0, jitter);
      const popScale = clampedInt * Math.pow(0.84, i) * (0.82 + Math.random() * 0.34);

      // Mid-frequency metallic exhaust crack
      const crackSrc = ctx.createBufferSource();
      crackSrc.buffer = this.whiteNoiseBuf;

      const crackFilter = ctx.createBiquadFilter();
      crackFilter.type = 'bandpass';
      crackFilter.frequency.setValueAtTime(420 + Math.random() * 520, t);
      crackFilter.frequency.exponentialRampToValueAtTime(180 + Math.random() * 110, t + 0.055);
      crackFilter.Q.value = 1.9 + Math.random() * 1.1;

      const crackGain = ctx.createGain();
      crackGain.gain.setValueAtTime(0.001, t);
      crackGain.gain.linearRampToValueAtTime(0.32 * popScale, t + 0.004);
      crackGain.gain.exponentialRampToValueAtTime(0.001, t + 0.068);

      crackSrc.connect(crackFilter);
      crackFilter.connect(crackGain);
      crackGain.connect(this.compressor);
      crackSrc.start(t, Math.random() * 0.9, 0.08);

      // Deep chest-thump exhaust cavity boom
      const boomOsc = ctx.createOscillator();
      boomOsc.type = 'sine';
      boomOsc.frequency.setValueAtTime(125 + Math.random() * 35, t);
      boomOsc.frequency.exponentialRampToValueAtTime(44, t + 0.062);

      const boomGain = ctx.createGain();
      boomGain.gain.setValueAtTime(0.001, t);
      boomGain.gain.linearRampToValueAtTime(0.22 * popScale, t + 0.005);
      boomGain.gain.exponentialRampToValueAtTime(0.001, t + 0.072);

      boomOsc.connect(boomGain);
      boomGain.connect(this.compressor);
      boomOsc.start(t);
      boomOsc.stop(t + 0.078);
    }
  }

  /**
   * Dedicated showroom "Rev Engine" lift-off sequence: compressor flutter + gentle overrun crackle cascade.
   */
  public triggerShowroomRevDecel(boostPsi = 22) {
    this.triggerBlowOffValve(boostPsi);
    this.triggerExhaustPop(0.72, 4, 0.095);
  }

  /**
   * Low-frequency physical tire/chassis thump pulse when striking serrated kerbs or landing from bumps.
   */
  public triggerSuspensionThump(intensity: number, isKerb = false) {
    if (!this.ctx || !this.compressor || !this.pinkNoiseBuf || this.muted || !this.active) return;

    if (isKerb) {
      if (this.kerbThumpCooldown > 0) return;
      this.kerbThumpCooldown = 0.052;
    } else {
      if (this.bumpThumpCooldown > 0) return;
      this.bumpThumpCooldown = 0.11;
    }

    const ctx = this.ctx;
    const now = ctx.currentTime;
    const amp = Math.max(0.15, Math.min(1.0, intensity));

    // Pitch-swept tire/suspension sub-thud
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    const startHz = isKerb ? 112 + Math.random() * 18 : 92 + Math.random() * 14;
    const endHz = isKerb ? 44 : 34;
    const dur = isKerb ? 0.068 : 0.115;

    osc.frequency.setValueAtTime(startHz, now);
    osc.frequency.exponentialRampToValueAtTime(endHz, now + dur);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime((isKerb ? 0.24 : 0.34) * amp, now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);

    osc.connect(g);
    g.connect(this.compressor);
    osc.start(now);
    osc.stop(now + dur + 0.01);

    // Dull rubber/chassis impact transient
    const thudSrc = ctx.createBufferSource();
    thudSrc.buffer = this.pinkNoiseBuf;
    const thudFilter = ctx.createBiquadFilter();
    thudFilter.type = 'lowpass';
    thudFilter.frequency.value = isKerb ? 240 : 185;
    const thudGain = ctx.createGain();
    thudGain.gain.setValueAtTime(0.001, now);
    thudGain.gain.linearRampToValueAtTime((isKerb ? 0.16 : 0.22) * amp, now + 0.005);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + dur * 0.85);

    thudSrc.connect(thudFilter);
    thudFilter.connect(thudGain);
    thudGain.connect(this.compressor);
    thudSrc.start(now, Math.random() * 0.9, dur + 0.02);
  }

  /**
   * Continuous per-frame acoustic parameter update for all VR38DETT, turbo, wind, and surface layers.
   */
  public update(frame: EngineAudioFrame) {
    if (
      !this.ctx ||
      !this.active ||
      !this.oscBankA ||
      !this.oscBankB ||
      !this.oscHarmonic15 ||
      !this.oscHarmonic20 ||
      !this.oscSub
    ) {
      return;
    }

    const dt = Math.max(0.001, Math.min(0.05, frame.dt));
    const now = this.ctx.currentTime;
    const rpm = Math.max(750, Math.min(9600, frame.rpm));
    const throttle = Math.max(0, Math.min(1, frame.throttle));
    const boostPsi = this.profile.hasTurbo ? Math.max(0, frame.boostPsi) : 0;
    const speedKmh = Math.max(0, frame.speedKmh);
    const slip = Math.max(0, Math.min(1, frame.slipIntensity));

    this.bovCooldown = Math.max(0, this.bovCooldown - dt);
    this.shiftCutTimer = Math.max(0, this.shiftCutTimer - dt);
    this.kerbThumpCooldown = Math.max(0, this.kerbThumpCooldown - dt);
    this.bumpThumpCooldown = Math.max(0, this.bumpThumpCooldown - dt);

    const normRpm = Math.max(0, Math.min(1, (rpm - 900) / 7400));

    // =====================================================================
    // 1. MULTI-ENGINE FIRING-ORDER FREQUENCY, WAVESHAPER & DUAL FORMANTS
    // =====================================================================
    const firingHz = Math.max(36, rpm / this.profile.firingDivisor);
    this.oscBankA.frequency.setTargetAtTime(firingHz, now, 0.022);
    this.oscBankB.frequency.setTargetAtTime(firingHz * this.profile.bankDetuneRatio, now, 0.022);
    this.oscHarmonic15.frequency.setTargetAtTime(firingHz * 1.5, now, 0.022);
    this.oscHarmonic20.frequency.setTargetAtTime(firingHz * 2.0, now, 0.022);
    this.oscSub.frequency.setTargetAtTime(firingHz * 0.5, now, 0.025);

    // Subtle idle mechanical pulse fades smoothly as RPM climbs
    if (this.oscIdleLfo && this.idleLfoDepth) {
      this.oscIdleLfo.frequency.setTargetAtTime(8.5 + normRpm * 12, now, 0.04);
      const idleAmt = Math.max(0, 1 - normRpm * 3.5) * 0.055;
      this.idleLfoDepth.gain.setTargetAtTime(idleAmt, now, 0.05);
    }

    // Nonlinear WaveShaper saturation drive responds sharply to throttle load + RPM
    if (this.exhaustDriveGain) {
      const loadDrive = 0.52 + throttle * 1.25 + normRpm * 0.48;
      this.exhaustDriveGain.gain.setTargetAtTime(loadDrive, now, 0.032);
    }

    // Formant 1: Deep Bass Cabin Drone scaled to active vehicle profile
    if (this.cabinDroneFilter && this.cabinDroneGain) {
      const [droneMin, droneMax] = this.profile.cabinDroneHz;
      const droneFreq = droneMin + normRpm * (droneMax - droneMin) + throttle * 26;
      const droneGain = 0.22 + throttle * 0.14 + (1 - normRpm * 0.3) * 0.08;
      this.cabinDroneFilter.frequency.setTargetAtTime(droneFreq, now, 0.035);
      this.cabinDroneGain.gain.setTargetAtTime(droneGain, now, 0.04);
    }

    // Formant 2: Titanium Exhaust Pipe Resonance scaled to active vehicle profile
    if (this.titaniumPipeFilter && this.titaniumPipeGain) {
      const [pipeMin, pipeMax] = this.profile.titaniumPipeHz;
      const pipeFreq = pipeMin + normRpm * (pipeMax - pipeMin) + throttle * 280;
      const pipeQ = 2.6 + throttle * 1.2 + normRpm * 0.8;
      const pipeGain = 0.09 + throttle * 0.16 + normRpm * 0.14;
      this.titaniumPipeFilter.frequency.setTargetAtTime(pipeFreq, now, 0.03);
      this.titaniumPipeFilter.Q.setTargetAtTime(pipeQ, now, 0.04);
      this.titaniumPipeGain.gain.setTargetAtTime(pipeGain, now, 0.038);
    }

    // Warm Exhaust Lowpass Body
    if (this.exhaustBodyFilter && this.exhaustBodyGain) {
      const bodyCutoff = 230 + normRpm * 1450 + throttle * 640;
      const bodyGain = 0.14 + throttle * 0.12 + normRpm * 0.08;
      this.exhaustBodyFilter.frequency.setTargetAtTime(bodyCutoff, now, 0.035);
      this.exhaustBodyGain.gain.setTargetAtTime(bodyGain, now, 0.04);
    }

    if (this.subGain) {
      this.subGain.gain.setTargetAtTime(0.18 + throttle * 0.11 + normRpm * 0.04, now, 0.04);
    }

    // Rev-limiter crisp stutter modulation on ignition-cut gate (preserve active DCT shift cuts!)
    if (this.shiftCutTimer <= 0 && this.ignitionCutGain) {
      if (frame.isRevLimiting) {
        const cutGate = Math.sin(now * 115) > 0 ? 1.0 : 0.24;
        this.ignitionCutGain.gain.setTargetAtTime(cutGate, now, 0.008);
      } else {
        this.ignitionCutGain.gain.setTargetAtTime(1.0, now, 0.02);
      }
    }

    // =====================================================================
    // 2. AIR-INTAKE INDUCTION ROAR (OPENS ABOVE 4,000 RPM ON THROTTLE!)
    // =====================================================================
    if (this.intakeFilter && this.intakeGain) {
      const highRpmOpen = Math.max(0, Math.min(1, (rpm - 3800) / 3400));
      const intakeEnv = highRpmOpen * highRpmOpen * (0.25 + throttle * 0.75);
      const intakeFreq = 680 + highRpmOpen * 1380 + throttle * 260;
      this.intakeFilter.frequency.setTargetAtTime(intakeFreq, now, 0.035);
      this.intakeGain.gain.setTargetAtTime(intakeEnv * 0.21, now, 0.045);
    }

    // =====================================================================
    // 3. LAGGED TWIN-TURBO SPOOL + OFF-THROTTLE BOV FLUTTER (FORCED INDUCTION ONLY)
    // =====================================================================
    if (this.profile.hasTurbo) {
      const maxPsi = Math.max(10, this.profile.maxBoostPsi);
      const targetSpool = Math.max(
        0,
        Math.min(1, boostPsi / maxPsi + throttle * normRpm * 0.12)
      );
      const spoolRate = targetSpool > this.laggedSpool ? 3.4 : 2.6; // Realistic turbine inertia lag
      this.laggedSpool += (targetSpool - this.laggedSpool) * Math.min(1, dt * spoolRate);

      if (throttle > 0.45) {
        this.peakBoostBeforeLift = Math.max(this.peakBoostBeforeLift, boostPsi);
      }
      if (
        this.prevThrottle > 0.5 &&
        throttle < 0.16 &&
        this.peakBoostBeforeLift > 6.0 &&
        this.bovCooldown <= 0
      ) {
        this.triggerBlowOffValve(this.peakBoostBeforeLift);
        this.bovCooldown = 0.42;
        this.peakBoostBeforeLift = 0;
      } else if (throttle < 0.16) {
        this.peakBoostBeforeLift = Math.max(0, this.peakBoostBeforeLift - dt * 18);
      }
    } else {
      this.laggedSpool = 0;
      this.peakBoostBeforeLift = 0;
    }
    this.prevThrottle = throttle;

    if (this.oscTurboWhine && this.turboWhineGain && this.turboHissFilter && this.turboHissGain) {
      const s = this.laggedSpool;
      this.oscTurboWhine.frequency.setTargetAtTime(1780 + s * 3450, now, 0.045);
      this.turboWhineGain.gain.setTargetAtTime(s * s * 0.026, now, 0.05);

      this.turboHissFilter.frequency.setTargetAtTime(2900 + s * 3100, now, 0.045);
      this.turboHissGain.gain.setTargetAtTime(s * 0.068 * (0.3 + throttle * 0.7), now, 0.05);
    }

    // =====================================================================
    // 4. HIGH-SPEED WIND RUSH (> 140 KM/H) + SURFACE SLIP (SQUEAL VS SNOW)
    // =====================================================================
    if (this.windFilter && this.windGain) {
      const windNorm = Math.max(0, Math.min(1, (speedKmh - 140) / 195));
      const windLevel = windNorm * windNorm * 0.16;
      this.windFilter.frequency.setTargetAtTime(340 + windNorm * 680, now, 0.08);
      this.windGain.gain.setTargetAtTime(windLevel, now, 0.08);
    }

    const isSnow = frame.surfaceType === 'snow';
    const isWet = frame.surfaceType === 'wet';

    if (this.squealFilterPrimary && this.squealFilterUpper && this.squealGain) {
      const asphaltSlip = isSnow ? 0 : slip;
      const speedMod = Math.min(1, speedKmh / 180);
      // Wet asphalt lowers squeal Q slightly & shifts pitch down into damped wet-scrub hiss
      const pitchBase = (isWet ? 860 : 1040) + speedMod * 360 + asphaltSlip * 290;
      this.squealFilterPrimary.frequency.setTargetAtTime(pitchBase, now, 0.04);
      this.squealFilterPrimary.Q.setTargetAtTime(isWet ? 4.2 : 8.2, now, 0.05);
      this.squealFilterUpper.frequency.setTargetAtTime(pitchBase * 1.88, now, 0.04);
      this.squealGain.gain.setTargetAtTime(
        asphaltSlip * (isWet ? 0.072 : 0.105),
        now,
        0.045
      );
    }

    if (
      this.snowLowFilter &&
      this.snowHighFilter &&
      this.snowGain &&
      this.snowModOsc &&
      this.snowModDepth
    ) {
      if (isSnow && speedKmh > 6) {
        const rollFactor = Math.min(1, (speedKmh - 6) / 115);
        const snowLevel = (0.045 * rollFactor + slip * 0.115) * Math.min(1, speedKmh / 22);
        this.snowLowFilter.frequency.setTargetAtTime(290 + rollFactor * 240, now, 0.05);
        this.snowHighFilter.frequency.setTargetAtTime(1650 + rollFactor * 1100 + slip * 650, now, 0.05);
        this.snowGain.gain.setTargetAtTime(snowLevel, now, 0.05);
        this.snowModOsc.frequency.setTargetAtTime(18 + rollFactor * 34, now, 0.05);
        this.snowModDepth.gain.setTargetAtTime(snowLevel * 0.34, now, 0.05);
      } else {
        this.snowGain.gain.setTargetAtTime(0, now, 0.06);
        this.snowModDepth.gain.setTargetAtTime(0, now, 0.06);
      }
    }
  }

  public dispose() {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
      this.active = false;
    }
  }
}
