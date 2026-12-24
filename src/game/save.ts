export interface LessonState { quiz: boolean; medal: number }
export interface SaveData {
  v: 1; vlan: number; coins: number; hp: number; maxHp: number;
  abilities: Record<string, boolean>;
  lessons: Record<string, LessonState>;
  cards: string[]; paid: Record<string, boolean>; defeated: Record<string, boolean>;
  checkpoint: { floor: string; x: number; y: number };
  rooms: Record<string, boolean>; best: Record<string, number>;
  settings: { calm: boolean; music: boolean; sfx: boolean; touch: boolean; admin?: boolean; lights?: boolean; keys?: Record<string, string[]> };
  seenTips: Record<string, boolean>; playMs: number;
}
const KEY = 'vlan-depths-v1';
const fresh = (): SaveData => ({
  v: 1, vlan: 1, coins: 0, hp: 5, maxHp: 5, abilities: {}, lessons: {}, cards: [], paid: {}, defeated: {},
  checkpoint: { floor: 'lobby', x: 3, y: 16 }, rooms: { 'sword:paid': true }, best: {},
  settings: { calm: false, music: true, sfx: true, touch: false }, seenTips: {}, playMs: 0,
});
/** Upgrades of the shooting era. Their price goes back to the wallet. */
const RETIRED: Record<string, number> = { magnet: 45, magnet2: 140, fan: 240, fan2: 520, pierce: 360 };
// Everything load() needs must stand above this line.
export let save: SaveData = load();
function load(): SaveData {
  try { let s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s && s.v === 1) s = { ...fresh(), ...s, settings: { ...fresh().settings, ...s.settings } } as SaveData; if (s) return modern(s); } catch { /* ignore */ }
  return fresh();
}
function modern(s: SaveData): SaveData {
  for (const [k, price] of Object.entries(RETIRED))
    if (s.abilities[k]) { delete s.abilities[k]; s.coins += price; }
  if (s.abilities.power && !s.rooms['sword:paid']) s.coins += 240;
  s.rooms['sword:paid'] = true;
  const keys = s.settings.keys;
  if (keys?.shoot) { keys.focus = keys.shoot; delete keys.shoot; }
  return s;
}
export const store = (): void => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* storage full or blocked */ } };
/** A new game keeps the settings of this device: sound, keys and manager mode. */
export function reset(): void { save = { ...fresh(), settings: save.settings }; store(); }
export const lesson = (id: string): LessonState => (save.lessons[id] ??= { quiz: false, medal: 0 });
export const lessonDone = (id: string): boolean => { const l = save.lessons[id]; return !!l && l.quiz && l.medal > 0; };
/** Is the content behind this lesson open? Manager mode opens all of it without marking lessons as done. */
export const lessonOpen = (id: string): boolean => !!save.settings.admin || lessonDone(id);
/** An easy code for teachers and testers. It is visible in the source, so it is a door handle and not a security lock. */
export const ADMIN_CODE = '1234';
export function setAdmin(on: boolean): void {
  save.settings.admin = on;
  if (!on && !lessonDone('l30')) delete save.abilities.paint;
  store();
}
/** Pays coins once per key. Returns what was paid (0 when already paid). */
export function payOnce(key: string, n: number): number { if (save.paid[key]) return 0; save.paid[key] = true; save.coins += n; store(); return n; }
export const exportCode = (): string => btoa(unescape(encodeURIComponent(JSON.stringify({ ...save, settings: { ...save.settings, admin: false } }))));
export function importCode(code: string): boolean {
  try { const s = JSON.parse(decodeURIComponent(escape(atob(code.trim())))); if (s && s.v === 1) { save = { ...fresh(), ...s, settings: { ...fresh().settings, ...s.settings, admin: false } }; modern(save); store(); return true; } } catch { /* bad code */ }
  return false;
}
