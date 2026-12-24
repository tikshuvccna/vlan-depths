/** Lesson 35, "street technician": a working copy of a home router page. Read what the family needs, set it up, and let the tests judge. */
import { sfx } from '../../sfx';
import { button, clock, el, hook, pick, shuffle } from '../kit';
import { shell } from './shell';
import type { MiniGame } from './types';

type Key = 'admin' | 'remote' | 'ssid' | 'mode' | 'channel' | 'sec' | 'pass' | 'start' | 'rule' | 'dmz';
type Config = Record<Key, string>;
interface Field { key: Key; tab: string; label: string; options: string[] }
interface Test { icon: string; name: string; keys: Key[]; ok: (c: Config) => boolean; why: string }
interface House { family: string; story: string[]; start: Config; fields: Field[]; tests: Test[]; solution: Config }
const TABS = ['Setup', 'Wireless', 'Security', 'Port Forwarding', 'Administration'];
const STRONG = 'Kayak!Sunny-Lamp-82';

function house(level: number, family: string, oldPhone: boolean): House {
  const net = pick([0, 1, 7, 50]), ip = `192.168.${net}.1`, wrong = `192.168.${net + 3}.100`;
  const busy = shuffle([1, 6, 11]), free = String(busy[2]);
  const host = pick([20, 42, 60]), game = pick([['משחק הכדורגל', 'UDP 3074', 'TCP 80'], ['אתר הכיתה', 'TCP 80', 'UDP 3074']]);
  const ssid = 'Bayit-' + net;
  const r = (proto: string, h: number) => `${proto} → 192.168.${net}.${h}`;
  const best = r(game[1], host), sec = oldPhone ? 'WPA2 (AES)' : 'WPA3';
  const all: Field[] = [
    { key: 'admin', tab: 'Administration', label: 'סיסמת ניהול', options: ['admin', 'Tik-Tak-Boom-419'] },
    { key: 'ssid', tab: 'Wireless', label: 'Network Name (SSID)', options: ['default', ssid] },
    { key: 'sec', tab: 'Security', label: 'Security Mode', options: ['Disabled', 'WEP', 'WPA2 (AES)', 'WPA3'] },
    { key: 'pass', tab: 'Security', label: 'סיסמת Wi-Fi', options: ['12345678', family + '123', STRONG] },
    { key: 'channel', tab: 'Wireless', label: 'Channel (2.4 GHz)', options: ['1', '3', '6', '11'] },
    { key: 'mode', tab: 'Wireless', label: 'Network Mode', options: ['Mixed', 'AX only'] },
    { key: 'start', tab: 'Setup', label: 'DHCP Start IP (הנתב: ' + ip + ')', options: shuffle([ip, wrong, `192.168.${net}.100`]) },
    { key: 'rule', tab: 'Port Forwarding', label: 'כלל', options: ['אין כלל', ...shuffle([best, r(game[2], host), r(game[1], host + 5)])] },
    { key: 'dmz', tab: 'Port Forwarding', label: 'DMZ Host', options: ['כבוי', `192.168.${net}.${host}`] },
    { key: 'remote', tab: 'Administration', label: 'Remote Management', options: ['כבוי', 'פעיל'] },
  ];
  const use: Key[] = level === 0 ? ['admin', 'ssid', 'sec', 'pass'] : level === 1 ? ['admin', 'ssid', 'sec', 'pass', 'channel', 'mode', 'start'] : all.map((f) => f.key);
  const start: Config = { admin: 'admin', ssid: 'default', sec: pick(['Disabled', 'WEP']), pass: '12345678', channel: pick([String(busy[0]), '3']), mode: oldPhone ? 'AX only' : 'Mixed', start: pick([ip, wrong]), rule: 'אין כלל', dmz: `192.168.${net}.${host}`, remote: 'פעיל' };
  const solution: Config = { admin: 'Tik-Tak-Boom-419', ssid, sec, pass: STRONG, channel: free, mode: 'Mixed', start: `192.168.${net}.100`, rule: best, dmz: 'כבוי', remote: 'כבוי' };
  const tests: Test[] = [
    { icon: '🔐', name: 'השכן מנסה להיכנס לדף הניהול עם admin', keys: ['admin'], ok: (c) => c.admin !== 'admin', why: 'סיסמת הניהול עדיין של היצרן.' },
    { icon: '🏷️', name: 'הטלפון מחפש את הרשת ' + ssid, keys: ['ssid'], ok: (c) => c.ssid === ssid, why: 'שם הרשת (SSID) לא מה שהמשפחה ביקשה.' },
    { icon: '📱', name: oldPhone ? 'הטלפון של סבא מתחבר (802.11g, עד WPA2)' : 'הטלפון החדש מתחבר ב-WPA3', keys: ['sec', 'mode'], ok: (c) => c.sec === sec && (!oldPhone || !level || c.mode === 'Mixed'), why: oldPhone ? 'הטלפון הישן צריך WPA2 (AES)' + (level ? ' ו-Network Mode: Mixed.' : '.') : 'המשפחה ביקשה את האבטחה החדשה ביותר: WPA3.' },
    { icon: '🕵️', name: 'תוקף מנחש את סיסמת ה-Wi-Fi', keys: ['pass'], ok: (c) => c.pass === STRONG, why: 'הסיסמה קלה לניחוש. צריך ארוכה ומגוונת.' },
    { icon: '📻', name: 'בדיקת הפרעות מהשכנים', keys: ['channel'], ok: (c) => c.channel === free, why: 'השכנים על ערוצים ' + busy[0] + ' ו-' + busy[1] + '. הערוץ חופף לאחד מהם.' },
    { icon: '🎟️', name: 'הטלפון מבקש כתובת מ-DHCP', keys: ['start'], ok: (c) => c.start === `192.168.${net}.100`, why: 'הטווח חייב להיות ברשת של ' + ip + ' ולא להתחיל בכתובת של הנתב.' },
    { icon: '🎮', name: 'חבר מבחוץ פותח את ' + game[0], keys: ['rule'], ok: (c) => c.rule === best, why: 'הכלל צריך את ' + game[1] + ' אל 192.168.' + net + '.' + host + '.' },
    { icon: '🚪', name: 'זר סורק את הבית מהאינטרנט', keys: ['dmz', 'remote'], ok: (c) => c.dmz === 'כבוי' && c.remote === 'כבוי', why: 'DMZ או ניהול מרחוק פתוחים לאינטרנט.' },
  ];
  const story = ['רוצים שם רשת: ' + ssid + '.', oldPhone ? 'לסבא יש טלפון ישן: 802.11g, ותומך עד WPA2.' : 'כל המכשירים חדשים. רוצים את האבטחה החדשה ביותר.', 'מבקשים שאף אחד לא ינחש סיסמאות.'];
  if (level > 0) story.push('השכנים משתמשים בערוצים ' + busy[0] + ' ו-' + busy[1] + '.', 'הטלפונים מחוברים, אבל אין להם כתובת טובה.');
  if (level > 1) story.push('חבר צריך להגיע אל ' + game[0] + ' (' + game[1] + ') במחשב 192.168.' + net + '.' + host + '. רק לזה.', 'מישהו זר כבר ניסה להיכנס מהאינטרנט.');
  return { family, story, start, solution, fields: all.filter((f) => use.includes(f.key)), tests: tests.filter((t) => t.keys.some((k) => use.includes(k))) };
}
export const homesGame: MiniGame = (level, host, done) => {
  const s = shell(host, done), rounds = 2, lives = [4, 3, 3][level], names = shuffle(['לוי', 'כהן', 'מזרחי', 'פרץ', 'ביטון']);
  let r = 0, left = 200, live = true, tab = '';
  const oldFirst = Math.random() < 0.5;
  const status = () => s.status('בית ' + (r + 1) + '/' + rounds, ['ביקורים חוזרים ' + s.mistakes + '/' + lives, s.mistakes >= lives - 1], ...(level === 2 ? [['זמן ' + Math.ceil(left), left < 40] as [string, boolean]] : []));
  const visit = () => {
    const h = house(level, names[r], (r === 0) === oldFirst), c: Config = { ...h.start };
    live = true;
    hook().game = { solution: h.solution };
    const tabs = TABS.filter((t) => h.fields.some((f) => f.tab === t));
    tab = tabs[0];
    s.body.textContent = '';
    const card = el('div', 'grules'); card.append(el('b', '', '🏠 משפחת ' + h.family)); h.story.forEach((t) => card.append(el('div', '', '• ' + t)));
    const page = el('div', 'admin'), nav = el('div', 'atabs'), form = el('div', 'aform'), report = el('div', 'report'); nav.dir = 'ltr';
    report.setAttribute('aria-live', 'polite');
    const show = () => {
      nav.replaceChildren(...tabs.map((t) => { const b = button('atab' + (t === tab ? ' on' : ''), t, () => { tab = t; sfx.click(); show(); }); b.dataset.tab = t; return b; }));
      form.replaceChildren(...h.fields.filter((f) => f.tab === tab).map((f) => {
        const row = el('div', 'afield'); row.append(el('span', '', f.label));
        const opts = el('div', 'aopts'); opts.dir = 'ltr';
        f.options.forEach((o) => { const b = button('segb' + (c[f.key] === o ? ' on' : ''), o, () => { if (!live) return; c[f.key] = o; sfx.click(); report.textContent = ''; show(); }); b.dataset.key = f.key; b.dataset.val = o; b.setAttribute('aria-pressed', String(c[f.key] === o)); opts.append(b); });
        row.append(opts);
        return row;
      }));
    };
    const save = button('slot big', 'Save ובדיקת הבית', () => {
      if (!live) return;
      live = false; report.textContent = ''; save.disabled = true;
      let i = 0, bad = 0;
      const step = () => {
        if (s.over) return;
        const t = h.tests[i];
        if (!t) {
          save.disabled = false;
          if (!bad) {
            s.score++; sfx.card(); save.remove();
            const on = button('slot big', r + 1 < rounds ? 'לבית הבא' : 'סיום', () => { r++; if (r >= rounds) s.end(true, 'השכונה מחוברת ומוגנת!', 'הגדרתם ' + rounds + ' נתבים, וכל הבדיקות עברו.', rounds); else visit(); });
            s.body.append(on); on.scrollIntoView({ block: 'nearest' });
            return;
          }
          s.mistakes++; status();
          if (s.mistakes >= lives) return s.end(false, 'המשפחה קראה לטכנאי אחר', h.tests.filter((x) => !x.ok(c)).map((x) => x.why).join(' '), rounds);
          live = true;
          return;
        }
        const ok = t.ok(c), row = el('div', ok ? 'pass' : 'fail');
        row.append(el('span', '', (ok ? '✓ ' : '✗ ') + t.icon + ' ' + t.name));
        // On the hard level the report names the failed test only, without the reason.
        if (!ok) { bad++; if (level < 2) row.append(el('small', '', t.why)); }
        report.append(row); sfx[ok ? 'bit' : 'nope']();
        i++;
        const id = window.setTimeout(step, 420 / (hook().speed ?? 1));
        s.stops.push(() => clearTimeout(id));
      };
      step();
    });
    save.dataset.test = '1';
    page.append(nav, form);
    s.body.append(card, page, save, report);
    show(); status();
  };
  if (level === 2) s.stops.push(clock((dt) => {
    if (!live) return;
    const was = Math.ceil(left); left -= dt;
    if (Math.ceil(left) !== was) status();
    if (left <= 0) s.end(false, 'נגמר הזמן', 'עברו לשונית אחרי לשונית לפי בקשות המשפחה.', rounds);
  }));
  visit();
  return s.stop;
};
