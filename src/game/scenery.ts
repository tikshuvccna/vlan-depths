import { landscape } from './landscapes';
import type Phaser from 'phaser';
import { type Pen, ramp, disk, ring, poly, halo, wire, random } from './art';

const W = 1536,
  H = 640;
const ink = '#070c20';
function vault(c: Pen, id: string) {
  const spire = id === 'spire',
    echo = id === 'echo';
  const rand = random(710);
  const tone = spire ? '#ffc979' : echo ? '#8bfcff' : '#ed83ff';
  c.fillStyle = ramp(c, 0, 535, '#070922', spire ? '#412449' : echo ? '#123356' : '#301565', '#0e1028');
  c.fillRect(0, 0, W, H);
  for (const x of [220, 550, 880, 1210]) {
    halo(c, x, 230, 237, tone + '39');
    for (let i = 0; i < 5; i++) ring(c, x, 224, 105 + i * 16, tone + '29', i === 3 ? 4 : 1);
    if (spire) {
      disk(c, x, 220, 71, ramp(c, 130, 280, '#fff5cd', '#ff945f'));
      disk(c, x + 20, 204, 68, '#342044');
      c.save();
      c.translate(x, 220);
      for (let i = 0; i < 24; i++) {
        c.rotate(Math.PI / 12);
        c.fillStyle = tone + '88';
        c.fillRect(-1, 98, 2, i % 3 ? 6 : 19);
      }
      c.restore();
    } else if (echo) {
      for (let i = -15; i <= 15; i++) {
        const h = (Math.sin(i * 0.74 + x) * 0.5 + 0.5) * rand() * 115 + 8;
        c.fillStyle = ramp(c, 220 - h, 220 + h, tone + '11', tone + '80', tone + '11');
        c.fillRect(x + i * 9, 220 - h, 4, h * 2);
      }
    } else {
      c.save();
      c.translate(x, 224);
      for (let i = 0; i < 12; i++) {
        c.rotate(Math.PI / 6);
        poly(c, ['#74ffe750', '#4acdff60', '#ffa4ee55'][i % 3], 0, 12, 22, 87, 0, 137, -22, 87);
        poly(c, '#fffcff44', 0, 12, 22, 87, 0, 137);
      }
      c.restore();
    }
  }
  for (let i = 0; i < 850; i++) {
    const x = rand() * W,
      y = rand() * 430;
    disk(c, x, y, rand() * 1.25, tone + '90');
    if (i % 21 === 0) halo(c, x, y, 15, tone + '66');
  }
  for (let i = 0; i < 3; i++) {
    const step = 14 + i * 13,
      base = 295 + i * 55;
    for (let x = -step; x < W; x += step) {
      const y = base + rand() * 60 - Math.sin(x * 0.023 + i) * 31;
      poly(c, ['#18163289', '#0e122ed6', ink][i], x, H, x, y, x + step * 0.5, y - 22, x + step, y, x + step, H);
      c.fillStyle = tone + '45';
      c.fillRect(x + step * 0.5, y - 17, 1, 39);
    }
  }
}

