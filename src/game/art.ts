// Illustration primitives shared by the title and in-game canvas textures.
export type Pen = CanvasRenderingContext2D;
export function ramp(c: Pen, top: number, bottom: number, ...colors: string[]) {
  const g = c.createLinearGradient(0, top, 0, bottom);
  colors.forEach((col, i) => g.addColorStop(i / (colors.length - 1), col));
  return g;
}
export function halo(c: Pen, x: number, y: number, r: number, col: string) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, col);
  g.addColorStop(1, col.slice(0, 7) + '00');
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}
export function poly(c: Pen, fill: string | CanvasGradient, ...xy: number[]) {
  c.fillStyle = fill;
  c.beginPath();
  c.moveTo(xy[0], xy[1]);
  for (let i = 2; i < xy.length; i += 2) c.lineTo(xy[i], xy[i + 1]);
  c.closePath();
  c.fill();
}
export function disk(c: Pen, x: number, y: number, r: number, color: string | CanvasGradient) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
}
export function ring(c: Pen, x: number, y: number, r: number, color: string, width = 1) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.stroke();
}
export function wire(c: Pen, x: number, y: number, x2: number, y2: number, sag: number, color: string, width: number) {
  c.beginPath();
  c.moveTo(x, y);
  c.quadraticCurveTo((x + x2) / 2, Math.max(y, y2) + sag, x2, y2);
  c.lineWidth = width;
  c.strokeStyle = color;
  c.stroke();
}
export function random(seed: number) {
  return () => (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296;
}
