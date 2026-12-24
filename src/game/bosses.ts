/**
 * The guardians. The fights follow a few rules that make a hard boss fair:
 * every attack has its own wind-up pose, leaves a short opening, and is never picked twice in a row.
 * Enough hits in a row knock the guardian down, which is the time to heal. New attacks join at every phase.
 */
import Phaser from 'phaser';
import type { PlayScene } from './PlayScene';
import { TILE, type BossRoom } from '../data/floors';
import { vlanById } from '../data/vlans';
import { save } from './save';
import { sfx, setMood } from '../sfx';
import { bossCard, toast } from './ui';
import { shock, spawnFoe, type Kind } from './foes';

type MoveName =
  | 'leap' | 'smash' | 'rocks' | 'rage' | 'dash' | 'airdash' | 'lance' | 'ring' | 'homing' | 'plunge' | 'sweep'
  | 'pillars' | 'strikes' | 'spiral' | 'dig' | 'balls' | 'combo' | 'swords' | 'beams' | 'summon' | 'gust';
interface Kit {
  tex: string;
  /** Size of the square sprite on screen, and of the body that hits and is hit. */
  px: number;
  w: number;
  h: number;
  /** Height of the body centre over the deck for guardians that fly. */
  hover?: number;
  /** Damage in one stretch that knocks it down. */
  poise: number;
  line: string;
  tip: string;
  moves: MoveName[][];
  gang?: Kind[];
}
/** Units of the Blender frame, and how far below its centre the feet stand. */
const FRAME = 13.4,
  FEET = 3.7;
const KITS: Record<string, Kit> = {
  flood: {
    tex: 'flood', px: 285, w: 92, h: 132, poise: 9,
    line: 'שידור אחד, שכולם מוכרחים לשמוע',
    tip: 'קפצו מעל גל ההלם. כשהוא נופל, זה הזמן לרפא או להכות.',
    moves: [['leap', 'smash'], ['leap', 'smash', 'rocks'], ['leap', 'smash', 'rocks', 'rage']],
  },
  colorManager: {
    tex: 'keeper', px: 250, w: 62, h: 112, hover: 104, poise: 10,
    line: 'שופט הגבולות של קומה שתיים',
    tip: 'רק חרב בצבע המגן פוגעת. החליפו צבע בפורטים.',
    moves: [['ring', 'homing', 'sweep'], ['ring', 'homing', 'plunge', 'sweep'], ['ring', 'plunge', 'strikes', 'homing', 'summon']],
    gang: ['e', 'f'],
  },
  rail: {
    tex: 'rail', px: 240, w: 46, h: 98, poise: 9,
    line: 'אבירת ה־Trunk, מהירה מכל תג',
    tip: 'היא מהירה. התחמקו קודם, ורק אחר כך הכו.',
    moves: [['dash', 'airdash', 'lance'], ['dash', 'airdash', 'lance', 'combo'], ['dash', 'airdash', 'lance', 'combo', 'pillars']],
  },
  compass: {
    tex: 'compass', px: 255, w: 54, h: 122, poise: 12,
    line: 'שני ממשקים, להב אחד',
    tip: 'כמו תת־ממשקים על אותו כבל: בקרוב יהיו שניים.',
    moves: [['dash', 'plunge', 'lance'], ['dash', 'plunge', 'lance'], ['dash', 'plunge', 'lance', 'airdash']],
  },
  forge: {
    tex: 'forge', px: 275, w: 108, h: 86, poise: 13,
    line: 'אלף כתובות מזויפות, קיבה אחת',
    tip: 'הכו בכדורים כדי להחזיר אותם אליו.',
    moves: [['balls', 'dash', 'dig'], ['balls', 'dash', 'dig', 'leap'], ['balls', 'dig', 'leap', 'rocks', 'summon']],
    gang: ['h', 'e'],
  },
  storm: {
    tex: 'storm', px: 275, w: 112, h: 82, hover: 132, poise: 12,
    line: 'כל הערוצים מדברים בבת אחת',
    tip: 'הכו למעלה מתחתיו, או קפצו והכו למטה מעליו.',
    moves: [['strikes', 'sweep', 'ring'], ['strikes', 'sweep', 'spiral', 'gust'], ['strikes', 'sweep', 'spiral', 'gust', 'beams']],
  },
  eclipse: {
    tex: 'eclipse', px: 292, w: 60, h: 134, poise: 14,
    line: 'האור האחרון, הפוך',
    tip: 'שלושה מגנים, ואחריהם הלב.',
    moves: [
      ['combo', 'plunge', 'pillars'],
      ['combo', 'plunge', 'airdash', 'swords'],
      ['combo', 'dash', 'plunge', 'spiral', 'swords', 'summon'],
      ['combo', 'airdash', 'plunge', 'pillars', 'swords', 'beams', 'dash'],
    ],
    gang: ['n', 'v'],
  },
};
export const bossFiles = (id: string): string[] => (KITS[id] ? [0, 1, 2, 3, 4].map((i) => 'b-' + KITS[id].tex + i) : []);
export const bossPortrait = (id: string): string => 'b-' + KITS[id].tex + '0';
export const bossLine = (id: string): string => KITS[id].line;
export const BOSS_ORDER: [string, string][] = [
  ['f1', 'flood'], ['f2', 'colorManager'], ['f3', 'rail'], ['f4', 'compass'], ['f5', 'forge'], ['f6', 'storm'], ['f7', 'eclipse'],
];

/** One body. The Interpreter fights with two. */
interface Actor {
  x: number;
  y: number;
  vx: number;
  vy: number;
  dir: number;
  img: Phaser.GameObjects.Image;
  move: MoveName | null;
  t: number;
  was: number;
  /** Steps done inside a move, and free numbers for it. */
  n: number;
  mark: number;
  aim: number;
  wait: number;
  recent: MoveName[];
  pose: number;
  /** Falls and lands. Flying bodies and hanging jumps turn it off. */
  heavy: boolean;
  ground: boolean;
  landed: boolean;
  /** Under the floor or between two places: cannot hit or be hit. */
  gone: boolean;
  alpha: number;
  sink: number;
  spin: number;
  trail: number;
}
type HazardKind = 'rock' | 'ball' | 'lance' | 'pillar' | 'strike' | 'blade' | 'beam' | 'seek' | 'cut';
interface Hazard {
  k: HazardKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  t: number;
  /** Seconds of warning before it can hurt, and seconds until it is gone. */
  warn: number;
  life: number;
  n: number;
  dmg: number;
  mine?: boolean;
}
export interface Cut {
  x: number;
  y: number;
  w: number;
  h: number;
}
const overlap = (a: Cut, b: Cut) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const seen = new Set<string>();
export type BossState = 'sleep' | 'intro' | 'fight' | 'stagger' | 'shift' | 'dying';

