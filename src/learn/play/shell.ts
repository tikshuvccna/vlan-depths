import { sfx } from '../../sfx';
import { el } from '../kit';
import type { Done } from './types';

/** The parts every mini-game shares: a status row, a play area, and one ending. */
export function shell(host: HTMLElement, done: Done) {
  host.textContent = '';
  const top = el('div', 'ghead'), body = el('div', 'gbody');
  host.append(top, body);
  const s = {
    top, body, over: false, score: 0, mistakes: 0,
    stops: [] as (() => void)[],
    status(...items: (string | [string, boolean])[]) {
      top.textContent = '';
      for (const i of items) top.append(typeof i === 'string' ? el('span', '', i) : el('span', i[1] ? 'warn' : '', i[0]));
    },
    stop() { s.over = true; s.stops.forEach((f) => f()); s.stops = []; },
    end(won: boolean, title: string, text: string, goal: number) {
      if (s.over) return;
      s.stop();
      top.textContent = ''; body.textContent = '';
      body.append(el('div', 'bigicon', won ? '🏆' : '🔧'), el('h3', 'stitle', title), el('p', 'stext', text));
      if (won && !s.mistakes) body.append(el('p', 'perfect', 'ביצוע מושלם, בלי אף טעות!'));
      sfx[won ? 'win' : 'nope']();
      done({ won, score: s.score, goal, mistakes: s.mistakes });
    },
  };
  return s;
}
