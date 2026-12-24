/** Interactive pictures for lessons 31-35. Each one lets the learner try the idea of its step. */
import { sfx } from '../sfx';
import { vlanById } from '../data/vlans';
import { bidi, button, choice, el, Net, shuffle, svg, terminal } from './kit';

type Sim = (host: HTMLElement) => void;
const message = (host: HTMLElement, text: string) => {
  const p = el('p', 'wmsg', text);
  p.setAttribute('aria-live', 'polite');
  host.append(p);
  return (t: string, cls = '') => { p.textContent = bidi(t); p.className = 'wmsg ' + cls; };
};
const bar = (host: HTMLElement) => { const b = el('div', 'wbar'); host.append(b); return b; };

// ---------- command practice ----------
/** One command: the prompt before it, the command, what the device answers, and why it is needed. */
export interface Cmd { p: string; c: string; out?: string[]; why?: string }
/** The learner picks the next command out of three. A wrong pick explains and lets them try again. */
export function practice(cmds: Cmd[]): Sim {
  return (host) => {
    const t = terminal(host);
    const say = message(host, 'איזו פקודה באה עכשיו? בחרו אחת.');
    const row = el('div', 'wcmds');
    row.dir = 'ltr';
    host.append(row);
    let n = 0;
    const show = () => {
      row.textContent = '';
      const cmd = cmds[n];
      if (!cmd) {
        say('ההגדרה הושלמה. כל הכבוד!', 'good');
        row.append(button('slot', 'מההתחלה', () => { n = 0; t.clear(); say('איזו פקודה באה עכשיו? בחרו אחת.'); show(); }));
        return;
      }
      const others = shuffle([...new Set(cmds.map((x) => x.c))].filter((c) => c !== cmd.c)).slice(0, 2);
      for (const c of shuffle([cmd.c, ...others])) {
        const b = button('wcmd', c, () => {
          if (c !== cmd.c) { sfx.nope(); b.disabled = true; say('עוד לא. שימו לב לסימן: ' + cmd.p); return; }
          sfx.bit();
          t.line(cmd.p + ' ' + cmd.c, 'cmdline');
          cmd.out?.forEach((o) => t.line(o));
          say(cmd.why ?? 'נכון. מה הלאה?');
          n++;
          show();
        });
        if (c === cmd.c) b.dataset.next = '1';
        row.append(b);
      }
    };
    show();
  };
}

