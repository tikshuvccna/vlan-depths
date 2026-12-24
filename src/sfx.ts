import { save } from './game/save';
/** All sound is synthesised here. Music is a slow generative loop with a mood per floor. */
let ac: AudioContext | null = null;
let master: GainNode | null = null;
function ctx(): AudioContext | null {
  if (!ac) {
    try {
      const C =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ac = new C();
      master = ac.createGain();
      master.gain.value = 0.5;
      master.connect(ac.destination);
    } catch {
      return null;
    }
  }
  if (ac && ac.state === 'suspended') void ac.resume();
  return ac;
}
function tone(f: number, d: number, type: OscillatorType = 'sine', v = 0.15, slide = 0, delay = 0): void {
  if (!save.settings.sfx) return;
  const c = ctx();
  if (!c || !master) return;
  const t = c.currentTime + delay,
    o = c.createOscillator(),
    g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + d);
  g.gain.setValueAtTime(v, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g);
  g.connect(master);
  o.start(t);
  o.stop(t + d + 0.02);
}
let noise: AudioBuffer;
function air(d: number, from: number, to: number, v: number) {
  if (!save.settings.sfx) return;
  const c = ctx();
  if (!c || !master) return;
  if (!noise) {
    noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const src = c.createBufferSource(),
    f = c.createBiquadFilter(),
    g = c.createGain(),
    t = c.currentTime;
  src.buffer = noise;
  f.type = 'bandpass';
  f.frequency.setValueAtTime(from, t);
  f.frequency.exponentialRampToValueAtTime(to, t + d);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(v, t + 0.025);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  src.connect(f);
  f.connect(g);
  g.connect(master);
  src.start(t);
  src.stop(t + d);
}
function chime(n: number, delay = 0, vol = 0.11) {
  tone(n, 0.64, 'sine', vol, 0, delay);
  tone(n * 2.01, 0.22, 'sine', vol * 0.24, 0, delay);
  tone(n, 0.77, 'sine', vol * 0.23, 0, delay + 0.18);
}
export const sfx = {
  click: () => tone(520, 0.06, 'square', 0.07),
  jump: () => {
    air(0.18, 450, 1700, 0.15);
    tone(295, 0.2, 'sine', 0.12, 306);
  },
  shot: () => {
    tone(580, 0.23, 'sine', 0.17, 1060);
    air(0.15, 1700, 4800, 0.16);
  },
  ping: () => {
    air(0.22, 4800, 600, 0.15);
    tone(880, 0.16, 'sine', 0.14, -500);
    tone(1320, 0.1, 'triangle', 0.06, -600, 0.02);
  },
  dash: () => {
    air(0.19, 2400, 220, 0.36);
    tone(420, 0.21, 'sine', 0.19, -370);
    tone(990, 0.22, 'triangle', 0.09, -730, 0.03);
  },
  land: () => {
    air(0.11, 430, 90, 0.17);
    tone(95, 0.13, 'sine', 0.15, -45);
  },
  ready: () => [988, 1318, 1976].forEach((n, i) => chime(n, i * 0.058, 0.08)),
  wings: () => {
    air(0.27, 720, 4800, 0.19);
    chime(784, 0);
    chime(1175, 0.06);
  },
  wave: () => {
    air(0.56, 4900, 110, 0.35);
    tone(260, 0.52, 'sine', 0.32, -210);
    chime(1568, 0.1);
  },
  alert: () => {
    tone(416, 0.12, 'triangle', 0.13, 80);
    tone(622, 0.13, 'triangle', 0.11, 110, 0.09);
  },
  volley: () => {
    air(0.38, 310, 2600, 0.3);
    tone(155, 0.5, 'triangle', 0.26, -105);
  },
  blade: () => {
    air(0.13, 5200, 1300, 0.17);
    tone(1500, 0.07, 'triangle', 0.03, -900);
  },
  clang: () => {
    tone(1240, 0.2, 'square', 0.045, -90);
    tone(1870, 0.26, 'triangle', 0.08, -130);
    air(0.08, 6800, 3000, 0.14);
  },
  zap: () => {
    air(0.2, 7200, 700, 0.26);
    tone(210, 0.24, 'sawtooth', 0.1, -150);
  },
  glass: () => {
    [2100, 2750, 3400].forEach((f, i) => tone(f, 0.13, 'triangle', 0.05, -500, i * 0.028));
    air(0.14, 7000, 2600, 0.13);
  },
  heal: () => {
    [392, 523, 659, 1046].forEach((f, i) => chime(f, i * 0.05, 0.1));
  },
  roar: () => {
    air(1.05, 240, 900, 0.5);
    tone(118, 1.1, 'sawtooth', 0.2, -62);
    tone(77, 1.2, 'square', 0.13, -30, 0.04);
    tone(236, 0.8, 'sawtooth', 0.06, -130, 0.08);
  },
  stagger: () => {
    tone(66, 0.8, 'sine', 0.42, -34);
    air(0.5, 2600, 120, 0.4);
    chime(1480, 0.05, 0.12);
  },
  hit: () => {
    air(0.09, 2600, 500, 0.24);
    tone(140, 0.2, 'sawtooth', 0.15, -90);
  },
  hurt: () => {
    tone(220, 0.3, 'sawtooth', 0.14, -150);
    tone(110, 0.3, 'square', 0.08, -60, 0.05);
  },
  coin: () => chime(1318, 0, 0.085),
  bit: () => {
    tone(660, 0.08, 'triangle', 0.1);
    tone(880, 0.12, 'triangle', 0.1, 0, 0.07);
  },
  nope: () => tone(160, 0.18, 'square', 0.09, -40),
  door: () => {
    tone(120, 0.25, 'triangle', 0.14, 120);
    tone(240, 0.25, 'triangle', 0.1, 200, 0.1);
  },
  paint: () => {
    [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.14, 'triangle', 0.1, 0, i * 0.07));
  },
  card: () => {
    [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.18, 'sine', 0.1, 0, i * 0.09));
  },
  save: () => {
    tone(440, 0.2, 'sine', 0.1);
    tone(660, 0.3, 'sine', 0.1, 0, 0.12);
  },
  boom: () => {
    tone(90, 0.5, 'sawtooth', 0.2, -60);
    tone(60, 0.6, 'square', 0.12, -30, 0.05);
  },
  beacon: () => {
    for (const [delay, note] of [
      [0.94, 784],
      [3.45, 523],
    ]) {
      [0, 0.28, 0.56, 0.91, 1.55].forEach((t, i) => tone(note, i < 3 ? 0.13 : 0.51, 'sine', 0.105, 0, delay + t));
    }
  },
  win: () => {
    [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.22, 'triangle', 0.12, 0, i * 0.12));
  },
};
// Each bar combines a slow open chord with an answering bell phrase.
const score: Record<string, { root: number; beat: number; bass: number[]; melody: number[] }> = {
  lobby: { root: 146.83, beat: 0.51, bass: [0, -5, -2, -7], melody: [12, 19, 21, 16, 14, 9, 7, 14] },
  gray: { root: 110, beat: 0.62, bass: [0, -2, -5, 0], melody: [19, 12, 15, 14, 10, 7, 12, 19] },
  color: { root: 164.81, beat: 0.41, bass: [0, -5, -2, -7], melody: [19, 24, 26, 21, 16, 19, 14, 12] },
  rail: { root: 123.47, beat: 0.36, bass: [0, -5, -2, -7], melody: [7, 14, 22, 19, 24, 10, 14, 19] },
  compass: { root: 196, beat: 0.45, bass: [0, -7, -3, -5], melody: [7, 12, 16, 21, 19, 14, 16, 9] },
  forge: { root: 98, beat: 0.32, bass: [0, 0, -1, -5], melody: [12, 15, 7, 10, 12, 6, 7, 3] },
  storm: { root: 155.56, beat: 0.54, bass: [0, -2, -7, -4], melody: [19, 15, 10, 24, 22, 14, 19, 12] },
  eclipse: { root: 174.61, beat: 0.4, bass: [0, -5, -3, -2], melody: [12, 24, 16, 19, 14, 9, 21, 16] },
  afterglow: { root: 220, beat: 0.6, bass: [0, -3, -5, -7], melody: [19, 12, 16, 14, 21, 7, 12, 9] },
  boss: { root: 130.81, beat: 0.28, bass: [0, -4, -2, -5], melody: [12, 19, 15, 19, 14, 10, 7, 12] },
};
let mood = '',
  timer: number | undefined,
  bus: GainNode | undefined,
  danger = false;