function skyline(c: Pen, mood: string) {
  const lobby = mood === 'lobby',
    gray = mood === 'gray',
    rand = random(365);
  const light = lobby ? '#ffbd75' : gray ? '#c0e0ff' : '#55fff2';
  const colors = lobby
    ? ['#100d36', '#44296f', '#c24e86', '#ff956d', '#50264e']
    : gray
      ? ['#060d21', '#1d324a', '#496378', '#8fa6b6', '#172539']
      : ['#0b0736', '#19235e', '#12639b', '#31d6dd', '#142957'];
  c.fillStyle = ramp(c, 0, 490, ...colors);
  c.fillRect(0, 0, W, H);
  for (let i = 0; i < 520; i++) {
    const x = rand() * W,
      y = rand() * 320;
    disk(c, x, y, rand() * 1.1, '#ffffff99');
    if (i % 27 === 0) {
      halo(c, x, y, 10, light + '55');
      c.fillStyle = '#ffffffaa';
      c.fillRect(x - 3, y, 6, 1);
      c.fillRect(x, y - 4, 1, 8);
    }
  }
  if (lobby) {
    halo(c, 370, 207, 332, '#ff8e57bc');
    ring(c, 370, 207, 103, '#ffddaa55');
    ring(c, 370, 207, 141, '#ffc48f40');
    disk(c, 370, 207, 79, ramp(c, 126, 285, '#fffde3', '#ffdf8e', '#ff9265'));
    for (let i = 0; i < 9; i++) {
      c.fillStyle = '#ff916b80';
      c.fillRect(290, 220 + i * 8, 160, 1 + i * 0.5);
    }
    for (let i = 0; i < 64; i++) {
      const x = rand() * W,
        y = rand() * 230 + 110,
        w = rand() * 148 + 24;
      poly(c, '#ffd39834', x - w, y, x - 12, y - rand() * 8, x + 6, y - 1, x + w, y, x + 33, y + 3);
    }
    for (let i = 0; i < 8; i++) {
      const x = rand() * W,
        y = rand() * 170 + 40;
      poly(c, '#fff8d1b0', x, y, x + 100, y - 36, x + 15, y - 4);
      halo(c, x, y, 6, '#fff7be');
    }
  } else {
    for (const x of [200, 705, 1210]) {
      halo(c, x, 205, 196, light + '58');
      disk(c, x, 205, 145, '#06142f80');
      for (const r of [76, 119, 126, 143, 153]) ring(c, x, 205, r, light + '60', r === 126 ? 5 : 1);
      c.save();
      c.translate(x, 205);
      for (let i = 0; i < 48; i++) {
        c.rotate(Math.PI / 24);
        c.fillStyle = light + '88';
        c.fillRect(-2, 130, 4, i % 4 ? 4 : 10);
        if (gray && i % 6 === 0) poly(c, '#08142396', -12, 0, -47, 57, -35, 110, 26, 111, 15, 83, 12, 0);
      }
      if (gray) {
        disk(c, 0, 0, 30, '#142431');
        ring(c, 0, 0, 21, light + '99', 3);
        disk(c, 0, 0, 6, '#ffad6b');
      } else {
        const col = x === 705 ? '#ff85dc' : light;
        halo(c, 0, 0, 151, col + '99');
        c.fillStyle = ramp(c, -200, 190, col + '00', col + '60', col + '00');
        c.fillRect(-20, -205, 40, 420);
        ring(c, 0, 0, 68, col + 'a0', 2);
        ring(c, 0, 0, 59, col + '77');
        poly(c, col + 'bd', 0, -79, 37, 0, 0, 79, -37, 0);
        poly(c, '#ffffff90', 0, -79, 0, 17, -37, 0);
        poly(c, '#27206980', 0, 79, 0, 17, 37, 0);
        poly(c, '#ffffffa0', 0, -35, 12, 0, 0, 35, -12, 0);
      }
      c.restore();
    }
  }
  // Receding glass towers, antenna beacons and elevated transit lines.
  for (let j = 0; j < 3; j++) {
    if (j === 2) {
      for (let i = 0; i < 6; i++) wire(c, i * 300, 301, i * 300 + 300, 287, 74, '#110e3280', 3);
      c.fillStyle = '#191b3c99';
      c.fillRect(0, 322, W, 8);
      c.fillStyle = light + '99';
      c.fillRect(0, 324, W, 1);
    }
    for (let x = -12; x < W; ) {
      const w = Math.floor(18 + rand() * 32 + j * 14);
      const y = Math.floor(312 + rand() * 100 - j * 26 - (rand() < 0.16 ? 90 : 0));
      c.fillStyle = [colors[2], colors[1], lobby ? '#211941' : '#101d38'][j];
      c.fillRect(x, y, w, H - y);
      c.fillRect(x + w * 0.23, y - 10, w * 0.51, 10);
      if (rand() > 0.5) {
        const h = rand() * 53 + 21;
        c.fillRect(x + w * 0.5, y - h, 2, h);
        c.fillRect(x + w * 0.44, y - h * 0.6, w * 0.12, h * 0.6);
        halo(c, x + w * 0.5, y - h, 9, light + '82');
        disk(c, x + w * 0.5, y - h, 1.5, light);
      }
      c.fillStyle = '#08092455';
      c.fillRect(x, y, w * 0.32, H - y);
      c.fillStyle = light + '44';
      c.fillRect(x + w - 2, y, 2, 125);
      for (let k = y + 5; k < 455; k += 7) {
        for (let a = x + 4; a < x + w - 5; a += 7)
          if (rand() > 0.72) {
            c.fillStyle = rand() > 0.24 ? light + '85' : '#fffad8aa';
            c.fillRect(a, k, rand() > 0.9 ? 5 : 2, 2);
          }
      }
      x += w + rand() * 12;
    }
    c.fillStyle = ramp(c, 220, 458, light + '00', j === 2 ? '#0b0e2a' : colors[3] + '87');
    c.fillRect(0, 220, W, 420);
  }
}

