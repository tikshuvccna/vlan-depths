/** Moving parts of the tower: trams, presses, sub-interface beams and radio decks. */
import type Phaser from 'phaser';
import type { PlayScene } from './PlayScene';
import { TILE, type Machine } from '../data/floors';
import { vlanById } from '../data/vlans';
import { sfx } from '../sfx';
import { toast } from './ui';
import { save, store } from './save';

/** Channel decks: 1, 6 and 11 take turns, with a shared moment so the next one is already solid. */
export const CYCLE = 4.8;
const SPAN = CYCLE / 3;
export const CHANNELS = [1, 6, 11];
const AIR = [0x72ffd0, 0xffd66e, 0xff8fd8];
/** Seconds this channel stays on the air. Negative when it is off. */
export function onAir(ch: number, t: number): number {
  const p = (((t - ch * SPAN) % CYCLE) + CYCLE) % CYCLE;
  return SPAN * 1.75 - p;
}
export function carAt(m: Extract<Machine, { kind: 'car' }>, t: number) {
  // Smooth shuttle with a stop at both ends
  const u = (t / m.period) % 1,
    v = u < 0.5 ? u * 2 : 2 - u * 2,
    q = Math.min(1, Math.max(0, (v - 0.12) / 0.76)),
    e = q * q * (3 - 2 * q);
  return { x: (m.a[0] + (m.b[0] - m.a[0]) * e) * TILE, y: (m.a[1] + (m.b[1] - m.a[1]) * e) * TILE };
}
/** Bottom edge of a press head, and whether it is falling. Rises slowly, shakes, drops fast. */
export function pressAt(m: Extract<Machine, { kind: 'press' }>, t: number) {
  const u = (t / m.period + m.phase) % 1,
    up = m.top * TILE + 58,
    down = m.bottom * TILE;
  if (u < 0.5) return { y: up, warn: u > 0.27, fall: false };
  if (u < 0.57) return { y: up + (down - up) * ((u - 0.5) / 0.07) ** 2, warn: false, fall: true };
  if (u < 0.7) return { y: down, warn: false, fall: false };
  return { y: down + (up - down) * ((u - 0.7) / 0.3), warn: false, fall: false };
}
export class Machines {
  t = 0;
  list: Machine[];
  imgs: Phaser.GameObjects.Image[] = [];
  labels: Phaser.GameObjects.Text[] = [];
  riding: Machine | null = null;
  private slammed = new Set<Machine>();
  constructor(readonly s: PlayScene) {
    this.list = s.fl.machines ?? [];
    for (const m of this.list) {
      if (m.kind === 'car') this.imgs.push(s.add.image(0, 0, 'car').setDepth(2.5).setDisplaySize(m.w * TILE * 1.03, m.w * TILE * 1.03));
      else if (m.kind === 'press') this.imgs.push(s.add.image(0, 0, 'press').setDepth(2.6).setDisplaySize(106, 106));
      else {
        const v = m.kind === 'beam' ? vlanById(m.vlan) : null;
        this.labels.push(
          s.add
            .text(
              (m.x + (m.kind === 'blink' ? m.w / 2 : 0.5)) * TILE,
              m.kind === 'beam' ? (m.bottom - 3.4) * TILE : (m.y + 0.62) * TILE,
              v ? v.shape + ' ' + v.id : 'CH ' + CHANNELS[(m as { ch: number }).ch],
              {
                fontFamily: 'Arial',
                fontStyle: 'bold',
                fontSize: v ? '17px' : '12px',
                color: v ? v.css : '#eafcff',
                backgroundColor: v ? '#0c1027' : undefined,
                padding: v ? { x: 5, y: 2 } : undefined,
              },
            )
            .setOrigin(0.5)
            .setDepth(4),
        );
      }
    }
  }
  /** Solid from above only. Returns the platform under the feet between two heights. */
  under(x: number, w: number, from: number, to: number): { m: Machine; y: number } | null {
    for (const m of this.list) {
      if (m.kind === 'car') {
        const c = carAt(m, this.t);
        if (x + w > c.x && x < c.x + m.w * TILE && from <= c.y + 7 && to >= c.y - 1) return { m, y: c.y };
      } else if (m.kind === 'blink' && onAir(m.ch, this.t) > 0) {
        const y = m.y * TILE;
        if (x + w > m.x * TILE && x < (m.x + m.w) * TILE && from <= y + 3 && to >= y) return { m, y };
      }
    }
    return null;
  }
  step(dt: number) {
    const s = this.s,
      before = this.riding?.kind === 'car' ? carAt(this.riding, this.t) : null;
    this.t += dt;
    if (before && this.riding?.kind === 'car') {
      const now = carAt(this.riding, this.t),
        nx = s.x + now.x - before.x;
      if (!s.hits(nx, s.y, 22, 30)) s.x = nx;
      if (!s.hits(s.x, now.y - 30, 22, 30)) s.y = now.y - 30;
    }
    for (const m of this.list) {
      if (m.kind === 'press') {
        const p = pressAt(m, this.t),
          x = m.x * TILE;
        if (p.fall) this.slammed.delete(m);
        else if (p.y === m.bottom * TILE && !this.slammed.has(m)) {
          this.slammed.add(m);
          if (Math.abs(s.x - x) < 420) {
            sfx.boom();
            s.quake(0.003, 90);
            s.burst(x + 48, p.y, 0xffc48a, 9);
          }
        }
        const head = p.y - 62;
        if (s.x + 22 > x + 6 && s.x < x + 90 && s.y + 30 > head && s.y < p.y - 4 && !s.ride) {
          if (p.fall) s.hurt(1, s.x + 11 < x + 48 ? -1 : 1);
          // A closed press is a wall: ease the courier out to the nearer side.
          const side = s.x + 11 < x + 48 ? x - 17 : x + 91;
          if (!s.hits(side, s.y, 22, 30)) s.x = side;
        }
      } else if (m.kind === 'beam') {
        const x = m.x * TILE;
        if (s.vlan !== m.vlan && s.x + 22 > x + 9 && s.x < x + 23 && s.y + 30 > m.top * TILE && s.y < m.bottom * TILE && !s.ride) {
          const back = s.x + 11 < x + 16 ? -1 : 1;
          s.dashT = 0;
          s.hurt(1, back);
          s.x = back < 0 ? x - 15 : x + 25;
          s.vx = back * 220;
          if (!save.seenTips.beam) {
            save.seenTips.beam = true;
            store();
          }
          toast('הקרן שייכת ל־VLAN ' + m.vlan + '. התאימו את הפנס בפורט ועברו.', 2600);
        }
      }
    }
  }
  draw(g: Phaser.GameObjects.Graphics) {
    let i = 0,
      n = 0;
    const t = this.t;
    for (const m of this.list) {
      if (m.kind === 'car') {
        const c = carAt(m, t),
          half = (m.w * TILE) / 2;
        g.lineStyle(5, 0x0b1534, 0.9).lineBetween(m.a[0] * TILE + half, m.a[1] * TILE + 34, m.b[0] * TILE + half, m.b[1] * TILE + 34);
        g.lineStyle(1.5, 0x86eaff, 0.8).lineBetween(m.a[0] * TILE + half, m.a[1] * TILE + 34, m.b[0] * TILE + half, m.b[1] * TILE + 34);
        for (const p of [m.a, m.b]) g.fillStyle(0xffd27a).fillCircle(p[0] * TILE + half, p[1] * TILE + 34, 5);
        const img = this.imgs[i++];
        // The roof line sits 15 percent of the sprite above its centre.
        img.setPosition(c.x + half, c.y + img.displayHeight * 0.152);
      } else if (m.kind === 'press') {
        const p = pressAt(m, t),
          x = m.x * TILE + 48;
        const shake = p.warn ? Math.sin(t * 70) * 2 : 0;
        g.fillStyle(0x141a33).fillRect(x - 11, m.top * TILE, 22, Math.max(0, p.y - 100 - m.top * TILE));
        g.fillStyle(0xffb25c, 0.5).fillRect(x - 3, m.top * TILE, 3, Math.max(0, p.y - 100 - m.top * TILE));
        this.imgs[i++].setPosition(x + shake, p.y - 43);
        // Hazard mark on the floor
        for (let k = 0; k < 6; k++)
          g.fillStyle(p.warn ? 0xff5d4a : 0xffb84d, p.warn ? 0.9 : 0.4).fillRect(x - 46 + k * 16, m.bottom * TILE + 1, 9, 4);
        if (p.warn) g.fillStyle(0xff4a4a, 0.1 + 0.06 * Math.sin(t * 25)).fillRect(x - 44, p.y, 88, m.bottom * TILE - p.y);
      } else if (m.kind === 'beam') {
        const v = vlanById(m.vlan),
          ok = this.s.vlan === m.vlan,
          x = m.x * TILE + 16,
          y0 = m.top * TILE,
          h = (m.bottom - m.top) * TILE;
        g.fillStyle(v.color, ok ? 0.07 : 0.2).fillRect(x - 13, y0, 26, h);
        g.fillStyle(v.color, ok ? 0.25 : 0.65).fillRect(x - 5, y0, 10, h);
        g.fillStyle(0xffffff, ok ? 0.2 : 0.92).fillRect(x - 1.5, y0, 3, h);
        for (let k = 0; k < 9; k++) {
          const y = y0 + ((t * 210 + k * (h / 9)) % h);
          g.fillStyle(0xffffff, ok ? 0.25 : 0.8).fillCircle(x + Math.sin(t * 9 + k) * 8, y, 1.8);
        }
        g.fillStyle(0x0b1130).fillRect(x - 17, m.bottom * TILE - 8, 34, 8);
        g.fillStyle(v.color).fillRect(x - 13, m.bottom * TILE - 9, 26, 3);
        n++;
      } else {
        const left = onAir(m.ch, t),
          on = left > 0,
          col = AIR[m.ch],
          x = m.x * TILE,
          y = m.y * TILE,
          w = m.w * TILE;
        const blinkOut = on && left < 0.55 && Math.floor(t * 14) % 2 === 0;
        g.fillStyle(0x140f35, on ? 0.92 : 0.22).fillRoundedRect(x, y, w, 26, 7);
        g.fillStyle(col, on ? (blinkOut ? 0.25 : 0.95) : 0.12).fillRoundedRect(x, y, w, 5, 2);
        g.lineStyle(1.5, col, on ? 0.9 : 0.3).strokeRoundedRect(x, y, w, 26, 7);
        if (on)
          for (let k = 0; k < m.w * 4; k++)
            g.fillStyle(col, 0.16).fillRect(x + 4 + k * 8, y + 26, 3, 8 + 9 * Math.abs(Math.sin(t * 5 + k)));
        this.labels[n++].setAlpha(on ? 1 : 0.45);
      }
    }
  }
}
