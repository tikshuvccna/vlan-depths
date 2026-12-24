/** Every ordinary fault in the tower: its body, its brain and how it takes a hit. */
import Phaser from 'phaser';
import type { PlayScene } from './PlayScene';
import { TILE } from '../data/floors';
import { vlanById } from '../data/vlans';
import { save, store } from './save';
import { sfx } from '../sfx';
import { toast } from './ui';

export type Kind = 'e' | 'f' | '1' | '2' | '3' | 'r' | 'v' | 't' | 'h' | 'm' | 'k' | 'n' | 's' | 'w' | 'i' | 'u' | 'q' | 'p';
export type FoeState = 'patrol' | 'chase' | 'aim' | 'rush' | 'rest' | 'stun';
export interface Enemy {
  kind: Kind;
  lens?: Phaser.GameObjects.Image;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  dir: number;
  awake: boolean;
  img: Phaser.GameObjects.Image;
  hp: number;
  max: number;
  hx: number;
  hy: number;
  t: number;
  state: FoeState;
  timer: number;
  ground: boolean;
  /** Seconds left of hit flash. No second hit lands during it. */
  flash: number;
  shots: number;
  wave: boolean;
  /** Direction of the surface a climber holds on to, and how far it has walked from home. */
  gx: number;
  gy: number;
  path: number;
  turn: number;
}
interface Form {
  tex: string;
  w: number;
  h: number;
  size: number;
  hp: number;
  color: number;
  fly?: boolean;
}
const FORMS: Record<Kind, Form> = {
  e: { tex: 'beetle', w: 30, h: 28, size: 48, hp: 1, color: 0xff9461 },
  f: { tex: 'moth', w: 30, h: 28, size: 56, hp: 1, color: 0xd590ff, fly: true },
  '1': { tex: 'medusa', w: 30, h: 28, size: 66, hp: 1, color: 0x3ddc84, fly: true },
  '2': { tex: 'medusa', w: 30, h: 28, size: 66, hp: 1, color: 0x35c8ff, fly: true },
  '3': { tex: 'medusa', w: 30, h: 28, size: 66, hp: 1, color: 0xff6fb5, fly: true },
  r: { tex: 'ram', w: 56, h: 40, size: 88, hp: 3, color: 0x9fb4ff },
  v: { tex: 'wasp', w: 32, h: 28, size: 66, hp: 2, color: 0xffb648, fly: true },
  t: { tex: 'turret', w: 38, h: 46, size: 74, hp: 3, color: 0xffa25c },
  h: { tex: 'crab', w: 42, h: 32, size: 74, hp: 2, color: 0xff5668 },
  m: { tex: 'clone', w: 34, h: 38, size: 66, hp: 2, color: 0xa77bff },
  k: { tex: 'clone', w: 22, h: 24, size: 42, hp: 1, color: 0xa77bff },
  n: { tex: 'phantom', w: 28, h: 40, size: 72, hp: 2, color: 0xff5f92, fly: true },
  s: { tex: 'spider', w: 28, h: 28, size: 78, hp: 2, color: 0x59d8ff },
  w: { tex: 'bat', w: 30, h: 28, size: 84, hp: 1, color: 0xb07bff, fly: true },
  i: { tex: 'mimic', w: 30, h: 30, size: 60, hp: 2, color: 0xffc53d },
  u: { tex: 'worm', w: 30, h: 44, size: 92, hp: 2, color: 0x3fe0b0 },
  q: { tex: 'guard', w: 36, h: 52, size: 84, hp: 3, color: 0xff7a4a },
  p: { tex: 'puffer', w: 34, h: 32, size: 66, hp: 2, color: 0xc07bff, fly: true },
};
/** Faults that wait in disguise. They cannot be touched and do not hurt until they show themselves. */
/** Lies in wait and cannot be hurt yet. */
export const hiding = (e: Enemy) =>
  (e.kind === 'i' && e.state === 'patrol') || (e.kind === 'u' && (e.state === 'patrol' || e.state === 'chase' || e.state === 'aim'));
export const isFoe = (c: string): c is Kind => c in FORMS;

/** The album in the journal. What the fault does, and the real network idea behind it. */
export const ALBUM: { kind: Kind; name: string; idea: string; tip: string }[] = [
  { kind: 'e', name: 'חיפושית הד', idea: 'הודעת Broadcast מגיעה לכל התחנות באותו VLAN.', tip: 'רודפת וזינוק קצר. נתרו מעליה.' },
  { kind: 'f', name: 'עש התגית', idea: 'תג 802.1Q מספר לאיזה VLAN שייכת המסגרת.', tip: 'צולל אליכם בקו ישר. זוזו ברגע ההבהוב.' },
  { kind: '1', name: 'מדוזת VLAN', idea: 'תחנות באותו VLAN מדברות זו עם זו בלי נתב.', tip: 'רק חרב באותו צבע מנתקת אותה.' },
  { kind: 'r', name: 'קרנף ה־Trunk', idea: 'קישור Trunk נושא הרבה רשתות VLAN על כבל אחד.', tip: 'משוריין מלפנים. תנו לו להיתקע בקיר ותקפו.' },
  { kind: 'v', name: 'צרעת ההצפה', idea: 'הצפת MAC ממלאת את טבלת הכתובות של המתג.', tip: 'יורה ממרחק. קפצו והכו למעלה, או החזירו לה את הכדור.' },
  { kind: 't', name: 'צריח השידור', idea: 'מתג שולח Broadcast לכל הפורטים באותו VLAN.', tip: 'לא זז. התקרבו בין מטח למטח.' },
  { kind: 'h', name: 'סרטן הפורטים', idea: 'פורט פנוי ופעיל הוא דלת פתוחה, לכן מכבים אותו.', tip: 'רודף, קופץ ומרעיד את הרצפה. היו באוויר בנחיתה.' },
  { kind: 'm', name: 'משכפל הכתובות', idea: 'התחזות MAC: תוקף משתמש בכתובת של תחנה אחרת.', tip: 'מתפצל לשניים. הגל הטעון תופס את שניהם.' },
  { kind: 'n', name: 'התאום המרושע', idea: 'Evil Twin: רשת Wi-Fi מתחזה עם אותו SSID.', tip: 'מופיע מאחוריכם. מכת חרב חושפת אותו.' },
  { kind: 's', name: 'עכביש הלולאה', idea: 'לולאה בין מתגים מציפה את הרשת. פרוטוקול STP חוסם אותה.', tip: 'מטפס על קירות ותקרות ומזנק. פגיעה מפילה אותו.' },
  { kind: 'w', name: 'עטלף ההאזנה', idea: 'Sniffer מאזין לתעבורה. הצפנה מסתירה ממנו את התוכן.', tip: 'תלוי מהתקרה וצולל בקשת. הביטו למעלה.' },
  { kind: 'i', name: 'הביט המתחזה', idea: 'Phishing: הודעה מפתה שמתחזה למקור אמין.', tip: 'ביט גדול שלא מרחף הוא מלכודת. הנפה חושפת אותו.' },
  { kind: 'u', name: 'תולעת הרשת', idea: 'תולעת מחשב מתפשטת לבדה ממכונה למכונה דרך הרשת.', tip: 'זזה מתחת לרצפה. כשהאדמה רועדת, זוזו ואז תקפו.' },
  { kind: 'q', name: 'שומר חומת האש', idea: 'חומת אש בודקת כל מנה לפי כללים וחוסמת מה שלא מותר.', tip: 'חסום מלפנים, ומשיב מכה. הכו מלמעלה או מאחור.' },
  { kind: 'p', name: 'פצצת השידור', idea: 'סערת Broadcast: מסגרות משתכפלות בלי סוף עד שהרשת קורסת.', tip: 'פגיעה מעיפה אותה והיא מתפוצצת. העיפו אותה אל תקלות אחרות.' },
];
export const foeSprite = (kind: Kind) => FORMS[kind].tex + '0';

