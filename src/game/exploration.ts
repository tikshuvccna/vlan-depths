import type Phaser from 'phaser';
import { MEMORIES, PASSAGES, TILE, type Floor } from '../data/floors';
import { vlanById } from '../data/vlans';
import { sfx } from '../sfx';
import { save, store } from './save';
import { say, toast } from './ui';

export function shardCount() {
  return Object.keys(MEMORIES).filter((id) => save.rooms['memory:' + id]).length;
}
export function lightKey(floor: string, tx: number) {
  return 'star:' + floor + ':' + tx;
}
export function passageOpen(fl: Floor) {
  return !!fl.parent || !!save.rooms['passage:' + fl.id];
}
interface Star {
  tx: number;
  x: number;
  y: number;
  key: string;
  vlan: number;
  img: Phaser.GameObjects.Image;
}
export class Exploration {
  stars: Star[] = [];
  portals: Phaser.GameObjects.Image[] = [];
  constructor(readonly floor: Floor) {}
  get complete() {
    return this.stars.every((star) => save.rooms[star.key]);
  }
  addStar(scene: Phaser.Scene, tx: number, ty: number) {
    const x = (tx + 0.5) * TILE,
      y = (ty + 0.5) * TILE;
    const vlan = this.floor.starVlans?.[tx] ?? 0;
    const img = scene.add.image(x, y, 'star').setDepth(3);
    const key = lightKey(this.floor.id, tx);
    this.stars.push({ tx, x, y, key, img, vlan });
    if (vlan) {
      const v = vlanById(vlan);
      scene.add
        .text(x, y - 36, v.shape + ' ' + vlan, {
          color: v.css,
          fontFamily: 'Arial',
          fontStyle: 'bold',
          fontSize: '16px',
          backgroundColor: '#0c1027',
          padding: { x: 5, y: 2 },
        })
        .setOrigin(0.5)
        .setDepth(4);
    }
  }
  strike(x: number, y: number, vlan: number) {
    const star = this.stars.find((s) => !save.rooms[s.key] && Math.hypot(x - s.x, y - s.y) < 22);
    if (!star) return false;
    if (star.vlan && vlan !== star.vlan) {
      sfx.nope();
      toast('לכוכב הזה דרוש פורט ' + star.vlan);
      return true;
    }
    save.rooms[star.key] = true;
    const hidden = PASSAGES[this.floor.id] && !passageOpen(this.floor);
    if (hidden) {
      save.rooms['passage:' + this.floor.id] = true;
      for (const img of this.portals) img.setVisible(true);
    }
    if (hidden && this.floor.id !== 'f8') {
      toast('מעבר סודי נפתח מתחת לכוכב. היכנסו בעזרת כפתור השימוש.');
    } else if (!this.complete) {
      toast('כוכבים דולקים · ' + this.stars.filter((s) => save.rooms[s.key]).length + ' / ' + this.stars.length, 1400);
    }
    store();
    sfx.paint();
    return true;
  }
  collect() {
    const key = 'memory:' + this.floor.id;
    if (save.rooms[key]) return;
    save.rooms[key] = true;
    save.coins += 12;
    const n = shardCount();
    if (n === 3) save.abilities.aegis = true;
    store();
    sfx.win();
    toast(
      'רסיס זיכרון ' + n + ' / 3 · 12+ ביטים' + (n === 3 ? ' · מגן קשת יספוג את הפגיעה הראשונה בכל חדר!' : ''),
      4300,
    );
    say('היומן של קשת', MEMORIES[this.floor.id], 8500);
  }
  draw(g: Phaser.GameObjects.Graphics, t: number) {
    for (const s of this.stars) {
      const on = save.rooms[s.key],
        col = on ? 0x74fff0 : s.vlan ? vlanById(s.vlan).color : 0xffdf86;
      s.img.setRotation(t * 0.56).setAlpha(on ? 0.36 : 1);
      g.lineStyle(1.5, col, 0.75).strokeCircle(s.x, s.y, 27 + Math.sin(3 * t) * 2);
      if (on) {
        g.lineStyle(3, 0xffffff, 0.9)
          .lineBetween(s.x - 8, s.y, s.x - 2, s.y + 6)
          .lineBetween(s.x - 2, s.y + 6, s.x + 9, s.y - 7);
      } else {
        for (let i = 0; i < 6; i++) {
          const u = (i / 6 + t * 0.4) % 1;
          g.fillStyle(col, 0.8 * (1 - u)).fillCircle(s.x, s.y + 31 + u * 92, 2.5 - u);
        }
      }
    }
    for (const p of this.portals)
      if (p.visible) {
        for (let i = 0; i < 9; i++) {
          const a = i * 2.4 + t * 1.7;
          g.fillStyle(0x95fffa, 0.64).fillCircle(p.x + Math.sin(a) * 36, p.y + Math.cos(a) * 41, 1.7);
        }
      }
    if (this.floor.id === 'spire') {
      for (const [x, side] of [
        [11 * TILE, 1],
        [15 * TILE, -1],
      ]) {
        const high = side === 1 ? 4 * TILE : 7 * TILE,
          low = side === 1 ? 15 * TILE : 17 * TILE;
        g.lineStyle(6, 0x16486c, 0.85).lineBetween(x, high, x, low);
        g.lineStyle(2, 0x92ffff, 0.8).lineBetween(x, high, x, low);
        for (let i = 0; i < 6; i++) {
          const y = 288 + i * 30;
          g.lineStyle(2, 0x93ffff, 0.65 + 0.33 * Math.sin(t * 4 + i))
            .lineBetween(x, y, x + side * 7, y - 7)
            .lineBetween(x + side * 7, y - 7, x + side * 14, y);
        }
      }
    }
  }
}

