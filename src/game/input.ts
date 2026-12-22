/** Keyboard and touch input in one place. `held` is continuous, `pressed` is true for one frame after a press. */
export type Key = 'left' | 'right' | 'jump' | 'shoot' | 'ping' | 'dash' | 'use' | 'map' | 'menu';
const held: Record<Key, boolean> = {
  left: false,
  right: false,
  jump: false,
  shoot: false,
  ping: false,
  dash: false,
  use: false,
  map: false,
  menu: false,
};
const edge: Record<Key, boolean> = { ...held };
const MAP: Record<string, Key> = {
  ArrowLeft: 'left',
  a: 'left',
  A: 'left',
  ArrowRight: 'right',
  d: 'right',
  D: 'right',
  ArrowUp: 'jump',
  w: 'jump',
  W: 'jump',
  ' ': 'jump',
  l: 'shoot',
  L: 'shoot',
  j: 'ping',
  J: 'ping',
  z: 'ping',
  Z: 'ping',
  k: 'dash',
  K: 'dash',
  Shift: 'dash',
  x: 'dash',
  X: 'dash',
  e: 'use',
  E: 'use',
  Enter: 'use',
  ArrowDown: 'use',
  s: 'use',
  S: 'use',
  m: 'map',
  M: 'map',
  Escape: 'menu',
};
// Hebrew keyboard layout letters on the same physical keys (ש=a, ד=s, ג=d, ע=e, כ=k, ח=j)
const HE: Record<string, Key> = { ש: 'left', ג: 'right', ח: 'ping', ל: 'dash', כ: 'dash', ע: 'use', צ: 'map' };
const action = (e: KeyboardEvent) => MAP[e.key] ?? MAP[e.code.replace(/^Key/, '')] ?? HE[e.key];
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
    if (!k) return;
    if (blocked || e.repeat) return;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(e.key)) e.preventDefault();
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
    const k = b.dataset.k as Key;
    const dn = (e: Event) => {
      e.preventDefault();
      if (blocked) return;
      if (!held[k]) edge[k] = true;
      held[k] = true;
      b.classList.add('on');
    };
    const up = (e: Event) => {
      e.preventDefault();
      held[k] = false;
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
  endFrame: (): void => {
    (Object.keys(edge) as Key[]).forEach((k) => (edge[k] = false));
  },
};
