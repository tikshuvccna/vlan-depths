/**
 * The floors of the tower. Maps are built from code (so widths always match) into rows of characters, one per 32 px tile.
 *  # solid   ^ spikes   o coin   K knowledge card   S save socket   L lesson terminal   N sleeping guard (talk)   T sign
 *  1 2 3 prism medusae (VLAN 10/20/30)   e echo (walker)   f flier   Z boss   U stairs up   X stairs down   g gate (opens by a condition)
 *  a b c d  doors of VLAN 10 / 20 / 30 / 99 (pass only if your colour matches)   A B C D  colour sockets (need the paint ability)
 *  q firewall guard   p broadcast bomb   j jar   * pogo lantern   J bit magnet   Y golden heart   $ hall of guardians
 *  r ram   v flood wasp   t broadcast turret   h port crab   m address thief   n evil twin   y first guardian's gate   G trial chip
 */
export const TILE = 32;
export const ROWS = 20;
/** Moving parts, in tile units. A car carries the courier, a press crushes, a beam burns other VLANs, a blink deck follows a radio channel. */
export type Machine =
  | { kind: 'car'; a: [number, number]; b: [number, number]; w: number; period: number }
  | { kind: 'press'; x: number; top: number; bottom: number; period: number; phase: number }
  | { kind: 'beam'; x: number; top: number; bottom: number; vlan: number }
  | { kind: 'blink'; x: number; y: number; w: number; ch: 0 | 1 | 2 };
/** The guardian of a floor. `arena` is the first tile of its room and `end` the last one. */
export interface BossRoom {
  id: string;
  name: string;
  arena: number;
  end: number;
  deck: number;
  hp: number;
  shield: boolean;
  /** Column of the door that closes behind the courier. */
  lock: number;
}
/** Waves of foes. Each entry is a string of enemy letters. */
export interface Trial {
  waves: string[];
  chip?: string;
  endless?: boolean;
}
export interface Floor {
  tier: number;
  machines?: Machine[];
  boss?: BossRoom;
  trial?: Trial;
  id: string;
  parent?: string;
  chapter?: Chapter;
  starVlans?: Record<number, number>;
  title: string;
  sub: string;
  mood: string;
  w: number;
  rows: string[];
  sky: [number, number];
  accent: number;
  up?: string;
  down?: string;
  gate?: { lesson?: string; boss?: string; text: string };
}
class G {
  r: string[][];
  constructor(
    public w: number,
    public h = ROWS,
  ) {
    this.r = Array.from({ length: h }, () => Array(w).fill('.'));
  }
  set(x: number, y: number, ch: string): this {
    if (x >= 0 && x < this.w && y >= 0 && y < this.h) this.r[y][x] = ch;
    return this;
  }
  fill(x: number, y: number, w: number, h: number, ch = '#'): this {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, ch);
    return this;
  }
  ground(x0: number, x1: number): this {
    return this.fill(x0, 17, x1 - x0 + 1, 3);
  }
  plat(x: number, y: number, w: number): this {
    return this.fill(x, y, w, 1);
  }
  coins(x: number, y: number, n: number, dx = 1): this {
    for (let i = 0; i < n; i++) this.set(x + i * dx, y, 'o');
    return this;
  }
  rows(): string[] {
    return this.r.map((row) => row.join(''));
  }
}

