/** The blade: four directions, recoil, bouncing on what is below, and light that can heal or burst. */
import type { PlayScene } from './PlayScene';
import { TILE } from '../data/floors';
import { vlanById } from '../data/vlans';
import { save, store } from './save';
import { input, keyName } from './input';
import { sfx } from '../sfx';
import { hudRefresh, toast } from './ui';
import { hiding, strikeFoe, wakeFoes, type Enemy } from './foes';
import { reveal } from './campaign';
import type { Cut } from './bosses';

export type Way = 'side' | 'up' | 'down';
export const swordPower = (): number => (save.abilities.power2 ? 2 : save.abilities.power ? 1.5 : 1);
/** Guardians feel upgrades less, so a full wallet never makes them easy. */
const grip = (): number => (save.abilities.power2 ? 0.7 : save.abilities.power ? 0.8 : 1);
const reach = (): number => 76 + (save.abilities.reach ? 14 : 0) + (save.abilities.range2 ? 28 : save.abilities.range ? 14 : 0);
const tempo = (): number => (save.abilities.focus ? 0.31 : 0.36) * (save.abilities.rapid2 ? 0.74 : save.abilities.rapid ? 0.87 : 1);
const meets = (a: Cut, x: number, y: number, w: number, h: number) => a.x < x + w && a.x + a.w > x && a.y < y + h && a.y + a.h > y;

