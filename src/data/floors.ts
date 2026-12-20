/**
 * The floors of the tower. Maps are built from code (so widths always match) into rows of characters, one per 32 px tile.
 *  # solid   ^ spikes   o coin   K knowledge card   S save socket   L lesson terminal   N sleeping guard (talk)   T sign
 *  e echo (walker)   f flier   Z boss   U stairs up   X stairs down   g gate (opens by a condition)
 *  a b c d  doors of VLAN 10 / 20 / 30 / 99 (pass only if your colour matches)   A B C D  colour sockets (need the paint ability)
 */
export const TILE = 32;
export const ROWS = 20;
export interface Floor {
  id: string; title: string; sub: string; mood: string; w: number; rows: string[];
  sky: [number, number]; accent: number; up?: string; down?: string; gate?: { lesson?: string; boss?: string; text: string };
}
class G {
  r: string[][];
  constructor(public w: number, public h = ROWS) { this.r = Array.from({ length: h }, () => Array(w).fill('.')); }
  set(x: number, y: number, ch: string): this { if (x >= 0 && x < this.w && y >= 0 && y < this.h) this.r[y][x] = ch; return this; }
  fill(x: number, y: number, w: number, h: number, ch = '#'): this { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, ch); return this; }
  ground(x0: number, x1: number): this { return this.fill(x0, 17, x1 - x0 + 1, 3); }
  plat(x: number, y: number, w: number): this { return this.fill(x, y, w, 1); }
  coins(x: number, y: number, n: number, dx = 1): this { for (let i = 0; i < n; i++) this.set(x + i * dx, y, 'o'); return this; }
  rows(): string[] { return this.r.map((row) => row.join('')); }
}

function lobby(): Floor {
  const g = new G(52).ground(0, 51).fill(0, 0, 52, 2).fill(0, 0, 1, 20).fill(51, 0, 1, 20);
  g.set(3, 16, 'S').set(8, 16, 'T').set(14, 16, 'N').set(24, 16, 'L').set(47, 16, 'X');
  g.plat(30, 14, 3).plat(34, 12, 3).plat(38, 10, 3).plat(42, 12, 3);
  g.coins(31, 13, 2).coins(35, 11, 2).set(39, 9, 'K').coins(43, 11, 2).coins(10, 15, 3, 2).coins(18, 15, 3, 2);
  return { id: 'lobby', title: 'הלובי', sub: 'למעלה העיר, למטה המגדל', mood: 'lobby', w: 52, rows: g.rows(), sky: [0x1a1230, 0x3a2350], accent: 0xffa94d, down: 'f1' };
}
function f1(): Floor {
  const W = 112, g = new G(W).fill(0, 0, W, 2).fill(0, 0, 1, 20).fill(W - 1, 0, 1, 20);
  g.ground(0, 16).ground(20, 34).ground(38, 60).ground(61, 90).ground(94, W - 1);
  g.set(2, 16, 'U').set(6, 16, 'S').set(12, 16, 'e').coins(9, 15, 3);
  g.coins(17, 14, 3).fill(26, 15, 3, 2).set(23, 16, 'e').set(31, 16, 'e').set(30, 12, 'f').coins(25, 13, 2).coins(30, 13, 2);
  g.coins(35, 14, 3).plat(40, 14, 3).plat(45, 12, 3).plat(48, 10, 3).set(49, 9, 'K').coins(41, 13, 2).coins(46, 11, 2);
  g.set(52, 16, '^').set(53, 16, '^').set(58, 16, 'S').coins(55, 14, 3);
  g.set(70, 16, 'e').set(74, 16, 'e').set(78, 16, 'e').set(76, 12, 'f').coins(66, 15, 3).coins(82, 15, 3, 2);
  g.plat(72, 13, 5).coins(73, 12, 3);
  g.coins(91, 14, 3).set(96, 16, 'S').set(100, 16, 'L').fill(105, 2, 1, 15, 'g').set(108, 16, 'X');
  return { id: 'f1', title: 'קומת האפור', sub: 'רשת שטוחה: כל פינג נשמע בכל מקום', mood: 'gray', w: W, rows: g.rows(), sky: [0x14161f, 0x2a2f3d], accent: 0x9aa3b5, up: 'lobby', down: 'f2', gate: { lesson: 'l30', text: 'השער נעול. לימדו את שיעור 30 בטרמינל כדי לפתוח אותו.' } };
}
function f2(): Floor {
  const W = 152, g = new G(W).fill(0, 0, W, 2).fill(0, 0, 1, 20).fill(W - 1, 0, 1, 20);
  g.ground(0, 150);
  // region 1: arrival, first socket and the green door
  g.set(2, 16, 'U').set(5, 16, 'S').set(11, 16, 'A').set(16, 16, 'e').coins(7, 15, 3, 2);
  g.fill(22, 2, 1, 15, 'a');
  // region 2: green side, then the cyan door
  g.set(24, 16, 'A').set(26, 16, 'B').coins(28, 15, 3).fill(32, 15, 3, 2).set(37, 16, 'e').set(40, 12, 'f').coins(33, 13, 2);
  g.set(42, 16, 'A').set(43, 16, 'B').fill(44, 2, 1, 15, 'b');
  // region 3: cyan side, closet behind the pink door, then the pink door
  g.set(46, 16, 'B').set(47, 16, 'C').set(48, 16, 'S').set(52, 16, 'e').set(56, 16, '^').set(57, 16, '^').coins(54, 13, 3).plat(53, 13, 5);
  g.set(62, 16, 'e').set(66, 16, 'A');
  g.fill(70, 10, 8, 7, '#').fill(71, 14, 6, 3, '.').fill(70, 14, 1, 3, 'c').set(73, 16, 'K').coins(72, 15, 4).set(75, 16, 'o');
  g.set(80, 16, 'B').set(81, 16, 'C').fill(84, 2, 1, 15, 'c');
  // region 4: pink side, platforms over spikes, then the yellow door
  g.set(86, 16, 'C').set(87, 16, 'D').set(88, 16, 'S').plat(92, 15, 3).plat(97, 13, 3).plat(102, 15, 3).coins(93, 14, 2).coins(98, 12, 2).coins(103, 14, 2);
  for (let x = 90; x <= 104; x++) g.set(x, 16, '^');
  g.set(95, 16, 'f').set(108, 16, 'C').set(109, 16, 'D').fill(112, 2, 1, 15, 'd');
  // region 5: the boss arena (sockets on both sides and the middle)
  g.set(114, 16, 'D').set(116, 16, 'S').set(118, 16, 'A').set(131, 16, 'B').set(144, 16, 'C').set(130, 7, 'Z');
  g.fill(147, 2, 1, 15, 'g').set(149, 16, 'X');
  return { id: 'f2', title: 'קומת הצבעים', sub: 'דלת נפתחת רק לצבע שלה', mood: 'color', w: W, rows: g.rows(), sky: [0x0d1b2a, 0x1b3a52], accent: 0x35c8ff, up: 'f1', down: 'f3', gate: { boss: 'colorManager', text: 'השער נפתח כשמנהל הצבעים נופל.' } };
}
export const FLOORS: Record<string, Floor> = { lobby: lobby(), f1: f1(), f2: f2() };
export const FLOOR_ORDER = ['lobby', 'f1', 'f2'];
export const solidAt = (f: Floor, tx: number, ty: number): boolean => { if (tx < 0 || tx >= f.w) return true; if (ty < 0) return true; if (ty >= ROWS) return false; return f.rows[ty][tx] === '#'; };
