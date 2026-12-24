/** Mini-games of the lessons. Each has three levels. `playGame` returns a stop function (timers are cleared when the sheet closes). */
import { channelGame } from './play/channels';
import { detectiveGame } from './play/detective';
import { guardGame } from './play/guard';
import { homesGame } from './play/homes';
import { trunkGame } from './play/trunk';
import type { GameResult, MiniGame } from './play/types';
import { sfx } from '../sfx';
import { vlanById } from '../data/vlans';
export const LEVELS = [
  { name: 'קל', prize: 'פתיחת מעבר' },
  { name: 'בינוני', prize: 'לב נוסף' },
  { name: 'קשה', prize: 'מדליית זהב' },
];
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
const shuffle = <T,>(a: T[]): T[] => a.map((v) => [Math.random(), v] as const).sort((x, y) => x[0] - y[0]).map((p) => p[1]);

// ---------- lesson 30: paint the floor ----------
interface Dev { label: string; ico: string; vlan: number }
interface Round { devs: Dev[]; rules: string[]; create?: { options: number[]; valid: number[] } }
const ROLES: Record<number, { label: string; ico: string }[]> = {
  10: [{ label: 'מנהלת', ico: '🧑‍💼' }, { label: 'מנהל', ico: '👔' }, { label: 'מזכירה', ico: '🗂' }, { label: 'מחשב הנהלה', ico: '🖥' }],
  20: [{ label: 'עובד', ico: '💻' }, { label: 'מדפסת', ico: '🖨' }, { label: 'שרת קבצים', ico: '🗄' }, { label: 'מעבדה', ico: '🧪' }],
  30: [{ label: 'אורח', ico: '📱' }, { label: 'מקרן אורחים', ico: '📽' }, { label: 'טאבלט אורחים', ico: '📟' }],
  99: [{ label: 'ניהול מתג', ico: '🛠' }, { label: 'מצלמת ניהול', ico: '📷' }],
};
function makeRound(level: number): Round {
  const ids = level === 0 ? [10, 20] : level === 1 ? [10, 20, 30] : [10, 20, 30, 99];
  const n = level === 0 ? 6 : level === 1 ? 9 : 12;
  const devs: Dev[] = [];
  const pool = ids.map((id) => shuffle(ROLES[id]).map((r) => ({ ...r, vlan: id })));
  let k = 0;
  while (devs.length < n) { const p = pool[k % ids.length]; const d = p.pop(); if (d) devs.push(d); k++; if (k > 200) break; }
  const used = ids.filter((id) => devs.some((d) => d.vlan === id));
  const rules = used.map((id) => 'VLAN ' + id + ' (' + vlanById(id).name + '): ' + devs.filter((d) => d.vlan === id).map((d) => d.label).join(', '));
  const round: Round = { devs: shuffle(devs), rules };
  if (level === 2) round.create = { options: shuffle([...used, 1, 1002, 4095]), valid: used };
  return round;
}
const GAMES: Record<string, MiniGame> = { l30: paintGame, l31: trunkGame, l32: detectiveGame, l33: guardGame, l34: channelGame, l35: homesGame };
/** What each level of a game adds, shown on the level list. */
export const LEVEL_NOTES: Record<string, [string, string, string]> = {
  l30: ['שני VLANים, סבב אחד', 'שלושה VLANים, שלושה סבבים', 'גם יוצרים את ה-VLANים, עם שעון'],
  l31: ['מוסיפים תג, מוציאים תג או חוסמים', 'מהר יותר, וגם מסגרות שמגיעות מה-Trunk', 'ההגדרה משתנה ארבע פעמים'],
  l32: ['תקלה אחת, ורואים איפה ה-ping נעצר', 'שבע תקלות אפשריות, ארבע בדיקות לכל תיק', 'שתי תקלות יחד, עם שעון'],
  l33: ['שישה פורטים, תוקף אחד', 'טלפונים עם מחשב, ועובדים שזזים', 'מצלמות שאסור לכבות, וקצב מהיר'],
  l34: ['ארבע נקודות גישה, ערוצים 1, 6, 11', 'שכנים קבועים וערוצים מטעים', 'שני תדרים ומכשירים ישנים וחדשים'],
  l35: ['שם, הצפנה וסיסמאות', 'גם ערוץ, תאימות ו-DHCP', 'גם הפניית פורט, DMZ וניהול מרחוק, עם שעון'],
};
export function playGame(lessonId: string, level: number, host: HTMLElement, done: (r: GameResult) => void): () => void {
  return GAMES[lessonId](level, host, done);
}
function paintGame(level: number, host: HTMLElement, done: (r: GameResult) => void): () => void {
  const rounds = level === 0 ? 1 : 3, maxMiss = level === 0 ? 3 : level === 1 ? 3 : 2, timeLimit = level === 2 ? 150 : 0;
  let r = 0, miss = 0, over = false, left = timeLimit, tm: number | undefined, round = makeRound(level), assign: Record<number, number> = {}, active = 10, created = new Set<number>();
  host.textContent = '';
  const top = el('div', 'ghead'), body = el('div', 'gbody'); host.append(top, body);
  const finish = (won: boolean) => { if (over) return; over = true; if (tm) clearInterval(tm); body.textContent = ''; top.textContent = ''; body.append(el('div', 'bigicon', won ? '🏆' : '🔧'), el('h3', 'stitle', won ? 'הקומה צבועה!' : 'לא הפעם'), el('p', 'stext', won ? 'כל הפורטים במקום הנכון. אפשר לקחת פרס.' : 'ננסה שוב. כל ניסיון מתחיל מחדש.')); sfx[won ? 'win' : 'nope'](); done({ won, score: won ? rounds : r, goal: rounds, mistakes: miss }); };
  const head = () => { top.textContent = ''; top.append(el('span', '', 'סבב ' + (r + 1) + '/' + rounds), el('span', '', 'טעויות ' + miss + '/' + maxMiss), ...(timeLimit ? [el('span', left < 30 ? 'warn' : '', 'זמן ' + left)] : [])); };
  if (timeLimit) tm = window.setInterval(() => { left--; head(); if (left <= 0) finish(false); }, 1000);
  const nextRound = () => { r++; if (r >= rounds) return finish(true); round = makeRound(level); assign = {}; created = new Set(); startRound(); };
  const startRound = () => {
    head(); body.textContent = '';
    body.append(el('p', 'gtask', level === 2 ? 'שלב 1: צרו את ה-VLANים שצריך (רק מספרים תקינים). שלב 2: שייכו כל פורט.' : 'שייכו כל מכשיר לפורט ב-VLAN הנכון. בחרו צבע ואז לחצו על הפורטים.'));
    const rules = el('div', 'grules'); round.rules.forEach((t) => rules.append(el('div', '', t))); body.append(rules);
    if (round.create && created.size === 0) return stepCreate();
    stepAssign();
  };
  const stepCreate = () => {
    const box = el('div', 'gcreate'); box.append(el('p', 'stext', 'סמנו את ה-VLANים שצריך ליצור:'));
    const sel = new Set<number>(); const row = el('div', 'gpal');
    round.create!.options.forEach((o) => { const b = el('button', 'gpb', 'vlan ' + o); b.type = 'button'; b.onclick = () => { sfx.click(); if (sel.has(o)) sel.delete(o); else sel.add(o); b.classList.toggle('on', sel.has(o)); }; row.append(b); });
    const go = el('button', 'slot big', 'יצירה'); go.type = 'button';
    const msg = el('p', 'cexp');
    go.onclick = () => {
      const v = round.create!.valid; const ok = v.length === sel.size && v.every((x) => sel.has(x));
      if (ok) { sfx.bit(); sel.forEach((x) => created.add(x)); startRound(); }
      else { miss++; sfx.nope(); msg.textContent = 'לא בדיוק. צרו רק VLANים שדרושים, ובטווח תקין (VLAN 1 קיימת, 1002 שמורה, 4095 לא קיימת).'; head(); if (miss >= maxMiss) finish(false); }
    };
    box.append(row, go, msg); body.append(box);
  };
  const stepAssign = () => {
    const ids = [...new Set(round.devs.map((d) => d.vlan))].sort((a, b) => a - b);
    const pal = el('div', 'gpal');
    ids.forEach((id) => { const v = vlanById(id); const b = el('button', 'gpb' + (active === id ? ' on' : ''), v.shape + ' ' + id); b.type = 'button'; b.style.setProperty('--c', v.css); b.onclick = () => { active = id; sfx.click(); pal.querySelectorAll('.gpb').forEach((x) => x.classList.remove('on')); b.classList.add('on'); }; pal.append(b); });
    if (!ids.includes(active)) active = ids[0];
    const ports = el('div', 'gports');
    const paint = () => {
      ports.textContent = '';
      round.devs.forEach((d, i) => {
        const cur = assign[i] ?? 1, v = vlanById(cur);
        const p = el('button', 'gport'); p.type = 'button'; p.style.setProperty('--c', v.css);
        p.append(el('small', '', 'פורט ' + (i + 1)), el('span', 'gico', d.ico), el('b', '', d.label), el('i', '', v.shape + ' ' + (cur === 1 ? 'VLAN 1' : cur)));
        p.onclick = () => { assign[i] = active; sfx.paint(); paint(); };
        ports.append(p);
      });
    };
    paint();
    const check = el('button', 'slot big', 'בדיקה (פינג)'); check.type = 'button';
    const msg = el('p', 'cexp');
    check.onclick = () => {
      const bad = round.devs.map((d, i) => ({ d, i })).filter(({ d, i }) => (assign[i] ?? 1) !== d.vlan);
      if (!bad.length) { sfx.bit(); nextRound(); return; }
      miss++; sfx.nope(); head();
      msg.textContent = 'הפינג נכשל ב-' + bad.length + ' פורטים: ' + bad.slice(0, 3).map((b) => 'פורט ' + (b.i + 1) + ' (' + b.d.label + ')').join(', ') + (level === 0 ? '. בדקו שוב את הצבע של כל מכשיר.' : '.');
      if (miss >= maxMiss) finish(false);
    };
    body.append(pal, ports, check, msg);
  };
  startRound();
  return () => { over = true; if (tm) clearInterval(tm); };
}
