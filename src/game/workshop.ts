import { save, store } from './save';
import { sfx } from '../sfx';
import { hudRefresh } from './ui';
import { addMagnet } from './PlayScene';

interface Tier {
  /** The ability flag this purchase turns on. */
  key: string;
  cost: number;
  detail: string;
}
export interface Upgrade {
  id: string;
  icon: string;
  title: string;
  /** Bought again and again, and never kept. */
  once?: boolean;
  tiers: Tier[];
}
/** One full run earns roughly a third of this shop. Players choose what to buy first. */
export const upgrades: Upgrade[] = [
  {
    id: 'magnet',
    icon: '⊃',
    title: 'מגנט ל־90 שניות',
    once: true,
    tiers: [{ key: 'magnet', cost: 30, detail: 'מושך ביטים מרחוק ואז נגמר. אפשר לקנות שוב.' }],
  },
  {
    id: 'swift',
    icon: '»',
    title: 'רגלי ברק',
    tiers: [
      { key: 'swift', cost: 120, detail: 'מקצר את ההמתנה בין דאשים מ־0.53 ל־0.34 שניות.' },
      { key: 'swift2', cost: 300, detail: 'מקצר את ההמתנה בין דאשים ל־0.24 שניות.' },
    ],
  },
  {
    id: 'heart',
    icon: '♥',
    title: 'לב זכוכית',
    tiers: [
      { key: 'heart', cost: 150, detail: 'מוסיף לב קבוע וממלא את כל החיים.' },
      { key: 'heart2', cost: 320, detail: 'לב קבוע שני.' },
      { key: 'heart3', cost: 550, detail: 'לב קבוע שלישי.' },
    ],
  },
  {
    id: 'range',
    icon: '⟶',
    title: 'להב ארוך',
    tiers: [
      { key: 'range', cost: 160, detail: 'החרב מגיעה רחוק יותר.' },
      { key: 'range2', cost: 340, detail: 'החרב מגיעה עוד יותר רחוק.' },
    ],
  },
  {
    id: 'rapid',
    icon: '⁂',
    title: 'יד מהירה',
    tiers: [
      { key: 'rapid', cost: 180, detail: 'קצב ההנפות עולה בערך בשביעית.' },
      { key: 'rapid2', cost: 420, detail: 'קצב ההנפות עולה בערך בשליש.' },
    ],
  },
  {
    id: 'power',
    icon: '⚔',
    title: 'להב מחוזק',
    tiers: [
      { key: 'power', cost: 380, detail: 'כל מכה חזקה פי אחד וחצי. שומרים מרגישים רק חלק מזה.' },
      { key: 'power2', cost: 760, detail: 'כל מכה חזקה פי שניים. נגד שומרים, כמעט פי אחד וחצי.' },
    ],
  },
  {
    id: 'quick',
    icon: '♡',
    title: 'ריפוי מהיר',
    tiers: [{ key: 'quick', cost: 300, detail: 'מקצר את זמן הריפוי מהפנס בשליש.' }],
  },
  {
    id: 'soul',
    icon: '◈',
    title: 'אוסף אור',
    tiers: [{ key: 'soul', cost: 460, detail: 'כל פגיעה בשומר ממלאת ניצוץ בפנס, במקום כל פגיעה שנייה.' }],
  },
  {
    id: 'wide',
    icon: '◌',
    title: 'גל רחב',
    tiers: [{ key: 'wide', cost: 360, detail: 'גל האור גדול וחזק בשליש.' }],
  },
  {
    id: 'battery',
    icon: '▮',
    title: 'סוללת גיבוי',
    tiers: [{ key: 'battery', cost: 140, detail: 'נכנסים לכל קומה עם פנס טעון.' }],
  },
  {
    id: 'parachute',
    icon: '☂',
    title: 'מצנח',
    tiers: [{ key: 'parachute', cost: 180, detail: 'הנפילה הראשונה לבור או לקוצים בכל קומה לא עולה לב.' }],
  },
  {
    id: 'medic',
    icon: '✚',
    title: 'ערכת תיקון',
    tiers: [{ key: 'medic', cost: 220, detail: 'לב נופל כבר בכל ניתוק רביעי, אם נפגעתם.' }],
  },
  {
    id: 'tempo',
    icon: '∞',
    title: 'קצב הלב',
    tiers: [
      { key: 'tempo', cost: 260, detail: 'מאריך את זמן הקומבו ל־4 שניות. כל ניתוק שלישי ברצף מרפא לב.' },
    ],
  },
  {
    id: 'greed',
    icon: '⛁',
    title: 'כיס כפול',
    tiers: [{ key: 'greed', cost: 280, detail: 'כל ניתוק נותן ביט נוסף.' }],
  },
  {
    id: 'aura',
    icon: '✧',
    title: 'צבע הפנס',
    tiers: [
      { key: 'aura', cost: 100, detail: 'אור ושובל דאש בזהב. לקישוט בלבד.' },
      { key: 'aura2', cost: 250, detail: 'אור ושובל דאש בסגול. לקישוט בלבד.' },
      { key: 'aura3', cost: 500, detail: 'אור ושובל דאש בכל צבעי הקשת. לקישוט בלבד.' },
    ],
  },
];
export const tierOf = (u: Upgrade): number => u.tiers.filter((t) => save.abilities[t.key]).length;

