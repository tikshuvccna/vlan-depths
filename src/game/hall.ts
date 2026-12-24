/** The Hall of Guardians in the lobby: rematches with a clock, the full journey, and the Path of Thorns. */
import { FLOORS } from '../data/floors';
import { BOSS_ORDER, bossLine, bossPortrait } from './bosses';
import { save } from './save';
import { sfx } from '../sfx';

export function openHall(go: { back: () => void; fight: (floor: string, rush: boolean) => void; thorns: () => void }) {
  const root = document.getElementById('screen')!;
  root.classList.remove('hide');
  root.innerHTML = '<div class="panel hall"><h2>היכל השומרים</h2><p class="tag"></p><div class="album"></div></div>';
  const box = root.querySelector('.panel')!,
    grid = root.querySelector('.album')!;
  const free = !!save.settings.admin,
    beaten = BOSS_ORDER.filter(([, id]) => save.defeated[id]).length;
  root.querySelector('.tag')!.textContent = 'נתקתם ' + beaten + ' מתוך 7 שומרים. כאן נלחמים בהם שוב, נגד השעון.';
  const close = (then: () => void) => {
    window.removeEventListener('keydown', onKey, true);
    root.classList.add('hide');
    root.replaceChildren();
    then();
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return;
    e.stopPropagation();
    close(go.back);
  };
  window.addEventListener('keydown', onKey, true);
  const button = (text: string, fn: () => void, cls = 'mbtn') => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = cls;
    b.textContent = text;
    b.onclick = () => {
      sfx.click();
      close(fn);
    };
    return b;
  };
  for (const [floor, id] of BOSS_ORDER) {
    const open = free || save.defeated[id],
      card = document.createElement('div');
    card.className = 'foe' + (open ? '' : ' off');
    const img = document.createElement('img');
    img.src = import.meta.env.BASE_URL + 'sprites/' + bossPortrait(id) + '.png';
    img.alt = '';
    const text = document.createElement('div'),
      name = document.createElement('b'),
      line = document.createElement('p');
    name.textContent = open ? FLOORS[floor].boss!.name : '???';
    line.textContent = open ? bossLine(id) : 'מחכה ב' + FLOORS[floor].title;
    text.append(name, line);
    if (save.best['boss:' + id]) {
      const best = document.createElement('small');
      best.textContent = 'שיא: ' + save.best['boss:' + id] + ' שניות';
      text.append(best);
    }
    if (open) text.append(button('לקרב', () => go.fight(floor, false), 'kbtn'));
    card.append(img, text);
    grid.append(card);
  }
  if (free || beaten === 7) box.append(button('מסע השומרים · שבעה קרבות ברצף' + (save.best.rush ? ' · הושלם ×' + save.best.rush : ''), () => go.fight('f1', true), 'mbtn big'));
  if (free || save.defeated.flood) box.append(button('שביל הקוצים' + (save.rooms.thorns ? ' ✓' : ' · לב קבוע בסופו'), go.thorns));
  box.append(button('חזרה', go.back));
}