export const letters: Record<string, [string, string]> = {
  f3: [
    'רדו במסילה השנייה. חפשו את המדפים משמאל לתחנה.',
    'ברגע שהאור כבה, שמעתי דפיקה מתוך המסילה. שלוש קצרות, שתיים ארוכות. זה היה הקוד שלנו.',
  ],
  f4: [
    'אחרי שער 10 חפשו מדרגות מעל הנתיב היורד.',
    'על מפת הנתב הופיעה נקודה מעבר לים. שנים חשבתי שאנחנו העיר האחרונה.',
  ],
  f5: [
    'אחרי לוח התיקון השני, עלו בזיגזג מעל המרתף.',
    'כיביתי את הפורט האחרון כדי לעצור את השטף. רק אז הבנתי שהשתקתי גם את מי שניסה להזהיר אותנו.',
  ],
  f6: [
    'מתחת לשקע השמירה השני יש מסילה. חפשו מעל הרציף התחתון.',
    'סיננתי את הרעש ושמעתי קול מוכר. אחותי עדיין שומרת על המגדל שמעבר לים.',
  ],
  f7: [
    'מתחת לפיר קפיצות הקיר יש סדנה. טפסו ממנה בחזרה לכיוון הרוח.',
    'אם תגיעו לגג, שלחו לה את הקוד שלנו באור. שלוש קצרות, שתיים ארוכות. שתדע שחזרתי.',
  ],
};
export const letterCount = () => Object.keys(letters).filter((id) => save.rooms['letter:' + id]).length;
export function readLetter(id: string) {
  if (save.rooms['letter:' + id]) return;
  save.rooms['letter:' + id] = true;
  const count = letterCount();
  save.coins += 15;
  if (count === 5) save.abilities.twin = true;
  store();
  sfx.card();
  say('מכתב מקשת · ' + count + '/5', letters[id][1], 7800);
  toast(count === 5 ? 'דאש תאום · לחצו שוב מיד אחרי הדאש לזינוק נוסף!' : 'המכתב נשמר ביומן · 15 ביטים', 4000);
}
