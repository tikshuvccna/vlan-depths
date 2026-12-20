import Phaser from 'phaser';
/** Every picture in the game is drawn here with shapes (no image files). Tinted textures are drawn white. */
export function ensureTextures(s: Phaser.Scene): void {
  const T = s.textures;
  if (T.exists('hcloak')) return;
  const make = (key: string, w: number, h: number, draw: (g: Phaser.GameObjects.Graphics) => void) => {
    const g = s.make.graphics({ x: 0, y: 0 }, false); draw(g); g.generateTexture(key, w, h); g.destroy();
  };
  make('hcloak', 26, 34, (g) => { g.fillStyle(0xffffff, 1).fillTriangle(13, 2, 1, 33, 25, 33); g.fillStyle(0xffffff, 1).fillRoundedRect(4, 4, 18, 22, 8); g.fillStyle(0x000000, 0.18).fillTriangle(13, 10, 5, 33, 13, 33); });
  make('hface', 16, 12, (g) => { g.fillStyle(0xffe9c9, 1).fillRoundedRect(0, 0, 16, 12, 5); g.fillStyle(0x1a1230, 1).fillCircle(5, 6, 1.7).fillCircle(11, 6, 1.7); });
  make('hlamp', 10, 12, (g) => { g.fillStyle(0xffd23d, 1).fillRoundedRect(1, 3, 8, 8, 3); g.fillStyle(0xffffff, 0.8).fillCircle(5, 7, 2); g.lineStyle(1.5, 0x8a6d1e, 1).strokeRect(2, 0, 6, 3); });
  make('echo', 26, 26, (g) => { g.lineStyle(3, 0x7cf3ff, 1).strokeCircle(13, 13, 11); g.lineStyle(2, 0x7cf3ff, 0.55).strokeCircle(13, 13, 6); g.fillStyle(0xff5d6c, 1).fillCircle(9, 11, 2).fillCircle(17, 11, 2); });
  make('flier', 28, 24, (g) => { g.fillStyle(0xb88cff, 1).fillTriangle(14, 2, 2, 12, 14, 22).fillTriangle(14, 2, 26, 12, 14, 22); g.fillStyle(0x1a1230, 1).fillCircle(10, 11, 2).fillCircle(18, 11, 2); });
  make('coin', 18, 18, (g) => { g.fillStyle(0xffd23d, 1).fillCircle(9, 9, 8); g.fillStyle(0xfff3b0, 1).fillCircle(7, 7, 3); g.lineStyle(1.5, 0xb8860b, 1).strokeCircle(9, 9, 8); });
  make('card', 22, 28, (g) => { g.fillStyle(0xfff3d6, 1).fillRoundedRect(1, 1, 20, 26, 3); g.lineStyle(2, 0xc77d1a, 1).strokeRoundedRect(1, 1, 20, 26, 3); g.fillStyle(0xc77d1a, 1).fillRect(5, 6, 12, 3).fillRect(5, 12, 12, 2).fillRect(5, 17, 8, 2); });
  make('dot', 6, 6, (g) => { g.fillStyle(0xffffff, 1).fillCircle(3, 3, 3); });
  make('orb', 22, 22, (g) => { g.fillStyle(0xffffff, 0.35).fillCircle(11, 11, 11); g.fillStyle(0xffffff, 1).fillCircle(11, 11, 7); });
  make('socket', 30, 30, (g) => { g.fillStyle(0xffffff, 1).fillCircle(15, 15, 14); g.fillStyle(0x0b1020, 0.4).fillCircle(15, 15, 10); g.fillStyle(0xffffff, 1).fillCircle(15, 15, 9); });
  make('save', 28, 36, (g) => { g.fillStyle(0x2c3550, 1).fillRoundedRect(2, 8, 24, 28, 4); g.fillStyle(0x7cf3ff, 1).fillRect(7, 14, 14, 6); g.fillStyle(0x3ddc84, 1).fillCircle(8, 28, 2).fillCircle(14, 28, 2).fillCircle(20, 28, 2); g.lineStyle(2, 0x7cf3ff, 1).strokeRoundedRect(2, 8, 24, 28, 4); });
  make('terminal', 44, 64, (g) => { g.fillStyle(0x1b2a44, 1).fillRoundedRect(2, 6, 40, 56, 5); g.fillStyle(0x0b1020, 1).fillRoundedRect(7, 11, 30, 24, 3); g.fillStyle(0x7cf3ff, 1).fillRect(10, 15, 18, 2).fillRect(10, 21, 22, 2).fillRect(10, 27, 12, 2); g.fillStyle(0xffa94d, 1).fillCircle(12, 47, 3).fillCircle(22, 47, 3).fillCircle(32, 47, 3); g.lineStyle(2, 0xffa94d, 1).strokeRoundedRect(2, 6, 40, 56, 5); });
  make('guard', 30, 30, (g) => { g.fillStyle(0xff9f43, 1).fillRoundedRect(2, 10, 26, 20, 8); g.fillStyle(0xffe9c9, 1).fillCircle(15, 11, 7); g.fillStyle(0x1a1230, 1).fillRect(10, 11, 4, 1.5).fillRect(17, 11, 4, 1.5); g.fillStyle(0xffffff, 0.7).fillCircle(26, 4, 3); });
  make('sign', 28, 34, (g) => { g.fillStyle(0x7a5c3a, 1).fillRect(12, 14, 4, 20); g.fillStyle(0xd9b36c, 1).fillRoundedRect(1, 2, 26, 16, 3); g.fillStyle(0x6b4a1f, 1).fillRect(5, 7, 18, 2).fillRect(5, 12, 12, 2); });
  make('stairs', 32, 36, (g) => { g.fillStyle(0x3b4466, 1).fillRect(2, 28, 28, 6).fillRect(8, 20, 22, 6).fillRect(14, 12, 16, 6).fillRect(20, 4, 10, 6); g.fillStyle(0x7cf3ff, 0.8).fillRect(2, 28, 28, 2).fillRect(8, 20, 22, 2).fillRect(14, 12, 16, 2).fillRect(20, 4, 10, 2); });
  make('boss', 84, 84, (g) => { g.fillStyle(0xffffff, 1).fillRoundedRect(4, 4, 76, 76, 20); g.fillStyle(0x000000, 0.18).fillRoundedRect(4, 48, 76, 32, 20); g.fillStyle(0x0b1020, 1).fillRoundedRect(18, 24, 18, 8, 3).fillRoundedRect(48, 24, 18, 8, 3); g.fillStyle(0x0b1020, 1).fillRect(28, 58, 28, 4); g.lineStyle(3, 0x0b1020, 0.8).strokeRoundedRect(4, 4, 76, 76, 20); });
  // glow (radial gradient on a canvas)
  const gl = T.createCanvas('glow', 128, 128)!; const c = gl.getContext(); const gr = c.createRadialGradient(64, 64, 2, 64, 64, 64); gr.addColorStop(0, 'rgba(255,230,160,0.9)'); gr.addColorStop(1, 'rgba(255,230,160,0)'); c.fillStyle = gr; c.fillRect(0, 0, 128, 128); gl.refresh();
  // server racks silhouette (tiles horizontally)
  make('racks', 480, 540, (g) => {
    let x = 0, seed = 7; const r = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
    while (x < 480) { const w = 60 + Math.floor(r() * 50), h = 200 + Math.floor(r() * 260); g.fillStyle(0xffffff, 1).fillRect(x, 540 - h, w - 8, h); g.fillStyle(0x000000, 0.45); for (let y = 540 - h + 12; y < 530; y += 22) g.fillRect(x + 6, y, w - 20, 14); g.fillStyle(0x000000, 0.6); for (let y = 540 - h + 16; y < 530; y += 22) if (r() > 0.4) g.fillCircle(x + w - 20, y + 3, 2.4); x += w; }
  });
}