function arches(c: Pen, mood: string) {
  const rand = random(173),
    lobby = mood === 'lobby',
    gray = mood === 'gray';
  const col = lobby ? '#ff9f64' : gray ? '#afcff3' : '#50eeff';
  const metal = lobby ? '#251739' : gray ? '#0c1827' : '#0a1336';
  for (let i = 0; i < 3; i++) {
    const a = i * 512,
      x = a + 64,
      h = i === 1 ? 76 : 32;
    for (let j = 0; j < 6; j++) {
      const sag = 90 + rand() * 175;
      wire(c, x, -14, x + 512, -14, sag, metal, 2 + rand() * 7);
      if (j === 1) wire(c, x, -14, x + 512, -14, sag, col + '84', 1);
    }
    for (const u of [x + 105, x + 396]) {
      const y = h + rand() * 86;
      c.fillStyle = metal;
      c.fillRect(u - 2, 0, 4, y);
      c.fillRect(u - 9, y, 18, 11);
      poly(c, metal, u - 10, y + 5, u + 10, y + 5, u + 16, y + 14, u - 16, y + 14);
      c.fillStyle = ramp(c, y, y + 200, col + '36', col + '00');
      poly(c, c.fillStyle, u - 12, y + 14, u + 12, y + 14, u + 94, y + 212, u - 94, y + 212);
      halo(c, u, y + 15, 54, col + '97');
      c.fillStyle = '#fff9dd';
      c.fillRect(u - 10, y + 13, 20, 3);
    }
    // Cantilevered frame
    for (const side of [1, -1]) {
      c.save();
      c.translate(x, 0);
      c.scale(side, 1);
      poly(c, metal, 0, 0, 184, 0, 45, 154, 36, 448, 0, 448);
      poly(c, ink, 0, 0, 166, 0, 33, 143, 22, 448, 0, 448);
      poly(c, col + '68', 38, 136, 156, 8, 160, 8, 38, 141);
      c.restore();
    }
    c.fillStyle = metal;
    c.fillRect(x - 32, 0, 64, 460);
    for (let k = 16; k < 442; k += 46) {
      c.fillStyle = ink;
      c.fillRect(x - 26, k, 52, 43);
      for (let j = 0; j < 4; j++) {
        c.fillStyle = '#243059';
        c.fillRect(x - 21, k + 4 + j * 10, 42, 6);
        for (let l = 0; l < 5; l++)
          if (rand() > 0.5) {
            c.fillStyle = col + 'c0';
            c.fillRect(x + 14 - l * 5, k + 6 + j * 10, 2, 2);
          }
      }
    }
    for (const off of [-33, 31]) {
      c.fillStyle = col + '52';
      c.fillRect(x + off, 168, 2, 168);
      halo(c, x + off, 200, 32, col + '45');
      c.fillStyle = col;
      c.fillRect(x + off, 177, 2, 48);
    }
    for (let j = 0; j < 3; j++) wire(c, x, 314 + j * 12, x + 512, 379, 96 - j * 17, metal, 3);
    c.fillStyle = ink;
    for (let k = a; k < a + 512; k += 32) c.fillRect(k, 395, 3, 65);
    c.fillRect(a, 394, 512, 4);
    c.fillRect(a, 407, 512, 2);
    c.fillStyle = col + '66';
    c.fillRect(a, 393, 512, 1);
  }
  c.fillStyle = ramp(c, 320, 447, ink + '00', ink + 'ed');
  c.fillRect(0, 320, W, 320);
}

