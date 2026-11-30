// ============================================================================
// ODYSSEY v2 — PROCEDURAL SPATIAL SOUNDSCAPE ENGINE (Web Audio API)
// ============================================================================

export class SpaceAudioEngine {
  constructor() {
    this.ctx = null;
    this.enabled = false;
    this.master = null;
    this.droneGain = null;
    this.droneOsc1 = null;
    this.droneOsc2 = null;
    this.droneOsc3 = null;
    this.droneFilter = null;
    this.rumbleGain = null;
    this.rumbleFilter = null;
    this.shimmerGain = null;
    this.shimmerOsc = null;
    this.currentRoot = 65.41; // C2
  }

  init() {
    if (this.ctx) return;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    this.ctx = ctx;

    this.master = ctx.createGain();
    this.master.gain.value = 0.0;
    this.master.connect(ctx.destination);

    // 1. Warm harmonic space pad (root + fifth + gentle octave shimmer)
    this.droneFilter = ctx.createBiquadFilter();
    this.droneFilter.type = 'lowpass';
    this.droneFilter.frequency.value = 260;
    this.droneFilter.Q.value = 1.4;

    this.droneGain = ctx.createGain();
    this.droneGain.gain.value = 0.14;
    this.droneFilter.connect(this.droneGain);
    this.droneGain.connect(this.master);

    this.droneOsc1 = ctx.createOscillator();
    this.droneOsc2 = ctx.createOscillator();
    this.droneOsc3 = ctx.createOscillator();
    this.droneOsc1.type = 'sine';
    this.droneOsc2.type = 'triangle';
    this.droneOsc3.type = 'sine';
    this.droneOsc1.frequency.value = this.currentRoot;
    this.droneOsc2.frequency.value = this.currentRoot * 1.498; // fifth
    this.droneOsc3.frequency.value = this.currentRoot * 2.004; // detuned octave

    const g1 = ctx.createGain(); g1.gain.value = 0.55;
    const g2 = ctx.createGain(); g2.gain.value = 0.24;
    const g3 = ctx.createGain(); g3.gain.value = 0.18;
    this.droneOsc1.connect(g1).connect(this.droneFilter);
    this.droneOsc2.connect(g2).connect(this.droneFilter);
    this.droneOsc3.connect(g3).connect(this.droneFilter);

    // Slow breathing LFO on filter cutoff
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.08;
    lfoGain.gain.value = 70;
    lfo.connect(lfoGain).connect(this.droneFilter.frequency);
    lfo.start();

    this.droneOsc1.start();
    this.droneOsc2.start();
    this.droneOsc3.start();

    // 2. Soft brown-noise cabin / thruster / plasma texture
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const dat = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      last = (last + 0.035 * (Math.random() * 2 - 1)) / 1.035;
      dat[i] = last;
    }
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = buf;
    noiseSrc.loop = true;

    this.rumbleFilter = ctx.createBiquadFilter();
    this.rumbleFilter.type = 'lowpass';
    this.rumbleFilter.frequency.value = 110;
    this.rumbleGain = ctx.createGain();
    this.rumbleGain.gain.value = 0.05;
    noiseSrc.connect(this.rumbleFilter).connect(this.rumbleGain).connect(this.master);
    noiseSrc.start();

    // 3. Subtle Voyager-like crystalline shimmer for outer planets / deep space
    this.shimmerOsc = ctx.createOscillator();
    this.shimmerOsc.type = 'sine';
    this.shimmerOsc.frequency.value = 523.25;
    this.shimmerGain = ctx.createGain();
    this.shimmerGain.gain.value = 0.0;
    this.shimmerOsc.connect(this.shimmerGain).connect(this.master);
    this.shimmerOsc.start();
  }

  toggle() {
    this.init();
    if (!this.ctx) return false;
    if (this.ctx.state === 'suspended') this.ctx.resume();
    this.enabled = !this.enabled;
    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(this.enabled ? 0.55 : 0.0, now, 0.35);
    if (this.enabled) this.playUiClick(640);
    return this.enabled;
  }

  playUiClick(freq = 540) {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.65, now + 0.06);
    g.gain.setValueAtTime(0.06, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
    osc.connect(g).connect(this.master);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  playShutterWhoosh() {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.65);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.09, now + 0.18);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.85);
    osc.connect(g).connect(this.master);
    osc.start(now);
    osc.stop(now + 0.9);
  }

  update({ mode, destId, progress, playing, cosmicExp, specialActive }) {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;

    // Pick harmonic root frequency by destination / scale
    let targetRoot = 65.41; // C2 serene orbit
    let targetShimmer = 0.0;
    let targetRumble = 0.04;
    let targetCutoff = 260;

    if (mode === 'scale') {
      const t = Math.max(0, Math.min(1, (cosmicExp - 4.1) / 19.8));
      targetRoot = 65.41 + t * 32.6; // rises ethereally across cosmic scale
      targetShimmer = 0.018 * Math.sin(t * Math.PI);
      targetCutoff = 220 + t * 260;
      targetRumble = 0.03 + t * 0.04;
    } else if (mode === 'solar') {
      targetRoot = 73.42; // D2 observatory
      targetShimmer = 0.012;
      targetCutoff = 310;
      targetRumble = 0.025;
    } else {
      if (destId === 'sgra') {
        targetRoot = specialActive ? 36.71 : 43.65; // deep gravitational D1/F1
        targetRumble = 0.14;
        targetCutoff = 180;
      } else if (destId === 'sun') {
        targetRoot = 55.0; // A1 solar rumble
        targetRumble = 0.12;
        targetCutoff = 230;
      } else if (destId === 'saturn' || destId === 'jupiter' || destId === 'uranus' || destId === 'neptune') {
        targetRoot = 58.27; // Bb1 outer giants
        targetShimmer = 0.022;
        targetCutoff = 320;
      } else if (destId === 'orion' || destId === 'pillars' || destId === 'andromeda' || destId === 'cosmicweb') {
        targetRoot = 82.41; // E2 deep space
        targetShimmer = 0.025;
        targetCutoff = 380;
      }
      if (playing && progress > 0.02 && progress < 0.94) {
        targetRumble += 0.08;
        targetCutoff += 140;
      }
    }

    this.droneOsc1.frequency.setTargetAtTime(targetRoot, now, 0.6);
    this.droneOsc2.frequency.setTargetAtTime(targetRoot * 1.498, now, 0.6);
    this.droneOsc3.frequency.setTargetAtTime(targetRoot * 2.004, now, 0.6);
    this.droneFilter.frequency.setTargetAtTime(targetCutoff, now, 0.5);
    this.rumbleGain.gain.setTargetAtTime(targetRumble, now, 0.35);
    this.rumbleFilter.frequency.setTargetAtTime(95 + targetRumble * 420, now, 0.35);
    this.shimmerGain.gain.setTargetAtTime(targetShimmer, now, 0.6);
    this.shimmerOsc.frequency.setTargetAtTime(targetRoot * 6.0, now, 0.8);
  }
}
