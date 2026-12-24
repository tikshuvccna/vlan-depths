/** Lesson 33, "switch room shift": attackers plug into ports and flood the MAC table. Set up the ports, then keep the switch alive in real time. */
import { sfx } from '../../sfx';
import { button, clock, el, hook, pick } from '../kit';
import { shell } from './shell';
import type { MiniGame } from './types';

type Use = 'empty' | 'pc' | 'phone' | 'cam';
interface Sec { max: number; mode: 'shutdown' | 'restrict' }
interface Port { n: number; use: Use; off: boolean; sec: Sec | null; err: boolean; attack: number; log: number }
type Tool = 'off' | 'on' | 'm1' | 'm2' | 'r1';
const USE: Record<Use, [string, string, number]> = { empty: ['🔌', 'שקע פנוי', 0], pc: ['💻', 'מחשב', 1], phone: ['☎️', 'טלפון + מחשב', 2], cam: ['📹', 'מצלמה', 1] };
const TOOLS: Record<Tool, [string, string]> = {
  off: ['⛔ shutdown', 'מכבה פורט'], m1: ['🛡️ maximum 1', 'כתובת אחת, הפרה: shutdown'], m2: ['🛡️ maximum 2', 'שתי כתובות, הפרה: shutdown'],
  r1: ['📋 maximum 1 + restrict', 'זורק ורושם, הפורט נשאר פעיל'], on: ['🔄 shutdown, no shutdown', 'מחזיר פורט כבוי'],
};
const SETUP: { uses: Use[]; tools: Tool[]; time: number; every: number }[] = [
  { uses: ['pc', 'pc', 'pc', 'empty', 'empty', 'empty'], tools: ['off', 'm1', 'on'], time: 40, every: 6 },
  { uses: ['pc', 'phone', 'pc', 'phone', 'empty', 'empty', 'empty', 'pc'], tools: ['off', 'm1', 'm2', 'on'], time: 55, every: 5 },
  { uses: ['pc', 'phone', 'cam', 'pc', 'empty', 'phone', 'cam', 'empty'], tools: ['off', 'm1', 'm2', 'r1', 'on'], time: 65, every: 4 },
];
const CAP = 40;
export const guardGame: MiniGame = (level, host, done) => {
  const s = shell(host, done), cfg = SETUP[level];
  const ports: Port[] = cfg.uses.map((use, i) => ({ n: i + 1, use, off: false, sec: null, err: false, attack: 0, log: 0 }));
  let tool: Tool = 'off', running = false, left = cfg.time, fakes = 0, service = 100, wait = 2.5, move = cfg.time * 0.4, last = 0;
  const grid = el('div', 'gports wide' + (level ? ' four' : '')), msg = el('p', 'cexp'), table = el('div', 'mactable big'), pal = el('div', 'gpal');
  msg.setAttribute('aria-live', 'polite');
  const say = (t: string) => { msg.textContent = t; };
  const legit = () => ports.reduce((a, p) => a + (p.off || p.err ? 0 : USE[p.use][2]), 0);
  const status = () => s.status(running ? 'נשאר ' + Math.ceil(left) : 'הכנה', ['טבלת MAC ' + Math.round(fakes + legit()) + '/' + CAP, fakes > CAP * 0.5], ['שירות ' + Math.round(service) + '%', service < 50]);
  const secText = (p: Port) => p.err ? 'err-disabled' : p.off ? 'shutdown' : p.sec ? 'max ' + p.sec.max + ' · ' + p.sec.mode : 'ללא הגנה';
  const cells = ports.map((p) => { const b = button('gport sw', '', () => apply(p)); b.dataset.port = String(p.n); grid.append(b); return b; });
  let sig = '';
  const paint = () => {
    const now = JSON.stringify(ports.map((p) => [p.use, p.off, p.sec, p.err, p.attack > 0, p.log]));
    if (now !== sig) {
      sig = now;
      ports.forEach((p, i) => {
        const b = cells[i], bad = p.err || (p.attack > 0 && !p.sec && !p.off);
        b.style.setProperty('--c', p.err ? '#ff5d6c' : p.off ? '#59627d' : p.sec ? '#3ddc84' : '#ffd23d');
        b.classList.toggle('alarm', bad);
        const st = el('i', '', secText(p)); st.dir = 'ltr';
        b.replaceChildren(el('small', '', 'Fa0/' + p.n), el('span', 'gico', p.attack > 0 ? '🕵️' : USE[p.use][0]), el('b', '', USE[p.use][1]), st, el('small', '', p.log ? 'הפרות: ' + p.log : ''));
      });
    }
    const f = Math.round(fakes / 2), g = Math.round(legit() / 2);
    if (table.children.length !== CAP / 2) table.replaceChildren(...Array.from({ length: CAP / 2 }, () => el('span')));
    [...table.children].forEach((c, i) => { c.className = i < g ? 'real' : i < g + f ? 'fake' : ''; });
  };
  /** Checks a port after a change: more addresses than allowed is a violation right away. */
  const check = (p: Port) => {
    if (p.off || p.err || !p.sec) return;
    const macs = USE[p.use][2] + (p.attack > 0 ? 99 : 0);
    if (macs <= p.sec.max) return;
    p.log++;
    if (p.sec.mode === 'shutdown') { p.err = true; if (p.attack <= 0) s.mistakes++; p.attack = Math.min(p.attack, 2.5); sfx.nope(); say(p.attack > 0 ? 'Fa0/' + p.n + ': הפרה! הפורט נחסם. כשהזר יתנתק, החזירו אותו.' : 'Fa0/' + p.n + ': טלפון ומחשב הם שתי כתובות, ו-maximum 1 לא מספיק.'); }
    else say('Fa0/' + p.n + ': המסגרות הזרות נזרקות ונרשמות. הפורט ממשיך לעבוד.');
  };
  const apply = (p: Port) => {
    if (s.over) return;
    if (tool === 'off') { p.off = true; p.err = false; sfx.click(); if (p.use !== 'empty') { s.mistakes++; say('Fa0/' + p.n + ' בשימוש! מי שמחובר אליו נשאר בלי רשת.'); } }
    else if (tool === 'on') {
      if (!p.off && !p.err) { say('Fa0/' + p.n + ' כבר פעיל.'); return; }
      p.off = p.err = false; sfx.ready();
      if (p.attack > 0) say('הזר עדיין מחובר ל-Fa0/' + p.n + '. קודם מחכים שינותק.'); else say('Fa0/' + p.n + ' חזר לעבוד.');
    } else {
      p.sec = tool === 'r1' ? { max: 1, mode: 'restrict' } : { max: tool === 'm1' ? 1 : 2, mode: 'shutdown' };
      sfx.bit();
      say(p.off || p.err ? 'ההגדרה נשמרה, אבל Fa0/' + p.n + ' עדיין כבוי.' : 'Fa0/' + p.n + ' מוגן: ' + secText(p));
    }
    check(p); paint(); status();
  };
  const attack = () => {
    const open = ports.filter((p) => p.attack <= 0 && !p.err && p.n !== last);
    // Attackers prefer the easiest door, but sometimes try a port in use.
    const easy = open.filter((p) => !p.off && !p.sec);
    const p = pick(easy.length && Math.random() < 0.7 ? easy : open.length ? open : ports);
    last = p.n; p.attack = 5; sfx.ping();
    if (p.off) say('🕵️ ניסה את Fa0/' + p.n + ', אבל הפורט כבוי. מצוין!');
    else if (!p.sec) { say('🕵️ מציף את הטבלה מ-Fa0/' + p.n + '! הגנו על הפורט.'); sfx.nope(); }
    check(p);
  };
  const shuffleRoom = () => {
    const free = ports.filter((p) => p.use === 'empty' && p.attack <= 0), busy = ports.filter((p) => p.use === 'pc' && p.attack <= 0);
    if (level > 0 && busy.length > 1 && Math.random() < 0.4) { const p = pick(busy); p.use = 'empty'; p.sec = null; say('📢 העובד ב-Fa0/' + p.n + ' עזב. השקע פנוי עכשיו.'); }
    else if (free.length) { const p = pick(free); p.use = level > 0 && Math.random() < 0.5 ? 'phone' : 'pc'; p.sec = null; say('📢 ציוד חדש ב-Fa0/' + p.n + ': ' + USE[p.use][1] + '. צריך להדליק ולהגן.'); }
    sfx.card();
  };
  const tick = (dt: number) => {
    if (!running) return;
    left -= dt; wait -= dt; move -= dt;
    if (wait <= 0) { attack(); wait = cfg.every * (0.8 + Math.random() * 0.4); }
    if (move <= 0) { shuffleRoom(); move = cfg.time * 0.35; }
    let down = 0, flooding = false;
    for (const p of ports) {
      if (p.attack > 0) { p.attack -= dt; if (!p.off && !p.err && !p.sec) { fakes += 3.4 * dt; flooding = true; } if (p.attack <= 0 && p.err) say('הזר נותק מ-Fa0/' + p.n + '. אפשר להחזיר את הפורט.'); }
      if (p.use !== 'empty' && (p.off || p.err)) down += p.use === 'cam' ? 2 : 1;
    }
    if (!flooding) fakes = Math.max(0, fakes - 0.9 * dt);
    service = Math.min(100, Math.max(0, service + (down ? -[2, 2.4, 2.5][level] * down : 2) * dt));
    hook().game = { ports, running, left };
    paint(); status();
    if (fakes + legit() >= CAP) return s.end(false, 'הטבלה התמלאה', 'המתג מציף את כל הפורטים, והתוקף רואה הכול. הגנו על כל פורט, וכבו את הפנויים.', cfg.time);
    if (service <= 0) return s.end(false, 'העובדים בלי רשת', 'יותר מדי פורטים בשימוש היו כבויים. החזירו פורט אחרי שהזר מתנתק.', cfg.time);
    if (left <= 0) { s.score = cfg.time; s.end(true, 'המשמרת הסתיימה!', 'טבלת ה-MAC נקייה והעובדים מחוברים. שירות: ' + Math.round(service) + '%.', cfg.time); }
  };
  const setTool = (t: Tool) => { tool = t; pal.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.tool === t)); say(TOOLS[t][1]); };
  cfg.tools.forEach((t) => { const b = button('gpb', TOOLS[t][0], () => { sfx.click(); setTool(t); }); b.dataset.tool = t; b.style.setProperty('--c', '#35c8ff'); pal.append(b); });
  const go = button('slot big', 'מתחילים משמרת', () => { running = true; go.remove(); sfx.ready(); say('המשמרת התחילה. שימו לב לשקעים.'); });
  go.dataset.go = '1';
  const goals = ['כבו שקעים פנויים והגבילו מחשבים לכתובת אחת.', 'טלפון ומחשב על אותו פורט צריכים maximum 2.', 'המצלמות חייבות לעבוד גם בזמן הפרה, ולכן שם מתאים restrict.'];
  s.body.append(el('p', 'gtask', 'בחרו כלי ולחצו על פורטים. ' + goals.slice(0, level + 1).join(' ')), pal, grid, table, msg, go);
  hook().game = { ports, running, left };
  s.stops.push(clock(tick));
  setTool('off'); paint(); status();
  return s.stop;
};
