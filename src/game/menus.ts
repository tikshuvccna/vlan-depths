/** DOM screens: title, pause, settings, help, credits, map. */
import { titleArt } from './scenery';
import { save, store, reset, exportCode, importCode, lessonOpen, setAdmin, ADMIN_CODE } from './save';
import { ACTIONS, bind, codeName, codeOf, input, isKey, keyName, keysOf, resetKeys, type Key } from './input';
import { sfx, stopMusic, resumeMusic } from '../sfx';
import { repairKey, revealed } from './campaign';
import { lightKey, passageOpen, shardCount, letters, letterCount } from './exploration';
import { tierOf, upgrades } from './workshop';
import { CHIPS, chipCount, trialDone } from './trial';
import { ALBUM, foeSprite } from './foes';
import { swordHelp } from './sword';
import { bossesBeaten, completion, playTime } from './progress';
import { FLOORS, PASSAGES, MEMORIES, TILE, FLOOR_ORDER, type Floor } from '../data/floors';
import { vlanOfDoor, vlanOfSocket } from '../data/vlans';
import { LESSONS, LESSON_ORDER } from '../learn/content';
import { lessonDone } from './save';

let pauseKeys: AbortController | undefined;
/** Waiting for the player to press a new key. Ends with any screen change. */
let capture: AbortController | undefined;
const root = (): HTMLElement => document.getElementById('screen') as HTMLElement;
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
};
const btn = (text: string, fn: () => void, cls = 'mbtn'): HTMLButtonElement => {
  const b = el('button', cls, text);
  b.type = 'button';
  b.onclick = () => {
    sfx.click();
    fn();
  };
  return b;
};
export const CREDITS = 'משחק זה פותח ונבנה על ידי מיכאל תקשוב מאתר מגמת תקשוב.';
function open(): HTMLElement {
  capture?.abort();
  const r = root();
  r.textContent = '';
  r.classList.remove('hide');
  const box = el('div', 'panel');
  r.append(box);
  return box;
}
export function closeScreen(): void {
  pauseKeys?.abort();
  capture?.abort();
  const r = root();
  r.classList.add('hide');
  r.textContent = '';
}

