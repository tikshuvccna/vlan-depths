/** Small building blocks shared by the lesson simulations and the mini-games: elements, a network drawing and a pausable clock. */
/** Keeps every English term, command or address in reading order inside Hebrew text ("2.4 GHz", "ipconfig /renew"). */
const TERM = /[A-Za-z0-9/][\w./+-]*(?: (?:\+ )?[A-Za-z0-9/][\w./+-]*)*(?<=[A-Za-z0-9])/g;
export const bidi = (t: string): string => (t.includes('\u2066') || !/[\u0590-\u05ff]|^[\d.]+ /.test(t) ? t : t.replace(TERM, '\u2066$&\u2069'));
export const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = bidi(text);
  return e;
};
export const button = (cls: string, text: string, onclick: () => void): HTMLButtonElement => {
  const b = el('button', cls, text);
  b.type = 'button';
  b.onclick = onclick;
  return b;
};
export const pick = <T,>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];
export const shuffle = <T,>(a: readonly T[]): T[] => {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
};
/** Hooks for the automatic tests: a faster clock and a view of what the current screen expects. */
interface LearnHook { speed?: number; answer?: string; game?: unknown }
export const hook = (): LearnHook => ((window as unknown as { __learn: LearnHook }).__learn ??= {});

/** Calls `step` with elapsed seconds on every frame. Long gaps (hidden tab) are cut, so nobody loses while away. */
export function clock(step: (dt: number) => void): () => void {
  let last = performance.now(), on = true;
  const run = (now: number) => {
    if (!on) return;
    step((Math.min(100, now - last) / 1000) * (hook().speed ?? 1));
    last = now;
    requestAnimationFrame(run);
  };
  requestAnimationFrame(run);
  return () => { on = false; };
}

const NS = 'http://www.w3.org/2000/svg';
export const svg = (tag: string, attrs: Record<string, string | number> = {}, text = ''): SVGElement => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  if (text) e.textContent = text;
  return e;
};
interface NodeView { x: number; y: number; g: SVGElement; box: SVGElement; sub: SVGElement; name: SVGElement }
/** A drawing of devices and cables, with messages that travel along them. */
export class Net {
  root: SVGElement;
  nodes: Record<string, NodeView> = {};
  links: Record<string, SVGElement> = {};
  private cables = svg('g');
  private things = svg('g');
  private run = 0;
  constructor(host: HTMLElement, public w: number, public h: number, label: string) {
    this.root = svg('svg', { viewBox: `0 0 ${w} ${h}`, class: 'net', role: 'img', 'aria-label': label });
    this.root.append(this.cables, this.things);
    host.append(this.root);
  }
  node(id: string, x: number, y: number, icon: string, name: string, sub = '', color = '#5b74b8', click?: () => void): this {
    const g = svg('g', { transform: `translate(${x} ${y})`, class: 'nnode' + (click ? ' can' : '') });
    const box = svg('rect', { x: -34, y: -22, width: 68, height: 44, rx: 11, stroke: color });
    const n = svg('text', { y: 37, class: 'nname' }, name), s = svg('text', { y: 51, class: 'nsub' }, sub);
    g.append(box, svg('text', { y: 9, class: 'nicon' }, icon), n, s);
    if (click) g.addEventListener('click', click);
    this.things.append(g);
    this.nodes[id] = { x, y, g, box, sub: s, name: n };
    return this;
  }
  link(a: string, b: string, cls = ''): this {
    const A = this.nodes[a], B = this.nodes[b];
    const l = svg('line', { x1: A.x, y1: A.y, x2: B.x, y2: B.y, class: 'ncable ' + cls });
    this.cables.append(l);
    this.links[a + b] = this.links[b + a] = l;
    return this;
  }
  tint(id: string, color: string): void { this.nodes[id].box.setAttribute('stroke', color); }
  sub(id: string, text: string): void { this.nodes[id].sub.textContent = text; }
  mark(id: string, cls: string, on = true): void { this.nodes[id].g.classList.toggle(cls, on); }
  clearMarks(): void { for (const n of Object.values(this.nodes)) n.g.classList.remove('good', 'bad', 'live'); }
  /** Stops any message on its way. */
  stop(): void { this.run++; this.root.querySelectorAll('.nmsg').forEach((m) => m.remove()); }
  /** Moves a labelled message along the path. Resolves false if another message replaced it or the drawing is gone. */
  async fly(path: string[], label: string, color: string, seconds = 0.9): Promise<boolean> {
    const mine = ++this.run;
    this.root.querySelectorAll('.nmsg').forEach((m) => m.remove());
    const w = Math.max(34, label.length * 7.4 + 16);
    const m = svg('g', { class: 'nmsg' });
    m.append(svg('rect', { x: -w / 2, y: -11, width: w, height: 22, rx: 11, fill: color }), svg('text', { y: 5 }, label));
    this.root.append(m);
    for (let i = 1; i < path.length; i++) {
      const A = this.nodes[path[i - 1]], B = this.nodes[path[i]];
      const ok = await new Promise<boolean>((res) => {
        let t = 0;
        const end = clock((dt) => {
          if (mine !== this.run || !this.root.isConnected) { end(); m.remove(); res(false); return; }
          t = Math.min(1, t + dt / seconds);
          const e = t * t * (3 - 2 * t);
          m.setAttribute('transform', `translate(${A.x + (B.x - A.x) * e} ${A.y + (B.y - A.y) * e})`);
          if (t >= 1) { end(); res(true); }
        });
      });
      if (!ok) return false;
    }
    m.remove();
    return true;
  }
}
/** A row of buttons where one is chosen. */
export function choice<T extends string | number>(host: HTMLElement, label: string, options: [T, string][], value: T, on: (v: T) => void, ltr = false): (v: T) => void {
  const row = el('div', 'seg');
  if (label) row.append(el('span', 'seglabel', label));
  const btns = options.map(([v, t]) => {
    const b = button('segb', t, () => { set(v); on(v); });
    if (ltr) b.dir = 'ltr';
    b.dataset.v = String(v);
    row.append(b);
    return b;
  });
  const set = (v: T) => btns.forEach((b) => { const me = b.dataset.v === String(v); b.classList.toggle('on', me); b.setAttribute('aria-pressed', String(me)); });
  set(value);
  host.append(row);
  return set;
}
/** Terminal output: commands stay left to right, Hebrew remarks go right to left. */
export function terminal(host: HTMLElement): { line: (t: string, cls?: string) => void; clear: () => void; box: HTMLElement } {
  const box = el('div', 'cterm');
  box.dir = 'ltr';
  host.append(box);
  return {
    box,
    clear: () => { box.textContent = ''; },
    line: (t, cls = '') => {
      const d = el('div', cls, t);
      if (/[\u0590-\u05ff]/.test(t)) { d.dir = 'rtl'; d.classList.add('remark'); }
      box.append(d);
      box.scrollTop = box.scrollHeight;
    },
  };
}
