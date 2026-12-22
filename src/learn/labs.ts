import { sfx } from '../sfx';
import type { GameResult } from './games';
type Slot = { name: string; choices: string[]; answer: string };
function board(id: string, lv: number) {
  const slots: Slot[] = [];
  let task = '',
    mark = '⇄';
  const add = (name: string, choices: string[], answer: string) => slots.push({ name, choices, answer });
  if (id === 'l31') {
    const allowed = lv === 0 ? [10, 20] : lv === 1 ? [10, 20, 99] : [20, 30, 99],
      native = lv === 0 ? 20 : 99;
    task = 'מסילה לרשתות ' + allowed.join(' / ') + '. רשת ' + native + ' עוברת בלי תג. עצרו כל מסגרת שאינה ברשימה.';
    const frames = [
      [10, 20, 30],
      [99, 20, 30, 10],
      [30, 10, 99, 20, 40],
    ][lv];
    for (const tag of frames)
      add(
        'VLAN ' + tag,
        ['עם תג', 'בלי תג', 'עצירה'],
        !allowed.includes(tag) ? 'עצירה' : tag === native ? 'בלי תג' : 'עם תג',
      );
  } else if (id === 'l32') {
    const tags = [10, 20, 30, 40].slice(0, lv + 2);
    task = 'חברו כל תחנה לשער המקומי שלה ברשת /24. כתובת השער מסתיימת ב־1.';
    for (const n of tags)
      add(
        '192.168.' + n + '.' + (n + 3),
        tags.map((i) => '192.168.' + i + '.1'),
        '192.168.' + n + '.1',
      );
    if (lv > 0) add('G0/0.20', ['dot1Q 10', 'dot1Q 20', 'dot1Q 30'], 'dot1Q 20');
    if (lv === 2) add('מתג ← נתב', ['Access', 'Trunk'], 'Trunk');
  } else if (id === 'l33') {
    mark = '⬡';
    const mode = ['protect', 'restrict', 'shutdown'][lv];
    task = 'פורט Sticky מכיר את A והמכסה היא אחת. הפעילו ' + mode + ' לפי סדר ההגעה. אחרי כיבוי הפורט נשאר כבוי.';
    let off = false;
    for (const [i, addr] of ['A', 'B', 'A', 'C', 'A'].slice(0, 3 + lv).entries()) {
      const ans = off ? 'כבוי' : addr === 'A' ? 'מעבר' : ['השמטה', 'דיווח והשמטה', 'כיבוי'][lv];
      add(i + 1 + ' · MAC ' + addr, ['מעבר', 'השמטה', 'דיווח והשמטה', 'כיבוי', 'כבוי'], ans);
      if (ans === 'כיבוי') off = true;
    }
  } else if (id === 'l34') {
    mark = '◉';
    task = 'בחרו לכל תא ערוץ מתוך 1, 6, 11 שאינו בשימוש אצל שני השכנים המצוינים.';
    const channels = ['1', '6', '11'];
    for (let i = 0; i < 3 + lv; i++) {
      const n = (i * 2 + lv) % 3;
      add(
        'תא ' + (i + 1) + ' · שכנים ' + channels[(n + 1) % 3] + ' / ' + channels[(n + 2) % 3],
        lv === 2 ? [...channels, '3', '8'] : channels,
        channels[n],
      );
    }
  } else {
    mark = '⌂';
    task = 'השלימו את לוח הנתב הביתי. לרשת הבית קוראים שחר. הנתב בכתובת 192.168.7.1/24 וכל המכשירים תומכים ב־WPA3.';
    add('שם הרשת', ['שחר', 'ענן', 'מפעל'], 'שחר');
    add('מפתח ניהול', ['ברירת מחדל', 'חדש וייחודי'], 'חדש וייחודי');
    add('מצב אלחוטי', ['פתוח', 'WEP', 'WPA3'], 'WPA3');
    if (lv > 0) add('תחילת טווח DHCP', ['192.168.7.1', '192.168.7.20', '192.168.8.20'], '192.168.7.20');
    if (lv === 2) {
      task += ' במשחק המקומי רק שרת המדיה מסתיים ב־42. התאימו לו את יעד הכלל בלי להעביר אליו את כל התעבורה.';
      add('יעד מדיה', ['192.168.7.12', '192.168.7.42'], '192.168.7.42');
      add('DMZ Host', ['פעיל', 'כבוי'], 'כבוי');
    }
  }
  return { task, mark, slots };
}

export function playLab(id: string, lv: number, host: HTMLElement, done: (r: GameResult) => void) {
  const { task, mark, slots } = board(id, lv);
  const values = slots.map(() => -1);
  const title = document.createElement('p');
  title.className = 'gtask';
  title.textContent = task + ' לחצו על כל בורר כדי להחליף את הערך.';
  const grid = document.createElement('div');
  grid.className = 'labGrid';
  const message = document.createElement('p');
  message.className = 'cexp';
  const test = document.createElement('button');
  test.className = 'slot big';
  test.textContent = 'בדיקת החיבורים';
  let misses = 0;
  const controls = slots.map((slot, i) => {
    const button = document.createElement('button');
    button.className = 'labControl';
    const name = document.createElement('span');
    name.textContent = slot.name;
    name.dir = 'auto';
    const value = document.createElement('b');
    value.textContent = 'בחרו ערך';
    value.dir = 'auto';
    const icon = document.createElement('i');
    icon.textContent = mark;
    button.append(icon, name, value);
    grid.append(button);
    button.onclick = () => {
      values[i] = (values[i] + 1) % slot.choices.length;
      value.textContent = slot.choices[values[i]];
      button.classList.remove('wrong');
      sfx.bit();
    };
    return button;
  });
  test.onclick = () => {
    let score = 0;
    controls.forEach((button, i) => {
      const ok = slots[i].choices[values[i]] === slots[i].answer;
      button.classList.toggle('wrong', !ok);
      button.classList.toggle('linked', ok);
      button.disabled = ok;
      if (ok) score++;
    });
    if (score < slots.length) {
      message.textContent = 'חיבורים תקינים ' + score + ' / ' + slots.length + ' · תקנו את הבוררים המסומנים ונסו שוב.';
      sfx.nope();
      misses++;
      return;
    }
    sfx.win();
    test.remove();
    message.textContent = 'כל החיבורים תקינים!';
    done({ won: true, score, goal: score, mistakes: misses });
  };
  host.append(title, grid, message, test);
  return () => host.replaceChildren();
}
