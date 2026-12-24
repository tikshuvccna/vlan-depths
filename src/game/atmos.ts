/** Light, darkness, stars, drifting motes and sparks. Everything is pooled, so a busy fight creates no garbage. */
import Phaser from 'phaser';
import type { PlayScene } from './PlayScene';
import { save } from './save';
import { halo, poly, random } from './art';

const VW = 960,
  VH = 540;
type Mote = 'firefly' | 'ember' | 'gust' | 'dust';
interface Air {
  dark: number;
  shade: number;
  motes: Mote;
  tint: [number, number];
  stars: boolean;
}
const AIR: Record<string, Air> = {
  lobby: { dark: 0.3, shade: 0x140a2c, motes: 'firefly', tint: [0xffd488, 0xff9fc0], stars: true },
  gray: { dark: 0.52, shade: 0x040a1a, motes: 'dust', tint: [0xc9e6ff, 0x8fd4ff], stars: true },
  color: { dark: 0.42, shade: 0x080828, motes: 'firefly', tint: [0x7dfff2, 0xff9de4], stars: true },
  rail: { dark: 0.5, shade: 0x061024, motes: 'dust', tint: [0x9fe6ff, 0xffd488], stars: true },
  compass: { dark: 0.46, shade: 0x140a20, motes: 'firefly', tint: [0xffd98a, 0x9fd0ff], stars: true },
  forge: { dark: 0.5, shade: 0x16060c, motes: 'ember', tint: [0xff8b3d, 0xffd06a], stars: false },
  storm: { dark: 0.54, shade: 0x050a20, motes: 'gust', tint: [0xb9f4ff, 0xc9a6ff], stars: true },
  eclipse: { dark: 0.56, shade: 0x0c0716, motes: 'ember', tint: [0xffc46b, 0xc58bff], stars: true },
  afterglow: { dark: 0.36, shade: 0x0c0a24, motes: 'firefly', tint: [0x9dffd0, 0xffb3ea], stars: true },
};
/** Which props shine, how far and in what colour. */
const LAMPS: Record<string, [number, number]> = {
  'p-lamp': [190, 0xffc27a],
  'p-crystal': [170, 0x7df3ff],
  'p-prism': [150, 0xf3a6ff],
  'p-signal': [150, 0xff9a7a],
  'p-furnace': [210, 0xff7a3c],
  'p-chain': [120, 0xff8a4a],
  'p-shroom': [150, 0x8affd8],
  'p-globe': [140, 0x9fd8ff],
  'p-sundial': [150, 0xffd07a],
  'p-tree': [130, 0xffa9c6],
};
const THINGS: Record<string, [number, number]> = {
  S: [190, 0x7cf3ff],
  L: [170, 0xffb56b],
  H: [180, 0xffb27a],
  N: [190, 0xffd9a0],
  U: [110, 0x8fe0ff],
  X: [150, 0x9ffcff],
  O: [130, 0x8fe0ff],
  P: [150, 0xb990ff],
  '!': [120, 0xffb767],
  K: [150, 0xffe07a],
  R: [140, 0xffccff],
  I: [130, 0xffde96],
  G: [130, 0xffe58a],
  A: [120, 0x3ddc84],
  B: [120, 0x35c8ff],
  C: [120, 0xff6fb5],
};
interface Lamp {
  x: number;
  y: number;
  r: number;
  color: number;
  seed: number;
}
interface Bit {
  img: Phaser.GameObjects.Image;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  heavy: boolean;
}
function textures(s: Phaser.Scene) {
  const make = (key: string, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) => {
    if (s.textures.exists(key)) return;
    const t = s.textures.createCanvas(key, w, h)!;
    draw(t.getContext());
    t.refresh();
  };
  // Soft falloff with a wide bright heart, so faces and floors near a lamp stay readable.
  make('lit', 256, 256, (c) => {
    const g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
    for (const [at, a] of [[0, 1], [0.3, 0.92], [0.55, 0.58], [0.8, 0.18], [1, 0]]) g.addColorStop(at, `rgba(255,255,255,${a})`);
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 256);
  });
  make('soft', 128, 128, (c) => halo(c, 64, 64, 64, '#ffffffb0'));
  make('spark', 48, 48, (c) => {
    halo(c, 24, 24, 13, '#ffffff99');
    poly(c, '#ffffff', 24, 0, 26, 22, 48, 24, 26, 26, 24, 48, 22, 26, 0, 24, 22, 22);
  });
  make('flash', 128, 128, (c) => {
    halo(c, 64, 64, 34, '#ffffffcc');
    poly(c, '#ffffff', 0, 64, 58, 58, 128, 64, 70, 70);
    poly(c, '#ffffffbb', 64, 22, 69, 60, 64, 106, 59, 68);
  });
  make('vignette', 240, 135, (c) => {
    c.scale(1, 135 / 240);
    const g = c.createRadialGradient(120, 120, 62, 120, 120, 158);
    g.addColorStop(0, '#02040c00');
    g.addColorStop(0.6, '#02040c4d');
    g.addColorStop(1, '#02040cd0');
    c.fillStyle = g;
    c.fillRect(0, 0, 240, 240);
  });
  // Out-of-focus roots and cables that pass in front of the camera.
  make('veil', 1024, 150, (c) => {
    const rand = random(911);
    c.filter = 'blur(5px)';
    c.fillStyle = '#03050f';
    c.fillRect(-20, -30, 1064, 40);
    for (let i = 0; i < 46; i++) {
      const x = rand() * 1024,
        len = 20 + rand() * rand() * 118,
        w = 3 + rand() * 9,
        lean = (rand() - 0.5) * 34;
      // Drawn twice near the seam, so the strip tiles.
      for (const o of [-1024, 0, 1024]) {
        c.beginPath();
        c.moveTo(x + o - w, -4);
        c.quadraticCurveTo(x + o + lean, len * 0.5, x + o + lean * 1.4, len);
        c.quadraticCurveTo(x + o + lean + w, len * 0.5, x + o + w, -4);
        c.fill();
      }
    }
  });
}