function lobby(): Floor {
  const g = new G(52).ground(0, 51).fill(0, 0, 52, 2).fill(0, 0, 1, 20).fill(51, 0, 1, 20);
  g.set(9, 16, 'P').set(9, 11, 'Q').set(26, 16, 'H').set(41, 16, '$');
  g.set(3, 16, 'S').set(8, 16, 'T').set(14, 16, 'N').set(24, 16, 'L').set(47, 16, 'X');
  g.plat(16, 14, 3).coins(16, 13, 3).plat(20, 12, 3).coins(20, 11, 3);
  g.plat(30, 14, 3).plat(34, 12, 3).plat(38, 10, 3).plat(42, 12, 3);
  g.coins(31, 13, 2).coins(35, 11, 2).set(39, 9, 'K').coins(43, 11, 2).coins(10, 15, 3).coins(18, 15, 3, 2);
  return {
    id: 'lobby',
    tier: 0,
    title: 'הלובי',
    sub: 'למעלה העיר, למטה המגדל',
    mood: 'lobby',
    w: 52,
    rows: g.rows(),
    sky: [0x1a1230, 0x3a2350],
    accent: 0xffa94d,
    down: 'f1',
  };
}
function f1(): Floor {
  const W = 186,
    g = new G(W)
      .fill(0, 0, W, 2)
      .fill(0, 0, 1, 20)
      .fill(W - 1, 0, 1, 20);
  g.ground(0, 16)
    .ground(20, 34)
    .ground(38, 60)
    .ground(61, 90)
    .ground(94, 118)
    .ground(123, 131)
    .ground(136, W - 1);
  g.set(63, 16, 'P').set(63, 11, 'Q').set(98, 16, 'H');
  g.plat(7, 14, 3).plat(11, 11, 3).coins(7, 13, 3).coins(11, 10, 3);
  g.plat(79, 10, 3).plat(84, 8, 4).coins(79, 9, 3).coins(84, 7, 4).set(86, 5, 'f');
  g.set(2, 16, 'U').set(6, 16, 'S').set(12, 16, 'e').coins(9, 15, 3);
  g.coins(17, 14, 3)
    .fill(26, 15, 3, 2)
    .set(23, 16, 'e')
    .set(31, 16, 'e')
    .set(30, 12, 'f')
    .coins(25, 13, 2)
    .coins(30, 13, 2);
  g.coins(35, 14, 3).plat(40, 14, 3).plat(45, 12, 3).plat(48, 10, 3).set(49, 9, 'K').coins(41, 13, 2).coins(46, 11, 2);
  g.set(52, 16, '^').set(53, 16, '^').set(58, 16, 'S').coins(55, 14, 3);
  g.set(70, 16, 'e').set(74, 16, 'e').set(78, 16, 'e').set(76, 12, 'f').coins(66, 15, 3).coins(82, 15, 3, 2);
  g.plat(67, 15, 3).plat(72, 13, 5).coins(73, 12, 3);
  g.coins(91, 14, 3).set(96, 16, 'S').set(100, 16, 'L').fill(105, 2, 1, 15, 'g');
  g.set(28, 14, 'e').set(43, 13, 'e').set(56, 16, 't').set(47, 7, 'f').set(87, 16, 'e').set(89, 11, 'f');
  // Past the lesson gate: the echo gallery and the first guardian
  g.set(110, 16, 'e').set(114, 16, 'e').set(117, 11, 'f').coins(119, 14, 4);
  g.set(130, 16, 'S').set(126, 16, 't').plat(124, 13, 3).coins(124, 12, 3).coins(132, 14, 4).plat(129, 10, 4).coins(129, 9, 4);
  g.set(139, 16, 'e').set(142, 16, 'r').set(140, 10, 'f').set(146, 10, 'f').set(147, 16, 'e');
  g.plat(141, 13, 4).coins(141, 12, 4);
  g.set(153, 16, 'S').plat(160, 14, 3).plat(172, 14, 3).set(166, 11, 'Z').fill(181, 2, 1, 15, 'y').set(183, 16, 'X');
  return {
    id: 'f1',
    tier: 1,
    boss: {
      id: 'flood',
      name: 'שטף ההד',
      arena: 154,
      end: 180,
      deck: 17,
      hp: 42,
      shield: false,
      lock: 155,
    },
    title: 'קומת האפור',
    sub: 'רשת שטוחה: כל הנפה נשמעת בכל מקום',
    mood: 'gray',
    w: W,
    rows: g.rows(),
    sky: [0x14161f, 0x2a2f3d],
    accent: 0x9aa3b5,
    up: 'lobby',
    down: 'f2',
    gate: { lesson: 'l30', text: 'השער נעול. לימדו את שיעור 30 בטרמינל כדי לפתוח אותו.' },
  };
}
function f2(): Floor {
  const W = 152,
    g = new G(W)
      .fill(0, 0, W, 2)
      .fill(0, 0, 1, 20)
      .fill(W - 1, 0, 1, 20);
  g.ground(0, 150);
  g.set(29, 16, 'P').set(29, 11, 'Q').set(7, 16, 'H');
  g.plat(35, 12, 3).coins(35, 11, 3).plat(39, 9, 3).coins(39, 8, 3);
  // region 1: arrival, first socket and the green door
  g.plat(14, 14, 3).coins(14, 13, 3).plat(18, 12, 3).coins(18, 11, 3);
  g.set(2, 16, 'U').set(5, 16, 'S').set(11, 16, 'A').set(16, 16, 'e').coins(7, 15, 3, 2);
  g.fill(22, 2, 1, 15, 'a').set(20, 9, '1').set(60, 12, '2').set(105, 12, '3');
  // region 2: green side, then the cyan door
  g.set(24, 16, 'A')
    .set(26, 16, 'B')
    .coins(28, 15, 3)
    .fill(32, 15, 3, 2)
    .set(37, 16, 'e')
    .set(40, 12, 'f')
    .coins(33, 13, 2);
  g.set(42, 16, 'A').set(43, 16, 'B').fill(44, 2, 1, 15, 'b');
  // region 3: cyan side, closet behind the pink door, then the pink door
  g.set(46, 16, 'B')
    .set(47, 16, 'C')
    .set(48, 16, 'S')
    .set(52, 16, 'e')
    .set(56, 16, '^')
    .set(57, 16, '^')
    .plat(53, 14, 5)
    .coins(54, 13, 3);
  g.set(62, 16, 'e').set(66, 16, 'C');
  // Both directions have a staircase over the optional pink vault.
  g.plat(62, 14, 3).plat(66, 12, 3).coins(62, 13, 3).coins(66, 11, 3);
  g.plat(79, 12, 3).plat(82, 14, 2).coins(79, 11, 3).coins(82, 13, 2);
  g.coins(71, 9, 6).set(75, 7, 'f');
  g.fill(70, 10, 8, 7, '#')
    .fill(71, 14, 6, 3, '.')
    .fill(70, 14, 1, 3, 'c')
    .set(73, 16, 'K')
    .coins(72, 15, 4)
    .set(75, 16, 'o');
  g.set(80, 16, 'B').set(81, 16, 'C').fill(84, 2, 1, 15, 'c');
  // region 4: pink side, platforms over spikes, then the yellow door
  g.set(86, 16, 'C')
    .set(87, 16, 'D')
    .set(88, 16, 'S')
    .plat(92, 15, 3)
    .plat(97, 13, 3)
    .plat(102, 15, 3)
    .coins(93, 14, 2)
    .coins(98, 12, 2)
    .coins(103, 14, 2);
  for (let x = 90; x <= 104; x++) g.set(x, 16, '^');
  g.set(95, 11, 'f').set(108, 16, 'C').set(109, 16, 'D').fill(112, 2, 1, 15, 'd');
  g.set(30, 16, 'e').set(39, 16, 'e').set(36, 6, 'f');
  g.set(50, 11, 'v').set(59, 16, 'e').set(64, 16, 'h').set(68, 16, 'e').set(78, 16, 'e').set(72, 5, 'v');
  g.set(107, 16, 'h').set(100, 8, 'f').set(82, 9, 'f');
  // region 5: the boss arena (sockets on both sides and the middle)
  g.set(114, 16, 'D').set(116, 16, 'S').set(118, 16, 'A').set(131, 16, 'B').set(144, 16, 'C').set(130, 10, 'Z');
  g.fill(147, 2, 1, 15, 'g').set(149, 16, 'X');
  return {
    id: 'f2',
    tier: 2,
    boss: {
      id: 'colorManager',
      name: 'מנהל הצבעים',
      arena: 114,
      end: 146,
      deck: 17,
      hp: 48,
      shield: true,
      lock: 117,
    },
    title: 'קומת הצבעים',
    sub: 'דלת נפתחת רק לצבע שלה',
    mood: 'color',
    w: W,
    rows: g.rows(),
    sky: [0x0d1b2a, 0x1b3a52],
    accent: 0x35c8ff,
    up: 'f1',
    down: 'f3',
    gate: { boss: 'colorManager', text: 'השער נפתח כשמנהל הצבעים נופל.' },
  };
}
// P is a hidden passage, Q a ceiling switch, H a workshop and R a memory shard.
export const PASSAGES: Record<string, string> = {
  lobby: 'spire',
  f1: 'echo',
  f2: 'prism',
  f3: 't3',
  f4: 't4',
  f5: 't5',
  f6: 't6',
  f7: 't7',
  f8: 'abyss',
};
export const MEMORIES: Record<string, string> = {
  spire: 'בליל השטף טיפסתי לכאן. מעל העיר עוד נצנצו שלושה כוכבים, אחד לכל רשת.',
  echo: 'ההד נשא הודעה אחת לכל החדרים בבת אחת. לרגע שכחתי איזה מהקולות שלי.',
  prism: 'הפרדתי את הרשתות כדי שהקולות יישמעו שוב. למנהל השארתי מפתח, ולך את הפנס.',
};
function chamber(parent: Floor, title: string, sub: string, accent: number): Floor {
  const id = PASSAGES[parent.id],
    w = 36;
  const g = new G(w)
    .fill(0, 0, w, 2)
    .fill(0, 0, 1, 20)
    .fill(w - 1, 0, 1, 20)
    .ground(0, w - 1);
  g.set(2, 16, 'P').set(33, 16, 'P');
  if (id === 'spire') {
    // The hanging wall leaves a ground-level entrance to the vertical shaft.
    g.fill(10, 4, 1, 11).fill(15, 7, 4, 10).coins(15, 6, 4);
    for (let i = 0; i < 5; i++) g.set(i % 2 ? 11 : 14, 15 - 2 * i, 'o');
    g.plat(22, 9, 3).coins(22, 8, 3).plat(28, 7, 4).set(30, 6, 'R');
    g.plat(20, 14, 3).plat(25, 12, 3).coins(25, 11, 3);
  } else if (id === 'echo') {
    g.set(6, 11, 'Q').plat(10, 14, 3).coins(10, 13, 3);
    g.plat(15, 11, 3).set(16, 5, 'Q').coins(15, 10, 3);
    g.set(14, 16, 'e').set(18, 16, 'e').set(21, 16, 'e').set(20, 8, 'f');
    g.plat(21, 14, 3).set(22, 8, 'Q').coins(21, 13, 3);
    g.fill(26, 2, 1, 15, 'g').plat(29, 14, 3).set(30, 13, 'R');
  } else {
    g.set(4, 16, 'A').set(7, 11, 'Q').set(10, 16, 'B').set(15, 8, 'Q').set(20, 16, 'C').set(24, 11, 'Q');
    g.fill(12, 16, 7, 1, '^').plat(14, 14, 3).coins(14, 13, 3).set(18, 9, '2');
    g.set(22, 16, 'e').fill(27, 2, 1, 15, 'g').set(30, 16, 'R');
  }
  return {
    id,
    tier: { spire: 0, echo: 1, prism: 2 }[id]!,
    w,
    title,
    sub,
    accent,
    starVlans: id === 'prism' ? { 7: 10, 15: 20, 24: 30 } : undefined,
    rows: g.rows(),
    mood: parent.mood,
    sky: parent.sky,
    parent: parent.id,
  };
}
// Positions are tile coordinates. A link connects two walkable endpoints.
// | lesson seal, = fault seal, ! repair, O transport, ~ wave bridge, W updraft, * beacon.
export interface Link {
  a: [number, number];
  b: [number, number];
  mode: 'rail' | 'route';
  tag?: number;
}
export interface Chapter {
  num: number;
  lesson: string;
  boss: string;
  name: string;
  arena: number;
  deck: number;
  links: Link[];
  message: string;
  hint: string;
}
const zones = [
  [
    'פיר המסילות',
    'rail',
    'חד־הקרן',
    0x5abaff,
    'תג אחד נושא את שם הבית. המסילה נושאת את כולם.',
    'עלו על המסילה המוארת ולחצו שימוש. בראש הפיר קפצו בין הקירות.',
  ],
  [
    'חדר הנתב',
    'compass',
    'התורגמן',
    0x4af0bf,
    'שתי ערים, שתי רשתות. השער יודע לאן לשלוח את האור.',
    'בחרו בפורט את צבע המקור שכתוב על השער. עברו דרכו אל הרשת הבאה.',
  ],
  [
    'מרתף הפורטים',
    'forge',
    'מציף הכתובות',
    0xff634c,
    'מישהו מחקה כל כתובת במגדל. החזירו את הפורטים לפעולה.',
    'הפעילו את לוחות הברק ליד המחסומים האדומים לאחר סילוק ההתקן הזר.',
  ],
  [
    'ים התדרים',
    'storm',
    'ענן הרעש',
    0xd48aff,
    'כאן שומעים גם את השבילים שנעלמו.',
    'הניפו את החרב ליד קווי הגל כדי לייצב גשרים. חזרו על הפעולה בכל מקטע.',
  ],
  [
    'גג השחר',
    'eclipse',
    'ליקוי השטף',
    0xffbe67,
    'האור האחרון נבלע בליקוי. קשת מחכה לאות מהגג.',
    'קפצו לתוך עמודי הרוח ורחפו עד הקצה. עברו ימינה מעל החומה.',
  ],
] as const;

