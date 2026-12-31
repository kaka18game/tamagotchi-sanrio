// 原创 WebAudio 合成音乐与音效：无外部音频文件、无版权曲目。
// 音乐是 32 步（4 小节八分音符）循环：旋律 + 低音 + 和声垫。
// 手机浏览器要求用户手势后才能出声：unlock() 在首次点按时创建/恢复 AudioContext。

export type TrackId = "lofi" | "outdoor" | "bath" | "lullaby" | "carnival" | "sweet";
export type MusicMode = "auto" | "fixed";

export interface AudioPrefs {
  musicOn: boolean;
  mode: MusicMode;
  track: TrackId;
  musicVol: number; // 0..1
  sfxOn: boolean;
  sfxVol: number; // 0..1
  volVersion?: number; // 音量默认值世代：旧存档迁移到新默认时用
}

// 默认响度：滑杆默认 90%/95%，总线再放大（见下方增益），
// 合起来比旧默认（70%/80% 无放大）高约 10dB，感知上约响一倍，
// 不用把手机音量开很大；滑杆仍可往小调。
export const DEFAULT_AUDIO: AudioPrefs = {
  musicOn: true,
  mode: "auto",
  track: "sweet",
  musicVol: 0.9,
  sfxOn: true,
  sfxVol: 0.95,
  volVersion: 2,
};

// 总线增益放大：合成音源本身振幅小（旋律约 0.05），靠这里抬到正常响度。
// 默认总线增益音乐 0.9×2.9=2.61、音效 0.95×3.3≈3.14，音效略突出；
// 末端压缩/限幅兜底防爆音。
const MUSIC_GAIN_BOOST = 2.9;
const SFX_GAIN_BOOST = 3.3;
const musicGainValue = (vol: number) => vol * MUSIC_GAIN_BOOST;
const sfxGainValue = (vol: number) => vol * SFX_GAIN_BOOST;

export type SfxKind =
  | "tap" | "eat" | "drink" | "magic" | "bath" | "clean" | "sleep" | "wake"
  | "medicine" | "petting" | "chat" | "buy" | "coins" | "dress" | "room"
  | "friend" | "gift" | "photo" | "parade" | "fashion" | "walk" | "play"
  | "greet" | "celebrate" | "hatch" | "wedding" | "evolve" | "denied"
  | "gameStart" | "starCatch" | "starMiss" | "bubblePop" | "arrowGood" | "arrowBad"
  | "bondCue" | "bondGood" | "bondBad" | "whistle" | "cheer" | "ding";

interface TrackDef {
  id: TrackId;
  name: string;
  icon: string;
  bpm: number;
  wave: OscillatorType;
  melody: number[]; // MIDI，0 = 休止，长度 32
  bass: number[];
  chords: number[][]; // 4 小节和声垫
  melGain: number;
  bassGain: number;
  padGain: number;
  filterFreq: number;
  swing?: number; // 奇数步延迟比例
  bubbles?: boolean; // 洗澡泡泡声
  harmony?: number; // 平行和声间隔（半音）
}