// ---------- 31 ----------
function trunkSim(mode: 'link' | 'native'): Sim {
  return (host) => {
    const c10 = vlanById(10).css, c20 = vlanById(20).css;
    const net = new Net(host, 640, 210, 'שני מתגים ובכל אחד מחשב מ-VLAN 10 ומחשב מ-VLAN 20');
    net.node('a10', 60, 45, '💻', 'VLAN 10', '', c10).node('a20', 60, 145, '💻', 'VLAN 20', '', c20)
      .node('s1', 225, 95, '🔀', 'SW1').node('s2', 415, 95, '🔀', 'SW2')
      .node('b10', 580, 45, '💻', 'VLAN 10', '', c10).node('b20', 580, 145, '💻', 'VLAN 20', '', c20);
    net.link('a10', 's1').link('a20', 's1').link('s1', 's2', 'trunk').link('s2', 'b10').link('s2', 'b20');
    let trunk = mode === 'native', n1 = 1, n2 = 1, allowed = 'all';
    const say = message(host, 'שלחו מסגרת וראו מה קורה לתג בדרך.');
    const send = async (v: 10 | 20) => {
      sfx.ping();
      net.clearMarks();
      const col = vlanById(v).css;
      say('המחשב שולח מסגרת רגילה, בלי תג.');
      if (!(await net.fly(['a' + v, 's1'], 'בלי תג', col))) return;
      if (!trunk && v !== 10) { net.mark('s1', 'bad'); say('נעצר ב-SW1. הקישור הוא Access של VLAN 10, ולכן VLAN 20 לא עובר.', 'bad'); sfx.nope(); return; }
      if (trunk && allowed === '10' && v !== 10) { net.mark('s1', 'bad'); say('נעצר ב-SW1. VLAN 20 לא ברשימת Allowed של ה-Trunk.', 'bad'); sfx.nope(); return; }
      const plain = !trunk || v === n1;
      say(!trunk ? 'קישור Access: המסגרת עוברת בלי תג.' : plain ? 'VLAN ' + v + ' הוא ה-Native, ולכן הוא עובר בלי תג.' : 'SW1 הוסיף תג 802.1Q עם המספר ' + v + '.');
      if (!(await net.fly(['s1', 's2'], plain ? 'בלי תג' : 'תג ' + v, col, 1.5))) return;
      const out = trunk && plain ? n2 : v;
      if (out !== 10 && out !== 20) { net.mark('s2', 'bad'); say('SW2 קיבל מסגרת בלי תג והכניס אותה ל-Native שלו, VLAN ' + out + '. המחשב ביעד לא קיבל אותה.', 'bad'); sfx.nope(); return; }
      if (!(await net.fly(['s2', 'b' + out], 'בלי תג', col))) return;
      const leak = out !== v;
      net.mark('b' + out, leak ? 'bad' : 'good');
      if (leak) { sfx.nope(); say('דליפה! המסגרת של VLAN ' + v + ' הגיעה ל-VLAN ' + out + ', כי ה-Native שונה בשני הצדדים.', 'bad'); }
      else { sfx.bit(); say(plain ? 'הגיע ל-VLAN ' + v + '.' : 'SW2 הוריד את התג. המחשב קיבל מסגרת רגילה.', 'good'); }
    };
    const b = bar(host);
    b.append(button('slot', 'שליחה מ-VLAN 10', () => void send(10)), button('slot', 'שליחה מ-VLAN 20', () => void send(20)));
    if (mode === 'link') choice(host, 'הקישור בין המתגים:', [['access', 'Access ב-VLAN 10'], ['trunk', 'Trunk']], 'access', (v) => { trunk = v === 'trunk'; net.stop(); net.clearMarks(); sfx.click(); say(trunk ? 'עכשיו הקישור מעביר כמה VLANים. שלחו שוב.' : 'עכשיו הקישור שייך רק ל-VLAN 10.'); });
    else {
      const again = () => { net.stop(); net.clearMarks(); sfx.click(); say('ההגדרה השתנתה. שלחו מסגרת שוב.'); };
      choice(host, 'Native ב-SW1:', [[1, 'VLAN 1'], [20, 'VLAN 20']], 1, (v) => { n1 = v; again(); });
      choice(host, 'Native ב-SW2:', [[1, 'VLAN 1'], [10, 'VLAN 10'], [20, 'VLAN 20']], 1, (v) => { n2 = v; again(); });
      choice(host, 'Allowed:', [['all', 'הכול'], ['10', 'רק 10']], 'all', (v) => { allowed = v; again(); });
    }
  };
}
export type DtpMode = 'access' | 'trunk' | 'dynamic desirable' | 'dynamic auto';
/** Does a trunk come up between two port modes? */
export const dtpTrunk = (a: DtpMode, b: DtpMode): boolean => a !== 'access' && b !== 'access' && !(a === 'dynamic auto' && b === 'dynamic auto');
const dtp: Sim = (host) => {
  const net = new Net(host, 560, 110, 'שני מתגים מחוברים');
  net.node('a', 90, 42, '🔀', 'SW1').node('b', 470, 42, '🔀', 'SW2').link('a', 'b');
  const modes: [DtpMode, string][] = [['access', 'access'], ['trunk', 'trunk'], ['dynamic desirable', 'desirable'], ['dynamic auto', 'auto']];
  let a: DtpMode = 'dynamic auto', b: DtpMode = 'dynamic auto';
  const line = el('div'); host.append(line);
  const say = message(host, '');
  const show = () => {
    const yes = dtpTrunk(a, b);
    net.links.ab.setAttribute('class', 'ncable ' + (yes ? 'trunk' : 'weak'));
    if (yes) say('נוצר Trunk. ' + (a === 'trunk' || b === 'trunk' ? 'צד אחד קבוע על trunk והשני מסכים.' : 'צד desirable יזם, והצד השני הסכים.'), 'good');
    else if (a === 'access' && b === 'access') say('אין Trunk. שני הצדדים Access, וזה תקין למחשבים.');
    else if (a === 'access' || b === 'access') say('אין Trunk. צד אחד Access, ולכן אין Trunk בכל מקרה.', 'bad');
    else say('אין Trunk. שני הצדדים auto: כל אחד מחכה שהשני יבקש.', 'bad');
  };
  choice(line, 'SW1:', modes, a, (v) => { a = v; sfx.click(); show(); }, true);
  choice(line, 'SW2:', modes, b, (v) => { b = v; sfx.click(); show(); }, true);
  show();
};
const vtp: Sim = (host) => {
  const net = new Net(host, 640, 130, 'מתג Server, מתג Transparent ומתג Client בשורה');
  net.node('s', 90, 42, '👑', 'Server').node('t', 320, 42, '🔁', 'Transparent').node('c', 550, 42, '📥', 'Client').link('s', 't', 'trunk').link('t', 'c', 'trunk');
  let sv = [10, 20], tv: number[] = [], cv = [10, 20], rs = 2, rc = 2, next = 30, same = true;
  const grid = el('div', 'vtpgrid'); host.append(grid);
  const say = message(host, 'צרו VLAN בכל אחד מהמתגים וראו מי לומד ממי.');
  const show = () => {
    grid.textContent = '';
    for (const [name, list, rev] of [['Server', sv, rs], ['Transparent', tv, 0], ['Client', cv, rc]] as [string, number[], number][]) {
      const d = el('div', 'vtpcard');
      d.append(el('b', '', name), el('span', '', 'VLANים: ' + (list.join(', ') || 'אין')), el('small', '', 'Revision ' + rev));
      grid.append(d);
    }
  };
  const b = bar(host);
  const busy = (on: boolean) => b.querySelectorAll('button').forEach((x) => (x.disabled = on));
  b.append(
    button('slot', 'vlan חדש ב-Server', async () => {
      if (sv.length >= 7) { say('יש מספיק. נסו את המתגים האחרים.'); return; }
      sfx.ping(); busy(true);
      sv.push(next); next += 10; rs++; show();
      say('השרת יצר VLAN ומספר הגרסה עלה באחד. הוא מפרסם את הרשימה ב-Trunk.');
      const ok = await net.fly(['s', 't', 'c'], 'VTP ' + rs, '#ffd23d', 1);
      busy(false);
      if (!ok) return;
      if (same) { cv = [...sv]; rc = rs; sfx.bit(); say('ה-Transparent העביר הלאה בלי לשנות את עצמו. ה-Client עדכן את הרשימה שלו.', 'good'); }
      else { sfx.nope(); say('ה-Client לא עודכן: ה-Domain שלו שונה.', 'bad'); }
      show();
    }),
    button('slot', 'vlan 77 ב-Transparent', () => { if (!tv.includes(77)) tv.push(77); sfx.bit(); show(); say('נוצר רק אצלו. Transparent לא מפרסם את ה-VLANים שלו.'); }),
    button('slot', 'vlan 88 ב-Client', () => { sfx.nope(); say('הפקודה נדחתה. ב-Client אי אפשר ליצור, למחוק או לשנות שם של VLAN.', 'bad'); }),
  );
  choice(host, 'Domain של ה-Client:', [['yes', 'SCHOOL (זהה)'], ['no', 'HOME (שונה)']], 'yes', (v) => { same = v === 'yes'; sfx.click(); say(same ? 'ה-Domain זהה. צרו VLAN חדש בשרת.' : 'ה-Domain שונה. צרו VLAN חדש בשרת וראו.'); });
  show();
};