function tower(num: number): Floor {
  const [title, boss, name, accent, message, hint] = zones[num - 3];
  const [w, h, start, deck] = (
    {
      3: [178, 44, 41, 20],
      4: [180, 42, 32, 17],
      5: [180, 48, 12, 44],
      6: [180, 40, 36, 16],
      7: [190, 56, 53, 13],
    } as Record<number, number[]>
  )[num];
  // `wing` is where the climb ends and the machine wing begins.
  const arena = w - 31,
    wing = [79, 85, 87, 81, 89][num - 3],
    links: Link[] = [],
    machines: Machine[] = [];
  const car = (a: [number, number], b: [number, number], period: number, w = 4) =>
    machines.push({ kind: 'car', a, b, w, period });
  const press = (x: number, phase: number, period = 2.7) =>
    machines.push({ kind: 'press', x, top: deck - 7, bottom: deck, period, phase });
  const beam = (x: number, top: number, bottom: number, vlan: number) =>
    machines.push({ kind: 'beam', x, top, bottom, vlan });
  const blink = (x: number, y: number, ch: 0 | 1 | 2, w = 3) => machines.push({ kind: 'blink', x, y, w, ch });
  const g = new G(w, h)
    .fill(0, 0, w, 2)
    .fill(0, 0, 1, h)
    .fill(w - 1, 0, 1, h);
  const pad = (a: number, b: number, y: number) => g.fill(a, y, b - a + 1, 2);
  const stair = (x: number, y: number, n = 4) => g.plat(x, y, n).coins(x, y - 1, n);
  const link = (a: Link['a'], b: Link['b'], tag?: number) => {
    links.push({ a, b, tag, mode: tag ? 'route' : 'rail' });
    g.set(...a, 'O').set(...b, 'O');
  };
  const pit = (a: number, b: number, y = deck + 6) => g.fill(a, y, b - a + 1, 1, '^').fill(a, y + 1, b - a + 1, 2);
  const secret = (x: number, y: number, star: number) => g.set(x, y - 1, 'P').set(x, star, 'Q');
  const o = wing;
  const shaft = (x: number, base: number, top: number) => {
    g.fill(x, top - 3, 1, base - top + 1).fill(x + 5, top, 3, base - top + 1);
    for (let y = base - 2; y > top; y -= 3) g.set(x + 1 + (y % 2) * 3, y, 'o');
  };
  pad(1, 19, start);
  g.set(2, start - 1, 'U')
    .set(5, start - 1, 'S')
    .set(9, start - 1, 'L')
    .fill(12, 2, 1, start - 2, '|');
  g.set(14, start - 1, 'T').coins(6, start - 2, 3);
  if (num === 3) {
    pad(13, 28, 24);
    link([17, 40], [17, 23]);
    g.set(23, 23, 'e').set(26, 23, 'S');
    stair(30, 21);
    stair(35, 18);
    pad(40, 49, 17);
    shaft(44, 17, 7);
    g.set(42, 14, 'f').set(50, 6, 'K');
    pad(53, 59, 10);
    g.set(56, 9, 'S');
    pad(53, 64, 27);
    g.set(57, 26, 'e').set(61, 26, 'e');
    link([58, 9], [58, 26]);
    stair(49, 24, 3);
    pad(44, 46, 21);
    g.set(45, 20, 'I');
    stair(66, 25);
    stair(71, 22);
    pad(76, o + 2, 20);
    g.set(69, 20, 'f').set(78, 19, 'H');
    g.set(20, 23, 'e').set(33, 17, 'v').set(47, 16, 'r').set(55, 9, 'e').set(63, 26, 'e').set(60, 22, 'f').set(73, 17, 'v');
    // Freight wing: trams over the shaft
    pit(o + 3, o + 57);
    car([o + 4, 20], [o + 14, 20], 7);
    pad(o + 19, o + 27, 20);
    g.set(o + 20, 19, 'S').set(o + 25, 19, 't').set(o + 12, 14, 'v');
    secret(o + 22, 20, 14);
    car([o + 29, 20], [o + 29, 10], 6.4);
    pad(o + 34, o + 47, 10);
    g.set(o + 38, 9, 'r').set(o + 45, 9, 'e').set(o + 41, 5, 'v').coins(o + 35, 8, 5, 2);
    car([o + 49, 10], [o + 55, 17], 6);
    g.set(o + 53, 7, 'f').coins(o + 50, 7, 3, 2);
    pad(o + 59, arena, 20);
    g.set(o + 63, 19, 'r').set(o + 66, 15, 'v');
  } else if (num === 4) {
    pad(20, 31, 32);
    g.set(17, 31, 'A').set(21, 31, 'e');
    stair(23, 29);
    pad(28, 31, 26);
    g.fill(32, 2, 2, h - 2);
    pad(34, 45, 12);
    link([29, 25], [36, 11], 10);
    g.set(39, 11, 'S').set(43, 11, 'f');
    stair(47, 15);
    stair(52, 18);
    stair(42, 9, 3);
    pad(47, 50, 6);
    g.set(49, 5, 'I');
    pad(44, 66, 31);
    g.set(46, 30, 'K').set(50, 30, 'e').set(56, 30, 'B').set(60, 30, 'e');
    stair(58, 21);
    stair(62, 24);
    g.set(64, 19, 'f');
    g.fill(67, 2, 2, h - 2);
    pad(69, 80, 30);
    link([64, 30], [71, 29], 20);
    g.set(74, 29, 'S');
    shaft(75, 30, 20);
    stair(83, 18);
    pad(86, o + 14, 17);
    g.set(24, 31, 'm').set(30, 25, 'h').set(41, 11, 'm').set(49, 12, 'v').set(53, 30, 'm').set(63, 30, 'h').set(77, 25, 'v');
    // Routing wing: burning sub-interfaces. Only the matching VLAN walks through.
    g.set(o + 4, 16, 'A').set(o + 12, 16, 't').set(o + 9, 10, 'v');
    beam(o + 7, 2, 17, 10);
    pit(o + 15, o + 18);
    g.coins(o + 15, 14, 4);
    pad(o + 19, o + 32, 17);
    g.set(o + 21, 16, 'S').set(o + 23, 16, 'C').set(o + 28, 16, 'm');
    beam(o + 25, 2, 17, 30);
    g.fill(o + 33, 2, 2, h - 2);
    pad(o + 35, o + 45, 8);
    link([o + 31, 16], [o + 37, 7], 30);
    g.set(o + 41, 7, 'h').set(o + 44, 7, 'm').set(o + 43, 4, 'v');
    secret(o + 39, 8, 3);
    g.plat(o + 48, 11, 3).coins(o + 48, 10, 3).plat(o + 52, 14, 3).coins(o + 52, 13, 3);
    pit(o + 46, o + 54, 23);
    pad(o + 55, arena, 17);
    g.set(o + 56, 16, 'B').set(o + 62, 16, 'r');
    beam(o + 59, 2, 17, 20);
  } else if (num === 5) {
    pad(20, 24, 12);
    g.set(18, 11, '!').fill(22, 2, 1, 10, '=');
    stair(26, 15);
    stair(32, 18);
    stair(38, 21);
    g.set(30, 11, 'f').set(35, 14, 'f');
    pad(27, 53, 29);
    g.set(28, 28, 'K').set(35, 28, 'e').set(39, 28, 'e').set(43, 28, 'S').set(48, 28, '!');
    g.fill(52, 2, 1, 27, '=');
    pad(56, 61, 33);
    g.set(59, 32, 'e');
    stair(64, 36);
    pad(55, arena, 44);
    g.set(59, 43, 'H').set(63, 43, 'e').set(68, 43, 'e').set(72, 43, 'e').set(79, 43, '!');
    g.fill(83, 2, 1, 42, '=').set(76, 41, 'f');
    stair(69, 35, 3);
    g.plat(74, 32, 4);
    g.set(76, 31, 'I');
    g.set(21, 11, 'e').set(41, 28, 'm').set(33, 28, 'h').set(46, 28, 'm').set(60, 32, 'h').set(66, 43, 'h').set(74, 43, 'm').set(70, 37, 'v');
    // Press hall: a roofed corridor under five crushers
    g.fill(o + 6, 2, 1, 33).fill(o + 6, 34, 44, 3);
    for (const [i, x] of [o + 9, o + 15, o + 21, o + 34, o + 40].entries()) press(x, (i * 0.37) % 1);
    g.set(o + 3, 43, 'h').set(o + 13, 43, 'm').set(o + 19, 43, 'e').coins(o + 9, 42, 3).coins(o + 15, 42, 3).coins(o + 21, 42, 3);
    g.set(o + 27, 43, 'S').set(o + 31, 43, 't').set(o + 38, 43, 'm').set(o + 45, 43, 'r');
    secret(o + 29, 44, 38);
    g.set(o + 48, 43, '!').fill(o + 52, 2, 1, 42, '=').set(o + 57, 43, 'h').set(o + 55, 39, 'v');
    g.plat(69, 41, 4).coins(69, 40, 4).plat(74, 38, 4).coins(74, 37, 4);
  } else if (num === 6) {
    const wave = (x: number, y: number, len = 4) => g.fill(x, y, len, 1, '~').coins(x, y - 1, len);
    wave(21, 33);
    wave(26, 30);
    wave(31, 27);
    pad(36, 46, 25);
    g.set(38, 24, 'S').set(42, 24, 'e').set(34, 21, 'f');
    wave(48, 22);
    wave(53, 19);
    pad(58, 64, 16);
    g.set(61, 15, 'S').set(56, 14, 'f');
    pad(38, 58, 36);
    g.set(40, 35, 'K').set(48, 35, 'e');
    link([55, 35], [59, 15]);
    stair(50, 33, 3);
    g.plat(45, 30, 3);
    g.set(46, 29, 'I');
    wave(66, 18);
    wave(71, 20);
    wave(76, 18);
    g.set(73, 14, 'f');
    pad(80, o + 2, 16);
    g.set(39, 24, 'n').set(45, 24, 'h').set(28, 25, 'v').set(51, 17, 'v').set(63, 15, 'n').set(43, 35, 'n').set(53, 35, 'h');
    // Channel wing: decks that exist only while their channel is on the air
    pit(o + 3, o + 58);
    blink(o + 4, 16, 0);
    blink(o + 9, 15, 1);
    blink(o + 14, 16, 2);
    pad(o + 19, o + 29, 16);
    g.set(o + 20, 15, 'S').set(o + 26, 15, 'n').set(o + 28, 15, 't').set(o + 11, 9, 'v').coins(o + 9, 13, 3);
    secret(o + 23, 16, 10);
    blink(o + 31, 14, 0);
    blink(o + 36, 12, 1);
    blink(o + 41, 10, 2);
    g.set(o + 38, 6, '2').coins(o + 36, 10, 3);
    pad(o + 46, o + 54, 9);
    g.set(o + 49, 8, 'n').set(o + 52, 8, 'h').set(o + 50, 4, 'f');
    blink(o + 56, 11, 0, 4);
    pad(o + 60, arena, 16);
    g.set(o + 64, 15, 'n').set(o + 66, 11, 'v');
  } else {
    const wind = (x: number, bottom: number, top: number) => g.fill(x, top - 3, 4, bottom - top + 3, 'W');
    wind(16, 53, 40);
    pad(20, 31, 40);
    g.set(23, 39, 'S').set(27, 39, 'e');
    stair(33, 37);
    stair(38, 34);
    pad(43, 52, 32);
    g.set(46, 31, 'f');
    wind(49, 32, 21);
    pad(53, 67, 21);
    g.set(56, 20, 'S').set(60, 20, 'e');
    shaft(62, 21, 11);
    pad(69, 74, 11);
    g.set(72, 10, 'K');
    pad(57, 65, 37);
    g.set(58, 36, 'H');
    link([64, 36], [58, 20]);
    stair(62, 34, 3);
    stair(57, 31, 3);
    pad(53, 55, 28);
    g.set(54, 27, 'I');
    stair(77, 14);
    stair(82, 16);
    pad(87, o + 2, 13);
    g.set(29, 39, 'r').set(25, 35, 'v').set(47, 31, 'n').set(63, 20, 'h').set(58, 17, 'v').set(73, 10, 'n').set(61, 36, 'm').set(83, 11, 'v');
    // Crown of the tower: wind, trams, coloured sunbeams and every kind of fault
    pit(o + 3, o + 55, deck + 10);
    wind(o + 4, 20, 8);
    pad(o + 9, o + 19, 8);
    g.set(o + 10, 7, 'S').set(o + 15, 7, 'r').set(o + 18, 7, 't').set(o + 13, 4, 'v');
    secret(o + 12, 8, 3);
    car([o + 21, 8], [o + 31, 13], 6.6);
    g.set(o + 27, 6, '1').set(o + 33, 7, 'f').coins(o + 24, 6, 4, 2);
    pad(o + 36, o + 48, 13);
    g.set(o + 37, 12, 'B').set(o + 43, 12, 'n').set(o + 46, 12, 'm').coins(o + 41, 11, 5);
    beam(o + 40, 2, 13, 20);
    wind(o + 50, 20, 10);
    pad(o + 56, arena, 13);
    g.set(o + 57, 12, 'S').set(o + 61, 12, 'r').set(o + 65, 12, 'h').set(o + 64, 7, 'v');
    g.set(79, 10, 'f');
  }
  pad(arena, w - 2, deck);
  g.set(arena + 1, deck - 1, 'S')
    .set(arena + 14, deck - 5, 'Z')
    .fill(w - 5, 2, 1, deck - 2, 'g')
    .set(w - 3, deck - 1, 'X');
  if (num === 7)
    g.set(arena + 4, deck - 1, 'A')
      .set(arena + 13, deck - 1, 'B')
      .set(arena + 22, deck - 1, 'C');
  const lesson = 'l' + (num + 28);
  return {
    id: 'f' + num,
    tier: num,
    machines,
    boss: {
      id: boss,
      name,
      arena,
      end: w - 6,
      deck,
      hp: [62, 68, 94, 88, 120][num - 3],
      shield: num === 7,
      lock: arena + 3,
    },
    title,
    sub: message,
    mood: boss,
    accent,
    w,
    sky: [0x040b2c, accent],
    rows: g.rows(),
    chapter: { num, lesson, boss, name, arena, deck, links, message, hint },
    gate: { boss, text: 'הביסו את ' + name },
    up: 'f' + (num - 1),
    down: num < 7 ? 'f' + (num + 1) : undefined,
  };
}

