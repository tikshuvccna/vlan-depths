import Phaser from 'phaser';
import { Exploration, passageOpen, readLetter } from './exploration';
import { openWorkshop } from './workshop';
import { drawMechanisms, repairKey, faultFor, linkAt, revealed, reveal, stationLabel } from './campaign';
import { FLOORS, PASSAGES, TILE, type Floor } from '../data/floors';
import { type Enemy, isFoe, spawnFoe, stepFoes, strikeFoe, wakeFoes, drawFoes } from './foes';
import { Machines } from './machines';
import { BossFight, bossFiles, BOSS_ORDER } from './bosses';
import { Sword } from './sword';
import { openHall } from './hall';
import { playFinale } from './ending';
import { TrialRun, takeChip } from './trial';
import { plantProps, propFiles } from './props';
import { vlanById, vlanOfDoor, vlanOfSocket, canPass } from '../data/vlans';
import { save, store, lessonDone, lessonOpen, payOnce } from './save';
import { input, setInputBlocked, keyName } from './input';
import { sfx, setMood, setDanger } from '../sfx';
import { toast, say, hint, hud, hudRefresh, showHud, bossCard } from './ui';
import { openConsole, consoleOpen } from './console';
import { openLesson } from '../learn/api';
import { LESSONS, LESSON_ORDER } from '../learn/content';
import { openPause, openMap, openEnding } from './menus';
import { scenery } from './scenery';
import { random } from './art';
import { Atmos } from './atmos';
import { ensureTextures } from './textures';

const HW = 22,
  HH = 30;
const GRAV = 1940,
  RUN = 268,
  JUMP = 700,
  DASH_V = 760;
export interface Thing {
  ch: string;
  tx: number;
  ty: number;
  img?: Phaser.GameObjects.Image;
  got?: boolean;
  /** Loose bits fall and bounce. */
  vx?: number;
  vy?: number;
  age?: number;
}
interface Ray {
  x: number;
  y: number;
  vx: number;
  vy: number;
  vlan: number;
  img: Phaser.GameObjects.Image;
  life: number;
}
interface Orb {
  x: number;
  y: number;
  vx: number;
  vy: number;
  vlan: number;
  life: number;
  img: Phaser.GameObjects.Image;
}
let sessionMs = 0,
  warned = false;
/** Seconds of the bit magnet. It crosses floors and runs out. */
let magnet = 0;
export const addMagnet = (sec: number): void => {
  magnet = Math.max(magnet, sec);
};
export const resetSession = (): void => {
  sessionMs = 0;
  warned = false;
};
const NPC_LINES = [
  'קול מתוך חלום… ״שליח קטן, כשהשטף פרץ, נעלתי את הצבעים בלב המגדל.״',
  '״מנהל הצבעים עדיין שומר עליהם. הוא שכח ממי ביקשתי שיגן עלינו.״',
  '״עקוב אחרי האור מעל המדרגות. השארתי שם כנפיים בשבילך.״',
];
const relics: Record<string, [string, string]> = {
  lobby: ['wings', 'כנפי קשת ✦ לחצו שוב על קפיצה באוויר כדי לנתר פעם שנייה.'],
  f1: ['flare', 'שובל שביט ☄ מעכשיו הדאש מנתק תקלות בדרך ומתרענן אחרי פגיעה.'],
  f3: ['capacitor', 'קבל לילה ✦ כל ניתוק ממלא את הפנס.'],
  f4: ['focus', 'מיקוד ✦ החרב מהירה יותר.'],
  f5: ['armor', 'מעטפת נחושת ✦ זמן החסינות אחרי פגיעה התארך.'],
  f6: ['reach', 'תהודה ✦ החרב מגיעה רחוק יותר.'],
  f7: ['sunrise', 'לב השחר ✦ לב קבוע נוסף.'],
  f2: ['bloom', 'פריחת אור ❀ הריפוי מהפנס מהיר כמעט פי שניים.'],
};
const SIGNS: Record<string, string> = {
  lobby: 'חפשו כוכב זהוב מעליכם. קפצו מתחתיו והכו למעלה: החזיקו חץ למעלה ולחצו חרב.',
  f1: 'השלט: "אזור Broadcast אחד. כל הנפה נשמעת בכל הקומה. הטרמינל בקצה."',
};

export class PlayScene extends Phaser.Scene {
  fl!: Floor;
  things: Thing[] = [];
  enemies: Enemy[] = [];
  orbs: Orb[] = [];
  explore!: Exploration;
  machines!: Machines;
  trial?: TrialRun;
  kills = 0;
  risen = false;
  chute = false;
  rays: Ray[] = [];
  sword!: Sword;
  /** Seconds in which a blow pushes the courier back, wind in an arena, and slow motion. */
  recoil = 0;
  wind = 0;
  slow = 1;
  rematch = false;
  rush = false;
  rings: { x: number; y: number; color: number; t: number }[] = [];
  corpses: { img: Phaser.GameObjects.Image; vx: number; vy: number; spin: number; t: number }[] = [];
  pulseR = 152;
  wall = 0;
  wallGrace = 0;
  wallLock = 0;
  combo = 0;
  comboTime = 0;
  ride?: { fromX: number; fromY: number; toX: number; toY: number; progress: number; duration: number };
  shield = false;
  boss: BossFight | null = null;
  x = 0;
  y = 0;
  vx = 0;
  vy = 0;
  face = 1;
  ground = false;
  coyote = 0;
  buf = 0;
  dashT = 0;
  dashCd = 0;
  twinReady = false;
  inv = 0;
  vlan = 1;
  hero!: Phaser.GameObjects.Image;
  badge!: Phaser.GameObjects.Image;
  energy = 0;
  airJump = false;
  land = 0;
  kick = 0;
  trail = 0;
  runTime = 0;
  dashDir = 1;
  jumpCut = false;
  pulse = 0;
  pulseX = 0;
  pulseY = 0;
  atmos!: Atmos;
  stop = 0;
  stepped = 0;
  backdrop!: (x: number, y: number) => void;
  glow!: Phaser.GameObjects.Image;
  tilesG!: Phaser.GameObjects.Graphics;
  dynG!: Phaser.GameObjects.Graphics;
  pingG!: Phaser.GameObjects.Graphics;
  gateOpen = false;
  lastSafe = { x: 0, y: 0 };
  safeT = 0;
  npcI = 0;
  overlay = false;
  hitCount = 0;
  bossBar!: HTMLElement;
  dead = false;
  initSpawn: 'above' | 'below' | 'passage' | 'checkpoint' | 'arena' = 'checkpoint';
  constructor() {
    super('play');
  }

  init(d: { floor?: string; spawn?: 'above' | 'below' | 'passage' | 'checkpoint' | 'arena'; rematch?: boolean; rush?: boolean }): void {
    this.rematch = !!d.rematch;
    this.rush = !!d.rush;
    this.fl = FLOORS[d.floor ?? save.checkpoint.floor] ?? FLOORS.lobby;
    this.initSpawn = d.spawn ?? 'checkpoint';
  }

  preload(): void {
    const url = (key: string) => import.meta.env.BASE_URL + 'sprites/' + key + '.png';
    for (const key of [...propFiles(this.fl.mood), 'car', 'press', 'heart'])
      if (!this.textures.exists(key)) this.load.image(key, url(key));
    for (const key of bossFiles(this.fl.boss?.id ?? '')) if (!this.textures.exists(key)) this.load.image(key, url(key));
    for (const [name, count] of [
      ['courier', 10],
      ['beetle', 4],
      ['moth', 4],
      ['medusa', 4],
      ['ram', 4],
      ['wasp', 4],
      ['turret', 4],
      ['crab', 4],
      ['clone', 4],
      ['phantom', 4],
      ['spider', 4],
      ['bat', 4],
      ['mimic', 4],
      ['worm', 4],
      ['guard', 4],
      ['puffer', 4],
      ['jar', 3],
      ['buoy', 1],
      ['keshet', 1],
    ] as const) {
      for (let i = 0; i < count; i++) {
        const key = count === 1 ? name : name + i;
        if (!this.textures.exists(key)) this.load.image(key, import.meta.env.BASE_URL + 'sprites/' + key + '.png');
      }
    }
  }
  create(): void {
    ensureTextures(this);
    const f = this.fl;
    this.ride = undefined;
    this.twinReady = false;
    this.explore = new Exploration(f);
    this.machines = new Machines(this);
    this.trial = f.trial ? new TrialRun(this, f.trial) : undefined;
    this.risen = false;
    this.chute = !!save.abilities.parachute;
    this.rays = [];
    this.wall = this.wallGrace = this.wallLock = this.combo = this.comboTime = this.recoil = this.wind = 0;
    this.slow = 1;
    this.rings = [];
    this.corpses = [];
    this.sword = new Sword(this);
    this.shield = !!save.abilities.aegis;
    this.things = [];
    this.enemies = [];
    this.orbs = [];
    this.boss = null;
    this.dead = false;
    this.overlay = false;
    this.vx = this.vy = 0;
    this.vlan = save.vlan || 1;
    this.cameras.main.setBounds(0, 0, f.w * TILE, f.rows.length * TILE);
    this.backdrop = scenery(this, f.mood, f.parent && !f.trial ? f.id : undefined);
    const props = plantProps(this, f);
    this.stop = 0;
    this.ground = this.jumpCut = false;
    this.face = this.initSpawn === 'below' ? -1 : 1;
    this.coyote = this.buf = this.dashT = this.dashCd = this.inv = this.pulse = 0;
    this.land = this.kick = this.safeT = this.hitCount = 0;
    this.energy = save.abilities.battery ? 3 : this.initSpawn === 'checkpoint' || this.initSpawn === 'arena' ? (this.rush ? this.energy : 0) : this.energy;
    for (const key of save.cards) {
      const power = relics[key.split(':')[0]];
      if (power) save.abilities[power[0]] = true;
    }
    this.airJump = !!save.abilities.wings;
    this.tilesG = this.add.graphics().setDepth(0);
    this.dynG = this.add.graphics().setDepth(2);
    this.pingG = this.add.graphics().setDepth(6);
    this.drawTiles();
    this.parse();
    this.glow = this.add.image(0, 0, 'glow').setBlendMode(Phaser.BlendModes.ADD).setDepth(3.5);
    this.hero = this.add.image(0, 0, 'courier0').setDepth(5).setDisplaySize(80, 80);
    this.badge = this.add
      .image(0, 0, 'badge' + this.vlan)
      .setDisplaySize(9, 9)
      .setDepth(6);
    this.spawnHero();
    this.hero.setPosition(this.x + HW / 2, this.y + HH - 21);
    const camera = this.cameras.main;
    camera.startFollow(this.hero, false, 0.13, 0.1);
    camera.setDeadzone(42, f.rows.length > 20 ? 80 : 160);
    camera.fadeIn(380);
    camera.scrollX = Phaser.Math.Clamp(this.x - 480, 0, f.w * TILE - 960);
    camera.scrollY = Phaser.Math.Clamp(this.y - 315, 0, f.rows.length * TILE - 540);
    if (!f.parent) {
      save.rooms['visit:' + f.id] = true;
      if (this.initSpawn === 'above' && f.chapter) {
        save.checkpoint = { floor: f.id, x: 3, y: f.rows.findIndex((r) => r.includes('U')) };
        save.hp = save.maxHp;
      }
      store();
    }
    this.atmos = new Atmos(this, props);
    this.bossBar = document.getElementById('bossbar') ?? this.makeBossBar();
    this.bossBar.classList.add('hide');
    this.gateOpen = this.gateIsOpen();
    this.syncAbilities();
    showHud(true);
    hudRefresh();
    setMood(f.mood);
    setInputBlocked(false);
    if (f.chapter) {
      say(
        'פרק ' + f.chapter.num + ' · ' + f.title,
        lessonOpen(f.chapter.lesson)
          ? f.chapter.hint
          : f.chapter.message + ' ליד השער מחכה שיעור ' + (f.chapter.num + 28) + '.',
        6500,
      );
    } else if (f.parent || f.id === 'f8') {
      say(f.title, f.sub, 6700);
    } else if (!save.seenTips['first']) {
      save.seenTips.first = true;
      store();
      this.time.delayedCall(600, () =>
        say(
          'קשת',
          matchMedia('(pointer: coarse)').matches
            ? 'לכו ימינה אל המדרגות. חפשו קלף זוהר מעליהן.'
            : `${keyName('left')} ${keyName('right')} לריצה • ${keyName('jump')} לקפיצה • ${keyName('use')} לשימוש • ${keyName('ping')} לחרב, עם ${keyName('up')} או ${keyName('down')} מכוונים • ${keyName('dash')} לדאש`,
          6000,
        ),
      );
    } else if (!save.seenTips[f.id] && f.id !== 'lobby') {
      save.seenTips[f.id] = true;
      store();
      say(
        'קשת',
        f.id === 'f1'
          ? 'היזהרו. ברשת שטוחה, הנפה אחת תעיר את כל התקלות בחדר. חפשו את הטרמינל בקצה הקומה.'
          : 'הצבעים חוזרים! התאימו את הפנס לסמל שעל הדלת בעזרת הפורט שלידה.',
        5500,
      );
    }
    (window as unknown as { __vd?: unknown }).__vd = this;
    this.events.once('shutdown', () => {
      hint(null);
      // Free the large floor canvases once the scene no longer uses them.
      for (let x = 0; x < f.w * TILE; x += 1024) this.textures.remove('terrain-' + f.id + '-' + x);
      this.bossBar.classList.add('hide');
      document.getElementById('combo')!.classList.add('hide');
    });
  }
  makeBossBar(): HTMLElement {
    const b = document.createElement('div');
    b.id = 'bossbar';
    b.innerHTML = '<span></span><div><i></i></div>';
    document.body.append(b);
    return b;
  }

