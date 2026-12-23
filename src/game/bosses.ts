/** Special moves of the guardians. The plain volleys stay in the scene. */
import type Phaser from 'phaser';
import type { PlayScene, Boss } from './PlayScene';
import { TILE, type BossRoom } from '../data/floors';
import { save } from './save';
import { sfx } from '../sfx';
import { shock, spawnFoe, type Kind } from './foes';

const LENGTH = { slam: 1.75, dash: 2.15, spiral: 1.9, strikes: 2.3, summon: 1.1 };
const GANG: Record<string, Kind[][]> = {
  flood: [['e'], ['e', 'e'], ['e', 'f']],
  colorManager: [['e', 'e'], ['f', 'f'], ['h', 'e']],
  rail: [['f', 'f'], ['v'], ['v', 'f']],
  forge: [['h'], ['m'], ['h', 'm']],
  eclipse: [['v', 'e'], ['m', 'h'], ['n', 'v']],
};
export const bossMax = (room: BossRoom) => (save.settings.calm ? Math.round(room.hp / 4) * 3 : room.hp);
/** True when the next attack is a special move and not a volley. */
export const special = (b: Boss) => b.turn % 2 === 1;
export function startMove(s: PlayScene, b: Boss, room: BossRoom) {
  const move = room.moves[((b.turn - 1) / 2) % room.moves.length];
  b.move = move;
  b.mt = 0;
  b.done = 0;
  b.side = s.x + 11 < ((room.arena + room.end) / 2) * TILE ? 1 : -1;
  sfx.alert();
}
export function stepMove(s: PlayScene, b: Boss, room: BossRoom, dt: number): boolean {
  stepStrikes(s, b, room, dt);
  if (!b.move) return false;
  const slow = save.settings.calm ? 0.75 : 1,
    deck = room.deck * TILE,
    left = (room.arena + 3) * TILE,
    right = (room.end - 1) * TILE;
  const was = b.mt;
  b.mt += dt * slow;
  const t = b.mt;
  const ease = (x: number, y: number, k: number) => {
    b.x += (x - b.x) * Math.min(1, k * dt);
    b.y += (y - b.y) * Math.min(1, k * dt);
  };
  if (b.move === 'slam') {
    if (t < 0.72) {
      if (t < 0.55) b.aimX = Math.max(left, Math.min(right, s.x + 11));
      ease(b.aimX, deck - 270, 9);
    } else if (t < 0.92) {
      b.y = Math.min(deck - 66, b.y + 1250 * dt);
    } else {
      b.y = deck - 66;
      if (was < 0.92) {
        shock(s, b.x, deck, 270, 1.5);
        if (b.phase > 0) shock(s, b.x, deck - 44, 215, 1.5);
        s.quake(0.007, 220);
        sfx.boom();
      }
    }
  } else if (b.move === 'dash') {
    const from = b.side > 0 ? right : left,
      to = b.side > 0 ? left : right;
    if (t < 0.95) ease(from, deck - 52, 7);
    else {
      if (was < 0.95) sfx.dash();
      const step = Math.sign(to - b.x) * (640 + b.phase * 50) * dt * slow;
      if (Math.abs(to - b.x) > Math.abs(step)) b.x += step;
      b.y += (deck - 52 - b.y) * 9 * dt;
    }
  } else if (b.move === 'spiral') {
    ease((left + right) / 2, deck - 190, 5);
    if (t > 0.5 && t < 1.75) {
      const every = 0.1 - b.phase * 0.012;
      if (Math.floor((t - 0.5) / every) !== Math.floor((was - 0.5) / every)) {
        for (let i = 0; i < 2 + (b.phase > 1 ? 1 : 0); i++) {
          const a = t * 3.4 * b.side + (i * Math.PI * 2) / (2 + (b.phase > 1 ? 1 : 0)),
            id = [10, 20, 30][(b.done + i) % 3];
          s.orbs.push({
            x: b.x,
            y: b.y,
            vx: Math.cos(a) * 178 * slow,
            vy: Math.sin(a) * 178 * slow,
            vlan: id,
            life: 4,
            img: s.add.image(b.x, b.y, 'orb' + id).setDepth(5),
          });
        }
        if (b.done++ % 4 === 0) sfx.shot();
      }
    }
  } else if (b.move === 'strikes') {
    ease(s.x + 11, deck - 245, 2.2);
    const n = 3 + b.phase;
    if (b.done < n && t > 0.3 + b.done * 0.36) {
      const lead = b.done % 2 ? s.vx * 0.45 : 0;
      b.strikes.push({ x: Math.max(left - 40, Math.min(right + 40, s.x + 11 + lead)), t: 0 });
      b.done++;
      sfx.alert();
    }
  } else if (b.move === 'summon') {
    ease(b.x, deck - 215, 4);
    if (was < 0.6 && t >= 0.6) {
      const living = s.enemies.filter((e) => e.hp && e.wave).length;
      const gang = (GANG[room.id] ?? [['e']])[b.phase];
      if (living < 3)
        gang.forEach((k, i) => {
          const x = Math.max(left, Math.min(right, b.x + (i ? 1 : -1) * 130));
          const e = spawnFoe(s, k, x, deck - (k === 'f' || k === 'v' || k === 'n' ? 130 : 0), true);
          s.burst(x, e.y + 14, 0xffd18a, 20);
        });
      sfx.wave();
    }
  }
  // The body hurts only while it is a weapon.
  if ((b.move === 'dash' && t > 0.95) || (b.move === 'slam' && t > 0.72 && t < 1)) {
    if (Math.abs(s.x + 11 - b.x) < 52 && Math.abs(s.y + 15 - b.y) < 50) s.hurt(1, s.x + 11 > b.x ? 1 : -1);
  }
  if (t > LENGTH[b.move]) b.move = null;
  return true;
}
function stepStrikes(s: PlayScene, b: Boss, room: BossRoom, dt: number) {
  for (const k of b.strikes) {
    const was = k.t;
    k.t += dt * (save.settings.calm ? 0.75 : 1);
    if (was < 0.78 && k.t >= 0.78) {
      sfx.boom();
      s.burst(k.x, room.deck * TILE - 6, 0xfff3b0, 14);
      s.quake(0.003, 80);
    }
    if (k.t > 0.78 && k.t < 0.95 && Math.abs(s.x + 11 - k.x) < 31 && s.y < room.deck * TILE) s.hurt(1, s.x + 11 > k.x ? 1 : -1);
  }
  b.strikes = b.strikes.filter((k) => k.t < 1.1);
}
export function drawMove(s: PlayScene, g: Phaser.GameObjects.Graphics, b: Boss, room: BossRoom) {
  const deck = room.deck * TILE;
  for (const k of b.strikes) {
    const top = s.cameras.main.scrollY;
    if (k.t < 0.78) {
      const p = k.t / 0.78;
      g.fillStyle(0xff5a6e, 0.12 + 0.14 * p).fillRect(k.x - 24, top, 48, deck - top);
      g.lineStyle(2, 0xffb08a, 0.9).strokeEllipse(k.x, deck - 3, 60 * p + 4, 12);
    } else {
      const p = 1 - (k.t - 0.78) / 0.32;
      g.fillStyle(0xfff6c4, 0.75 * p).fillRect(k.x - 24 * p, top, 48 * p, deck - top);
      g.lineStyle(4, 0x9ff6ff, p);
      let x = k.x;
      for (let y = top; y < deck; y += 34) {
        const nx = k.x + Math.sin(y * 7.7 + k.x) * 21;
        g.lineBetween(x, y, nx, y + 34);
        x = nx;
      }
    }
  }
  if (b.move === 'slam' && b.mt < 0.72) {
    g.fillStyle(0xff2f4f, 0.3).fillRect(b.aimX - 52, b.y, 104, deck - b.y);
    for (const side of [-52, 50]) g.fillStyle(0xffe08a, 0.85).fillRect(b.aimX + side, b.y, 2, deck - b.y);
    g.lineStyle(3, 0xffa07a, 0.95).strokeEllipse(b.aimX, deck - 3, 130 - b.mt * 60, 16);
  }
  if (b.move === 'dash' && b.mt < 0.95) {
    const to = b.side > 0 ? (room.arena + 3) * TILE : (room.end - 1) * TILE;
    g.fillStyle(0xff5a6e, 0.1 + b.mt * 0.14).fillRect(Math.min(b.x, to), deck - 96, Math.abs(b.x - to), 92);
    for (let i = 0; i < 9; i++) {
      const x = b.x + ((to - b.x) * ((i / 9 + b.mt) % 1)),
        d = Math.sign(to - b.x) * 16;
      g.fillStyle(0xffb18a, 0.8).fillTriangle(x, deck - 68, x, deck - 34, x + d, deck - 51);
    }
  }
}