function afterglow(): Floor {
  const g = new G(62, 33).fill(0, 0, 62, 2).fill(0, 0, 1, 33).fill(61, 0, 1, 33);
  g.fill(1, 30, 18, 3)
    .set(2, 29, 'U')
    .set(5, 29, 'S')
    .set(7, 29, 'A')
    .set(11, 24, 'Q')
    .fill(15, 15, 4, 15, 'W')
    .plat(19, 18, 11)
    .set(21, 17, 'B')
    .set(26, 12, 'Q')
    .fill(31, 15, 4, 1, '~')
    .fill(36, 12, 4, 1, '~')
    .plat(41, 10, 15)
    .set(43, 9, 'C')
    .set(48, 4, 'Q')
    .fill(52, 2, 1, 8, 'g')
    .plat(56, 10, 5)
    .set(58, 9, 'X')
    .set(13, 29, 'P')
    .set(25, 17, 'n')
    .set(28, 14, 'v')
    .set(46, 9, 'h')
    .set(50, 9, 'm')
    .set(40, 6, 'v');
  return {
    id: 'f8',
    tier: 7,
    title: 'חדר ה־VLAN הנסתר',
    sub: 'הדליקו את שלושת הכוכבים בעזרת הפורטים, הרוח והחרב.',
    mood: 'afterglow',
    w: 62,
    accent: 0xff86ed,
    sky: [0x120924, 0x330351],
    rows: g.rows(),
    starVlans: { 11: 10, 26: 20, 48: 30 },
    up: 'lobby',
  };
}