export class BossFight {
  readonly kit: Kit;
  readonly all: Actor[] = [];
  readonly deck: number;
  readonly left: number;
  readonly right: number;
  readonly phases: number;
  state: BossState = 'sleep';
  clock = 0;
  hp: number;
  max: number;
  phase = 0;
  vlan = 10;
  poise = 0;
  falls = 0;
  dead = false;
  flash = 0;
  clink = 0;
  hazards: Hazard[] = [];
  /** Seconds of the fight, for the record in the hall. */
  time = 0;
  private hits = 0;
  private g: Phaser.GameObjects.Graphics;
  private glyph: Phaser.GameObjects.Text;
  constructor(
    readonly s: PlayScene,
    readonly room: BossRoom,
    cx: number,
  ) {
    const kit = (this.kit = KITS[room.id]);
    this.deck = room.deck * TILE;
    this.left = (room.lock + 1) * TILE;
    this.right = (room.end + 1) * TILE;
    this.phases = room.id === 'eclipse' ? 4 : 3;
    this.hp = this.max = room.hp * (save.settings.calm ? 0.7 : 1);
    this.g = s.add.graphics().setDepth(5.4);
    this.glyph = s.add
      .text(0, 0, '●', { fontFamily: 'Arial', fontSize: '26px', fontStyle: 'bold', color: '#fff', stroke: '#050816', strokeThickness: 5 })
      .setOrigin(0.5)
      .setDepth(5.5)
      .setVisible(false);
    this.join(Math.min(cx + 150, this.right - 90));
  }
  private join(x: number): Actor {
    const { kit, s } = this;
    const a: Actor = {
      x, y: this.deck - (kit.hover ?? kit.h / 2), vx: 0, vy: 0, dir: -1, img: s.add.image(x, this.deck, 'b-' + kit.tex + '0').setDepth(4),
      move: null, t: 0, was: 0, n: 0, mark: 0, aim: 0, wait: 0.5, recent: [], pose: 0, heavy: !kit.hover, ground: true, landed: false, gone: false, alpha: 1, sink: 0, spin: 0, trail: 0,
    };
    this.all.push(a);
    return a;
  }
  get x() {
    return this.all[0].x;
  }
  get y() {
    return this.all[0].y;
  }
  get active() {
    return this.state !== 'sleep' && !this.dead;
  }
  /** Colour rules of the guardian. The last phase of the Eclipse drops them. */
  get shield() {
    return this.room.shield && this.phase < 3;
  }
  get stunned() {
    return this.state === 'stagger';
  }
  /** Arena doors: closed from the first roar until the end. */
  blocks(tx: number, ty: number): boolean {
    return this.active && ty < this.room.deck && ty > this.room.deck - 14 && (tx === this.room.lock || tx === this.room.end + 1);
  }
  private get px() {
    return this.s.x + 11;
  }
  private get calm() {
    return save.settings.calm;
  }
  private get tempo() {
    return this.calm ? 0.76 : 1 + this.phase * 0.07;
  }
  private get strong() {
    return this.s.fl.tier >= 4 && !this.calm ? 2 : 1;
  }
  body(a: Actor): Cut {
    return { x: a.x - this.kit.w / 2, y: a.y - this.kit.h / 2, w: this.kit.w, h: this.kit.h };
  }
  private go(state: BossState) {
    this.state = state;
    this.clock = 0;
  }
  private clear() {
    this.hazards = [];
    this.s.wind = 0;
    for (const o of this.s.orbs) o.img.destroy();
    this.s.orbs = [];
  }

  // ---------- frame ----------
  step(dt: number): void {
    if (this.dead) return;
    const s = this.s;
    this.clock += dt;
    this.flash = Math.max(0, this.flash - dt);
    this.clink = Math.max(0, this.clink - dt);
    if (this.state === 'sleep') {
      if (s.x > this.left + 40 && s.x < this.right && Math.abs(s.y - this.deck) < 300) this.start();
      else return this.dress();
    } else if (this.state === 'intro') {
      const long = !seen.has(this.room.id),
        roar = long ? 1 : 0.35;
      for (const a of this.all) a.pose = this.clock > roar ? 3 : this.clock > roar - 0.35 ? 2 : 0;
      if (this.clock - dt < roar && this.clock >= roar) this.roar();
      if (this.clock > roar + (long ? 0.95 : 0.5)) {
        seen.add(this.room.id);
        this.go('fight');
      }
    } else if (this.state === 'fight') {
      this.time += dt;
      for (const a of this.all) this.act(a, dt);
    } else if (this.state === 'stagger') {
      this.time += dt;
      for (const a of this.all) {
        a.pose = 4;
        a.vx *= 1 - Math.min(1, 5 * dt);
      }
      if (this.clock > (this.calm ? 3 : 2.15)) {
        this.poise = 0;
        this.go('fight');
        for (const a of this.all) {
          a.move = null;
          a.wait = 0.25;
          a.heavy = !this.kit.hover;
        }
        // Anger after getting up, as a price for the opening.
        if (this.room.id === 'flood' && this.phase > 0) this.begin(this.all[0], 'rage');
      }
    } else if (this.state === 'shift') {
      const heart = this.phase === 3,
        roar = heart ? 1.7 : 0.45;
      for (const a of this.all) {
        a.pose = this.clock < roar ? 4 : 3;
        a.vx = 0;
      }
      if (this.clock - dt < roar && this.clock >= roar) {
        this.roar();
        if (this.room.id === 'compass' && this.all.length < 2) {
          const twin = this.join(this.px < (this.left + this.right) / 2 ? this.right - 70 : this.left + 70);
          twin.wait = 1.1;
          s.burst(twin.x, twin.y, 0x4af0bf, 40);
          toast('הממשק התפצל לשניים!', 1800);
        }
      }
      if (this.clock > roar + 0.75) {
        this.go('fight');
        for (const a of this.all) {
          a.heavy = !this.kit.hover;
          a.move = null;
          a.wait = 0.15 + this.all.indexOf(a) * 0.5;
        }
      }
    } else if (this.state === 'dying') this.die(dt);
    if (this.dead) return;
    for (const a of this.all) this.move(a, dt);
    this.stepHazards(dt);
    this.touch();
    this.dress();
    this.bar();
  }
  private start() {
    const s = this.s;
    this.go('intro');
    this.time = 0;
    sfx.door();
    s.quake(0.004, 260);
    s.bossBar.classList.remove('hide');
    setMood('boss');
    if (!seen.has(this.room.id)) bossCard(this.room.name, this.kit.line);
    else toast(this.kit.tip, 2600);
  }
  private roar() {
    const s = this.s;
    sfx.roar();
    s.quake(0.009, 620);
    s.atmos.flash(this.x, this.y - 30, 0xffffff, 2.4);
    for (let i = 0; i < 3; i++) this.s.ringAt(this.x, this.y - 20, this.s.fl.accent, i * 0.12);
    // The shout pushes the courier back, so a new phase never starts with a free hit.
    if (Math.abs(this.px - this.x) < 190) {
      s.vx = Math.sign(this.px - this.x || 1) * 430;
      s.wallLock = 0.16;
      s.inv = Math.max(s.inv, 0.7);
    }
  }

