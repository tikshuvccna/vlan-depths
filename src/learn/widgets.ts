import { practice, SIMS } from './sims';
import { sfx } from '../sfx';
import { vlanById } from '../data/vlans';
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };

/** Six computers on a switch: press "broadcast" and watch who hears it. With colours on, only the same VLAN hears. */
function flatSwitch(host: HTMLElement, coloured: boolean): void {
  const vl = [10, 10, 20, 20, 30, 30], names = ['מנהל א', 'מנהל ב', 'עובד א', 'עובד ב', 'אורח א', 'אורח ב'];
  let src = 0, on = coloured, last = -1;
  const wrap = el('div', 'wflat'); host.append(wrap);
  const draw = () => {
    wrap.textContent = '';
    const row = el('div', 'wpcs');
    vl.forEach((v, i) => {
      const hears = last >= 0 && (!on || vl[last] === v) && i !== last, isSrc = i === last;
      const d = el('button', 'wpc' + (hears ? ' hear' : '') + (isSrc ? ' src' : '')); d.type = 'button';
      const c = on ? vlanById(v).css : '#9aa3b5';
      d.style.setProperty('--c', c);
      d.append(el('span', 'wico', '🖥'), el('b', '', names[i]), el('i', '', on ? vlanById(v).shape + ' VLAN ' + v : '○ VLAN 1'));
      d.onclick = () => { src = i; sfx.click(); fire(i); };
      row.append(d);
    });
    const bar = el('div', 'wbar');
    const b = el('button', 'slot', 'שידור (Broadcast) מ-' + names[src]); b.type = 'button'; b.onclick = () => fire(src);
    bar.append(b);
    if (coloured) { const t = el('button', 'slot' + (on ? ' on' : ''), on ? 'צבעי VLAN: דולקים' : 'צבעי VLAN: כבויים'); t.type = 'button'; t.onclick = () => { on = !on; last = -1; sfx.paint(); draw(); }; bar.append(t); }
    const heard = last >= 0 ? vl.filter((v, i) => i !== last && (!on || vl[last] === v)).length : -1;
    const msg = el('p', 'wmsg', heard < 0 ? 'לחצו על מחשב או על "שידור".' : on ? 'שמעו ' + heard + ' מתוך 5. רק מי שבצבע של השולח.' : 'שמעו כל ' + heard + ' המחשבים האחרים.');
    wrap.append(row, bar, msg);
  };
  const fire = (i: number) => { last = i; sfx.ping(); draw(); };
  draw();
}

const C = 'Switch(config)#', V = 'Switch(config-vlan)#', I = 'Switch(config-if)#', R = 'Switch(config-if-range)#';
const own: Record<string, (host: HTMLElement) => void> = {
  flat: (h) => flatSwitch(h, false),
  colors: (h) => flatSwitch(h, true),
  cli30a: practice([
    { p: C, c: 'vlan 10', why: 'נוצר VLAN 10.' },
    { p: V, c: 'name Managers', why: 'נתנו לו שם.' },
    { p: V, c: 'interface fa0/1', why: 'נכנסנו לפורט.' },
    { p: I, c: 'switchport mode access', why: 'הפורט הוא פורט גישה.' },
    { p: I, c: 'switchport access vlan 10', why: 'פורט Fa0/1 שייך עכשיו ל-VLAN 10.' },
    { p: I, c: 'interface range fa0/2 - 3', why: 'כמה פורטים בבת אחת.' },
    { p: R, c: 'switchport access vlan 10', why: 'גם Fa0/2 ו-Fa0/3 ב-VLAN 10.' },
  ]),
  cli30b: practice([
    { p: 'Switch#', c: 'show vlan brief', out: ['VLAN Name        Status  Ports', '1    default     active  Fa0/4, Fa0/5, ...', '10   Managers    active  Fa0/1, Fa0/2, Fa0/3'], why: 'רואים מי בכל VLAN.' },
    { p: 'Switch#', c: 'configure terminal', why: 'עוברים להגדרות.' },
    { p: C, c: 'interface fa0/3', why: 'הפורט שרוצים להעביר.' },
    { p: I, c: 'switchport access vlan 1', why: 'הפורט הועבר ל-VLAN 1.' },
    { p: I, c: 'exit', why: 'חזרנו להגדרות הכלליות.' },
    { p: C, c: 'no vlan 10', why: 'VLAN 10 נמחק. הפורטים Fa0/1 ו-Fa0/2 נשארו בלי VLAN פעיל עד שמשייכים אותם מחדש.' },
  ]),
};
/** Draws the interactive picture of a step. `none` leaves the space empty. */
export function mountWidget(id: string, host: HTMLElement): void {
  host.textContent = '';
  (own[id] ?? SIMS[id])?.(host);
}
