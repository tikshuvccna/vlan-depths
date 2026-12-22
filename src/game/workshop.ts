import { save, store } from './save';
import { sfx } from '../sfx';
import { hudRefresh } from './ui';

export const upgrades = [
  { id: 'magnet', icon: '◎', title: 'מגנט ביטים', cost: 6, detail: 'מושך ביטים ממרחק כפול בקו ראייה.' },
  { id: 'swift', icon: '»', title: 'רגלי ברק', cost: 14, detail: 'מקצר את ההמתנה בין דאשים מ־0.53 ל־0.34 שניות.' },
  { id: 'heart', icon: '♥', title: 'לב זכוכית', cost: 18, detail: 'מוסיף לב קבוע וממלא את כל החיים.' },
  { id: 'fan', icon: '⋔', title: 'מניפת אור', cost: 24, detail: 'מוסיף לירי למעלה עוד שתי קרניים אלכסוניות.' },
  {
    id: 'tempo',
    icon: '∞',
    title: 'קצב הלב',
    cost: 28,
    detail: 'מאריך את זמן הקומבו ל־4 שניות. כל פגיעה שלישית מרפאה לב.',
  },
];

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
      const owned = !!save.abilities[u.id];
      const row = document.createElement('div');
      row.className = 'ware' + (owned ? ' owned' : '');
      row.innerHTML = `<span class="shopIcon">${u.icon}</span><div><b>${u.title}</b><p>${u.detail}</p></div>`;
      const buy = document.createElement('button');
      buy.dataset.item = u.id;
      buy.disabled = owned || save.coins < u.cost;
      buy.textContent = owned ? 'נרכש ✓' : u.cost + ' ביטים';
      buy.setAttribute('aria-label', u.title + ' · ' + buy.textContent);
      buy.onclick = () => {
        if (save.abilities[u.id] || save.coins < u.cost) return;
        save.coins -= u.cost;
        save.abilities[u.id] = true;
        if (u.id === 'heart') {
          save.maxHp++;
          save.hp = save.maxHp;
        }
        store();
        hudRefresh();
        sfx.card();
        status.textContent = u.title + ' נוסף לציוד שלך';
        refresh();
      };
      row.append(buy);
      list.append(row);
    }
  };
  refresh();
}