  // ---------- choosing and running attacks ----------
  private begin(a: Actor, m: MoveName) {
    a.move = m;
    a.t = a.was = a.n = a.mark = a.trail = 0;
    a.dir = Math.sign(this.px - a.x) || 1;
    a.recent = [m, ...a.recent].slice(0, 2);
    // A glint on the weapon opens every attack.
    this.s.atmos.flash(a.x + a.dir * 30, a.y - this.kit.h * 0.42, 0xfff2c0, 0.8);
  }
  private act(a: Actor, dt: number) {
    if (!a.move) {
      a.wait -= dt * this.tempo;
      this.idle(a, dt);
      if (a.wait > 0 || (a.heavy && !a.ground)) return;
      const near = Math.abs(this.px - a.x) < 215;
      const pool = this.kit.moves[Math.min(this.phase, this.kit.moves.length - 1)].filter((m) => {
        if (!near && (m === 'smash' || m === 'combo')) return false;
        if (m === 'summon' && this.s.enemies.some((e) => e.hp && e.wave)) return false;
        // Two bodies never start the same attack together.
        return !this.all.some((o) => o !== a && o.move === m);
      });
      const fresh = pool.filter((m) => m !== a.recent[0] && (pool.length < 4 || m !== a.recent[1]));
      const list = fresh.length ? fresh : pool.length ? pool : (['dash'] as MoveName[]);
      this.begin(a, list[Math.floor(Math.random() * list.length)]);
    }
    a.was = a.t;
    a.t += dt * this.tempo;
    if (MOVES[a.move!](this, a, dt)) {
      a.move = null;
      a.heavy = !this.kit.hover;
      a.gone = false;
      a.alpha = 1;
      a.sink = 0;
      a.pose = 0;
      a.wait = [0.72, 0.56, 0.42, 0.34][this.phase] + Math.random() * 0.25 + (this.all.length > 1 ? 0.75 : 0);
    }
  }
  private idle(a: Actor, dt: number) {
    const gap = this.px - a.x,
      hover = this.kit.hover;
    a.dir = Math.sign(gap) || a.dir;
    a.spin *= 1 - Math.min(1, 8 * dt);
    a.pose = Math.floor(this.s.time.now / 260) % 2;
    if (hover) {
      // Comes down after an attack. This is the opening to hit it.
      const low = this.deck - hover + 18 + Math.sin(this.time * 2.6) * 14;
      a.vx = Phaser.Math.Clamp((this.px - Math.sign(gap || 1) * 120 - a.x) * 2, -150, 150);
      a.vy = (low - a.y) * 5;
    } else if (a.ground) a.vx = Math.abs(gap) > 150 ? a.dir * 74 : Math.abs(gap) < 70 ? -a.dir * 50 : 0;
  }
  /** True in the frame that crosses this moment of the attack. */
  on(a: Actor, at: number) {
    return a.was < at && a.t >= at;
  }
  near(a: Actor, x: number, y: number, k: number, dt: number) {
    const e = Math.min(1, k * dt);
    a.x += (x - a.x) * e;
    a.y += (y - a.y) * e;
    a.vx = a.vy = 0;
  }
  clampX(x: number) {
    const half = this.kit.w / 2 + 6;
    return Phaser.Math.Clamp(x, this.left + half, this.right - half);
  }
  haz(k: HazardKind, x: number, y: number, o: Partial<Hazard> = {}) {
    this.hazards.push({ k, x, y, vx: 0, vy: 0, w: 30, h: 30, t: 0, warn: 0, life: 4, n: 0, dmg: 1, ...o });
  }
  /** The weapon itself: a short arc in front of the body. */
  cut(a: Actor, reach: number, tall = this.kit.h, dmg = this.strong) {
    const x = a.dir > 0 ? a.x : a.x - reach;
    this.haz('cut', x + reach / 2, a.y + this.kit.h / 2 - tall / 2, { w: reach, h: tall, life: 0.15, n: a.dir, dmg });
    sfx.blade();
  }
  orb(x: number, y: number, angle: number, speed: number, vlan: number, life = 4.5) {
    const k = this.calm ? 0.75 : 1;
    this.s.orbs.push({ x, y, vx: Math.cos(angle) * speed * k, vy: Math.sin(angle) * speed * k, vlan, life, img: this.s.add.image(x, y, 'orb' + vlan).setDepth(5) });
  }
  slam(a: Actor, speed = 300, tall = false) {
    shock(this.s, a.x, this.deck, speed, 1.6);
    if (tall) shock(this.s, a.x, this.deck - 40, speed * 0.72, 1.6);
    this.s.quake(0.009, 240);
    sfx.boom();
    for (let i = 0; i < 18; i++)
      this.s.atmos.spark(a.x + (Math.random() - 0.5) * this.kit.w, this.deck - 4, (Math.random() - 0.5) * 620, -80 - Math.random() * 330, i % 3 ? 0xa9bdf0 : this.s.fl.accent, 0.6, 2.4, true);
  }
  rocks(n: number, spread = 0.09) {
    const from = this.left + 30,
      to = this.right - 30;
    for (let i = 0; i < n; i++)
      this.haz('rock', i === 0 ? this.px : from + Math.random() * (to - from), this.deck - 420, { warn: 0.5 + i * spread, w: 30, h: 30, n: Math.random() * 6 });
  }
  get list() {
    return this.all;
  }
  get heroX() {
    return this.px;
  }
  get heavyHit() {
    return this.strong;
  }
  gang() {
    const kinds = this.kit.gang ?? ['e'];
    kinds.forEach((k, i) => {
      const x = this.clampX(this.x + (i ? 1 : -1) * 150);
      const e = spawnFoe(this.s, k, x, this.deck - ('fvn'.includes(k) ? 130 : 0), true);
      this.s.burst(x, e.y + 14, 0xffd18a, 20);
    });
    sfx.wave();
  }
  private move(a: Actor, dt: number) {
    const half = this.kit.h / 2;
    if (a.heavy || this.state === 'stagger' || this.state === 'dying') a.vy = Math.min(1500, a.vy + 2100 * dt);
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    const x = this.clampX(a.x);
    if (x !== a.x) {
      a.x = x;
      a.vx = 0;
    }
    a.landed = false;
    if (a.y + half >= this.deck) {
      a.landed = !a.ground && a.vy > 200;
      a.y = this.deck - half;
      if (a.vy > 0) a.vy = 0;
      a.ground = true;
      if (a.landed && this.state === 'stagger') {
        this.s.quake(0.008, 200);
        sfx.boom();
      }
    } else a.ground = false;
  }

  // ---------- hazards ----------
  private stepHazards(dt: number) {
    const s = this.s,
      hero: Cut = { x: s.x + 3, y: s.y + 3, w: 16, h: 25 };
    for (const h of this.hazards) {
      const was = h.t;
      h.t += dt * (this.calm ? 0.8 : 1);
      const hot = h.t >= h.warn;
      let hit: Cut = { x: h.x - h.w / 2, y: h.y - h.h / 2, w: h.w, h: h.h };
      if (h.k === 'rock') {
        if (!hot) continue;
        h.vy = Math.min(620, h.vy + 1250 * dt);
        h.y += h.vy * dt;
        if (h.y > this.deck - 12) {
          this.crumble(h);
          continue;
        }
      } else if (h.k === 'ball') {
        h.vy += 1150 * dt;
        h.x += h.vx * dt;
        h.y += h.vy * dt;
        if (h.x < this.left + 14 || h.x > this.right - 14) {
          h.vx *= -1;
          h.x = Phaser.Math.Clamp(h.x, this.left + 14, this.right - 14);
          if (h.mine) h.life = 0;
        }
        if (h.y > this.deck - 15 && h.vy > 0) {
          h.vy = h.mine ? -260 : -470;
          h.y = this.deck - 15;
          h.n++;
          s.burst(h.x, h.y + 10, 0xff9a5a, 4);
          if (h.n > 4) h.life = 0;
        }
        if (h.mine) {
          const a = this.all.find((o) => !o.gone && overlap(hit, this.body(o)));
          if (a) {
            h.life = 0;
            s.burst(h.x, h.y, 0xffd18a, 24);
            this.wound(3, 4, h.x, h.y);
          }
          continue;
        }
      } else if (h.k === 'lance') {
        // Flies out, slows, and comes back to the hand.
        h.vx -= h.n * 1050 * dt;
        h.x += h.vx * dt;
        h.x = Phaser.Math.Clamp(h.x, this.left + 10, this.right - 10);
        if (Math.floor(h.t * 40) % 2) s.atmos.spark(h.x, h.y, -h.vx * 0.15, (Math.random() - 0.5) * 40, 0x9df6ff, 0.3, 2);
      } else if (h.k === 'blade') {
        if (hot) h.y += 1150 * dt;
        if (h.y > this.deck - 34) {
          if (h.life > h.t + 0.3) {
            h.life = h.t + 0.3;
            s.burst(h.x, this.deck - 6, 0xffd27a, 5);
          }
          h.y = this.deck - 34;
        }
        if (!hot || h.life <= h.t + 0.2) continue;
      } else if (h.k === 'seek') {
        const a = Math.atan2(s.y + 14 - h.y, this.px - h.x),
          v = 155 + this.phase * 22;
        h.vx += (Math.cos(a) * v - h.vx) * Math.min(1, 2.1 * dt);
        h.vy += (Math.sin(a) * v - h.vy) * Math.min(1, 2.1 * dt);
        h.x += h.vx * dt;
        h.y += h.vy * dt;
      } else if (h.k === 'pillar' || h.k === 'strike') {
        if (was < h.warn && hot) {
          s.burst(h.x, this.deck - 8, h.k === 'pillar' ? s.fl.accent : 0xfff3b0, 9);
          if (h.n === 0) {
            sfx.zap();
            s.quake(0.004, 90);
          }
        }
        if (!hot || h.t > h.warn + 0.24) continue;
        hit = { x: h.x - h.w / 2, y: this.deck - (h.k === 'pillar' ? 210 : 500), w: h.w, h: h.k === 'pillar' ? 210 : 500 };
      } else if (h.k === 'beam') {
        if (was < h.warn && hot) {
          sfx.zap();
          s.quake(0.006, 160);
        }
        if (!hot) continue;
        hit = { x: this.left, y: h.y - h.h / 2, w: this.right - this.left, h: h.h };
      }
      if (h.life > h.t && this.state !== 'dying' && overlap(hero, hit)) {
        s.hurt(h.dmg, this.px > h.x ? 1 : -1);
        if (h.k === 'seek') h.life = 0;
      }
    }
    this.hazards = this.hazards.filter((h) => h.t < h.life);
  }
  private crumble(h: Hazard) {
    h.life = 0;
    sfx.land();
    for (let i = 0; i < 7; i++) this.s.atmos.spark(h.x, h.y, (Math.random() - 0.5) * 260, -60 - Math.random() * 190, 0x9fb0dd, 0.45, 1.8, true);
  }
  /** The sword against things that fly around. Returns true when it met something. */
  parry(c: Cut, dir: 'side' | 'up' | 'down', face: number): boolean {
    let met = false;
    for (const h of this.hazards) {
      if (h.t < h.warn || h.t >= h.life || h.mine || !'rock ball lance seek blade'.includes(h.k)) continue;
      if (!overlap(c, { x: h.x - h.w / 2 - 4, y: h.y - h.h / 2 - 4, w: h.w + 8, h: h.h + 8 })) continue;
      met = true;
      this.s.atmos.flash(h.x, h.y, 0xffffff, 0.9);
      if (h.k === 'rock') this.crumble(h);
      else if (h.k === 'seek') {
        h.life = 0;
        this.s.burst(h.x, h.y, 0xd9a6ff, 10);
        this.s.charge(1);
      } else if (h.k === 'ball') {
        h.mine = true;
        h.n = 0;
        const to = this.all[0];
        h.vx = dir === 'side' ? face * 560 : Math.sign(to.x - h.x) * 420;
        h.vy = dir === 'down' ? 300 : -230;
        h.life = h.t + 1.6;
        sfx.clang();
      } else {
        sfx.clang();
        // A clean parry protects for a moment.
        this.s.inv = Math.max(this.s.inv, 0.22);
      }
    }
    return met;
  }
  private touch() {
    if (this.state !== 'fight') return;
    const s = this.s,
      hero: Cut = { x: s.x + 2, y: s.y + 2, w: 18, h: 27 };
    for (const a of this.all) {
      if (a.gone || a.alpha < 0.6) continue;
      const b = this.body(a);
      // Slightly smaller than the drawing, so a close dodge counts.
      if (overlap(hero, { x: b.x + 7, y: b.y + 8, w: b.w - 14, h: b.h - 8 })) s.hurt(1, this.px > a.x ? 1 : -1);
    }
  }

