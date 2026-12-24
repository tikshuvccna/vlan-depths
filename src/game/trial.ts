/** Locked rooms: waves of faults, a chip at the end, and one room without an end. */
import type { PlayScene } from './PlayScene';
import { TILE, type Trial as Plan } from '../data/floors';
import { save, store } from './save';
import { sfx } from '../sfx';
import { say, toast, hudRefresh } from './ui';
import { spawnFoe, type Kind } from './foes';

export const CHIPS: Record<string, { icon: string; title: string; detail: string }> = {
  lance: { icon: '➹', title: 'רומח אור', detail: 'מכה למעלה ומכה למטה חזקות פי אחד וחצי.' },
  mirror: { icon: '◐', title: 'מראה', detail: 'חרב שפוגעת בכדור אנרגיה מחזירה אותו אל התוקף.' },
  thorns: { icon: '✺', title: 'קוצי אור', detail: 'כשפוגעים בכם, גל אור מכה את כל מי שקרוב.' },
  twinping: { icon: '≋', title: 'הנפה כפולה', detail: 'כל הנפה חוזרת מיד בחצי עוצמה.' },
  phoenix: { icon: '♨', title: 'עוף החול', detail: 'פעם אחת בכל קומה קמים מחדש עם שני לבבות.' },
};
export const chipCount = () => Object.keys(CHIPS).filter((k) => save.abilities[k]).length;
export const trialDone = (id: string) => !!save.rooms['trial:' + id];
const FLY = 'fvn123wp';
const COST: [Kind, number][] = [
  ['e', 1],
  ['f', 1],
  ['w', 1],
  ['h', 2],
  ['s', 2],
  ['m', 2],
  ['i', 2],
  ['v', 2],
  ['q', 2],
  ['p', 2],
  ['n', 3],
  ['r', 3],
  ['u', 3],
  ['t', 3],
];
/** The endless room builds each wave from its number alone, so every player meets the same waves. */
export function endlessWave(n: number): Kind[] {
  let budget = 3 + n * 1.6;
  const out: Kind[] = [];
  for (let i = 0; budget >= 1 && out.length < 9; i++) {
    const open = COST.filter(([, c]) => c <= budget && c <= 1 + n / 2);
    const [k, c] = open[(n * 5 + i * 3) % open.length];
    if (k === 't' && out.includes('t')) {
      budget -= 1;
      continue;
    }
    out.push(k);
    budget -= c;
  }
  return out;
}
export class TrialRun {
  wave = -1;
  rest = 1.4;
  done = false;
  queue: { kind: Kind; x: number; y: number; t: number }[] = [];
  constructor(
    readonly s: PlayScene,
    readonly plan: Plan,
  ) {}
  get fighting() {
    return this.wave >= 0 && !this.done;
  }
  step(dt: number) {
    const s = this.s;
    if (this.done || (this.wave < 0 && s.x < 4 * TILE)) return;
    for (const q of this.queue) {
      q.t -= dt;
      if (q.t <= 0) {
        spawnFoe(s, q.kind, q.x, q.y, true);
        s.burst(q.x, q.y - 14, 0xffa3c8, 18);
        sfx.paint();
      }
    }
    this.queue = this.queue.filter((q) => q.t > 0);
    if (this.queue.length || s.enemies.some((e) => e.hp && e.wave)) return;
    this.rest -= dt;
    if (this.rest > 0) return;
    this.rest = 1.5;
    this.wave++;
    if (this.plan.endless && this.wave > (save.best.abyss ?? 0)) save.best.abyss = this.wave;
    if (this.wave > 0) {
      save.coins += 2 + this.wave;
      if (this.wave % 2 === 0) save.hp = Math.min(save.maxHp, save.hp + 1);
      store();
      hudRefresh();
      sfx.ready();
    }
    const foes = this.plan.endless ? endlessWave(this.wave + 1) : (this.plan.waves[this.wave] ?? '').split('');
    if (!foes.length) return this.finish();
    toast('גל ' + (this.wave + 1) + (this.plan.endless ? '' : ' מתוך ' + this.plan.waves.length), 1500);
    const spots = [31, 22, 34, 12, 27, 18, 8, 25, 15];
    foes.forEach((k, i) => {
      // Never open a portal on top of the courier.
      let x = spots[(i + this.wave) % spots.length];
      if (Math.abs(x * TILE - s.x) < 150) x = x > 18 ? x - 11 : x + 11;
      this.queue.push({ kind: k as Kind, x: (x + 0.5) * TILE, y: FLY.includes(k) ? 7 * TILE : 12.9 * TILE, t: 0.75 + i * 0.28 });
    });
  }
  finish() {
    this.done = true;
    const id = this.s.fl.id;
    save.rooms['trial:' + id] = true;
    store();
    sfx.win();
    const chip = this.plan.chip!;
    if (!save.abilities[chip]) {
      for (const t of this.s.things) if (t.ch === 'G') t.img?.setVisible(true);
      say('קשת', 'עמדתם בניסיון. השבב במרכז החדר שלכם.', 4200);
    } else toast('הניסיון הושלם שוב!', 2600);
  }
}
export function takeChip(s: PlayScene) {
  const id = s.fl.trial?.chip;
  if (!id || save.abilities[id]) return;
  save.abilities[id] = true;
  save.coins += 25;
  store();
  sfx.card();
  const c = CHIPS[id];
  toast(c.icon + ' ' + c.title + ' · ' + c.detail, 5600);
}
