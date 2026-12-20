import Phaser from 'phaser';
import { FLOORS, TILE, ROWS, type Floor } from '../data/floors';
import { vlanById, vlanOfDoor, vlanOfSocket, canPass } from '../data/vlans';
import { save, store, lessonDone, payOnce } from './save';
import { input, setInputBlocked } from './input';
import { sfx, setMood } from '../sfx';
import { toast, say, hint, hud, hudRefresh, showHud } from './ui';
import { openConsole, consoleOpen } from './console';
import { openLesson } from '../learn/api';
import { LESSONS, LESSON_ORDER } from '../learn/content';
import { openPause, openMap } from './menus';
import { ensureTextures } from './textures';

const HW = 20, HH = 28; // hero hitbox
const GRAV = 1900, RUN = 235, JUMP = 640, DASH_V = 560;
interface Enemy { kind: 'e' | 'f'; x: number; y: number; w: number; h: number; vx: number; vy: number; dir: number; awake: boolean; img: Phaser.GameObjects.Image; hp: number; hx: number; t: number }
interface Thing { ch: string; tx: number; ty: number; img?: Phaser.GameObjects.Image; got?: boolean }
interface Orb { x: number; y: number; vx: number; vy: number; vlan: number; life: number; img: Phaser.GameObjects.Image }
interface Boss { x: number; y: number; hp: number; max: number; vlan: number; t: number; change: number; tele: number; atk: number; img: Phaser.GameObjects.Image; glyph: Phaser.GameObjects.Text; active: boolean; flash: number; clink: number; dead: boolean; baseX: number }

let sessionMs = 0, warned = false;
export const resetSession = (): void => { sessionMs = 0; warned = false; };
const rnd = <T,>(a: T[]): T => a[Math.floor(Math.random() * a.length)];
const NPC_LINES = ['קשת ישנה על המתג הראשי. זזזז...', 'פתק בכף ידה: "כל חדר קיבל צבע כדי שלא ישמעו זה את זה."', 'פתק שני: "למטה, בקומת האפור, מחכה טרמינל הוראות. תלמדו, ותקבלו את היכולת לצבוע."'];
const SIGNS: Record<string, string> = {
  lobby: 'השלט: "מגדל הצבעים. קומה אחת למטה: האפור. חזרו לכאן ללמוד, לנוח ולקנות."',
  f1: 'השלט: "אזור Broadcast אחד. כל פינג נשמע בכל הקומה. הטרמינל בקצה."',
};

export class PlayScene extends Phaser.Scene {
  fl!: Floor; things: Thing[] = []; enemies: Enemy[] = []; orbs: Orb[] = []; boss: Boss | null = null;
  x = 0; y = 0; vx = 0; vy = 0; face = 1; ground = false; coyote = 0; buf = 0; dashT = 0; dashCd = 0; pingT = 0; pingCd = 0; inv = 0; vlan = 1;
  hero!: Phaser.GameObjects.Container; cloak!: Phaser.GameObjects.Image; glow!: Phaser.GameObjects.Image;
  tilesG!: Phaser.GameObjects.Graphics; dynG!: Phaser.GameObjects.Graphics; pingG!: Phaser.GameObjects.Graphics;
  gateOpen = false; lastSafe = { x: 0, y: 0 }; safeT = 0; npcI = 0; overlay = false; hitCount = 0; bossBar!: HTMLElement; dead = false;
  racks!: Phaser.GameObjects.TileSprite; far!: Phaser.GameObjects.TileSprite;
  initSpawn: 'above' | 'below' | 'checkpoint' = 'checkpoint';
  constructor() { super('play'); }

  init(d: { floor?: string; spawn?: 'above' | 'below' | 'checkpoint' }): void { this.fl = FLOORS[d.floor ?? save.checkpoint.floor] ?? FLOORS.lobby; this.initSpawn = d.spawn ?? 'checkpoint'; }