  // ---------- being hit ----------
  /** The courier's blade or wave. Returns what happened, for recoil and sound. */
  strike(c: Cut | null, wave: { x: number; y: number; r: number } | null, vlan: number, dmg: number): 'miss' | 'clink' | 'hit' {
    if (!this.active || this.state === 'intro' || this.state === 'dying') return 'miss';
    const a = this.all.find((o) => {
      if (o.gone || o.alpha < 0.5) return false;
      const b = this.body(o);
      if (c) return overlap(c, b);
      const dx = Math.max(b.x - wave!.x, 0, wave!.x - b.x - b.w),
        dy = Math.max(b.y - wave!.y, 0, wave!.y - b.y - b.h);
      return Math.hypot(dx, dy) < wave!.r;
    });
    if (!a) return 'miss';
    const hx = c ? Phaser.Math.Clamp(c.x + c.w / 2, a.x - this.kit.w / 2, a.x + this.kit.w / 2) : a.x,
      hy = c ? Phaser.Math.Clamp(c.y + c.h / 2, a.y - this.kit.h / 2, a.y + this.kit.h / 2) : a.y;
    if (this.state === 'shift') return 'clink';
    if (this.shield && vlan !== this.vlan) {
      this.s.atmos.flash(hx, hy, vlanById(this.vlan).color, 1);
      if (this.clink <= 0) {
        this.clink = 2.4;
        toast('המגן בצבע ' + vlanById(this.vlan).shape + ' VLAN ' + this.vlan + '. החליפו צבע בפורט.');
      }
      return 'clink';
    }
    this.wound(dmg, dmg, hx, hy);
    return 'hit';
  }
  private wound(dmg: number, poise: number, x: number, y: number) {
    const s = this.s,
      part = this.max / this.phases,
      floor = this.max - part * (this.phase + 1);
    this.hp = Math.max(floor, this.hp - dmg);
    if (this.hp < 0.01) this.hp = 0;
    this.flash = 0.11;
    this.hits++;
    if (this.hits % 2 === 0 || save.abilities.soul) s.charge(1);
    s.freeze(this.state === 'stagger' ? 62 : 46);
    s.atmos.flash(x, y, 0xffffff, 1.7);
    s.burst(x, y, this.shield ? vlanById(this.vlan).color : s.fl.accent, 13);
    s.hitChain();
    sfx.hit();
    if (!this.hp) return this.fall();
    if (this.hp <= floor + 0.01) {
      this.phase++;
      if (this.room.shield && this.phase < 3) this.vlan = [10, 20, 30][this.phase];
      this.poise = 0;
      this.clear();
      this.reset();
      this.go('shift');
      s.freeze(150);
      s.quake(0.01, 300);
      sfx.boom();
      if (this.shield) toast('המגן התחלף: ' + vlanById(this.vlan).shape + ' VLAN ' + this.vlan, 2600);
      else if (this.phase === 3) toast('המגן האחרון נשבר…', 1700);
      return;
    }
    if (this.state !== 'fight') return;
    this.poise += poise;
    if (this.poise >= this.kit.poise + this.falls * 2) {
      this.falls++;
      this.clear();
      this.reset();
      this.go('stagger');
      s.freeze(170);
      s.quake(0.01, 260);
      s.atmos.flash(this.x, this.y - 20, 0xfff2c0, 3);
      sfx.stagger();
      if (!save.seenTips.stagger) {
        save.seenTips.stagger = true;
        toast('הוא נפל! עכשיו מכים, או מרפאים בהחזקת ' + s.focusKey + '.', 3400);
      }
    }
  }
  private reset() {
    for (const a of this.all) {
      a.move = null;
      a.gone = false;
      a.alpha = 1;
      a.sink = 0;
      a.spin = 0;
      a.heavy = true;
      a.vx = 0;
    }
  }
  private fall() {
    const s = this.s;
    this.clear();
    this.reset();
    this.go('dying');
    s.inv = 9;
    s.freeze(260);
    s.slow = 0.35;
    sfx.stagger();
    s.bossBar.classList.add('hide');
    s.bossFell();
  }
  private die(dt: number) {
    const s = this.s;
    s.inv = 2;
    if (this.clock > 0.45) s.slow = 1;
    for (const a of this.all) {
      a.pose = 4;
      a.vx = 0;
      a.spin = Math.sin(this.clock * 55) * 0.02 * this.clock;
      if (Math.floor(this.clock * 9) !== Math.floor((this.clock - dt) * 9)) {
        const x = a.x + (Math.random() - 0.5) * this.kit.w * 1.3,
          y = a.y + (Math.random() - 0.5) * this.kit.h;
        s.atmos.flash(x, y, 0xffffff, 1.4 + this.clock);
        s.burst(x, y, s.fl.accent, 12);
        s.quake(0.004 + this.clock * 0.002, 90);
        sfx.hit();
      }
    }
    if (this.clock < 2.1) return;
    this.dead = true;
    sfx.boom();
    s.quake(0.014, 600);
    for (const a of this.all) {
      for (const [i, id] of [10, 20, 30, 99].entries()) s.burst(a.x + Math.sin(i * 2) * 34, a.y + Math.cos(i * 2) * 28, vlanById(id).color, 26);
      s.atmos.flash(a.x, a.y, 0xffffff, 5);
      s.ringAt(a.x, a.y, 0xffffff, 0);
      s.ringAt(a.x, a.y, s.fl.accent, 0.12);
      for (let i = 0; i < 14; i++) s.dropBit(a.x, a.y - 20, (Math.random() - 0.5) * 460, -260 - Math.random() * 330);
      a.img.destroy();
    }
    this.g.destroy();
    this.glyph.destroy();
    s.bossDown();
  }