export class Sword {
  /** Time until the next swing, time the edge still cuts, and time the drawing stays. */
  cd = 0;
  live = 0;
  show = 0;
  way: Way = 'side';
  face = 1;
  side = 1;
  power = 1;
  long = 0;
  echo = 0;
  /** Holding the light key: seconds so far. */
  hold = 0;
  private done = new Set<unknown>();
  private bounced = false;
  private img;
  private img2;
  constructor(readonly s: PlayScene) {
    this.img = s.add.image(0, 0, 'slash').setDepth(6).setBlendMode('ADD').setVisible(false);
    this.img2 = s.add.image(0, 0, 'slash').setDepth(6.1).setBlendMode('ADD').setVisible(false);
  }
  get healing() {
    return this.hold > 0.2 && this.s.ground && this.s.energy === 3 && save.hp < save.maxHp;
  }
  step(dt: number, first: boolean) {
    const s = this.s;
    this.cd = Math.max(0, this.cd - dt);
    this.show = Math.max(0, this.show - dt);
    if ((input.held('ping') || (first && input.pressed('ping'))) && !this.cd && !this.healing) this.swing();
    if (this.live > 0) {
      this.cutAll();
      this.live -= dt;
    }
    if (this.echo > 0) {
      this.echo -= dt;
      if (this.echo <= 0) this.swing(true);
    }
    this.light(dt, first);
  }
  box(): Cut {
    const { x, y } = this.s,
      r = reach() + this.long;
    if (this.way === 'side') return { x: this.face > 0 ? x + 4 : x + 18 - r, y: y - 18, w: r, h: 62 };
    return { x: x + 11 - 38, y: this.way === 'up' ? y + 14 - r : y + 12, w: 76, h: r };
  }
  swing(again = false) {
    const s = this.s;
    if (!again) {
      this.cd = tempo();
      this.way = input.held('up') ? 'up' : input.held('down') && !s.ground ? 'down' : 'side';
      if (save.abilities.twinping) this.echo = 0.15;
      // Every swing also sends a ping: sleeping faults hear it and wave bridges answer it.
      reveal(s.fl, (s.x + 11) / TILE, (s.y + 15) / TILE);
      wakeFoes(s);
    }
    this.face = s.face;
    this.side *= -1;
    this.live = 0.075;
    this.show = 0.17;
    this.long = s.dashT > 0 ? 30 : 0;
    this.power = swordPower() * (again ? 0.5 : 1) * (s.dashT > 0 ? 1.5 : 1) * (this.way !== 'side' && save.abilities.lance ? 1.6 : 1);
    this.done.clear();
    this.bounced = false;
    sfx.blade();
  }
  /** Feedback of a hit. The blade pushes back, and a blow downward throws the courier up. */
  private kick(solid: boolean) {
    const s = this.s;
    if (this.way === 'down') {
      if (this.bounced) return;
      this.bounced = true;
      s.vy = -545;
      s.jumpCut = false;
      s.dashCd = 0;
      s.airJump = !!save.abilities.wings;
      sfx.wings();
    } else if (this.way === 'side' && s.dashT <= 0) {
      s.vx = -this.face * (solid ? 235 : 165);
      s.recoil = 0.07;
    } else if (this.way === 'up' && s.vy < 0) s.vy *= 0.45;
  }
  private cutAll() {
    const s = this.s,
      c = this.box(),
      cx = s.x + 11,
      cy = s.y + 14;
    const fresh = (o: unknown) => !this.done.has(o) && !!this.done.add(o);
    for (const e of [...s.enemies]) {
      if (!e.hp || this.done.has(e) || !meets(c, e.x, e.y, e.w, e.h) || !s.clearPath(cx, cy, e.x + e.w / 2, e.y + e.h / 2)) continue;
      this.done.add(e);
      const buried = hiding(e) && e.kind === 'u';
      strikeFoe(s, e, s.vlan, this.power, this.way);
      if (!buried) this.kick(false);
    }
    for (const o of s.orbs)
      if (o.life > 0 && meets(c, o.x - 10, o.y - 10, 20, 20) && fresh(o)) {
        o.life = 0;
        s.burst(o.x, o.y, vlanById(o.vlan).color, 8);
        s.charge(1);
        if (this.way === 'down') this.kick(false);
        if (save.abilities.mirror) s.reflect(o.x, o.y, -o.vx, -o.vy, o.vlan);
      }
    for (const star of s.explore.stars)
      if (!save.rooms[star.key] && meets(c, star.x - 20, star.y - 20, 40, 40) && fresh(star)) {
        s.explore.strike(star.x, star.y, s.vlan);
        s.atmos.flash(star.x, star.y, 0xffe38a, 1.6);
      }
    for (const t of s.things) {
      if (t.got || !t.img || (t.ch !== 'j' && t.ch !== '*') || !meets(c, t.img.x - 15, t.img.y - 18, 30, 36) || !fresh(t)) continue;
      if (t.ch === '*') {
        s.burst(t.img.x, t.img.y, 0x8ff6ff, 12);
        s.tweens.add({ targets: t.img, scale: t.img.scale * 1.25, yoyo: true, duration: 80 });
        sfx.clang();
        if (this.way === 'down') this.kick(false);
      } else s.smashJar(t);
    }
    const b = s.boss;
    if (b?.active) {
      if (b.parry(c, this.way, this.face) && fresh('parry')) this.kick(true);
      if (!this.done.has(b)) {
        const r = b.strike(c, null, s.vlan, this.power * grip());
        if (r !== 'miss') {
          this.done.add(b);
          this.kick(r === 'clink');
          if (r === 'clink') sfx.clang();
        }
      }
    }
    // Thorns: the blade bounces on them.
    if (this.way === 'down' && !this.bounced) {
      const ty = [0, 1, 2].map((d) => Math.floor((s.y + 34 + d * 22) / TILE)).find((y) => s.at(Math.floor(cx / TILE), y) === '^');
      if (ty !== undefined && ty * TILE + 14 < c.y + c.h) {
        this.kick(true);
        s.burst(cx, ty * TILE + 14, 0xffb0b8, 8);
        sfx.clang();
      }
    }
  }
  /** A tap lets a full lamp burst. Holding it, standing still, mends a heart. */
  private light(dt: number, first: boolean) {
    const s = this.s,
      need = 0.2 + (save.abilities.bloom ? 0.5 : 0.8) * (save.abilities.quick ? 0.7 : 1);
    if (first && input.pressed('focus') && s.energy < 3) {
      sfx.nope();
      if (!save.seenTips.light) {
        save.seenTips.light = true;
        store();
        toast('הפנס עוד לא מלא. פגיעות בחרב ממלאות אותו.', 2600);
      }
    }
    if (input.held('focus') && s.energy === 3) {
      this.hold += dt;
      if (this.healing) {
        s.vx *= 1 - Math.min(1, 14 * dt);
        if (Math.random() < 0.5) {
          const a = Math.random() * 6.28;
          s.atmos.spark(s.x + 11 + Math.cos(a) * 52, s.y + 14 + Math.sin(a) * 52, -Math.cos(a) * 170, -Math.sin(a) * 170, 0xffe9a8, 0.3, 2);
        }
        if (this.hold >= need) {
          save.hp = Math.min(save.maxHp, save.hp + 1);
          s.energy = 0;
          this.hold = 0;
          s.atmos.flash(s.x + 11, s.y + 10, 0xfff0c0, 2.2);
          s.burst(s.x + 11, s.y + 12, 0xff9fb8, 20);
          sfx.heal();
          store();
          hudRefresh();
        }
      }
    } else {
      if (this.hold > 0 && this.hold < 0.24 && s.energy === 3) this.burst();
      this.hold = 0;
    }
    if (first && input.pressed('focus') && !input.held('focus') && s.energy === 3) this.burst();
  }
  burst() {
    const s = this.s,
      x = s.x + 11,
      y = s.y + 14,
      r = save.abilities.wide ? 205 : 152,
      dmg = (save.abilities.wide ? 4 : 3) * (swordPower() > 1 ? 1.25 : 1);
    s.energy = 0;
    this.hold = 0;
    s.pulse = 0.38;
    s.pulseX = x;
    s.pulseY = y;
    s.pulseR = r;
    s.inv = Math.max(s.inv, 0.35);
    sfx.wave();
    s.burst(x, y, 0xffebad, 26);
    for (const e of [...s.enemies] as Enemy[])
      if (e.hp && Math.hypot(e.x + e.w / 2 - x, e.y + e.h / 2 - y) < r + e.w / 2) strikeFoe(s, e, s.vlan, dmg, 'wave');
    for (const o of s.orbs)
      if (Math.hypot(o.x - x, o.y - y) < r) {
        o.life = 0;
        s.burst(o.x, o.y, vlanById(o.vlan).color, 6);
      }
    s.boss?.strike(null, { x, y, r }, s.vlan, dmg);
    reveal(s.fl, x / TILE, y / TILE);
    wakeFoes(s);
  }
  draw(color: number) {
    const s = this.s,
      on = this.show > 0;
    this.img.setVisible(on);
    this.img2.setVisible(on);
    if (!on) return;
    const p = 1 - this.show / 0.17,
      grow = 1 - (1 - p) ** 3,
      r = reach() + this.long,
      base = this.way === 'up' ? -Math.PI / 2 : this.way === 'down' ? Math.PI / 2 : this.face > 0 ? 0 : Math.PI,
      flip = this.side * (this.face > 0 ? 1 : -1),
      turn = base + flip * (0.75 - 1.05 * grow),
      size = r * (1.55 + 0.25 * grow);
    this.img
      .setPosition(s.x + 11 + Math.cos(base) * 6, s.y + 13 + Math.sin(base) * 6)
      .setRotation(turn)
      .setDisplaySize(size, size * 1.02)
      .setFlipY(flip < 0)
      .setTint(color)
      .setAlpha((1 - p * p) * 0.95);
    this.img2
      .setPosition(this.img.x, this.img.y)
      .setRotation(turn - flip * 0.1)
      .setDisplaySize(size * 0.93, size * 0.86)
      .setFlipY(flip < 0)
      .setAlpha((1 - p) * 0.95);
  }
}
export const swordHelp = (): string => `${keyName('ping')}: חרב. עם ${keyName('up')} מכים למעלה. באוויר עם ${keyName('down')} מכים למטה וניתזים מהפגיעה.`;