  create(): void {
    ensureTextures(this);
    const f = this.fl;
    this.things = []; this.enemies = []; this.orbs = []; this.boss = null; this.dead = false; this.overlay = false; this.vx = this.vy = 0;
    this.vlan = save.vlan || 1;
    this.cameras.main.setBounds(0, 0, f.w * TILE, ROWS * TILE);
    const bg = this.add.graphics().setScrollFactor(0).setDepth(-30);
    bg.fillGradientStyle(f.sky[0], f.sky[0], f.sky[1], f.sky[1], 1); bg.fillRect(0, 0, 960, 540);
    this.far = this.add.tileSprite(0, 0, 960, 540, 'racks').setOrigin(0).setScrollFactor(0).setDepth(-25).setTint(f.accent).setAlpha(0.1);
    this.racks = this.add.tileSprite(0, 0, 960, 540, 'racks').setOrigin(0).setScrollFactor(0).setDepth(-20).setTint(f.accent).setAlpha(0.18).setTilePosition(200, 0);
    this.tilesG = this.add.graphics().setDepth(0);
    this.dynG = this.add.graphics().setDepth(2); this.pingG = this.add.graphics().setDepth(6);
    this.drawTiles();
    this.parse();
    this.glow = this.add.image(0, 0, 'glow').setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.5).setDepth(5).setScale(2.2);
    this.cloak = this.add.image(0, 2, 'hcloak').setTint(vlanById(this.vlan).color);
    const face = this.add.image(0, -8, 'hface'), lamp = this.add.image(11, 4, 'hlamp');
    this.hero = this.add.container(0, 0, [this.cloak, face, lamp]).setDepth(4);
    this.spawnHero();
    this.cameras.main.startFollow(this.hero, true, 0.12, 0.12); this.cameras.main.setDeadzone(60, 40); this.cameras.main.fadeIn(400, 0, 0, 0);
    this.cameras.main.scrollX = Phaser.Math.Clamp(this.x - 480, 0, f.w * TILE - 960); this.cameras.main.scrollY = 0;
    for (let i = 0; i < 28; i++) { const m = this.add.image(Math.random() * f.w * TILE, Math.random() * 540, 'dot').setAlpha(0.25).setDepth(-5).setScale(0.5 + Math.random()); this.tweens.add({ targets: m, y: m.y - 40 - Math.random() * 60, alpha: 0, duration: 3500 + Math.random() * 3000, yoyo: true, repeat: -1, delay: Math.random() * 3000 }); }
    this.bossBar = document.getElementById('bossbar') ?? this.makeBossBar();
    this.bossBar.classList.add('hide');
    this.gateOpen = this.gateIsOpen();
    this.syncAbilities();
    showHud(true); hudRefresh(); setMood(f.mood); setInputBlocked(false);
    if (!save.seenTips['first']) { save.seenTips['first'] = true; store(); setTimeout(() => say('טיפ', 'חיצים לריצה, רווח לקפיצה, J לפינג, K לדאש, E לשימוש. M למפה.', 7000), 700); }
    (window as unknown as { __vd?: unknown }).__vd = this;
    this.events.once('shutdown', () => { hint(null); this.bossBar.classList.add('hide'); });
  }
  makeBossBar(): HTMLElement { const b = document.createElement('div'); b.id = 'bossbar'; b.innerHTML = '<span></span><div><i></i></div>'; document.body.append(b); return b; }

  // ---------- map ----------
  at(tx: number, ty: number): string { const f = this.fl; if (tx < 0 || tx >= f.w || ty < 0) return '#'; if (ty >= ROWS) return '.'; return f.rows[ty][tx]; }
  isSolid(tx: number, ty: number): boolean {
    const c = this.at(tx, ty);
    if (c === '#') return true;
    if (c === 'g') return !this.gateOpen;
    if (c >= 'a' && c <= 'd') { const v = vlanOfDoor(c); return !v || !canPass(this.vlan, v.id); }
    return false;
  }
  hits(x: number, y: number, w: number, h: number): boolean {
    for (let ty = Math.floor(y / TILE); ty <= Math.floor((y + h - 0.01) / TILE); ty++) for (let tx = Math.floor(x / TILE); tx <= Math.floor((x + w - 0.01) / TILE); tx++) if (this.isSolid(tx, ty)) return true;
    return false;
  }
  drawTiles(): void {
    const g = this.tilesG, f = this.fl; g.clear();
    const solid = (tx: number, ty: number) => this.at(tx, ty) === '#';
    for (let ty = 0; ty < ROWS; ty++) for (let tx = 0; tx < f.w; tx++) {
      if (!solid(tx, ty)) continue;
      const x = tx * TILE, y = ty * TILE;
      g.fillStyle(0x161a26, 1).fillRect(x, y, TILE, TILE);
      g.fillStyle(0x1e2434, 1).fillRect(x + 1, y + 1, TILE - 2, TILE - 2);
      if (!solid(tx, ty - 1)) g.fillStyle(f.accent, 0.85).fillRect(x, y, TILE, 3);
      if (!solid(tx, ty + 1)) g.fillStyle(f.accent, 0.25).fillRect(x, y + TILE - 2, TILE, 2);
      if ((tx * 7 + ty * 13) % 9 === 0) g.fillStyle(f.accent, 0.35).fillRect(x + 6, y + 10, 4, 4);
    }
    for (let ty = 0; ty < ROWS; ty++) for (let tx = 0; tx < f.w; tx++) {
      if (this.at(tx, ty) !== '^') continue;
      const x = tx * TILE, y = ty * TILE;
      g.fillStyle(0xff5d6c, 1).fillTriangle(x + 2, y + TILE, x + 10, y + 12, x + 16, y + TILE).fillTriangle(x + 14, y + TILE, x + 22, y + 12, x + 30, y + TILE);
    }
  }
  parse(): void {
    const f = this.fl;
    for (let ty = 0; ty < ROWS; ty++) for (let tx = 0; tx < f.w; tx++) {
      const c = f.rows[ty][tx], cx = tx * TILE + TILE / 2, cy = ty * TILE + TILE / 2;
      if (c === 'o') { const key = f.id + ':o:' + tx + ':' + ty; if (save.paid[key]) continue; const img = this.add.image(cx, cy, 'coin').setDepth(3); this.tweens.add({ targets: img, y: cy - 4, yoyo: true, repeat: -1, duration: 700 + (tx % 5) * 90 }); this.things.push({ ch: 'o', tx, ty, img }); }
      else if (c === 'K') { const key = f.id + ':K:' + tx; if (save.cards.includes(key)) continue; const img = this.add.image(cx, cy, 'card').setDepth(3); this.tweens.add({ targets: img, angle: 8, yoyo: true, repeat: -1, duration: 900 }); this.things.push({ ch: 'K', tx, ty, img }); }
      else if (c === 'e' || c === 'f') {
        const img = this.add.image(cx, cy, c === 'e' ? 'echo' : 'flier').setDepth(3);
        this.enemies.push({ kind: c, x: tx * TILE + 4, y: ty * TILE + (c === 'e' ? 6 : 2), w: 24, h: 24, vx: 0, vy: 0, dir: Math.random() < 0.5 ? -1 : 1, awake: f.mood !== 'gray', img, hp: 1, hx: tx * TILE, t: Math.random() * 6 });
      }
      else if ('SLNTUX'.includes(c)) { const img = this.add.image(cx, cy - (c === 'L' ? 16 : 0), c === 'S' ? 'save' : c === 'L' ? 'terminal' : c === 'N' ? 'guard' : c === 'T' ? 'sign' : 'stairs').setDepth(1); if (c === 'U') img.setFlipY(true); this.things.push({ ch: c, tx, ty, img }); }
      else if (c === 'Z') this.makeBoss(cx, cy);
      else if (vlanOfSocket(c)) { const v = vlanOfSocket(c)!; const ring = this.add.image(cx, cy + 2, 'socket').setTint(v.color).setDepth(1); this.tweens.add({ targets: ring, scale: 1.12, yoyo: true, repeat: -1, duration: 900 }); this.add.text(cx, cy + 1, v.shape, { fontSize: '14px', color: '#0b1020', fontStyle: 'bold' }).setOrigin(0.5).setDepth(2); this.things.push({ ch: c, tx, ty, img: ring }); }
      else if (c >= 'a' && c <= 'd' && f.rows[ty - 1]?.[tx] !== c) { const v = vlanOfDoor(c)!; let h = 0; while (f.rows[ty + h]?.[tx] === c) h++; const mid = ty * TILE + (h * TILE) / 2; this.add.text(cx, Math.min(mid, 14 * TILE), v.shape + '\n' + v.id, { fontSize: '20px', color: '#ffffff', align: 'center', fontStyle: 'bold', stroke: '#000', strokeThickness: 4 }).setOrigin(0.5).setDepth(3); }
    }
  }
  spawnHero(): void {
    const f = this.fl; let tx = 3, ty = 16;
    const find = (ch: string) => { for (let y = 0; y < ROWS; y++) for (let x = 0; x < f.w; x++) if (f.rows[y][x] === ch) return { x, y }; return null; };
    if (this.initSpawn === 'checkpoint' && save.checkpoint.floor === f.id) { tx = save.checkpoint.x; ty = save.checkpoint.y; }
    else { const p = find(this.initSpawn === 'above' ? 'U' : this.initSpawn === 'below' ? 'X' : 'S'); if (p) { tx = p.x + (this.initSpawn === 'below' ? -1 : 1); ty = p.y; } }
    this.x = tx * TILE + (TILE - HW) / 2; this.y = (ty + 1) * TILE - HH; this.lastSafe = { x: this.x, y: this.y };
  }
  gateIsOpen(): boolean { const g = this.fl.gate; if (!g) return true; if (g.lesson) return lessonDone(g.lesson); if (g.boss) return !!save.defeated[g.boss]; return true; }
  syncAbilities(): void { if (lessonDone('l30') && !save.abilities.paint) { save.abilities.paint = true; store(); } }

  // ---------- boss ----------
  makeBoss(cx: number, cy: number): void {
    if (save.defeated.colorManager) return;
    const img = this.add.image(cx, cy, 'boss').setDepth(4).setTint(vlanById(10).color);
    const glyph = this.add.text(cx, cy, '●', { fontSize: '30px', color: '#0b1020', fontStyle: 'bold' }).setOrigin(0.5).setDepth(5);
    this.boss = { x: cx, y: cy, hp: 12, max: 12, vlan: 10, t: 0, change: 6.5, tele: 0, atk: 2, img, glyph, active: false, flash: 0, clink: 0, dead: false, baseX: cx };
  }
  updateBoss(dt: number): void {
    const b = this.boss; if (!b || b.dead) return;
    if (!b.active) { if (this.x > 114 * TILE) { b.active = true; this.bossBar.classList.remove('hide'); setMood('boss'); toast('מנהל הצבעים: "אף צבע לא עובר בלי רשות!"', 3200); } else return; }
    const calm = save.settings.calm, phase2 = b.hp <= b.max / 2;
    b.t += dt; b.x = b.baseX + Math.sin(b.t * 0.7) * 320; b.y = 7 * TILE + Math.sin(b.t * 1.3) * 22;
    b.change -= dt; b.atk -= dt; b.flash = Math.max(0, b.flash - dt); b.clink = Math.max(0, b.clink - dt);
    if (b.tele > 0) { b.tele -= dt; if (b.tele <= 0) { const ids = [10, 20, 30].filter((v) => v !== b.vlan); b.vlan = rnd(ids); b.change = (phase2 ? 4.5 : 6.5) * (calm ? 1.4 : 1); sfx.paint(); } }
    else if (b.change <= 0) { b.tele = 1; sfx.nope(); }
    if (b.atk <= 0 && b.tele <= 0) {
      b.atk = (phase2 ? 1.6 : 2.4) * (calm ? 1.5 : 1);
      const ang = Math.atan2(this.y - b.y, this.x - b.x), n = phase2 ? 4 : 3;
      for (let i = 0; i < n; i++) { const a = ang + (i - (n - 1) / 2) * 0.28, v = rnd([10, 20, 30]), sp = calm ? 110 : 150; const img = this.add.image(b.x, b.y, 'orb').setTint(vlanById(v).color).setDepth(4); this.orbs.push({ x: b.x, y: b.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vlan: v, life: 6, img }); }
      sfx.ping();
    }
    const v = vlanById(b.vlan);
    b.img.setPosition(b.x, b.y).setTint(b.tele > 0 ? (Math.floor(b.t * 20) % 2 ? 0xffffff : 0x555566) : v.color).setScale(b.flash > 0 ? 1.12 : 1);
    b.glyph.setPosition(b.x, b.y).setText(v.shape);
    (this.bossBar.querySelector('i') as HTMLElement).style.width = (100 * b.hp / b.max) + '%';
    (this.bossBar.querySelector('span') as HTMLElement).textContent = 'מנהל הצבעים · ' + v.shape + ' VLAN ' + v.id + (b.tele > 0 ? ' · מחליף צבע' : '');
  }
  killBoss(): void {
    const b = this.boss!; b.dead = true; sfx.boom(); this.cameras.main.shake(500, 0.01);
    this.burst(b.x, b.y, vlanById(b.vlan).color, 30); b.img.destroy(); b.glyph.destroy(); this.orbs.forEach((o) => o.img.destroy()); this.orbs = [];
    save.defeated.colorManager = true; const c = payOnce('boss.colorManager', 60); store(); this.bossBar.classList.add('hide'); setMood(this.fl.mood); hudRefresh();
    toast('מנהל הצבעים נפל. השער נפתח. +' + c + ' ביטים', 4200); say('מנהל הצבעים', 'צבע זה לא קישוט. צבע זה חוק. לכו, ושמרו עליו.', 5200);
  }

  // ---------- helpers ----------
  burst(x: number, y: number, color: number, n = 10): void {
    for (let i = 0; i < n; i++) { const p = this.add.image(x, y, 'dot').setTint(color).setDepth(7).setScale(1.2); const a = Math.random() * 6.28, d = 20 + Math.random() * 50; this.tweens.add({ targets: p, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, alpha: 0, duration: 450, onComplete: () => p.destroy() }); }
  }
  hurt(n = 1, from = 0): void {
    if (this.inv > 0 || this.dashT > 0 || this.dead) return;
    if (save.settings.calm && (this.hitCount++ % 2 === 0)) { this.inv = 1.4; sfx.hit(); this.burst(this.x + HW / 2, this.y + 10, 0xffffff, 6); return; }
    save.hp = Math.max(0, save.hp - n); this.inv = 1.5; sfx.hurt(); this.cameras.main.shake(160, 0.006);
    this.vy = -300; this.vx = (from ? from : -this.face) * 240; hudRefresh();
    if (save.hp <= 0) this.faint();
  }
  faint(): void {
    this.dead = true; setInputBlocked(true); toast('נרדמתם... חוזרים לשקע האחרון', 2400);
    this.cameras.main.fadeOut(600, 0, 0, 0);
    this.time.delayedCall(700, () => { save.hp = save.maxHp; store(); this.scene.restart({ floor: save.checkpoint.floor, spawn: 'checkpoint' }); });
  }
  goFloor(id: string | undefined, spawn: 'above' | 'below'): void {
    if (!id || !FLOORS[id]) { toast('הקומה הזאת עוד בבנייה. תחזרו בגרסה הבאה!', 3200); return; }
    this.dead = true; setInputBlocked(true); sfx.door(); this.cameras.main.fadeOut(350, 0, 0, 0);
    this.time.delayedCall(380, () => this.scene.restart({ floor: id, spawn }));
  }
  startLesson(id: string): void {
    const L = LESSONS[id]; if (!L) return;
    this.overlay = true; setInputBlocked(true); hint(null);
    openLesson(id, L.floorTitle, () => {
      this.overlay = false; setInputBlocked(false);
      if (lessonDone(id)) { sessionMs = 0; warned = false; }
      this.syncAbilities(); store(); hudRefresh();
    });
  }
  nextLesson(): string | null { return LESSON_ORDER.find((id) => !lessonDone(id)) ?? null; }

  doUse(t: Thing): void {
    const f = this.fl;
    if (t.ch === 'S') { save.hp = save.maxHp; save.checkpoint = { floor: f.id, x: t.tx, y: t.ty }; store(); sfx.save(); hudRefresh(); toast('נשמר. החיים התמלאו.'); this.burst(t.tx * TILE + 16, t.ty * TILE + 16, 0x7cf3ff, 14); }
    else if (t.ch === 'L') { const id = f.id === 'f1' ? 'l30' : this.nextLesson(); if (id) this.startLesson(id); else toast('כל השיעורים של הקומות הקיימות הושלמו. עוד קומות בדרך!', 3600); }
    else if (t.ch === 'N') say('', NPC_LINES[this.npcI++ % NPC_LINES.length], 5200);
    else if (t.ch === 'T') say('', SIGNS[f.id] ?? '...', 5200);
    else if (t.ch === 'U') this.goFloor(f.up, 'below');
    else if (t.ch === 'X') this.goFloor(f.down, 'above');
    else if (vlanOfSocket(t.ch)) this.useSocket(vlanOfSocket(t.ch)!.id);
  }
  useSocket(id: number): void {
    if (!save.abilities.paint) { toast('הפורט אפור ואתם עוד לא יודעים לצבוע. למדו את שיעור 30 בטרמינל.', 3600); sfx.nope(); return; }
    if (this.vlan === id) { toast('כבר ב-VLAN ' + id + '.'); return; }
    const v = vlanById(id); this.overlay = true; setInputBlocked(true); hint(null);
    openConsole({
      title: 'פורט VLAN ' + id + ' · ' + v.name, why: 'כדי לעבור דלתות בצבע ' + v.shape + ' צריך לשייך את הפורט שלכם ל-VLAN ' + id + '.', prompt: 'Switch(config-if)#',
      steps: [
        { expect: 'switchport mode access', hint: 'קודם פורט גישה (Access).', wrong: ['switchport mode trunk', 'mode access'] },
        { expect: 'switchport access vlan ' + id, hint: 'שייכו ל-VLAN ' + id + '.', wrong: ['switchport access vlan ' + (id === 10 ? 20 : 10), 'vlan ' + id + ' access'] },
      ],
      onDone: () => { this.vlan = id; save.vlan = id; store(); this.cloak.setTint(v.color); sfx.paint(); hudRefresh(); this.burst(this.x + 10, this.y + 14, v.color, 22); toast('צבעתם ב-' + v.shape + ' VLAN ' + id); },
      onClose: () => { this.overlay = false; setInputBlocked(false); },
    });
  }

  // ---------- frame ----------
  update(_t: number, ms: number): void {
    const dt = Math.min(ms, 50) / 1000;
    if (!this.dead) {
      if (input.pressed('menu') && !consoleOpen() && !this.overlay) { this.overlay = true; setInputBlocked(true); openPause(() => { this.overlay = false; setInputBlocked(false); hudRefresh(); }, this.fl); }
      else if (input.pressed('map') && !this.overlay) { this.overlay = true; setInputBlocked(true); openMap(this.fl, this.x, this.y, () => { this.overlay = false; setInputBlocked(false); }); }
      if (!this.overlay) { this.stepHero(dt); this.stepEnemies(dt); this.updateBoss(dt); this.stepOrbs(dt); this.stepThings(); this.stepTimer(ms); }
      this.checkGate();
    }
    this.hero.setPosition(this.x + HW / 2, this.y + HH / 2); this.hero.setAlpha(this.inv > 0 && Math.floor(this.inv * 14) % 2 ? 0.35 : 1);
    this.glow.setPosition(this.x + HW / 2, this.y + 10).setAlpha(0.45 + Math.sin(this.time.now / 300) * 0.06);
    const cam = this.cameras.main; this.racks.tilePositionX = cam.scrollX * 0.25 + 200; this.far.tilePositionX = cam.scrollX * 0.12;
    this.drawDynamic();
    hud(this.fl.title, this.vlan);
    this.markVisited();
    input.endFrame();
  }
  stepTimer(ms: number): void {
    if (this.fl.id === 'lobby') return;
    sessionMs += ms; save.playMs += ms;
    if (!warned && sessionMs > 8 * 60000) { warned = true; toast('המנורה מהבהבת... עוד כשתי דקות והחשמל יופסק. סיימו מה שאתם עושים.', 5000); }
    if (sessionMs > 10 * 60000) {
      sessionMs = 0; warned = false; this.dead = true; setInputBlocked(true); sfx.boom();
      toast('הפסקת חשמל! חוזרים ללובי. זה זמן לשיעור.', 3600); this.cameras.main.fadeOut(900, 0, 0, 0);
      this.time.delayedCall(1000, () => { save.checkpoint = { floor: 'lobby', x: 22, y: 16 }; store(); this.scene.restart({ floor: 'lobby', spawn: 'checkpoint' }); });
    }
  }
  checkGate(): void { const o = this.gateIsOpen(); if (o && !this.gateOpen) { sfx.door(); toast('השער נפתח!'); this.cameras.main.shake(300, 0.005); } this.gateOpen = o; }
  markVisited(): void { const k = this.fl.id + ':' + Math.floor(this.x / TILE / 6); if (!save.rooms[k]) save.rooms[k] = true; }

  stepHero(dt: number): void {
    const dir = (input.held('right') ? 1 : 0) - (input.held('left') ? 1 : 0);
    if (dir) this.face = dir;
    this.inv = Math.max(0, this.inv - dt); this.dashCd = Math.max(0, this.dashCd - dt); this.pingCd = Math.max(0, this.pingCd - dt); this.pingT = Math.max(0, this.pingT - dt);
    if (input.pressed('dash') && this.dashCd <= 0 && this.dashT <= 0) { this.dashT = 0.16; this.dashCd = 0.55; sfx.dash(); this.vy = 0; }
    if (this.dashT > 0) { this.dashT -= dt; this.vx = this.face * DASH_V; this.vy = 0; }
    else { const target = dir * RUN, acc = this.ground ? 2400 : 1500; if (this.vx < target) this.vx = Math.min(target, this.vx + acc * dt); else if (this.vx > target) this.vx = Math.max(target, this.vx - acc * dt); this.vy += GRAV * dt; }
    this.coyote = this.ground ? 0.1 : this.coyote - dt; this.buf = input.pressed('jump') ? 0.12 : this.buf - dt;
    if (this.buf > 0 && this.coyote > 0) { this.vy = -JUMP; this.buf = 0; this.coyote = 0; this.ground = false; sfx.jump(); }
    if (!input.held('jump') && this.vy < -220 && this.dashT <= 0) this.vy = -220;
    this.vy = Math.min(this.vy, 900);
    this.x += this.vx * dt;
    if (this.hits(this.x, this.y, HW, HH)) { const dx = this.vx > 0 ? -1 : 1; for (let i = 0; i < 40 && this.hits(this.x, this.y, HW, HH); i++) this.x += dx; this.vx = 0; }
    this.y += this.vy * dt; this.ground = false;
    if (this.hits(this.x, this.y, HW, HH)) { const dy = this.vy > 0 ? -1 : 1; for (let i = 0; i < 40 && this.hits(this.x, this.y, HW, HH); i++) this.y += dy; if (this.vy > 0) this.ground = true; this.vy = 0; }
    if (this.vy >= 0 && this.hits(this.x, this.y + 1, HW, HH)) this.ground = true;
    if (this.ground) { this.safeT += dt; if (this.safeT > 0.4 && !this.hazardNear()) this.lastSafe = { x: this.x, y: this.y }; } else this.safeT = 0;
    if (this.y > ROWS * TILE + 60) { this.hurt(1); if (!this.dead) { this.x = this.lastSafe.x; this.y = this.lastSafe.y; this.vx = this.vy = 0; } }
    const by = Math.floor((this.y + HH - 3) / TILE);
    if (this.at(Math.floor((this.x + HW / 2) / TILE), by) === '^' || this.at(Math.floor(this.x / TILE), by) === '^' || this.at(Math.floor((this.x + HW) / TILE), by) === '^') { this.hurt(1); if (!this.dead) { this.x = this.lastSafe.x; this.y = this.lastSafe.y; this.vx = this.vy = 0; } }
    if (input.pressed('ping') && this.pingCd <= 0) { this.pingCd = 0.34; this.pingT = 0.18; sfx.ping(); this.doPing(); }
    this.cloak.setScale((this.face > 0 ? 1 : -1) * (1 + Math.min(0.1, Math.abs(this.vx) / 3000)), 1 - Math.min(0.1, Math.abs(this.vy) / 6000)); this.cloak.setRotation(this.vx / 1800);
  }
  hazardNear(): boolean { const tx = Math.floor((this.x + HW / 2) / TILE), ty = Math.floor((this.y + HH - 2) / TILE); for (let d = -2; d <= 2; d++) if (this.at(tx + d, ty) === '^') return true; return false; }
  doPing(): void {
    const x0 = this.face > 0 ? this.x + HW : this.x - 60, y0 = this.y - 8, w = 60, h = HH + 16;
    for (const e of this.enemies) { if (e.hp <= 0) continue; if (e.x < x0 + w && e.x + e.w > x0 && e.y < y0 + h && e.y + e.h > y0) { e.hp = 0; this.burst(e.x + 12, e.y + 12, 0x7cf3ff, 12); e.img.destroy(); sfx.hit(); this.coinDrop(e); } }
    if (this.fl.mood === 'gray') { for (const e of this.enemies) if (e.hp > 0 && !e.awake && Math.abs(e.x - this.x) < 420) e.awake = true; }
    const b = this.boss;
    if (b && b.active && !b.dead && b.x - 36 < x0 + w && b.x + 36 > x0 && b.y - 36 < y0 + h && b.y + 36 > y0) {
      if (b.tele > 0) { /* the shield flickers */ }
      else if (this.vlan === b.vlan) { b.hp--; b.flash = 0.15; sfx.hit(); this.burst(b.x, b.y, vlanById(b.vlan).color, 10); if (b.hp <= 0) this.killBoss(); }
      else if (b.clink <= 0) { b.clink = 2; sfx.nope(); toast('המגן שלו בצבע אחר! צבעו את עצמכם ב-' + vlanById(b.vlan).shape + ' VLAN ' + b.vlan + '.', 2400); }
    }
  }
  coinDrop(e: Enemy): void { const c = this.add.image(e.x + 12, e.y + 12, 'coin').setDepth(3); this.things.push({ ch: 'o', tx: -1, ty: -1, img: c }); }
  stepEnemies(dt: number): void {
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      e.t += dt;
      const dx = this.x - e.x, near = Math.abs(dx) < 260 && Math.abs(this.y - e.y) < 160;
      if (e.kind === 'e') {
        if (e.awake) { const sp = near ? 95 : 55; if (near) e.dir = dx > 0 ? 1 : -1; e.vx = e.dir * sp; } else e.vx = 0;
        e.vy = Math.min(e.vy + GRAV * dt, 700);
        e.x += e.vx * dt; if (this.hits(e.x, e.y, e.w, e.h)) { e.x -= e.vx * dt; e.dir *= -1; }
        else if (e.vx && !this.hits(e.x + e.dir * 14, e.y + 4, e.w, e.h + 8)) e.dir *= -1;
        e.y += e.vy * dt; if (this.hits(e.x, e.y, e.w, e.h)) { e.y -= e.vy * dt; e.vy = 0; }
        e.img.setPosition(e.x + 12, e.y + 12).setScale(1 + Math.sin(e.t * 6) * 0.06).setAlpha(e.awake ? 1 : 0.55);
      } else {
        if (e.awake) { if (near) { e.x += Math.sign(dx) * 70 * dt; e.y += Math.sign(this.y - e.y) * 40 * dt; } else { e.x = e.hx + Math.sin(e.t * 1.2) * 60; } }
        e.img.setPosition(e.x + 12, e.y + 12 + Math.sin(e.t * 4) * 3).setAlpha(e.awake ? 1 : 0.55);
      }
      e.img.setFlipX(this.x < e.x);
      if (this.x < e.x + e.w && this.x + HW > e.x && this.y < e.y + e.h && this.y + HH > e.y) this.hurt(1, this.x > e.x ? 1 : -1);
    }
  }
  stepOrbs(dt: number): void {
    for (const o of this.orbs) {
      o.life -= dt; o.x += o.vx * dt; o.y += o.vy * dt; o.img.setPosition(o.x, o.y);
      if (Math.abs(o.x - (this.x + HW / 2)) < 16 && Math.abs(o.y - (this.y + HH / 2)) < 20) {
        if (o.vlan === this.vlan) o.img.setAlpha(0.35); else { this.hurt(1, o.vx > 0 ? 1 : -1); o.life = 0; this.burst(o.x, o.y, vlanById(o.vlan).color, 6); }
      }
      if (this.isSolid(Math.floor(o.x / TILE), Math.floor(o.y / TILE))) o.life = 0;
      if (o.life <= 0) o.img.destroy();
    }
    this.orbs = this.orbs.filter((o) => o.life > 0);
  }
  stepThings(): void {
    const cx = this.x + HW / 2, cy = this.y + HH / 2; let near: Thing | null = null, nd = 1e9;
    for (const t of this.things) {
      if (t.got || !t.img) continue; const img = t.img; const px = img.x, py = img.y;
      const d = Math.hypot(px - cx, py - cy);
      if (t.ch === 'o' && d < 26) { t.got = true; img.destroy(); save.coins++; if (t.tx >= 0) save.paid[this.fl.id + ':o:' + t.tx + ':' + t.ty] = true; sfx.coin(); hudRefresh(); }
      else if (t.ch === 'K' && d < 30) { t.got = true; img.destroy(); const key = this.fl.id + ':K:' + t.tx; save.cards.push(key); store(); sfx.card(); toast('קלף ידע נמצא! (' + save.cards.length + ')', 3000); this.burst(px, py, 0xffd23d, 16); }
      else if (t.ch !== 'o' && t.ch !== 'K' && d < 46 && Math.abs(py - cy) < 50 && d < nd) { near = t; nd = d; }
    }
    if (near) {
      const label: Record<string, string> = { S: 'שמירה ומנוחה', L: 'טרמינל שיעורים', N: 'לדבר', T: 'לקרוא', U: 'למעלה', X: 'למטה' };
      const v = vlanOfSocket(near.ch); const text = v ? 'פורט VLAN ' + v.id : label[near.ch];
      const cam = this.cameras.main, canvas = this.game.canvas.getBoundingClientRect(), k = canvas.width / 960, im = near.img!;
      hint('E · ' + text, canvas.left + (im.x - cam.scrollX) * k, canvas.top + (im.y - cam.scrollY - 40) * k);
      if (input.pressed('use')) this.doUse(near);
    } else hint(null);
  }
  drawDynamic(): void {
    const g = this.dynG, cam = this.cameras.main, f = this.fl; g.clear();
    const x0 = Math.max(0, Math.floor(cam.scrollX / TILE) - 1), x1 = Math.min(f.w - 1, x0 + 32);
    const t = this.time.now / 1000;
    for (let ty = 0; ty < ROWS; ty++) for (let tx = x0; tx <= x1; tx++) {
      const c = f.rows[ty][tx], x = tx * TILE, y = ty * TILE;
      if (c >= 'a' && c <= 'd') { const v = vlanOfDoor(c)!, ok = canPass(this.vlan, v.id); g.fillStyle(v.color, ok ? 0.12 : 0.55).fillRect(x, y, TILE, TILE); g.fillStyle(v.color, ok ? 0.5 : 1).fillRect(x + 12, y, 8, TILE); if (!ok) g.fillStyle(0xffffff, 0.12 + 0.08 * Math.sin(t * 3 + ty)).fillRect(x, y, TILE, TILE); }
      else if (c === 'g' && !this.gateOpen) { g.fillStyle(0xffffff, 0.12).fillRect(x, y, TILE, TILE); g.fillStyle(0xff5d6c, 0.7 + 0.2 * Math.sin(t * 4 + ty)).fillRect(x + 11, y, 10, TILE); }
    }
    const pg = this.pingG; pg.clear();
    if (this.pingT > 0) { const p = 1 - this.pingT / 0.18, cx = this.x + HW / 2 + this.face * (14 + p * 36), cy = this.y + HH / 2; pg.lineStyle(3, vlanById(this.vlan).color, 1 - p); for (let r = 0; r < 3; r++) pg.strokeEllipse(cx + this.face * r * 6, cy, 14 + p * 22 + r * 8, 26 + p * 14); }
  }
}