// ---------- 32 ----------
function stickSim(opt: 'noRouter' | 'card' | 'faults'): Sim {
  return (host) => {
    const c10 = vlanById(10).css, c20 = vlanById(20).css;
    const net = new Net(host, 640, 250, 'מחשב ב-VLAN 10, מתג, נתב ומחשב ב-VLAN 20');
    net.node('p1', 80, 180, '💻', 'PC10', '192.168.10.11', c10).node('sw', 320, 180, '🔀', 'SW1').node('p2', 560, 180, '💻', 'PC20', '192.168.20.11', c20);
    net.link('p1', 'sw').link('sw', 'p2');
    let router = opt !== 'noRouter';
    const addRouter = () => { if (net.nodes.r) return; net.node('r', 320, 50, '🌐', '', '', '#ffa94d').link('sw', 'r', 'trunk'); net.root.append(svg('text', { x: 370, y: 40, class: 'ntext' }, 'R1  G0/0.10 = 192.168.10.1'), svg('text', { x: 370, y: 60, class: 'ntext' }, '      G0/0.20 = 192.168.20.1')); };
    if (router) addRouter();
    const say = message(host, 'שלחו ping מ-PC10 ל-PC20.');
    const card = el('div', 'pcard');
    if (opt === 'card') host.append(card);
    const paint = (seg: number) => {
      const rows: [string, string[]][] = [
        ['IP מקור', ['192.168.10.11', '192.168.10.11', '192.168.10.11', '192.168.10.11']],
        ['IP יעד', ['192.168.20.11', '192.168.20.11', '192.168.20.11', '192.168.20.11']],
        ['MAC מקור', ['PC10', 'PC10', 'R1', 'R1']], ['MAC יעד', ['R1', 'R1', 'PC20', 'PC20']], ['תג VLAN', ['אין', '10', '20', 'אין']],
      ];
      card.textContent = '';
      for (const [k, v] of rows) { const d = el('div', seg > 0 && v[seg] !== v[seg - 1] ? 'chg' : ''); d.append(el('small', '', k), el('b', '', v[seg])); card.append(d); }
    };
    if (opt === 'card') paint(0);
    let fault = 'none';
    const fail = (id: string, t: string) => { net.mark(id, 'bad'); sfx.nope(); say(t, 'bad'); };
    const send = async () => {
      sfx.ping(); net.clearMarks(); if (opt === 'card') paint(0);
      if (fault === 'gw') { say('השער ב-PC10 הוא 192.168.20.1, והוא לא ברשת של PC10.'); await net.fly(['p1', 'p1'], 'ping', c10, 0.4); return fail('p1', 'PC10 לא מצא את השער ברשת שלו, ולכן לא שלח. בודקים עם ipconfig.'); }
      say('PC20 ברשת אחרת, ולכן PC10 שולח לשער שלו: 192.168.10.1.');
      if (!(await net.fly(['p1', 'sw'], 'ping', c10))) return;
      if (!router) return fail('sw', 'המתג עובד בשכבה 2. הוא לא מעביר מ-VLAN 10 ל-VLAN 20. צריך נתב.');
      if (fault === 'access') return fail('sw', 'הפורט לנתב הוא Access ולא Trunk, ולכן VLAN 10 לא מגיע לנתב. בודקים עם show interfaces trunk.');
      if (opt === 'card') paint(1);
      say('המתג הוסיף תג 10 ושלח ב-Trunk לנתב.');
      if (!(await net.fly(['sw', 'r'], 'תג 10', c10, 1.1))) return;
      if (fault === 'shut') return fail('r', 'הממשק הפיזי G0/0 כבוי, ואיתו כל תתי-הממשקים. בודקים עם show ip interface brief.');
      if (opt === 'card') paint(2);
      const tag = fault === 'enc' ? '30' : '20';
      say('נכנס ל-G0/0.10, והנתב מצא את רשת 192.168.20.0 ב-G0/0.20.');
      if (!(await net.fly(['r', 'sw'], 'תג ' + tag, c20, 1.3))) return;
      if (fault === 'enc') return fail('sw', 'ב-G0/0.20 כתוב dot1Q 30. המסגרת יצאה עם תג 30 ולא הגיעה ל-VLAN 20.');
      if (opt === 'card') paint(3);
      if (!(await net.fly(['sw', 'p2'], 'ping', c20))) return;
      net.mark('p2', 'good'); sfx.bit(); say('הגיע! אותו כבל שימש פעמיים: פעם עם תג 10 ופעם עם תג 20.', 'good');
    };
    bar(host).append(button('slot', 'שליחת ping', () => void send()));
    if (opt === 'noRouter') choice(host, '', [['no', 'מתג בלבד'], ['yes', 'מתג ונתב']], 'no', (v) => {
      sfx.click(); net.stop(); net.clearMarks(); router = v === 'yes';
      if (router) addRouter();
      net.root.querySelectorAll('.ntext').forEach((t) => ((t as SVGElement).style.display = router ? '' : 'none'));
      if (net.nodes.r) { net.nodes.r.g.style.display = router ? '' : 'none'; net.links.swr.style.display = router ? '' : 'none'; }
      say(router ? 'חיברנו נתב. שלחו שוב.' : 'רק מתג. שלחו שוב.');
    });
    if (opt === 'faults') choice(host, 'תקלה:', [['none', 'הכול תקין'], ['access', 'פורט Access לנתב'], ['shut', 'G0/0 כבוי'], ['enc', 'dot1Q שגוי'], ['gw', 'שער שגוי']], 'none', (v) => { fault = v; sfx.click(); net.stop(); net.clearMarks(); say('שלחו ping וראו איפה הוא נעצר.'); });
  };
}

