import { rgba, clamp } from './themes.js';

// Generative audio scene. A small step sequencer (kick, hats, bass, arp)
// synthesized with WebAudio — no audio files. The analyser FFT drives a
// radial visual; bass energy scales the core, highs sparkle on the rim.
const SCALE = [0, 3, 5, 7, 10, 12, 15]; // minor pentatonic-ish, semitones
const ROOT = 110; // A2

export class AudioScene {
  constructor(state) {
    this.state = state;
    this.ctx = null;
    this.playing = false;
    this.step = 0;
    this.nextStepTime = 0;
    this.timer = null;
    this.time = 0;
    this.bassEnergy = 0;
  }

  resize(w, h) {
    this.w = w;
    this.h = h;
  }

  ensureContext() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;

    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 2048;
    this.analyser.smoothingTimeConstant = 0.82;
    this.freq = new Uint8Array(this.analyser.frequencyBinCount);
    this.wave = new Uint8Array(this.analyser.fftSize);

    // A short feedback delay gives the arp some space.
    this.delay = this.ctx.createDelay(1);
    this.delay.delayTime.value = 0.375;
    const feedback = this.ctx.createGain();
    feedback.gain.value = 0.34;
    const wet = this.ctx.createGain();
    wet.gain.value = 0.25;
    this.delay.connect(feedback).connect(this.delay);
    this.delay.connect(wet).connect(this.master);

    this.master.connect(this.analyser);
    this.analyser.connect(this.ctx.destination);
  }

  async toggle() {
    this.ensureContext();
    if (this.ctx.state === 'suspended') await this.ctx.resume();
    this.playing = !this.playing;
    if (this.playing) {
      this.step = 0;
      this.nextStepTime = this.ctx.currentTime + 0.06;
      this.timer = setInterval(() => this.schedule(), 25);
    } else {
      clearInterval(this.timer);
      this.timer = null;
    }
    return this.playing;
  }

  schedule() {
    const bpm = 112;
    const stepDur = 60 / bpm / 2; // eighth notes
    while (this.nextStepTime < this.ctx.currentTime + 0.12) {
      this.playStep(this.step, this.nextStepTime);
      this.nextStepTime += stepDur;
      this.step = (this.step + 1) % 64;
    }
  }

  noteFreq(semitones, octave = 0) {
    return ROOT * Math.pow(2, semitones / 12 + octave);
  }

  kick(t) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.frequency.setValueAtTime(150, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    gain.gain.setValueAtTime(0.9, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    osc.connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.26);
  }

  hat(t, open) {
    const dur = open ? 0.18 : 0.045;
    const buffer = this.ctx.createBuffer(1, this.ctx.sampleRate * dur, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 7500;
    const gain = this.ctx.createGain();
    gain.gain.value = open ? 0.16 : 0.11;
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t);
  }

  tone(t, freq, dur, type, volume, toDelay) {
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2400, t);
    filter.frequency.exponentialRampToValueAtTime(500, t + dur);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(volume, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(filter).connect(gain);
    gain.connect(this.master);
    if (toDelay) gain.connect(this.delay);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  playStep(step, t) {
    const bar = Math.floor(step / 16);
    const s = step % 16;
    if (s % 4 === 0) this.kick(t);
    if (s % 4 === 2) this.hat(t, false);
    if (s === 14) this.hat(t, true);

    // Bass follows a slow chord walk: Am - F - C - G roots.
    const roots = [0, -4, 3, -2];
    if (s % 2 === 0) {
      const semi = roots[bar] + (s === 10 ? 7 : 0);
      this.tone(t, this.noteFreq(semi, 0), 0.22, 'sawtooth', 0.16, false);
    }

    // Arp picks from the scale with a seeded-feeling pattern.
    const pattern = [0, 2, 4, 3, 5, 4, 2, 1, 0, 2, 4, 6, 5, 4, 3, 2];
    if (s % 2 === 1 || s === 0) {
      const idx = pattern[s];
      const semi = roots[bar] + SCALE[idx % SCALE.length];
      this.tone(t, this.noteFreq(semi, 2), 0.3, 'triangle', 0.14, true);
    }
  }

  draw(ctx, dt) {
    const { theme, intensity, speed, pointer } = this.state;
    this.time += dt * speed;
    const [r, g, b] = theme.bg;
    ctx.fillStyle = `rgba(${r},${g},${b},0.32)`;
    ctx.fillRect(0, 0, this.w, this.h);

    const cx = this.w / 2;
    const cy = this.h / 2;
    const baseR = Math.min(this.w, this.h) * 0.21;

    let levels = null;
    if (this.ctx && this.playing) {
      this.analyser.getByteFrequencyData(this.freq);
      this.analyser.getByteTimeDomainData(this.wave);
      levels = this.freq;
      let bass = 0;
      for (let i = 1; i < 12; i++) bass += this.freq[i];
      this.bassEnergy += (bass / 11 / 255 - this.bassEnergy) * 0.25;
    } else {
      this.bassEnergy *= 0.96;
    }

    const pulse = 1 + this.bassEnergy * (0.25 + intensity * 0.55);
    const radius = baseR * pulse;

    // Core glow.
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius * 2.1);
    grad.addColorStop(0, rgba(theme.colors[0], 0.32 + this.bassEnergy * 0.3));
    grad.addColorStop(0.55, rgba(theme.colors[1], 0.1));
    grad.addColorStop(1, rgba(theme.colors[1], 0));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 2.1, 0, Math.PI * 2);
    ctx.fill();

    // Radial FFT bars.
    const bars = 128;
    ctx.lineCap = 'round';
    for (let i = 0; i < bars; i++) {
      const angle = (i / bars) * Math.PI * 2 + this.time * 0.05;
      let v;
      if (levels) {
        const bin = Math.floor(Math.pow(i / bars, 1.6) * levels.length * 0.72) + 2;
        v = levels[bin] / 255;
      } else {
        v = 0.12 + 0.1 * Math.sin(this.time * 1.4 + i * 0.35);
      }
      const len = 6 + v * baseR * (0.7 + intensity * 0.9);
      const color = theme.colors[i % theme.colors.length];
      ctx.strokeStyle = rgba(color, 0.25 + v * 0.75);
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius);
      ctx.lineTo(cx + Math.cos(angle) * (radius + len), cy + Math.sin(angle) * (radius + len));
      ctx.stroke();
    }

    // Waveform ring.
    ctx.beginPath();
    const points = 180;
    for (let i = 0; i <= points; i++) {
      const angle = (i / points) * Math.PI * 2;
      let offset = 0;
      if (this.ctx && this.playing) {
        const sample = this.wave[Math.floor((i / points) * this.wave.length)] / 255 - 0.5;
        offset = sample * baseR * 0.55;
      } else {
        offset = Math.sin(angle * 5 + this.time * 2) * 4;
      }
      const rr = radius * 0.82 + offset;
      const x = cx + Math.cos(angle) * rr;
      const y = cy + Math.sin(angle) * rr;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.strokeStyle = rgba(theme.colors[2], 0.75);
    ctx.lineWidth = 1.6;
    ctx.stroke();

    if (!this.playing) {
      ctx.fillStyle = 'rgba(242,240,234,0.65)';
      ctx.font = '500 13px "Avenir Next", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('press play — the beat is generated live, no audio files', cx, cy + radius + baseR * 0.95);
    }

    if (pointer.active && this.master) {
      // Pointer height acts as a live volume fader while playing.
      const target = clamp(1 - pointer.y / this.h, 0.05, 0.9);
      this.master.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
    }
  }
}