const calm = () => save.settings.calm;
/** Faults speed up on deeper floors. Calm mode slows all of them. */
const pace = (s: PlayScene) => (calm() ? 0.72 : 1 + s.fl.tier * 0.035);

export function spawnFoe(s: PlayScene, kind: Kind, cx: number, floorY: number, wave = false): Enemy {
  const F = FORMS[kind];
  const img = s.add
    .image(cx, floorY, F.tex + '0')
    .setDepth(3)
    .setDisplaySize(F.size, F.size);
  const lens = Number(kind) ? s.add.image(cx, floorY, 'orb' + Number(kind) * 10).setDepth(4) : undefined;
  const e: Enemy = {
    kind,
    lens,
    img,
    x: cx - F.w / 2,
    y: floorY - F.h,
    w: F.w,
    h: F.h,
    vx: 0,
    vy: 0,
    dir: s.x < cx ? -1 : 1,
    // On the flat network most small faults sleep until a broadcast, or you, come close.
    awake: s.fl.mood !== 'gray' || wave || !'efsw'.includes(kind) || Math.floor(cx / TILE) % 3 === 2,
    hp: F.hp,
    max: F.hp,
    hx: cx - F.w / 2,
    hy: floorY - F.h,
    t: cx * 0.13,
    state: 'patrol',
    timer: 0.55 + (cx % 5) * 0.12,
    ground: false,
    flash: 0,
    shots: 0,
    wave,
    gx: 0,
    gy: 1,
    path: 0,
    turn: 0,
  };
  if (kind === 's' || kind === 'w') hang(s, e);
  s.enemies.push(e);
  return e;
}
/** Climbers and bats start on the ceiling above their mark, when there is one within reach. */
function hang(s: PlayScene, e: Enemy) {
  for (let up = 0; up < 9 * TILE; up += 4)
    if (s.hits(e.x, e.y - up - 4, e.w, e.h)) {
      if (up || e.kind === 'w') {
        e.y -= up;
        e.gy = -1;
        e.turn = Math.PI;
      }
      break;
    }
  e.hy = e.y;
}
const mid = (e: Enemy) => ({ x: e.x + e.w / 2, y: e.y + e.h / 2 });

function fire(s: PlayScene, x: number, y: number, angle: number, speed: number, vlan: number, life = 3) {
  s.orbs.push({
    x,
    y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    vlan,
    life,
    img: s.add.image(x, y, 'orb' + vlan).setDepth(5),
  });
}
/** Two low sparks run along the floor. Jump over them. */
export function shock(s: PlayScene, x: number, floorY: number, speed = 245, life = 0.75) {
  for (const a of [0, Math.PI]) fire(s, x + (a ? -18 : 18), floorY - 12, a, speed, 1, life);
  s.burst(x, floorY, 0xffb27a, 12);
  sfx.land();
}

function wake(s: PlayScene, e: Enemy) {
  e.awake = true;
  e.timer = 0.35;
  s.burst(e.x + 15, e.y, 0x97efff, 6);
}
export function wakeFoes(s: PlayScene) {
  let any = false;
  for (const e of s.enemies)
    if (e.hp && !e.awake && Math.abs(e.x - s.x) < 480) {
      wake(s, e);
      any = true;
    }
  if (any) tip('wake', 'ההנפה העירה את כולם! ברשת שטוחה כולם שומעים הכול.');
}

