import { save } from './game/save';
/** All sound is synthesised here. Music is a slow generative loop with a mood per floor. */
let ac: AudioContext | null = null;
let master: GainNode | null = null;
function ctx(): AudioContext | null {
  if (!ac) { try { const C = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext; ac = new C(); master = ac.createGain(); master.gain.value = 0.5; master.connect(ac.destination); } catch { return null; } }
  if (ac && ac.state === 'suspended') void ac.resume();
  return ac;
}
function tone(f: number, d: number, type: OscillatorType = 'sine', v = 0.15, slide = 0, delay = 0): void {
  if (!save.settings.sfx) return;
  const c = ctx(); if (!c || !master) return;
  const t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + d);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + d + 0.02);
}
export const sfx = {
  click: () => tone(520, 0.06, 'square', 0.07),
  jump: () => tone(300, 0.14, 'square', 0.08, 260),
  ping: () => { tone(880, 0.16, 'sine', 0.14, -500); tone(1320, 0.1, 'triangle', 0.06, -600, 0.02); },
  dash: () => tone(180, 0.12, 'sawtooth', 0.07, 400),
  hit: () => tone(140, 0.25, 'sawtooth', 0.16, -90),
  hurt: () => { tone(220, 0.3, 'sawtooth', 0.14, -150); tone(110, 0.3, 'square', 0.08, -60, 0.05); },
  coin: () => { tone(988, 0.07, 'square', 0.07); tone(1318, 0.12, 'square', 0.07, 0, 0.06); },
  bit: () => { tone(660, 0.08, 'triangle', 0.1); tone(880, 0.12, 'triangle', 0.1, 0, 0.07); },
  nope: () => tone(160, 0.18, 'square', 0.09, -40),
  door: () => { tone(120, 0.25, 'triangle', 0.14, 120); tone(240, 0.25, 'triangle', 0.1, 200, 0.1); },
  paint: () => { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.14, 'triangle', 0.1, 0, i * 0.07)); },
  card: () => { [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.18, 'sine', 0.1, 0, i * 0.09)); },
  save: () => { tone(440, 0.2, 'sine', 0.1); tone(660, 0.3, 'sine', 0.1, 0, 0.12); },
  boom: () => { tone(90, 0.5, 'sawtooth', 0.2, -60); tone(60, 0.6, 'square', 0.12, -30, 0.05); },
  win: () => { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.22, 'triangle', 0.12, 0, i * 0.12)); },
};
// Music: a pad chord + sparse notes, different scale per mood.
const MOODS: Record<string, { root: number; scale: number[]; tempo: number }> = {
  lobby: { root: 196, scale: [0, 2, 4, 7, 9], tempo: 1.6 },
  gray: { root: 147, scale: [0, 3, 5, 7, 10], tempo: 2.2 },
  color: { root: 220, scale: [0, 2, 4, 7, 9], tempo: 1.3 },
  boss: { root: 130, scale: [0, 1, 4, 5, 7], tempo: 0.7 },
};
let mood = '', timer: number | undefined;
export function setMood(m: string): void {
  if (m === mood) return; mood = m;
  if (timer) clearInterval(timer);
  if (!save.settings.music) return;
  const M = MOODS[m]; if (!M) return;
  let step = 0;
  timer = window.setInterval(() => {
    if (!save.settings.music || document.hidden) return;
    const c = ctx(); if (!c || !master) return;
    const n = M.scale[(step * 3 + Math.floor(Math.random() * 3)) % M.scale.length];
    const f = M.root * Math.pow(2, n / 12) * (step % 4 === 0 ? 0.5 : 1);
    const t = c.currentTime, o = c.createOscillator(), g = c.createGain();
    o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.045, t + 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + M.tempo * 1.6);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + M.tempo * 1.7); step++;
  }, M.tempo * 1000);
}
export function stopMusic(): void { if (timer) clearInterval(timer); mood = ''; }
export function unlockAudio(): void { ctx(); }
