/** DOM screens: title, pause, settings, help, credits, map. */
import { save, store, reset, exportCode, importCode } from './save';
import { sfx, stopMusic, setMood } from '../sfx';
import { TILE, ROWS, type Floor } from '../data/floors';
import { vlanOfDoor, vlanOfSocket } from '../data/vlans';
import { LESSONS, LESSON_ORDER } from '../learn/content';
import { lessonDone } from './save';

const root = (): HTMLElement => document.getElementById('screen') as HTMLElement;
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
const btn = (text: string, fn: () => void, cls = 'mbtn'): HTMLButtonElement => { const b = el('button', cls, text); b.type = 'button'; b.onclick = () => { sfx.click(); fn(); }; return b; };
export const CREDITS = 'משחק זה פותח ונבנה על ידי מיכאל תקשוב מאתר מגמת תקשוב.';
function open(): HTMLElement { const r = root(); r.textContent = ''; r.classList.remove('hide'); const box = el('div', 'panel'); r.append(box); return box; }
export function closeScreen(): void { const r = root(); r.classList.add('hide'); r.textContent = ''; }

export function openTitle(start: (fresh: boolean) => void): void {
  const b = open(); b.classList.add('title');
  b.append(el('div', 'logo', 'מעמקי ה-VLAN'), el('p', 'tag', 'מגדל הצבעים מחכה. כל קומה צבועה, וכל דלת יודעת מי אתם.'));
  const has = save.playMs > 0 || save.coins > 0 || Object.keys(save.lessons).length > 0;
  if (has) b.append(btn('המשך', () => { closeScreen(); start(false); }, 'mbtn big'));
  b.append(btn(has ? 'משחק חדש' : 'התחלה', () => { if (has && !confirm('להתחיל מחדש? ההתקדמות תימחק.')) return; if (has) reset(); closeScreen(); start(true); }, 'mbtn' + (has ? '' : ' big')));
  b.append(btn('הגדרות', () => openSettings(() => openTitle(start))), btn('עזרה', () => openHelp(() => openTitle(start))), btn('קרדיטים', () => openCredits(() => openTitle(start))));
  b.append(el('p', 'small', CREDITS));
}
export function openPause(back: () => void, fl: Floor): void {
  const b = open(); b.append(el('h2', '', 'תפריט · ' + fl.title));
  b.append(btn('המשך', () => { closeScreen(); back(); }, 'mbtn big'));
  const L = el('div', 'lessons'); L.append(el('b', '', 'שיעורים'));
  LESSON_ORDER.forEach((id) => { const l = LESSONS[id], d = lessonDone(id); L.append(el('div', d ? 'ldone' : '', 'שיעור ' + l.num + ': ' + l.title + (d ? ' · הושלם' : ' · בטרמינל'))); });
  b.append(L);
  b.append(btn('מפה (M)', () => { closeScreen(); back(); setTimeout(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'm' })), 30); }));
  b.append(btn('הגדרות', () => openSettings(() => openPause(back, fl))), btn('עזרה', () => openHelp(() => openPause(back, fl))), btn('קרדיטים', () => openCredits(() => openPause(back, fl))));
  b.append(btn('שמירה וקוד העברה', () => openCode(() => openPause(back, fl))));
  b.append(btn('לתפריט הראשי', () => { stopMusic(); location.reload(); }));
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !root().classList.contains('hide')) { window.removeEventListener('keydown', onKey, true); closeScreen(); back(); } };
  window.addEventListener('keydown', onKey, true);
}
function toggle(label: string, get: () => boolean, set: (v: boolean) => void, note = ''): HTMLElement {
  const row = el('label', 'trow'); const c = el('input'); c.type = 'checkbox'; c.checked = get(); c.onchange = () => { set(c.checked); store(); sfx.click(); };
  row.append(c, el('span', '', label)); if (note) row.append(el('small', '', note)); return row;
}
export function openSettings(back: () => void): void {
  const b = open(); b.append(el('h2', '', 'הגדרות'));
  b.append(toggle('מוזיקה', () => save.settings.music, (v) => { save.settings.music = v; if (!v) stopMusic(); else setMood('lobby'); }));
  b.append(toggle('אפקטים', () => save.settings.sfx, (v) => (save.settings.sfx = v)));
  b.append(toggle('מצב רגוע', () => save.settings.calm, (v) => (save.settings.calm = v), 'פחות נזק, בוסים איטיים'));
  b.append(toggle('כפתורי מגע על המסך', () => save.settings.touch, (v) => { save.settings.touch = v; document.getElementById('pad')?.classList.toggle('hide', !v); document.getElementById('btns')?.classList.toggle('hide', !v); }));
  b.append(btn('חזרה', back, 'mbtn big'));
}
export function openHelp(back: () => void): void {
  const b = open(); b.append(el('h2', '', 'איך משחקים'));
  const ul = el('ul', 'help');
  ['חיצים או A D: ריצה. רווח: קפיצה (החזיקו לקפיצה גבוהה).', 'J: פינג, מנתק תקלות קרובות. K או Shift: דאש.', 'E: שימוש (שקע שמירה, טרמינל, שער, פורט צבע). M: מפה. Esc: תפריט.', 'הדמות נושאת צבע VLAN. דלת נפתחת רק לצבע שלה. כדי לצבוע את עצמכם צריך ללמוד את השיעור בטרמינל.', 'אחרי כ-10 דקות במגדל החשמל נופל ואתם חוזרים ללובי לשיעור הבא. שום דבר לא אובד.', 'במובייל: סובבו לרוחב. כפתורי המגע מופיעים אוטומטית.'].forEach((t) => ul.append(el('li', '', t)));
  b.append(ul, btn('חזרה', back, 'mbtn big'));
}
export function openCredits(back: () => void): void {
  const b = open(); b.append(el('h2', '', 'קרדיטים'));
  const p = el('p', 'credits', CREDITS + ' '); const a = el('a', '', 'https://tikshuv-ccna.com'); a.setAttribute('href', 'https://tikshuv-ccna.com'); a.setAttribute('target', '_blank'); a.setAttribute('rel', 'noopener'); p.append(a, document.createTextNode(' לפיתוח משחקים, סרטונים שיווקיים, תוכנות וייעוץ פנו. תודה לכל המסייעים, בטא טסטרים ומייעצים.'));
  b.append(p, el('p', 'small', 'התוכן מבוסס על תוכנית תקשוב לכיתה י"א והספר "שער לרשת".'), btn('חזרה', back, 'mbtn big'));
}
export function openCode(back: () => void): void {
  const b = open(); b.append(el('h2', '', 'שמירה וקוד העברה'), el('p', 'small', 'ההתקדמות נשמרת אוטומטית בדפדפן. כדי להעביר למכשיר אחר: העתיקו את הקוד והדביקו שם.'));
  const ta = el('textarea', 'code'); ta.value = exportCode(); ta.dir = 'ltr'; ta.rows = 5; b.append(ta);
  b.append(btn('העתקה', () => { ta.select(); void navigator.clipboard?.writeText(ta.value); }), btn('טעינה מהקוד', () => { if (importCode(ta.value)) { alert('נטען. מתחילים מחדש.'); location.reload(); } else alert('קוד לא תקין'); }), btn('חזרה', back, 'mbtn big'));
}
export function openMap(fl: Floor, px: number, py: number, back: () => void): void {
  const b = open(); b.append(el('h2', '', 'מפה · ' + fl.title));
  const s = Math.min(6, Math.floor(880 / fl.w)) || 4, cv = el('canvas', 'mapcv'); cv.width = fl.w * s; cv.height = ROWS * s; cv.style.width = '100%';
  const c = cv.getContext('2d')!; c.fillStyle = '#080b14'; c.fillRect(0, 0, cv.width, cv.height);
  for (let ty = 0; ty < ROWS; ty++) for (let tx = 0; tx < fl.w; tx++) {
    if (!save.rooms[fl.id + ':' + Math.floor(tx / 6)]) { c.fillStyle = '#10141f'; c.fillRect(tx * s, ty * s, s, s); continue; }
    const ch = fl.rows[ty][tx];
    if (ch === '#') c.fillStyle = '#5b6685'; else if (vlanOfDoor(ch)) c.fillStyle = vlanOfDoor(ch)!.css; else if (vlanOfSocket(ch)) c.fillStyle = vlanOfSocket(ch)!.css; else if (ch === 'S') c.fillStyle = '#7cf3ff'; else if (ch === 'L') c.fillStyle = '#ffa94d'; else if (ch === 'g') c.fillStyle = '#ff5d6c'; else if (ch === 'K') c.fillStyle = '#ffd23d'; else if (ch === 'X' || ch === 'U') c.fillStyle = '#ffffff'; else continue;
    c.fillRect(tx * s, ty * s, s, s);
  }
  c.fillStyle = '#ff2d55'; c.beginPath(); c.arc((px / TILE) * s, (py / TILE) * s, s * 1.6, 0, 7); c.fill();
  b.append(cv, el('p', 'small', 'מוצגים רק אזורים שביקרתם בהם. אדום: אתם. תכלת: שקע שמירה. כתום: טרמינל. לבן: מדרגות.'));
  const done = () => { window.removeEventListener('keydown', onKey, true); closeScreen(); back(); };
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' || e.key === 'm' || e.key === 'M' || e.key === 'צ') { e.stopPropagation(); done(); } };
  window.addEventListener('keydown', onKey, true);
  b.append(btn('סגירה', done, 'mbtn big'));

}
