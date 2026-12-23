import type Phaser from 'phaser';
import { TILE, type Floor } from '../data/floors';
import { save, lessonOpen, store } from './save';
import { toast } from './ui';
import { sfx } from '../sfx';
import { vlanById } from '../data/vlans';

export function linkAt(f: Floor, x: number, y: number) {
  return f.chapter?.links.find((l) => (l.a[0] === x && l.a[1] === y) || (l.b[0] === x && l.b[1] === y));
}
export function repairKey(f: Floor, x: number) {
  return 'repair:' + f.id + ':' + x;
}
export function faultFor(f: Floor, x: number) {
  const row = f.rows.find((r) => r[x] === '!');
  return row?.indexOf('=', x + 1) ?? -1;
}
export function revealed(f: Floor, x: number) {
  return !!save.rooms['wave:' + f.id + ':' + x];
}
export function reveal(f: Floor, x: number, y: number) {
  if (f.id !== 'f6' && f.id !== 'f8') return;
  let changed = false;
  f.rows.forEach((row, ty) => {
    for (const m of row.matchAll(/~+/g)) {
      const left = m.index!,
        right = left + m[0].length;
      if (x < left - 8 || x > right + 8 || Math.abs(ty - y) > 7 || revealed(f, left)) continue;
      if (x > left - 0.4 && x < right + 0.4 && Math.abs(y - ty - 0.5) < 1) continue;
      for (let i = left; i < right; i++) save.rooms['wave:' + f.id + ':' + i] = true;
      changed = true;
    }
  });
  if (changed) {
    store();
    sfx.ready();
    toast('הגל התייצב. הגשר נשאר פתוח.', 1400);
  }
}

export function drawMechanisms(g: Phaser.GameObjects.Graphics, f: Floor, t: number, from: number, to: number) {
  if (!f.chapter && f.id !== 'f8') return;
  for (const link of f.chapter?.links ?? []) {
    const [x, y] = link.a.map((v) => v * TILE + 16),
      [u, v] = link.b.map((n) => n * TILE + 16);
    if (link.mode === 'rail') {
      for (const d of [-13, 13]) {
        g.lineStyle(5, 0x102856).lineBetween(x + d, y, u + d, v);
        g.lineStyle(1.5, 0x86eaff).lineBetween(x + d, y, u + d, v);
      }
    } else g.lineStyle(2, 0xffd075, 0.4).lineBetween(x, y, u, v);
    for (let i = 0; i < 9; i++) {
      const p = (t * 0.24 + i / 9) % 1;
      const a = x + (u - x) * p,
        b = y + (v - y) * p;
      g.fillStyle(link.tag ? vlanById(link.tag).color : [0x81ffff, 0xffb0e9, 0x56ff9b][i % 3], 0.82).fillRoundedRect(
        a - 6,
        b - 3,
        12,
        6,
        2,
      );
    }
  }
  const locked = f.chapter && !lessonOpen(f.chapter.lesson);
  for (let j = 2; j < f.rows.length; j++)
    for (let i = from; i <= to; i++) {
      const ch = f.rows[j][i],
        x = i * TILE,
        y = j * TILE;
      if ((ch === '|' && locked) || (ch === '=' && !save.rooms[repairKey(f, i)])) {
        const col = ch === '|' ? 0xffc553 : 0xff5268;
        g.fillStyle(0x100f29, 0.85).fillRect(x, y, 32, 32);
        g.fillStyle(col, 0.24).fillRect(x + 5, y, 22, 32);
        g.fillStyle(col, 0.9)
          .fillRect(x + 3, y, 3, 32)
          .fillRect(x + 26, y, 3, 32);
        g.lineStyle(3, col, 0.74).lineBetween(x + 6, y + 25, x + 26, y + 7);
      } else if (ch === '~') {
        const on = revealed(f, i);
        g.fillStyle(0x6736b8, on ? 0.86 : 0.12).fillRect(x, y, 32, 32);
        g.lineStyle(on ? 3 : 1.5, 0x94fcff, on ? 1 : 0.57);
        if (on) g.lineBetween(x, y, x + 32, y);
        for (let k = 0; k < 4; k++) {
          const wave = (n: number) => y + 15 + 6 * Math.sin(t * 4 + n * 0.8 + i * 3.2);
          g.lineBetween(x + k * 8, wave(k), x + k * 8 + 8, wave(k + 1));
        }
      } else if (ch === 'W') {
        g.fillStyle(0x87ffef, 0.13).fillRect(x, y, 32, 32);
        const dy = y + 32 - ((t * 84 + i * 5) % 32);
        g.lineStyle(2, 0xddffff, 0.65)
          .lineBetween(x + 10, dy, x + 16, dy - 7)
          .lineBetween(x + 16, dy - 7, x + 22, dy);
      } else if (ch === '#' && j > 2 && f.rows[j - 1][i] === '#') {
        for (const side of [-1, 1]) {
          if (f.rows[j][i + side] !== '.') continue;
          const a = x + (side > 0 ? 31 : 1);
          g.lineStyle(2, f.accent, 0.68).lineBetween(a, y, a, y + 32);
          if (j % 2 === 0)
            g.lineStyle(2, 0xfff6bf, 0.58)
              .lineBetween(a, y + 9, a - side * 6, y + 16)
              .lineBetween(a - side * 6, y + 16, a, y + 23);
        }
      }
    }
}

export function stationLabel(f: Floor, x: number, y: number) {
  const l = linkAt(f, x, y);
  if (!l) return '';
  if (l.mode === 'rail') return (y === l.a[1] ? l.b[1] : l.a[1]) < y ? 'עלייה במסילה ↑' : 'ירידה במסילה ↓';
  return x === l.a[0] ? 'מעבר דרך VLAN ' + l.tag : 'שער חזרה';
}
