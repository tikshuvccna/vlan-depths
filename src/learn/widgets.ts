import type { WidgetId } from './content';
import { sfx } from '../sfx';
import { VLANS, vlanById } from '../data/vlans';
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

interface Cmd { c: string; out: string[] }
function cli(host: HTMLElement, cmds: Cmd[], prompt0 = 'Switch#'): void {
  const box = el('div', 'wcli'); host.append(box);
  const term = el('div', 'cterm'); term.dir = 'ltr';
  const bar = el('div', 'wcmds'); bar.dir = 'ltr';
  let n = 0;
  const line = (t: string, cls = '') => { const d = el('div', cls, t); term.append(d); term.scrollTop = term.scrollHeight; };
  line(prompt0);
  const paint = () => {
    bar.textContent = '';
    const c = cmds[n];
    if (!c) { const r = el('button', 'slot', 'מההתחלה'); r.type = 'button'; r.onclick = () => { n = 0; term.textContent = ''; line(prompt0); paint(); }; bar.append(r); return; }
    const b = el('button', 'wcmd', c.c); b.type = 'button';
    b.onclick = () => { sfx.click(); line('> ' + c.c, 'cmdline'); c.out.forEach((o) => line(o)); n++; paint(); };
    bar.append(b);
  };
  paint(); box.append(term, bar);
}
export function mountWidget(id: WidgetId, host: HTMLElement): void {
  host.textContent = '';
  if (id === 'flat') flatSwitch(host, false);
  else if (id === 'colors') flatSwitch(host, true);
  else if (id === 'cli30a') cli(host, [
    { c: 'vlan 10', out: ['Switch(config-vlan)#'] },
    { c: 'name Managers', out: ['Switch(config-vlan)#'] },
    { c: 'interface fastethernet0/1', out: ['Switch(config-if)#'] },
    { c: 'switchport mode access', out: ['Switch(config-if)#'] },
    { c: 'switchport access vlan 10', out: ['Switch(config-if)#', 'פורט 0/1 שייך עכשיו ל-VLAN 10'] },
    { c: 'interface range fastethernet0/2-3', out: ['Switch(config-if-range)#', 'אפשר להגדיר כמה פורטים בבת אחת'] },
  ], 'Switch(config)#');
  else if (id === 'cli30b') cli(host, [
    { c: 'show vlan brief', out: ['VLAN Name        Status  Ports', '1    default     active  Fa0/4-24', '10   Managers    active  Fa0/1-3', '1002 fddi-default act/unsup', '1005 trnet-default act/unsup'] },
    { c: 'interface fastethernet0/3', out: ['Switch(config-if)#'] },
    { c: 'switchport access vlan 1', out: ['Switch(config-if)#', 'הפורט הועבר חזרה ל-VLAN 1'] },
    { c: 'no vlan 10', out: ['VLAN 10 נמחקה. פורטים 0/1-2 נשארו בלי VLAN פעילה עד שמשייכים אותם מחדש'] },
  ]);
  void VLANS;
}