export type Blow = 'side' | 'up' | 'down' | 'wave' | 'ray' | 'stomp' | 'dash';
/** One hit from the blade, a wave, a stomp or a dash. Returns true when the fault felt it. */
export function strikeFoe(s: PlayScene, e: Enemy, vlan: number, power = 1, how: Blow = 'side'): boolean {
  if (!e.hp || e.flash > 0) return false;
  const c = mid(e);
  if (hiding(e)) {
    // A swing exposes a false bit. Only a wave or a blow downward reaches a worm under the floor.
    if (e.kind === 'i' && how !== 'dash') pop(s, e);
    else if (e.kind === 'u' && (how === 'wave' || how === 'down')) leap(s, e);
    return false;
  }
  if (e.lens && vlan !== Number(e.kind) * 10) {
    s.burst(c.x, c.y, 0xa6cfff, 4);
    tip('lens', 'מדוזת האור מוגנת. התאימו את ה־VLAN שלה כדי לנתק אותה.');
    return false;
  }
  if (e.kind === 'n' && (e.state === 'patrol' || e.state === 'chase')) {
    // Hidden twin. The blade exposes it, anything else passes through.
    if (how === 'ray' || how === 'stomp' || how === 'dash') return false;
    e.state = 'stun';
    e.timer = 1.15;
    e.flash = 0.2;
    s.burst(c.x, c.y, 0xff8fc0, 14);
    sfx.alert();
    tip('twin', 'חשפתם תאום מרושע! תקפו לפני שייעלם.');
    return false;
  }
  if (e.kind === 'q' && how !== 'wave' && how !== 'down' && how !== 'stomp' && e.state !== 'rush' && e.state !== 'rest' && Math.sign(s.x + 11 - c.x) === e.dir) {
    // The wall of fire blocks from the front and answers at once.
    e.flash = 0.16;
    sfx.clang();
    s.atmos.flash(c.x + e.dir * 22, c.y, 0xffd9a0, 1);
    if (e.state !== 'aim' || e.timer > 0.24) {
      e.state = 'aim';
      e.timer = 0.24;
    }
    tip('guard', 'חומת האש חסמה! קפצו והכו למטה, או עברו מאחור.');
    return false;
  }
  if (e.kind === 'p') {
    // Batted away with a burning fuse.
    const away = Math.sign(c.x - s.x - 11) || 1;
    e.vx = how === 'up' ? away * 60 : how === 'down' ? away * 40 : away * 390;
    e.vy = how === 'up' ? -330 : how === 'down' ? 300 : -70;
    if (e.state !== 'rush') e.timer = 0.62;
    e.state = 'rush';
    e.flash = 0.25;
    e.awake = true;
    sfx.hit();
    s.freeze(38);
    tip('puffer', 'הפתיל בוער! העיפו אותה אל תקלות אחרות.');
    return true;
  }
  // The shell opens to a wave, to a blow from below or behind, and after a crash into a wall.
  if (e.kind === 'r' && e.state !== 'stun' && how !== 'wave' && how !== 'ray' && how !== 'up') {
    const front = Math.sign(s.x + 11 - c.x) === e.dir;
    if (front || how === 'stomp' || how === 'down') {
      e.flash = 0.18;
      sfx.clang();
      s.burst(c.x + e.dir * 26, c.y, 0xdfe9ff, 7);
      tip('ram', 'שריון! תקפו את הקרנף מאחור, או תנו לו להיתקע בקיר.');
      return false;
    }
  }
  s.freeze(power > 1 ? 60 : 38);
  s.atmos.flash(c.x, c.y, 0xffffff, power > 1 ? 1.35 : 0.95);
  e.hp = Math.max(0, e.hp - power);
  e.flash = 0.2;
  e.awake = true;
  if (!e.hp) {
    fell(s, e);
    return true;
  }
  sfx.hit();
  s.burst(c.x, c.y, FORMS[e.kind].color, 9);
  if (e.kind !== 't') {
    const push = Math.sign(c.x - s.x - 11) || 1;
    if (e.state !== 'stun' || e.kind === 'n') {
      e.state = 'rest';
      e.timer = 0.3;
    }
    e.vx = push * (e.kind === 'r' ? 60 : 190);
    if (!FORMS[e.kind].fly) e.vy = -150;
    if (e.kind === 's') {
      // Knocked off the wall.
      e.gx = 0;
      e.gy = 1;
    }
  }
  return true;
}
function pop(s: PlayScene, e: Enemy) {
  e.state = 'aim';
  e.timer = 0.3;
  sfx.alert();
  s.burst(e.x + 15, e.y + 10, 0xffe08a, 16);
  tip('mimic', 'זה לא ביט! מתחזה שחיכה שתתקרבו.');
}
function leap(s: PlayScene, e: Enemy) {
  e.state = 'rush';
  e.timer = 3;
  e.vy = -640;
  e.vx = Phaser.Math.Clamp((s.x + 11 - mid(e).x) * 1.1, -120, 120);
  e.ground = false;
  s.quake(0.003, 110);
  sfx.boom();
  for (let i = 0; i < 16; i++)
    s.atmos.spark(mid(e).x, e.y + e.h, (Math.random() - 0.5) * 340, -120 - Math.random() * 330, i % 3 ? 0x8ea3d8 : 0x3fe0b0, 0.7, 2, true);
}
function tip(key: string, text: string) {
  if (save.seenTips[key]) return;
  save.seenTips[key] = true;
  store();
  toast(text, 3600);
}
function fell(s: PlayScene, e: Enemy) {
  const c = mid(e);
  s.chain();
  s.toss(e.img, (Math.sign(c.x - s.x - 11) || 1) * (150 + Math.random() * 120));
  e.lens?.destroy();
  sfx.hit();
  s.charge(save.abilities.capacitor ? 3 : 2);
  s.burst(c.x, c.y, FORMS[e.kind].color, 16);
  const seen = 'foe:' + (Number(e.kind) ? '1' : e.kind === 'k' ? 'm' : e.kind);
  if (!save.rooms[seen]) save.rooms[seen] = true;
  if (e.kind === 'm') {
    for (const side of [-1, 1]) {
      const k = spawnFoe(s, 'k', c.x + side * 12, e.y + e.h, e.wave);
      k.vx = side * 210;
      k.vy = -330;
      k.state = 'rest';
      k.timer = 0.55;
      k.flash = 0.35;
      k.awake = true;
    }
    tip('split', 'המשכפל התפצל! שתי תחנות עם אותה כתובת.');
  }
  // A heart falls on every sixth disconnection while the courier is hurt, never by chance.
  s.kills++;
  const heart = s.kills >= (save.abilities.medic ? 4 : 6) && save.hp < save.maxHp;
  if (heart) s.kills = 0;
  if (e.kind === 'k') return;
  if (save.abilities.greed) save.coins++;
  if (e.kind === 'i') save.coins += 4;
  if (heart) {
    const img = s.add.image(c.x, c.y, 'heart').setDepth(3).setDisplaySize(34, 34);
    s.things.push({ ch: 'V', tx: -1, ty: -1, img });
  } else s.dropBit(c.x, c.y, (Math.sign(c.x - s.x - 11) || 1) * (60 + Math.random() * 90), -270 - Math.random() * 90);
}

/** Moves a body with tile collision. Returns what it bumped into. */
function move(s: PlayScene, e: Enemy, dt: number, keepOnLedge: boolean) {
  let wall = false,
    lip = false;
  const nx = e.x + e.vx * dt;
  // In a locked room the faults follow you down from the decks.
  if (e.wave && s.y > e.y + e.h + 20) keepOnLedge = false;
  if (keepOnLedge && e.ground && e.vx && !s.hits(nx + (e.vx < 0 ? 0 : e.w - 2), e.y + e.h, 2, 6)) lip = true;
  else if (e.vx && s.hits(nx, e.y, e.w, e.h)) wall = true;
  else e.x = nx;
  const ny = e.y + e.vy * dt;
  e.ground = false;
  if (s.hits(e.x, ny, e.w, e.h)) {
    if (e.vy >= 0) {
      e.ground = true;
      e.y = Math.floor((ny + e.h) / TILE) * TILE - e.h;
    }
    e.vy = 0;
  } else e.y = ny;
  if (e.y > s.fl.rows.length * TILE + 40) {
    e.hp = 0;
    e.img.destroy();
    e.lens?.destroy();
  }
  return { wall, lip };
}
const go = (e: Enemy, state: FoeState, time: number) => {
  e.state = state;
  e.timer = time;
};

export function stepFoes(s: PlayScene, dt: number): void {
  const k = pace(s),
    deep = s.fl.tier;
  for (const e of s.enemies) {
    if (!e.hp || (!e.wave && (Math.abs(e.x - s.x) > 760 || Math.abs(e.y - s.y) > 620))) continue;
    const F = FORMS[e.kind],
      c = mid(e);
    const dx = s.x + 11 - c.x,
      dy = s.y + 15 - c.y,
      dist = Math.hypot(dx, dy),
      side = Math.sign(dx) || 1;
    e.t += dt;
    e.timer -= dt * k;
    e.flash = Math.max(0, e.flash - dt);
    const grounded = !F.fly;
    if (grounded) e.vy = Math.min(800, e.vy + 1750 * dt);
    if (!e.awake) {
      if (dist < 165 && s.clearPath(c.x, c.y, s.x + 11, s.y + 12)) {
        wake(s, e);
        sfx.alert();
      }
      if (grounded) {
        e.vx = 0;
        move(s, e, dt, true);
      }
    } else {
      // Faults of a wave always know where you are, so a room can never stall.
      const sees = e.wave || (Math.abs(dx) < 430 && Math.abs(dy) < 250 && s.clearPath(c.x, c.y, s.x + 11, s.y + 12));
      BRAINS[e.kind](s, e, { dt, k, deep, dx, dy, dist, side, sees });
      if (!e.hp) continue;
    }
    dress(s, e, F);
    touch(s, e, dx);
  }
  if (s.enemies.length > 60) s.enemies = s.enemies.filter((e) => e.hp);
}
interface View {
  dt: number;
  k: number;
  deep: number;
  dx: number;
  dy: number;
  dist: number;
  side: number;
  sees: boolean;
}
type Brain = (s: PlayScene, e: Enemy, v: View) => void;

