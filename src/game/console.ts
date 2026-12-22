/** A tiny IOS-like console that opens next to a port or a switch. Abbreviations work (sw a v 10), chips help on a phone. */
import { sfx } from '../sfx';
export interface ConsoleStep { expect: string; hint: string; wrong?: string[] }
export interface ConsoleJob { title: string; why: string; prompt: string; steps: ConsoleStep[]; onDone: () => void; onClose?: () => void }
const root = (): HTMLElement => document.getElementById('console') as HTMLElement;
export const consoleOpen = (): boolean => !root().classList.contains('hide');
/** IOS-style match: every typed word is a prefix (2+ letters) of the expected word, numbers must be exact. */
export function matchCmd(input: string, expected: string): boolean {
  const a = input.trim().toLowerCase().split(/\s+/).filter(Boolean), b = expected.toLowerCase().split(/\s+/);
  if (a.length !== b.length) return false;
  return a.every((w, i) => (/^[0-9\-\/]+$/.test(b[i]) ? w === b[i] : w.length >= 2 && b[i].startsWith(w) || w === b[i]));
}
export function openConsole(job: ConsoleJob): void {
  const el = root(); el.classList.remove('hide'); el.textContent = '';
  let i = 0, closed = false;
  const box = document.createElement('div'); box.className = 'cbox'; el.append(box);
  const head = document.createElement('div'); head.className = 'chead';
  const h = document.createElement('b'); h.textContent = job.title;
  const x = document.createElement('button'); x.type = 'button'; x.textContent = 'סגירה'; x.className = 'cclose';
  head.append(h, x);
  const why = document.createElement('p'); why.className = 'cwhy'; why.textContent = job.why;
  const term = document.createElement('div'); term.className = 'cterm'; term.dir = 'ltr';
  const row = document.createElement('div'); row.className = 'crow'; row.dir = 'ltr';
  const pr = document.createElement('span'); pr.textContent = job.prompt;
  const inp = document.createElement('input'); inp.type = 'text'; inp.autocomplete = 'off'; inp.spellcheck = false; inp.setAttribute('autocapitalize', 'off'); inp.placeholder = '...';
  const go = document.createElement('button'); go.type = 'button'; go.textContent = '↵'; go.className = 'cgo';
  row.append(pr, inp, go);
  const hint = document.createElement('p'); hint.className = 'chint';
  const chips = document.createElement('div'); chips.className = 'cchips'; chips.dir = 'ltr';
  box.append(head, why, term, row, hint, chips);
  const line = (t: string, cls = '') => { const d = document.createElement('div'); d.textContent = t; if (cls) d.className = cls; term.append(d); term.scrollTop = term.scrollHeight; };
  const close = (done: boolean) => {
    if (closed) return; closed = true; window.removeEventListener('keydown', onKey, true);
    el.classList.add('hide'); el.textContent = ''; if (done) job.onDone(); job.onClose?.();
  };
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); close(false); } };
  window.addEventListener('keydown', onKey, true);
  const showStep = () => {
    const s = job.steps[i]; hint.textContent = 'רמז: ' + s.hint; chips.textContent = '';
    const opts = [s.expect, ...(s.wrong ?? [])].sort(() => Math.random() - 0.5);
    for (const o of opts) { const c = document.createElement('button'); c.type = 'button'; c.textContent = o; c.onclick = () => { sfx.click(); inp.value = o; submit(); }; chips.append(c); }
    inp.value = ''; inp.focus({ preventScroll: true });
  };
  const submit = () => {
    if (closed || i >= job.steps.length) return;
    const s = job.steps[i], v = inp.value.trim(); if (!v) return;
    line(job.prompt + ' ' + v);
    if (matchCmd(v, s.expect)) {
      i++; sfx.bit();
      if (i >= job.steps.length) { line('OK', 'ok'); setTimeout(() => close(true), 350); return; }
      showStep();
    } else { sfx.nope(); line('% Invalid input detected', 'bad'); inp.value = ''; }
  };
  go.onclick = submit; x.onclick = () => { sfx.click(); close(false); };
  inp.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') submit(); };
  line('Switch#'); showStep();
}