/** Locked rooms with waves of faults. The chip appears when the last wave is gone. */
const TRIALS: Record<string, { title: string; sub: string; chip?: string; waves: string[] }> = {
  t3: {
    title: 'מוסך הרכבות',
    sub: 'שלושה גלים. קפצו מעל קרנף דוהר: כשהוא פוגע בקיר, השריון נפתח.',
    chip: 'lance',
    waves: ['eef', 'swq', 'rvws'],
  },
  t4: {
    title: 'אולם המראות',
    sub: 'שלושה גלים. נתקו את המשכפלים אחד אחד, כל אחד מתפצל לשניים.',
    chip: 'mirror',
    waves: ['mmf', 'hwws', 'tmqv'],
  },
  t5: {
    title: 'קלחת הברזל',
    sub: 'ארבעה גלים. הסרטנים מכים בקרקע. היו באוויר כשהם נוחתים.',
    chip: 'thorns',
    waves: ['hhe', 'iiv', 'tqhp', 'ruhv'],
  },
  t6: {
    title: 'חדר ההד הכפול',
    sub: 'ארבעה גלים. התאום המרושע נעלם. מכת חרב חושפת ומהממת אותו.',
    chip: 'twinping',
    waves: ['nef', 'wwwn', 'tnnh', 'nsvum'],
  },
  t7: {
    title: 'משמר השחר',
    sub: 'חמישה גלים. כל התקלות של המגדל ביחד.',
    chip: 'phoenix',
    waves: ['ehf', 'sswv', 'tmqh', 'ruppv', 'rqnsmv'],
  },
  abyss: {
    title: 'התהום האינסופית',
    sub: 'גלים בלי סוף, וכל גל חזק מקודמו. כמה תחזיקו? השיא נשמר ביומן.',
    waves: [],
  },
};
function trialRoom(parent: Floor, id: string): Floor {
  const t = TRIALS[id],
    w = 38,
    g = new G(w)
      .fill(0, 0, w, 2)
      .fill(0, 0, 1, 20)
      .fill(w - 1, 0, 1, 20)
      .ground(0, w - 1);
  g.set(2, 16, 'P').plat(7, 13, 5).plat(26, 13, 5).plat(16, 10, 6);
  if (id === 't5') g.set(13, 16, '^').set(24, 16, '^');
  if (id === 't7' || id === 'abyss') g.plat(3, 9, 3).plat(32, 9, 3);
  if (id === 't4') g.set(9, 12, 'A').set(18, 9, 'B').set(28, 12, 'C');
  if (t.chip) g.set(19, 16, 'G');
  return {
    id,
    w,
    tier: parent.tier,
    title: t.title,
    sub: t.sub,
    accent: parent.accent,
    mood: parent.mood,
    sky: parent.sky,
    parent: parent.id,
    rows: g.rows(),
    trial: { waves: t.waves, chip: t.chip, endless: id === 'abyss' },
  };
}