const walkHome = (e: Enemy, speed: number) => {
  if (Math.abs(e.x - e.hx) > 95) e.dir = Math.sign(e.hx - e.x);
  e.vx = e.dir * speed;
};
/** Echo beetle, and the small copies of the address thief. Notices you early, runs, then lunges. */
const runner: Brain = (s, e, v) => {
  const small = e.kind === 'k',
    near = v.sees && Math.abs(v.dy) < 95;
  if (e.state === 'patrol') {
    walkHome(e, 58);
    if (near && e.timer <= 0) {
      go(e, 'chase', 2.6);
      sfx.alert();
    }
  } else if (e.state === 'chase') {
    e.dir = v.side;
    e.vx = e.dir * (small ? 158 : 128) * v.k;
    if (Math.abs(v.dx) < 165 && Math.abs(v.dy) < 60 && e.ground) {
      go(e, 'aim', small ? 0.26 : 0.36);
    } else if (e.timer <= 0) go(e, near ? 'chase' : 'patrol', 1.5);
  } else if (e.state === 'aim') {
    e.vx = 0;
    if (e.timer <= 0) {
      go(e, 'rush', 0.5);
      e.vx = e.dir * 405;
      e.vy = small || v.dy < -36 ? -420 : -110;
      s.burst(e.x + e.w / 2, e.y + e.h, 0xff6e89, 6);
    }
  } else if (e.state === 'rush') {
    e.vx = e.dir * 405;
    if (e.timer <= 0) go(e, 'rest', 0.46);
  } else {
    e.vx *= 1 - Math.min(1, 7 * v.dt);
    if (e.timer <= 0) go(e, near ? 'chase' : 'patrol', 1.6);
  }
  const hit = move(s, e, v.dt, e.state !== 'rest');
  if (hit.wall && e.state === 'chase' && e.ground) e.vy = -560;
  else if (hit.wall || hit.lip) {
    if (e.state === 'patrol') e.dir *= -1;
    if (e.state === 'rush') go(e, 'rest', 0.5);
  }
};
const float = (s: PlayScene, e: Enemy, tx: number, ty: number, max: number, dt: number) => {
  e.vx = Phaser.Math.Clamp((tx - e.x) * 2.6, -max, max);
  e.vy = Phaser.Math.Clamp((ty - e.y) * 2.6, -max, max);
  if (e.wave) {
    // Wave fliers drift through decks to reach you, but stay inside the room.
    const nx = e.x + e.vx * dt,
      ny = e.y + e.vy * dt;
    if (nx > 1.2 * TILE && nx < (s.fl.w - 1.2) * TILE - e.w) e.x = nx;
    if (ny > 2.2 * TILE && ny < (s.fl.boss?.deck ?? 17) * TILE - e.h) e.y = ny;
  } else glide(s, e, dt);
};
function glide(s: PlayScene, e: Enemy, dt: number) {
  let bump = false;
  const nx = e.x + e.vx * dt,
    ny = e.y + e.vy * dt;
  if (s.hits(nx, e.y, e.w, e.h)) bump = true;
  else e.x = nx;
  if (s.hits(e.x, ny, e.w, e.h)) bump = true;
  else e.y = ny;
  return bump;
}
const BRAINS: Record<Kind, Brain> = {
  e: runner,
  k: runner,
  /** Tag moth: two dives in a row on deeper floors. */
  f: (s, e, v) => {
    if (e.state === 'patrol' || e.state === 'chase') {
      const hunt = v.sees && (e.wave || v.dist < 400);
      if (hunt) float(s, e, s.x - v.side * 150, s.y - 105 + Math.sin(e.t * 3) * 18, 205 * v.k, v.dt);
      else float(s, e, e.hx + 70 * Math.sin(e.t), e.hy + 24 * Math.sin(e.t * 2), 100, v.dt);
      if (hunt && e.timer <= 0) {
        go(e, 'aim', 0.5);
        aim(e, s, 395);
        sfx.alert();
      }
    } else if (e.state === 'aim') {
      if (e.timer <= 0) {
        go(e, 'rush', 0.72);
        e.shots++;
      }
    } else if (e.state === 'rush') {
      if (glide(s, e, v.dt) || e.timer <= 0) {
        if (v.deep >= 3 && e.shots % 2 === 1 && v.sees) {
          go(e, 'aim', 0.34);
          aim(e, s, 395);
        } else go(e, 'rest', 0.55);
      }
    } else {
      float(s, e, e.x, e.y - 40, 90, v.dt);
      if (e.timer <= 0) go(e, 'patrol', 0.55);
    }
  },
  s: climber,
  w: bat,
  i: mimic,
  u: worm,
  q: guard,
  p: puffer,
  '1': medusa,
  '2': medusa,
  '3': medusa,
  /** Trunk ram: cannot turn during a charge. A wall stuns it and opens the shell. */
  r: (s, e, v) => {
    const near = v.sees && Math.abs(v.dy) < 85;
    if (e.state === 'patrol' || e.state === 'chase') {
      if (near) {
        e.dir = v.side;
        e.vx = e.dir * 72 * v.k;
        if (e.timer <= 0) {
          go(e, 'aim', 0.6);
          sfx.alert();
        }
      } else walkHome(e, 42);
    } else if (e.state === 'aim') {
      e.vx = -e.dir * 34;
      if (e.timer <= 0) {
        go(e, 'rush', 1.5);
        sfx.dash();
      }
    } else if (e.state === 'rush') {
      e.vx = e.dir * 465 * Math.min(1.12, v.k);
      if (e.timer <= 0) go(e, 'rest', 0.65);
    } else {
      e.vx *= 1 - Math.min(1, 6 * v.dt);
      if (e.timer <= 0) go(e, 'patrol', 0.45);
    }
    const hit = move(s, e, v.dt, true);
    if (e.state === 'rush' && hit.wall) {
      go(e, 'stun', 1.75);
      e.vx = -e.dir * 120;
      e.vy = -240;
      sfx.boom();
      s.quake(0.005, 150);
      s.burst(e.x + e.w / 2 + e.dir * 28, e.y + 18, 0xffe2a0, 16);
    } else if (hit.lip && e.state === 'rush') go(e, 'rest', 0.8);
    else if ((hit.lip || hit.wall) && e.state === 'patrol' && !near) e.dir *= -1;
  },
  /** Flood wasp: keeps its distance and shoots spreads. */
  v: (s, e, v) => {
    if (!v.sees && e.state !== 'aim') {
      float(s, e, e.hx + 90 * Math.sin(e.t * 0.8), e.hy + 26 * Math.sin(e.t * 1.7), 120, v.dt);
      return;
    }
    const post = Math.sin(e.t * 0.9 + e.hx) > 0 ? 1 : -1;
    e.dir = v.side;
    if (e.state === 'aim') {
      float(s, e, e.x, e.y + Math.sin(e.t * 30) * 2, 40, v.dt);
      if (e.timer <= 0) {
        const n = v.deep >= 5 ? 3 : v.deep >= 3 ? 2 : 1,
          a = Math.atan2(v.dy, v.dx);
        for (let i = 0; i < n; i++) fire(s, mid(e).x, mid(e).y, a + (i - (n - 1) / 2) * 0.27, calm() ? 170 : 238, 30);
        sfx.volley();
        go(e, 'rest', 1.15);
      }
    } else {
      float(s, e, s.x + post * 185, s.y - 118 + Math.sin(e.t * 2.4) * 30, 235 * v.k, v.dt);
      if (e.timer <= 0) {
        if (e.state === 'rest') go(e, 'patrol', 0.35);
        else {
          go(e, 'aim', 0.52);
          aim(e, s, 238);
          sfx.alert();
        }
      }
    }
  },
  /** Broadcast turret: a fan in every direction, then an aimed burst. */
  t: (s, e, v) => {
    e.vx = 0;
    move(s, e, v.dt, true);
    if (e.state === 'aim') {
      if (e.timer <= 0) {
        const c = mid(e),
          speed = calm() ? 140 : 196,
          fan = e.shots++ % 2 === 0;
        if (fan) {
          const n = v.deep >= 4 ? 7 : 5;
          for (let i = 0; i < n; i++) fire(s, c.x, c.y - 14, Math.PI + (i / (n - 1)) * Math.PI, speed, 20);
        } else
          for (const d of v.deep >= 4 ? [-0.22, 0, 0.22] : [0, 0.2])
            fire(s, c.x, c.y - 14, Math.atan2(v.dy + 14, v.dx) + d, speed * 1.35, 10);
        sfx.volley();
        go(e, 'rest', 1.2);
      }
    } else if (e.timer <= 0 && v.sees) {
      go(e, 'aim', 0.68);
      aim(e, s, 196);
      sfx.alert();
    }
  },
  /** Port crab: leaps at you and shakes the floor when it lands. */
  h: (s, e, v) => {
    const near = v.sees;
    if (e.state === 'patrol' || e.state === 'chase') {
      if (near) e.vx = v.side * 96 * v.k;
      else walkHome(e, 74);
      if (near && e.timer <= 0 && e.ground) go(e, 'aim', 0.42);
    } else if (e.state === 'aim') {
      e.vx = 0;
      if (e.timer <= 0) {
        go(e, 'rush', 9);
        e.vx = Phaser.Math.Clamp(v.dx * 1.28, -330, 330);
        e.vy = -660;
        e.ground = false;
        sfx.jump();
      }
    } else if (e.state === 'rush') {
      if (e.ground) {
        go(e, 'rest', 0.62);
        e.vx = 0;
        shock(s, e.x + e.w / 2, e.y + e.h, 235 + v.deep * 8);
        s.quake(0.003, 90);
      }
    } else {
      e.vx *= 1 - Math.min(1, 7 * v.dt);
      if (e.timer <= 0) go(e, 'patrol', 0.38);
    }
    const hit = move(s, e, v.dt, e.state !== 'rush');
    if (hit.wall && e.state === 'rush') e.vx = 0;
    if ((hit.wall || hit.lip) && e.state === 'patrol' && !near) e.dir *= -1;
  },
  /** Address thief: walks you down with hops, splits in two when it falls. */
  m: (s, e, v) => {
    const near = v.sees && Math.abs(v.dy) < 150;
    if (e.state === 'rest') {
      e.vx *= 1 - Math.min(1, 7 * v.dt);
      if (e.timer <= 0) go(e, 'patrol', 0.4);
    } else if (near) {
      e.dir = v.side;
      e.vx = e.dir * 112 * v.k;
      if (e.timer <= 0 && e.ground && Math.abs(v.dx) < 210) {
        e.vy = -520;
        e.vx = e.dir * 250;
        go(e, 'rush', 0.6);
      }
    } else walkHome(e, 48);
    if (e.state === 'rush') {
      e.vx = e.dir * 250;
      if (e.timer <= 0 && e.ground) go(e, 'patrol', 0.95);
    }
    const hit = move(s, e, v.dt, true);
    if (hit.wall && near && e.ground) e.vy = -560;
    else if ((hit.wall || hit.lip) && !near) e.dir *= -1;
  },
  /** Evil twin: drifts unseen, appears behind you and slashes. */
  n: (s, e, v) => {
    if (e.state === 'patrol' || e.state === 'chase') {
      float(s, e, v.sees ? s.x - v.side * 200 : e.hx, (v.sees ? s.y : e.hy) - 20 + 26 * Math.sin(e.t * 2), 120, v.dt);
      if (v.sees && e.timer <= 0) {
        const behind = s.x + 11 - s.face * 118 - e.w / 2,
          front = s.x + 11 + s.face * 118 - e.w / 2;
        const spot = [behind, front].find((x) => !s.hits(x, s.y - 14, e.w, e.h));
        if (spot === undefined) {
          e.timer = 0.5;
          return;
        }
        s.burst(mid(e).x, mid(e).y, 0x9b6bff, 8);
        e.x = spot;
        e.y = s.y - 14;
        e.dir = Math.sign(s.x + 11 - mid(e).x) || 1;
        s.burst(mid(e).x, mid(e).y, 0xff6fb5, 14);
        go(e, 'aim', 0.5);
        aim(e, s, 480);
        sfx.alert();
      }
    } else if (e.state === 'aim') {
      if (e.timer <= 0) {
        go(e, 'rush', 0.42);
        sfx.dash();
      }
    } else if (e.state === 'rush') {
      if (glide(s, e, v.dt) || e.timer <= 0) go(e, 'stun', 0.95);
    } else {
      e.vx *= 1 - Math.min(1, 6 * v.dt);
      e.vy = 0;
      glide(s, e, v.dt);
      if (e.timer <= 0) go(e, 'patrol', Math.max(0.9, 1.7 - v.deep * 0.08));
    }
  },
};
/** Loop spider: walks around any surface, corners included, and springs at you from walls and ceilings. */
function climber(s: PlayScene, e: Enemy, v: View) {
  const falling = e.state === 'rush' || e.state === 'rest';
  if (falling) {
    if (e.state === 'rest') e.vx *= 1 - Math.min(1, 5 * v.dt);
    const vx = e.vx,
      up = e.vy < 0,
      hit = move(s, e, v.dt, false);
    if (e.state === 'rush' && (hit.wall || e.ground || (up && e.vy === 0))) {
      // Grabs whatever it hits: wall, floor or ceiling.
      e.gx = hit.wall ? Math.sign(vx) : 0;
      e.gy = hit.wall ? 0 : e.ground ? 1 : -1;
      e.vx = e.vy = 0;
      go(e, 'patrol', 0.75);
      s.burst(mid(e).x + e.gx * 14, mid(e).y + e.gy * 14, 0x8fdcff, 7);
    } else if (e.state === 'rest' && e.ground && e.timer <= 0) {
      e.vx = 0;
      go(e, 'patrol', 0.3);
    }
    return;
  }
  e.vy = e.vx = 0;
  if (e.state === 'aim') {
    if (e.timer <= 0) {
      go(e, 'rush', 2);
      // Aims where you will land, not where you are.
      const time = Math.max(0.24, Math.min(0.6, v.dist / 430));
      e.vx = Phaser.Math.Clamp(v.dx / time + s.vx * 0.3, -520, 520);
      e.vy = Phaser.Math.Clamp(v.dy / time - 875 * time, -720, 420);
      e.x -= e.gx * 3;
      e.y -= e.gy * 3;
      sfx.jump();
    }
    return;
  }
  const hunt = v.sees && (e.wave || v.dist < 320);
  // Behind a deck it keeps crawling round the edge until the way is clear.
  const clear = hunt && s.clearPath(mid(e).x, mid(e).y, s.x + 11, s.y + 12);
  if (clear && e.timer <= 0) {
    go(e, 'aim', 0.42);
    sfx.alert();
    return;
  }
  let left = (hunt ? 150 : 78) * v.k * v.dt;
  // Walks toward you along its surface when it sees you, and stays near home when it does not.
  const along = () => ({ x: e.gy * e.dir, y: -e.gx * e.dir });
  if (clear && e.t % 0.5 < v.dt) {
    const a = along();
    if (a.x * v.dx + a.y * v.dy < 0) e.dir *= -1;
  } else if (!hunt && Math.abs(e.path) > 210 && Math.sign(e.path) === e.dir) e.dir *= -1;
  for (let guard = 0; left > 0 && guard < 8; guard++) {
    const d = Math.min(left, 3),
      a = along();
    left -= d;
    if (e.y + a.y * d > (s.fl.rows.length - 1) * TILE - e.h) {
      e.dir *= -1;
      continue;
    }
    if (s.hits(e.x + a.x * d, e.y + a.y * d, e.w, e.h)) {
      // Inner corner: the wall ahead becomes the floor.
      e.gx = a.x;
      e.gy = a.y;
    } else {
      e.x += a.x * d;
      e.y += a.y * d;
      e.path += d * e.dir;
      if (!s.hits(e.x + e.gx * 5, e.y + e.gy * 5, e.w, e.h)) {
        // Outer corner: wrap around the edge.
        e.x += e.gx * 6;
        e.y += e.gy * 6;
        e.gx = -a.x;
        e.gy = -a.y;
        if (!s.hits(e.x + e.gx * 5, e.y + e.gy * 5, e.w, e.h)) {
          e.gx = 0;
          e.gy = 1;
          go(e, 'rest', 0.2);
          return;
        }
      }
    }
  }
}
/** Sniffer bat: hangs in the dark, dives in an arc, then circles and dives again. */
function bat(s: PlayScene, e: Enemy, v: View) {
  if (e.state === 'patrol') {
    e.vx = e.vy = 0;
    if (v.sees && v.dy > 20 && Math.abs(v.dx) < 235 && e.timer <= 0) {
      go(e, 'aim', 0.34);
      sfx.alert();
    }
  } else if (e.state === 'aim') {
    e.vx = e.vy = 0;
    e.dir = v.side;
    if (e.timer <= 0) {
      go(e, 'rush', 0.95);
      e.hx = e.x;
      e.path = Phaser.Math.Clamp(v.dx * 2, -430, 430);
      e.turn = Phaser.Math.Clamp(v.dy, 40, 330);
      sfx.dash();
    }
  } else if (e.state === 'rush') {
    // A half circle through the place where you stood.
    const p = 1 - Math.max(0, e.timer) / 0.95;
    e.vx = (e.path / 0.95) * v.k;
    e.vy = ((e.turn * Math.PI) / 0.95) * Math.cos(p * Math.PI) * v.k;
    e.dir = Math.sign(e.vx) || 1;
    if (Math.floor(e.t * 40) % 2) s.atmos.spark(mid(e).x, mid(e).y, -e.vx * 0.1, -20, 0xb07bff, 0.35, 2);
    if (glide(s, e, v.dt) || e.timer <= 0) go(e, 'chase', 0.75);
  } else {
    if (e.state === 'rest') e.state = 'chase';
    if (v.sees) float(s, e, s.x + Math.sin(e.t * 1.6) * 150, s.y - 128 + Math.sin(e.t * 5) * 14, 250 * v.k, v.dt);
    else float(s, e, e.x, e.y - 60, 130, v.dt);
    e.dir = v.side;
    if (e.timer > 0) return;
    if (v.sees && v.dy > 30) go(e, 'aim', 0.3);
    else if (!v.sees && s.hits(e.x, e.y - 5, e.w, e.h)) go(e, 'patrol', 0.5);
  }
}
/** False bit: lies still like treasure, then bites after you in quick hops. */
function mimic(s: PlayScene, e: Enemy, v: View) {
  if (e.state === 'patrol') {
    e.vx = 0;
    // In a locked room it gives itself away after a moment.
    if ((v.sees && v.dist < 78) || (e.wave && e.timer < -1)) pop(s, e);
  } else if (e.state === 'aim') {
    e.vx = 0;
    if (e.timer <= 0) go(e, 'chase', 0);
  } else if (e.ground) {
    e.vx *= 1 - Math.min(1, 14 * v.dt);
    if (e.timer <= 0) {
      e.dir = v.side;
      // Every third hop is a high one, over your ping.
      const high = e.shots++ % 3 === 2;
      e.vy = high ? -610 : -330;
      e.vx = e.dir * (high ? 250 : 275) * v.k;
      e.timer = high ? 0.95 : 0.52;
      if (v.dist > 620 && !e.wave) go(e, 'patrol', 0);
    }
  }
  const vx = e.vx;
  if (move(s, e, v.dt, false).wall && !e.ground) e.vx = vx;
}
/** Net worm: follows your steps under the floor and bursts out below you. */
function worm(s: PlayScene, e: Enemy, v: View) {
  if (e.state === 'patrol' || e.state === 'chase') {
    const hunt = Math.abs(v.dx) < 420 && v.dy < 60 && v.dy > -190;
    if (hunt || e.wave) e.dir = v.side;
    else if (Math.abs(e.x - e.hx) > 150) e.dir = Math.sign(e.hx - e.x);
    e.vx = e.dir * (hunt || e.wave ? 172 : 52) * v.k;
    if ((hunt || e.wave) && Math.abs(v.dx) < 20) e.vx = 0;
    const hit = move(s, e, v.dt, true);
    if ((hit.lip || hit.wall) && !hunt) e.dir *= -1;
    if (hunt && Math.floor(e.t * 16) !== Math.floor((e.t - v.dt) * 16))
      s.atmos.spark(mid(e).x, e.y + e.h, -e.dir * 40 + (Math.random() - 0.5) * 90, -70 - Math.random() * 110, 0x9fb2e6, 0.4, 1.7, true);
    if (hunt && e.ground && Math.abs(v.dx) < 46 && e.timer <= 0) {
      go(e, 'aim', 0.48);
      sfx.alert();
      tip('worm', 'האדמה רועדת! זוזו הצידה, ותקפו כשהתולעת בחוץ.');
    }
  } else if (e.state === 'aim') {
    e.vx = 0;
    move(s, e, v.dt, true);
    if (Math.floor(e.t * 30) !== Math.floor((e.t - v.dt) * 30))
      s.atmos.spark(mid(e).x + (Math.random() - 0.5) * 40, e.y + e.h, (Math.random() - 0.5) * 80, -90 - Math.random() * 190, 0xffc08a, 0.4, 1.9, true);
    if (e.timer <= 0) leap(s, e);
  } else {
    if (e.state === 'rest') e.vx *= 1 - Math.min(1, 6 * v.dt);
    move(s, e, v.dt, false);
    if (e.state === 'rush' && e.ground) go(e, 'rest', 0.85);
    else if (e.state === 'rest' && e.ground && e.timer <= 0) {
      go(e, 'patrol', 1.05);
      s.burst(mid(e).x, e.y + e.h, 0x8ea3d8, 10);
    }
  }
}
/** Firewall guard: walks behind its shield, strikes, and is open only during the blow. */
function guard(s: PlayScene, e: Enemy, v: View) {
  const near = v.sees && Math.abs(v.dy) < 100;
  if (e.state === 'patrol' || e.state === 'chase') {
    if (near) {
      // Turning takes a moment, so a quick step behind it pays.
      if (e.dir !== v.side) {
        e.turn += v.dt;
        if (e.turn > 0.42) {
          e.dir = v.side;
          e.turn = 0;
        }
      } else e.turn = 0;
      e.vx = e.dir === v.side ? e.dir * 82 * v.k : 0;
      if (Math.abs(v.dx) < 96 && e.dir === v.side && e.timer <= 0) {
        go(e, 'aim', 0.42);
        e.vx = 0;
      }
    } else walkHome(e, 44);
  } else if (e.state === 'aim') {
    e.vx = 0;
    if (e.timer <= 0) {
      go(e, 'rush', 0.24);
      e.vx = e.dir * 330;
      sfx.blade();
    }
  } else if (e.state === 'rush') {
    // The blade reaches past the shield.
    const x = mid(e).x + e.dir * 34;
    if (!s.dead && Math.abs(s.x + 11 - x) < 38 && Math.abs(v.dy) < 38) s.hurt(1, e.dir);
    if (e.timer <= 0) go(e, 'rest', 0.75);
  } else {
    e.vx *= 1 - Math.min(1, 9 * v.dt);
    if (e.timer <= 0) go(e, 'patrol', 0.3);
  }
  const hit = move(s, e, v.dt, true);
  if ((hit.wall || hit.lip) && e.state === 'patrol' && !near) e.dir *= -1;
}
/** Broadcast bomb: drifts toward you, swells and bursts. Every fault near it is hit as well. */
function puffer(s: PlayScene, e: Enemy, v: View) {
  if (e.state === 'rush') {
    // Fuse burning. Flies where the blade sent it.
    e.vy += 420 * v.dt;
    const bump = glide(s, e, v.dt),
      c = mid(e);
    s.atmos.spark(c.x, c.y, (Math.random() - 0.5) * 120, -80, 0xffa35c, 0.3, 2);
    const near = s.enemies.some((o) => o !== e && o.hp && !hiding(o) && Math.hypot(mid(o).x - c.x, mid(o).y - c.y) < 40);
    if (e.timer <= 0 || (bump && e.timer < 0.5) || near) blast(s, e);
  } else if (e.state === 'aim') {
    e.vx *= 0.96;
    e.vy *= 0.96;
    glide(s, e, v.dt);
    if (e.timer <= 0) blast(s, e);
  } else {
    if (v.sees) float(s, e, s.x - 4, s.y - 14 + Math.sin(e.t * 3) * 16, 96 * v.k, v.dt);
    else float(s, e, e.hx + 50 * Math.sin(e.t * 0.7), e.hy + 18 * Math.sin(e.t * 1.6), 60, v.dt);
    e.dir = v.side;
    if (v.sees && v.dist < 72) {
      go(e, 'aim', 0.6);
      sfx.alert();
    }
  }
}
function blast(s: PlayScene, e: Enemy) {
  const c = mid(e),
    r = 92;
  e.hp = 0;
  e.img.destroy();
  save.rooms['foe:p'] = true;
  sfx.boom();
  s.quake(0.007, 180);
  s.atmos.flash(c.x, c.y, 0xffe0b0, 3);
  s.ringAt(c.x, c.y, 0xff8f5c);
  s.burst(c.x, c.y, 0xff8f5c, 34);
  s.dropBit(c.x, c.y, 60, -260);
  if (Math.hypot(s.x + 11 - c.x, s.y + 15 - c.y) < r) s.hurt(1, s.x + 11 > c.x ? 1 : -1);
  for (const o of [...s.enemies])
    if (o.hp && o !== e && Math.hypot(mid(o).x - c.x, mid(o).y - c.y) < r + 14) strikeFoe(s, o, o.lens ? Number(o.kind) * 10 : s.vlan, 2, 'wave');
}
function aim(e: Enemy, s: PlayScene, speed: number) {
  const c = mid(e),
    a = Math.atan2(s.y + 14 - c.y, s.x + 11 - c.x);
  e.vx = Math.cos(a) * speed;
  e.vy = Math.sin(a) * speed;
  e.dir = Math.sign(e.vx) || 1;
}
function medusa(s: PlayScene, e: Enemy, v: View) {
  const id = Number(e.kind) * 10;
  e.x = e.hx + 30 * Math.sin(e.t * 0.9);
  e.y = e.hy + 14 * Math.sin(e.t * 2);
  if (e.state === 'aim') {
    if (e.timer <= 0) {
      const c = mid(e),
        a = Math.atan2(e.vy, e.vx);
      for (const d of v.deep >= 5 ? [-0.24, 0, 0.24] : [0]) fire(s, c.x, c.y, a + d, calm() ? 170 : 228, id);
      go(e, 'rest', 1.25);
      sfx.volley();
    }
  } else if (e.timer <= 0 && v.dist < 340) {
    aim(e, s, 228);
    go(e, 'aim', 0.68);
    sfx.alert();
  }
}