export function setDanger(active: boolean) {
  danger = active;
}
export function setMood(m: string): void {
  if (mood === m && timer !== undefined) return;
  stopMusic();
  mood = m;
  const part = score[m];
  if (!part || !save.settings.music) return;
  let step = 0;
  const tick = () => {
    if (document.hidden) return;
    const c = ctx();
    if (!c || !master) return;
    if (!bus) {
      bus = c.createGain();
      bus.connect(master);
    }
    const t = c.currentTime,
      beat = part.beat,
      index = step % 8,
      bar = Math.floor(step / 8) % 4;
    const note = (
      key: number,
      duration: number,
      gain: number,
      attack: number,
      delay = 0,
      type: OscillatorType = 'sine',
    ) => {
      const o = c.createOscillator(),
        g = c.createGain(),
        start = t + delay;
      o.type = type;
      o.frequency.value = part.root * 2 ** (key / 12);
      g.gain.setValueAtTime(0.0001, start);
      g.gain.linearRampToValueAtTime(gain, start + attack);
      g.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      o.connect(g);
      g.connect(bus!);
      o.start(start);
      o.stop(start + duration + 0.03);
    };
    const base = part.bass[bar];
    if (index === 0) {
      for (const n of [-12, 0, 7]) note(base + n, beat * 13, n < 0 ? 0.115 : 0.058, beat * 1.75, 0, 'triangle');
    }
    if (index === 0 || index === 3 || index === 5 || (m === 'boss' && index === 6)) {
      const n = part.melody[(index + bar * 2) % 8];
      note(n, beat * 4, 0.078, 0.026);
      note(n + 12, beat * 1.5, 0.019, 0.013);
      note(n, beat * 3, 0.024, 0.04, beat * 0.75);
    }
    if ((danger || m === 'boss') && index % 2 === 0) {
      note(base - 12, 0.34, 0.16, 0.018, 0, 'triangle');
      note(base + 7, 0.22, 0.048, 0.01, beat * 0.5);
    }
    step++;
  };
  tick();
  timer = window.setInterval(tick, part.beat * 1000);
}
export function stopMusic(): void {
  if (timer !== undefined) clearInterval(timer);
  timer = undefined;
  if (bus && ac) bus.gain.setTargetAtTime(0, ac.currentTime, 0.08);
  bus = undefined;
}
export function resumeMusic() {
  setMood(mood || 'lobby');
}
export function unlockAudio(): void {
  ctx();
}