// ---------- 33 ----------
const flood: Sim = (host) => {
  const net = new Net(host, 640, 200, 'שני מחשבים ותוקף מחוברים למתג');
  net.node('a', 80, 45, '💻', 'מזכירה', 'MAC A').node('b', 560, 45, '🖨️', 'מדפסת', 'MAC B').node('s', 320, 75, '🔀', 'SW1').node('x', 80, 145, '🕵️', 'תוקף', '', '#ff5d6c').link('a', 's').link('b', 's').link('x', 's');
  let table: string[] = ['A', 'B'], guard = false, off = false, busy = false;
  const cells = el('div', 'mactable'); host.append(cells);
  const say = message(host, 'טבלת ה-MAC מלמדת את המתג לאן לשלוח. שלחו מסגרת מהמזכירה למדפסת.');
  const show = () => { cells.textContent = ''; for (let i = 0; i < 8; i++) { const v = table[i]; cells.append(el('span', !v ? '' : v.length > 1 ? 'fake' : 'real', v ?? '·')); } };
  const act = (f: () => Promise<void>) => async () => { if (busy) return; busy = true; net.clearMarks(); await f(); busy = false; };
  bar(host).append(
    button('slot', 'שליחה למדפסת', act(async () => {
      sfx.ping();
      if (!(await net.fly(['a', 's'], 'סודי', '#3ddc84'))) return;
      if (table.includes('B')) { await net.fly(['s', 'b'], 'סודי', '#3ddc84'); net.mark('b', 'good'); sfx.bit(); say('המתג מכיר את MAC B ושלח רק אליו.', 'good'); }
      else { say('המתג לא מכיר את MAC B, ולכן הוא מציף לכל הפורטים.'); await net.fly(['s', 'b'], 'סודי', '#ff5d6c', 0.6); net.mark('b', 'good'); await net.fly(['s', 'x'], 'סודי', '#ff5d6c', 0.6); net.mark('x', 'bad'); sfx.nope(); say('גם התוקף קיבל את המסגרת! המתג מתנהג כמו רכזת.', 'bad'); }
    })),
    button('slot', 'הצפת MAC', act(async () => {
      if (off) { say('הפורט של התוקף כבוי. הוא לא יכול לשלוח.', 'good'); return; }
      sfx.ping();
      if (guard) { await net.fly(['x', 's'], 'MAC מזויף 1', '#ff5d6c', 0.6); table = ['A', 'B', 'x1']; show(); await net.fly(['x', 's'], 'MAC מזויף 2', '#ff5d6c', 0.6); off = true; table = ['A', 'B']; show(); net.mark('x', 'bad'); sfx.ready(); say('הכתובת השנייה היא הפרה. הפורט עבר ל-err-disabled, והטבלה ניצלה.', 'good'); return; }
      for (let i = 1; i <= 8; i++) { if (!(await net.fly(['x', 's'], 'MAC מזויף ' + i, '#ff5d6c', 0.16))) return; table = [...table.filter((v) => v !== 'x' + i), 'x' + i].slice(-8); show(); }
      sfx.nope(); say('הטבלה מלאה בכתובות מזויפות, והכתובות האמיתיות פגו. שלחו שוב למדפסת.', 'bad');
    })),
  );
  choice(host, 'Port Security בפורט של התוקף:', [['off', 'כבוי'], ['on', 'maximum 1']], 'off', (v) => { if (busy) { net.stop(); busy = false; } guard = v === 'on'; off = false; table = ['A', 'B']; net.clearMarks(); show(); sfx.click(); say('הטבלה התאפסה. נסו הצפה.'); });
  show();
};
const guard: Sim = (host) => {
  let mode = 'shutdown', max = 1, known: string[] = [], count = 0, port = 'Secure-up';
  const panel = el('div', 'portcard'); host.append(panel);
  const say = message(host, 'הפורט Fa0/1 מוגדר עם sticky. חברו מחשב.');
  const show = () => {
    panel.className = 'portcard' + (port === 'Secure-up' ? '' : ' down');
    panel.textContent = '';
    const t = el('div', 'cterm'); t.dir = 'ltr';
    for (const l of ['Port Status              : ' + port, 'Violation Mode           : ' + mode[0].toUpperCase() + mode.slice(1), 'Maximum MAC Addresses    : ' + max, 'Sticky MAC Addresses     : ' + known.length, 'Security Violation Count : ' + count, ...known.map((m) => 'mac-address sticky ' + m)]) t.append(el('div', '', l));
    panel.append(el('b', '', port === 'Secure-up' ? '🟢 Fa0/1 פעיל' : '🔴 Fa0/1 כבוי (err-disabled)'), t);
  };
  const send = (mac: string, who: string) => {
    if (port !== 'Secure-up') { sfx.nope(); say('הפורט כבוי. שום מסגרת לא עוברת, גם לא של המזכירה.', 'bad'); return; }
    if (known.includes(mac)) { sfx.bit(); say(who + ': הכתובת מוכרת, המסגרת עוברת.', 'good'); return; }
    if (known.length < max) { known.push(mac); sfx.bit(); show(); say(who + ': נלמדה ונשמרה ב-running-config.', 'good'); return; }
    sfx.nope();
    if (mode === 'protect') say(who + ': המסגרת נזרקה בשקט. המונה לא זז.', 'bad');
    else if (mode === 'restrict') { count++; say(who + ': המסגרת נזרקה, המונה עלה ונשלחה הודעה. הפורט פעיל.', 'bad'); }
    else { count++; port = 'Secure-shutdown'; say(who + ': הפרה! הפורט נכבה ועבר ל-err-disabled.', 'bad'); }
    show();
  };
  const reset = () => { known = []; count = 0; port = 'Secure-up'; show(); sfx.click(); say('הגדרה חדשה. חברו מחשב.'); };
  bar(host).append(button('slot', '👩‍💼 המזכירה שולחת', () => send('0011.22aa.0001', 'המזכירה')), button('slot', '🕵️ מחשב זר שולח', () => send('0bad.0bad.0bad', 'המחשב הזר')), button('slot', 'shutdown ואז no shutdown', () => { port = 'Secure-up'; count = 0; sfx.ready(); show(); say('הפורט חזר. הכתובות שנלמדו ב-sticky נשארו.', 'good'); }));
  choice(host, 'violation:', [['shutdown', 'shutdown'], ['restrict', 'restrict'], ['protect', 'protect']], mode, (v) => { mode = v; reset(); }, true);
  choice(host, 'maximum:', [[1, '1'], [2, '2']], 1, (v) => { max = v; reset(); });
  show();
};

