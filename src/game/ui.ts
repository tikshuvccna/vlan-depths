/** Small DOM helpers: toast, dialogue bubble, hint, HUD. */
import { save } from './save';
import { vlanById } from '../data/vlans';
const $ = (id: string) => document.getElementById(id) as HTMLElement;
let toastT: number | undefined, sayT: number | undefined;
export function toast(t: string, ms = 2600): void { const e = $('toast'); e.textContent = t; e.classList.add('show'); clearTimeout(toastT); toastT = window.setTimeout(() => e.classList.remove('show'), ms); }
export function say(who: string, t: string, ms = 4200): void { const e = $('say'); e.textContent = ''; const b = document.createElement('b'); b.textContent = who; const p = document.createElement('span'); p.textContent = t; e.append(b, p); e.classList.remove('hide'); clearTimeout(sayT); sayT = window.setTimeout(() => e.classList.add('hide'), ms); }
export const hideSay = (): void => $('say').classList.add('hide');
let hintEl: HTMLElement | null = null;
export function hint(t: string | null, sx = 0, sy = 0): void {
  if (!hintEl) { hintEl = document.createElement('div'); hintEl.id = 'hint'; document.body.append(hintEl); }
  if (!t) { hintEl.classList.remove('show'); return; }
  hintEl.textContent = t; hintEl.style.left = sx + 'px'; hintEl.style.top = sy + 'px'; hintEl.classList.add('show');
}
let last = '';
export function hud(floorTitle: string, vlan: number): void {
  const key = [save.hp, save.maxHp, save.coins, floorTitle, vlan].join('|'); if (key === last) return; last = key;
  const h = $('hearts'); h.textContent = '';
  for (let i = 0; i < save.maxHp; i++) { const s = document.createElement('i'); s.className = i < save.hp ? 'full' : ''; h.append(s); }
  const v = vlanById(vlan), vb = $('vbadge'); vb.textContent = v.shape + ' VLAN ' + v.id; vb.style.setProperty('--c', v.css);
  $('bits').textContent = save.coins + ' ביטים'; $('where').textContent = floorTitle;
}
export const hudRefresh = (): void => { last = ''; };
export function showHud(on: boolean): void { for (const id of ['hud', 'bPause']) $(id).classList.toggle('hide', !on); const touch = on && (save.settings.touch || matchMedia('(pointer: coarse)').matches); for (const id of ['pad', 'btns']) $(id).classList.toggle('hide', !touch); }
