import { type Pen, disk, halo, poly, ramp, random, ring, wire } from './art';

const colors: Record<string, string[]> = {
  rail: ['#060822', '#132779', '#1d9bc2', '#85ebff'],
  compass: ['#061736', '#0e546d', '#53c1ae', '#ffdb7b'],
  forge: ['#100821', '#501435', '#ca3825', '#ff9f40'],
  storm: ['#0e0734', '#542e9e', '#ed5daf', '#b6faff'],
  eclipse: ['#27215e', '#b6569b', '#ffb56a', '#ffedb4'],
  afterglow: ['#050522', '#31205b', '#6b54ac', '#76ffd3'],
};
const w = 1536,
  h = 640,
  night = '#080c23';
export function landscape(c: Pen, mood: string, layer: number) {
  const palette = colors[mood];
  if (!palette) return false;
  const [top, mid, horizon, col] = palette,
    rand = random(mood.charCodeAt(2) * 51 + layer);
  const forge = mood === 'forge',
    roof = mood === 'eclipse',
    storm = mood === 'storm',
    rail = mood === 'rail',
    clock = mood === 'compass';
  if (!layer) {
    c.fillStyle = ramp(c, 0, 590, top, mid, horizon, mid);
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 480; i++) {
      const x = rand() * w,
        y = rand() * 540;
      disk(c, x, y, rand() * 1.1, '#fffad4a0');
      if (i % 23 === 0) halo(c, x, y, 15, col + '5a');
    }
    if (roof || mood === 'afterglow') {
      for (const x of [658]) {
        const y = 188;
        halo(c, x, y, 320, col + 'bb');
        for (let i = 0; i < 38; i++) {
          c.save();
          c.translate(x, y);
          c.rotate((i * 6.28) / 38);
          poly(c, col + '24', -3, 73, 3, 73, 10, 150 + rand() * 195);
          c.restore();
        }
        for (const r of [83, 97, 129, 177]) ring(c, x, y, r, col + '88', 1.1);
        disk(c, x, y, 78, '#fff8c4');
        if (roof) disk(c, x - 4, y - 5, 74, ramp(c, 100, 261, top, '#713c7b'));
        else halo(c, x, y, 136, '#fbfbc4ec');
      }
    }
    if (storm || roof || (!clock && !forge && !rail)) {
      for (let j = 0; j < 5; j++) {
        const level = 210 + j * 60;
        c.fillStyle = ramp(c, level - 45, level + 40, '#ffffff24', mid + '32');
        for (let x = 0; x < w; x += 35) {
          c.beginPath();
          c.ellipse(x, level + Math.sin(x * 0.013 + j) * 35, 32 + rand() * 40, 8 + rand() * 26, 0, 0, 7);
          c.fill();
        }
      }
      if (storm)
        for (const x of [173, 677, 1250]) {
          halo(c, x, 125, 165, col + '55');
          poly(c, '#c5fcff9a', x, 12, x - 49, 123, x - 22, 119, x - 89, 268, x - 17, 128, x - 5, 114, x - 38, 117);
        }
    }
    if (clock || forge) {
      for (const x of [256, 768, 1280]) {
        c.save();
        c.translate(x, 213);
        halo(c, 0, 0, 205, col + '73');
        for (const r of [68, 95, 122, 155, 166]) ring(c, 0, 0, r, col + '87', r === 155 ? 6 : 1.3);
        for (let i = 0; i < 36; i++) {
          c.rotate(Math.PI / 18);
          c.fillStyle = forge ? night + 'ac' : col + 'ab';
          c.fillRect(-4, 127, 8, i % 3 ? 9 : 21);
          if (forge) c.fillRect(-7, 158, 14, 23);
          if (i % 9 === 0) poly(c, col + 'a6', 0, -99, 16, 0, 0, 33, -16, 0);
        }
        disk(c, 0, 0, 33, mid);
        ring(c, 0, 0, 30, col, 3);
        disk(c, 0, 0, 17, col);
        c.restore();
      }
    }
    if (rail) {
      for (let i = 0; i < 7; i++) {
        const x = i * 236 + 80;
        halo(c, x, 317, 148, col + '63');
        for (let j = 0; j < 4; j++) {
          c.fillStyle = j === 1 ? col + 'ca' : night + 'bd';
          c.fillRect(x + j * 11, 0, 3, h);
          c.fillStyle = col;
          c.fillRect(x + j * 11, rand() * 360, 3, 33 + rand() * 72);
        }
        wire(c, x, 63, x + 236, 172, 99, night, 4);
        for (let j = 0; j < 3; j++) {
          const y = 110 + i * 39 - j * 54;
          c.fillStyle = night;
          c.fillRect(x - 11, y, 58, 48);
          c.fillStyle = col + 'b4';
          c.fillRect(x - 8, y + 5, 52, 4);
          for (let k = 0; k < 4; k++) {
            c.fillStyle = '#69abfa';
            c.fillRect(x - 5 + k * 12, y + 16, 8, 14);
          }
        }
      }
    }
    // Mountaintops above the fog, or close-set industrial chimneys.
    for (let j = 0; j < 3; j++) {
      const base = 408 + j * 46;
      for (let x = -60; x < w; ) {
        const size = 25 + rand() * 103,
          y = base - rand() * 115;
        const paint = [mid + '88', top + 'ad', night + 'ce'][j];
        if (roof || storm) {
          poly(c, paint, x - size, base + 87, x, y, x + size * 1.8, base + 87);
          poly(c, '#ffd9e535', x, y, x + size * 1.8, base + 87, x + size * 0.61, base);
        } else {
          c.fillStyle = paint;
          c.fillRect(x, y, size * 0.6, h - y);
          c.fillRect(x + 9, y - 27, size * 0.26, 27);
          c.fillStyle = col + 'a0';
          c.fillRect(x + 9, y - 25, size * 0.26, 3);
          for (let k = 0; k < 7; k++) c.fillRect(x + 5, y + 8 + k * 11, rand() * size * 0.5, 2);
        }
        x += size * 0.6;
      }
    }
    c.fillStyle = ramp(c, 340, 580, night + '00', night);
    c.fillRect(0, 340, w, 300);
  } else if (roof || storm || mood === 'afterglow') {
    for (let x = 100; x < w; x += 381) {
      const y = 290 + rand() * 137;
      poly(c, night + 'c9', x - 90, y, x + 104, y, x + 48, y + 32, x - 17, y + 94, x - 46, y + 37);
      c.fillStyle = col + '7c';
      c.fillRect(x - 89, y, 190, 3);
      for (let i = 0; i < 7; i++) {
        const height = rand() * 90,
          px = x + rand() * 145 - 70;
        c.fillStyle = night + 'cc';
        c.fillRect(px, y - height, 14, height);
        c.fillStyle = col + '8c';
        c.fillRect(px + 1, y - height, 12, 4);
      }
      wire(c, x, y, x + 381, y + 9, 122, night + '98', 3);
      if (storm) {
        c.fillStyle = night;
        c.fillRect(x - 5, y - 148, 10, 148);
        disk(c, x, y - 148, 8, col);
        for (const r of [24, 39, 54]) ring(c, x, y - 148, r, col + '74', 2);
      }
    }
  } else {
    for (let x = 56; x < w; x += 384) {
      for (let j = 0; j < 3; j++) wire(c, x, 6, x + 384, 6, 120 + j * 55, night, 3 + j * 2);
      c.fillStyle = night;
      c.fillRect(x - 22, 0, 44, h);
      for (let y = 0; y < h; y += 53) {
        c.fillStyle = mid;
        c.fillRect(x - 14, y + 3, 28, 44);
        c.fillStyle = col + '98';
        c.fillRect(x - 5, y + 9, 10, 3);
        if (forge) {
          c.fillStyle = col + 'c1';
          c.fillRect(x + 23, y, 5, 52);
        }
      }
      for (let d = 0; d < 2; d++) {
        const u = x + 109 + d * 137,
          y = 78 + rand() * 108;
        c.fillStyle = night;
        c.fillRect(u - 2, 0, 4, y);
        halo(c, u, y, 54, col + '98');
        if (clock) poly(c, col, u, y - 22, u - 9, y, u, y + 22, u + 9, y);
        else {
          c.fillRect(u - 11, y, 22, 7);
          c.fillStyle = col;
          c.fillRect(u - 10, y + 8, 20, 3);
        }
      }
    }
  }
  return true;
}