export function openTitle(start: (fresh: boolean) => void): void {
  const b = open();
  b.classList.add('title');
  root().prepend(titleArt());
  b.append(
    el('div', 'sigil', '◆   ✧   ◆'),
    el('div', 'logo', 'מעמקי ה-VLAN'),
    el('p', 'tag', 'מאז השטף הגדול, המגדל חולם באפור. רק הפנס שלך עוד זוכר את הצבעים.'),
  );
  const has =
    Object.keys(save.abilities).length > 0 ||
    Object.keys(save.rooms).some((k) => k.startsWith('passage:')) ||
    save.cards.length > 0 ||
    save.playMs > 0 ||
    save.coins > 0 ||
    Object.keys(save.lessons).length > 0;
  if (has)
    b.append(
      btn(
        'המשך',
        () => {
          closeScreen();
          start(false);
        },
        'mbtn big',
      ),
    );
  b.append(
    btn(
      has ? 'משחק חדש' : 'התחלה',
      () => {
        if (has && !confirm('להתחיל מחדש? ההתקדמות תימחק.')) return;
        if (has) reset();
        closeScreen();
        start(true);
      },
      'mbtn' + (has ? '' : ' big'),
    ),
  );
  const nav = el('div', 'titleNav');
  nav.append(
    btn('הגדרות', () => openSettings(() => openTitle(start))),
    btn('עזרה', () => openHelp(() => openTitle(start))),
    btn('קרדיטים', () => openCredits(() => openTitle(start))),
  );
  b.append(nav);
  b.append(el('p', 'small', CREDITS));
}
export function openPause(back: () => void, fl: Floor, travel: (id: string) => void): void {
  const b = open();
  b.append(el('h2', '', 'תפריט · ' + fl.title));
  b.append(
    btn(
      'המשך',
      () => {
        closeScreen();
        back();
      },
      'mbtn big',
    ),
  );
  if (lessonOpen('l31') || save.defeated.finale) {
    b.append(
      btn('מסילת נסיעה מהירה', () => {
        const box = open();
        box.append(
          el('h2', '', 'מסילת נסיעה מהירה'),
          el('p', 'small', 'הנסיעה שומרת את נקודת החזרה בכניסה לקומת היעד.'),
        );
        for (const id of FLOOR_ORDER) {
          if (!save.settings.admin && id !== 'lobby' && !save.rooms['visit:' + id] && !(id === 'f8' && save.defeated.finale)) continue;
          box.append(
            btn(FLOORS[id].title + (id === fl.id ? ' · להתחלת הקומה' : ''), () => {
              closeScreen();
              travel(id);
            }),
          );
        }
        box.append(btn('חזרה', () => openPause(back, fl, travel)));
      }),
    );
  }
  if (fl.chapter) b.append(el('p', 'small', fl.chapter.hint));
  const L = el('div', 'lessons');
  L.append(el('b', '', 'שיעורים'));
  LESSON_ORDER.forEach((id) => {
    const l = LESSONS[id],
      d = lessonDone(id);
    L.append(el('div', d ? 'ldone' : '', 'שיעור ' + l.num + ': ' + l.title + (d ? ' · הושלם' : ' · בטרמינל')));
  });
  const powers = [
    ...Object.entries(CHIPS)
      .filter(([k]) => save.abilities[k])
      .map(([, c]) => c.icon + ' ' + c.title + ' · ' + c.detail),
    ...upgrades.filter(tierOf).map((u) => u.icon + ' ' + u.title + (u.tiers.length > 1 ? ' · דרגה ' + tierOf(u) : '')),
    save.abilities.twin && 'דאש תאום · זינוק נוסף מיד אחרי הדאש',
    save.abilities.capacitor && 'קבל לילה · טעינה מלאה בניתוק',
    save.abilities.focus && 'מיקוד · חרב מהירה',
    save.abilities.armor && 'מעטפת נחושת · חסינות מוארכת',
    save.abilities.reach && 'תהודה · חרב ארוכה',
    save.abilities.sunrise && 'לב השחר · לב נוסף',
    save.abilities.aegis && 'מגן קשת · חסימה אחת בכל חדר',
    save.abilities.wings && '✦ כנפי קשת · קפיצה כפולה',
    save.abilities.flare && '☄ שובל שביט · דאש התקפי',
    save.abilities.bloom && '❀ פריחת אור · ריפוי מהיר',
  ].filter(Boolean);
  if (powers.length) L.append(el('b', '', 'כוחות הפנס'), ...powers.map((t) => el('div', 'ldone', String(t))));
  L.append(el('div', '', 'שיא קומבו ×' + (save.best.combo ?? 0) + ' · רסיסי זיכרון ' + shardCount() + '/3 · שבבים ' + chipCount() + '/5'));
  b.append(L);
  b.append(btn('יומן החקירה', () => openJournal(() => openPause(back, fl, travel))));
  b.append(btn('אלבום התקלות', () => openAlbum(() => openPause(back, fl, travel))));
  b.append(
    btn('מפה (' + keyName('map') + ')', () => {
      closeScreen();
      back();
      input.tap('map');
    }),
  );
  b.append(
    btn('הגדרות', () => openSettings(() => openPause(back, fl, travel))),
    btn('עזרה', () => openHelp(() => openPause(back, fl, travel))),
    btn('קרדיטים', () => openCredits(() => openPause(back, fl, travel))),
  );
  b.append(btn('שמירה וקוד העברה', () => openCode(() => openPause(back, fl, travel))));
  b.append(
    btn('לתפריט הראשי', () => {
      stopMusic();
      location.reload();
    }),
  );
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && !root().classList.contains('hide')) {
      e.stopPropagation();
      window.removeEventListener('keydown', onKey, true);
      closeScreen();
      back();
    }
  };
  pauseKeys?.abort();
  pauseKeys = new AbortController();
  window.addEventListener('keydown', onKey, { capture: true, signal: pauseKeys.signal });
}
function toggle(label: string, get: () => boolean, set: (v: boolean) => void, note = ''): HTMLElement {
  const row = el('label', 'trow');
  const c = el('input');
  c.type = 'checkbox';
  c.checked = get();
  c.onchange = () => {
    set(c.checked);
    store();
    sfx.click();
  };
  row.append(c, el('span', '', label));
  if (note) row.append(el('small', '', note));
  return row;
}
export function openSettings(back: () => void): void {
  const b = open();
  b.append(el('h2', '', 'הגדרות'));
  b.append(
    toggle(
      'מוזיקה',
      () => save.settings.music,
      (v) => {
        save.settings.music = v;
        if (!v) stopMusic();
        else resumeMusic();
      },
    ),
  );
  b.append(
    toggle(
      'אפקטים',
      () => save.settings.sfx,
      (v) => (save.settings.sfx = v),
    ),
  );
  b.append(
    toggle(
      'מצב רגוע',
      () => save.settings.calm,
      (v) => (save.settings.calm = v),
      'פחות נזק, בוסים איטיים',
    ),
  );
  b.append(
    toggle(
      'תאורה עשירה',
      () => save.settings.lights !== false,
      (v) => (save.settings.lights = v),
      'משפיע מהכניסה הבאה לקומה. כבו במחשב איטי',
    ),
  );
  b.append(
    toggle(
      'כפתורי מגע על המסך',
      () => save.settings.touch,
      (v) => {
        save.settings.touch = v;
        document.getElementById('pad')?.classList.toggle('hide', !v);
        document.getElementById('btns')?.classList.toggle('hide', !v);
      },
    ),
  );
  b.append(
    btn('שינוי מקשים', () => openKeys(() => openSettings(back))),
    btn(save.settings.admin ? 'מצב מנהל · פועל' : 'מצב מנהל', () => openAdmin(() => openSettings(back))),
    btn('חזרה', back, 'mbtn big'),
  );
}
function openKeys(back: () => void, note = ''): void {
  const b = open();
  b.append(
    el('h2', '', 'שינוי מקשים'),
    el('p', 'small keynote', note || 'לחצו על מקש כדי להחליף אותו, או על + כדי להוסיף מקש. Esc תמיד פותח את התפריט.'),
  );
  const grid = el('div', 'keys');
  for (const [k, name] of ACTIONS) {
    const row = el('div', 'krow'),
      list = keysOf(k);
    row.append(el('span', '', name));
    const slot = (text: string, i: number) => {
      const c = btn(text, () => listen(k, i, name, c, back), 'kbtn');
      c.dataset.bind = k + i;
      c.setAttribute('aria-label', name + ' · ' + (list[i] ? text : 'הוספת מקש'));
      row.append(c);
    };
    list.forEach((code, i) => slot(codeName(code), i));
    if (list.length < 4) slot('+', list.length);
    grid.append(row);
  }
  b.append(
    grid,
    btn('איפוס לברירת המחדל', () => {
      resetKeys();
      openKeys(back, 'המקשים חזרו לברירת המחדל.');
    }),
    btn('חזרה', back, 'mbtn big'),
  );
}
function listen(k: Key, slot: number, name: string, c: HTMLButtonElement, back: () => void) {
  capture?.abort();
  document.querySelectorAll('.kbtn.wait').forEach((x) => x.classList.remove('wait'));
  capture = new AbortController();
  c.classList.add('wait');
  root().querySelector('.keynote')!.textContent = 'לחצו עכשיו על המקש החדש עבור: ' + name;
  window.addEventListener(
    'keydown',
    (e) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      const code = codeOf(e),
        top = root().querySelector('.panel')!.scrollTop;
      const ok = bind(k, slot, code);
      openKeys(back, ok ? name + ': ' + codeName(code) : 'אי אפשר להשתמש במקש הזה. נסו מקש אחר.');
      root().querySelector('.panel')!.scrollTop = top;
    },
    { capture: true, signal: capture.signal },
  );
}
function openAdmin(back: () => void): void {
  const b = open();
  b.append(
    el('h2', '', 'מצב מנהל'),
    el('p', 'tag', 'משחק רצוף: כל השערים של השיעורים פתוחים, בלי הקלדת פקודות, בלי הפסקת חשמל, ועם נסיעה לכל קומה.'),
  );
  if (save.settings.admin) {
    b.append(
      btn(
        'כיבוי מצב מנהל',
        () => {
          setAdmin(false);
          back();
        },
        'mbtn big',
      ),
      btn('חזרה', back),
    );
    return;
  }
  const code = el('input', 'admincode'),
    note = el('p', 'small');
  code.type = 'password';
  code.placeholder = 'סיסמה';
  code.setAttribute('aria-label', 'סיסמה');
  code.autocomplete = 'off';
  note.setAttribute('role', 'status');
  const enter = () => {
    if (code.value.trim() === ADMIN_CODE) {
      setAdmin(true);
      sfx.card();
      openAdmin(back);
    } else {
      sfx.nope();
      note.textContent = 'הסיסמה לא נכונה.';
      code.value = '';
      code.focus();
    }
  };
  code.onkeydown = (e) => {
    if (e.key === 'Enter') enter();
  };
  b.append(code, btn('כניסה', enter, 'mbtn big'), note, btn('חזרה', back));
  code.focus();
}
export function openHelp(back: () => void): void {
  const b = open();
  b.append(el('h2', '', 'איך משחקים'));
  const ul = el('ul', 'help');
  [
    `${keyName('left')} ${keyName('right')}: ריצה. ${keyName('jump')}: קפיצה (החזיקו לקפיצה גבוהה). אפשר לשנות מקשים בהגדרות.`,
    'היצמדו לקיר באוויר כדי להאט את הנפילה. לחצו שוב על קפיצה כדי לזנק ממנו אל הקיר השני.',
    swordHelp(),
    `${keyName('focus')}: כשהפנס מלא, לחיצה קצרה משחררת גל אור. החזקה בעמידה מרפאה לב. פגיעות, ביטים וכדורי אנרגיה ממלאים אותו.`,
    'שומר שסופג הרבה מכות ברצף נופל לרגע. זה הזמן להכות או לרפא. לכל התקפה שלו יש תנועת הכנה משלה.',
    'פגעו בכוכבים כדי לחשוף חדרים נסתרים. רמזים מחכים ביומן החקירה.',
    'הנפה תוך כדי דאש מגיעה רחוק יותר ופוגעת פי אחד וחצי. מכה למטה ניתזת גם מקוצים ומפנסים מרחפים.',
    'פגעו באויבים ברצף תוך 2.6 שניות. כל פגיעה שלישית מוסיפה 3 ביטים ומרעננת את הדאש. פגיעה בכם שוברת את הקומבו.',
    'חפשו את הדוכן עם הגגון המפוספס ולחצו שימוש כדי להוציא ביטים על כוחות קבועים.',
    'מגנט הביטים זמני: הוא מחכה בקומות, ונמכר גם בסדנה.',
    `${keyName('dash')}: דאש. אפשר לחמוק דרך תקלות וכדורי אנרגיה, או לנתר מראש של תקלה.`,
    'קרנף משוריין נתקע בקיר ונחשף. התאום המרושע נחשף במכת חרב. שומר חומת האש חסום מלפנים, הכו מלמעלה או מאחור. כשסרטן נוחת, היו באוויר.',
    'כל ניתוק שישי מפיל לב אם נפגעתם. מוצאים שבבים לפנס בחדרי הניסיון. הסברים על כל תקלה נמצאים באלבום.',
    'אספו ביטים ונתקו תקלות לטעינת הפנס. חפשו קלפים במעברים הגבוהים כדי לפתוח כוחות קבועים.',
    `${keyName('use')}: שימוש (שקע שמירה, טרמינל, שער, פורט צבע). ${keyName('map')}: מפה. Esc: תפריט.`,
    'הדמות נושאת צבע VLAN. דלת נפתחת רק לצבע שלה. כדי לצבוע את עצמכם צריך ללמוד את השיעור בטרמינל.',
    'אחרי שיעור 31 אפשר לנסוע לכל קומה שביקרתם בה דרך תפריט ההשהיה.',
    'כל עוד נותרו שיעורים, אחרי כעשר דקות במגדל החשמל נופל ואתם חוזרים ללובי לשיעור הבא. שום דבר לא אובד.',
    'במובייל: סובבו לרוחב. כפתורי המגע מופיעים אוטומטית.',
  ].forEach((t) => ul.append(el('li', '', t)));
  b.append(ul, btn('חזרה', back, 'mbtn big'));
}
function openJournal(back: () => void) {
  const b = open();
  b.append(el('h2', '', 'יומן החקירה · ' + shardCount() + '/3'));
  b.append(el('p', 'tag', 'אספו שלושה רסיסי זיכרון כדי לזכות במגן של קשת. הוא סופג פגיעה אחת בכל כניסה לחדר.'));
  const hints: Record<string, string> = {
    lobby: 'חפשו כוכב מעל השלט ליד קשת. קפצו תחתיו והכו למעלה.',
    f1: 'חפשו אור זהוב מעבר לשקע השמירה השני.',
    f2: 'בין הדלת הירוקה לתכלת מסתתר כוכב מעל שלושה ביטים.',
  };
  for (const [parent, id] of Object.entries(PASSAGES)) {
    if (!MEMORIES[id]) continue;
    const found = save.rooms['memory:' + id],
      unlocked = save.rooms['passage:' + parent];
    const section = el('div', 'lessons');
    section.append(
      el(
        'b',
        found ? 'ldone' : '',
        FLOORS[parent].title + ' · ' + (unlocked ? FLOORS[id].title : '???') + (found ? ' ✓' : ''),
      ),
      el('div', '', found ? MEMORIES[id] : unlocked ? FLOORS[id].sub : hints[parent]),
    );
    b.append(section);
  }
  b.append(
    el('h2', '', 'חדרי הניסיון · ' + chipCount() + '/5'),
    el('p', 'tag', 'בכל פרק מ־3 עד 7 מסתתר כוכב ליד שקע השמירה של האגף השני. מאחוריו חדר גלים, ובסופו שבב לפנס.'),
  );
  for (const [parent, id] of Object.entries(PASSAGES)) {
    const chip = CHIPS[FLOORS[id].trial?.chip ?? ''];
    if (!FLOORS[id].trial) continue;
    const known = save.rooms['passage:' + parent],
      done = trialDone(id);
    const row = el('div', 'lessons');
    row.append(
      el('b', done ? 'ldone' : '', FLOORS[parent].title + ' · ' + (known ? FLOORS[id].title : '???') + (done ? ' ✓' : '')),
      el(
        'div',
        '',
        !chip
          ? known
            ? 'שיא: גל ' + (save.best.abyss ?? 0) + '. ' + FLOORS[id].sub
            : 'הדליקו כוכב בחדר ה־VLAN הנסתר.'
          : done
            ? chip.icon + ' ' + chip.title + ' · ' + chip.detail
            : known
              ? FLOORS[id].sub
              : 'עוד לא מצאתם את הכניסה.',
      ),
    );
    b.append(row);
  }
  b.append(
    el('h2', '', 'המכתבים של קשת · ' + letterCount() + '/5'),
    el('p', 'tag', 'מצאו את חמש המעטפות המכונפות כדי לפתוח דאש תאום ולגלות מי ענה לאות מהגג.'),
  );
  for (const [id, [hint, story]] of Object.entries(letters)) {
    const found = save.rooms['letter:' + id];
    const row = el('div', 'lessons');
    row.append(
      el('b', found ? 'ldone' : '', FLOORS[id].title + (found ? ' ✓' : '')),
      el('div', '', found ? story : hint),
    );
    b.append(row);
  }
  b.append(btn('חזרה', back, 'mbtn big'));
}
/** Every fault the courier has disconnected, with the network idea it stands for. */
function openAlbum(back: () => void) {
  const b = open(),
    found = ALBUM.filter((a) => save.rooms['foe:' + a.kind]).length;
  b.append(
    el('h2', '', 'אלבום התקלות · ' + found + '/' + ALBUM.length),
    el('p', 'tag', 'נתקו תקלה כדי לגלות מה היא מייצגת ברשת אמיתית.'),
  );
  const grid = el('div', 'album');
  for (const a of ALBUM) {
    const on = !!save.rooms['foe:' + a.kind],
      card = el('div', 'foe' + (on ? '' : ' off')),
      img = el('img');
    img.src = import.meta.env.BASE_URL + 'sprites/' + foeSprite(a.kind) + '.png';
    img.alt = '';
    const text = el('div');
    text.append(el('b', '', on ? a.name : '???'), el('p', '', on ? a.idea : 'עוד לא נותקה.'));
    if (on) text.append(el('small', '', a.tip));
    card.append(img, text);
    grid.append(card);
  }
  b.append(grid, btn('חזרה', back, 'mbtn big'));
}
export function openCredits(back: () => void): void {
  const b = open();
  b.append(el('h2', '', 'קרדיטים'));
  const p = el('p', 'credits', CREDITS + ' ');
  const a = el('a', '', 'https://tikshuv-ccna.com');
  a.setAttribute('href', 'https://tikshuv-ccna.com');
  a.setAttribute('target', '_blank');
  a.setAttribute('rel', 'noopener');
  p.append(
    a,
    document.createTextNode(
      ' לפיתוח משחקים, סרטונים שיווקיים, תוכנות וייעוץ פנו. תודה לכל המסייעים, בטא טסטרים ומייעצים.',
    ),
  );
  b.append(
    p,
    el('p', 'small', 'התוכן מבוסס על תוכנית תקשוב לכיתה י"א והספר "שער לרשת".'),
    btn('חזרה', back, 'mbtn big'),
  );
}
export function openCode(back: () => void): void {
  const b = open();
  b.append(
    el('h2', '', 'שמירה וקוד העברה'),
    el('p', 'small', 'ההתקדמות נשמרת אוטומטית בדפדפן. כדי להעביר למכשיר אחר: העתיקו את הקוד והדביקו שם.'),
  );
  const ta = el('textarea', 'code');
  ta.value = exportCode();
  ta.dir = 'ltr';
  ta.rows = 5;
  b.append(ta);
  b.append(
    btn('העתקה', () => {
      ta.select();
      void navigator.clipboard?.writeText(ta.value);
    }),
    btn('טעינה מהקוד', () => {
      if (importCode(ta.value)) {
        alert('נטען. מתחילים מחדש.');
        location.reload();
      } else alert('קוד לא תקין');
    }),
    btn('חזרה', back, 'mbtn big'),
  );
}
export function openMap(fl: Floor, px: number, py: number, gateOpen: boolean, back: () => void): void {
  const b = open();
  b.append(el('h2', '', 'מפה · ' + fl.title));
  const s = Math.min(6, Math.floor(880 / fl.w)) || 4,
    cv = el('canvas', 'mapcv');
  cv.width = fl.w * s;
  cv.height = fl.rows.length * s;
  cv.style.width = '100%';
  const c = cv.getContext('2d')!;
  c.fillStyle = '#080b14';
  c.fillRect(0, 0, cv.width, cv.height);
  for (let ty = 0; ty < fl.rows.length; ty++)
    for (let tx = 0; tx < fl.w; tx++) {
      if (!save.rooms[fl.id + ':' + Math.floor(tx / 6)]) {
        c.fillStyle = '#10141f';
        c.fillRect(tx * s, ty * s, s, s);
        continue;
      }
      const ch = fl.rows[ty][tx];
      if (ch === 'W') c.fillStyle = '#337a90';
      else if (ch === '~') c.fillStyle = revealed(fl, tx) ? '#ae90f7' : '#584474';
      else if (ch === '=' && !save.rooms[repairKey(fl, tx)]) c.fillStyle = '#ff5d6c';
      else if (ch === 'I' && !save.rooms['letter:' + fl.id]) c.fillStyle = '#ffde96';
      else if (ch === 'O') c.fillStyle = '#25ffb4';
      else if (ch === '!') c.fillStyle = '#ffb767';
      else if (ch === 'Z' && !gateOpen) c.fillStyle = '#ff7794';
      else if (ch === '|' && fl.chapter && !lessonOpen(fl.chapter.lesson)) c.fillStyle = '#ffba5d';
      else if (ch === '#') c.fillStyle = '#5b6685';
      else if (vlanOfDoor(ch)) c.fillStyle = vlanOfDoor(ch)!.css;
      else if (vlanOfSocket(ch)) c.fillStyle = vlanOfSocket(ch)!.css;
      else if (ch === 'S') c.fillStyle = '#7cf3ff';
      else if (ch === 'L') c.fillStyle = '#ffa94d';
      else if (ch === 'H') c.fillStyle = '#ff91da';
      else if (ch === 'P' && passageOpen(fl)) c.fillStyle = '#b990ff';
      else if (ch === 'Q') c.fillStyle = save.rooms[lightKey(fl.id, tx)] ? '#7cf3ff' : '#ffed91';
      else if (ch === 'R' && !save.rooms['memory:' + fl.id]) c.fillStyle = '#ffccff';
      else if (ch === '^') c.fillStyle = '#ff5d6c';
      else if (ch === 'g' && !gateOpen) c.fillStyle = '#ff5d6c';
      else if (ch === 'y' && !save.defeated.flood) c.fillStyle = '#ff5d6c';
      else if (ch === 'G' && !save.abilities[fl.trial?.chip ?? '']) c.fillStyle = '#ffe58a';
      else if (ch === 'K' && !save.cards.includes(fl.id + ':K:' + tx)) c.fillStyle = '#ffd23d';
      else if (ch === 'X' || ch === 'U') c.fillStyle = '#ffffff';
      else continue;
      c.fillRect(tx * s, ty * s, s, s);
    }
  for (const m of fl.machines ?? []) {
    if (!save.rooms[fl.id + ':' + Math.floor((m.kind === 'car' ? m.a[0] : m.x) / 6)]) continue;
    c.fillStyle = m.kind === 'beam' ? '#ffffff88' : m.kind === 'press' ? '#ff9f5a' : '#86eaff';
    if (m.kind === 'car') c.fillRect(m.a[0] * s, m.a[1] * s, m.w * s, s / 2);
    else if (m.kind === 'blink') c.fillRect(m.x * s, m.y * s, m.w * s, s / 2);
    else if (m.kind === 'press') c.fillRect(m.x * s, m.top * s, 3 * s, s);
    else c.fillRect((m.x + 0.4) * s, m.top * s, s * 0.3, (m.bottom - m.top) * s);
  }
  c.fillStyle = '#ff2d55';
  c.beginPath();
  c.arc((px / TILE) * s, (py / TILE) * s, s * 1.6, 0, 7);
  c.fill();
  b.append(
    cv,
    el('p', 'small', fl.chapter?.hint ?? fl.sub),
    el(
      'p',
      'small',
      'מוצגים אזורים שביקרתם בהם. אדום מסמן אתכם, ורוד מסמן סדנה וסגול מסמן מעבר סודי. חפשו כוכבים צהובים על התקרה.',
    ),
  );
  const done = () => {
    window.removeEventListener('keydown', onKey, true);
    closeScreen();
    back();
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape' || isKey(e, 'map')) {
      e.stopPropagation();
      done();
    }
  };
  window.addEventListener('keydown', onKey, true);
  b.append(btn('סגירה', done, 'mbtn big'));
}