  // ---------- drawing ----------
  private bar() {
    const el = this.s.bossBar,
      v = vlanById(this.vlan),
      css = this.shield ? v.css : '#ff6f7d';
    const fill = el.querySelector('i')!;
    fill.style.width = (100 * this.hp) / this.max + '%';
    fill.style.backgroundColor = css;
    const label = el.querySelector('span')!;
    const msg = this.room.name + (this.shield ? ' · מגן ' + v.shape + ' VLAN ' + v.id : '') + (this.state === 'stagger' ? ' · המום!' : '');
    if (label.textContent !== msg) label.textContent = msg;
  }
  private dress() {
    const { kit, s } = this,
      unit = kit.px / FRAME,
      t = s.time.now / 1000;
    for (const a of this.all) {
      const foot = a.y + kit.h / 2,
        shake = this.state === 'stagger' ? 0 : a.pose === 2 ? Math.sin(t * 80) * 1.6 : 0,
        breathe = a.pose < 2 ? Math.sin(t * 3 + a.x * 0.01) * 0.012 : 0,
        squash = a.pose === 2 ? 0.035 : 0,
        stretch = !kit.hover && !a.ground ? Math.min(0.09, Math.abs(a.vy) * 0.00009) : 0;
      a.img
        .setTexture('b-' + kit.tex + a.pose)
        .setDisplaySize(kit.px * (1 + squash - stretch), kit.px * (1 - squash + breathe + stretch))
        .setFlipX(a.dir < 0)
        .setRotation(a.spin)
        .setAlpha(a.gone ? 0 : a.alpha)
        .setPosition(a.x + shake, (kit.hover ? a.y : foot - FEET * unit * (1 - squash + breathe + stretch)) + a.sink + (kit.hover ? Math.sin(t * 2.3) * 4 : 0));
      if (this.flash > 0) a.img.setTintFill(0xffffff);
      else if (this.state === 'sleep') a.img.setTint(0x6a76a8);
      else if (this.state === 'stagger') a.img.setTint(Math.floor(t * 9) % 2 ? 0xffedc0 : 0xffffff);
      else a.img.clearTint();
    }
    this.draw(t);
  }
  private draw(t: number) {
    const g = this.g,
      s = this.s,
      deck = this.deck,
      { left, right } = this;
    g.clear();
    if (this.active)
      for (const x of [this.room.lock * TILE, (this.room.end + 1) * TILE]) {
        // Arena doors: a curtain of light.
        const top = deck - 13 * TILE;
        g.fillStyle(0x0a0d20, 0.55).fillRect(x + 6, top, 20, deck - top);
        for (let i = 0; i < 3; i++) g.fillStyle(i === 1 ? 0xffffff : s.fl.accent, 0.35 + 0.3 * Math.sin(t * 5 + i * 2)).fillRect(x + 9 + i * 6, top, 2, deck - top);
        for (let i = 0; i < 6; i++) g.fillStyle(0xffffff, 0.6).fillCircle(x + 16 + Math.sin(t * 3 + i) * 6, deck - ((t * 90 + i * 70) % (deck - top)), 1.8);
      }
    const on = this.shield && this.active && this.state !== 'dying';
    this.glyph.setVisible(on && !this.all[0].gone);
    if (on) {
      const v = vlanById(this.vlan),
        a = this.all[0];
      this.glyph.setText(v.shape).setColor(v.css).setPosition(a.x, a.y - this.kit.h * 0.5 - 40);
      if (!a.gone) {
        const r = this.kit.h * 0.62 + Math.sin(t * 3) * 3;
        g.lineStyle(2, v.color, 0.45).strokeCircle(a.x, a.y, r);
        for (let i = 0; i < 6; i++) {
          const q = t * 0.9 + (i * Math.PI) / 3;
          g.lineStyle(3.5, v.color, 0.85).beginPath().arc(a.x, a.y, r + 5, q, q + 0.45).strokePath();
        }
      }
    }
    if (this.state === 'stagger')
      for (const a of this.all)
        for (let i = 0; i < 5; i++) {
          const q = t * 4 + i * 1.257;
          g.fillStyle(0xffe27a).fillCircle(a.x + Math.cos(q) * 42, a.y - this.kit.h * 0.42 + Math.sin(q) * 10, 3.4);
        }
    for (const a of this.all) {
      if (a.gone && a.sink > 50) {
        // A mound of broken floor shows where it digs.
        for (let i = -3; i <= 3; i++) g.fillStyle(i % 2 ? 0x39456f : 0x232b4c).fillTriangle(a.x + i * 13 - 9, deck, a.x + i * 13 + 9, deck, a.x + i * 13, deck - 17 + Math.abs(i) * 4 + Math.sin(t * 30 + i) * 3);
      }
      if (this.calm && a.pose === 2 && (a.move === 'dash' || a.move === 'sweep')) g.fillStyle(0xff5a6e, 0.16).fillRect(a.dir > 0 ? a.x : left, deck - 80, a.dir > 0 ? right - a.x : a.x - left, 78);
    }
    for (const h of this.hazards) {
      const hot = h.t >= h.warn,
        p = h.warn ? Math.min(1, h.t / h.warn) : 1;
      if (h.k === 'rock') {
        if (!hot) {
          for (let i = 0; i < 4; i++) g.fillStyle(0xc3d0f5, 0.5).fillCircle(h.x + Math.sin(i * 9 + h.n) * 9, deck - 400 + ((h.t * 420 + i * 60) % 380), 1.6);
          g.fillStyle(0xff8a6a, 0.22 + 0.2 * p).fillEllipse(h.x, deck - 2, 40 * p, 7);
          continue;
        }
        g.fillStyle(0x1a2140).fillCircle(h.x, h.y, 16).fillStyle(0x5a6aa3).fillTriangle(h.x - 13, h.y + 4, h.x - 2, h.y - 15, h.x + 9, h.y - 2).fillStyle(0x8fa2dd, 0.9).fillTriangle(h.x - 8, h.y, h.x - 1, h.y - 12, h.x + 3, h.y - 3);
      } else if (h.k === 'ball') {
        const col = h.mine ? 0x9dffe8 : 0xff7a3c;
        g.fillStyle(col, 0.25).fillCircle(h.x, h.y, 22).fillStyle(0x2a0d10).fillCircle(h.x, h.y, 15).fillStyle(col).fillCircle(h.x, h.y, 11).fillStyle(0xfff0c8).fillCircle(h.x - 3, h.y - 4, 4);
        for (let i = 0; i < 6; i++) g.fillStyle(col).fillTriangle(h.x + Math.cos(t * 9 + i) * 20, h.y + Math.sin(t * 9 + i) * 20, h.x + Math.cos(t * 9 + i + 0.25) * 13, h.y + Math.sin(t * 9 + i + 0.25) * 13, h.x + Math.cos(t * 9 + i - 0.25) * 13, h.y + Math.sin(t * 9 + i - 0.25) * 13);
      } else if (h.k === 'lance') {
        const a = t * 26;
        for (let i = 0; i < 3; i++) {
          const q = a + i * 2.094;
          g.fillStyle(0xeafcff).fillTriangle(h.x + Math.cos(q) * 34, h.y + Math.sin(q) * 34, h.x + Math.cos(q + 1.3) * 8, h.y + Math.sin(q + 1.3) * 8, h.x + Math.cos(q - 1.3) * 8, h.y + Math.sin(q - 1.3) * 8);
        }
        g.lineStyle(2.5, s.fl.accent, 0.8).strokeCircle(h.x, h.y, 30);
      } else if (h.k === 'seek') {
        g.fillStyle(0xb06bff, 0.3).fillCircle(h.x, h.y, 21 + Math.sin(t * 12) * 3).fillStyle(0xe4c4ff).fillCircle(h.x, h.y, 11).fillStyle(0x2b0f4a).fillCircle(h.x + h.vx * 0.02, h.y + h.vy * 0.02, 5);
      } else if (h.k === 'pillar' || h.k === 'strike') {
        const up = h.k === 'pillar',
          top = deck - (up ? 210 : 500),
          col = up ? s.fl.accent : 0x9ff6ff;
        if (!hot) {
          g.fillStyle(col, 0.08 + 0.16 * p).fillRect(h.x - h.w * 0.5 * p, up ? deck - 210 * p : top, h.w * p, up ? 210 * p : deck - top);
          g.lineStyle(2, 0xffc7a0, 0.9).strokeEllipse(h.x, deck - 2, h.w * p + 6, 9);
        } else {
          const q = Math.max(0, 1 - (h.t - h.warn) / 0.34);
          g.fillStyle(col, 0.4 * q).fillRect(h.x - h.w * 0.62, top, h.w * 1.24, deck - top);
          g.fillStyle(0xffffff, 0.95 * q).fillRect(h.x - h.w * 0.3 * q, top, h.w * 0.6 * q, deck - top);
          g.lineStyle(3, col, q);
          let x = h.x;
          for (let y = top; y < deck; y += 30) {
            const nx = h.x + Math.sin(y * 7.7 + h.x + t * 40) * h.w * 0.5;
            g.lineBetween(x, y, nx, y + 30);
            x = nx;
          }
        }
      } else if (h.k === 'blade') {
        if (!hot) g.fillStyle(0xffd27a, 0.1 + 0.18 * p).fillRect(h.x - 5, h.y, 10, deck - h.y);
        const y = h.y - (hot ? 0 : 24 * (1 - p)),
          al = h.life - h.t < 0.3 && h.y >= deck - 35 ? Math.max(0, (h.life - h.t) / 0.3) : Math.min(1, p * 1.6);
        g.fillStyle(0xfff1c0, al).fillTriangle(h.x - 8, y - 26, h.x + 8, y - 26, h.x, y + 34).fillStyle(0xffa53c, al).fillRect(h.x - 13, y - 31, 26, 5).fillRect(h.x - 2.5, y - 46, 5, 16);
      } else if (h.k === 'beam') {
        if (!hot) g.fillStyle(0xff7a8a, 0.1 + 0.2 * p).fillRect(left, h.y - h.h * 0.5 * p, right - left, h.h * p);
        else {
          const q = Math.max(0, 1 - (h.t - h.warn) / (h.life - h.warn));
          g.fillStyle(s.fl.accent, 0.5 * q).fillRect(left, h.y - h.h * 0.7, right - left, h.h * 1.4).fillStyle(0xffffff, q).fillRect(left, h.y - h.h * 0.32 * q, right - left, h.h * 0.64 * q);
        }
      } else if (h.k === 'cut') {
        const q = 1 - h.t / h.life,
          x = h.x - (h.n * h.w) / 2,
          y = h.y;
        for (let i = 0; i < 3; i++) {
          const r = h.w * (0.98 - i * 0.12);
          g.lineStyle([9, 5, 2][i], [s.fl.accent, 0xfff6d8, 0xffffff][i], q * [0.45, 0.9, 1][i]).beginPath().arc(x, y, r, h.n > 0 ? -0.95 : Math.PI - 0.95, h.n > 0 ? 0.95 : Math.PI + 0.95).strokePath();
        }
      }
    }
  }
}