/** The Path of Thorns: no fights, only bouncing. A golden heart waits at its end. */
function thorns(parent: Floor): Floor {
  const w = 104,
    g = new G(w, 24).fill(0, 0, w, 2).fill(0, 0, 1, 24).fill(w - 1, 0, 1, 24).fill(1, 21, w - 2, 1, '^').fill(1, 22, w - 2, 2);
  const pad = (a: number, b: number, y: number) => g.fill(a, y, b - a + 1, 23 - y);
  const lamps = (...at: [number, number][]) => at.forEach(([x, y]) => g.set(x, y, '*'));
  pad(1, 9, 17);
  g.set(2, 16, 'P').set(5, 16, 'T').set(7, 16, 'S');
  // Three over a gap, then a staircase of lanterns, a shaft, and a long run under thorns.
  lamps([14, 16], [18, 16], [22, 16]);
  pad(26, 31, 17);
  g.set(28, 16, 'S').coins(14, 13, 9, 1);
  lamps([35, 15], [39, 13], [43, 11], [47, 9]);
  pad(51, 56, 10);
  g.set(53, 9, 'S').coins(35, 12, 3).coins(43, 8, 3);
  lamps([60, 12], [64, 14], [68, 12], [72, 14]);
  g.fill(58, 2, 17, 5);
  pad(76, 81, 16);
  g.set(78, 15, 'S');
  lamps([85, 14], [88, 12], [85, 10], [89, 8], [93, 9]);
  g.coins(84, 5, 8);
  pad(97, 102, 12);
  g.set(99, 11, 'Y').set(101, 11, 'P');
  return { id: 'thorns', w, tier: 3, title: 'שביל הקוצים', sub: 'קפצו, והכו למטה על הפנסים המרחפים. כל פגיעה מקפיצה אתכם שוב.', accent: 0xff7f9c, mood: 'eclipse', sky: parent.sky, parent: parent.id, rows: g.rows() };
}
const top = lobby(),
  gray = f1(),
  colors = f2();