export function openEnding(bonus: boolean, travel: (id: string) => void) {
  const b = open();
  b.classList.add('ending');
  const go = (id: string) => {
    closeScreen();
    travel(id);
  };
  const portrait = el('img');
  portrait.src = import.meta.env.BASE_URL + 'sprites/keshet.png';
  portrait.alt = 'קשת';
  b.append(
    portrait,
    el('h2', '', bonus ? 'הסוף האמיתי · שומרי המגדל' : 'סוף · האור חזר לעיר'),
    el(
      'p',
      'tag',
      bonus
        ? 'שלוש הרשתות מסרו את האות האחרון. על הגג, השחר עולה בפעם הראשונה מאז השטף.'
        : 'המשואה שולחת הבזק אל חלונות העיר. קשת פוקחת עיניים. ״החזרתם לכל חדר את הצבע שלו. עכשיו, איך נשלח הודעה למגדל שמעבר לים?״',
    ),
    el(
      'div',
      'results',
      Object.values(save.lessons).filter((l) => l.quiz && l.medal).length +
        '/6 שיעורים · ' +
        save.cards.length +
        '/8 קלפים · ' +
        bossesBeaten() +
        '/7 שומרים · ' +
        shardCount() +
        '/3 רסיסים · ' +
        chipCount() +
        '/5 שבבים · שיא קומבו ×' +
        (save.best.combo ?? 0),
    ),
    el('p', 'percent', completion() + '%'),
    el('p', 'small', 'זמן משחק: ' + playTime() + ' · נרדמתם ' + (save.best.sleeps ?? 0) + ' פעמים. ב־100% המגדל כולו שלכם.'),
    el('p', 'small', CREDITS),
  );
  if (letterCount() === 5) {
    sfx.beacon();
    b.classList.add('answered');
    b.append(
      el(
        'p',
        'tag',
        'שלושה הבזקים קצרים ושניים ארוכים. אחרי רגע שקט, מעבר לים, מגדל רחוק מהבהב בחזרה. קשת לוחשת ״אחותי״.',
      ),
    );
  } else
    b.append(
      el(
        'p',
        'small',
        'מצאתם ' +
          letterCount() +
          ' מתוך 5 מכתבים. הרמזים ביומן החקירה. חזרו למשואה עם כל החמישה כדי לשדר את האות הסודי.',
      ),
    );
  if (!bonus) b.append(btn('לפרק הבונוס · חדר ה־VLAN הנסתר', () => go('f8'), 'mbtn big'));
  b.append(btn('חזרה לעיר והמשך חקירה', () => go('lobby'), bonus ? 'mbtn big' : 'mbtn'));
}