export function openWorkshop(done: () => void) {
  const root = document.getElementById('screen')!;
  root.classList.remove('hide');
  root.innerHTML = `<section class="workshop" role="dialog" aria-labelledby="shopTitle">
    <header><span class="shopIcon">✦</span><div><h2 id="shopTitle">הסדנה של קשת</h2><p>השדרוגים נשארים איתכם בכל הקומות</p></div><strong></strong></header>
    <div class="wares"></div>
    <footer><span role="status"></span><button class="mbtn">חזרה למשחק</button></footer>
  </section>`;
  const status = root.querySelector('footer span')!;
  const close = () => {
    window.removeEventListener('keydown', onKey, true);
    root.classList.add('hide');
    root.replaceChildren();
    done();
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      close();
    }
  };
  const back = root.querySelector('button')!;
  back.onclick = close;
  window.addEventListener('keydown', onKey, true);
  const refresh = () => {
    root.querySelector('strong')!.textContent = save.coins + ' ביטים';
    const list = root.querySelector('.wares')!;
    list.replaceChildren();
    for (const u of upgrades) {
      const n = tierOf(u),
        owned = n === u.tiers.length,
        next = u.tiers.find((t) => !save.abilities[t.key]) ?? u.tiers[u.tiers.length - 1];
      const row = document.createElement('div');
      row.className = 'ware' + (owned ? ' owned' : '');
      const pips = u.tiers.length > 1 ? ` <i>${'◆'.repeat(n)}${'◇'.repeat(u.tiers.length - n)}</i>` : '';
      row.innerHTML = `<span class="shopIcon">${u.icon}</span><div><b>${u.title}${pips}</b><p>${next.detail}</p></div>`;
      const buy = document.createElement('button');
      buy.dataset.item = u.id;
      buy.disabled = owned || save.coins < next.cost;
      buy.textContent = owned ? 'נרכש ✓' : next.cost + ' ביטים';
      buy.setAttribute('aria-label', u.title + ' · ' + buy.textContent);
      buy.onclick = () => {
        if (save.abilities[next.key] || save.coins < next.cost) return;
        save.coins -= next.cost;
        if (u.once) addMagnet(90);
        else save.abilities[next.key] = true;
        if (u.id === 'heart') {
          save.maxHp++;
          save.hp = save.maxHp;
        }
        store();
        hudRefresh();
        sfx.card();
        status.textContent = u.title + ' נוסף לציוד שלך';
        const top = list.scrollTop;
        refresh();
        list.scrollTop = top;
      };
      row.append(buy);
      list.append(row);
    }
  };
  refresh();
}