  // ---------- map ----------
  at(tx: number, ty: number): string {
    const f = this.fl;
    if (tx < 0 || tx >= f.w || ty < 0) return '#';
    if (ty >= this.fl.rows.length) return '.';
    return f.rows[ty][tx];
  }
  isSolid(tx: number, ty: number): boolean {
    const c = this.at(tx, ty);
    if (c === '#') return true;
    if (c === '|') return !!this.fl.chapter && !lessonOpen(this.fl.chapter.lesson);
    if (this.boss?.blocks(tx, ty)) return true;
    if (c === '=') return !save.rooms[repairKey(this.fl, tx)];
    if (c === '~') return revealed(this.fl, tx);
    if (c === 'g') return !this.gateOpen;
    if (c === 'y') return !save.defeated.flood && !save.rooms['visit:f2'];
    if (c >= 'a' && c <= 'd') {
      const v = vlanOfDoor(c);
      return !v || !canPass(this.vlan, v.id);
    }
    return false;
  }
  hits(x: number, y: number, w: number, h: number): boolean {
    for (let ty = Math.floor(y / TILE); ty <= Math.floor((y + h - 0.01) / TILE); ty++)
      for (let tx = Math.floor(x / TILE); tx <= Math.floor((x + w - 0.01) / TILE); tx++)
        if (this.isSolid(tx, ty)) return true;
    return false;
  }
  drawTiles(): void {
    const g = this.tilesG,
      f = this.fl,
      rand = random(768);
    const solid = (x: number, y: number) => this.at(x, y) === '#';
    const col = f.accent,
      leaf = f.id === 'lobby' ? 0xfa7095 : f.id === 'f1' ? 0x7eacce : f.chapter ? col : 0x33dbd5;
    for (let ty = 0; ty < f.rows.length; ty++)
      for (let tx = 0; tx < f.w; tx++) {
        const x = tx * TILE,
          y = ty * TILE;
        if (!solid(tx, ty)) continue;
        g.fillStyle(0x080c21).fillRect(x, y, TILE, TILE);
        if (!solid(tx, ty - 1)) {
          // Bevelled glass lip, glowing seams, and cable cavities
          g.fillStyle(0x232640).fillRect(x, y, TILE, 17);
          g.fillStyle(0x121733).fillRect(x + 1, y + 5, 30, 10);
          g.fillStyle(col, 0.21).fillRect(x, y, TILE, 8);
          g.fillStyle(col).fillRect(x, y, TILE, 3);
          g.fillStyle(0xffffff, 0.72).fillRect(x + 1, y, 30, 1);
          g.fillStyle(col, 0.48).fillRect(x + 5, y + 9, 22, 2);
          g.fillStyle(0x2c3251).fillTriangle(x + 1, y + 18, x + 31, y + 18, x + 16, y + 30);
          g.fillStyle(0x12152b).fillTriangle(x + 4, y + 18, x + 28, y + 18, x + 16, y + 27);
          if (tx % 3 === 1) {
            g.fillStyle(col, 0.86).fillTriangle(x + 11, y + 18, x + 21, y + 18, x + 16, y + 23);
            this.add
              .image(x + 16, y + 3, 'glow')
              .setScale(0.9, 0.45)
              .setTint(col)
              .setAlpha(0.36)
              .setDepth(0.1)
              .setBlendMode(Phaser.BlendModes.ADD);
          }
          if (this.at(tx, ty - 1) === '.' && (f.id === 'f3' || f.id === 'f5')) {
            const spark = f.id === 'f5' ? 0xffb243 : 0x49dcff;
            g.fillStyle(0x18223c).fillRect(x, y - 5, 32, 5);
            for (let j = 0; j < 4; j++) g.fillStyle(spark, 0.7).fillRect(x + 2 + j * 8, y - 4, 4, 3);
            if (tx % 6 === 1) {
              g.fillStyle(0x18223c).fillRect(x + 4, y - 25, 20, 23);
              for (let k = 0; k < 3; k++) g.fillStyle(spark, 0.85).fillRect(x + 7, y - 21 + k * 6, 14, 2);
              g.fillStyle(col, 0.75).fillRect(x + 3, y - 26, 22, 2);
            }
          } else if (this.at(tx, ty - 1) === '.') {
            for (let j = 0; j < 9; j++) {
              const u = x + rand() * 32,
                h = rand() * 17 + 2;
              g.fillStyle(j % 3 === 0 ? leaf : 0x315273, 0.68).fillTriangle(
                u - 2,
                y,
                u + rand() * 14 - 7,
                y - h,
                u + 2,
                y,
              );
            }
            if (rand() < 0.35) {
              for (let j = 0; j < 4; j++) {
                const u = x + rand() * 28,
                  h = rand() * 30 + 6;
                g.lineStyle(1, leaf, 0.64).lineBetween(x + 16, y, u, y - h);
                g.fillStyle(leaf, 0.22)
                  .fillCircle(u, y - h, 5)
                  .fillStyle(leaf)
                  .fillCircle(u, y - h, 2.1);
                g.fillStyle(0xffffdd, 0.9).fillCircle(u, y - h, 1);
              }
            }
          }
        } else if (ty > 2) {
          g.lineStyle(2, 0x141932)
            .lineBetween(x, y, x + 32, y + 32)
            .lineBetween(x, y + 32, x + 32, y);
          if (tx % 4 === 0) g.fillStyle(col, 0.18).fillRect(x + 8, y + 14, 16, 2);
        }
        if (!solid(tx, ty + 1)) {
          g.fillStyle(0x293354).fillRect(x, y + 29, 32, 3);
          for (let i = 0; i < 3; i++) {
            const u = x + rand() * TILE,
              h = 8 + rand() * (ty === 1 ? 85 : 23);
            g.lineStyle(1.6, 0x0d1934).lineBetween(u, y + 32, u, y + 32 + h);
            for (let j = 0; j < h - 3; j += 6) {
              const k = y + 32 + j,
                d = rand() > 0.5 ? 1 : -1;
              g.fillStyle(j > h * 0.64 ? leaf : 0x234064, 0.78).fillTriangle(u, k, u + d * 8, k + 9, u, k + 4);
            }
          }
        }
      }
    for (let y = 0; y < f.rows.length; y++)
      for (let x = 0; x < f.w; x++)
        if (this.at(x, y) === '^') {
          const top = y * TILE + 14;
          for (let i = 0; i < 2; i++) {
            const u = x * TILE + i * 16;
            g.fillStyle(0xcc2758).fillTriangle(u, top + 18, u + 8, top, u + 16, top + 18);
            g.fillStyle(0xff9998).fillTriangle(u, top + 18, u + 8, top, u + 8, top + 14);
            g.fillStyle(0xffedef).fillCircle(u + 8, top, 1.6);
          }
          g.fillStyle(0xff4a72).fillRect(x * TILE, top + 17, 32, 3);
        }
    // Bake static scenery in strips small enough for mobile GPUs.
    g.setScrollFactor(0);
    for (let x = 0; x < f.w * TILE; x += 1024) {
      const key = 'terrain-' + f.id + '-' + x;
      if (!this.textures.exists(key)) {
        g.setX(-x).generateTexture(key, Math.min(1024, f.w * TILE - x), f.rows.length * TILE);
      }
      this.add.image(x, 0, key).setOrigin(0).setDepth(0);
    }
    g.clear();
  }
  parse(): void {
    const f = this.fl;
    for (let ty = 0; ty < f.rows.length; ty++)
      for (let tx = 0; tx < f.w; tx++) {
        const c = f.rows[ty][tx],
          cx = tx * TILE + TILE / 2,
          cy = ty * TILE + TILE / 2;
        if (c === 'O' || c === '!') {
          const link = linkAt(f, tx, ty),
            route = link?.mode === 'route';
          const img = this.add
            .image(
              cx,
              cy - 17,
              route
                ? 'portal'
                : c === '!'
                  ? 'terminal'
                  : link && (ty === link.a[1] ? link.b[1] : link.a[1]) < ty
                    ? 'liftUp'
                    : 'liftDown',
            )
            .setDepth(3)
            .setDisplaySize(route ? 52 : 44, 66);
          const label = c === '!' ? '⚡' : route ? (tx === link.a[0] ? 'VLAN ' + link.tag : '↩') : '';
          if (label)
            this.add
              .text(cx, cy - 64, label, {
                fontFamily: 'Arial',
                fontStyle: 'bold',
                fontSize: '14px',
                color: link?.tag ? vlanById(link.tag).css : '#ffdf90',
                backgroundColor: '#100d27',
                padding: { x: 6, y: 3 },
              })
              .setOrigin(0.5)
              .setDepth(3);
          this.things.push({ ch: c, tx, ty, img });
        } else if (c === 'Q') this.explore.addStar(this, tx, ty);
        else if (c === 'R' || c === 'I') {
          if (save.rooms[(c === 'I' ? 'letter:' : 'memory:') + f.id]) continue;
          const img = this.add.image(cx, cy - 11, c === 'I' ? 'letter' : 'memory').setDepth(3);
          this.tweens.add({ targets: img, y: cy - 18, yoyo: true, repeat: -1, duration: 1050, ease: 'Sine.easeInOut' });
          this.things.push({ ch: c, tx, ty, img });
        } else if (c === 'P' || c === 'H') {
          const img = this.add.image(cx, cy - 25, c === 'P' ? 'portal' : 'stall').setDepth(1);
          if (c === 'P') {
            img.setVisible(passageOpen(f));
            this.explore.portals.push(img);
          } else {
            this.add
              .text(cx, cy - 83, 'סדנה', {
                fontFamily: 'Arial',
                fontSize: '15px',
                fontStyle: 'bold',
                color: '#ffdf98',
                backgroundColor: '#130e27',
                padding: { x: 7, y: 3 },
              })
              .setDepth(2)
              .setOrigin(0.5);
          }
          this.things.push({ ch: c, tx, ty, img });
        } else if (c === 'o') {
          const key = f.id + ':o:' + tx + ':' + ty;
          if (save.paid[key]) continue;
          const img = this.add.image(cx, cy, 'coin').setDepth(3);
          this.tweens.add({ targets: img, y: cy - 4, yoyo: true, repeat: -1, duration: 700 + (tx % 5) * 90 });
          this.things.push({ ch: 'o', tx, ty, img });
        } else if (c === 'K') {
          if (save.cards.includes(f.id + ':K:' + tx)) continue;
          const img = this.add
            .image(cx, cy - 7, 'card')
            .setDepth(3)
            .setAngle(-8);
          this.tweens.add({
            targets: img,
            angle: 8,
            y: cy - 2,
            yoyo: true,
            repeat: -1,
            duration: 950,
            ease: 'Sine.easeInOut',
          });
          this.things.push({ ch: 'K', tx, ty, img });
        } else if (c === 'G') {
          if (save.abilities[f.trial?.chip ?? '']) continue;
          const img = this.add.image(cx, cy - 12, 'memory').setDepth(3).setVisible(false).setTint(0xffe58a);
          this.tweens.add({ targets: img, y: cy - 20, yoyo: true, repeat: -1, duration: 900, ease: 'Sine.easeInOut' });
          this.things.push({ ch: c, tx, ty, img });
        } else if (isFoe(c)) {
          spawnFoe(this, c, cx, (ty + 1) * TILE);
        } else if (c === 'j' || c === '*') {
          const jar = c === 'j',
            img = this.add.image(cx, jar ? (ty + 1) * TILE - 17 : cy, jar ? 'jar' + ((tx + ty) % 3) : 'buoy').setDepth(1.5);
          img.setDisplaySize(jar ? 44 : 50, jar ? 44 : 50);
          if (!jar) this.tweens.add({ targets: img, y: cy - 4, yoyo: true, repeat: -1, duration: 900 + (tx % 4) * 80, ease: 'Sine.easeInOut' });
          this.things.push({ ch: c, tx, ty, img });
        } else if (c === 'J' || c === 'Y' || c === '$') {
          if (c === 'Y' && save.rooms.thorns) continue;
          const img = this.add.image(cx, cy - (c === '$' ? 26 : 8), c === 'J' ? 'magnet' : c === 'Y' ? 'heart' : 'hall').setDepth(c === '$' ? 1 : 3);
          if (c === 'Y') img.setDisplaySize(46, 46).setTint(0xffd86a);
          if (c !== '$') this.tweens.add({ targets: img, y: cy - 15, yoyo: true, repeat: -1, duration: 950, ease: 'Sine.easeInOut' });
          this.things.push({ ch: c, tx, ty, img });
        } else if ('SLNTUX'.includes(c)) {
          const name: Record<string, string> = { S: 'save', L: 'terminal', N: 'keshet', T: 'sign', U: 'U', X: 'X' };
          const beacon = c === 'X' && (f.id === 'f7' || f.id === 'f8');
          const img = this.add.image(cx, cy, beacon ? 'beacon' : name[c]).setDepth(1);
          if (beacon) {
            const beam = this.add
              .image(cx, cy - 52, 'glow')
              .setDepth(2)
              .setTint(f.accent)
              .setBlendMode(Phaser.BlendModes.ADD);
            this.tweens.add({
              targets: beam,
              alpha: { from: 0.3, to: 0.9 },
              scale: { from: 0.7, to: 1.25 },
              yoyo: true,
              repeat: -1,
              duration: 930,
            });
          }
          if (c === 'N') {
            img.setDisplaySize(78, 78);
            this.tweens.add({ targets: img, scaleY: 82 / 256, yoyo: true, repeat: -1, duration: 1530 });
            this.add.text(cx + 30, cy - 68, save.defeated.finale ? '✦' : 'z Z', {
              fontSize: '13px',
              fontStyle: 'bold',
              color: '#ffe1b4',
            });
          }
          if (beacon) img.setOrigin(0.5, 0.82);
          img.y = cy + 16 - img.displayHeight * (1 - img.originY);
          this.things.push({ ch: c, tx, ty, img });
          if ('SLUX'.includes(c))
            this.add.image(cx, img.y, 'glow').setDepth(0.5).setAlpha(0.29).setBlendMode(Phaser.BlendModes.ADD);
        } else if (c === 'Z') this.makeBoss(cx);
        else if (vlanOfSocket(c)) {
          const v = vlanOfSocket(c)!;
          const img = this.add.image(cx, cy - 8, 'socket' + v.id).setDepth(1);
          this.tweens.add({ targets: img, y: cy - 11, yoyo: true, repeat: -1, duration: 800 });
          this.things.push({ ch: c, tx, ty, img });
        } else if (c >= 'a' && c <= 'd' && f.rows[ty - 1]?.[tx] !== c) {
          const v = vlanOfDoor(c)!;
          let h = 0;
          while (f.rows[ty + h]?.[tx] === c) h++;
          const mid = ty * TILE + (h * TILE) / 2;
          this.add
            .text(cx, Math.max(mid, 13 * TILE), v.shape + '\n' + v.id, {
              fontSize: '20px',
              color: '#ffffff',
              align: 'center',
              fontStyle: 'bold',
              stroke: '#000',
              strokeThickness: 4,
            })
            .setOrigin(0.5)
            .setDepth(3);
        }
      }
  }
  spawnHero(): void {
    const f = this.fl;
    let tx = 3,
      ty = 16;
    const find = (ch: string) => {
      for (let y = 0; y < f.rows.length; y++) for (let x = 0; x < f.w; x++) if (f.rows[y][x] === ch) return { x, y };
      return null;
    };
    if (this.initSpawn === 'passage') {
      const p = find('P')!;
      tx = p.x;
      ty = p.y;
      this.inv = 1;
    } else if (this.initSpawn === 'arena' && f.boss) {
      tx = f.boss.lock - 2;
      ty = f.boss.deck - 1;
    } else if (this.initSpawn === 'checkpoint' && save.checkpoint.floor === f.id) {
      tx = save.checkpoint.x;
      ty = save.checkpoint.y;
      // Saves from an older map may point into a gap. Fall back to the entrance of the floor.
      if (this.at(tx, ty + 1) !== '#' || this.at(tx, ty) === '#') {
        const door = find('U') ?? find('S');
        if (door) {
          tx = door.x + 1;
          ty = door.y;
          save.checkpoint = { floor: f.id, x: tx, y: ty };
          store();
        }
      }
    } else {
      const p = find(this.initSpawn === 'above' ? 'U' : this.initSpawn === 'below' ? 'X' : 'S');
      if (p) {
        tx = p.x + (this.initSpawn === 'below' ? -1 : 1);
        ty = p.y;
      }
    }
    this.x = tx * TILE + (TILE - HW) / 2;
    this.y = (ty + 1) * TILE - HH;
    this.lastSafe = { x: this.x, y: this.y };
  }
  gateIsOpen(): boolean {
    if (this.fl.trial) return true;
    if (this.fl.parent || this.fl.id === 'f8') return this.explore.complete;
    const g = this.fl.gate;
    if (!g) return true;
    if (g.lesson) return lessonOpen(g.lesson);
    if (g.boss) return !!save.defeated[g.boss];
    return true;
  }
  syncAbilities(): void {
    if (lessonOpen('l30') && !save.abilities.paint) {
      save.abilities.paint = true;
      store();
    }
  }

