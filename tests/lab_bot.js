// Plays the lesson screens through their buttons. Used by lessons.py and campaign.py.
window.labBot = (() => {
  const $ = (s) => document.querySelector('.lesson ' + s), $$ = (s) => [...document.querySelectorAll('.lesson ' + s)];
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const L = () => window.__learn;
  const until = async (f, what, ms = 90000) => { const t = Date.now(); for (;;) { const v = f(); if (v) return v; if (Date.now() - t > ms) throw Error('timeout: ' + what + ' | ' + document.querySelector('.lesson')?.innerText.slice(0, 400)); await sleep(8); } };
  const plain = (t) => t.replace(/[\u2066\u2069]/g, '');
  const byText = (sel, t) => $$(sel).find((b) => plain(b.textContent) === plain(t));
  const won = () => $('.bigicon');
  async function widget() { // run a command exercise to its end, or press every control of a picture
    let n = 0;
    while ($('.widget [data-next]')) { $('.widget [data-next]').click(); if (++n > 20) throw Error('cli'); }
    return n;
  }
  async function steps() {
    let n = 0;
    while (!/^בוחן/.test($('.khead h2').textContent)) { await widget(); const b = byText('.opt', L().answer); if (!b) throw Error('no answer ' + L().answer); b.click(); $('.checkbox .slot.big').click(); n++; }
    return n;
  }
  async function quiz(wrong = 0) {
    let n = 0; const asked = [];
    while ($('.checkbox')) { asked.push($('.cq').textContent); const right = byText('.opt', L().answer); (n < wrong ? $$('.opt').find((b) => b !== right) : right).click(); $('.checkbox .slot.big').click(); n++; }
    return asked;
  }
  const plays = {
    async l30(lv) { while (!won()) {
      if ($('.gcreate')) { const need = new Set($$('.grules div').map((d) => 'vlan ' + d.textContent.match(/VLAN (\d+)/)[1])); $$('.gcreate .gpb').filter((b) => need.has(b.textContent)).forEach((b) => b.click()); $('.gcreate .slot.big').click(); }
      const where = {}; $$('.grules div').forEach((d) => { const [h, r] = d.textContent.split('): '); r.split(', ').forEach((x) => (where[x] = h.match(/VLAN (\d+)/)[1])); });
      for (let i = 0; i < $$('.gport').length; i++) { const v = where[$$('.gport')[i].querySelector('b').textContent]; $$('.gpal .gpb').find((b) => b.textContent.endsWith(' ' + v)).click(); $$('.gport')[i].click(); }
      byText('.slot.big', 'בדיקה (פינג)').click(); } },
    async l31() { while (!won()) { const a = await until(() => won() || ($(`[data-k="${L().answer}"]`) && !$('.wagon.sent,.wagon.blocked') && $(`[data-k="${L().answer}"]`)) || byText('.slot.big', 'הרכבת יוצאת'), 'train'); if (won()) break; a.click(); await sleep(8); } },
    async l32() { while (!won()) { const g = L().game; const f = [...g.faults][0]; if (f) { $$('.gcols .wcmds .wcmd')[0].click(); byText('.fixes .wcmd', g.fix(f)).click(); } const nx = byText('.slot.big', 'לתיק הבא'); if (nx) nx.click(); await sleep(12); } },
    async l33() {
      const tool = (t, n) => { const b = $(`[data-tool="${t}"]`); if (!b) throw Error('tool ' + t); b.click(); $(`[data-port="${n}"]`).click(); };
      const want = (p) => p.use === 'empty' ? 'off' : p.use === 'phone' ? 'm2' : p.use === 'cam' ? 'r1' : 'm1';
      const tend = () => { for (const p of L().game.ports) { const w = want(p); if (w === 'off') { if (!p.off) tool('off', p.n); continue; } const has = p.sec && (p.sec.mode === 'restrict' ? 'r1' : 'm' + p.sec.max); if (has !== w) tool(w, p.n); if ((p.off || p.err) && p.attack <= 0) tool('on', p.n); } };
      tend(); $('[data-go]').click(); while (!won()) { tend(); await sleep(15); } },
    async l34() { while (!won()) { const sol = L().game.solution; if (!sol) throw Error('no plan'); for (let i = 0; i < sol.length; i++) { const g = $(`[data-ap="${i}"]`); if (g.classList.contains('fixed')) continue; $(`[data-ch="${sol[i]}"]`).click(); g.dispatchEvent(new MouseEvent('click')); } $('[data-test]').click(); await until(() => byText('.slot.big', 'לבניין הבא') || byText('.slot.big', 'סיום'), 'plan ok', 2000); (byText('.slot.big', 'לבניין הבא') || byText('.slot.big', 'סיום')).click(); } },
    async l35() { while (!won()) { const sol = L().game.solution; for (const t of $$('.atab').map((b) => b.dataset.tab)) { $(`[data-tab="${t}"]`).click(); for (const k of new Set($$('.aopts button').map((b) => b.dataset.key))) $$('.aopts button').find((b) => b.dataset.key === k && b.dataset.val === sol[k]).click(); } $('[data-test]').click(); (await until(() => byText('.slot.big', 'לבית הבא') || byText('.slot.big', 'סיום'), 'house ok', 20000)).click(); } },
  };
  async function levels(id) {
    for (let lv = 0; lv < 3; lv++) { $$('.glevel')[lv].click(); await plays[id](lv); if ($('.bigicon').textContent !== '🏆') throw Error(id + ' level ' + lv + ' lost: ' + $('.gamehost').innerText); byText('.gamehost .slot.big', 'חזרה לרמות').click(); }
    if ($$('.glevel.done').length !== 3) throw Error('levels');
  }
  async function all(id, speed = 6) { (window.__learn ??= {}).speed = speed; const n = await steps(); const asked = await quiz(); $('.kbody > .slot.big').click(); await levels(id); $('.kbody > .slot.big').click(); return { steps: n, asked: asked.length }; }
  return { steps, quiz, levels, plays, all, $, $$, sleep, until, byText };
})();
