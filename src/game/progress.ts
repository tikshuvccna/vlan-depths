/** How much of the tower is finished, for the ending screen. */
import { save } from './save';
import { shardCount, letterCount } from './exploration';
import { chipCount } from './trial';
import { BOSS_ORDER } from './bosses';

export const bossesBeaten = (): number => BOSS_ORDER.filter(([, id]) => save.defeated[id]).length;
export function completion(): number {
  const lessons = Object.values(save.lessons).filter((l) => l.quiz && l.medal).length;
  const have = lessons + save.cards.length + shardCount() + letterCount() + chipCount() + bossesBeaten() + [save.defeated.finale, save.defeated.afterglow, save.rooms.thorns].filter(Boolean).length;
  return Math.min(100, Math.floor((100 * have) / (6 + 8 + 3 + 5 + 5 + 7 + 3)));
}
export function playTime(): string {
  const m = Math.max(1, Math.round(save.playMs / 60000));
  return m < 60 ? m + ' דקות' : Math.floor(m / 60) + ' שעות ו־' + (m % 60) + ' דקות';
}
