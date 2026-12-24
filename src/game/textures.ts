import type Phaser from 'phaser';
import { type Pen, disk, ring, poly, halo, ramp } from './art';
import { VLANS } from '../data/vlans';

const ink = '#080e24',
  ice = '#92ffff',
  gold = '#ffcd53';
function box(c: Pen, x: number, y: number, w: number, h: number, col: string, r = 2) {
  c.fillStyle = col;
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fill();
}

// Swap the scarlet fabric for the selected VLAN while preserving the rendered folds.
function palette(s: Phaser.Scene): void {
  for (let frame = 0; frame < 10; frame++) {
    const name = 'courier' + frame,
      src = s.textures.get(name).getSourceImage() as HTMLImageElement;
    for (const v of VLANS.slice(1)) {
      const tex = s.textures.createCanvas('v' + v.id + name, src.width, src.height)!;
      const c = tex.getContext();
      c.drawImage(src, 0, 0);
      const pixels = c.getImageData(0, 0, src.width, src.height),
        rgb = pixels.data;
      for (let i = 0; i < rgb.length; i += 4) {
        const r = rgb[i],
          g = rgb[i + 1],
          b = rgb[i + 2];
        if (!rgb[i + 3] || r < g * 1.6 || r < b * 1.2 || b < g * 0.65) continue;
        const strength = (r - g) / 255;
        rgb[i] = g + (v.color >> 16) * strength;
        rgb[i + 1] = g + ((v.color >> 8) & 255) * strength;
        rgb[i + 2] = g + (v.color & 255) * strength;
      }
      c.putImageData(pixels, 0, 0);
      tex.refresh();
    }
  }
}
export function ensureTextures(s: Phaser.Scene): void {
  if (s.textures.exists('coin')) return;
  palette(s);
  const make = (key: string, w: number, h: number, draw: (c: Pen) => void) => {
    const t = s.textures.createCanvas(key, w, h)!;
    draw(t.getContext());
    t.refresh();
  };
  for (const v of VLANS) {
    make('badge' + v.id, 20, 20, (c) => {
      disk(c, 10, 10, 9, ink);
      disk(c, 10, 10, 7, v.css);
      disk(c, 9, 8, 3, '#ffffffaa');
    });
    make('orb' + v.id, 36, 36, (c) => {
      halo(c, 18, 18, 18, v.css + 'ce');
      disk(c, 18, 18, 9, v.css);
      ring(c, 18, 18, 9, '#ffffff', 1.5);
      c.font = 'bold 12px Arial';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = ink;
      c.fillText(v.shape, 18, 18);
    });
    make('socket' + v.id, 36, 48, (c) => {
      halo(c, 18, 28, 18, v.css);
      box(c, 3, 40, 30, 7, ink);
      disk(c, 18, 27, 15, ink);
      ring(c, 18, 27, 14, v.css, 2);
      disk(c, 18, 27, 10, v.css);
      c.font = 'bold 13px Arial';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = ink;
      c.fillText(v.shape, 18, 27);
      box(c, 7, 0, 22, 12, ink);
      c.fillStyle = v.css;
      c.font = 'bold 12px Arial';
      c.fillText(String(v.id), 18, 6);
    });
  }
  make('stall', 92, 82, (c) => {
    halo(c, 46, 42, 42, '#ffa53c90');
    box(c, 10, 25, 72, 55, ink);
    box(c, 14, 29, 64, 43, '#472842');
    for (const x of [10, 77]) box(c, x, 20, 5, 59, '#c68755');
    for (let i = 0; i < 7; i++) {
      const x = 4 + 12 * i,
        col = i % 2 ? '#7d3d7e' : '#db6263';
      poly(c, col, 15 + i * 9, 10, 24 + i * 9, 10, x + 12, 29, x, 29);
      disk(c, x + 6, 29, 6, col);
      disk(c, x + 6, 34, 1.3, gold);
    }
    box(c, 13, 9, 67, 3, gold);
    disk(c, 46, 14, 14, ink);
    ring(c, 46, 14, 12, gold, 2);
    poly(c, gold, 46, 3, 49, 11, 56, 14, 49, 17, 46, 25, 43, 17, 36, 14, 43, 11);
    for (const [i, color] of [ice, '#ff669a', gold].entries()) {
      const x = 26 + i * 20;
      halo(c, x, 52, 17, color + 'aa');
      box(c, x - 3, 40, 6, 9, color);
      disk(c, x, 52, 7, color);
      disk(c, x - 2, 50, 2, '#ffffff');
      box(c, x - 4, 39, 8, 3, '#ffcf81');
    }
    box(c, 6, 59, 80, 7, gold);
    box(c, 9, 64, 74, 17, '#271836');
    for (let i = 0; i < 5; i++) box(c, 12 + i * 15, 67, 12, 10, '#814955');
  });
  make('portal', 68, 86, (c) => {
    halo(c, 34, 45, 34, '#72eaffc4');
    for (const [i, col] of ['#0a132d', '#ffa65a', '#111735', ice, '#193761'].entries()) {
      const r = 30 - i * 2;
      disk(c, 34, 36, r, col);
      c.fillStyle = col;
      c.fillRect(34 - r, 36, r * 2, 48);
    }
    c.fillStyle = ramp(c, 18, 84, '#17163b', '#6256c2', '#6cfff9');
    c.fillRect(16, 36, 36, 48);
    disk(c, 34, 36, 18, '#211e52');
    poly(c, ice, 34, 21, 43, 36, 34, 51, 25, 36);
    poly(c, '#4c5aab', 34, 28, 39, 36, 34, 44, 29, 36);
    for (let i = 0; i < 3; i++) box(c, 10 + i * 4, 80 - i * 7, 48 - i * 8, 3, ice);
    for (const x of [6, 62]) disk(c, x, 38, 3, '#fff5bd');
  });
  make('star', 56, 56, (c) => {
    halo(c, 28, 28, 28, '#ffe177cb');
    disk(c, 28, 28, 16, ink);
    ring(c, 28, 28, 16, gold, 2);
    poly(c, gold, 28, 6, 33, 23, 50, 28, 33, 33, 28, 50, 23, 33, 6, 28, 23, 23);
    poly(c, '#ffffff', 28, 16, 32, 28, 28, 40, 24, 28);
  });
  make('letter', 68, 62, (c) => {
    halo(c, 34, 31, 31, '#ffdc7daf');
    for (const d of [-1, 1]) {
      poly(c, ice, 34 + d * 14, 24, 34 + d * 33, 14, 34 + d * 28, 27, 34 + d * 16, 35);
      poly(c, '#50a8db', 34 + d * 14, 31, 34 + d * 29, 25, 34 + d * 21, 36, 34 + d * 11, 42);
    }
    box(c, 14, 17, 40, 29, ink, 4);
    box(c, 16, 19, 36, 25, gold, 3);
    poly(c, '#c4784b', 16, 20, 34, 38, 52, 20);
    poly(c, '#fff6cf', 16, 19, 34, 33, 52, 19);
    disk(c, 34, 32, 5, '#a82343');
    disk(c, 34, 31, 3, '#ff7281');
  });
  make('memory', 58, 62, (c) => {
    halo(c, 29, 31, 29, '#ef85ffba');
    ring(c, 29, 31, 22, gold, 1.5);
    poly(c, '#fff4bf', 29, 1, 46, 31, 29, 61, 12, 31);
    poly(c, '#9659eb', 29, 5, 43, 31, 29, 57, 15, 31);
    poly(c, '#ffacf5', 29, 5, 29, 37, 15, 31);
    poly(c, '#ffffff', 29, 20, 34, 31, 29, 42, 24, 31);
  });
  make('ray', 22, 54, (c) => {
    halo(c, 11, 14, 11, '#6cffff');
    poly(c, ramp(c, 0, 54, ice, '#65edff00'), 11, 0, 17, 15, 11, 54, 5, 15);
    poly(c, '#ffffff', 11, 2, 14, 14, 11, 35, 8, 14);
  });
  make('coin', 32, 32, (c) => {
    halo(c, 16, 16, 16, '#ffbd3188');
    disk(c, 16, 16, 9, '#94380f');
    disk(c, 16, 15, 8, ramp(c, 7, 23, '#fffd93', '#ff9200'));
    ring(c, 16, 15, 6, '#d97b16', 1);
    poly(c, '#fffee0', 16, 9, 20, 15, 16, 21, 12, 15);
  });
  make('card', 32, 38, (c) => {
    box(c, 3, 2, 26, 34, gold);
    box(c, 5, 4, 22, 30, ink);
    poly(c, gold, 16, 6, 24, 16, 16, 23, 8, 16);
    box(c, 9, 26, 14, 2, gold);
  });
  // The cut of the blade: a crescent, thick in the middle, open toward the hand.
  make('slash', 256, 256, (c) => {
    c.translate(128, 128);
    for (const [r, inner, shift, col] of [
      [120, 96, -30, '#ffffff3c'],
      [116, 98, -24, '#ffffff8a'],
      [112, 102, -17, '#ffffff'],
    ] as const) {
      c.beginPath();
      c.arc(0, 0, r, -1.25, 1.25);
      c.arc(shift, 0, inner + 14, 0.98, -0.98, true);
      c.closePath();
      c.fillStyle = col;
      c.fill();
    }
    // Speed lines behind the edge.
    for (let i = 0; i < 7; i++) {
      c.beginPath();
      c.arc(0, 0, 70 + i * 6, -0.9 + i * 0.08, 0.35 + i * 0.05);
      c.strokeStyle = '#ffffff30';
      c.lineWidth = 1.5;
      c.stroke();
    }
  });
  make('magnet', 40, 44, (c) => {
    halo(c, 20, 22, 20, '#ff6f7dbb');
    c.lineWidth = 9;
    c.strokeStyle = ink;
    c.beginPath();
    c.arc(20, 22, 10, Math.PI, 0);
    c.stroke();
    c.lineWidth = 6.5;
    c.strokeStyle = '#ff4d61';
    c.stroke();
    for (const x of [6.5, 26.5]) {
      box(c, x, 22, 7, 9, '#ff4d61', 1);
      box(c, x, 30, 7, 6, '#f4f8ff', 1);
    }
  });
  make('hall', 104, 100, (c) => {
    halo(c, 52, 56, 50, '#ffcf72a0');
    for (const x of [4, 86]) {
      box(c, x, 14, 14, 86, ink);
      box(c, x + 3, 18, 8, 82, '#4c5a92');
      box(c, x - 3, 8, 20, 8, gold);
    }
    poly(c, ink, 2, 14, 52, -4, 102, 14);
    poly(c, '#59669f', 12, 13, 52, 0, 92, 13);
    c.fillStyle = ramp(c, 16, 100, '#241b4d', '#6b3f86', '#ffb35c');
    c.fillRect(20, 18, 64, 82);
    poly(c, '#0b1029', 38, 100, 38, 58, 52, 42, 66, 58, 66, 100);
    for (const s of [-1, 1]) poly(c, gold, 52 + s * 6, 46, 52 + s * 17, 26, 52 + s * 15, 50);
    disk(c, 52, 56, 9, '#f2f6ff');
    disk(c, 48.5, 56, 2.2, ink);
    disk(c, 55.5, 56, 2.2, ink);
  });
  make('dot', 6, 6, (c) => disk(c, 3, 3, 3, '#ffffff'));
  make('glow', 128, 128, (c) => halo(c, 64, 64, 64, '#ffc462bd'));
  make('save', 42, 54, (c) => {
    box(c, 4, 42, 34, 12, ink);
    box(c, 8, 43, 26, 3, ice);
    for (const x of [8, 30]) box(c, x, 19, 4, 24, '#4f7197');
    halo(c, 21, 25, 21, '#33ffdeaa');
    poly(c, ice, 21, 1, 35, 20, 21, 39, 7, 20);
    poly(c, '#1888b5', 21, 1, 21, 39, 7, 20);
    poly(c, '#ffffff', 21, 8, 27, 20, 21, 30, 15, 20);
  });
  for (const up of [true, false]) {
    make(up ? 'liftUp' : 'liftDown', 44, 66, (c) => {
      box(c, 0, 1, 44, 65, ink, 9);
      box(c, 2, 3, 40, 61, gold, 8);
      box(c, 5, 6, 34, 55, '#163355', 6);
      for (const x of [8, 33]) box(c, x, 13, 3, 40, ice);
      c.translate(22, 33);
      if (!up) c.scale(1, -1);
      for (const y of [-16, -3, 10]) {
        poly(c, ice, -10, y + 2, 0, y - 5, 10, y + 2, 10, y + 9, 0, y + 2, -10, y + 9);
      }
      halo(c, 0, 0, 22, '#73ffe766');
    });
  }
  make('beacon', 70, 100, (c) => {
    for (const x of [18, 45]) box(c, x, 39, 7, 60, ink);
    for (const y of [65, 72, 79, 86]) box(c, 20, y, 30, 3, gold);
    box(c, 8, 90, 54, 10, '#344073');
    box(c, 11, 91, 48, 3, ice);
    halo(c, 35, 34, 35, '#fff084e0');
    for (const [r, color] of [
      [26, gold],
      [21, ice],
      [15, ink],
    ] as const)
      ring(c, 35, 34, r, color, 2);
    poly(c, '#fff7ad', 35, 9, 40, 28, 57, 34, 40, 40, 35, 59, 30, 40, 13, 34, 30, 28);
    disk(c, 35, 34, 6, '#ffffff');
  });
  make('terminal', 54, 66, (c) => {
    box(c, 5, 9, 44, 57, ink);
    box(c, 2, 3, 50, 37, '#fa9841', 6);
    box(c, 5, 6, 44, 31, '#112642');
    for (let i = 0; i < 6; i++) box(c, 7, 9 + i * 5, 40, 1, '#23546c');
    c.fillStyle = ice;
    c.font = 'bold 21px monospace';
    c.fillText('>_', 12, 28);
    box(c, 2, 40, 50, 9, '#7888b4');
    box(c, 7, 42, 22, 4, ink);
    disk(c, 42, 44, 3, gold);
    for (let i = 0; i < 3; i++) box(c, 11, 52 + i * 4, 31, 2, '#41517d');
  });
  make('sign', 36, 42, (c) => {
    box(c, 16, 20, 5, 22, '#936054');
    box(c, 0, 4, 36, 23, ink);
    box(c, 2, 6, 32, 19, gold);
    poly(c, ink, 7, 14, 20, 14, 20, 9, 29, 16, 20, 22, 20, 18, 7, 18);
  });
  for (const dir of ['U', 'X'])
    make(dir, 50, 62, (c) => {
      box(c, 1, 1, 48, 61, '#465985', 7);
      box(c, 4, 4, 42, 58, ink);
      for (const x of [6, 42]) box(c, x, 11, 2, 48, ice);
      c.translate(25, 30);
      c.scale(1, dir === 'U' ? -1 : 1);
      for (const y of [-9, 3]) poly(c, ice, -11, y, 0, y + 6, 11, y, 11, y + 5, 0, y + 12, -11, y + 5);
    });
}
