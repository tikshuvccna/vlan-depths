/** Lesson 34, "wave planners": a floor plan of access points. Neighbouring points need channels that do not overlap, and clients need a band they support. */
import { sfx } from '../../sfx';
import { bidi, button, clock, el, hook, pick, shuffle, svg } from '../kit';
import { shell } from './shell';
import type { MiniGame } from './types';

type Need = 'any' | 'only24' | 'only5';
export interface Ap { x: number; y: number; ch: number; fixed: boolean; need: Need; client: string }
const RANGE = 30;
const is5 = (c: number) => c >= 36;
/** Two channels disturb each other in the same band when they are fewer than five numbers apart. In 5 GHz only the same channel does. */
export const overlap = (a: number, b: number): boolean => a > 0 && b > 0 && is5(a) === is5(b) && (is5(a) ? a === b : Math.abs(a - b) < 5);
const near = (a: Ap, b: Ap) => Math.hypot(a.x - b.x, a.y - b.y) < RANGE;
const fits = (a: Ap, c: number) => a.need === 'any' || (a.need === 'only5') === is5(c);
/** Finds one full plan, or null. */
export function solve(aps: Ap[], chans: number[]): number[] | null {
  const r = aps.map((a) => (a.fixed ? a.ch : 0));
  const go = (i: number): boolean => {
    if (i === aps.length) return true;
    if (aps[i].fixed) return go(i + 1);
    for (const c of chans) {
      if (!fits(aps[i], c) || aps.some((b, j) => j !== i && r[j] && near(aps[i], b) && overlap(c, r[j]))) continue;
      r[i] = c;
      if (go(i + 1)) return true;
      r[i] = 0;
    }
    return false;
  };
  return go(0) ? r : null;
}
const OLD = ['מחשב ישן · 802.11g', 'מדפסת · 802.11b', 'חיישן · 802.11g'], NEW5 = ['מקרן · 802.11ac', 'מסך · 802.11a', 'מצלמה · 802.11ac'], DUAL = ['טלפון · 802.11ax', 'מחשב · 802.11n', 'טאבלט · 802.11ax'];
function plan(level: number): Ap[] {
  const n = [4, 7, 8][level], base = [1, 6, 11], five = [36, 40, 44];
  for (let t = 0; t < 4000; t++) {
    const aps: Ap[] = [];
    for (let k = 0; k < 400 && aps.length < n; k++) {
      const p = { x: 12 + Math.random() * 76, y: 11 + Math.random() * 36, ch: 0, fixed: false, need: 'any' as Need, client: '' };
      if (aps.every((a) => Math.hypot(a.x - p.x, a.y - p.y) > 16)) aps.push(p);
    }
    if (aps.length < n) continue;
    let edges = 0;
    aps.forEach((a, i) => aps.slice(i + 1).forEach((b) => { if (near(a, b)) edges++; }));
    if (edges < [4, 10, 14][level] || !aps.every((a) => aps.some((b) => a !== b && near(a, b)))) continue;
    if (level === 1) { const f = shuffle(aps).slice(0, 2); f.forEach((a, i) => { a.fixed = true; a.ch = shuffle(base)[i]; a.client = 'של השכנים'; }); if (near(f[0], f[1]) && f[0].ch === f[1].ch) continue; }
    if (level === 2) {
      if (solve(aps, base)) continue; // 2.4 GHz alone must not be enough
      aps.forEach((a) => { const r = Math.random(); a.need = r < 0.38 ? 'only24' : r < 0.52 ? 'only5' : 'any'; a.client = pick(a.need === 'only24' ? OLD : a.need === 'only5' ? NEW5 : DUAL); });
      if (!solve(aps, [...base, ...five])) continue;
    } else if (!solve(aps, base)) continue;
    return aps;
  }
  // Practically unreachable: a plain square that always has a plan.
  return [[20, 14], [44, 14], [20, 38], [44, 38]].map(([x, y]) => ({ x, y, ch: 0, fixed: false, need: 'any', client: '' }));
}
const COL: Record<number, string> = { 0: '#59627d', 1: '#3ddc84', 3: '#c3d94e', 6: '#35c8ff', 9: '#b48cff', 11: '#ff6fb5', 36: '#ffd23d', 40: '#ffa94d', 44: '#ff7a59' };
export const channelGame: MiniGame = (level, host, done) => {
  const s = shell(host, done), rounds = 2, lives = 3;
  const chans = [[1, 6, 11], [1, 3, 6, 9, 11], [1, 6, 11, 36, 40, 44]][level];
  let r = 0, aps: Ap[] = [], ch = 1, left = 170, live = true, shown = level === 0;
  const status = () => s.status('בניין ' + (r + 1) + '/' + rounds, ...(level ? [['בדיקות שנכשלו ' + s.mistakes + '/' + lives, s.mistakes > 1] as [string, boolean]] : []), ...(level === 2 ? [['זמן ' + Math.ceil(left), left < 40] as [string, boolean]] : []));
  const problems = () => {
    const pairs: [number, number][] = [], band: number[] = [];
    aps.forEach((a, i) => { aps.forEach((b, j) => { if (j > i && near(a, b) && overlap(a.ch, b.ch)) pairs.push([i, j]); }); if (a.ch && !a.fixed && !fits(a, a.ch)) band.push(i); });
    return { pairs, band, empty: aps.filter((a) => !a.ch).length };
  };
  const round = () => {
    aps = plan(level); live = true; shown = level === 0;
    hook().game = { solution: solve(aps, level === 2 ? chans : [1, 6, 11]) };
    s.body.textContent = '';
    s.body.append(el('p', 'gtask', ['תנו לכל נקודת גישה ערוץ. נקודות שהעיגולים שלהן מחוברים בקו צריכות ערוצים שלא חופפים.', 'שימו לב: שתי נקודות אפורות שייכות לשכנים ואי אפשר לשנות אותן. החפיפות נחשפות רק בבדיקה.', 'ב-2.4 GHz אין מספיק ערוצים לבניין הזה. העבירו ל-5 GHz רק נקודות שהמכשיר שלהן תומך בכך.'][level]));
    const pal = el('div', 'gpal');
    chans.forEach((c) => { const b = button('gpb' + (c === ch ? ' on' : ''), (level === 2 ? (is5(c) ? '5 GHz · ' : '2.4 GHz · ') : '') + c, () => { ch = c; sfx.click(); pal.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); }); b.style.setProperty('--c', COL[c]); b.dataset.ch = String(c); pal.append(b); });
    if (!chans.includes(ch)) ch = chans[0];
    const map = svg('svg', { viewBox: '0 0 100 60', class: 'plan', role: 'group', 'aria-label': 'תוכנית הבניין' });
    const msg = el('p', 'cexp'); msg.setAttribute('aria-live', 'polite');
    const draw = (won = false) => {
      map.textContent = '';
      for (const d of ['M1 1H99V59H1Z', 'M34 1V22M34 34V59M67 1V26M67 40V59M1 30H22M46 30H56M80 30H99']) map.append(svg('path', { d, class: 'wall' }));
      const all = problems(), bad = shown ? all : { pairs: [] as [number, number][], band: [] as number[] };
      aps.forEach((a) => map.append(svg('circle', { cx: a.x, cy: a.y, r: RANGE / 2, fill: COL[a.ch], class: 'cover2' + (won ? ' won' : '') })));
      aps.forEach((a, i) => aps.forEach((b, j) => { if (j > i && near(a, b)) map.append(svg('line', { x1: a.x, y1: a.y, x2: b.x, y2: b.y, class: 'pair' + (bad.pairs.some((p) => p[0] === i && p[1] === j) ? ' bad' : '') })); }));
      aps.forEach((a, i) => {
        const g = svg('g', { transform: `translate(${a.x} ${a.y})`, class: 'ap' + (a.fixed ? ' fixed' : ''), 'data-ap': i });
        g.append(svg('circle', { r: 5, fill: a.fixed ? '#8b93a8' : COL[a.ch], class: bad.band.includes(i) ? 'badband' : '' }), svg('text', { y: 1.6 }, a.ch ? String(a.ch) : '?'), svg('text', { y: 9, class: 'apc' }, a.fixed ? a.client : a.client.split(' · ')[1] ?? ''));
        g.addEventListener('click', () => {
          if (!live) return;
          if (a.fixed) { sfx.nope(); msg.textContent = 'זו נקודת גישה של השכנים. מתכננים סביבה.'; return; }
          a.ch = ch; sfx.paint(); shown = level === 0; msg.textContent = level === 0 ? bidi(tell()) : '';
          draw();
        });
        map.append(g);
      });
    };
    const tell = (): string => {
      const p = problems();
      if (p.band.length) { const a = aps[p.band[0]]; return a.client + ': ' + (a.need === 'only24' ? 'עובד רק ב-2.4 GHz ולא יראה ערוץ ' + a.ch + '.' : 'עובד רק ב-5 GHz ולא יראה ערוץ ' + a.ch + '.'); }
      if (p.pairs.length) { const [i, j] = p.pairs[0]; return 'ערוצים ' + aps[i].ch + ' ו-' + aps[j].ch + (aps[i].ch === aps[j].ch ? ' זהים' : ' קרובים מדי') + ' אצל שכנות. יש ' + p.pairs.length + ' חפיפות.'; }
      return p.empty ? 'נשארו ' + p.empty + ' נקודות בלי ערוץ.' : 'אין חפיפות!';
    };
    const test = button('slot big', 'בדיקת קליטה', () => {
      if (!live) return;
      const p = problems();
      if (p.empty) { msg.textContent = bidi(tell()); sfx.nope(); return; }
      shown = true; msg.textContent = bidi(tell());
      if (p.pairs.length || p.band.length) {
        s.mistakes++; sfx.nope(); draw(); status();
        if (level && s.mistakes >= lives) s.end(false, 'הרשת איטית', tell() + ' ערוצים סמוכים צריכים הפרש של 5 לפחות.', rounds);
        return;
      }
      live = false; s.score++; sfx.card(); draw(true); test.remove();
      s.body.append(button('slot big', r + 1 < rounds ? 'לבניין הבא' : 'סיום', () => { r++; if (r >= rounds) s.end(true, 'קליטה מצוינת!', 'כל נקודות הגישה משדרות בלי להפריע זו לזו.', rounds); else round(); }));
    });
    test.dataset.test = '1';
    s.body.append(pal, map, msg, test);
    draw(); status();
  };
  if (level === 2) s.stops.push(clock((dt) => {
    if (!live) return;
    const was = Math.ceil(left); left -= dt;
    if (Math.ceil(left) !== was) status();
    if (left <= 0) s.end(false, 'נגמר הזמן', 'התחילו מהמכשירים שתומכים רק בתדר אחד, ואחר כך מהנקודות הצפופות.', rounds);
  }));
  round();
  return s.stop;
};
