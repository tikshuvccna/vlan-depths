/** Blender-made street furniture, chosen by the mood of the floor and planted on free ground. */
import type Phaser from 'phaser';
import { TILE, type Floor } from '../data/floors';
import { random } from './art';

export const PROPS: Record<string, [string, number][]> = {
  lobby: [['lamp', 142], ['tree', 158], ['globe', 128], ['lamp', 142], ['flag', 140]],
  gray: [['horns', 122], ['rack', 142], ['spool', 84], ['rack', 128], ['horns', 104]],
  color: [['crystal', 124], ['prism', 128], ['lamp', 136], ['crystal', 92], ['tree', 142]],
  rail: [['signal', 138], ['cargo', 118], ['spool', 82], ['rack', 128], ['signal', 118]],
  compass: [['globe', 142], ['clock', 134], ['prism', 122], ['clock', 104], ['lamp', 130]],
  forge: [['furnace', 142], ['chain', 138], ['cargo', 104], ['vent', 106], ['furnace', 118]],
  storm: [['dish', 138], ['shroom', 128], ['shroom', 94], ['vent', 98], ['dish', 114]],
  eclipse: [['sundial', 142], ['flag', 148], ['dish', 122], ['globe', 124], ['vent', 98]],
  afterglow: [['shroom', 138], ['crystal', 118], ['tree', 150], ['sundial', 128], ['shroom', 100]],
};
export const propFiles = (mood: string) => [...new Set((PROPS[mood] ?? []).map(([n]) => 'p-' + n))];
export function plantProps(s: Phaser.Scene, f: Floor): { x: number; y: number; name: string }[] {
  const list = PROPS[f.mood],
    out: { x: number; y: number; name: string }[] = [];
  if (!list) return out;
  const rand = random(f.w * 13 + f.rows.length),
    H = f.rows.length;
  const busy = (x: number, y: number) => {
    for (let i = -1; i <= 1; i++) if (!'.o'.includes(f.rows[y]?.[x + i] ?? '#') && !/[ef1-3rvthmnswiuqpjJ]/.test(f.rows[y][x + i])) return true;
    return false;
  };
  let n = Math.floor(rand() * list.length);
  for (let y = 5; y < H; y++) {
    let next = 0;
    for (let x = 2; x < f.w - 2; x++) {
      if (x < next || f.rows[y][x] !== '#' || f.rows[y][x - 1] !== '#' || f.rows[y][x + 1] !== '#') continue;
      if (f.rows[y - 1][x] === '#' || busy(x, y - 1)) continue;
      let room = 0;
      while (room < 6 && f.rows[y - 1 - room]?.[x] !== '#' && f.rows[y - 1 - room]?.[x + 1] !== '#') room++;
      const [name, size] = list[n % list.length];
      if (room * TILE < size * 0.92) continue;
      const deep = rand() < 0.4,
        k = (deep ? 0.72 : 1) * (0.92 + rand() * 0.16);
      s.add
        .image((x + 0.5) * TILE, y * TILE + 3, 'p-' + name)
        .setOrigin(0.5, 0.985)
        .setDisplaySize(size * k, size * k)
        .setFlipX(rand() > 0.5)
        .setTint(deep ? 0x6673a6 : 0xb4bede)
        .setDepth(deep ? -0.6 : -0.3);
      // The lamp of a prop sits near its top.
      if (!deep) out.push({ x: (x + 0.5) * TILE, y: y * TILE - size * k * 0.62, name: 'p-' + name });
      n++;
      next = x + 5 + Math.floor(rand() * 5);
    }
  }
  return out;
}