  // ---------- boss ----------
  makeBoss(cx: number): void {
    const room = this.fl.boss!;
    if (save.defeated[room.id] && !this.rematch) return;
    this.boss = new BossFight(this, room, cx);
  }
  /** The last blow landed. The save happens here, before the long goodbye. */
  bossFell(): void {
    const id = this.fl.boss!.id,
      time = Math.max(1, Math.round(this.boss!.time)),
      key = 'boss:' + id;
    save.defeated[id] = true;
    if (!save.best[key] || time < save.best[key]) save.best[key] = time;
    for (const e of this.enemies)
      if (e.hp && e.wave) {
        e.hp = 0;
        this.burst(e.x + 15, e.y + 14, 0xffe0a0, 14);
        e.img.destroy();
        e.lens?.destroy();
      }
    store();
    setMood('');
  }
  bossDown(): void {
    const chapter = this.fl.chapter,
      room = this.fl.boss!,
      id = room.id;
    const c = payOnce('boss.' + id, chapter?.num === 7 ? 160 : 60 + this.fl.tier * 10);
    store();
    this.time.delayedCall(500, () => sfx.win());
    this.inv = 1.5;
    setMood(this.fl.mood);
    hudRefresh();
    bossCard(room.name + ' נותק', this.rematch ? 'זמן: ' + save.best['boss:' + id] + ' שניות הוא השיא שלכם' : 'השקט חוזר לקומה');
    if (this.rematch) {
      this.time.delayedCall(3600, () => this.afterRematch());
      return;
    }
    const note = c ? ' · ' + c + ' ביטים' : '';
    if (chapter) {
      toast('השער פתוח' + note, 3200);
      say(
        'קשת',
        [
          'המסילה חופשית! מצאו את הדרך שבין הרשתות.',
          'שוב אני שומעת את הקומה התחתונה. הפורטים שלה עוד נעולים.',
          'התדרים מתחזקים. החרב מאירה את האוויר, הניפו אותה ליד הגלים.',
          'מבעד לעננים אני רואה את הגג. תנו לרוח לשאת אתכם.',
          'זה נגמר. הדליקו את המשואה בקצה הימני, והעיר תתעורר.',
        ][chapter.num - 3],
        5100,
      );
    } else if (id === 'flood') {
      toast('המדרגות לקומת הצבעים פתוחות' + note, 3600);
      say('קשת', 'עכשיו שקט. למטה מחכות הדלתות הצבעוניות, וכל אחת מקשיבה רק לרשת שלה.', 5200);
    } else {
      toast('השער נפתח' + note, 4200);
      say('מנהל הצבעים', 'הפנס הזה… קשת חזרה לחלום בצבע. קחו את האור אל הפיר.', 5200);
    }
  }
  /** Rematches from the hall: back to the lobby, or on to the next guardian of the journey. */
  afterRematch(): void {
    if (this.dead) return;
    const at = BOSS_ORDER.findIndex(([f]) => f === this.fl.id);
    if (this.rush && at < BOSS_ORDER.length - 1) {
      save.hp = Math.min(save.maxHp, save.hp + 2);
      this.fight(BOSS_ORDER[at + 1][0], true);
      return;
    }
    if (this.rush) {
      const c = payOnce('rush', 300);
      save.best.rush = (save.best.rush ?? 0) + 1;
      store();
      toast('מסע השומרים הושלם!' + (c ? ' ' + c + ' ביטים' : ''), 4600);
    }
    this.goFloor('lobby', 'checkpoint');
  }
  fight(floor: string, rush: boolean): void {
    this.dead = true;
    setInputBlocked(true);
    sfx.door();
    if (!rush || floor === 'f1') save.hp = save.maxHp;
    save.checkpoint = { floor: 'lobby', x: 41, y: 16 };
    store();
    this.cameras.main.fadeOut(400, 0, 0, 0);
    this.time.delayedCall(430, () => this.scene.restart({ floor, spawn: 'arena', rematch: true, rush }));
  }

