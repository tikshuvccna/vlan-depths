/** Lesson 31, "frame train": frames ride toward the tunnel and the player is the switch. Out: tag, no tag or block. In: which VLAN gets it. */
import { sfx } from '../../sfx';
import { vlanById } from '../../data/vlans';
import { button, clock, el, hook, pick } from '../kit';
import { shell } from './shell';
import type { MiniGame } from './types';

interface Phase { dir: 'out' | 'in'; allowed: number[]; native: number; count: number }
const PHASES: Phase[][] = [
  [{ dir: 'out', allowed: [10, 20], native: 20, count: 5 }, { dir: 'out', allowed: [10, 20, 30], native: 10, count: 5 }],
  [{ dir: 'out', allowed: [10, 20, 99], native: 99, count: 7 }, { dir: 'in', allowed: [10, 20, 30], native: 30, count: 7 }],
  [{ dir: 'out', allowed: [20, 30, 99], native: 99, count: 6 }, { dir: 'in', allowed: [10, 20], native: 20, count: 6 }, { dir: 'out', allowed: [10, 30], native: 30, count: 6 }, { dir: 'in', allowed: [10, 20, 30], native: 10, count: 6 }],
];
export const trunkGame: MiniGame = (level, host, done) => {
  const s = shell(host, done), phases = PHASES[level], goal = phases.reduce((a, p) => a + p.count, 0);
  const secs = [8, 5.5, 4.2][level], lives = 3;
  let ph = 0, left = 0, combo = 0, vlan = 10, x = 0, moving = false, keys: string[] = [];
  const status = () => s.status('מסגרות ' + s.score + '/' + goal, ['טעויות ' + s.mistakes + '/' + lives, s.mistakes > 1], 'רצף ×' + combo);
  const track = el('div', 'track'), wagon = el('div', 'wagon'), msg = el('p', 'cexp'), ctl = el('div', 'gpal');
  msg.setAttribute('aria-live', 'polite');
  const answer = (): string => {
    const p = phases[ph];
    if (p.dir === 'out') return !p.allowed.includes(vlan) ? 'block' : vlan === p.native ? 'plain' : 'tag';
    return vlan === 0 ? String(p.native) : p.allowed.includes(vlan) ? String(vlan) : 'block';
  };
  const explain = (): string => {
    const p = phases[ph], a = answer();
    if (p.dir === 'out') return a === 'block' ? 'VLAN ' + vlan + ' לא ברשימת Allowed, ולכן הוא נחסם.' : a === 'plain' ? 'VLAN ' + vlan + ' הוא ה-Native, ולכן הוא עובר בלי תג.' : 'VLAN ' + vlan + ' מורשה ואינו ה-Native, ולכן הוא מקבל תג.';
    return vlan === 0 ? 'מסגרת בלי תג נכנסת ל-Native, כאן VLAN ' + p.native + '.' : a === 'block' ? 'תג ' + vlan + ' לא ברשימת Allowed, ולכן המסגרת נחסמת.' : 'התג אומר ' + vlan + ', ולכן היא נכנסת ל-VLAN ' + vlan + '.';
  };
  const spawn = () => {
    const p = phases[ph];
    const all = [10, 20, 30, 99];
    const old = vlan;
    // About a third are native and a quarter are blocked, so every rule is practised.
    const r = Math.random(), blocked = all.filter((v) => !p.allowed.includes(v));
    for (let i = 0; i < 6; i++) {
      vlan = r < 0.28 ? (p.dir === 'in' ? 0 : p.native) : r < 0.52 ? pick(blocked) : pick(p.allowed.filter((v) => v !== p.native));
      if (vlan !== old) break;
    }
    const v = vlanById(vlan || 1);
    wagon.textContent = '';
    wagon.style.setProperty('--c', v.css);
    wagon.append(el('span', '', p.dir === 'out' ? v.shape : '📦'), el('b', '', p.dir === 'out' ? 'VLAN ' + vlan : vlan ? 'תג ' + vlan : 'בלי תג'));
    wagon.className = 'wagon';
    x = 0; moving = true;
    hook().answer = answer();
    status();
  };
  const next = () => {
    if (s.over) return;
    left--;
    if (left > 0) return spawn();
    ph++;
    if (ph >= phases.length) return s.end(true, 'כל הרכבות הגיעו!', 'מיינתם ' + goal + ' מסגרות לפי Native ו-Allowed.', goal);
    start();
  };
  const act = (k: string) => {
    if (!moving || s.over) return;
    moving = false;
    if (k === answer()) {
      s.score++; combo++;
      sfx[combo % 5 ? 'bit' : 'card']();
      wagon.classList.add(k === 'block' ? 'blocked' : 'sent');
      msg.textContent = level === 0 ? explain() : combo % 5 ? '' : 'רצף של ' + combo + '!';
      status();
      const t = window.setTimeout(next, 380 / (hook().speed ?? 1));
      s.stops.push(() => clearTimeout(t));
      return;
    }
    s.mistakes++; combo = 0; sfx.nope(); status();
    wagon.classList.add('blocked');
    if (s.mistakes >= lives) return s.end(false, 'הרכבת עצרה', explain() + ' ננסה שוב?', goal);
    msg.textContent = (k ? 'לא. ' : 'המסגרת הגיעה למנהרה בלי החלטה. ') + explain();
    ctl.replaceChildren(button('slot big', 'הבנתי, ממשיכים', () => { controls(); left++; next(); }));
    hook().answer = 'continue';
  };
  const controls = () => {
    const p = phases[ph];
    const list: [string, string][] = p.dir === 'out' ? [['tag', 'עם תג'], ['plain', 'בלי תג'], ['block', 'חסימה']] : [...p.allowed.map((v) => [String(v), 'VLAN ' + v] as [string, string]), ['block', 'חסימה']];
    keys = list.map((l) => l[0]);
    ctl.replaceChildren(...list.map(([k, t], i) => { const b = button('gpb', t + '  [' + (i + 1) + ']', () => act(k)); b.dir = 'rtl'; b.dataset.k = k; if (Number(k)) b.style.setProperty('--c', vlanById(Number(k)).css); return b; }));
    msg.textContent = '';
  };
  const start = () => {
    const p = phases[ph];
    left = p.count; moving = false;
    s.body.textContent = '';
    const cfg = el('div', 'cterm'); cfg.dir = 'ltr';
    cfg.append(el('div', 'cmdline', 'switchport mode trunk'), el('div', '', 'switchport trunk allowed vlan ' + p.allowed.join(',')), el('div', '', 'switchport trunk native vlan ' + p.native));
    const intro = p.dir === 'out' ? 'יוצאים ל-Trunk: מה עושים לכל מסגרת לפני המנהרה?' : 'מגיעים מה-Trunk: לאיזה VLAN נכנסת כל מסגרת?';
    s.body.append(el('p', 'gtask', (ph ? 'ההגדרה השתנתה! ' : '') + intro), cfg, track, ctl, msg);
    track.replaceChildren(el('span', 'tunnel', p.dir === 'out' ? '🚇 Trunk' : '🔀 המתג'), wagon);
    wagon.className = 'wagon hide';
    msg.textContent = 'קראו את ההגדרה. אפשר לענות גם במקשים 1, 2, 3.';
    ctl.replaceChildren(button('slot big', 'הרכבת יוצאת', () => { sfx.click(); controls(); spawn(); }));
    hook().answer = 'continue';
    status();
  };
  const onKey = (e: KeyboardEvent) => {
    const i = Number(e.key) - 1;
    if (!moving || !keys[i]) return;
    e.preventDefault(); e.stopPropagation();
    act(keys[i]);
  };
  window.addEventListener('keydown', onKey, true);
  s.stops.push(() => window.removeEventListener('keydown', onKey, true), clock((dt) => {
    if (!moving) return;
    x += dt / secs;
    wagon.style.setProperty('--x', String(Math.min(1, x)));
    if (x >= 1) act('');
  }));
  start();
  return s.stop;
};