// ---------- the attacks ----------
const TURN = Math.PI * 2;
/** Fades out, moves, fades in. Ends at `to` seconds. */
function blink(f: BossFight, a: Actor, x: number, y: number, to = 0.36) {
  const h = to / 2;
  a.alpha = a.t < h ? 1 - a.t / h : Math.min(1, (a.t - h) / h);
  a.vx = a.vy = 0;
  a.heavy = false;
  if (f.on(a, h)) {
    f.s.burst(a.x, a.y, 0xb79bff, 14);
    a.x = f.clampX(x);
    a.y = y;
    a.dir = Math.sign(f.heroX - a.x) || 1;
    f.s.burst(a.x, a.y, 0xffffff, 10);
    sfx.paint();
  }
}
const away = (f: BossFight, a: Actor) => (f.heroX < (f.left + f.right) / 2 ? f.right - 120 : f.left + 120) + (a.x % 40);
const MOVES: Record<MoveName, (f: BossFight, a: Actor, dt: number) => boolean> = {
  /** Jumps onto the courier. Stand still and it lands on you. */
  leap: (f, a) => {
    if (a.mark === 0) {
      a.pose = 2;
      a.vx = 0;
      if (a.t < 0.4) return false;
      a.mark = 1;
      a.pose = 1;
      a.vy = -850;
      a.vx = Phaser.Math.Clamp((f.heroX - a.x) / 0.8, -640, 640);
      a.ground = false;
      sfx.jump();
      return false;
    }
    if (a.mark === 1) {
      a.pose = a.vy > 0 ? 3 : 1;
      if (!a.landed) return false;
      a.vx = 0;
      a.mark = 2;
      a.t = 0;
      f.slam(a, 290 + f.phase * 25, f.phase > 1);
      if (f.phase > 0 && f.room.id === 'flood') f.rocks(2);
      return false;
    }
    a.pose = 4;
    if (a.t < 0.42) return false;
    if (f.phase > 0 && a.n < 1) {
      a.n++;
      a.mark = 0;
      a.t = 0.12;
      a.dir = Math.sign(f.heroX - a.x) || 1;
      return false;
    }
    return true;
  },
  /** A blow in front, and a wave along the floor. Later three in a row. */
  smash: (f, a) => {
    const gap = 0.46 - f.phase * 0.04,
      at = a.n === 0 ? 0.52 : gap;
    a.vx *= 0.9;
    a.pose = a.mark ? 3 : 2;
    if (!a.mark && a.t >= at) {
      a.mark = 1;
      a.t = 0;
      f.cut(a, 152, 150);
      f.s.quake(0.007, 150);
      sfx.boom();
      f.orb(a.x + a.dir * 90, f.deck - 13, a.dir > 0 ? 0 : Math.PI, 380, 1, 1.5);
      f.s.burst(a.x + a.dir * 105, f.deck, 0xffc48a, 16);
      return false;
    }
    if (a.mark && a.t > (a.n < f.phase ? 0.2 : 0.55)) {
      if (a.n >= f.phase) return true;
      a.n++;
      a.mark = 0;
      a.t = 0;
      a.dir = Math.sign(f.heroX - a.x) || 1;
      a.vx = a.dir * 340;
    }
    return false;
  },
  rocks: (f, a) => {
    a.vx = 0;
    a.pose = a.t % 0.36 < 0.18 ? 2 : 3;
    if (f.on(a, 0.4)) {
      f.rocks(6 + f.phase * 2, 0.12);
      f.s.quake(0.008, 500);
      sfx.boom();
    }
    return a.t > 1.35;
  },
  /** Blind blows to both sides under falling stones. */
  rage: (f, a) => {
    a.vx = 0;
    const i = Math.floor(a.t / 0.34);
    a.pose = a.t % 0.34 < 0.17 ? 2 : 3;
    if (a.t > 0.17 && Math.floor((a.t - 0.17) / 0.34) >= a.n && a.n < 6) {
      a.dir = a.n % 2 ? 1 : -1;
      a.n++;
      f.cut(a, 150, 150);
      f.s.quake(0.008, 130);
      sfx.boom();
      f.rocks(a.n === 1 ? 2 : 1);
    }
    return i > 6;
  },
  dash: (f, a) => {
    if (a.mark === 0) {
      a.pose = 2;
      a.vx = -a.dir * 46;
      if (a.t < (a.n ? 0.3 : 0.46)) return false;
      a.mark = 1;
      a.t = 0;
      sfx.dash();
      return false;
    }
    if (a.mark === 1) {
      a.pose = 3;
      a.vx = a.dir * (f.room.id === 'forge' ? 610 : 800);
      f.s.atmos.spark(a.x - a.dir * 40, a.y + (Math.random() - 0.5) * 70, -a.dir * 260, 0, f.s.fl.accent, 0.3, 2.6);
      const edge = a.dir > 0 ? a.x > f.right - 80 : a.x < f.left + 80;
      if (a.t < 0.72 && !edge && (a.t < 0.2 || (f.heroX - a.x) * a.dir > -190)) return false;
      a.mark = 2;
      a.t = 0;
      if (edge) f.s.quake(0.005, 110);
      return false;
    }
    a.vx *= 0.86;
    a.pose = 1;
    if (a.t < 0.32) return false;
    if (f.phase > 0 && a.n < (f.phase > 1 && f.list.length < 2 ? 2 : 1)) {
      a.n++;
      a.mark = 0;
      a.t = 0;
      a.dir = Math.sign(f.heroX - a.x) || 1;
      return false;
    }
    return true;
  },
  /** Leaps, hangs for a breath, and dives along a line. */
  airdash: (f, a) => {
    if (a.mark === 0) {
      a.pose = 2;
      a.vx = 0;
      if (a.t < 0.26) return false;
      a.mark = 1;
      a.vy = -900;
      a.vx = (f.clampX(f.heroX - a.dir * 210) - a.x) / 0.42;
      a.ground = false;
      sfx.jump();
    } else if (a.mark === 1) {
      a.pose = 1;
      if (a.vy < -40) return false;
      a.mark = 2;
      a.t = 0;
      a.heavy = false;
      a.vx = a.vy = 0;
      sfx.alert();
    } else if (a.mark === 2) {
      a.pose = 2;
      a.dir = Math.sign(f.heroX - a.x) || 1;
      a.aim = Math.atan2(f.s.y + 10 - a.y, f.heroX - a.x);
      a.spin = a.dir > 0 ? a.aim * 0.7 : -(Math.PI - Math.abs(a.aim)) * 0.7 * Math.sign(a.aim || 1);
      if (a.t < 0.3) return false;
      a.mark = 3;
      a.vx = Math.cos(a.aim) * 960;
      a.vy = Math.max(330, Math.sin(a.aim) * 960);
      sfx.dash();
    } else if (a.mark === 3) {
      a.pose = 3;
      f.s.atmos.spark(a.x, a.y, -a.vx * 0.2, -a.vy * 0.2, f.s.fl.accent, 0.35, 3);
      if (!a.ground) return false;
      a.mark = 4;
      a.t = 0;
      a.heavy = true;
      a.spin = 0;
      a.vx *= 0.3;
      if (f.phase > 0) f.slam(a, 250);
      else f.s.quake(0.005, 120);
    } else {
      a.vx *= 0.88;
      a.pose = 4;
      return a.t > 0.44;
    }
    return false;
  },
  lance: (f, a) => {
    const two = f.phase > 0 && f.list.length < 2;
    a.vx = 0;
    a.pose = a.t < 0.42 ? 2 : 3;
    const go = (y: number) => {
      // Slows down by itself, so the same number decides how far it flies.
      f.haz('lance', a.x + a.dir * 50, f.deck - y, { vx: a.dir * 960, n: a.dir, w: 52, h: 34, life: 1.75, dmg: 1 });
      sfx.blade();
    };
    if (f.on(a, 0.42)) go(28);
    if (two && f.on(a, 0.8)) go(106);
    return a.t > (two ? 1.7 : 1.35);
  },
  ring: (f, a) => {
    if (a.t < 0.36) blink(f, a, away(f, a), f.deck - 170);
    else a.alpha = 1;
    a.pose = a.t < 0.62 ? 2 : 3;
    const shoot = (o: number) => {
      const n = 10 + f.phase * 2;
      for (let i = 0; i < n; i++) f.orb(a.x, a.y - 10, ((i + o) / n) * TURN, 205, [10, 20, 30][i % 3]);
      sfx.volley();
    };
    if (f.on(a, 0.62)) shoot(0);
    if (f.on(a, 1.0) && f.phase > 0) shoot(0.5);
    if (f.on(a, 1.38) && f.phase > 1) shoot(0.25);
    return a.t > 1.25 + f.phase * 0.35;
  },
  homing: (f, a) => {
    if (a.t < 0.36) blink(f, a, away(f, a), f.deck - 150);
    else a.alpha = 1;
    a.pose = a.t < 0.5 ? 2 : 3;
    for (let i = 0; i <= f.phase; i++)
      if (f.on(a, 0.5 + i * 0.32)) {
        f.haz('seek', a.x + a.dir * 40, a.y - 30, { vx: a.dir * 60, vy: -190, w: 22, h: 22, life: 5 });
        sfx.paint();
      }
    return a.t > 1.1 + f.phase * 0.32;
  },
  /** Appears overhead and falls like a hammer. */
  plunge: (f, a, dt) => {
    const high = f.deck - 300;
    if (a.mark === 0) {
      if (a.t < 0.34) {
        blink(f, a, f.heroX + f.s.vx * 0.12, high, 0.34);
        return false;
      }
      a.alpha = 1;
      a.pose = 2;
      a.heavy = false;
      if (a.t < 0.52) f.near(a, f.clampX(f.heroX), high, 14, dt);
      if (a.t < 0.7) return false;
      a.mark = 1;
      a.vx = 0;
      a.vy = 1350;
      a.pose = 3;
      sfx.dash();
      return false;
    }
    if (a.mark === 1) {
      a.pose = 3;
      f.s.atmos.spark(a.x + (Math.random() - 0.5) * 60, a.y - 60, 0, -120, f.s.fl.accent, 0.35, 3);
      if (a.y + f.kit.h / 2 < f.deck - 2) return false;
      a.mark = 2;
      a.t = 0;
      a.vy = 0;
      f.slam(a, 330, f.phase > 1);
      return false;
    }
    a.pose = 4;
    a.vy = 0;
    if (a.t < (a.n < f.phase ? 0.16 : 0.62)) return false;
    if (a.n >= f.phase || f.list.length > 1) return true;
    a.n++;
    a.mark = 0;
    a.t = a.was = 0;
    return false;
  },
  /** Crosses the arena close to the floor. Jump, or bounce on it with the blade. */
  sweep: (f, a, dt) => {
    const low = f.deck - f.kit.h / 2 - 4;
    if (a.mark === 0) {
      if (!a.n) {
        a.n = 1;
        a.aim = f.heroX < (f.left + f.right) / 2 ? -1 : 1;
      }
      a.dir = a.aim;
      a.pose = 2;
      f.near(a, a.aim > 0 ? f.left + 90 : f.right - 90, low, 6, dt);
      if (a.t < 0.85) return false;
      a.mark = 1;
      a.t = 0;
      sfx.dash();
      return false;
    }
    a.pose = 3;
    a.y += (low - a.y) * 0.2;
    a.vy = 0;
    a.vx = a.aim * (610 + f.phase * 45);
    a.spin = a.aim * 0.12;
    f.s.atmos.spark(a.x - a.aim * 50, a.y + (Math.random() - 0.5) * 60, -a.aim * 200, 0, f.s.fl.accent, 0.3, 2.6);
    const edge = a.aim > 0 ? a.x > f.right - 90 : a.x < f.left + 90;
    if (!edge) return false;
    if (f.phase > 0 && a.n < 2) {
      a.n++;
      a.aim *= -1;
      a.dir = a.aim;
      a.mark = 0;
      a.t = 0.45;
      a.vx = 0;
      return false;
    }
    a.vx = 0;
    a.spin = 0;
    return true;
  },
  pillars: (f, a) => {
    a.vx = 0;
    a.pose = a.t < 0.5 ? 2 : 3;
    const row = (o: number) => {
      const step = 112;
      for (let x = f.left + 24 + o * step, i = 0; x < f.right - 10; x += step, i++) f.haz('pillar', x, f.deck, { w: 48, warn: 0.72, life: 1.1, n: i, dmg: 1 });
      sfx.alert();
    };
    if (f.on(a, 0.35)) row(0);
    if (f.on(a, 1.05)) row(0.5);
    if (f.phase > 1 && f.on(a, 1.75)) row(0);
    return a.t > (f.phase > 1 ? 2.6 : 1.95);
  },
  strikes: (f, a, dt) => {
    a.pose = a.t < 0.4 ? 2 : 3;
    if (f.kit.hover) f.near(a, f.clampX((f.left + f.right) / 2 + Math.sin(a.t * 2) * 130), f.deck - 215, 4, dt);
    const n = 5 + f.phase * 2,
      every = 0.3 - f.phase * 0.02;
    if (a.n < n && a.t > 0.35 + a.n * every) {
      const lead = a.n % 2 ? f.s.vx * 0.5 : 0;
      f.haz('strike', Phaser.Math.Clamp(f.heroX + lead, f.left + 20, f.right - 20), f.deck, { w: 46, warn: 0.6, life: 0.95, dmg: 1 });
      a.n++;
    }
    return a.t > 0.35 + n * every + 0.7;
  },
  spiral: (f, a, dt) => {
    a.heavy = false;
    f.near(a, (f.left + f.right) / 2, f.deck - 185, 5, dt);
    a.pose = a.t < 0.6 ? 2 : 3;
    const every = 0.105;
    if (a.t > 0.6 && a.t < 2.5 && Math.floor((a.t - 0.6) / every) >= a.n) {
      const arms = f.phase > 1 ? 3 : 2;
      for (let i = 0; i < arms; i++) f.orb(a.x, a.y, a.t * 2.7 * a.dir + (i * TURN) / arms, 215, [10, 20, 30][(a.n + i) % 3], 4);
      if (a.n++ % 4 === 0) sfx.shot();
    }
    return a.t > 2.8;
  },
  /** Goes under the floor, follows, and bursts out. */
  dig: (f, a) => {
    if (a.mark === 0) {
      a.pose = 2;
      a.vx = 0;
      a.sink = Math.max(0, (a.t - 0.25) * 330);
      if (a.t < 0.7) return false;
      a.mark = 1;
      a.t = 0;
      a.gone = true;
      a.sink = 150;
    } else if (a.mark === 1) {
      a.vx = Phaser.Math.Clamp((f.heroX - a.x) * 5, -370, 370);
      if (Math.random() < 0.6) f.s.atmos.spark(a.x, f.deck - 4, (Math.random() - 0.5) * 160, -90 - Math.random() * 140, 0xffa06a, 0.4, 2, true);
      if (a.t < 0.8 || (a.t < 1.9 && Math.abs(f.heroX - a.x) > 34)) return false;
      a.mark = 2;
      a.t = 0;
      a.vx = 0;
      sfx.alert();
      f.s.quake(0.004, 330);
    } else if (a.mark === 2) {
      f.s.atmos.spark(a.x + (Math.random() - 0.5) * 90, f.deck - 4, (Math.random() - 0.5) * 120, -200 - Math.random() * 260, 0xffc08a, 0.45, 2.3, true);
      if (a.t < 0.36) return false;
      a.mark = 3;
      a.gone = false;
      a.sink = 0;
      a.vy = -800;
      a.ground = false;
      a.pose = 3;
      sfx.boom();
      f.s.quake(0.008, 180);
      f.s.burst(a.x, f.deck, 0xffa06a, 30);
      for (const v of f.phase > 0 ? [-230, 230, -90, 90] : [-170, 170]) f.haz('ball', a.x, f.deck - 40, { vx: v, vy: -560, w: 28, h: 28, n: 2, life: 5 });
    } else if (a.mark === 3) {
      a.pose = 3;
      if (!a.landed) return false;
      f.slam(a, 300);
      a.mark = 4;
      a.t = 0;
    } else {
      a.pose = 4;
      return a.t > 0.5;
    }
    return false;
  },
  /** Bouncing addresses. The blade sends them back. */
  balls: (f, a) => {
    a.vx = 0;
    const n = 3 + f.phase;
    a.pose = a.t % 0.36 < 0.2 && a.n < n ? 2 : 3;
    if (a.n < n && a.t > 0.42 + a.n * 0.34) {
      f.haz('ball', a.x + a.dir * 60, a.y - 34, { vx: a.dir * (170 + ((a.n * 130) % 310)), vy: -330 - (a.n % 2) * 170, w: 28, h: 28, life: 6 });
      a.n++;
      sfx.shot();
    }
    return a.t > 0.42 + n * 0.34 + 0.4;
  },
  combo: (f, a) => {
    const total = 2 + Math.min(2, f.phase);
    if (!a.mark) {
      a.pose = 2;
      a.vx *= 0.8;
      if (a.t < (a.n ? 0.25 : 0.46)) return false;
      a.mark = 1;
      a.t = 0;
      a.vx = a.dir * 540;
      f.cut(a, 138, f.kit.h);
      if (a.n === total - 1) f.orb(a.x + a.dir * 80, f.deck - 13, a.dir > 0 ? 0 : Math.PI, 420, 1, 1.5);
      return false;
    }
    a.pose = 3;
    a.vx *= 0.9;
    if (a.t < (a.n === total - 1 ? 0.6 : 0.17)) return false;
    if (++a.n >= total) return true;
    a.mark = 0;
    a.t = 0;
    a.dir = Math.sign(f.heroX - a.x) || 1;
    return false;
  },
  /** A rain of blades with one safe gap. */
  swords: (f, a) => {
    a.vx = 0;
    a.pose = a.t < 0.5 ? 2 : 3;
    const wave = () => {
      const step = 50,
        n = Math.floor((f.right - f.left - 20) / step),
        hero = Math.floor((f.heroX - f.left) / step);
      let gap = Phaser.Math.Clamp(hero + (Math.random() < 0.5 ? -1 : 1) * (3 + Math.floor(Math.random() * 2)), 1, n - 2);
      if (Math.abs(gap - hero) < 2) gap = Phaser.Math.Clamp(hero + (hero > n / 2 ? -3 : 3), 1, n - 2);
      for (let i = 0; i <= n; i++) if (Math.abs(i - gap) > 1) f.haz('blade', f.left + 20 + i * step, f.deck - 330, { warn: 0.85, w: 18, h: 56, life: 3, dmg: 1 });
      sfx.alert();
    };
    if (f.on(a, 0.3)) wave();
    if (f.phase > 1 && f.on(a, 1.5)) wave();
    return a.t > (f.phase > 1 ? 2.75 : 1.6);
  },
  /** Beams at two heights: jump the low one, stay down for the high one. */
  beams: (f, a, dt) => {
    if (f.kit.hover) f.near(a, f.clampX(a.x), f.deck - 250, 4, dt);
    a.vx = 0;
    a.pose = a.t % 0.95 < 0.5 ? 2 : 3;
    if (a.n < 3 && a.t > 0.3 + a.n * 0.95) {
      const low = (a.n + (a.recent.length % 2)) % 2 === 0;
      f.haz('beam', f.left, f.deck - (low ? 22 : 104), { warn: 0.72, life: 1.0, h: low ? 34 : 60, dmg: 1 });
      a.n++;
      sfx.alert();
    }
    return a.t > 3.5;
  },
  summon: (f, a) => {
    a.vx = 0;
    a.pose = a.t < 0.6 ? 2 : 3;
    if (f.on(a, 0.6)) f.gang();
    return a.t > 1.05;
  },
  /** Wind toward one wall while shots ride on it. */
  gust: (f, a, dt) => {
    f.near(a, (f.left + f.right) / 2, f.deck - 200, 4, dt);
    a.pose = a.t < 0.5 ? 2 : 3;
    if (!a.mark && a.t > 0.5) {
      a.mark = a.dir;
      sfx.wave();
    }
    f.s.wind = a.mark && a.t < 2.7 ? a.mark * 165 : 0;
    if (a.mark && a.n < 5 && a.t > 0.8 + a.n * 0.38) {
      f.orb(a.mark > 0 ? f.left + 12 : f.right - 12, f.deck - [18, 74, 18, 120, 18][a.n], a.mark > 0 ? 0 : Math.PI, 330, 1, 3);
      a.n++;
    }
    if (a.t < 3) return false;
    f.s.wind = 0;
    return true;
  },
};
