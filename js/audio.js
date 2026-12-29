const MUSIC_NOTES = [261.63, 329.63, 392, 523.25, 392, 329.63, 440, 392];

export class AudioEngine {
  constructor() {
    this.contextFactory = window.AudioContext || window.webkitAudioContext;
    this.available = typeof this.contextFactory === "function";
    this.context = null;
    this.masterGain = null;
    this.effectsGain = null;
    this.musicGain = null;
    this.effectsEnabled = true;
    this.musicEnabled = false;
    this.paused = false;
    this.musicInterval = 0;
    this.musicStep = 0;
  }

  unlock() {
    if (!this.available) return Promise.reject(new Error("Web Audio is not supported."));
    if (!this.context) {
      this.context = new this.contextFactory();
      this.masterGain = this.context.createGain();
      this.effectsGain = this.context.createGain();
      this.musicGain = this.context.createGain();
      this.masterGain.gain.value = 0.62;
      this.effectsGain.gain.value = 0.78;
      this.musicGain.gain.value = 0;
      this.effectsGain.connect(this.masterGain);
      this.musicGain.connect(this.masterGain);
      this.masterGain.connect(this.context.destination);
    }

    if (this.context.state === "running") return Promise.resolve();
    if (this.context.state === "closed") {
      return Promise.reject(new Error("The audio context is closed."));
    }
    return this.context.resume();
  }

  setEffectsEnabled(enabled) {
    this.effectsEnabled = enabled;
    if (this.context && this.effectsGain) {
      this.effectsGain.gain.setTargetAtTime(
        enabled ? 0.78 : 0,
        this.context.currentTime,
        0.025
      );
    }
  }

  setMusicEnabled(enabled) {
    this.musicEnabled = enabled;
    if (!enabled) {
      this.stopMusic();
      return Promise.resolve();
    }

    return this.unlock().then(() => this.startMusic());
  }

  setPaused(paused) {
    this.paused = paused;
    if (paused || !this.musicEnabled) {
      this.stopMusic();
      return Promise.resolve();
    }

    return this.unlock().then(() => this.startMusic());
  }

  play(name) {
    if (!this.effectsEnabled || !this.context || this.context.state !== "running") return;

    if (name === "start") {
      this.playTone(480, 0.12, 0.035, "triangle", 0, 720);
      this.playTone(720, 0.16, 0.03, "sine", 0.08, 960);
    } else if (name === "mirror") {
      this.playTone(620, 0.08, 0.045, "triangle", 0, 850);
      this.playTone(1180, 0.11, 0.018, "sine", 0.025, 760);
    } else if (name === "laser") {
      this.playTone(480, 0.2, 0.04, "sawtooth", 0, 125);
      this.playTone(920, 0.12, 0.014, "sine", 0.015, 540);
    } else if (name === "receiver") {
      [523.25, 659.25, 783.99].forEach((frequency, index) => {
        this.playTone(frequency, 0.28, 0.032, "sine", index * 0.065);
      });
    } else if (name === "gate") {
      this.playTone(125, 0.8, 0.07, "triangle", 0, 48);
      this.playTone(392, 0.58, 0.024, "sine", 0.08, 784);
    } else if (name === "victory") {
      [523.25, 659.25, 783.99, 1046.5].forEach((frequency, index) => {
        this.playTone(frequency, 0.42, 0.035, "triangle", index * 0.105);
      });
    } else if (name === "blocked") {
      this.playTone(240, 0.12, 0.035, "triangle", 0, 170);
    }
  }

  playTone(frequency, duration, volume, waveform, delay = 0, endFrequency = null, destination = this.effectsGain) {
    const start = this.context.currentTime + delay;
    const oscillator = this.context.createOscillator();
    const envelope = this.context.createGain();
    oscillator.type = waveform;
    oscillator.frequency.setValueAtTime(frequency, start);
    if (endFrequency !== null) {
      oscillator.frequency.exponentialRampToValueAtTime(endFrequency, start + duration);
    }
    envelope.gain.setValueAtTime(0.0001, start);
    envelope.gain.exponentialRampToValueAtTime(volume, start + 0.012);
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(envelope);
    envelope.connect(destination);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.02);
    oscillator.addEventListener("ended", () => {
      oscillator.disconnect();
      envelope.disconnect();
    }, { once: true });
  }

  startMusic() {
    if (!this.musicEnabled || this.paused || this.musicInterval || !this.context) return;
    this.musicGain.gain.setTargetAtTime(0.52, this.context.currentTime, 0.35);
    const playNextNote = () => {
      if (!this.musicEnabled || this.paused || this.context.state !== "running") return;
      const frequency = MUSIC_NOTES[this.musicStep % MUSIC_NOTES.length];
      this.playTone(frequency, 0.48, 0.11, "sine", 0, null, this.musicGain);
      if (this.musicStep % 4 === 0) {
        this.playTone(frequency / 2, 0.72, 0.075, "triangle", 0, null, this.musicGain);
      }
      this.musicStep += 1;
    };
    playNextNote();
    this.musicInterval = window.setInterval(playNextNote, 520);
  }

  stopMusic() {
    if (this.musicInterval) {
      window.clearInterval(this.musicInterval);
      this.musicInterval = 0;
    }
    if (this.context && this.musicGain && this.context.state === "running") {
      this.musicGain.gain.setTargetAtTime(0, this.context.currentTime, 0.12);
    }
  }

  destroy() {
    this.stopMusic();
  }
}