// ---------- tabs and tables ----------
interface Tab { name: string; icon: string; title: string; lines: string[] }
function tabs(list: Tab[]): Sim {
  return (host) => {
    const card = el('div', 'tabcard');
    const seen = new Set<number>();
    const show = (i: number) => {
      const t = list[i];
      seen.add(i);
      card.textContent = '';
      const ul = el('ul');
      t.lines.forEach((l) => ul.append(el('li', '', l)));
      const text = el('div'); text.append(el('b', '', t.title), ul);
      card.append(el('span', 'tabicon', t.icon), text);
    };
    choice(host, '', list.map((t, i) => [i, t.icon + ' ' + t.name] as [number, string]), 0, (i) => { sfx.click(); show(i); });
    host.append(card);
    show(0);
  };
}
const standards: Sim = (host) => {
  const rows: [string, string, string, string][] = [
    ['802.11b', '2.4', '11 Mb/s', ''], ['802.11a', '5', '54 Mb/s', ''], ['802.11g', '2.4', '54 Mb/s', ''],
    ['802.11n', '2.4 + 5', '600 Mb/s', 'Wi-Fi 4'], ['802.11ac', '5', 'כמה Gb/s', 'Wi-Fi 5'], ['802.11ax', '2.4 + 5', 'עד כ-9.6 Gb/s', 'Wi-Fi 6'],
  ];
  const table = el('table', 'wtable');
  const say = message(host, 'איזה מכשיר יראה איזו רשת? בחרו תדר של נקודת הגישה.');
  const draw = (band: string) => {
    table.textContent = '';
    const h = el('tr'); ['תקן', 'תדר (GHz)', 'מהירות מרבית', 'שם שיווקי'].forEach((t) => h.append(el('th', '', t))); table.append(h);
    for (const r of rows) { const tr = el('tr', band ? (r[1].split(' + ').includes(band) ? 'yes' : 'no') : ''); r.forEach((c, i) => { const td = el('td', '', c); if (i < 2) td.dir = 'ltr'; tr.append(td); }); table.append(tr); }
  };
  choice(host, 'נקודת גישה בתדר:', [['', 'הצגת הכול'], ['2.4', '2.4 GHz'], ['5', '5 GHz']], '', (b) => { sfx.click(); draw(b); say(b === '5' ? 'רק התקנים הבולטים עובדים ב-5 GHz. מהיר, אבל הטווח קצר יותר.' : b ? 'רק התקנים הבולטים עובדים ב-2.4 GHz. טווח ארוך יותר, אבל צפוף.' : 'שימו לב: n ו-ax עובדים בשני התדרים.'); });
  host.append(table);
  draw('');
};
const topologies: Sim = (host) => {
  const box = el('div'); host.append(box);
  const say = message(host, '');
  const show = (k: string) => {
    box.textContent = '';
    const net = new Net(box, 600, 190, 'צורת הרשת האלחוטית');
    const ring = (x: number, y: number, c: string) => net.root.prepend(svg('circle', { cx: x, cy: y, r: 88, class: 'cover', stroke: c, fill: c }));
    if (k === 'adhoc') { net.node('a', 180, 90, '💻', 'נועה').node('b', 420, 90, '💻', 'דן').link('a', 'b', 'air'); say('Ad-hoc (או IBSS): מחשב מול מחשב, בלי נקודת גישה.'); }
    else if (k === 'bss') { ring(300, 80, '#35c8ff'); net.node('ap', 300, 55, '📡', 'AP').node('a', 120, 125, '💻', 'נועה').node('b', 480, 125, '📱', 'דן').link('a', 'ap', 'air').link('b', 'ap', 'air'); say('BSS: נקודת גישה אחת. גם כשנועה שולחת לדן, זה עובר דרך ה-AP.'); void net.fly(['a', 'ap', 'b'], 'שלום', '#3ddc84', 1); }
    else { ring(190, 80, '#35c8ff'); ring(330, 80, '#ffa94d'); net.node('a1', 170, 50, '📡', 'AP1', 'SSID: SCHOOL').node('a2', 390, 50, '📡', 'AP2', 'SSID: SCHOOL').node('p', 90, 140, '📱', 'דן').link('a1', 'a2'); say('ESS: כמה BSS עם אותו SSID. דן הולך במסדרון ועובר בין נקודות הגישה בלי להתנתק. זו נדידה (Roaming).'); net.node('q', 470, 140, '🚶', 'דן, אחרי דקה'); void net.fly(['p', 'q'], '📱', '#ffd23d', 2.4); }
  };
  choice(host, '', [['adhoc', 'Ad-hoc (IBSS)'], ['bss', 'BSS'], ['ess', 'ESS']], 'adhoc', (k) => { sfx.click(); show(k); });
  show('adhoc');
};
const csma: Sim = (host) => {
  const net = new Net(host, 600, 180, 'שני מחשבים ונקודת גישה');
  net.node('a', 90, 60, '💻', 'נועה').node('ap', 300, 60, '📡', 'AP').node('b', 510, 60, '📱', 'דן').link('a', 'ap', 'air').link('b', 'ap', 'air');
  const say = message(host, 'נועה רוצה לשלוח. לחצו על הצעד הבא.');
  const steps: [string, () => Promise<unknown> | void][] = [
    ['1. מקשיבים: דן משדר עכשיו, הערוץ תפוס. נועה מחכה.', () => net.fly(['b', 'ap'], 'דן משדר', '#ff6fb5', 1.2)],
    ['2. הערוץ התפנה. נועה מחכה עוד זמן אקראי, כדי שלא כולם ישדרו ביחד.', () => { net.mark('a', 'live'); }],
    ['3. הערוץ עדיין פנוי, ונועה שולחת.', () => net.fly(['a', 'ap'], 'מסגרת', '#3ddc84', 1.2)],
    ['4. נקודת הגישה מחזירה ACK: קיבלתי.', () => net.fly(['ap', 'a'], 'ACK', '#ffd23d', 1.2)],
    ['5. ואם לא הגיע ACK? נועה מניחה שהמסגרת אבדה ושולחת שוב.', async () => { net.mark('a', 'bad'); await net.fly(['a', 'ap', 'a'], 'שוב', '#3ddc84', 0.9); net.clearMarks(); net.mark('a', 'good'); }],
  ];
  let n = 0;
  const next = button('slot', 'הצעד הבא', () => { net.clearMarks(); sfx.ping(); const [t, f] = steps[n]; say(t); void f(); n = (n + 1) % steps.length; next.textContent = n ? 'הצעד הבא' : 'מההתחלה'; });
  bar(host).append(next);
};
const channels: Sim = (host) => {
  const w = 620, X = (ch: number) => 50 + (ch - 1) * 42;
  const s = svg('svg', { viewBox: `0 0 ${w} 170`, class: 'net', role: 'img', 'aria-label': 'ערוצים ב-2.4 GHz' });
  host.append(s);
  const say = message(host, '');
  const ch = [1, 3, 6], cols = ['#3ddc84', '#35c8ff', '#ff6fb5'];
  const draw = () => {
    s.textContent = '';
    for (let c = 1; c <= 13; c++) s.append(svg('text', { x: X(c), y: 160, class: 'ntext mid' }, String(c)));
    ch.forEach((c, i) => { const x = X(c), r = 2.2 * 42; s.append(svg('path', { d: `M ${x - r} 140 Q ${x - r * 0.8} 40 ${x} 40 Q ${x + r * 0.8} 40 ${x + r} 140 Z`, fill: cols[i], stroke: cols[i], class: 'wave' }), svg('text', { x, y: 12 + i * 12, class: 'ntext mid' }, 'AP' + (i + 1))); });
    const bad: string[] = [];
    for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) if (Math.abs(ch[i] - ch[j]) < 5) bad.push('AP' + (i + 1) + ' ו-AP' + (j + 1));
    say(bad.length ? 'חפיפה: ' + bad.join(', ') + '. הן מפריעות זו לזו.' : 'נקי! בין כל שני ערוצים יש לפחות 5 מספרים.', bad.length ? 'bad' : 'good');
  };
  for (let i = 0; i < 3; i++) choice(host, 'AP' + (i + 1) + ':', [1, 3, 6, 9, 11].map((c) => [c, String(c)] as [number, string]), ch[i], (c) => { ch[i] = c; sfx.click(); draw(); });
  draw();
};
const wifiAttack: Sim = (host) => {
  let sec = 'open', pass = 'weak', hide = false, filter = false;
  const say = message(host, 'בחרו הגנה ואז לחצו על תקיפה.');
  const meter = el('div', 'meter'), fill = el('i'); meter.append(fill); host.append(meter);
  const reset = () => { sfx.click(); fill.style.width = '0'; say('ההגדרה השתנתה. נסו תקיפה.'); };
  choice(host, 'הצפנה:', [['open', 'Open'], ['wep', 'WEP'], ['wpa', 'WPA (TKIP)'], ['wpa2', 'WPA2 (AES)'], ['wpa3', 'WPA3']], sec, (v) => { sec = v; reset(); }, true);
  choice(host, 'סיסמה:', [['weak', '12345678'], ['strong', 'ארוכה ומגוונת']], pass, (v) => { pass = v; reset(); });
  choice(host, 'הסתרת SSID:', [['no', 'לא'], ['yes', 'כן']], 'no', (v) => { hide = v === 'yes'; reset(); });
  choice(host, 'סינון MAC:', [['no', 'לא'], ['yes', 'כן']], 'no', (v) => { filter = v === 'yes'; reset(); });
  bar(host).append(button('slot', '🕵️ תקיפה', () => {
    const extra = (hide ? 'את השם המוסתר הוא ראה בשידורים של המחשבים. ' : '') + (filter ? 'את סינון ה-MAC הוא עקף עם כתובת מזויפת. ' : '');
    const r: [number, string] = sec === 'open' ? [100, 'אין הצפנה. התוקף קורא כל מה שלא הוצפן בדרך אחרת.'] : sec === 'wep' ? [100, 'WEP נפרץ תוך דקות, גם עם סיסמה ארוכה.'] : pass === 'weak' ? [90, 'הסיסמה 12345678 נוחשה מיד. הצפנה טובה לא מצילה סיסמה חלשה.'] : sec === 'wpa' ? [50, 'TKIP מיושן ויש בו חולשות. עוברים ל-WPA2 או WPA3.'] : [8, (sec === 'wpa3' ? 'WPA3' : 'WPA2 עם AES') + ' וסיסמה חזקה: הרשת עומדת.'];
    fill.style.width = r[0] + '%'; fill.style.background = r[0] > 60 ? '#ff5d6c' : r[0] > 20 ? '#ffd23d' : '#3ddc84';
    sfx[r[0] > 20 ? 'nope' : 'ready']();
    say(extra + r[1], r[0] > 20 ? 'bad' : 'good');
  }));
};

