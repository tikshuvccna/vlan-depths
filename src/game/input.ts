/** Keyboard and touch input in one place. `held` is continuous, `pressed` is true for one frame after a press. */
import { save, store } from './save';

export type Key = 'left' | 'right' | 'up' | 'down' | 'jump' | 'ping' | 'focus' | 'dash' | 'use' | 'map' | 'menu';
const held: Record<Key, boolean> = {
  left: false,
  right: false,
  up: false,
  down: false,
  jump: false,
  focus: false,
  ping: false,
  dash: false,
  use: false,
  map: false,
  menu: false,
};
const edge: Record<Key, boolean> = { ...held };

/** Actions the player may rebind, with their Hebrew names. Escape always opens the menu. */
export const ACTIONS: [Key, string][] = [
  ['left', 'שמאלה'],
  ['right', 'ימינה'],
  ['up', 'כיוון למעלה'],
  ['down', 'כיוון למטה'],
  ['jump', 'קפיצה'],
  ['ping', 'חרב'],
  ['focus', 'אור וריפוי'],
  ['dash', 'דאש'],
  ['use', 'שימוש'],
  ['map', 'מפה'],
];
/** Physical keys, so the Hebrew and English layouts behave the same. */
const DEFAULTS: Record<string, string[]> = {
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
  jump: ['Space'],
  focus: ['KeyL', 'KeyC'],
  ping: ['KeyJ', 'KeyZ'],
  dash: ['KeyK', 'Shift', 'KeyX'],
  use: ['KeyE', 'Enter'],
  map: ['KeyM'],
};
export function keysOf(k: Key): string[] {
  const mine = save.settings.keys?.[k];
  return Array.isArray(mine) && mine.length ? mine : (DEFAULTS[k] ?? []);
}
/** The physical key of an event. Events made by scripts may only carry `key`. */
export function codeOf(e: KeyboardEvent): string {
  const c = e.code || (/^[a-z]$/i.test(e.key) ? 'Key' + e.key.toUpperCase() : e.key === ' ' ? 'Space' : e.key);
  return c.replace(/^(Shift|Control|Alt)(Left|Right)$/, '$1');
}
export const isKey = (e: KeyboardEvent, k: Key): boolean => keysOf(k).includes(codeOf(e));
const NAMES: Record<string, string> = {
  ArrowLeft: '←',
  ArrowRight: '→',
  ArrowUp: '↑',
  ArrowDown: '↓',
  Space: 'רווח',
  Control: 'Ctrl',
  Comma: ',',
  Period: '.',
  Slash: '/',
  Semicolon: ';',
  Quote: "'",
  BracketLeft: '[',
  BracketRight: ']',
  Backslash: '\\',
  Minus: '-',
  Equal: '=',
  Backquote: '`',
};
export const codeName = (c: string): string => NAMES[c] ?? c.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ');
/** Name of the first key of an action, for hints and help. */
export const keyName = (k: Key): string => codeName(keysOf(k)[0] ?? '');

const RESERVED = /^(Escape|Tab|Meta.*|F\d+|ContextMenu|CapsLock|NumLock|PrintScreen|Unidentified|)$/;
/** Puts `code` in a slot of an action. A key that served another action moves here and that action gets the old key. */
export function bind(k: Key, slot: number, code: string): boolean {
  if (RESERVED.test(code)) return false;
  const all: Record<string, string[]> = {};
  for (const [a] of ACTIONS) all[a] = [...keysOf(a)];
  if (all[k].includes(code)) return true;
  const old = all[k][slot];
  for (const [a] of ACTIONS) {
    const i = all[a].indexOf(code);
    if (i < 0) continue;
    if (old) all[a][i] = old;
    else if (all[a].length > 1) all[a].splice(i, 1);
    else return false;
  }
  all[k][slot] = code;
  save.settings.keys = all;
  store();
  return true;
}
export function resetKeys(): void {
  delete save.settings.keys;
  store();
}

const action = (e: KeyboardEvent): Key | undefined => {
  const c = codeOf(e);
  if (c === 'Escape') return 'menu';
  return ACTIONS.find(([k]) => keysOf(k).includes(c))?.[0];
};
let blocked = false;
export const setInputBlocked = (b: boolean): void => {
  blocked = b;
  if (b)
    (Object.keys(held) as Key[]).forEach((k) => {
      held[k] = edge[k] = false;
    });
};
const typing = (t: EventTarget | null): boolean =>
  t instanceof HTMLElement && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA');
export function initInput(): void {
  window.addEventListener('keydown', (e) => {
    if (typing(e.target)) return;
    const k = action(e);
    if (!k || blocked) return;
    if (!e.ctrlKey && !e.metaKey) e.preventDefault();
    if (e.repeat) return;
    if (!held[k]) edge[k] = true;
    held[k] = true;
  });
  window.addEventListener('keyup', (e) => {
    const k = action(e);
    if (k) held[k] = false;
  });
  window.addEventListener('blur', () => (Object.keys(held) as Key[]).forEach((k) => (held[k] = false)));
  document.getElementById('bPause')!.onclick = () => {
    if (!blocked) edge.menu = true;
  };
  document.querySelectorAll<HTMLButtonElement>('#pad button, #btns button').forEach((b) => {
    // A touch button may hold two actions, such as aiming up and shooting.
    const keys = b.dataset.k!.split(' ') as Key[];
    const dn = (e: Event) => {
      e.preventDefault();
      if (blocked) return;
      for (const k of keys) {
        if (!held[k]) edge[k] = true;
        held[k] = true;
      }
      b.classList.add('on');
    };
    const up = (e: Event) => {
      e.preventDefault();
      for (const k of keys) held[k] = false;
      b.classList.remove('on');
    };
    b.addEventListener('pointerdown', dn);
    b.addEventListener('pointerup', up);
    b.addEventListener('pointercancel', up);
    b.addEventListener('pointerleave', up);
    b.addEventListener('contextmenu', (e) => e.preventDefault());
  });
}
export const input = {
  held: (k: Key): boolean => held[k],
  pressed: (k: Key): boolean => edge[k],
  /** Presses an action from a menu button. */
  tap: (k: Key): void => {
    edge[k] = true;
  },
  endFrame: (): void => {
    (Object.keys(edge) as Key[]).forEach((k) => (edge[k] = false));
  },
};
