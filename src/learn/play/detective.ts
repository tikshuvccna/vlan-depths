/** Lesson 32, "ping detective": a ping between VLANs fails. Read real command output, find the fault and fix it. */
import { sfx } from '../../sfx';
import { vlanById } from '../../data/vlans';
import { button, clock, el, hook, Net, shuffle, terminal } from '../kit';
import { shell } from './shell';
import type { MiniGame } from './types';

type Fault = 'gw' | 'port' | 'trunk' | 'allowed' | 'shut' | 'enc' | 'subip';
interface FaultInfo { stop: 'p1' | 'sw' | 'r'; fix: string; why: string }
const FAULTS: Record<Fault, FaultInfo> = {
  gw: { stop: 'p1', fix: 'PC10: Default Gateway = 192.168.10.1', why: 'השער חייב להיות ברשת של PC10.' },
  port: { stop: 'sw', fix: 'SW1 Fa0/1: switchport access vlan 10', why: 'PC10 היה מחובר לפורט ב-VLAN הלא נכון.' },
  trunk: { stop: 'sw', fix: 'SW1 Gi0/1: switchport mode trunk', why: 'הפורט לנתב חייב להעביר את כל ה-VLANים.' },
  allowed: { stop: 'r', fix: 'SW1 Gi0/1: switchport trunk allowed vlan 10,20', why: 'VLAN 20 לא היה מורשה ב-Trunk.' },
  shut: { stop: 'r', fix: 'R1 Gi0/0: no shutdown', why: 'הממשק הפיזי היה כבוי, ואיתו תתי-הממשקים.' },
  enc: { stop: 'r', fix: 'R1 Gi0/0.20: encapsulation dot1Q 20 + ip address', why: 'תת-הממשק ציפה לתג 30 במקום 20.' },
  subip: { stop: 'r', fix: 'R1 Gi0/0.20: ip address 192.168.20.1 255.255.255.0', why: 'כתובת השער של VLAN 20 הייתה ברשת אחרת.' },
};
const CLASH: Partial<Record<Fault, Fault[]>> = { trunk: ['allowed'], allowed: ['trunk'], enc: ['subip'], subip: ['enc'] };
type Inspect = [string, string, string, (f: Set<Fault>) => string[]];
const INSPECT: Inspect[] = [
  ['ipconfig', 'PC10', 'C:\\>', (f) => ['IPv4 Address. . . : 192.168.10.11', 'Subnet Mask . . . : 255.255.255.0', 'Default Gateway . : ' + (f.has('gw') ? '192.168.20.1' : '192.168.10.1')]],
  ['show vlan brief', 'SW1', 'SW1#', (f) => ['VLAN Name      Status  Ports', '1    default   active  ' + (f.has('port') ? 'Fa0/1, ' : '') + 'Fa0/3, Fa0/4 ...', '10   STUDENTS  active  ' + (f.has('port') ? '' : 'Fa0/1'), '20   TEACHERS  active  Fa0/2']],
  ['show interfaces trunk', 'SW1', 'SW1#', (f) => f.has('trunk') ? ['(no output)'] : ['Port   Mode  Encapsulation  Status    Native vlan', 'Gi0/1  on    802.1q         trunking  1', 'Port   Vlans allowed on trunk', 'Gi0/1  ' + (f.has('allowed') ? '10' : '10,20')]],
  ['show ip interface brief', 'R1', 'R1#', (f) => { const st = f.has('shut') ? 'administratively down down' : 'up   up'; return ['Interface   IP-Address     Status', 'Gi0/0       unassigned     ' + st, 'Gi0/0.10    192.168.10.1   ' + st, 'Gi0/0.20    ' + (f.has('subip') ? '192.168.30.1   ' : '192.168.20.1   ') + st]; }],
  ['show running-config', 'R1', 'R1#', (f) => ['interface GigabitEthernet0/0.10', ' encapsulation dot1Q 10', 'interface GigabitEthernet0/0.20', ' encapsulation dot1Q ' + (f.has('enc') ? '30' : '20')]],
];
export const detectiveGame: MiniGame = (level, host, done) => {
  const s = shell(host, done), cases = [3, 4, 3][level], perCase = level === 2 ? 2 : 1, lives = 3;
  const budget = [99, 4, 99][level];
  const pool: Fault[] = level === 0 ? ['gw', 'trunk', 'shut', 'enc'] : ['gw', 'port', 'trunk', 'allowed', 'shut', 'enc', 'subip'];
  let queue = shuffle(pool), faults = new Set<Fault>(), looks = budget, left = [0, 0, 210][level], n = 0, busy = false, live = true;
  let net: Net, term: ReturnType<typeof terminal>, msg: HTMLElement;
  const status = () => s.status('תיק ' + Math.min(cases, n + 1) + '/' + cases, ['טעויות ' + s.mistakes + '/' + lives, s.mistakes > 1], ...(budget < 99 ? [['בדיקות ' + looks, looks < 2] as [string, boolean]] : []), ...(level === 2 ? [['זמן ' + Math.ceil(left), left < 40] as [string, boolean]] : []));
  const draw = () => {
    faults = new Set();
    while (faults.size < perCase) {
      if (!queue.length) queue = shuffle(pool);
      const f = queue.find((q) => !faults.has(q) && ![...faults].some((g) => CLASH[g]?.includes(q))) ?? queue[0];
      queue.splice(queue.indexOf(f), 1);
      faults.add(f);
    }
    looks = budget; busy = false; live = true;
    hook().game = { faults, fix: (f: Fault) => FAULTS[f].fix };
    s.body.textContent = '';
    s.body.append(el('p', 'gtask', 'PC10 לא מצליח לעשות ping ל-PC20. ' + (perCase > 1 ? 'יש שתי תקלות. ' : 'יש תקלה אחת. ') + (budget < 99 ? 'מותר להריץ ' + budget + ' בדיקות. ' : '') + 'בדקו, ואז בחרו תיקון.'));
    net = new Net(s.body, 640, 190, 'PC10, מתג, נתב ו-PC20');
    net.node('p1', 70, 125, '💻', 'PC10', '192.168.10.11', vlanById(10).css).node('sw', 260, 125, '🔀', 'SW1', 'Fa0/1, Fa0/2, Gi0/1').node('r', 440, 40, '🌐', 'R1', 'Gi0/0', '#ffa94d').node('p2', 580, 125, '💻', 'PC20', '192.168.20.11', vlanById(20).css);
    net.link('p1', 'sw').link('sw', 'r', 'trunk').link('sw', 'p2');
    const cols = el('div', 'gcols'), a = el('div'), b = el('div');
    a.append(el('b', 'colhead', '🔎 בדיקות'));
    const looksRow = el('div', 'wcmds'); looksRow.dir = 'ltr';
    INSPECT.forEach(([c, dev, prompt, out]) => {
      const btn = button('wcmd', dev + '  ' + c, () => {
        if (!live) return;
        if (looks <= 0) { sfx.nope(); msg.textContent = 'נגמרו הבדיקות. לפי מה שראיתם, מה התקלה?'; return; }
        looks--; sfx.click(); term.clear(); term.line(prompt + ' ' + c, 'cmdline'); out(faults).forEach((l) => term.line(l)); btn.classList.add('used'); status();
      });
      looksRow.append(btn);
    });
    a.append(looksRow); term = terminal(a);
    b.append(el('b', 'colhead', '🛠️ תיקונים'));
    const fixes = el('div', 'fixes'); fixes.dir = 'ltr';
    shuffle(pool).forEach((f) => { const btn = button('wcmd', FAULTS[f].fix, () => void repair(f, btn)); fixes.append(btn); });
    b.append(fixes);
    cols.append(a, b);
    msg = el('p', 'cexp'); msg.setAttribute('aria-live', 'polite');
    s.body.append(cols, msg);
    status();
    if (level === 0) void ping();
  };
  /** Shows how far a ping gets. The first broken stop on the way wins. */
  const ping = async () => {
    const order: Fault[] = ['gw', 'port', 'trunk', 'shut', 'subip', 'enc', 'allowed'];
    const f = order.find((o) => faults.has(o));
    const full = ['p1', 'sw', 'r', 'sw', 'p2'], stop = f ? FAULTS[f].stop : 'p2';
    net.clearMarks();
    const path = full.slice(0, full.indexOf(stop) + 1);
    if (path.length < 2) path.push(path[0]);
    if (!(await net.fly(path, 'ping', '#ffd23d', 0.45))) return false;
    net.mark(stop, f ? 'bad' : 'good');
    return true;
  };
  const repair = async (f: Fault, btn: HTMLButtonElement) => {
    if (!live || busy || s.over) return;
    if (!faults.has(f)) {
      s.mistakes++; sfx.nope(); btn.disabled = true;
      msg.textContent = 'ה-ping עדיין נכשל. החלק הזה היה תקין, וזה נספר כטעות.';
      status();
      if (s.mistakes >= lives) s.end(false, 'התיק נשאר פתוח', 'התקלה הייתה: ' + [...faults].map((x) => FAULTS[x].why).join(' '), cases);
      return;
    }
    faults.delete(f); btn.disabled = true; btn.classList.add('fixed'); sfx.bit();
    if (faults.size) { msg.textContent = 'נכון! ' + FAULTS[f].why + ' נשארה עוד תקלה.'; return; }
    busy = true; live = false;
    msg.textContent = 'נכון! ' + FAULTS[f].why;
    if (!(await ping()) || s.over) return;
    sfx.card(); s.score++; n++;
    if (n >= cases) return s.end(true, 'כל התיקים נסגרו!', 'קראתם פלט, מצאתם את התקלות וה-ping עובר.', cases);
    msg.append(' ', button('slot big', 'לתיק הבא', () => { sfx.click(); draw(); }));
  };
  if (level === 2) s.stops.push(clock((dt) => {
    if (!live) return;
    const was = Math.ceil(left); left -= dt;
    if (Math.ceil(left) !== was) status();
    if (left <= 0) s.end(false, 'נגמר הזמן', 'התקלה הייתה: ' + [...faults].map((x) => FAULTS[x].why).join(' '), cases);
  }));
  s.stops.push(() => net?.stop());
  draw();
  return s.stop;
};