// ---------- 35 ----------
const dhcpHome: Sim = (host) => {
  let start = '192.168.0.100';
  const net = new Net(host, 560, 130, 'טלפון ונתב ביתי');
  net.node('p', 110, 45, '📱', 'הטלפון', 'אין כתובת').node('r', 440, 45, '📶', 'הנתב', '192.168.0.1').link('p', 'r', 'air');
  const say = message(host, 'הנתב נמצא ב-192.168.0.1/24. בחרו התחלה לטווח וחדשו את הכתובת.');
  choice(host, 'Start IP:', ['192.168.0.100', '192.168.5.100', '192.168.0.1'].map((v) => [v, v] as [string, string]), start, (v) => { start = v; sfx.click(); say('הטווח השתנה. הטלפון עדיין עם הכתובת הישנה, אז מחדשים.'); }, true);
  bar(host).append(button('slot', 'חידוש כתובת (release / renew)', async () => {
    sfx.ping(); net.clearMarks(); net.sub('p', '...');
    if (!(await net.fly(['p', 'r'], 'מי נותן כתובת?', '#35c8ff', 0.8))) return;
    if (start === '192.168.0.100') { if (!(await net.fly(['r', 'p'], start, '#3ddc84', 0.8))) return; net.sub('p', start); net.mark('p', 'good'); sfx.bit(); say('מצוין. הכתובת באותה רשת של הנתב, והשער הוא 192.168.0.1.', 'good'); }
    else if (start === '192.168.0.1') { net.mark('r', 'bad'); net.sub('p', 'התנגשות'); sfx.nope(); say('הטווח מתחיל בכתובת של הנתב עצמו! שני מכשירים עם אותה כתובת מתנגשים.', 'bad'); }
    else { net.sub('p', '169.254.7.20'); net.mark('p', 'bad'); sfx.nope(); say('הטווח לא ברשת של הנתב. הטלפון נשאר עם כתובת APIPA ובלי אינטרנט.', 'bad'); }
  }));
};
function homeDoor(withDmz: boolean): Sim {
  return (host) => {
    const net = new Net(host, 640, 210, 'האינטרנט, הנתב ושני מחשבים בבית');
    net.node('w', 80, 90, '🌍', 'אינטרנט').node('r', 300, 90, '📶', 'הנתב', '203.0.113.10').node('g', 540, 40, '🎮', 'קונסולה', '192.168.0.15').node('c', 540, 150, '💻', 'מחשב', '192.168.0.20').link('w', 'r').link('r', 'g').link('r', 'c');
    let rule = 'none', dmz = false;
    const say = message(host, 'כברירת מחדל, חיבור חדש שמגיע מבחוץ נחסם.');
    const incoming = async (label: string, port: string) => {
      sfx.ping(); net.clearMarks();
      if (!(await net.fly(['w', 'r'], label, '#ffa94d', 1))) return;
      const to = port === '3074' && rule !== 'none' ? (rule === '15' ? 'g' : 'c') : dmz ? 'c' : '';
      if (!to) { net.mark('r', port === '3074' ? 'bad' : 'good'); sfx[port === '3074' ? 'nope' : 'bit'](); say(port === '3074' ? 'אין כלל לפורט 3074, ולכן הנתב זרק את החיבור.' : 'אין כלל לפורט 3389, ולכן הזר נחסם. מצוין!', port === '3074' ? 'bad' : 'good'); return; }
      if (!(await net.fly(['r', to], label, '#ffa94d', 0.9))) return;
      const good = port === '3074' && to === 'g';
      net.mark(to, good ? 'good' : 'bad'); sfx[good ? 'bit' : 'nope']();
      say(good ? 'הכלל הפנה את UDP 3074 לקונסולה. החבר בפנים!' : port === '3074' ? 'החיבור הגיע למחשב הלא נכון. בדקו את To IP.' : 'ה-DMZ העביר את הזר ישר למחשב! לכן זה מסוכן.', good ? 'good' : 'bad');
    };
    const b = bar(host);
    b.append(button('slot', '🎮 חבר מצטרף (UDP 3074)', () => void incoming('UDP 3074', '3074')), button('slot', '🕵️ זר מנסה (TCP 3389)', () => void incoming('TCP 3389', '3389')));
    b.append(button('slot', 'גלישה מהבית', async () => { sfx.ping(); net.clearMarks(); say('המחשב פתח חיבור, והנתב רשם אותו בטבלת ה-NAT.'); if (await net.fly(['c', 'r', 'w', 'r', 'c'], 'אתר', '#3ddc84', 0.6)) { net.mark('c', 'good'); sfx.bit(); say('התשובה חזרה בלי כלל, כי הנתב זוכר מי פתח את החיבור.', 'good'); } }));
    choice(host, 'כלל 3074 UDP, To IP:', [['none', 'אין כלל'], ['15', '192.168.0.15'], ['20', '192.168.0.20']], 'none', (v) => { rule = v; sfx.click(); net.clearMarks(); });
    if (withDmz) choice(host, 'DMZ Host למחשב 192.168.0.20:', [['off', 'כבוי'], ['on', 'פעיל']], 'off', (v) => { dmz = v === 'on'; sfx.click(); net.clearMarks(); say(dmz ? 'DMZ פעיל. נסו עכשיו את הזר.' : 'DMZ כבוי.'); });
  };
}