export const TRACKS: TrackDef[] = [
  {
    id: "lofi", name: "室内 lofi", icon: "🛋️", bpm: 74, wave: "triangle", swing: 0.12,
    melody: [69, 0, 72, 0, 76, 0, 74, 72, 69, 0, 67, 0, 64, 0, 67, 0,
             65, 0, 69, 0, 72, 0, 69, 65, 67, 0, 64, 0, 62, 0, 0, 0],
    bass: [50, 0, 0, 0, 57, 0, 0, 0, 46, 0, 0, 0, 53, 0, 0, 0,
           53, 0, 0, 0, 57, 0, 0, 0, 48, 0, 0, 0, 55, 0, 0, 0],
    chords: [[62, 65, 69], [58, 62, 65], [53, 57, 60], [55, 59, 62]],
    melGain: 0.055, bassGain: 0.05, padGain: 0.016, filterFreq: 1700,
  },
  {
    id: "outdoor", name: "室外轻快", icon: "🌳", bpm: 116, wave: "triangle",
    melody: [72, 76, 79, 76, 81, 79, 76, 74, 72, 76, 79, 76, 74, 72, 74, 0,
             74, 77, 81, 77, 79, 76, 74, 71, 72, 76, 79, 84, 79, 76, 72, 0],
    bass: [48, 0, 55, 0, 48, 0, 55, 0, 53, 0, 60, 0, 53, 0, 55, 0,
           50, 0, 57, 0, 55, 0, 59, 0, 48, 0, 55, 0, 48, 0, 0, 0],
    chords: [[60, 64, 67], [57, 60, 65], [59, 62, 67], [60, 64, 67]],
    melGain: 0.045, bassGain: 0.045, padGain: 0.012, filterFreq: 5200,
  },
  {
    id: "bath", name: "洗澡泡泡", icon: "🫧", bpm: 82, wave: "sine", bubbles: true,
    melody: [72, 76, 79, 84, 79, 76, 72, 0, 74, 77, 81, 77, 74, 71, 74, 0,
             72, 76, 79, 84, 86, 84, 79, 76, 77, 74, 72, 74, 72, 0, 0, 0],
    bass: [48, 0, 0, 55, 0, 0, 48, 0, 50, 0, 0, 57, 0, 0, 50, 0,
           48, 0, 0, 55, 0, 0, 53, 0, 55, 0, 0, 59, 0, 0, 48, 0],
    chords: [[60, 64, 67], [62, 65, 69], [60, 64, 67], [59, 62, 67]],
    melGain: 0.05, bassGain: 0.04, padGain: 0.014, filterFreq: 4200,
  },
  {
    id: "lullaby", name: "夜晚摇篮", icon: "🌙", bpm: 58, wave: "sine",
    melody: [72, 0, 0, 76, 0, 0, 79, 0, 76, 0, 0, 72, 0, 0, 0, 0,
             74, 0, 0, 77, 0, 0, 76, 0, 74, 0, 0, 71, 0, 0, 72, 0],
    bass: [48, 0, 0, 0, 0, 0, 55, 0, 53, 0, 0, 0, 0, 0, 48, 0,
           50, 0, 0, 0, 0, 0, 57, 0, 55, 0, 0, 0, 48, 0, 0, 0],
    chords: [[60, 64, 67], [57, 60, 65], [62, 65, 69], [59, 62, 67]],
    melGain: 0.055, bassGain: 0.038, padGain: 0.015, filterFreq: 2600,
  },
  {
    id: "carnival", name: "乐园嘉年华", icon: "🎡", bpm: 132, wave: "square", harmony: 7,
    melody: [72, 76, 79, 84, 79, 76, 72, 76, 74, 77, 81, 77, 74, 71, 74, 77,
             72, 76, 79, 84, 86, 84, 79, 76, 77, 74, 71, 74, 72, 0, 72, 0],
    bass: [48, 0, 55, 0, 48, 0, 55, 0, 50, 0, 57, 0, 50, 0, 57, 0,
           48, 0, 55, 0, 53, 0, 60, 0, 55, 0, 59, 0, 48, 0, 55, 0],
    chords: [[60, 64, 67], [62, 65, 69], [60, 64, 67], [59, 62, 67]],
    melGain: 0.026, bassGain: 0.05, padGain: 0.01, filterFreq: 3800,
  },
  {
    id: "sweet", name: "甜美日常", icon: "🍓", bpm: 98, wave: "triangle",
    melody: [76, 0, 79, 81, 79, 0, 76, 74, 72, 0, 74, 76, 74, 0, 0, 0,
             77, 0, 81, 79, 76, 0, 74, 76, 72, 0, 74, 71, 72, 0, 0, 0],
    bass: [53, 0, 0, 57, 0, 0, 60, 0, 48, 0, 0, 55, 0, 0, 52, 0,
           50, 0, 0, 57, 0, 0, 53, 0, 55, 0, 0, 59, 0, 0, 48, 0],
    chords: [[65, 69, 72], [60, 64, 67], [62, 65, 69], [59, 62, 67]],
    melGain: 0.052, bassGain: 0.042, padGain: 0.014, filterFreq: 4600,
  },
];

export const trackById = (id: TrackId): TrackDef => TRACKS.find((t) => t.id === id) ?? TRACKS[0]!;

const midi = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