  // ---------- helpers ----------
  burst(x: number, y: number, color: number, n = 10): void {
    this.atmos.burst(x, y, color, n);
  }
  /** A short freeze that gives a hit its weight. Skipped when a test steps the scene by hand. */
  freeze(ms: number): void {
    if (this.game.loop.running) this.stop = Math.max(this.stop, ms / 1000);
  }
  quake(power: number, ms: number): void {
    if (!save.settings.calm) this.cameras.main.shake(ms, power);
  }
  bounce(): void {
    this.vy = input.held('jump') ? -620 : -420;
    this.airJump = !!save.abilities.wings;
    this.jumpCut = false;
    sfx.wings();
  }
  /** A widening ring of light. */
  ringAt(x: number, y: number, color: number, delay = 0): void {
    this.rings.push({ x, y, color, t: -delay });
  }
  get focusKey(): string {
    return document.getElementById('btns')!.classList.contains('hide') ? keyName('focus') : 'אור';
  }
  /** Boss hits keep the combo and refresh the dash, but pay nothing, so a lost fight is not a farm. */
  hitChain(): void {
    this.combo++;
    this.comboTime = save.abilities.tempo ? 4 : 2.6;
    if (this.combo > (save.best.combo ?? 0)) save.best.combo = this.combo;
    if (this.combo % 3 === 0) this.dashCd = 0;
  }
  /** A loose bit: flies, bounces, waits to be picked up. */
  dropBit(x: number, y: number, vx: number, vy: number): void {
    this.things.push({ ch: 'o', tx: -1, ty: -1, vx, vy, age: 0, img: this.add.image(x, y, 'coin').setDepth(3) });
  }
  smashJar(t: Thing): void {
    const { x, y } = t.img!;
    t.got = true;
    t.img!.destroy();
    sfx.glass();
    this.burst(x, y, 0xbfe9ff, 12);
    for (let i = 0; i < 7; i++) this.atmos.spark(x, y, (Math.random() - 0.5) * 330, -90 - Math.random() * 260, i % 2 ? 0x8fa6e8 : 0xffd98a, 0.6, 2, true);
    const key = this.fl.id + ':j:' + t.tx + ':' + t.ty;
    if (save.paid[key]) return;
    save.paid[key] = true;
    for (let i = 0; i < 1 + ((t.tx * 7 + t.ty) % 3); i++) this.dropBit(x, y, (i - 0.8) * 130, -300 - i * 40);
  }
  /** A beaten fault is thrown away spinning. */
  toss(img: Phaser.GameObjects.Image, vx: number): void {
    img.setTintFill(0xffffff);
    this.corpses.push({ img, vx, vy: -330, spin: Math.sign(vx) * 9, t: 0 });
  }
  /** Strikes everything around the courier. Used by the thorn chip. */
  nova(): void {
    this.pulse = 0.38;
    this.pulseR = 152;
    this.pulseX = this.x + 11;
    this.pulseY = this.y + 14;
    sfx.wave();
    for (const e of [...this.enemies])
      if (e.hp && Math.hypot(e.x + e.w / 2 - this.pulseX, e.y + e.h / 2 - this.pulseY) < 160)
        strikeFoe(this, e, this.vlan, 2, 'wave');
  }
  hurt(n = 1, from = 0): void {
    if (this.inv > 0 || this.dashT > 0 || this.dead || this.ride) return;
    if (this.shield) {
      this.shield = false;
      this.inv = 1.1;
      sfx.paint();
      this.burst(this.x + 11, this.y + 12, 0x8fffea, 16);
      return;
    }
    if (save.settings.calm && this.hitCount++ % 2 === 0) {
      this.inv = 1.4;
      sfx.hit();
      this.burst(this.x + HW / 2, this.y + 10, 0xffffff, 6);
      return;
    }
    save.hp = Math.max(0, save.hp - n);
    this.freeze(110);
    this.atmos.flash(this.x + 11, this.y + 14, 0xff8aa0, 1.5);
    this.combo = this.comboTime = this.wallLock = 0;
    this.inv = save.abilities.armor ? 2.15 : 1.5;
    sfx.hurt();
    this.cameras.main.shake(120, save.settings.calm ? 0 : 0.004);
    this.kick = 0.14;
    this.jumpCut = false;
    this.vy = -310;
    this.vx = (from ? from : -this.face) * 240;
    hudRefresh();
    if (save.hp <= 0 && save.abilities.phoenix && !this.risen) {
      this.risen = true;
      save.hp = 2;
      this.inv = 2.6;
      this.nova();
      this.burst(this.x + 11, this.y + 14, 0xffa93d, 34);
      toast('♨ עוף החול! קמתם מחדש.', 2200);
      hudRefresh();
    } else if (save.hp <= 0) this.faint();
    else if (save.abilities.thorns) this.nova();
  }
  faint(): void {
    this.dead = true;
    setInputBlocked(true);
    save.best.sleeps = (save.best.sleeps ?? 0) + 1;
    toast('נרדמתם... חוזרים לשקע האחרון', 2400);
    this.cameras.main.fadeOut(600, 0, 0, 0);
    this.time.delayedCall(700, () => {
      save.hp = save.maxHp;
      store();
      this.scene.restart({ floor: save.checkpoint.floor, spawn: 'checkpoint' });
    });
  }
  goFloor(id: string | undefined, spawn: 'above' | 'below' | 'passage' | 'checkpoint'): void {
    if (!id || !FLOORS[id]) {
      toast('אין מעבר בכיוון הזה.', 3200);
      return;
    }
    this.dead = true;
    setInputBlocked(true);
    sfx.door();
    this.cameras.main.fadeOut(350, 0, 0, 0);
    this.time.delayedCall(380, () => this.scene.restart({ floor: id, spawn }));
  }
  startLesson(id: string): void {
    const L = LESSONS[id];
    if (!L) return;
    this.overlay = true;
    setInputBlocked(true);
    hint(null);
    openLesson(id, L.floorTitle, () => {
      this.overlay = false;
      setInputBlocked(false);
      if (lessonDone(id) && this.fl.chapter?.lesson === id) say('קשת', this.fl.chapter.hint, 6500);
      if (lessonDone(id)) {
        sessionMs = 0;
        warned = false;
      }
      this.syncAbilities();
      store();
      hudRefresh();
    });
  }
  nextLesson(): string | null {
    return LESSON_ORDER.find((id) => !lessonDone(id)) ?? null;
  }

