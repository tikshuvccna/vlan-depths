/**
 * The floors of the tower. Maps are built from code (so widths always match) into rows of characters, one per 32 px tile.
 *  # solid   ^ spikes   o coin   K knowledge card   S save socket   L lesson terminal   N sleeping guard (talk)   T sign
 *  1 2 3 prism medusae (VLAN 10/20/30)   e echo (walker)   f flier   Z boss   U stairs up   X stairs down   g gate (opens by a condition)
 *  a b c d  doors of VLAN 10 / 20 / 30 / 99 (pass only if your colour matches)   A B C D  colour sockets (need the paint ability)
 */
export const TILE = 32;
export const ROWS = 20;
export interface Floor {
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
  g.set(9, 16, 'P').set(9, 8, 'Q').set(26, 16, 'H');
  g.set(3, 16, 'S').set(8, 16, 'T').set(14, 16, 'N').set(24, 16, 'L').set(47, 16, 'X');
  g.plat(16, 14, 3).coins(16, 13, 3).plat(20, 12, 3).coins(20, 11, 3);
  g.plat(30, 14, 3).plat(34, 12, 3).plat(38, 10, 3).plat(42, 12, 3);
  g.coins(31, 13, 2).coins(35, 11, 2).set(39, 9, 'K').coins(43, 11, 2).coins(10, 15, 3).coins(18, 15, 3, 2);
  return {
    id: 'lobby',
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
  const W = 112,
    g = new G(W)
      .fill(0, 0, W, 2)
      .fill(0, 0, 1, 20)
      .fill(W - 1, 0, 1, 20);
  g.ground(0, 16)
    .ground(20, 34)
    .ground(38, 60)
    .ground(61, 90)
    .ground(94, W - 1);
  g.set(63, 16, 'P').set(63, 7, 'Q').set(98, 16, 'H');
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
  g.coins(91, 14, 3).set(96, 16, 'S').set(100, 16, 'L').fill(105, 2, 1, 15, 'g').set(108, 16, 'X');
  return {
    id: 'f1',
    title: 'קומת האפור',
    sub: 'רשת שטוחה: כל פינג נשמע בכל מקום',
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
  g.set(29, 16, 'P').set(29, 8, 'Q').set(7, 16, 'H');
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
  // region 5: the boss arena (sockets on both sides and the middle)
  g.set(114, 16, 'D').set(116, 16, 'S').set(118, 16, 'A').set(131, 16, 'B').set(144, 16, 'C').set(130, 10, 'Z');
  g.fill(147, 2, 1, 15, 'g').set(149, 16, 'X');
  return {
    id: 'f2',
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
export const PASSAGES: Record<string, string> = { lobby: 'spire', f1: 'echo', f2: 'prism' };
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
    g.set(6, 8, 'Q').plat(10, 14, 3).coins(10, 13, 3);
    g.plat(15, 11, 3).set(16, 5, 'Q').coins(15, 10, 3);
    g.set(14, 16, 'e').set(18, 16, 'e').set(21, 16, 'e').set(20, 8, 'f');
    g.plat(21, 14, 3).set(22, 8, 'Q').coins(21, 13, 3);
    g.fill(26, 2, 1, 15, 'g').plat(29, 14, 3).set(30, 13, 'R');
  } else {
    g.set(4, 16, 'A').set(7, 8, 'Q').set(10, 16, 'B').set(15, 8, 'Q').set(20, 16, 'C').set(24, 8, 'Q');
    g.fill(12, 16, 7, 1, '^').plat(14, 14, 3).coins(14, 13, 3).set(18, 9, '2');
    g.set(22, 16, 'e').fill(27, 2, 1, 15, 'g').set(30, 16, 'R');
  }
  return {
    id,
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
    'הפעילו פינג ליד קווי הגל כדי לייצב גשרים. חזרו על הפעולה בכל מקטע.',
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
      3: [110, 44, 41, 20],
      4: [116, 42, 32, 17],
      5: [118, 48, 12, 44],
      6: [112, 40, 36, 16],
      7: [120, 56, 53, 13],
    } as Record<number, number[]>
  )[num];
  const arena = w - 31,
    links: Link[] = [];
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
    pad(76, arena, 20);
    g.set(69, 20, 'f').set(78, 19, 'H');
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
    pad(86, arena, 17);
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
    pad(80, arena, 16);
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
    pad(87, arena, 13);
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
    .set(11, 21, 'Q')
    .fill(15, 15, 4, 15, 'W')
    .plat(19, 18, 11)
    .set(21, 17, 'B')
    .set(26, 10, 'Q')
    .fill(31, 15, 4, 1, '~')
    .fill(36, 12, 4, 1, '~')
    .plat(41, 10, 15)
    .set(43, 9, 'C')
    .set(48, 4, 'Q')
    .fill(52, 2, 1, 8, 'g')
    .plat(56, 10, 5)
    .set(58, 9, 'X');
  return {
    id: 'f8',
    title: 'חדר ה־VLAN הנסתר',
    sub: 'הדליקו את שלושת הכוכבים בעזרת הפורטים, הרוח והפינג.',
    mood: 'afterglow',
    w: 62,
    accent: 0xff86ed,
    sky: [0x120924, 0x330351],
    rows: g.rows(),
    starVlans: { 11: 10, 26: 20, 48: 30 },
    up: 'lobby',
  };
}

const top = lobby(),
  gray = f1(),
  colors = f2();
export const FLOORS: Record<string, Floor> = {
  lobby: top,
  f1: gray,
  f2: colors,
  f3: tower(3),
  f4: tower(4),
  f5: tower(5),
  f6: tower(6),
  f7: tower(7),
  f8: afterglow(),
  spire: chamber(top, 'מצפה הכנפיים', 'היכנסו מתחת לקיר התלוי. קפצו לידו ושוב בכל נגיעה בקיר הנגדי.', 0xffd56e),
  echo: chamber(gray, 'ארכיון ההד', 'הדליקו בירי למעלה שלושה כוכבים. אל הכוכב האמצעי תגיעו מהמדף הגבוה.', 0x9af8ff),
  prism: chamber(
    colors,
    'גן המנסרות',
    'התאימו את הפנס לכל כוכב בעזרת הפורטים ואז ירו למעלה. חפשו את הסמל התואם.',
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