interface ToneOpts {
  freq: number;
  freqEnd?: number;
  type?: OscillatorType;
  dur: number;
  gain: number;
  delay?: number;
  attack?: number;
  dest?: AudioNode;
  vibrato?: number; // Hz 深度
}

class AudioEngine {
  private ctx: AudioContext | null = null;
  private musicGain: GainNode | null = null;
  private musicFilter: BiquadFilterNode | null = null;
  private sfxGain: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private prefs: AudioPrefs = { ...DEFAULT_AUDIO };
  private wantTrack: TrackId = "sweet";
  private playingTrack: TrackId | null = null;
  private step = 0;
  private nextTime = 0;
  private timer: number | null = null;
  private duckTimer = 0;

  get ready(): boolean {
    return !!this.ctx && this.ctx.state === "running";
  }

  /** 必须在用户手势里调用。返回是否已可出声。 */
  unlock(): boolean {
    if (!this.ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return false;
      const ctx = new AC();
      this.ctx = ctx;
      // 限幅式压缩：默认增益抬高后靠它压住峰值，避免爆音刺耳
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -10;
      comp.knee.value = 12;
      comp.ratio.value = 10;
      comp.attack.value = 0.004;
      comp.release.value = 0.18;
      comp.connect(ctx.destination);
      this.musicFilter = ctx.createBiquadFilter();
      this.musicFilter.type = "lowpass";
      this.musicFilter.frequency.value = 4200;
      this.musicGain = ctx.createGain();
      this.musicGain.gain.value = musicGainValue(this.prefs.musicVol);
      this.musicFilter.connect(this.musicGain).connect(comp);
      this.sfxGain = ctx.createGain();
      this.sfxGain.gain.value = sfxGainValue(this.prefs.sfxVol);
      this.sfxGain.connect(comp);
      const len = ctx.sampleRate;
      this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
    this.syncMusic();
    return this.ready;
  }

  setPrefs(prefs: AudioPrefs) {
    this.prefs = { ...prefs };
    if (this.ctx && this.musicGain && this.sfxGain) {
      const t = this.ctx.currentTime;
      this.musicGain.gain.setTargetAtTime(musicGainValue(prefs.musicVol), t, 0.05);
      this.sfxGain.gain.setTargetAtTime(sfxGainValue(prefs.sfxVol), t, 0.03);
    }
    this.syncMusic();
  }

  setTrack(id: TrackId) {
    if (this.wantTrack !== id) {
      this.wantTrack = id;
      // 切歌从头播，避免两首旋律叠在一起
      if (this.playingTrack && this.playingTrack !== id) {
        this.playingTrack = null;
        this.stopScheduler();
      }
    }
    this.syncMusic();
  }

  private syncMusic() {
    if (!this.ctx || this.ctx.state !== "running") return;
    if (!this.prefs.musicOn) {
      this.stopScheduler();
      this.playingTrack = null;
      return;
    }
    if (this.playingTrack !== this.wantTrack) {
      this.playingTrack = this.wantTrack;
      this.step = 0;
      this.nextTime = this.ctx.currentTime + 0.08;
      const def = trackById(this.wantTrack);
      if (this.musicFilter) {
        this.musicFilter.frequency.setTargetAtTime(def.filterFreq, this.ctx.currentTime, 0.1);
      }
      this.startScheduler();
    }
  }

  private startScheduler() {
    if (this.timer !== null) return;
    this.timer = window.setInterval(() => this.schedule(), 90);
    this.schedule();
  }

  private stopScheduler() {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
  }

  private schedule() {
    const ctx = this.ctx;
    if (!ctx || !this.playingTrack || !this.prefs.musicOn) return;
    const def = trackById(this.playingTrack);
    const stepDur = 60 / def.bpm / 2;
    // 页面切后台回来时 nextTime 已落后很久：直接对齐到现在，不补播堆叠
    if (this.nextTime < ctx.currentTime - 0.12) this.nextTime = ctx.currentTime + 0.05;
    while (this.nextTime < ctx.currentTime + 0.28) {
      this.scheduleStep(def, this.step, this.nextTime, stepDur);
      this.nextTime += stepDur;
      this.step = (this.step + 1) % 32;
    }
  }

  private scheduleStep(def: TrackDef, step: number, at: number, stepDur: number) {
    const swingDelay = def.swing && step % 2 === 1 ? stepDur * def.swing : 0;
    const t = at + swingDelay;
    const mel = def.melody[step] ?? 0;
    if (mel > 0) {
      this.toneAt({
        freq: midi(mel), type: def.wave, dur: stepDur * 1.9, gain: def.melGain,
        attack: 0.012, dest: this.musicFilter ?? undefined,
      }, t);
      if (def.harmony) {
        this.toneAt({
          freq: midi(mel + def.harmony), type: "triangle", dur: stepDur * 1.7,
          gain: def.melGain * 0.45, attack: 0.012, dest: this.musicFilter ?? undefined,
        }, t);
      }
    }
    const bass = def.bass[step] ?? 0;
    if (bass > 0) {
      this.toneAt({
        freq: midi(bass), type: "sine", dur: stepDur * 2.4, gain: def.bassGain,
        attack: 0.01, dest: this.musicFilter ?? undefined,
      }, t);
    }
    if (step % 8 === 0) {
      const chord = def.chords[Math.floor(step / 8)] ?? [];
      for (const note of chord) {
        this.toneAt({
          freq: midi(note), type: "triangle", dur: stepDur * 8.4,
          gain: def.padGain, attack: stepDur * 1.6, dest: this.musicFilter ?? undefined,
        }, at);
      }
    }
    if (def.bubbles && step % 4 === 2) {
      // 泡泡往上冒的 blip
      this.toneAt({
        freq: 620 + (step % 12) * 55, freqEnd: 1180 + (step % 12) * 70,
        type: "sine", dur: 0.13, gain: 0.022, attack: 0.008,
        dest: this.musicFilter ?? undefined,
      }, t);
    }
  }

  private toneAt(o: ToneOpts, at: number) {
    const ctx = this.ctx;
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = o.type ?? "sine";
    osc.frequency.setValueAtTime(o.freq, at);
    if (o.freqEnd) osc.frequency.exponentialRampToValueAtTime(Math.max(30, o.freqEnd), at + o.dur);
    if (o.vibrato) {
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.value = 26;
      lfoGain.gain.value = o.vibrato;
      lfo.connect(lfoGain).connect(osc.frequency);
      lfo.start(at);
      lfo.stop(at + o.dur + 0.05);
    }
    const attack = o.attack ?? 0.008;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, o.gain), at + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + o.dur);
    osc.connect(gain).connect(o.dest ?? this.sfxGain ?? ctx.destination);
    osc.start(at);
    osc.stop(at + o.dur + 0.05);
  }

  private tone(o: ToneOpts) {
    if (!this.ctx) return;
    this.toneAt(o, this.ctx.currentTime + 0.02 + (o.delay ?? 0));
  }

  private noise(o: {
    dur: number; gain: number; delay?: number;
    filterType?: BiquadFilterType; freq?: number; freqEnd?: number; q?: number;
  }) {
    const ctx = this.ctx;
    if (!ctx || !this.noiseBuf) return;
    const at = ctx.currentTime + 0.02 + (o.delay ?? 0);
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = o.filterType ?? "bandpass";
    filter.frequency.setValueAtTime(o.freq ?? 1200, at);
    if (o.freqEnd) filter.frequency.exponentialRampToValueAtTime(o.freqEnd, at + o.dur);
    filter.Q.value = o.q ?? 0.9;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, o.gain), at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + o.dur);
    src.connect(filter).connect(gain).connect(this.sfxGain ?? ctx.destination);
    src.start(at);
    src.stop(at + o.dur + 0.05);
  }

  /** 大音效时把音乐轻轻压低一下，不盖住动作声 */
  private duck() {
    if (!this.ctx || !this.musicGain || !this.prefs.musicOn) return;
    const t = this.ctx.currentTime;
    this.musicGain.gain.cancelScheduledValues(t);
    this.musicGain.gain.setTargetAtTime(musicGainValue(this.prefs.musicVol) * 0.5, t, 0.04);
    window.clearTimeout(this.duckTimer);
    this.duckTimer = window.setTimeout(() => {
      if (this.ctx && this.musicGain) {
        this.musicGain.gain.setTargetAtTime(musicGainValue(this.prefs.musicVol), this.ctx.currentTime, 0.18);
      }
    }, 650);
  }

  private arp(notes: number[], step: number, gain: number, type: OscillatorType = "sine", dur = 0.32) {
    notes.forEach((n, i) => {
      this.tone({ freq: midi(n), type, dur, gain, delay: i * step, attack: 0.006 });
      this.tone({ freq: midi(n) * 2, type: "sine", dur: dur * 0.6, gain: gain * 0.35, delay: i * step });
    });
  }

  private pop(delay: number, base = 520, gain = 0.09) {
    this.tone({ freq: base, freqEnd: base * 1.9, type: "sine", dur: 0.11, gain, delay, attack: 0.004 });
  }

  playSfx(kind: SfxKind, variant = 0) {
    if (!this.ctx || !this.prefs.sfxOn) return;
    if (this.ctx.state === "suspended") void this.ctx.resume();
    const v = Math.max(0, Math.min(11, variant));
    switch (kind) {
      case "tap":
        this.tone({ freq: 720, freqEnd: 540, type: "sine", dur: 0.07, gain: 0.035 });
        break;
      case "eat": // 咀嚼三口 + 满足小铃
        for (let i = 0; i < 3; i += 1) {
          this.noise({ dur: 0.13, gain: 0.11, delay: i * 0.34, filterType: "bandpass", freq: 520, freqEnd: 300, q: 1.4 });
          this.tone({ freq: 210, freqEnd: 120, type: "sine", dur: 0.14, gain: 0.07, delay: i * 0.34 });
        }
        this.arp([88, 91], 0.09, 0.045);
        break;
      case "drink": // 咕嘟咕嘟
        for (let i = 0; i < 3; i += 1) {
          this.tone({ freq: 320 + i * 60, freqEnd: 640 + i * 80, type: "sine", dur: 0.16, gain: 0.08, delay: i * 0.24 });
          this.pop(i * 0.24 + 0.15, 700 + i * 90, 0.05);
        }
        break;
      case "magic": // 喝魔饮：咕嘟 + 变色闪光
        this.tone({ freq: 380, freqEnd: 760, type: "sine", dur: 0.2, gain: 0.08 });
        this.tone({ freq: 460, freqEnd: 920, type: "sine", dur: 0.2, gain: 0.07, delay: 0.22 });
        this.arp([84, 88, 91, 96], 0.09, 0.055);
        this.noise({ dur: 0.5, gain: 0.03, delay: 0.3, filterType: "highpass", freq: 5200 });
        break;
      case "bath": // 水声 + 泡泡
        this.noise({ dur: 1.15, gain: 0.075, filterType: "bandpass", freq: 900, freqEnd: 1700, q: 0.6 });
        for (let i = 0; i < 6; i += 1) this.pop(0.12 + i * 0.17, 640 + i * 110, 0.055);
        break;
      case "clean": // 扫地沙沙三下 + 干净闪光
        for (let i = 0; i < 3; i += 1) {
          this.noise({
            dur: 0.3, gain: 0.085, delay: i * 0.36, filterType: "bandpass",
            freq: i % 2 ? 2600 : 1300, freqEnd: i % 2 ? 1200 : 2800, q: 0.8,
          });
        }
        this.arp([91, 96], 0.1, 0.04);
        break;
      case "sleep": // 哈欠 + 晚安铃
        this.tone({ freq: 560, freqEnd: 260, type: "sine", dur: 0.75, gain: 0.07, attack: 0.18, vibrato: 14 });
        this.arp([88, 83], 0.34, 0.05, "sine", 0.7);
        break;
      case "wake": // 伸懒腰上滑 + 小鸟
        this.tone({ freq: 420, freqEnd: 940, type: "sine", dur: 0.55, gain: 0.07, attack: 0.12 });
        this.tone({ freq: 1560, freqEnd: 2100, type: "sine", dur: 0.12, gain: 0.04, delay: 0.5 });
        this.tone({ freq: 1760, freqEnd: 2350, type: "sine", dur: 0.12, gain: 0.04, delay: 0.68 });
        break;
      case "medicine": // 吞咽咕咚 + 好转铃
        this.tone({ freq: 820, freqEnd: 240, type: "sine", dur: 0.28, gain: 0.09 });
        this.pop(0.3, 620, 0.06);
        this.arp([84, 88], 0.11, 0.045);
        break;
      case "petting": // 啵啵 + 爱心
        this.pop(0, 560, 0.1);
        this.pop(0.17, 680, 0.1);
        this.arp([88, 91, 95], 0.1, 0.04);
        break;
      case "chat": // 哔哔两声
        this.tone({ freq: 1046, type: "triangle", dur: 0.11, gain: 0.06 });
        this.tone({ freq: 1318, type: "triangle", dur: 0.14, gain: 0.06, delay: 0.16 });
        this.tone({ freq: 1568, type: "triangle", dur: 0.1, gain: 0.045, delay: 0.34 });
        break;
      case "buy":
      case "coins": // 金币叮当
        this.duck();
        [88, 95, 91, 98].forEach((n, i) => {
          this.tone({ freq: midi(n), type: "square", dur: 0.16, gain: 0.028, delay: i * 0.085 });
          this.tone({ freq: midi(n) * 2, type: "sine", dur: 0.22, gain: 0.045, delay: i * 0.085 });
        });
        break;
      case "dress":
      case "fashion": // 穿戴闪光
        this.arp([84, 88, 91, 96, 91], 0.085, 0.05);
        this.noise({ dur: 0.55, gain: 0.028, filterType: "highpass", freq: 5600 });
        break;
      case "room": // 家具落地咚 + 布置好铃
        this.tone({ freq: 190, freqEnd: 95, type: "sine", dur: 0.22, gain: 0.1 });
        this.arp([79, 84, 88], 0.11, 0.045);
        break;
      case "friend":
      case "greet": // 打招呼两音
        this.arp([79, 84, 88], 0.12, 0.055, "triangle");
        break;
      case "gift": // 礼物盒弹开 + 惊喜
        this.pop(0, 480, 0.1);
        this.arp([84, 88, 91, 96], 0.1, 0.05);
        break;
      case "photo": // 快门咔嚓 + 闪光铃
        this.noise({ dur: 0.05, gain: 0.12, filterType: "highpass", freq: 2400 });
        this.noise({ dur: 0.06, gain: 0.1, delay: 0.11, filterType: "highpass", freq: 2000 });
        this.arp([91, 96], 0.1, 0.04);
        break;
      case "parade": // 巡游小号
        [72, 76, 79, 76, 81, 79].forEach((n, i) => {
          this.tone({ freq: midi(n), type: "square", dur: 0.2, gain: 0.03, delay: i * 0.17, attack: 0.02 });
        });
        break;
      case "walk": // 脚步 + 鸟鸣
        for (let i = 0; i < 4; i += 1) {
          this.noise({ dur: 0.09, gain: 0.05, delay: i * 0.3, filterType: "lowpass", freq: 700 });
        }
        this.tone({ freq: 1900, freqEnd: 2400, type: "sine", dur: 0.11, gain: 0.035, delay: 0.35 });
        this.tone({ freq: 2100, freqEnd: 1650, type: "sine", dur: 0.13, gain: 0.035, delay: 0.85 });
        break;
      case "play": // 玩具弹跳吱吱
        this.tone({ freq: 500, freqEnd: 980, type: "sine", dur: 0.18, gain: 0.08 });
        this.tone({ freq: 980, freqEnd: 560, type: "sine", dur: 0.2, gain: 0.07, delay: 0.2 });
        this.pop(0.45, 760, 0.07);
        break;
      case "celebrate": // 小号角
        this.duck();
        [72, 76, 79, 84].forEach((n, i) => {
          this.tone({ freq: midi(n), type: "triangle", dur: 0.34, gain: 0.07, delay: i * 0.13, attack: 0.015 });
        });
        this.noise({ dur: 0.6, gain: 0.025, delay: 0.35, filterType: "highpass", freq: 5000 });
        break;
      case "hatch": // 破壳咔咔 + 出生铃
        this.duck();
        for (let i = 0; i < 3; i += 1) {
          this.noise({ dur: 0.07, gain: 0.12, delay: i * 0.3, filterType: "highpass", freq: 1600 + i * 500 });
          this.tone({ freq: 300 + i * 90, freqEnd: 170, type: "triangle", dur: 0.12, gain: 0.06, delay: i * 0.3 });
        }
        this.pop(0.95, 520, 0.11);
        this.arp([79, 84, 88, 91, 96], 0.11, 0.055);
        break;
      case "wedding": // 婚礼钟声
        this.duck();
        this.arp([76, 79, 84, 88, 91, 96], 0.16, 0.055, "sine", 0.8);
        break;
      case "evolve": // 进化华彩
        this.duck();
        [72, 76, 79, 84, 88, 91, 96].forEach((n, i) => {
          this.tone({ freq: midi(n), type: "triangle", dur: 0.55, gain: 0.065, delay: i * 0.11, attack: 0.01 });
          this.tone({ freq: midi(n) * 2, type: "sine", dur: 0.4, gain: 0.03, delay: i * 0.11 });
        });
        this.noise({ dur: 1.0, gain: 0.03, delay: 0.25, filterType: "highpass", freq: 4800, freqEnd: 8000 });
        break;
      case "denied": // 轻轻的「不行哦」
        this.tone({ freq: 392, type: "triangle", dur: 0.16, gain: 0.055 });
        this.tone({ freq: 330, type: "triangle", dur: 0.22, gain: 0.055, delay: 0.18 });
        break;
      case "gameStart":
        this.arp([72, 79, 84], 0.1, 0.055, "triangle");
        break;
      case "starCatch": // 接星星叮，越接越高
        this.tone({ freq: midi(88 + v), type: "sine", dur: 0.34, gain: 0.075 });
        this.tone({ freq: midi(88 + v) * 2, type: "sine", dur: 0.22, gain: 0.04 });
        this.pop(0.02, 700 + v * 40, 0.05);
        break;
      case "starMiss":
        this.tone({ freq: 620, freqEnd: 380, type: "sine", dur: 0.28, gain: 0.045 });
        break;
      case "bubblePop": // 泡泡啪，音高随个数变
        this.noise({ dur: 0.06, gain: 0.1, filterType: "highpass", freq: 1800 });
        this.tone({ freq: 900 + v * 55, freqEnd: 420, type: "sine", dur: 0.12, gain: 0.085 });
        break;
      case "arrowGood": // 弹跳 boing + 对了铃
        this.tone({ freq: 420, freqEnd: 1050, type: "sine", dur: 0.2, gain: 0.085 });
        this.arp([88 + Math.min(v, 6), 93 + Math.min(v, 6)], 0.08, 0.045);
        break;
      case "arrowBad":
        this.tone({ freq: 520, freqEnd: 300, type: "triangle", dur: 0.3, gain: 0.05 });
        break;
      case "bondCue": // 宝宝做动作的提示音
        this.pop(0, 660, 0.06);
        this.tone({ freq: 1175, type: "sine", dur: 0.18, gain: 0.04, delay: 0.1 });
        break;
      case "bondGood":
        this.arp([84, 88, 91], 0.09, 0.055);
        this.pop(0.28, 760, 0.07);
        break;
      case "bondBad":
        this.tone({ freq: 494, type: "triangle", dur: 0.18, gain: 0.045 });
        this.tone({ freq: 440, type: "triangle", dur: 0.24, gain: 0.045, delay: 0.17 });
        break;
      case "whistle": // 竞技哨声
        this.tone({ freq: 2350, type: "square", dur: 0.42, gain: 0.028, vibrato: 260 });
        this.tone({ freq: 2350, type: "sine", dur: 0.42, gain: 0.05, vibrato: 180 });
        break;
      case "cheer": // 加油鼓点
        this.tone({ freq: 240, freqEnd: 130, type: "sine", dur: 0.16, gain: 0.1 });
        this.noise({ dur: 0.08, gain: 0.045, delay: 0.05, filterType: "bandpass", freq: 1500 });
        break;
      case "ding":
        this.arp([88, 93], 0.1, 0.05);
        break;
    }
  }
}

export const audioEngine = new AudioEngine();

/** 稳定引用，供游戏组件在定时器里调用 */
export const playSfx = (kind: SfxKind, variant = 0) => audioEngine.playSfx(kind, variant);