  takeLink(t: Thing): void {
    const link = linkAt(this.fl, t.tx, t.ty);
    if (!link || this.ride) return;
    const forward = t.tx === link.a[0] && t.ty === link.a[1];
    if (forward && link.tag && link.tag !== this.vlan) {
      toast('עברו לפורט ' + link.tag + ' כדי להשתמש בשער הזה.');
      sfx.nope();
      return;
    }
    const [x, y] = forward ? link.b : link.a;
    const toX = x * TILE + (TILE - HW) / 2,
      toY = (y + 1) * TILE - HH;
    this.ride = { fromX: this.x, fromY: this.y, toX, toY, progress: 0, duration: link.mode === 'rail' ? 1.45 : 0.72 };
    this.wallGrace = this.wallLock = this.dashT = this.kick = this.vx = this.vy = this.buf = this.coyote = 0;
    this.inv = 1;
    this.ground = false;
    hint(null);
    sfx.paint();
  }
  repair(t: Thing): void {
    const key = repairKey(this.fl, faultFor(this.fl, t.tx));
    if (save.rooms[key]) {
      toast('הפורט פעיל והמעבר פתוח.');
      return;
    }
    const fixed = () => {
      save.rooms[key] = true;
      store();
      sfx.door();
      this.inv = 1.3;
      this.burst(this.x, this.y, 0x83ffbb);
      toast('הפורט חזר לפעולה!');
    };
    if (save.settings.admin) return fixed();
    this.overlay = true;
    setInputBlocked(true);
    hint(null);
    openConsole({
      title: 'החזרת פורט לשירות',
      why: 'ההתקן הזר נותק. החזירו את הממשק ממצב err-disabled לשירות.',
      prompt: 'Switch(config-if)#',
      steps: [
        { expect: 'shutdown', wrong: ['exit', 'no shutdown'], hint: 'כבו תחילה את הממשק.' },
        { expect: 'no shutdown', wrong: ['shutdown', 'exit'], hint: 'הפעילו אותו מחדש.' },
      ],
      onDone: fixed,
      onClose: () => {
        this.overlay = false;
        setInputBlocked(false);
      },
    });
  }
  travel(id: string): void {
    const floor = FLOORS[id];
    if (!floor || !(save.settings.admin || id === 'lobby' || save.rooms['visit:' + id] || (id === 'f8' && save.defeated.finale))) return;
    resetSession();
    const y = floor.rows.findIndex((row) => row.includes('U'));
    save.checkpoint = { floor: id, x: id === 'lobby' ? 5 : 3, y: y < 0 ? 16 : y };
    save.hp = save.maxHp;
    store();
    this.dead = true;
    setInputBlocked(true);
    sfx.door();
    this.cameras.main.fadeOut(300);
    this.time.delayedCall(330, () => this.scene.restart({ floor: id, spawn: 'checkpoint' }));
  }
  finishCampaign(): void {
    if (!this.gateOpen) return;
    const bonus = this.fl.id === 'f8';
    save.defeated[bonus ? 'afterglow' : 'finale'] = true;
    payOnce(bonus ? 'reward.afterglow' : 'reward.finale', bonus ? 150 : 100);
    save.checkpoint = { floor: this.fl.id, x: this.fl.w - 3, y: this.fl.chapter ? this.fl.chapter.deck - 1 : 9 };
    store();
    this.overlay = true;
    setInputBlocked(true);
    hint(null);
    sfx.win();
    const last = () => openEnding(bonus, (id) => this.travel(id));
    if (bonus) return last();
    // The beacon wakes the city: light first, words after.
    this.atmos.dawn = true;
    this.cameras.main.stopFollow();
    this.cameras.main.pan(this.x, this.cameras.main.midPoint.y - 120, 3000, 'Sine.easeInOut');
    for (let i = 0; i < 16; i++)
      this.time.delayedCall(170 * i, () => {
        const x = this.x + (Math.random() - 0.5) * 760,
          y = this.y - 60 - Math.random() * 300,
          color = vlanById([10, 20, 30, 99][i % 4]).color;
        this.burst(x, y, color, 24);
        this.ringAt(x, y, color);
        sfx.coin();
      });
    this.time.delayedCall(3300, () => playFinale(last));
  }

  doUse(t: Thing): void {
    const f = this.fl;
    if (t.ch === '$') {
      this.overlay = true;
      setInputBlocked(true);
      hint(null);
      openHall({
        back: () => {
          this.overlay = false;
          setInputBlocked(false);
        },
        fight: (floor, rush) => {
          this.overlay = false;
          this.fight(floor, rush);
        },
        thorns: () => {
          this.overlay = false;
          this.goFloor('thorns', 'passage');
        },
      });
    } else if (t.ch === 'O') this.takeLink(t);
    else if (t.ch === '!') this.repair(t);
    else if (t.ch === 'X' && (f.id === 'f7' || f.id === 'f8')) this.finishCampaign();
    else if (t.ch === 'P') {
      this.goFloor(f.parent ?? PASSAGES[f.id], 'passage');
    } else if (t.ch === 'H') {
      this.overlay = true;
      setInputBlocked(true);
      hint(null);
      openWorkshop(() => {
        this.overlay = false;
        setInputBlocked(false);
      });
    } else if (t.ch === 'S') {
      save.hp = save.maxHp;
      save.checkpoint = { floor: f.id, x: t.tx, y: t.ty };
      store();
      sfx.save();
      hudRefresh();
      toast('נשמר. החיים התמלאו.');
      this.burst(t.tx * TILE + 16, t.ty * TILE + 16, 0x7cf3ff, 14);
    } else if (t.ch === 'L') {
      const id = f.chapter?.lesson ?? (f.id === 'f1' ? 'l30' : this.nextLesson());
      if (id) this.startLesson(id);
      else toast('כל ששת השיעורים הושלמו. חזרו לטרמינל בכל קומה כדי לשפר מדליה.', 3600);
    } else if (t.ch === 'N')
      say(
        'קשת',
        save.defeated.finale
          ? 'פקחתי עיניים וראיתי את כל המגדל מואר. אבל איך נעביר הודעה למגדל אחר?'
          : save.defeated.colorManager
            ? '״שמעתי את הפינג שלך מתוך השינה. האור חזר, אבל משהו עדיין זז בפיר המסילות.״'
            : NPC_LINES[this.npcI++ % NPC_LINES.length],
        5200,
      );
    else if (t.ch === 'T') say('קשת', f.chapter?.hint ?? SIGNS[f.id] ?? f.sub, 6100);
    else if (t.ch === 'U') this.goFloor(f.up, 'below');
    else if (t.ch === 'X') this.goFloor(f.down, 'above');
    else if (vlanOfSocket(t.ch)) this.useSocket(vlanOfSocket(t.ch)!.id);
  }
  useSocket(id: number): void {
    const foot = Math.floor((this.y + HH - 1) / TILE);
    if ([this.x, this.x + HW - 0.01].some((x) => vlanOfDoor(this.at(Math.floor(x / TILE), foot)))) {
      toast('צאו מהדלת לפני החלפת צבע.');
      return;
    }
    if (!save.abilities.paint) {
      toast('הפורט אפור ואתם עוד לא יודעים לצבוע. למדו את שיעור 30 בטרמינל.', 3600);
      sfx.nope();
      return;
    }
    if (this.vlan === id) {
      toast('כבר ב-VLAN ' + id + '.');
      return;
    }
    const v = vlanById(id);
    const painted = () => {
      this.vlan = id;
      save.vlan = id;
      store();
      this.badge.setTexture('badge' + id);
      this.inv = Math.max(this.inv, 0.8);
      sfx.paint();
      hudRefresh();
      this.burst(this.x + 10, this.y + 14, v.color, 22);
      toast('צבעתם ב-' + v.shape + ' VLAN ' + id);
    };
    if (save.settings.admin) return painted();
    this.overlay = true;
    setInputBlocked(true);
    hint(null);
    openConsole({
      title: 'פורט VLAN ' + id + ' · ' + v.name,
      why: 'כדי לעבור דלתות בצבע ' + v.shape + ' צריך לשייך את הפורט שלכם ל-VLAN ' + id + '.',
      prompt: 'Switch(config-if)#',
      steps: [
        {
          expect: 'switchport mode access',
          hint: 'קודם פורט גישה (Access).',
          wrong: ['switchport mode trunk', 'mode access'],
        },
        {
          expect: 'switchport access vlan ' + id,
          hint: 'שייכו ל-VLAN ' + id + '.',
          wrong: ['switchport access vlan ' + (id === 10 ? 20 : 10), 'vlan ' + id + ' access'],
        },
      ],
      onDone: painted,
      onClose: () => {
        this.overlay = false;
        setInputBlocked(false);
      },
    });
  }

  // ---------- frame ----------
  update(_t: number, ms: number): void {
    const real = Math.min(ms, 50) / 1000,
      dt = real * this.slow;
    if (!this.dead) {
      if (input.pressed('menu') && !consoleOpen() && !this.overlay) {
        this.overlay = true;
        setInputBlocked(true);
        openPause(
          () => {
            this.overlay = false;
            setInputBlocked(false);
            this.syncAbilities();
            hudRefresh();
          },
          this.fl,
          (id) => this.travel(id),
        );
      } else if (input.pressed('map') && !this.overlay) {
        this.overlay = true;
        setInputBlocked(true);
        openMap(this.fl, this.x, this.y, this.gateOpen, () => {
          this.overlay = false;
          setInputBlocked(false);
        });
      }
      if (this.stop > 0) this.stop -= real;
      else if (!this.overlay) {
        const steps = Math.ceil(dt * 120);
        for (let i = 0; i < steps && !this.dead; i++) {
          const sub = dt / steps;
          this.stepHero(sub, i === 0);
          if (this.dead) break;
          this.stepRays(sub);
          this.machines.step(sub);
          if (this.dead) break;
          stepFoes(this, sub);
          if (this.dead) break;
          this.trial?.step(sub);
          this.boss?.step(sub);
          this.stepOrbs(sub);
        }
        if (!this.dead) {
          this.stepThings(dt);
          if (!this.overlay && !this.dead) this.stepTimer(ms);
        }
      }
      this.checkGate();
    }
    setDanger(!this.overlay && this.enemies.some((e) => e.hp && e.awake && Math.abs(e.x - this.x) < 295));
    this.showChain();
    this.pose();
    for (const r of this.rings) r.t += dt;
    this.rings = this.rings.filter((r) => r.t < 0.6);
    this.corpses = this.corpses.filter((c) => {
      c.t += dt;
      c.vy += 1300 * dt;
      c.img.x += c.vx * dt;
      c.img.y += c.vy * dt;
      c.img.rotation += c.spin * dt;
      if (c.t > 0.06) c.img.clearTint();
      c.img.setAlpha(Math.max(0, 1 - c.t / 0.55));
      if (c.t < 0.55) return true;
      c.img.destroy();
      return false;
    });
    const cam = this.cameras.main;
    this.backdrop(cam.scrollX, cam.scrollY);
    this.atmos.step(this.overlay ? 0 : dt, this.time.now / 1000);
    this.drawDynamic();
    hud(this.fl.title, this.vlan, this.energy, this.dashCd <= 0 || this.twinReady, Math.ceil(magnet));
    this.markVisited();
    input.endFrame();
  }
  stepTimer(ms: number): void {
    if (this.fl.id === 'lobby' || this.fl.parent === 'lobby') return;
    save.playMs += ms;
    if (save.settings.admin) return;
    sessionMs += ms;
    if (!warned && sessionMs > 8 * 60000) {
      warned = true;
      toast('המנורה מהבהבת... עוד כשתי דקות והחשמל יופסק. סיימו מה שאתם עושים.', 5000);
    }
    if (!this.nextLesson()) {
      sessionMs = 0;
      warned = false;
      return;
    }
    if (sessionMs > 10 * 60000 && !this.boss?.active && !this.rematch && !this.trial?.fighting) {
      sessionMs = 0;
      warned = false;
      this.dead = true;
      setInputBlocked(true);
      sfx.boom();
      toast('הפסקת חשמל! חוזרים ללובי. זה זמן לשיעור.', 3600);
      this.cameras.main.fadeOut(900, 0, 0, 0);
      this.time.delayedCall(1000, () => {
        save.checkpoint = { floor: 'lobby', x: 22, y: 16 };
        store();
        this.scene.restart({ floor: 'lobby', spawn: 'checkpoint' });
      });
    }
  }
  checkGate(): void {
    const o = this.gateIsOpen();
    if (o && !this.gateOpen && !this.boss?.dead && !this.fl.boss) {
      sfx.door();
      toast('השער נפתח!');
      this.cameras.main.shake(240, save.settings.calm ? 0 : 0.004);
    }
    this.gateOpen = o;
  }
  markVisited(): void {
    const k = this.fl.id + ':' + Math.floor(this.x / TILE / 6);
    if (!save.rooms[k]) save.rooms[k] = true;
  }