// Two copies per plane avoid WebGL power-of-two resampling of detailed linework.
export function scenery(s: Phaser.Scene, mood: string, room?: string) {
  const layers = [skyline, arches].map((draw, i) => {
    const key = 'view-' + (room && !i ? room : mood) + i;
    if (!s.textures.exists(key)) {
      const t = s.textures.createCanvas(key, W, H)!;
      if (room && !i) vault(t.getContext(), room);
      else if (!landscape(t.getContext(), mood, i)) draw(t.getContext(), mood);
      t.refresh();
    }
    return [0, 1, 2].map((n) =>
      s.add
        .image(n * W, 0, key)
        .setOrigin(0)
        // One extra pixel hides the join while the layer slides by fractions of a pixel.
        .setDisplaySize(W + 1, H)
        // Every second copy is mirrored, so neighbouring edges always match.
        .setFlipX(n === 1)
        .setScrollFactor(0)
        .setDepth(-30 + i),
    );
  });
  return (x: number, y: number) => {
    layers.forEach((pair, i) => {
      const offset = (x * (i ? 0.48 : 0.14)) % (W * 2);
      pair.forEach((img, n) =>
        img.setPosition(
          n * W - offset,
          y <= 100 ? (100 - y) * (i ? 0.45 : 0.18) : -Math.min(100, (y - 100) * (i ? 0.065 : 0.028)),
        ),
      );
    });
  };
}

export function titleArt(figure = true) {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = 864;
  canvas.className = 'titleArt';
  canvas.setAttribute('aria-hidden', 'true');
  const c = canvas.getContext('2d')!;
  c.scale(1.54, 1.54);
  c.translate(-90, 0);
  skyline(c, 'lobby');
  for (const y of [24, 61, 79]) wire(c, 44, y, 631, -58, 176 - y, ink, 5);
  c.fillStyle = ink;
  c.fillRect(0, 427, 456, 156);
  poly(c, ink, 456, 427, 524, 427, 524, 451, 491, 451, 430, 529);
  c.fillStyle = '#ff9c56';
  c.fillRect(0, 426, 524, 3);
  c.fillStyle = '#563550';
  c.fillRect(0, 431, 524, 7);
  for (let i = 0; i < 11; i++) {
    c.fillStyle = '#291f43';
    c.fillRect(i * 48, 441, 43, 9);
    c.fillStyle = '#ff9061';
    c.fillRect(i * 48, 441, 15, 2);
  }
  const hero = new Image();
  hero.onload = () => {
    c.drawImage(hero, 225, 196, 300, 300);
    halo(c, 430, 388, 86, '#ffb83a94');
    halo(c, 430, 388, 34, '#ffdc7694');
  };
  if (figure) hero.src = import.meta.env.BASE_URL + 'sprites/courier10.png';
  const rand = random(20);
  for (let i = 0; i < 86; i++) {
    const x = 100 + rand() * 435,
      y = rand() * 510;
    halo(c, x, y, 5, '#ff993b88');
    disk(c, x, y, rand() * 1.6, '#ffdfac');
  }
  return canvas;
}
