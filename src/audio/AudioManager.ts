import { SaveManager } from "../engine/SaveManager";
import type { Theme } from "../themes/ThemeManager";

interface ToneOptions {
  freq: number;
  endFreq?: number;
  duration: number;
  type?: OscillatorType;
  gain?: number;
  attack?: number;
  release?: number;
  destination?: AudioNode;
}

export class AudioManager {
  private ctx?: AudioContext;
  private master!: GainNode;
  private sfxGain!: GainNode;
  private musicGain!: GainNode;
  private noiseBuffer?: AudioBuffer;

  private drone: Array<{ osc: OscillatorNode; gain: GainNode; filter: BiquadFilterNode }> = [];
  private melodyTimer?: number;

  constructor(
    private save: SaveManager
  ) {
    const unlock = () => {
      this.init();
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };

    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
  }

  init(): void {
    if (this.ctx) {
      if (this.ctx.state === "suspended") void this.ctx.resume();
      return;
    }

    const Ctor = window.AudioContext || (window as any).webkitAudioContext;
    if (!Ctor) return;

    this.ctx = new Ctor();

    this.master = this.ctx.createGain();
    this.sfxGain = this.ctx.createGain();
    this.musicGain = this.ctx.createGain();

    this.sfxGain.connect(this.master);
    this.musicGain.connect(this.master);
    this.master.connect(this.ctx.destination);

    this.noiseBuffer = this.createNoiseBuffer();
    this.setVolumes();

    if (this.ctx.state === "suspended") void this.ctx.resume();
  }

  setVolumes(): void {
    if (!this.ctx) return;

    const s = this.save.data.settings;
    this.master.gain.value = s.masterVolume;
    this.sfxGain.gain.value = s.sfxVolume;
    this.musicGain.gain.value = s.musicVolume * 0.62;
  }

  private createNoiseBuffer(): AudioBuffer {
    const length = this.ctx!.sampleRate * 0.4;
    const buffer = this.ctx!.createBuffer(1, length, this.ctx!.sampleRate);
    const data = buffer.getChannelData(0);

    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    return buffer;
  }

  private tone(options: ToneOptions): void {
    if (!this.ctx) return;

    const {
      freq,
      endFreq,
      duration,
      type = "sine",
      gain = 0.08,
      attack = 0.005,
      release = 0.06,
      destination = this.sfxGain,
    } = options;

    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    if (endFreq) {
      osc.frequency.linearRampToValueAtTime(endFreq, now + duration * 0.7);
    }

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gain, now + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration + release);

    osc.connect(g);
    g.connect(destination);

    osc.start(now);
    osc.stop(now + duration + release + 0.02);
  }

  private noise(duration = 0.12, gain = 0.05, filterFreq = 900): void {
    if (!this.ctx || !this.noiseBuffer) return;

    const now = this.ctx.currentTime;

    const source = this.ctx.createBufferSource();
    const g = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    source.buffer = this.noiseBuffer;
    filter.type = "lowpass";
    filter.frequency.value = filterFreq;

    g.gain.setValueAtTime(gain, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    source.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);

    source.start(now);
    source.stop(now + duration + 0.03);
  }

  playJump(): void {
    this.tone({ freq: 310, endFreq: 560, duration: 0.11, type: "sine", gain: 0.075 });
  }

  playDoubleJump(): void {
    this.tone({ freq: 430, endFreq: 760, duration: 0.12, type: "triangle", gain: 0.07 });
    this.tone({ freq: 650, endFreq: 980, duration: 0.1, type: "sine", gain: 0.035 });
  }

  playLand(): void {
    this.tone({ freq: 150, endFreq: 88, duration: 0.08, type: "sine", gain: 0.07 });
    this.noise(0.07, 0.03, 600);
  }

  playSlide(): void {
    this.noise(0.16, 0.04, 420);
  }

  playCollect(): void {
    this.tone({ freq: 680, duration: 0.05, type: "triangle", gain: 0.055 });
    window.setTimeout(() => this.tone({ freq: 920, duration: 0.07, type: "triangle", gain: 0.045 }), 45);
  }

  playPower(): void {
    this.tone({ freq: 440, duration: 0.08, type: "triangle", gain: 0.06 });
    window.setTimeout(() => this.tone({ freq: 660, duration: 0.08, type: "triangle", gain: 0.055 }), 60);
    window.setTimeout(() => this.tone({ freq: 880, duration: 0.12, type: "sine", gain: 0.05 }), 120);
  }

  playHit(): void {
    this.tone({ freq: 220, endFreq: 62, duration: 0.24, type: "sawtooth", gain: 0.09 });
    this.noise(0.2, 0.07, 500);
  }

  playUiHover(): void {
    this.tone({ freq: 720, duration: 0.03, type: "sine", gain: 0.015 });
  }

  playUiClick(): void {
    this.tone({ freq: 520, duration: 0.05, type: "triangle", gain: 0.045 });
  }

  startMusic(theme: Theme): void {
    this.init();
    if (!this.ctx) return;

    this.stopMusic();

    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = theme.music.brightness;
    filter.connect(this.musicGain);

    const freqs = [theme.music.root / 2, theme.music.root * 1.005];

    freqs.forEach((freq) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();

      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.value = 0.026;

      osc.connect(gain);
      gain.connect(filter);
      osc.start();

      this.drone.push({ osc, gain, filter });
    });

    this.melodyTimer = window.setInterval(() => this.scheduleMelody(theme), 420);
  }

  private scheduleMelody(theme: Theme): void {
    if (!this.ctx || Math.random() > 0.62) return;

    const scale = theme.music.scale;
    const note = scale[Math.floor(Math.random() * scale.length)];
    const freq = theme.music.root * Math.pow(2, note / 12);

    this.tone({
      freq,
      duration: 0.42,
      type: "sine",
      gain: 0.025,
      destination: this.musicGain,
    });
  }

  stopMusic(): void {
    window.clearInterval(this.melodyTimer);

    this.drone.forEach(({ osc, gain, filter }) => {
      try {
        osc.stop();
        osc.disconnect();
        gain.disconnect();
        filter.disconnect();
      } catch {
        // noop
      }
    });

    this.drone = [];
  }
}