function dress(s: PlayScene, e: Enemy, F: Form) {
  const c = mid(e),
    aiming = e.state === 'aim',
    rush = e.state === 'rush';
  let frame = e.awake ? Math.floor(e.t * (F.fly ? 13 : 9)) % 4 : 0;
  if (e.kind === 'h') frame = !e.ground ? (e.vy < 0 ? 2 : 3) : aiming ? 1 : e.vx && e.t % 0.3 < 0.15 ? 3 : 0;
  if (e.kind === 'r' && e.state === 'stun') frame = 0;
  if (e.kind === 'w') frame = e.state === 'patrol' || (e.state === 'aim' && e.gy < 0) ? 0 : 1 + ([0, 1, 2, 1][Math.floor(e.t * 15) % 4] as number);
  if (e.kind === 'w' && e.state === 'rush') e.gy = 1;
  if (e.kind === 'w' && e.state === 'patrol') e.gy = -1;
  if (e.kind === 'i') frame = e.state === 'patrol' ? 0 : !e.ground ? 2 : e.state === 'aim' ? 1 : 1 + 2 * (Math.floor(e.t * 10) % 2);
  if (e.kind === 'q') frame = rush ? 3 : aiming ? 2 : e.vx ? Math.floor(e.t * 6) % 2 : 0;
  if (e.kind === 'p') frame = rush ? (Math.floor(e.t * 16) % 2) + 2 : aiming ? (e.timer < 0.3 ? 3 : 2) : Math.floor(e.t * 3) % 2;
  if (e.kind === 'u') frame = hiding(e) ? 0 : 1 + (Math.floor(e.t * 9) % 3);
  let sx = F.size,
    sy = F.size;
  if (aiming && !F.fly) {
    sy *= 0.84;
    sx *= 1.08;
  }
  if (e.kind === 'm' || e.kind === 'k') {
    const w = Math.sin(e.t * 9) * 0.05 + (e.ground ? 0 : -0.1);
    sx *= 1 + w;
    sy *= 1 - w;
  }
  // Ground sprites stand on the bottom edge of their body. The art has a small margin under the feet.
  const y = F.fly ? c.y + Math.sin(e.t * 4) * 3 : e.y + e.h - sy * 0.5 + F.size * (e.kind === 'e' ? 0.19 : e.kind === 'h' ? 0.18 : e.kind === 'i' ? (e.state === 'patrol' ? 0.16 : 0.1) : e.kind === 'u' ? 0.07 : e.kind === 'q' ? 0.09 : 0.13);
  if (e.kind === 's') {
    // Feet follow the surface. The body eases round corners instead of snapping.
    const to = e.state === 'rush' ? 0 : Math.atan2(-e.gx, e.gy);
    e.turn = Phaser.Math.Angle.RotateTo(e.turn, to, 0.075);
    const off = 21;
    e.img
      .setTexture(F.tex + frame)
      .setPosition(c.x + Math.sin(e.turn) * off, c.y - Math.cos(e.turn) * off + (e.state === 'aim' ? Math.sin(e.t * 60) * 1.4 : 0))
      .setDisplaySize(F.size, F.size * (e.state === 'aim' ? 0.82 : 1))
      .setFlipX(e.state === 'rush' ? e.vx < 0 : e.dir < 0)
      .setRotation(e.turn)
      .setAlpha(e.awake ? 1 : 0.66);
    if (e.flash > 0.08) e.img.setTintFill(0xffffff);
    else if (aiming) e.img.setTint(0xff9a99);
    else e.img.clearTint();
    return;
  }
  let turn = 0;
  if (e.kind === 'w' && rush) turn = Phaser.Math.Clamp(e.vy * 0.0011 * e.dir, -0.6, 0.6);
  if (e.kind === 'f' && rush) turn = e.vy * e.dir * 0.001;
  if (e.kind === 'v') turn = e.dir * (aiming ? 0.3 : 0.06 * Math.sin(e.t * 5));
  if (e.kind === 'r') turn = e.state === 'stun' ? Math.sin(e.t * 22) * 0.07 : rush ? e.dir * 0.09 : 0;
  if (e.kind === 'n' && rush) turn = e.dir * 0.3;
  const hidden = e.kind === 'n' && (e.state === 'patrol' || e.state === 'chase');
  e.img
    .setTexture(F.tex + frame)
    .setPosition(c.x, y)
    .setDisplaySize(sx, sy)
    .setFlipX(e.dir < 0)
    .setRotation(turn)
    .setAlpha(!e.awake ? 0.66 : hidden ? 0.13 + 0.07 * Math.sin(e.t * 9) : 1);
  if (e.flash > 0.08) e.img.setTintFill(0xffffff);
  else if (aiming) e.img.setTint(0xff9a99);
  else if (e.state === 'stun') e.img.setTint(0xffe9a8);
  else e.img.clearTint();
  if (e.lens) e.lens.setPosition(c.x, y - 5);
}