/** Set when the computer could not keep up. Lasts until the page is reloaded. */
let weak = false;
export class Atmos {
  readonly air: Air;
  readonly rich: boolean;
  private rt?: Phaser.GameObjects.RenderTexture;
  private holes: Phaser.GameObjects.Image[] = [];
  private halos: Phaser.GameObjects.Image[] = [];
  private lamps: Lamp[] = [];
  private bits: Bit[] = [];
  private next = 0;
  private motes: { img: Phaser.GameObjects.Image; x: number; y: number; vx: number; vy: number; t: number }[] = [];
  private stars: { img: Phaser.GameObjects.Image; x: number; y: number; t: number; size: number }[] = [];
  private comet?: Phaser.GameObjects.Image;
  private cometT = 3;
  private veils: Phaser.GameObjects.TileSprite[] = [];
  private flashes: Phaser.GameObjects.Image[] = [];
  /** Set by the beacon: the night lifts for good. */
  dawn = false;
  private lift = 0;
  private slow = 0;
  private look = 0;
  constructor(
    readonly s: PlayScene,
    props: { x: number; y: number; name: string }[],
  ) {
    textures(s);
    this.air = AIR[s.fl.mood] ?? AIR.gray;
    this.rich = save.settings.lights !== false && !weak;
    const add = Phaser.BlendModes.ADD;
    for (let i = 0; i < 150; i++)
      this.bits.push({ img: s.add.image(0, 0, 'dot').setDepth(7).setBlendMode(add).setVisible(false), x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, heavy: false });
    for (let i = 0; i < 5; i++) this.flashes.push(s.add.image(0, 0, 'flash').setDepth(7).setBlendMode(add).setVisible(false));
    const cam = s.cameras.main;
    for (let i = 0; i < (this.rich ? 70 : 30); i++) {
      const img = s.add.image(0, 0, i % 9 ? 'soft' : 'spark').setBlendMode(add).setDepth(i % 5 ? -5 : 5.6);
      this.motes.push({ img, x: cam.scrollX + Math.random() * VW, y: cam.scrollY + Math.random() * VH, vx: 0, vy: 0, t: Math.random() * 99 });
    }
    if (this.air.stars) {
      const rand = random(4021);
      for (let i = 0; i < 46; i++) {
        const y = 24 + rand() * rand() * 300;
        const img = s.add.image(0, 0, 'spark').setScrollFactor(0).setDepth(-29.5).setBlendMode(add);
        if (i % 4 === 0) img.setTint(this.air.tint[i % 8 ? 1 : 0]);
        this.stars.push({ img, x: rand() * (VW + 40), y, t: rand() * 9, size: 0.12 + rand() * rand() * 0.5 });
      }
      this.comet = s.add.image(0, 0, 'ray').setScrollFactor(0).setDepth(-29.4).setBlendMode(add).setVisible(false);
    }
    s.add.image(VW / 2, VH / 2, 'vignette').setDisplaySize(VW + 4, VH + 4).setScrollFactor(0).setDepth(7.5);
    if (!this.rich) return;
    for (const t of s.things) {
      const l = THINGS[t.ch];
      if (l && t.img) this.lamps.push({ x: t.img.x, y: t.img.y, r: l[0], color: l[1], seed: t.tx });
    }
    for (const p of props) {
      const l = LAMPS[p.name];
      if (l) this.lamps.push({ x: p.x, y: p.y, r: l[0], color: l[1], seed: p.x });
    }
    this.rt = s.add.renderTexture(0, 0, VW / 2, VH / 2).setOrigin(0).setScale(2).setScrollFactor(0).setDepth(4.6);
    for (let i = 0; i < 44; i++) this.holes.push(s.make.image({ key: 'lit', add: false }));
    for (let i = 0; i < 16; i++) this.halos.push(s.add.image(0, 0, 'soft').setDepth(3.4).setBlendMode(add).setVisible(false));
    for (const top of [true, false])
      this.veils.push(
        s.add
          .tileSprite(0, top ? -26 : VH + 58, VW, 150, 'veil')
          .setOrigin(0, top ? 0 : 1)
          .setFlipY(!top)
          .setScrollFactor(0)
          .setDepth(7.2)
          .setAlpha(0.88),
      );
    s.events.once('shutdown', () => this.holes.forEach((h) => h.destroy()));
  }
  /** One spark from the pool. Heavy sparks fall. */
  spark(x: number, y: number, vx: number, vy: number, color: number, life: number, size: number, heavy = false): void {
    const b = this.bits[(this.next = (this.next + 1) % this.bits.length)];
    Object.assign(b, { x, y, vx, vy, life, max: life, heavy });
    b.img.setVisible(true).setTint(color).setAlpha(1).setPosition(x, y).setScale(size, size * 0.3).setRotation(Math.atan2(vy, vx));
  }
  burst(x: number, y: number, color: number, n: number): void {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2,
        v = (0.35 + Math.random()) * (n < 8 ? 120 : 270);
      this.spark(x, y, Math.cos(a) * v, Math.sin(a) * v - (i % 3 ? 0 : 90), i % 4 === 1 ? 0xfff8dc : color, 0.28 + Math.random() * 0.34, 1.3 + Math.random() * 2, i % 3 === 0);
    }
  }
  /** A white cut of light on a hit. */
  flash(x: number, y: number, color: number, size = 1): void {
    const f = this.flashes.find((i) => !i.visible) ?? this.flashes[0];
    f.setVisible(true).setPosition(x, y).setTint(color).setAlpha(1).setRotation(Math.random() * 1.6 - 0.8).setScale(0.6 * size, 0.7 * size);
  }
  step(dt: number, t: number): void {
    const s = this.s,
      cam = s.cameras.main,
      { scrollX: cx, scrollY: cy } = cam;
    for (const b of this.bits) {
      if (b.life <= 0) continue;
      b.life -= dt;
      if (b.life <= 0) {
        b.img.setVisible(false);
        continue;
      }
      const drag = 1 - Math.min(1, (b.heavy ? 1.2 : 4.6) * dt);
      b.vx *= drag;
      b.vy = b.vy * drag + (b.heavy ? 760 * dt : 0);
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      const k = b.life / b.max,
        stretch = Math.min(3.4, 0.5 + Math.hypot(b.vx, b.vy) * 0.011);
      b.img.setPosition(b.x, b.y).setRotation(Math.atan2(b.vy, b.vx)).setScale(stretch * k + 0.2, 0.42 * k + 0.1).setAlpha(Math.min(1, k * 1.8));
    }
    for (const f of this.flashes)
      if (f.visible) {
        f.setAlpha(f.alpha - dt * 7.5).setScale(f.scaleX + dt * 9, f.scaleY * (1 - Math.min(1, dt * 9)));
        if (f.alpha <= 0.02) f.setVisible(false);
      }
    this.drift(dt, t, cx, cy);
    for (const st of this.stars) {
      const x = (((st.x - cx * 0.05) % (VW + 40)) + VW + 40) % (VW + 40);
      const tw = 0.5 + 0.5 * Math.sin(t * (0.7 + (st.t % 1.6)) + st.t * 7);
      st.img.setPosition(x - 20, st.y - Math.min(60, cy * 0.02)).setAlpha(0.14 + 0.74 * tw * tw).setScale(st.size * (0.7 + 0.5 * tw));
    }
    if (this.comet) {
      this.cometT -= dt;
      const c = this.comet;
      if (this.cometT <= 0) {
        this.cometT = 5 + Math.random() * 7;
        c.setVisible(true).setPosition(140 + Math.random() * 760, 16 + Math.random() * 90).setAlpha(1).setScale(0.35, 2).setRotation(2.0 + Math.PI);
      } else if (c.visible) {
        c.setPosition(c.x - 660 * dt, c.y + 302 * dt).setAlpha(c.alpha - dt * 1.35);
        if (c.alpha <= 0.02) c.setVisible(false);
      }
    }
    // Look a little ahead of the courier. Frame-rate independent.
    const want = s.dashT > 0 || Math.abs(s.vx) > 60 ? Math.sign(s.vx) * 58 : 0;
    this.look += (want - this.look) * (1 - Math.exp(-dt * 2.1));
    cam.setFollowOffset(-this.look, 0);
    this.veils.forEach((v, i) => v.setTilePosition(cx * 1.28, 0).setY((i ? VH + 58 : -26) - Phaser.Math.Clamp((s.vy || 0) * 0.008, -5, 5)));
    if (this.dawn) this.lift = Math.min(1, this.lift + 0.008);
    this.shade(t, cx, cy);
    this.watch(dt);
  }
  private drift(dt: number, t: number, cx: number, cy: number) {
    const { motes, tint } = this.air,
      hx = this.s.x + 11,
      hy = this.s.y + 15;
    this.motes.forEach((m, i) => {
      m.t += dt;
      const lane = 0.6 + (i % 7) * 0.13;
      let ax = Math.sin(m.t * 0.9 + i) * 16,
        ay = Math.cos(m.t * 0.7 + i * 2) * 13 - 5;
      if (motes === 'ember') ay = -46 * lane;
      else if (motes === 'gust') {
        ax = -190 * lane;
        ay = 22 + Math.sin(m.t * 3 + i) * 20;
      } else if (motes === 'dust') ay = 9 * lane;
      // Air pushed aside by the courier.
      const dx = m.x - hx,
        dy = m.y - hy,
        d = dx * dx + dy * dy;
      if (d < 4900) {
        const push = (1 - d / 4900) * (this.s.dashT > 0 ? 1500 : 420);
        m.vx += (Math.sign(dx) * push + this.s.vx * 1.4) * dt;
        m.vy += Math.sign(dy) * push * dt;
      }
      const ease = 1 - Math.exp(-dt * 1.7);
      m.vx += (ax - m.vx) * ease;
      m.vy += (ay - m.vy) * ease;
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      // Wrap around the camera, so a few motes fill any floor.
      m.x = cx - 30 + ((((m.x - cx + 30) % (VW + 60)) + VW + 60) % (VW + 60));
      m.y = cy - 30 + ((((m.y - cy + 30) % (VH + 60)) + VH + 60) % (VH + 60));
      const blink = 0.5 + 0.5 * Math.sin(m.t * (motes === 'firefly' ? 2.1 : 1.1) + i * 1.7);
      m.img
        .setPosition(m.x, m.y)
        .setTint(tint[i % 3 ? 0 : 1])
        .setAlpha((i % 9 ? 0.75 : 0.95) * (0.15 + 0.85 * blink));
      if (motes === 'gust' && i % 9) m.img.setScale(0.3 * lane, 0.03).setRotation(-0.1);
      else m.img.setScale((i % 9 ? 0.07 : 0.26) * (0.6 + lane * 0.6));
    });
  }
  private shade(t: number, cx: number, cy: number) {
    if (!this.rt) return;
    let n = 0,
      h = 0;
    const cut = (x: number, y: number, r: number, a: number) => {
      const sx = x - cx,
        sy = y - cy;
      if (n >= this.holes.length || sx < -r || sx > VW + r || sy < -r || sy > VH + r) return;
      this.holes[n++].setPosition(sx / 2, sy / 2).setScale(r / 256).setAlpha(a);
    };
    const s = this.s;
    for (const l of this.lamps) {
      if (Math.abs(l.x - cx - VW / 2) > VW / 2 + l.r || Math.abs(l.y - cy - VH / 2) > VH / 2 + l.r) continue;
      const f = 0.93 + 0.05 * Math.sin(t * 2.3 + l.seed) + 0.02 * Math.sin(t * 13 + l.seed);
      cut(l.x, l.y, l.r * f, 0.92);
      if (h < this.halos.length)
        this.halos[h++].setVisible(true).setPosition(l.x, l.y).setTint(l.color).setAlpha(0.3 * f).setDisplaySize(l.r * 1.55 * f, l.r * 1.55 * f);
    }
    for (; h < this.halos.length; h++) this.halos[h].setVisible(false);
    cut(s.x + 11 + s.face * 14, s.y + 10, 235 + s.energy * 22 + (s.pulse > 0 ? 190 : 0) + 4 * Math.sin(t * 3), 1);
    if (s.boss && !s.boss.dead) cut(s.boss.x, s.boss.y, 240, 0.9);
    for (const o of s.orbs) cut(o.x, o.y, 74, 0.85);
    for (const h of s.boss?.hazards ?? []) cut(h.x, h.y, 90, 0.8);
    for (const r of s.rays) cut(r.x, r.y, 96, 0.85);
    // Awake faults carry a faint light of their own, so none can hit you unseen.
    for (const e of s.enemies) if (e.hp) cut(e.x + e.w / 2, e.y + e.h / 2, e.state === 'aim' || e.state === 'rush' ? 105 : 78, e.awake ? 0.8 : 0.4);
    this.rt.clear();
    this.rt.fill(this.air.shade, (save.settings.calm ? this.air.dark * 0.6 : this.air.dark) * (1 - this.lift));
    this.rt.erase(this.holes.slice(0, n));
  }
  /** Drops the light layer on a computer that cannot hold 26 frames a second. */
  private watch(dt: number) {
    if (!this.s.game.loop.running || document.hidden) return;
    this.slow = Math.max(0, this.slow + (dt > 1 / 26 ? dt : -dt * 1.5));
    if (this.slow < 3.5 || !this.rt) return;
    weak = true;
    this.rt.destroy();
    this.rt = undefined;
    this.halos.forEach((x) => x.setVisible(false));
    this.veils.forEach((x) => x.setVisible(false));
    this.motes.splice(30).forEach((m) => m.img.destroy());
  }
}
