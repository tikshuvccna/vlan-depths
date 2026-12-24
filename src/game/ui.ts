/** Small DOM helpers: toast, dialogue bubble, hint, HUD. */
import { save } from './save';
import { vlanById } from '../data/vlans';
const $ = (id: string) => document.getElementById(id) as HTMLElement;
let toastT: number | undefined, sayT: number | undefined;
export function toast(t: string, ms = 2600): void {
  const e = $('toast');
  e.textContent = t;
  e.classList.add('show');
  clearTimeout(toastT);
  toastT = window.setTimeout(() => e.classList.remove('show'), ms);
}
export function say(who: string, t: string, ms = 4200): void {
  const e = $('say');
  e.textContent = '';
  const b = document.createElement('b');
  b.textContent = who;
  const p = document.createElement('span');
  p.textContent = t;
  e.append(b, p);
  e.classList.remove('hide');
  clearTimeout(sayT);
  sayT = window.setTimeout(() => e.classList.add('hide'), ms);
}
export const hideSay = (): void => $('say').classList.add('hide');
/** Name card of a guardian. */
export function bossCard(name: string, line: string): void {
  let e = document.getElementById('bosscard');
  if (!e) {
    e = document.createElement('div');
    e.id = 'bosscard';
    e.innerHTML = '<b></b><i></i><span></span>';
    document.body.append(e);
  }
  e.querySelector('b')!.textContent = name;
  e.querySelector('span')!.textContent = line;
  e.classList.remove('show');
  void e.offsetWidth;
  e.classList.add('show');
}
let hintEl: HTMLElement | null = null;
export function hint(t: string | null, sx = 0, sy = 0): void {
  if (!hintEl) {
    hintEl = document.createElement('div');
    hintEl.id = 'hint';
    document.body.append(hintEl);
  }
  if (!t) {
    hintEl.classList.remove('show');
    return;
  }
  if (hintEl.textContent !== t) hintEl.textContent = t;
  hintEl.classList.add('show');
  const pad = hintEl.offsetWidth / 2 + 5;
  hintEl.style.left = Math.max(pad, Math.min(innerWidth - pad, sx)) + 'px';
  hintEl.style.top = sy + 'px';
}
let last = '';
export function hud(floorTitle: string, vlan: number, energy: number, ready: boolean, magnet = 0): void {
  const key = [save.hp, save.maxHp, save.coins, floorTitle, vlan, energy, ready, save.cards.length, save.settings.admin, magnet].join('|');
  if (key === last) return;
  last = key;
  $('charge').textContent = '◆'.repeat(energy) + '◇'.repeat(3 - energy);
  $('charge').classList.toggle('lit', energy === 3);
  $('magnet').textContent = magnet ? '⊃ ' + magnet : '';
  $('magnet').classList.toggle('hide', !magnet);
  $('dash').classList.toggle('ready', ready);
  $('powers').textContent = [
    save.abilities.wings ? '✦' : '',
    save.abilities.flare ? '☄' : '',
    save.abilities.bloom ? '❀' : '',
  ].join('');
  const h = $('hearts');
  h.textContent = '';
  for (let i = 0; i < save.maxHp; i++) {
    const s = document.createElement('i');
    s.className = i < save.hp ? 'full' : '';
    h.append(s);
  }
  const v = vlanById(vlan),
    vb = $('vbadge');
  vb.textContent = v.shape + ' VLAN ' + v.id;
  vb.style.setProperty('--c', v.css);
  $('bits').textContent = save.coins + ' ביטים';
  $('where').textContent = floorTitle + (save.settings.admin ? ' · מנהל' : '');
}
export const hudRefresh = (): void => {
  last = '';
};
export function showHud(on: boolean): void {
  for (const id of ['hud', 'bPause']) $(id).classList.toggle('hide', !on);
  const touch = on && (save.settings.touch || matchMedia('(pointer: coarse)').matches);
  for (const id of ['pad', 'btns']) $(id).classList.toggle('hide', !touch);
}