const deep = [3, 4, 5, 6, 7].map(tower),
  glow = afterglow();
/**
 * Hides climbers, bats, false bits and worms in places that fit them: under ceilings, among bits and in long floors.
 * The choice depends on the map alone, so every player meets the same surprises.
 */
function haunt(f: Floor): Floor {
  const plan: Record<string, [number, string]> = { f1: [5, 'wiw'], f2: [9, 'swiqp'], f3: [13, 'swuiqp'], f4: [14, 'uqswip'], f5: [16, 'siuqwp'], f6: [16, 'wpsuqi'], f7: [18, 'suqwpi'], f8: [7, 'wsuqp'] };
  const [count, kinds] = plan[f.id] ?? [0, ''];
  if (!count) return f;
  const rows = f.rows.map((r) => r.split('')),
    H = rows.length,
    is = (x: number, y: number) => rows[y]?.[x] === '#',
    free = (x: number, y: number) => rows[y]?.[x] === '.';
  const quiet: [number, number][] = [],
    taken: [number, number][] = [];
  rows.forEach((r, y) => r.forEach((c, x) => 'USLHNPXKTRIGQAB CO!'.includes(c) && c !== ' ' && quiet.push([x, y])));
  const fits: Record<string, (x: number, y: number) => boolean> = {
    s: (x, y) => is(x, y - 1) && free(x, y) && [1, 2, 3, 4].every((d) => free(x, y + d)),
    w: (x, y) => is(x, y - 1) && free(x, y) && [1, 2, 3, 4, 5].every((d) => free(x, y + d)),
    i: (x, y) => rows[y][x] === 'o' && is(x, y + 1),
    q: (x, y) => free(x, y) && free(x, y - 1) && [-3, -2, -1, 0, 1, 2, 3].every((d) => is(x + d, y + 1) && !is(x + d, y)),
    p: (x, y) => [-2, -1, 0, 1, 2].every((d) => free(x + d, y) && free(x + d, y - 1) && free(x + d, y + 1)) && [2, 3, 4, 5].some((d) => is(x, y + d)),
    u: (x, y) => free(x, y) && [-4, -3, -2, -1, 0, 1, 2, 3, 4].every((d) => is(x + d, y + 1) && !is(x + d, y) && is(x + d, y + 2)),
  };
  const spots = kinds.split('').map((k) => {
    const out: [number, number][] = [];
    for (let x = 14; x < f.w - 6; x++) {
      if (f.boss && x > f.boss.arena - 5 && x < f.boss.end + 6) continue;
      for (let y = 3; y < H - 2; y++) if (fits[k](x, y) && !quiet.some(([a, b]) => Math.hypot(a - x, (b - y) * 1.3) < 6)) out.push([x, y]);
    }
    return out;
  });
  for (let n = 0; n < count; n++) {
    const k = n % kinds.length,
      // Spread over the floor from the entrance to the arena.
      aim = 14 + ((n + 0.5) / count) * ((f.boss?.arena ?? f.w) - 18);
    const best = spots[k]
      .filter(([x, y]) => !taken.some(([a, b]) => Math.hypot(a - x, b - y) < 7))
      .sort((p, q) => Math.abs(p[0] - aim) - Math.abs(q[0] - aim) || ((p[1] * 7 + n * 5) % 11) - ((q[1] * 7 + n * 5) % 11))[0];
    if (!best) continue;
    taken.push(best);
    rows[best[1]][best[0]] = kinds[k];
  }
  // Jars to break, and two bit magnets that run out.
  let last = -9;
  for (let x = 8; x < f.w - 6; x++) {
    if (x - last < 7 || (f.boss && x > f.boss.arena - 3 && x < f.boss.end + 6)) continue;
    const list = rows.map((_, y) => y).filter((y) => y > 3 && y < H - 2 && free(x, y) && is(x, y + 1) && is(x - 1, y + 1) && is(x + 1, y + 1) && !quiet.some(([a, b]) => Math.abs(a - x) < 3 && Math.abs(b - y) < 3));
    if (!list.length) continue;
    const y = list[(x * 5) % list.length];
    rows[y][x] = 'j';
    last = x;
  }
  for (const part of [0.22, 0.66]) {
    const want = 14 + part * (f.w - 20);
    let best: [number, number] | undefined;
    rows.forEach((row, y) => row.forEach((c, x) => c === 'o' && is(x, y + 1) && (!best || Math.abs(x - want) < Math.abs(best[0] - want)) && (best = [x, y])));
    if (best) rows[best[1]][best[0]] = 'J';
  }
  return { ...f, rows: rows.map((r) => r.join('')) };
}

