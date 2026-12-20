export interface LessonState { quiz: boolean; medal: number }
export interface SaveData {
  v: 1; vlan: number; coins: number; hp: number; maxHp: number;
  abilities: Record<string, boolean>;
  lessons: Record<string, LessonState>;
  cards: string[]; paid: Record<string, boolean>; defeated: Record<string, boolean>;
  checkpoint: { floor: string; x: number; y: number };
  rooms: Record<string, boolean>; best: Record<string, number>;
  settings: { calm: boolean; music: boolean; sfx: boolean; touch: boolean };
  seenTips: Record<string, boolean>; playMs: number;
}
const KEY = 'vlan-depths-v1';
const fresh = (): SaveData => ({
  v: 1, vlan: 1, coins: 0, hp: 5, maxHp: 5, abilities: {}, lessons: {}, cards: [], paid: {}, defeated: {},
  checkpoint: { floor: 'lobby', x: 3, y: 16 }, rooms: {}, best: {},
  settings: { calm: false, music: true, sfx: true, touch: false }, seenTips: {}, playMs: 0,
});
export let save: SaveData = load();
function load(): SaveData {
  try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s && s.v === 1) return { ...fresh(), ...s, settings: { ...fresh().settings, ...s.settings } }; } catch { /* ignore */ }
  return fresh();
}
export const store = (): void => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* storage full or blocked */ } };
export function reset(): void { save = fresh(); store(); }
export const lesson = (id: string): LessonState => (save.lessons[id] ??= { quiz: false, medal: 0 });
export const lessonDone = (id: string): boolean => { const l = save.lessons[id]; return !!l && l.quiz && l.medal > 0; };
/** Pays coins once per key. Returns what was paid (0 when already paid). */
export function payOnce(key: string, n: number): number { if (save.paid[key]) return 0; save.paid[key] = true; save.coins += n; store(); return n; }
export const exportCode = (): string => btoa(unescape(encodeURIComponent(JSON.stringify(save))));
export function importCode(code: string): boolean {
  try { const s = JSON.parse(decodeURIComponent(escape(atob(code.trim())))); if (s && s.v === 1) { save = { ...fresh(), ...s }; store(); return true; } } catch { /* bad code */ }
  return false;
}
