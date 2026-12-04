// Astral Chart — sounds, all synthesised with WebAudio. No audio files:
// every bleep is an oscillator shaped in code, so the game stays file-light
// and fully offline.

export function createAudio() {
  const audio = {
    context: null,
    muted: false,
    thrustOsc: null,
    thrustGain: null,
    enabled: false,
  };

  function ensureContext() {
    if (audio.context) return audio.context;
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    audio.context = new Ctor();
    return audio.context;
  }

  // Call from a user gesture (the Launch button) so the browser allows sound.
  audio.unlock = function unlock() {
    const ctx = ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume();
    audio.enabled = true;
  };

  audio.toggleMute = function toggleMute() {
    audio.muted = !audio.muted;
    if (audio.thrustGain) audio.thrustGain.gain.value = 0;
    return audio.muted;
  };

  function tone(freq, duration, type, volume, slideTo) {
    if (!audio.enabled || audio.muted) return;
    const ctx = ensureContext();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + duration);
    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(volume, ctx.currentTime + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration + 0.05);
  }

  audio.blip = function blip() {
    tone(660, 0.08, 'square', 0.05);
  };

  audio.scanPing = function scanPing() {
    tone(880, 0.35, 'sine', 0.09, 1320);
  };

  audio.discovery = function discovery() {
    tone(523, 0.14, 'triangle', 0.1);
    setTimeout(() => tone(659, 0.14, 'triangle', 0.1), 110);
    setTimeout(() => tone(784, 0.3, 'triangle', 0.12), 220);
  };

  audio.dock = function dock() {
    tone(392, 0.18, 'triangle', 0.1);
    setTimeout(() => tone(523, 0.32, 'triangle', 0.1), 150);
  };

  audio.alarm = function alarm() {
    tone(220, 0.22, 'sawtooth', 0.07, 180);
  };

  audio.thud = function thud() {
    tone(90, 0.18, 'sine', 0.16, 55);
  };

  audio.win = function win() {
    [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'triangle', 0.11), i * 140));
  };

  audio.lose = function lose() {
    [330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'sawtooth', 0.06), i * 180));
  };

  // A low engine hum that follows the thrust state, started lazily.
  audio.setThrust = function setThrust(on) {
    if (!audio.enabled || audio.muted) {
      if (audio.thrustGain) audio.thrustGain.gain.value = 0;
      return;
    }
    const ctx = ensureContext();
    if (!ctx) return;
    if (!audio.thrustOsc) {
      audio.thrustOsc = ctx.createOscillator();
      audio.thrustOsc.type = 'sawtooth';
      audio.thrustOsc.frequency.value = 52;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 220;
      audio.thrustGain = ctx.createGain();
      audio.thrustGain.gain.value = 0;
      audio.thrustOsc.connect(filter);
      filter.connect(audio.thrustGain);
      audio.thrustGain.connect(ctx.destination);
      audio.thrustOsc.start();
    }
    const target = on ? 0.045 : 0;
    audio.thrustGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
  };

  return audio;
}
