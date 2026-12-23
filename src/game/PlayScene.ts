import Phaser from 'phaser';
import { Exploration, passageOpen, readLetter } from './exploration';
import { openWorkshop } from './workshop';
import { drawMechanisms, repairKey, faultFor, linkAt, revealed, reveal, stationLabel } from './campaign';
import { FLOORS, PASSAGES, TILE, type Floor, type Move } from '../data/floors';
import { type Enemy, isFoe, spawnFoe, stepFoes, strikeFoe, wakeFoes, drawFoes } from './foes';
import { Machines } from './machines';
import { bossMax, special, startMove, stepMove, drawMove } from './bosses';
import { TrialRun, takeChip } from './trial';
import { plantProps, propFiles } from './props';
import { vlanById, vlanOfDoor, vlanOfSocket, canPass } from '../data/vlans';
import { save, store, lessonDone, lessonOpen, payOnce } from './save';
import { input, setInputBlocked, keyName } from './input';
import { sfx, setMood, setDanger } from '../sfx';
import { toast, say, hint, hud, hudRefresh, showHud } from './ui';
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
interface Thing {
  ch: string;
  tx: number;
  ty: number;
  img?: Phaser.GameObjects.Image;
  got?: boolean;
}
interface Ray {
  x: number;
  y: number;
  vx: number;
  vy: number;
  vlan: number;
  img: Phaser.GameObjects.Image;
  /** Seconds left. Forward bolts are short, upward rays fly until they hit. */
  life: number;
  bolt: boolean;
  /** The fault a piercing ray already went through. */
  past?: Enemy;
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
export interface Boss {
  x: number;
  y: number;
  hp: number;
  max: number;
  vlan: number;
  t: number;
  phase: number;
  tele: number;
  atk: number;
  img: Phaser.GameObjects.Image;
  glyph: Phaser.GameObjects.Text;
  active: boolean;
  flash: number;
  clink: number;
  dead: boolean;
  baseX: number;
  /** Counts attacks. Odd turns are special moves. */
  turn: number;
  move: Move | null;
  mt: number;
  done: number;
  side: number;
  aimX: number;
  strikes: { x: number; t: number }[];
  /** Short cover after each hit, so timing matters more than button speed. */
  guard: number;
}

let sessionMs = 0,
  warned = false;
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
  f4: ['focus', 'מיקוד ✦ קצב הירי גדל.'],
  f5: ['armor', 'מעטפת נחושת ✦ זמן החסינות אחרי פגיעה התארך.'],
  f6: ['reach', 'תהודה ✦ טווח הפינג גדל.'],
  f7: ['sunrise', 'לב השחר ✦ לב קבוע נוסף.'],
  f2: ['bloom', 'פריחת אור ❀ גל פינג טעון מחזיר גם לב אחד.'],
};
const SIGNS: Record<string, string> = {
  lobby: 'חפשו כוכב זהוב מעליכם. עמדו מתחתיו וירו למעלה: החזיקו חץ למעלה ולחצו ירי.',
  f1: 'השלט: "אזור Broadcast אחד. כל פינג נשמע בכל הקומה. הטרמינל בקצה."',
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
  echoT = 0;
  risen = false;
  chute = false;
  rays: Ray[] = [];
  rayCd = 0;
  wall = 0;
  wallGrace = 0;
  wallLock = 0;
  combo = 0;
  comboTime = 0;
  ride?: { fromX: number; fromY: number; toX: number; toY: number; progress: number; duration: number };
  shield = false;
  boss: Boss | null = null;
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
  pingT = 0;
  pingCd = 0;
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
  strikeDir = 1;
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
  initSpawn: 'above' | 'below' | 'passage' | 'checkpoint' = 'checkpoint';
  constructor() {
    super('play');
  }

  init(d: { floor?: string; spawn?: 'above' | 'below' | 'passage' | 'checkpoint' }): void {
    this.fl = FLOORS[d.floor ?? save.checkpoint.floor] ?? FLOORS.lobby;
    this.initSpawn = d.spawn ?? 'checkpoint';
  }

  preload(): void {
    const url = (key: string) => import.meta.env.BASE_URL + 'sprites/' + key + '.png';
    for (const key of [...propFiles(this.fl.mood), 'car', 'press', 'heart', 'flood'])
      if (!this.textures.exists(key)) this.load.image(key, url(key));
    const boss = this.fl.chapter?.boss;
    if (boss && !this.textures.exists(boss))
      this.load.image(boss, import.meta.env.BASE_URL + 'sprites/' + boss + '.png');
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
      ['keeper', 1],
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
    this.echoT = 0;
    this.risen = false;
    this.chute = !!save.abilities.parachute;
    this.rays = [];
    this.wall = this.wallGrace = this.wallLock = this.combo = this.comboTime = this.rayCd = 0;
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
    this.coyote = this.buf = this.dashT = this.dashCd = this.inv = this.pingCd = this.pingT = this.pulse = 0;
    this.land = this.kick = this.safeT = this.hitCount = 0;
    this.energy = save.abilities.battery ? 3 : this.initSpawn === 'checkpoint' ? 0 : this.energy;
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
            : `${keyName('left')} ${keyName('right')} לריצה • ${keyName('jump')} לקפיצה • ${keyName('use')} לשימוש • ${keyName('ping')} לפינג • ${keyName('dash')} לדאש • ${keyName('shoot')} לירי, עם ${keyName('up')} יורים למעלה`,
          6000,
        ),
      );
    } else if (!save.seenTips[f.id] && f.id !== 'lobby') {
      save.seenTips[f.id] = true;
      store();
      say(
        'קשת',
        f.id === 'f1'
          ? 'היזהרו. ברשת שטוחה, פינג אחד יעיר את כל התקלות בחדר. חפשו את הטרמינל בקצה הקומה.'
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
        } else if (c === 'Z') this.makeBoss(cx, cy);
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
  makeBoss(cx: number, cy: number): void {
    const room = this.fl.boss!;
    if (save.defeated[room.id]) return;
    const img = this.add
      .image(cx, cy, room.id === 'colorManager' ? 'keeper' : room.id)
      .setDepth(4)
      .setDisplaySize(164, 164);
    const glyph = this.add
      .text(cx, cy + 24, '●', { fontFamily: 'Arial', fontSize: '31px', color: '#3ddc84', fontStyle: 'bold' })
      .setOrigin(0.5)
      .setDepth(5)
      .setVisible(room.shield);
    const max = bossMax(room);
    this.boss = {
      x: cx,
      y: cy,
      hp: max,
      max,
      vlan: 10,
      t: 0,
      phase: 0,
      tele: 0,
      atk: save.settings.calm ? 2.6 : 1.65,
      img,
      glyph,
      active: false,
      flash: 0,
      clink: 0,
      dead: false,
      baseX: cx,
      turn: 0,
      move: null,
      mt: 0,
      done: 0,
      side: 1,
      aimX: cx,
      strikes: [],
      guard: 0,
    };
  }
  // Each volley is described once so the warning paths and the live projectiles agree.
  volley(b: Boss) {
    const chapter = this.fl.chapter;
    const room = this.fl.boss!;
    const pattern = chapter?.num === 7 ? [3, 4, 6][b.phase] : room.pattern;
    const speed = (save.settings.calm ? 116 : 176) + b.phase * 20;
    const aim = Math.atan2(this.y + 15 - b.y, this.x + 11 - b.x);
    const shots: { x: number; y: number; vx: number; vy: number; id: number }[] = [];
    const add = (x: number, y: number, a: number, k = 1) => {
      const id = [10, 20, 30][(shots.length + b.phase + 1) % 3];
      shots.push({ x, y, vx: Math.cos(a) * speed * k, vy: Math.sin(a) * speed * k, id });
    };
    const deck = room.deck * TILE;
    if (pattern === 1) {
      // The flat flood repeats itself in every direction.
      const n = 7 + b.phase * 2;
      for (let i = 0; i < n; i++) add(b.x, b.y, (i * 2 * Math.PI) / n + b.phase * 0.2 + Math.PI / 2, 0.92);
    } else if (pattern === 3) {
      for (let i = -1 - b.phase; i <= 1 + b.phase; i++) add(b.x + i * 58, b.y, Math.PI / 2, 1.26);
    } else if (pattern === 4) {
      const n = 8 + b.phase * 3;
      for (let i = 0; i < n; i++) add(b.x, b.y, aim + (i * 2 * Math.PI) / n);
    } else if (pattern === 5) {
      for (const side of [-1, 1]) {
        add(b.x, deck - 16, side > 0 ? 0 : Math.PI, 1.32);
        if (b.phase > 0) add(b.x, deck - 48, side > 0 ? 0 : Math.PI);
      }
      if (b.phase === 2) add(b.x, b.y, aim);
    } else if (pattern === 6) {
      for (let i = -3; i <= 3; i++) add(this.x + 11 + i * 87, deck - 315, Math.PI / 2, 0.9 + i * 0.057);
    } else {
      for (let i = -1 - b.phase; i <= 1 + b.phase; i++) add(b.x, b.y, aim + i * 0.36);
    }
    return shots;
  }
  updateBoss(dt: number): void {
    const b = this.boss;
    if (!b || b.dead) return;
    const ch = this.fl.chapter,
      room = this.fl.boss!,
      colorShield = room.shield;
    const deck = room.deck * TILE;
    if (this.x < (room.arena + (ch ? 2 : 0)) * TILE || Math.abs(this.y - deck) > 490) {
      if (b.active) {
        b.active = false;
        this.bossBar.classList.add('hide');
        setMood(this.fl.mood);
        this.orbs.forEach((o) => o.img.destroy());
        this.orbs = [];
        b.move = null;
        b.strikes = [];
      }
      return;
    }
    if (!b.active) {
      b.active = true;
      this.bossBar.classList.remove('hide');
      setMood('boss');
      if (room.id !== 'colorManager')
        toast(
          room.name +
            ' · ' +
            (colorShield ? 'התאימו צבע למגן' : ch?.num === 6 ? 'עמדו מתחת לענן וירו למעלה' : 'התחמקו מהמתקפה המסומנת'),
          2600,
        );
      else toast('״קשת ציוותה עליי לשמור על הצבעים. מי שלח אותך?״', 3200);
    }
    const calm = save.settings.calm,
      v = vlanById(b.vlan);
    b.t += dt;
    const moving = stepMove(this, b, room, dt);
    if (!moving) b.atk -= dt;
    b.tele = Math.max(0, b.tele - dt);
    b.flash = Math.max(0, b.flash - dt);
    b.guard = Math.max(0, b.guard - dt);
    b.clink = Math.max(0, b.clink - dt);
    const windup = !moving && b.atk < 0.72;
    const cx = this.x + 11;
    const side = this.x < b.baseX ? 1 : -1;
    const offset =
      ch?.num === 3
        ? Math.sin(b.t * 1.55) * 142
        : ch?.num === 6
          ? Math.sin(b.t * 2) * 28
          : ch?.num === 4
            ? Math.cos(b.t * 1.45) * 127
            : side * (ch?.num === 5 ? 82 : 90);
    const target = Phaser.Math.Clamp(
      cx + offset,
      (room.arena + 3) * TILE,
      (room.end - 1) * TILE,
    );
    const hover = ch?.num === 6 ? 218 : ch?.num === 5 ? 79 : 128;
    const reach = deck - (b.tele > 0 ? 259 : windup ? 206 : hover) + Math.sin(b.t * 2.1) * 20;
    if (!moving) {
      b.x += Phaser.Math.Clamp((target - b.x) * (ch ? 4 : 2.6), -250, 250) * dt;
      b.y += (reach - b.y) * dt * 3.6;
    }
    b.img.rotation = room.id === 'flood' ? b.t * 0.7 : ch ? Math.sin(b.t * 2) * 0.08 : 0;
    if (b.move === 'dash' && b.mt > 0.95) b.img.rotation = -b.side * 0.35;
    if (b.atk <= 0) {
      b.atk = (1.95 - b.phase * 0.28) * (calm ? 1.5 : 1);
      if (special(b)) startMove(this, b, room);
      else for (const shot of this.volley(b)) {
        const img = this.add.image(shot.x, shot.y, 'orb' + shot.id).setDepth(5);
        this.orbs.push({ ...shot, vlan: shot.id, life: 5, img });
      }
      b.turn++;
      sfx.volley();
    }
    const size = b.flash > 0 ? 180 : 164;
    b.img
      .setPosition(b.x, b.y)
      .setDisplaySize(size, size)
      .setAlpha(b.tele > 0 ? 0.64 : 1);
    b.glyph
      .setPosition(b.x, b.y + size * 0.144)
      .setText(v.shape)
      .setColor(v.css);
    const bar = this.bossBar.querySelector('i')!;
    bar.style.width = (100 * b.hp) / b.max + '%';
    bar.style.backgroundColor = v.css;
    const label = this.bossBar.querySelector('span')!;
    const moveTip = { slam: 'נחיתה! זוזו וקפצו', dash: 'הסתערות! קפצו או דאש', spiral: 'ספירלה!', strikes: 'ברקים! אל תעצרו', summon: 'קורא לתגבורת' };
    const tip = b.move
      ? moveTip[b.move]
      : windup
      ? 'מתקפה בדרך!'
      : !colorShield
        ? ch?.num === 6
          ? 'ירי למעלה ↑'
          : 'פינג או ירי למעלה'
        : this.vlan === b.vlan
          ? 'קפצו ותקפו בפינג'
          : 'עברו לפורט ' + v.id;
    const msg =
      room.name +
      ' · ' +
      (b.phase + 1) +
      '/3 · ' +
      (colorShield ? v.shape + ' VLAN ' + v.id + ' · ' : '') +
      tip;
    if (label.textContent !== msg) label.textContent = msg;
  }
  killBoss(): void {
    const b = this.boss!;
    b.dead = true;
    sfx.boom();
    this.cameras.main.shake(350, save.settings.calm ? 0 : 0.006);
    this.burst(b.x, b.y, vlanById(b.vlan).color, 30);
    for (const [i, id] of [10, 20, 30, 99].entries()) {
      this.time.delayedCall(125 * i, () =>
        this.burst(b.x + Math.sin(i * 2) * 60, b.y + Math.cos(i * 2) * 45, vlanById(id).color, 18),
      );
    }
    this.time.delayedCall(400, () => sfx.win());
    b.img.destroy();
    b.glyph.destroy();
    this.orbs.forEach((o) => o.img.destroy());
    this.orbs = [];
    const chapter = this.fl.chapter;
    const id = this.fl.boss!.id;
    b.strikes = [];
    b.move = null;
    for (const e of this.enemies)
      if (e.hp && e.wave) {
        e.hp = 0;
        this.burst(e.x + 15, e.y + 14, 0xffe0a0, 14);
        e.img.destroy();
        e.lens?.destroy();
      }
    save.defeated[id] = true;
    const c = payOnce('boss.' + id, chapter?.num === 7 ? 120 : 60);
    store();
    this.bossBar.classList.add('hide');
    setMood(this.fl.mood);
    hudRefresh();
    if (chapter) {
      toast(chapter.name + ' נעלם · השער פתוח · ' + c + ' ביטים', 3200);
      say(
        'קשת',
        [
          'המסילה חופשית! מצאו את הדרך שבין הרשתות.',
          'שוב אני שומעת את הקומה התחתונה. הפורטים שלה עוד נעולים.',
          'התדרים מתחזקים. נסו להאיר את האוויר בפינג.',
          'מבעד לעננים אני רואה את הגג. תנו לרוח לשאת אתכם.',
          'הדליקו את המשואה בקצה הימני כדי להחזיר את האור לעיר.',
        ][chapter.num - 3],
        5100,
      );
      return;
    }
    if (id === 'flood') {
      toast('שטף ההד נרגע · המדרגות לקומת הצבעים פתוחות · ' + c + ' ביטים', 3600);
      say('קשת', 'עכשיו שקט. למטה מחכות הדלתות הצבעוניות, וכל אחת מקשיבה רק לרשת שלה.', 5200);
      return;
    }
    toast('מנהל הצבעים נפל. השער נפתח. +' + c + ' ביטים', 4200);
    say('מנהל הצבעים', 'הפנס הזה… קשת חזרה לחלום בצבע. קחו את האור אל הפיר.', 5200);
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
  /** Strikes everything around the courier. Used by the thorn chip. */
  nova(): void {
    this.pulse = 0.38;
    this.pulseX = this.x + 11;
    this.pulseY = this.y + 14;
    sfx.wave();
    for (const e of [...this.enemies])
      if (e.hp && Math.hypot(e.x + e.w / 2 - this.pulseX, e.y + e.h / 2 - this.pulseY) < 160)
        strikeFoe(this, e, this.vlan, 2);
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
    toast('נרדמתם... חוזרים לשקע האחרון', 2400);
    this.cameras.main.fadeOut(600, 0, 0, 0);
    this.time.delayedCall(700, () => {
      save.hp = save.maxHp;
      store();
      this.scene.restart({ floor: save.checkpoint.floor, spawn: 'checkpoint' });
    });
  }
  goFloor(id: string | undefined, spawn: 'above' | 'below' | 'passage'): void {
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
    openEnding(bonus, (id) => this.travel(id));
  }

  doUse(t: Thing): void {
    const f = this.fl;
    if (t.ch === 'O') this.takeLink(t);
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
    const dt = Math.min(ms, 50) / 1000;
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
      if (this.stop > 0) this.stop -= dt;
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
          this.updateBoss(sub);
          this.stepOrbs(sub);
        }
        if (!this.dead) {
          this.stepThings();
          if (!this.overlay && !this.dead) this.stepTimer(ms);
        }
      }
      this.checkGate();
    }
    setDanger(!this.overlay && this.enemies.some((e) => e.hp && e.awake && Math.abs(e.x - this.x) < 295));
    this.showChain();
    this.pose();
    const cam = this.cameras.main;
    this.backdrop(cam.scrollX, cam.scrollY);
    this.atmos.step(this.overlay ? 0 : dt, this.time.now / 1000);
    this.drawDynamic();
    hud(this.fl.title, this.vlan, this.energy, this.dashCd <= 0 || this.twinReady);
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
    if (sessionMs > 10 * 60000 && !(this.boss?.active && !this.boss.dead) && !this.trial?.fighting) {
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
    if (o && !this.gateOpen && !this.boss?.dead) {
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
    this.rayCd = Math.max(0, this.rayCd - dt);
    const dir = Number(input.held('right')) - Number(input.held('left'));
    if (dir && this.dashT <= 0 && !this.wallLock) this.face = dir;
    this.inv = Math.max(0, this.inv - dt);
    this.dashCd = Math.max(0, this.dashCd - dt);
    this.kick = Math.max(0, this.kick - dt);
    this.land = Math.max(0, this.land - dt);
    this.pingCd = Math.max(0, this.pingCd - dt);
    this.pingT = Math.max(0, this.pingT - dt);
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
      if (this.kick <= 0 && !this.wallLock) this.vx += Phaser.Math.Clamp(dir * RUN - this.vx, -acc * dt, acc * dt);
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
    } else if (this.hits(this.x, ny, HW, HH)) {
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
    // Older saves used the up arrow to jump, so say once what changed.
    if (first && !save.seenTips.aim && (input.pressed('up') || input.pressed('shoot'))) {
      save.seenTips.aim = true;
      store();
      if (document.getElementById('btns')!.classList.contains('hide'))
        toast(`${keyName('shoot')} יורה קדימה. החזיקו ${keyName('up')} וירו כדי לירות למעלה. קופצים עם ${keyName('jump')}.`, 4600);
    }
    if ((input.held('shoot') || (first && input.pressed('shoot'))) && !this.rayCd) this.shoot();
    if ((input.held('ping') || (first && input.pressed('ping'))) && !this.pingCd) {
      if (!dir && this.boss?.active && !this.boss.dead && !this.dashT) this.face = this.boss.x > this.x ? 1 : -1;
      this.pingCd = 0.32;
      this.pingT = 0.2;
      this.strikeDir = this.face;
      sfx.ping();
      this.doPing();
      if (save.abilities.twinping) this.echoT = 0.21;
    }
    if (this.echoT > 0) {
      this.echoT -= dt;
      if (this.echoT <= 0) {
        this.pingT = 0.2;
        this.doPing(true);
      }
    }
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
      .setRotation(this.vx * 0.00028)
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
        toast('הפנס טעון! הפינג הבא ישחרר גל אור לכל הכיוונים.', 3000);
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
  shoot(): void {
    const up = input.held('up'),
      a = save.abilities,
      side = Number(input.held('right')) - Number(input.held('left'));
    const lean = !up ? (this.face * Math.PI) / 2 : a.lance ? side * 1.02 : 0;
    this.rayCd = (a.focus ? 0.23 : 0.34) * (a.rapid2 ? 0.66 : a.rapid ? 0.82 : 1) * (up ? 1 : 1.2);
    const life = up ? 9 : (a.range2 ? 520 : a.range ? 380 : 250) / 760;
    sfx.shot();
    const x = this.x + 11,
      y = this.y + (up ? 8 : 15);
    for (const d of a.fan2 ? [-0.5, -0.25, 0, 0.25, 0.5] : a.fan ? [-0.3, 0, 0.3] : [0]) {
      const r = d + lean;
      const img = this.add.image(x, y, 'ray').setOrigin(0.5, 0.18).setRotation(r).setDepth(6);
      this.rays.push({ x, y, vx: Math.sin(r) * 760, vy: -Math.cos(r) * 760, img, vlan: this.vlan, life, bolt: !up });
    }
    this.burst(x, y, 0x7affff, 4);
    wakeFoes(this);
  }
  stepRays(dt: number): void {
    this.rays = this.rays.filter((r) => {
      r.x += r.vx * dt;
      r.y += r.vy * dt;
      const { x, y } = r;
      const end = () => {
        r.img.destroy();
        this.burst(x, y, 0x73ffff, 5);
        return false;
      };
      r.life -= dt;
      if (r.life <= 0) {
        r.img.destroy();
        return false;
      }
      if (this.hits(x - 2, y - 2, 4, 4) || this.explore.strike(x, y, r.vlan)) return end();
      for (const o of this.orbs)
        if (o.life > 0 && Math.hypot(x - o.x, y - o.y) < 15) {
          o.life = 0;
          this.charge(1);
          sfx.bit();
          return end();
        }
      for (const e of this.enemies) {
        if (!e.hp || e === r.past || Math.abs(x - e.x - e.w / 2) > e.w / 2 + 7 || Math.abs(y - e.y - e.h / 2) > e.h / 2 + 7) continue;
        if (e.kind === 'n' && (e.state === 'patrol' || e.state === 'chase')) continue;
        const felt = strikeFoe(this, e, r.vlan, save.abilities.power ? 2 : 1, r.bolt ? 'bolt' : 'ray');
        if (felt && save.abilities.pierce && !r.past) {
          r.past = e;
          continue;
        }
        return end();
      }
      const b = this.boss;
      if (b?.active && !b.dead && Math.hypot(x - b.x, y - b.y - 16) < 57) {
        if (!b.flash && !b.tele) this.damageBoss(b, r.vlan, false);
        return end();
      }
      r.img.setPosition(x, y);
      return true;
    });
  }
  doPing(echo = false): void {
    reveal(this.fl, (this.x + 11) / TILE, (this.y + 15) / TILE);
    const x = this.x + 11,
      y = this.y + 14,
      full = !echo && this.energy === 3,
      surge = full || this.dashT > 0;
    if (surge) {
      this.pulse = 0.38;
      this.pulseX = x;
      this.pulseY = y;
      if (full) this.energy = 0;
      sfx.wave();
      this.burst(x, y, 0xffebad, 22);
      if (full && save.abilities.bloom) save.hp = Math.min(save.maxHp, save.hp + 1);
    }
    const reaches = (px: number, py: number, r: number) => {
      const dx = (px - x) * this.face,
        dy = Math.abs(py - y);
      if (surge ? Math.hypot(dx, dy) > 152 + r : dx < -r || dx > (save.abilities.reach ? 118 : 83) + r || dy > 31 + r)
        return false;
      return this.clearPath(x, y, px, py);
    };
    for (const e of [...this.enemies])
      if (e.hp && reaches(e.x + e.w / 2, e.y + e.h / 2, e.w / 2)) strikeFoe(this, e, this.vlan, full ? 3 : 1);
    wakeFoes(this);
    for (const o of this.orbs)
      if (o.life > 0 && reaches(o.x, o.y, 8)) {
        o.life = 0;
        this.burst(o.x, o.y, vlanById(o.vlan).color, 7);
        this.charge(1);
        if (save.abilities.mirror) {
          const a = Math.atan2(-o.vy, -o.vx);
          const img = this.add.image(o.x, o.y, 'ray').setOrigin(0.5, 0.18).setRotation(a + Math.PI / 2).setDepth(6);
          this.rays.push({ x: o.x, y: o.y, vx: Math.cos(a) * 620, vy: Math.sin(a) * 620, img, vlan: o.vlan === 1 ? this.vlan : o.vlan, life: 3, bolt: false });
        }
      }
    const b = this.boss;
    if (!b?.active || b.dead || b.tele > 0 || !reaches(b.x, b.y + 20, 46)) return;
    this.damageBoss(b, this.vlan, full);
  }
  damageBoss(b: Boss, vlan: number, full: boolean): void {
    const shielded = this.fl.boss!.shield,
      part = b.max / 3,
      floor = b.max - part * (b.phase + 1);
    if (!shielded || vlan === b.vlan) {
      if (b.guard > 0 && !full) return;
      b.guard = 0.42;
      this.chain();
      b.hp = Math.max(floor, b.hp - (full ? 2 : 1));
      b.flash = 0.14;
      this.freeze(full ? 85 : 48);
      this.atmos.flash(b.x - Math.sign(b.x - this.x) * 34, b.y + 14, 0xffffff, full ? 2 : 1.4);
      sfx.hit();
      this.burst(b.x, b.y + 20, vlanById(b.vlan).color, 14);
      if (!b.hp) this.killBoss();
      else if (b.hp === floor) {
        b.phase++;
        b.vlan = [10, 20, 30][b.phase];
        b.tele = 1.45;
        // Fire a telegraphed pattern during the shield change, even if a charged hero clears phases quickly.
        b.atk = save.settings.calm ? 1.9 : 1.12;
        b.move = null;
        sfx.paint();
        this.orbs.forEach((o) => o.img.destroy());
        this.orbs = [];
        if (shielded) toast('המגן התחלף. חפשו את הפורט ' + vlanById(b.vlan).shape + ' ' + b.vlan);
      }
    } else if (b.clink <= 0) {
      b.clink = 2;
      sfx.nope();
      toast('התאימו את הפנס למגן בעזרת פורט ' + b.vlan);
    }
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
  stepThings(): void {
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
      if (t.ch === 'o' && d < (save.abilities.magnet2 ? 230 : save.abilities.magnet ? 136 : 68) && this.clearPath(cx, cy, px, py)) {
        this.tweens.killTweensOf(img);
        img.x += (cx - px) * 0.19;
        img.y += (cy - py) * 0.19;
      }
      if (t.ch === 'o' && d < 26) {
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
      } else if (!'oKVG'.includes(t.ch) && d < 46 && Math.abs(py - cy) < 50 && d < nd) {
        near = t;
        nd = d;
      }
    }
    const star = this.explore.stars.find(
      (s) => !save.rooms[s.key] && Math.abs(cx - s.x) < 22 && cy > s.y && this.clearPath(cx, cy, s.x, s.y),
    );
    if (star && near?.ch === 'T' && !input.pressed('use')) near = null;
    if (this.ride) {
      hint(null);
      return;
    }
    if (near) {
      const label: Record<string, string> = {
        O: stationLabel(this.fl, near.tx, near.ty),
        '!': 'שחזור פורט',
        H: 'הסדנה של קשת',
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
      if (input.pressed('use')) this.doUse(near);
    } else {
      if (star) {
        const canvas = this.game.canvas.getBoundingClientRect(),
          k = canvas.width / 960;
        hint(
          document.getElementById('btns')!.classList.contains('hide')
            ? 'ירי למעלה · ' + keyName('up') + ' + ' + keyName('shoot')
            : 'ירי ↑',
          canvas.left + (star.x - this.cameras.main.scrollX) * k,
          canvas.top + (cy - this.cameras.main.scrollY - 52) * k,
        );
      } else hint(null);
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
    const b = this.boss;
    if (b && !b.dead) {
      drawMove(this, g, b, this.fl.boss!);
      const col = !this.fl.boss!.shield ? this.fl.accent : vlanById(b.vlan).color;
      g.lineStyle(3, col, 0.51).strokeCircle(b.x, b.y, 88 + Math.sin(t * 3) * 4);
      for (let i = 0; i < 6; i++) {
        const a = t + (i * Math.PI) / 3;
        g.lineStyle(2, col, 0.9)
          .beginPath()
          .arc(b.x, b.y, 96, a, a + 0.53)
          .strokePath();
      }
      if (b.active && !b.move && b.atk <= 0.72) {
        g.lineStyle(4, 0xff8059, 0.9).strokeCircle(b.x, b.y, 25 + b.atk * 120);
        for (const shot of special(b) ? [] : this.volley(b)) {
          const { x, y, vx, vy } = shot;
          g.fillStyle(0xffbd71, 0.86).fillCircle(x, y, 5);
          g.lineStyle(2, 0xff986c, 0.75).lineBetween(x, y, x + vx * 1.4, y + vy * 1.4);
        }
      }
    }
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
    if (input.held('up') && !this.overlay) {
      const ay = this.y - 20 - 2 * Math.sin(t * 9);
      pg.fillStyle(0x9ffcff, 0.9).fillTriangle(x - 6, ay, x + 6, ay, x, ay - 9);
    }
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
        r = 156 * (1 - p * p * p);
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
    if (this.pingT > 0) {
      const p = this.pingT / 0.2,
        a = this.strikeDir === 1 ? 0 : Math.PI;
      for (let i = 0; i < 3; i++) {
        const r = 28 + (1 - p * p) * 53 + i * 7,
          h = 0.93 - i * 0.09;
        pg.lineStyle(i === 1 ? 4 : 9, i === 1 ? 0xf1ffff : col, p * (i === 1 ? 1 : 0.57))
          .beginPath()
          .arc(x, y, r, a - h, a + h)
          .strokePath();
      }
    }
  }
}