  // Keep the maximum displacement below one tile even on a slow frame.
  stepHero(dt: number, first: boolean): void {
    if (this.ride) {
      const r = this.ride;
      r.progress = Math.min(1, r.progress + dt / r.duration);
      const p = Phaser.Math.SmoothStep(r.progress, 0, 1);
      this.x = r.fromX + (r.toX - r.fromX) * p;
      this.y = r.fromY + (r.toY - r.fromY) * p;
      this.inv = 1;
      if (r.progress === 1) {
        this.ride = undefined;
        this.lastSafe = { x: this.x, y: this.y };
        this.burst(this.x + 11, this.y, 0x58ffff);
      }
      return;
    }
    this.comboTime = Math.max(0, this.comboTime - dt);
    if (!this.comboTime) this.combo = 0;
    this.recoil = Math.max(0, this.recoil - dt);
    magnet = Math.max(0, magnet - dt);
    const dir = this.sword.healing ? 0 : Number(input.held('right')) - Number(input.held('left'));
    if (dir && this.dashT <= 0 && !this.wallLock) this.face = dir;
    this.inv = Math.max(0, this.inv - dt);
    this.dashCd = Math.max(0, this.dashCd - dt);
    this.kick = Math.max(0, this.kick - dt);
    this.land = Math.max(0, this.land - dt);
    this.pulse = Math.max(0, this.pulse - dt);
    this.coyote = this.ground ? 0.105 : this.coyote - dt;
    this.buf = first && input.pressed('jump') ? 0.13 : this.buf - dt;
    if (first && input.pressed('dash') && (!this.dashCd || this.twinReady) && !this.dashT) {
      const repeat = this.dashCd > 0;
      this.twinReady = !repeat && !!save.abilities.twin;
      if (repeat) this.burst(this.x + 11, this.y + 14, 0xffc05e, 18);
      this.dashT = 0.155;
      this.wallLock = 0;
      this.dashCd = save.abilities.swift2 ? 0.24 : save.abilities.swift ? 0.34 : 0.53;
      this.dashDir = this.face;
      this.kick = this.trail = 0;
      this.jumpCut = false;
      sfx.dash();
      this.burst(this.x + 11, this.y + 14, 0x86ffff, 8);
    }
    this.wallLock = Math.max(0, this.wallLock - dt);
    this.wallGrace = Math.max(0, this.wallGrace - dt);
    if (this.ground || this.dashT > 0) {
      this.wallGrace = 0;
      this.wall = 0;
    } else if (!this.wallLock) {
      for (const side of [-1, 1]) {
        const tx = Math.floor((side < 0 ? this.x - 2 : this.x + HW + 2) / TILE);
        const ty = Math.floor((this.y + HH / 2) / TILE);
        if (this.at(tx, ty) === '#' && (this.at(tx, ty - 1) === '#' || this.at(tx, ty + 1) === '#')) {
          this.wall = side;
          this.wallGrace = 0.1;
          break;
        }
      }
    }
    const wasGround = this.ground;
    if (this.buf > 0 && this.wallGrace > 0 && this.coyote <= 0 && !this.kick && !this.dashT) {
      this.face = -this.wall;
      this.vx = this.face * 344;
      this.vy = -725;
      this.wallLock = 0.31;
      this.wallGrace = this.buf = 0;
      this.jumpCut = false;
      this.ground = false;
      this.burst(this.x + (this.wall > 0 ? HW : 0), this.y + 18, 0x7fffff, 10);
      sfx.wings();
    }

    if (this.buf > 0 && (this.coyote > 0 || this.airJump) && this.dashT < 0.08) {
      const second = this.coyote <= 0;
      this.dashT = 0;
      this.kick = 0;
      this.buf = this.coyote = 0;
      this.vy = second ? -630 : -JUMP;
      this.jumpCut = true;
      this.ground = false;
      if (second) {
        this.airJump = false;
        sfx.wings();
      } else sfx.jump();
      this.burst(this.x + 11, this.y + HH, second ? 0x74faff : 0xffdfaf, second ? 14 : 5);
    }
    if (this.dashT > 0) {
      this.vx = this.dashDir * DASH_V * Math.min(1, this.dashT / dt);
      this.vy = 0;
      this.trail -= dt;
      if (this.trail <= 0) {
        this.trail = 0.024;
        const ghost = this.add
          .image(this.x + 11, this.y + HH - 21, this.hero.texture.key)
          .setDisplaySize(80, 80)
          .setFlipX(this.face < 0)
          .setTint(this.aura() ?? 0x55eaff)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setDepth(4)
          .setAlpha(0.72);
        this.tweens.add({ targets: ghost, alpha: 0, duration: 205, onComplete: () => ghost.destroy() });
      }
    } else {
      const acc = this.ground ? (dir ? 3150 : 3800) : dir ? 2250 : 1750;
      if (this.kick <= 0 && !this.wallLock && !this.recoil) this.vx += Phaser.Math.Clamp(dir * RUN + this.wind - this.vx, -acc * dt, acc * dt);
      if (!input.held('jump') && this.jumpCut && this.vy < 0) {
        this.vy *= 0.54;
        this.jumpCut = false;
      }
      const gravity = this.vy > 90 ? 1.28 : Math.abs(this.vy) < 90 && input.held('jump') ? 0.67 : 1;
      this.vy = Math.min(this.wallGrace > 0 && dir === this.wall ? 112 : 865, this.vy + GRAV * gravity * dt);
    }
    if (!this.ground && this.at(Math.floor((this.x + 11) / TILE), Math.floor((this.y + 15) / TILE)) === 'W') {
      this.vy = -385;
      this.jumpCut = false;
    }
    const nx = this.x + this.vx * dt;
    if (this.hits(nx, this.y, HW, HH)) {
      this.x = this.vx > 0 ? Math.floor((nx + HW) / TILE) * TILE - HW : Math.ceil(nx / TILE) * TILE;
      this.vx = 0;
      this.dashT = 0;
    } else this.x = nx;
    const ny = this.y + this.vy * dt;
    this.ground = false;
    const plank = this.vy >= 0 ? this.machines.under(this.x, HW, this.y + HH, ny + HH) : null;
    this.machines.riding = null;
    if (plank && !this.hits(this.x, plank.y - HH, HW, HH)) {
      if (!wasGround && this.vy > 300) {
        this.land = 0.115;
        for (const side of [-1, 1, -1, 1]) this.atmos.spark(this.x + 11, this.y + HH - 2, side * (70 + Math.random() * 130), -30 - Math.random() * 40, 0xcfe2ff, 0.34, 1.6);
        sfx.land();
      }
      this.y = plank.y - HH;
      this.vy = 0;
      this.ground = true;
      this.machines.riding = plank.m;
    } else if (this.vy < 0 && this.slipCorner(ny)) this.y = ny;
    else if (this.hits(this.x, ny, HW, HH)) {
      this.ground = this.vy >= 0;
      this.y = this.ground ? Math.floor((ny + HH) / TILE) * TILE - HH : Math.ceil(ny / TILE) * TILE;
      if (this.ground && !wasGround && this.vy > 300) {
        this.land = 0.115;
        for (const side of [-1, 1, -1, 1]) this.atmos.spark(this.x + 11, this.y + HH - 2, side * (70 + Math.random() * 130), -30 - Math.random() * 40, 0xcfe2ff, 0.34, 1.6);
        this.burst(this.x + 11, this.y + HH, 0xb3dfff, 6);
        sfx.land();
      }
      this.vy = 0;
    } else this.y = ny;
    if (!this.vy && !this.ground && this.hits(this.x, this.y + 0.2, HW, HH)) this.ground = true;
    if (this.ground) {
      this.airJump = !!save.abilities.wings;
      this.safeT = this.machines.riding ? 0 : this.safeT + dt;
      if (this.safeT > 0.22 && !this.hazardNear() && this.hits(this.x + 6, this.y + HH, HW - 12, 2))
        this.lastSafe = { x: this.x, y: this.y };
    } else this.safeT = 0;
    const feet = this.y + HH;
    const spike =
      feet % TILE > 14 &&
      [4, HW - 4].some((dx) => this.at(Math.floor((this.x + dx) / TILE), Math.floor(feet / TILE)) === '^');
    if (feet > this.fl.rows.length * TILE + 50 || (spike && !this.dashT)) {
      if (this.chute) {
        this.chute = false;
        this.inv = 1.1;
        toast('המצנח נפתח! הפעם בלי פגיעה.', 1800);
      } else this.hurt();
      this.x = this.lastSafe.x;
      this.y = this.lastSafe.y;
      this.wallLock = this.wallGrace = this.kick = this.vx = this.vy = this.dashT = 0;
      return;
    }
    this.sword.step(dt, first);
    if (this.dashT > 0) {
      this.dashT = Math.max(0, this.dashT - dt);
      if (!this.dashT) this.vx = this.dashDir * RUN;
    }
    this.runTime += dt * (Math.abs(this.vx) > 5 ? 15 : 4);
    // Dust under running feet.
    if (this.ground && Math.abs(this.vx) > 150 && Math.floor(this.runTime / 4) !== this.stepped) {
      this.stepped = Math.floor(this.runTime / 4);
      for (let i = 0; i < 3; i++)
        this.atmos.spark(this.x + 11, this.y + HH - 2, -this.vx * (0.1 + Math.random() * 0.24), -20 - Math.random() * 60, 0xbfd6ff, 0.3, 1.2, true);
    }
  }
  /** A head that only grazes a ledge slides past it instead of stopping the jump. */
  slipCorner(ny: number): boolean {
    if (!this.hits(this.x, ny, HW, HH)) return false;
    for (let d = 1; d <= 9; d++)
      for (const side of [d, -d])
        if (!this.hits(this.x + side, ny, HW, HH) && !this.hits(this.x + side, this.y, HW, HH)) {
          this.x += side;
          return true;
        }
    return false;
  }
  /** Colour of the lamp and the dash trail, bought in the workshop. */
  aura(): number | undefined {
    const a = save.abilities;
    if (a.aura3) return Phaser.Display.Color.HSVToRGB((this.time.now / 2600) % 1, 0.62, 1).color as number;
    return a.aura2 ? 0xc48bff : a.aura ? 0xffd05c : undefined;
  }
  pose(): void {
    const moving = Math.abs(this.vx) > 5;
    const frame = this.ground ? (moving ? Math.floor(this.runTime) % 8 : 0) : this.vy < 0 ? 8 : 9;
    const x = this.x + 11,
      y = this.y + HH - 21;
    const bob = this.ground ? Math.sin(this.runTime * (moving ? Math.PI / 2 : 1)) * (moving ? 1.6 : 0.8) : 0;
    const squash = this.land * 1.1 + (this.dashT ? 0.17 : 0);
    this.hero
      .setTexture((this.vlan === 1 ? '' : 'v' + this.vlan) + 'courier' + frame)
      .setPosition(x, y + bob + 20 * squash)
      .setFlipX(this.face < 0)
      .setDisplaySize(80 * (1 + squash), 80 * (1 - squash))
      .setRotation(this.vx * 0.00028 + (this.sword.show > 0 ? this.face * (this.sword.way === 'side' ? 0.16 : this.sword.way === 'up' ? -0.22 : 0.3) * (this.sword.show / 0.17) : 0))
      .setAlpha(this.inv > 0 && Math.floor(this.inv * 12) % 2 ? 0.43 : 1);
    this.badge.setPosition(x - 5 * this.face, y + 2 + bob + 20 * squash).setAlpha(this.hero.alpha);
    this.glow
      .setPosition(x + this.face * 15, y + 10)
      .setScale(this.energy === 3 ? 1.24 : 0.78)
      .setTint(this.aura() ?? 0xffffff)
      .setAlpha(0.34 + this.energy * 0.08 + Math.sin(this.time.now * 0.006) * 0.04);
  }
  hazardNear(): boolean {
    const tx = Math.floor((this.x + 11) / TILE),
      ty = Math.floor((this.y + HH - 1) / TILE);
    for (let d = -1; d <= 1; d++) if (this.at(tx + d, ty) === '^') return true;
    return false;
  }
  charge(n: number): void {
    if (this.energy === 3) return;
    this.energy = Math.min(3, this.energy + n);
    if (this.energy === 3) {
      sfx.ready();
      this.burst(this.x + 11, this.y + 14, 0xffd167, 9);
      if (!save.seenTips.charge) {
        save.seenTips.charge = true;
        store();
        toast('הפנס מלא! ' + this.focusKey + ' משחרר גל אור. בהחזקה, בעמידה, הוא מרפא לב.', 4600);
      }
    }
  }
  clearPath(x: number, y: number, px: number, py: number): boolean {
    const n = Math.ceil(Math.hypot(px - x, py - y) / 10);
    for (let i = 1; i < n; i++) if (this.hits(x + ((px - x) * i) / n, y + ((py - y) * i) / n, 1, 1)) return false;
    return true;
  }
  chain(): void {
    this.combo++;
    this.comboTime = save.abilities.tempo ? 4 : 2.6;
    if (this.combo > (save.best.combo ?? 0)) save.best.combo = this.combo;
    if (this.combo % 3 === 0) {
      save.coins += 3;
      this.dashCd = 0;
      if (save.abilities.tempo) save.hp = Math.min(save.maxHp, save.hp + 1);
      sfx.ready();
      this.burst(this.x + 11, this.y + 15, 0xffd772, 14);
    }
    store();
  }
  showChain(): void {
    const ui = document.getElementById('combo')!;
    ui.classList.toggle('hide', this.combo < 2 || this.dead || this.overlay);
    if (this.combo < 2) return;
    const text = this.combo + '× קומבו' + (this.combo % 3 === 0 ? ' · 3+ ביטים' : '');
    const label = ui.querySelector('b')!;
    if (label.textContent !== text) label.textContent = text;
    ui.querySelector('i')!.style.transform = 'scaleX(' + this.comboTime / (save.abilities.tempo ? 4 : 2.6) + ')';
  }
  /** A reflected orb. Bought with the mirror chip. */
  reflect(x: number, y: number, vx: number, vy: number, vlan: number): void {
    const a = Math.atan2(vy, vx);
    const img = this.add.image(x, y, 'ray').setOrigin(0.5, 0.18).setRotation(a + Math.PI / 2).setDepth(6);
    this.rays.push({ x, y, vx: Math.cos(a) * 620, vy: Math.sin(a) * 620, img, vlan: vlan === 1 ? this.vlan : vlan, life: 2 });
  }
  stepRays(dt: number): void {
    this.rays = this.rays.filter((r) => {
      r.x += r.vx * dt;
      r.y += r.vy * dt;
      r.life -= dt;
      const { x, y } = r;
      const end = () => {
        r.img.destroy();
        this.burst(x, y, 0x73ffff, 5);
        return false;
      };
      if (r.life <= 0 || this.hits(x - 2, y - 2, 4, 4)) return end();
      for (const e of this.enemies)
        if (e.hp && Math.abs(x - e.x - e.w / 2) < e.w / 2 + 7 && Math.abs(y - e.y - e.h / 2) < e.h / 2 + 7) {
          strikeFoe(this, e, r.vlan, 1, 'ray');
          return end();
        }
      if (this.boss?.active && this.boss.strike({ x: x - 8, y: y - 8, w: 16, h: 16 }, null, this.vlan, 1) !== 'miss') return end();
      r.img.setPosition(x, y);
      return true;
    });
  }
  stepOrbs(dt: number): void {
    for (const o of this.orbs) {
      o.life -= dt;
      o.x += o.vx * dt;
      o.y += o.vy * dt;
      o.img.setPosition(o.x, o.y);
      if (Math.abs(o.x - (this.x + HW / 2)) < 16 && Math.abs(o.y - (this.y + HH / 2)) < 20) {
        if (o.life <= 0) {
          o.img.destroy();
          continue;
        }
        if (o.vlan === this.vlan && o.vlan !== 1) {
          this.charge(1);
          o.life = 0;
          sfx.bit();
        } else {
          this.hurt(1, o.vx > 0 ? 1 : -1);
          o.life = 0;
          this.burst(o.x, o.y, vlanById(o.vlan).color, 6);
        }
      }
      if (this.isSolid(Math.floor(o.x / TILE), Math.floor(o.y / TILE))) o.life = 0;
      if (o.life <= 0) o.img.destroy();
    }
    this.orbs = this.orbs.filter((o) => o.life > 0);
  }
  stepThings(dt: number): void {
    const cx = this.x + HW / 2,
      cy = this.y + HH / 2;
    let near: Thing | null = null,
      nd = 1e9;
    for (const t of this.things) {
      if (t.got || !t.img || !t.img.visible) continue;
      const img = t.img;
      const px = img.x,
        py = img.y;
      const d = Math.hypot(px - cx, py - cy);
      if (t.vy !== undefined) this.fallBit(t, dt);
      if (t.ch === 'j' || t.ch === '*') continue;
      if (t.ch === 'J' || t.ch === 'Y') {
        if (d < 34) {
          t.got = true;
          img.destroy();
          this.burst(px, py, 0xff8a9a, 22);
          sfx.card();
          if (t.ch === 'J') {
            addMagnet(45);
            toast('מגנט! הביטים נמשכים אליכם למשך 45 שניות.', 2600);
          } else {
            save.rooms.thorns = true;
            save.maxHp++;
            save.hp = save.maxHp;
            store();
            hudRefresh();
            toast('לב הקוצים! נוסף לכם לב קבוע.', 4200);
          }
        }
        continue;
      }
      if (t.ch === 'R' || t.ch === 'I') {
        if (d < 36) {
          t.got = true;
          img.destroy();
          if (t.ch === 'I') readLetter(this.fl.id);
          else {
            this.explore.collect();
            this.shield = !!save.abilities.aegis;
          }
          this.burst(px, py, 0xef9fff, 24);
        }
        continue;
      }
      if (t.ch === 'G') {
        if (d < 40) {
          t.got = true;
          img.destroy();
          takeChip(this);
          this.burst(px, py, 0xffe07a, 30);
          hudRefresh();
        }
        continue;
      }
      if (t.ch === 'V') {
        if (d < 34) {
          t.got = true;
          img.destroy();
          save.hp = Math.min(save.maxHp, save.hp + 1);
          this.burst(px, py, 0xff7fa5, 14);
          sfx.card();
          hudRefresh();
        } else if (d < 150) img.setPosition(px + (cx - px) * 0.1, py + (cy - py) * 0.1);
        continue;
      }
      if (t.ch === 'o' && magnet > 0 && d < 230 && (t.age ?? 1) > 0.35 && this.clearPath(cx, cy, px, py)) {
        this.tweens.killTweensOf(img);
        const k = 1 - Math.exp(-13 * dt);
        img.x += (cx - px) * k;
        img.y += (cy - py) * k;
        if (t.vy !== undefined) t.vx = t.vy = 0;
      }
      if (t.ch === 'o' && d < 29 && (t.age ?? 1) > 0.18) {
        t.got = true;
        img.destroy();
        save.coins++;
        this.charge(1);
        this.burst(px, py, 0xffd56a, 4);
        if (t.tx >= 0) save.paid[this.fl.id + ':o:' + t.tx + ':' + t.ty] = true;
        store();
        sfx.coin();
        hudRefresh();
      } else if (t.ch === 'K' && d < 30) {
        t.got = true;
        img.destroy();
        const key = this.fl.id + ':K:' + t.tx;
        save.cards.push(key);
        const [power, description] = relics[this.fl.id];
        save.abilities[power] = true;
        if (power === 'sunrise') {
          save.maxHp++;
          save.hp = save.maxHp;
        }
        if (power === 'wings') this.airJump = true;
        store();
        sfx.card();
        toast(description, 5000);
        this.burst(px, py, 0xffd23d, 16);
      } else if (!'oKVGJYj*'.includes(t.ch) && d < 46 && Math.abs(py - cy) < 50 && d < nd) {
        near = t;
        nd = d;
      }
    }
    const star = this.explore.stars.find(
      (s) => !save.rooms[s.key] && Math.abs(cx - s.x) < 26 && cy > s.y && cy - s.y < 260 && this.clearPath(cx, cy, s.x, s.y),
    );
    const act = input.pressed('use') || (this.ground && input.pressed('down'));
    if (star && near?.ch === 'T' && !act) near = null;
    if (this.ride) {
      hint(null);
      return;
    }
    if (near) {
      const label: Record<string, string> = {
        O: stationLabel(this.fl, near.tx, near.ty),
        '!': 'שחזור פורט',
        H: 'הסדנה של קשת',
        $: 'היכל השומרים',
        P: this.fl.parent ? 'חזרה לקומה' : (FLOORS[PASSAGES[this.fl.id]]?.title ?? 'מעבר'),
        S: 'שמירה ומנוחה',
        L: 'טרמינל שיעורים',
        N: 'לדבר',
        T: 'לקרוא',
        U: 'למעלה',
        X:
          this.fl.id === 'f7'
            ? 'הדלקת המשואה'
            : this.fl.id === 'f8'
              ? 'איחוד הרשת'
              : this.fl.chapter
                ? 'לפרק הבא'
                : 'למטה',
      };
      const v = vlanOfSocket(near.ch);
      const text = v ? 'פורט VLAN ' + v.id : label[near.ch];
      const cam = this.cameras.main,
        canvas = this.game.canvas.getBoundingClientRect(),
        k = canvas.width / 960,
        im = near.img!;
      hint(
        (document.getElementById('btns')!.classList.contains('hide') ? keyName('use') : 'שימוש') + ' · ' + text,
        canvas.left + (im.x - cam.scrollX) * k,
        canvas.top + (im.y - cam.scrollY - 40) * k,
      );
      if (act) this.doUse(near);
    } else {
      if (star) {
        const canvas = this.game.canvas.getBoundingClientRect(),
          k = canvas.width / 960;
        hint(
          document.getElementById('btns')!.classList.contains('hide')
            ? 'קפצו · ' + keyName('up') + ' + ' + keyName('ping')
            : 'קפצו · חרב ↑',
          canvas.left + (star.x - this.cameras.main.scrollX) * k,
          canvas.top + (cy - this.cameras.main.scrollY - 52) * k,
        );
      } else hint(null);
    }
  }
  fallBit(t: Thing, dt: number): void {
    const img = t.img!;
    t.age = (t.age ?? 0) + dt;
    t.vy = Math.min(700, t.vy! + 1250 * dt);
    const nx = img.x + t.vx! * dt,
      ny = img.y + t.vy * dt;
    if (this.hits(nx - 7, img.y - 7, 14, 14)) t.vx! *= -0.5;
    else img.x = nx;
    if (this.hits(img.x - 7, ny - 7, 14, 16)) {
      t.vy = t.vy > 90 ? -t.vy * 0.42 : 0;
      t.vx! *= 0.72;
    } else img.y = ny;
    // Bits that fall into a pit come back to the ledge you stood on.
    if (img.y > this.fl.rows.length * TILE + 20) {
      img.setPosition(this.lastSafe.x + 11, this.lastSafe.y - 30);
      t.vx = t.vy = 0;
    }
  }
  drawDynamic(): void {
    const g = this.dynG,
      cam = this.cameras.main,
      f = this.fl;
    g.clear();
    const x0 = Math.max(0, Math.floor(cam.scrollX / TILE) - 1),
      x1 = Math.min(f.w - 1, x0 + 32);
    const t = this.time.now / 1000;
    for (let ty = 0; ty < f.rows.length; ty++)
      for (let tx = x0; tx <= x1; tx++) {
        const c = f.rows[ty][tx],
          x = tx * TILE,
          y = ty * TILE;
        if (c >= 'a' && c <= 'd') {
          const v = vlanOfDoor(c)!,
            ok = canPass(this.vlan, v.id);
          g.fillStyle(0x04091d, ok ? 0.09 : 0.76).fillRect(x, y, TILE, TILE);
          g.fillStyle(v.color, ok ? 0.05 : 0.23).fillRect(x + 2, y, 28, 32);
          for (const offset of [1, 28]) g.fillStyle(v.color, ok ? 0.35 : 1).fillRect(x + offset, y, 3, 32);
          if (!ok) {
            const u = y + ((t * 38) % 32);
            g.lineStyle(2, v.color, 0.55)
              .lineBetween(x + 4, u, x + 16, u - 7)
              .lineBetween(x + 16, u - 7, x + 28, u);
          }
        } else if ((c === 'g' && !this.gateOpen) || (c === 'y' && this.isSolid(tx, ty))) {
          g.fillStyle(0xffffff, 0.12).fillRect(x, y, TILE, TILE);
          g.fillStyle(0xff5d6c, 0.7 + 0.2 * Math.sin(t * 4 + ty)).fillRect(x + 11, y, 10, TILE);
        }
      }
    this.machines.draw(g);
    drawFoes(this, g, t);
    for (const card of this.things) {
      if (card.ch !== 'K' || card.got || !card.img) continue;
      const { x, y } = card.img;
      g.fillStyle(0xffdf66, 0.13).fillCircle(x, y, 34);
      for (let i = 0; i < 4; i++) {
        const a = t * 1.6 + (i * Math.PI) / 2;
        g.lineStyle(2, 0xffdf72, 0.9)
          .beginPath()
          .arc(x, y, 27, a, a + 0.82)
          .strokePath();
        g.fillStyle(0xffffdd).fillCircle(x + 32 * Math.cos(a), y + 32 * Math.sin(a), 2);
      }
    }
    drawMechanisms(g, f, t, x0, x1);
    if (this.ride) g.lineStyle(3, 0x85ffff, 0.9).strokeCircle(this.x + 11, this.y + 10, 33);
    this.explore.draw(g, t);
    const pg = this.pingG;
    pg.clear();
    if (this.shield) {
      pg.lineStyle(1.8, 0x8fffea, 0.72).strokeCircle(this.x + 11, this.y + 11, 29 + 2 * Math.sin(t * 3));
    }
    if (this.wallGrace > 0 && this.vy > 0) {
      const wx = this.wall > 0 ? this.x + HW : this.x;
      for (let i = 0; i < 4; i++)
        pg.fillStyle(0x8effff, 0.86 - i * 0.15).fillCircle(wx, this.y + 23 - ((t * 80 + i * 7) % 28), 2);
    }
    const x = this.x + 11,
      y = this.y + 14,
      col = this.aura() ?? (this.vlan === 1 ? 0x64f6ff : vlanById(this.vlan).color);
      if (this.vlan !== 1) {
      const v = vlanById(this.vlan);
      const lx = x + this.face * 15,
        ly = this.hero.y + 11;
      pg.fillStyle(v.color, 0.18).fillCircle(lx, ly, 12).fillStyle(v.color, 0.9).fillCircle(lx, ly, 4);
      pg.lineStyle(2, v.color, 0.78).strokeCircle(lx, ly, 7 + Math.sin(t * 5));
    }
    if (this.energy === 3) {
      for (let i = 0; i < 3; i++) {
        const a = i * 2.094 + t * 3;
        pg.fillStyle(0xffec92, 0.95).fillCircle(x + Math.cos(a) * 27, y + Math.sin(a) * 20, 2);
      }
    }
    if (this.dashT > 0) {
      const size = Math.min(122, 12 + (0.155 - this.dashT) * DASH_V);
      for (let i = 0; i < 9; i++) {
        const v = Math.sin(i * 4 + t * 18) * 21;
        pg.fillStyle(i % 2 ? 0xe4ffff : col, 0.58).fillTriangle(
          x,
          y + v - 2,
          x,
          y + v + 2,
          x - this.dashDir * size * (1 + i * 0.045),
          y + v * 1.4,
        );
      }
      pg.lineStyle(3, col, 0.85).strokeEllipse(x + this.dashDir * 16, y, 22, 54);
    }
    if (this.pulse > 0) {
      const p = this.pulse / 0.38,
        r = this.pulseR * (1 - p * p * p);
      pg.fillStyle(0xffcd6c, 0.16 * p).fillCircle(this.pulseX, this.pulseY, r);
      pg.lineStyle(7, 0xffd064, p).strokeCircle(this.pulseX, this.pulseY, r);
      pg.lineStyle(2, 0xfff5cd, p).strokeCircle(this.pulseX, this.pulseY, r - 3 > 0 ? r - 3 : 0);
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6 + p * 0.5;
        pg.lineStyle(3, 0xfffbce, p)
          .beginPath()
          .arc(this.pulseX, this.pulseY, r * 0.83, a, a + 0.29)
          .strokePath();
      }
    }
    this.sword.draw(col);
    if (this.sword.healing) {
      const k = Math.min(1, this.sword.hold / 0.9);
      pg.fillStyle(0xffe9a8, 0.16 + 0.2 * k).fillCircle(x, y, 40 - 14 * k);
      pg.lineStyle(3, 0xfff6d0, 0.9).beginPath().arc(x, y, 34, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2).strokePath();
    }
    for (const r of this.rings) {
      if (r.t < 0) continue;
      const p = r.t / 0.6;
      pg.lineStyle(9 * (1 - p) + 1, r.color, 1 - p).strokeCircle(r.x, r.y, 24 + 330 * (1 - (1 - p) ** 2));
    }
  }
}
