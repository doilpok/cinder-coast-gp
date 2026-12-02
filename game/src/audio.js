// Cinder Coast GP — synthesised sound, no audio files.
// Engine: two detuned oscillators whose pitch follows speed.
// Skid: looped noise through a band-pass filter while sliding.
// Everything starts on the first user gesture; M toggles mute.

export class GameAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc1 = null;
    this.engineOsc2 = null;
    this.engineGain = null;
    this.skidGain = null;
    this.skidSource = null;
    this.started = false;
  }

  // Call from a keydown / click handler — browsers require a gesture.
  ensure() {
    if (this.started) {
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      this.ctx = new AudioContext();
      const master = this.ctx.createGain();
      master.gain.value = this.muted ? 0 : 0.5;
      master.connect(this.ctx.destination);
      this.master = master;

      // Engine: sawtooth + square an octave-ish apart.
      this.engineOsc1 = this.ctx.createOscillator();
      this.engineOsc1.type = 'sawtooth';
      this.engineOsc2 = this.ctx.createOscillator();
      this.engineOsc2.type = 'square';
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      const engineFilter = this.ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 900;
      this.engineOsc1.connect(engineFilter);
      this.engineOsc2.connect(engineFilter);
      engineFilter.connect(this.engineGain);
      this.engineGain.connect(master);
      this.engineOsc1.start();
      this.engineOsc2.start();

      // Skid: white noise through a band-pass.
      const len = this.ctx.sampleRate * 1;
      const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.skidSource = this.ctx.createBufferSource();
      this.skidSource.buffer = buffer;
      this.skidSource.loop = true;
      const skidFilter = this.ctx.createBiquadFilter();
      skidFilter.type = 'bandpass';
      skidFilter.frequency.value = 1100;
      skidFilter.Q.value = 0.8;
      this.skidGain = this.ctx.createGain();
      this.skidGain.gain.value = 0;
      this.skidSource.connect(skidFilter);
      skidFilter.connect(this.skidGain);
      this.skidGain.connect(master);
      this.skidSource.start();

      this.started = true;
    } catch {
      // Audio is decoration: a failure here must never stop the game.
      this.ctx = null;
    }
  }

  // Per-frame update: speed in px/s, drifting flag, racing flag.
  update(speed, drifting, racing) {
    if (!this.ctx || !this.started) return;
    const t = this.ctx.currentTime;
    const norm = Math.min(1, Math.abs(speed) / 540);
    const freq = 55 + norm * 165 + (drifting ? 12 : 0);
    this.engineOsc1.frequency.setTargetAtTime(freq, t, 0.05);
    this.engineOsc2.frequency.setTargetAtTime(freq * 1.5 + 4, t, 0.05);
    this.engineGain.gain.setTargetAtTime(racing ? 0.05 + norm * 0.075 : 0, t, 0.08);
    this.skidGain.gain.setTargetAtTime(drifting && racing ? 0.12 : 0, t, 0.05);
  }

  // Short beep for the countdown lights / green light.
  beep(high) {
    if (!this.ctx || !this.started || this.muted) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = high ? 880 : 440;
    gain.gain.setValueAtTime(0.18, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.28);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.3);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }
}