function touch(s: PlayScene, e: Enemy, dx: number) {
  if (s.dead || s.x >= e.x + e.w || s.x + 22 <= e.x || s.y >= e.y + e.h || s.y + 30 <= e.y) return;
  if (e.kind === 'n' && e.state !== 'rush') return;
  if (hiding(e) || e.kind === 'p') return;
  if (s.dashT > 0) {
    if (save.abilities.flare && strikeFoe(s, e, s.vlan, 1, 'dash')) s.dashCd = 0;
    return;
  }
  if (e.lens) return;
  if (s.vy > 65 && s.y + 30 - e.y < 15) {
    strikeFoe(s, e, s.vlan, 1, 'stomp');
    s.bounce();
    return;
  }
  if (e.flash > 0 || e.state === 'stun') return;
  s.hurt(1, dx > 0 ? 1 : -1);
}

/** Warnings, health pips and sleep marks drawn over the faults. */
export function drawFoes(s: PlayScene, g: Phaser.GameObjects.Graphics, t: number) {
  for (const e of s.enemies) {
    if (!e.hp || Math.abs(e.x - s.x) > 620) continue;
    const { x, y } = mid(e);
    if (e.lens) g.lineStyle(2, vlanById(Number(e.kind) * 10).color, 0.7).strokeCircle(x, y, 35 + Math.sin(t * 4) * 2);
    if (!e.awake) {
      for (let i = 0; i < 3; i++)
        g.fillStyle(0xcfeaff, 0.55).fillCircle(x + 7 + i * 5, y - 22 - i * 3 + Math.sin(t * 3), 2 - i * 0.4);
      continue;
    }
    if (e.max > 1 && e.hp < e.max && e.kind !== 'p')
      for (let i = 0; i < e.max; i++)
        g.fillStyle(i < e.hp ? 0xff7f94 : 0x2a2f4c, 0.95).fillRoundedRect(x - e.max * 5 + i * 10, e.y - 20, 8, 4, 2);
    if (e.kind === 'w' && e.gy < 0) {
      // Two eyes in the dark give the bat away.
      const o = 0.45 + 0.4 * Math.sin(t * 2.2 + e.hx);
      g.fillStyle(0xff7a5a, e.state === 'aim' ? 1 : o).fillCircle(x - 6, y + 20, 2).fillCircle(x + 6, y + 20, 2);
    }
    if (e.state === 'aim') {
      g.lineStyle(2.4, 0xff6478, 0.9).strokeCircle(x, y, 24 + Math.max(0, e.timer) * 26);
      if (e.kind === 'r')
        for (let i = 1; i < 12; i++) {
          const u = x + e.dir * (30 + i * 26);
          g.fillStyle(0xff8a6a, 0.85 - i * 0.065).fillTriangle(u, e.y + 16, u, e.y + 34, u + e.dir * 13, e.y + 25);
        }
      else if (e.kind !== 'h' && e.kind !== 'k' && e.kind !== 'e' && !'swiuqp'.includes(e.kind))
        for (let i = 1; i < 10; i++)
          g.fillStyle(0xffb287, 1 - i * 0.078).fillCircle(x + e.vx * i * 0.045, y + e.vy * i * 0.045, 2);
      g.fillStyle(0xffce79)
        .fillRect(x - 2, e.y - 33, 4, 10)
        .fillCircle(x, e.y - 18, 2.4);
    } else if (e.state === 'rush' && (F2.has(e.kind) || e.kind === 'r'))
      g.fillStyle(0xff4477, 0.5).fillTriangle(x - 7, y - 12, x + 7, y + 12, x - e.vx * 0.2, y - (e.kind === 'r' ? 0 : e.vy * 0.2));
    else if (e.state === 'stun')
      for (let i = 0; i < 3; i++) {
        const a = t * 5 + i * 2.09;
        g.fillStyle(0xffe27a).fillCircle(x + Math.cos(a) * 20, e.y - 12 + Math.sin(a) * 6, 2.6);
      }
  }
}
const F2 = new Set<Kind>(['f', 'e', 'k', 'n']);