const C = 'SW1(config)#', CI = 'SW1(config-if)#';
export const SIMS: Record<string, Sim> = {
  trunk31: trunkSim('link'),
  native31: trunkSim('native'),
  cli31: practice([
    { p: C, c: 'interface g0/1', why: 'נכנסנו לפורט שמחבר בין המתגים.' },
    { p: CI, c: 'switchport mode trunk', why: 'הפורט הוא Trunk קבוע.' },
    { p: CI, c: 'switchport trunk native vlan 99', why: 'ה-Native הוא 99. צריך אותה פקודה גם בצד השני.' },
    { p: CI, c: 'switchport trunk allowed vlan 10,20,99', why: 'רק ה-VLANים האלה יעברו.' },
    { p: CI, c: 'end' , why: 'יצאנו לבדיקה.' },
    { p: 'SW1#', c: 'show interfaces trunk', out: ['Port   Mode  Encapsulation  Status    Native vlan', 'Gi0/1  on    802.1q         trunking  99', 'Port   Vlans allowed on trunk', 'Gi0/1  10,20,99'] },
  ]),
  dtp31: dtp,
  vtp31: vtp,
  cli31b: practice([
    { p: C, c: 'vtp domain SCHOOL', out: ['Changing VTP domain name from NULL to SCHOOL'], why: 'אותו Domain בכל המתגים, באותן אותיות.' },
    { p: C, c: 'vtp password Net2026', out: ['Setting device VTP password to Net2026'], why: 'אם יש סיסמה, היא חייבת להיות זהה.' },
    { p: C, c: 'vtp mode client', out: ['Setting device to VTP Client mode.'], why: 'המתג הזה רק מקבל.' },
    { p: C, c: 'end', why: 'יצאנו לבדיקה.' },
    { p: 'SW1#', c: 'show vtp status', out: ['VTP Domain Name        : SCHOOL', 'VTP Operating Mode     : Client', 'Configuration Revision : 3'] },
  ]),
  why32: stickSim('noRouter'),
  path32: stickSim('card'),
  faults32: stickSim('faults'),
  cli32: practice([
    { p: C, c: 'interface g0/1', why: 'קודם המתג: הפורט שמחובר לנתב.' },
    { p: CI, c: 'switchport mode trunk', why: 'נתב לא מדבר DTP, לכן מגדירים Trunk ידנית.' },
    { p: 'R1(config)#', c: 'interface g0/0', why: 'עברנו לנתב, לממשק הפיזי.' },
    { p: 'R1(config-if)#', c: 'no shutdown', out: ['%LINK-5-CHANGED: Interface GigabitEthernet0/0, changed state to up'], why: 'מדליקים את הממשק הפיזי. בלעדיו גם תתי-הממשקים כבויים.' },
    { p: 'R1(config-if)#', c: 'interface g0/0.10', why: 'תת-ממשק ל-VLAN 10.' },
    { p: 'R1(config-subif)#', c: 'encapsulation dot1Q 10', why: 'המספר כאן קובע את ה-VLAN.' },
    { p: 'R1(config-subif)#', c: 'ip address 192.168.10.1 255.255.255.0', why: 'זה השער של מחשבי VLAN 10. את VLAN 20 מגדירים באותה דרך.' },
  ]),
  cli32b: practice([
    { p: C, c: 'ip routing', why: 'מתג שכבה 3 מתחיל לנתב.' },
    { p: C, c: 'interface vlan 10', why: 'זה SVI: ממשק וירטואלי של VLAN 10.' },
    { p: CI, c: 'ip address 192.168.10.1 255.255.255.0', why: 'השער של VLAN 10 נמצא עכשיו במתג עצמו.' },
    { p: CI, c: 'interface vlan 20', why: 'SVI נוסף.' },
    { p: CI, c: 'ip address 192.168.20.1 255.255.255.0', why: 'עכשיו המתג מנתב בין 10 ל-20, בלי נתב.' },
  ]),
  flood33: flood,
  cli33a: practice([
    { p: C, c: 'interface range fa0/3 - 24', why: 'בחרנו את כל הפורטים הפנויים בבת אחת.' },
    { p: 'SW1(config-if-range)#', c: 'switchport mode access', why: 'כך מחשב זר לא ייצור Trunk.' },
    { p: 'SW1(config-if-range)#', c: 'switchport access vlan 999', why: 'VLAN שאין בו כלום.' },
    { p: 'SW1(config-if-range)#', c: 'shutdown', out: ['%LINK-5-CHANGED: Interface FastEthernet0/3, changed state to administratively down', '...'], why: 'כבוי. שקע פנוי בקיר לא ייתן רשת.' },
  ]),
  cli33b: practice([
    { p: C, c: 'interface fa0/1', why: 'הפורט של המזכירה.' },
    { p: CI, c: 'switchport mode access', why: 'בלי זה IOS מסרב: Fa0/1 is a dynamic port.' },
    { p: CI, c: 'switchport port-security', why: 'רק הפקודה הזו מפעילה את ההגנה.' },
    { p: CI, c: 'switchport port-security maximum 1', why: 'כתובת אחת לכל היותר.' },
    { p: CI, c: 'switchport port-security mac-address sticky', why: 'הכתובת הראשונה תילמד ותישמר.' },
    { p: CI, c: 'switchport port-security violation shutdown', why: 'בהפרה הפורט ייכבה.' },
  ]),
  guard33: guard,
  cli33c: practice([
    { p: 'SW1#', c: 'show port-security interface fa0/1', out: ['Port Status              : Secure-shutdown', 'Violation Mode           : Shutdown', 'Maximum MAC Addresses    : 1', 'Security Violation Count : 1'], why: 'הייתה הפרה. מנתקים את המחשב הזר ורק אז ממשיכים.' },
    { p: 'SW1#', c: 'configure terminal', why: 'חוזרים להגדרות.' },
    { p: C, c: 'interface fa0/1', why: 'הפורט שנחסם.' },
    { p: CI, c: 'shutdown', why: 'קודם כיבוי יזום.' },
    { p: CI, c: 'no shutdown', out: ['%LINK-5-CHANGED: Interface FastEthernet0/1, changed state to up'], why: 'הפורט חזר לעבוד.' },
    { p: CI, c: 'end', why: 'בדיקה אחרונה.' },
    { p: 'SW1#', c: 'show port-security address', out: ['Vlan  Mac Address     Type          Ports', '10    0011.22aa.0001  SecureSticky  Fa0/1'] },
  ]),
  types34: tabs([
    { name: 'WPAN', icon: '🎧', title: 'רשת אישית, כמה מטרים', lines: ['Bluetooth: אוזניות, עכבר, שעון', 'עובד ב-2.4 GHz, מהירות נמוכה'] },
    { name: 'WLAN', icon: '📶', title: 'רשת מקומית: בית, כיתה, בניין', lines: ['Wi-Fi, משפחת התקנים IEEE 802.11', 'מתחברים דרך נקודת גישה'] },
    { name: 'WMAN', icon: '🏙️', title: 'רשת עירונית, עד עשרות קילומטרים', lines: ['WiMAX: דומה ל-Wi-Fi לטווח של קילומטרים'] },
    { name: 'WWAN', icon: '🛰️', title: 'רשת רחבה: מדינה ועולם', lines: ['רשת סלולרית: 3G, 4G, 5G', 'לוויינים, למקום שאין בו כבלים או אנטנות'] },
  ]),
  standards34: standards,
  parts34: tabs([
    { name: 'NIC', icon: '💳', title: 'כרטיס רשת אלחוטי', lines: ['נמצא בכל טלפון ומחשב נייד', 'שולח ומקבל גלי רדיו'] },
    { name: 'AP', icon: '📡', title: 'נקודת גישה', lines: ['אוטונומית: מגדירים כל אחת לבד', 'מנוהלת: בקר אחד מגדיר את כולן. נוח בבית ספר גדול'] },
    { name: 'נתב ביתי', icon: '🏠', title: 'כמה מכשירים בקופסה', lines: ['נתב, מתג ונקודת גישה יחד'] },
    { name: 'אנטנות', icon: '📻', title: 'שלושה סוגים', lines: ['Omnidirectional: לכל הכיוונים, 360 מעלות', 'Directional: לכיוון אחד, רחוק יותר', 'MIMO: כמה אנטנות יחד, מהיר יותר (n, ac, ax)'] },
  ]),
  topo34: topologies,
  csma34: csma,
  channels34: channels,
  attack34: wifiAttack,
  auth34: tabs([
    { name: 'Open', icon: '🚪', title: 'פתוח', lines: ['בלי סיסמה ובלי הצפנה', 'כל אחד נכנס'] },
    { name: 'Personal', icon: '🔑', title: 'סיסמה אחת משותפת (PSK)', lines: ['מתאים לבית', 'מי שעוזב יודע את הסיסמה, אז צריך להחליף אותה לכולם'] },
    { name: 'Enterprise', icon: '🪪', title: 'לכל אחד שם וסיסמה', lines: ['שרת זיהוי בודק כל משתמש (EAP)', 'מתאים לארגון: חוסמים אדם אחד בלי לשנות לאחרים'] },
    { name: 'Shared Key', icon: '🧓', title: 'השיטה הישנה של WEP', lines: ['מפתח קבוע שקל לגלות', 'לא משתמשים בה היום'] },
  ]),
  box35: tabs([
    { name: 'נתב', icon: '🌐', title: 'נתב עם NAT', lines: ['מקבל כתובת ציבורית מהספק', 'מתרגם בין הבית לאינטרנט'] },
    { name: 'מתג', icon: '🔀', title: 'פורטי LAN', lines: ['מחבר מחשבים וטלוויזיה בכבל'] },
    { name: 'AP', icon: '📶', title: 'נקודת גישה', lines: ['נותנת Wi-Fi לטלפונים'] },
    { name: 'DHCP', icon: '🎟️', title: 'שרת DHCP', lines: ['מחלק כתובות פרטיות למכשירים בבית'] },
    { name: 'דף הניהול', icon: '🖥️', title: 'איך נכנסים?', lines: ['בדפדפן, בכתובת של הנתב', 'הכתובת מופיעה ב-ipconfig בשורה Default Gateway'] },
  ]),
  wifi35: tabs([
    { name: '1. ניהול', icon: '🔐', title: 'Administration', lines: ['מחליפים את admin של היצרן לסיסמה חדשה', 'סיסמת הניהול שונה מסיסמת ה-Wi-Fi'] },
    { name: '2. שם', icon: '🏷️', title: 'Wireless: SSID', lines: ['שם הרשת, עד 32 תווים', 'שם שלא מגלה את דגם הנתב'] },
    { name: '3. מצב', icon: '🕰️', title: 'Wireless: Network Mode', lines: ['Mixed תומך גם במכשירים ישנים', 'החיסרון: מכשיר ישן מאט את הרשת'] },
    { name: '4. ערוץ', icon: '📻', title: 'Wireless: Channel', lines: ['ב-2.4 GHz בוחרים 1, 6 או 11', 'בוחרים את זה שהשכנים לא תופסים, או Auto'] },
    { name: '5. אבטחה', icon: '🛡️', title: 'Security', lines: ['WPA2 Personal עם AES, או WPA3', 'סיסמה ארוכה ומגוונת'] },
  ]),
  dhcp35: dhcpHome,
  forward35: homeDoor(false),
  dmz35: homeDoor(true),
  more35: tabs([
    { name: 'בקרת הורים', icon: '👨‍👩‍👧', title: 'שעות ואתרים', lines: ['קובעים מתי מותר לגלוש', 'חוסמים אתרים לפי כתובת או מילה'] },
    { name: 'Mesh', icon: '🕸️', title: 'רשת אחת בבית גדול', lines: ['כמה יחידות שמדברות זו עם זו', 'SSID אחד בכל הבית'] },
    { name: 'סינון MAC', icon: '📋', title: 'רשימת מכשירים מותרים', lines: ['תוספת חלשה: אפשר לזייף כתובת MAC', 'לא במקום הצפנה'] },
    { name: 'WPS', icon: '🔘', title: 'חיבור בלחיצה או בקוד קצר', lines: ['נוח, אבל את הקוד אפשר לנחש. עדיף לכבות'] },
    { name: 'קושחה', icon: '⬆️', title: 'Firmware', lines: ['עדכון סוגר פרצות אבטחה'] },
  ]),
};