export const FLOORS: Record<string, Floor> = {
  lobby: top,
  f1: haunt(gray),
  f2: haunt(colors),
  ...Object.fromEntries(deep.map((f) => [f.id, haunt(f)])),
  f8: haunt(glow),
  ...Object.fromEntries(deep.map((f) => [PASSAGES[f.id], trialRoom(f, PASSAGES[f.id])])),
  abyss: trialRoom(glow, 'abyss'),
  thorns: thorns(top),
  spire: chamber(top, 'מצפה הכנפיים', 'היכנסו מתחת לקיר התלוי. קפצו לידו ושוב בכל נגיעה בקיר הנגדי.', 0xffd56e),
  echo: chamber(gray, 'ארכיון ההד', 'קפצו והכו למעלה כדי להדליק שלושה כוכבים. אל הכוכב האמצעי תגיעו מהמדף הגבוה.', 0x9af8ff),
  prism: chamber(
    colors,
    'גן המנסרות',
    'התאימו את הפנס לכל כוכב בעזרת הפורטים ואז קפצו והכו למעלה. חפשו את הסמל התואם.',
    0xff8ad0,
  ),
};

export const FLOOR_ORDER = ['lobby', 'f1', 'f2', 'f3', 'f4', 'f5', 'f6', 'f7', 'f8'];
export const solidAt = (f: Floor, tx: number, ty: number): boolean => {
  if (tx < 0 || tx >= f.w) return true;
  if (ty < 0) return true;
  if (ty >= f.rows.length) return false;
  return f.rows[ty][tx] === '#';
};
