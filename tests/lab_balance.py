"""Is each game level fair? Plays with a human reaction time, and once without doing anything. Usage: lab_balance.py [seconds per action]"""
import json,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
bot=(Path(__file__).parent/'lab_bot.js').read_text(encoding='utf8'); wait=float(sys.argv[1]) if len(sys.argv)>1 else 1.3
JS="""async([lv,wait])=>{const m=await import('/src/learn/play/guard.ts');const K=await import('/src/learn/kit.ts');K.hook().speed=8;const out=[];
 const run=(active)=>new Promise(done=>{const h=document.createElement('div');document.body.append(h);let over=false;m.guardGame(lv,h,r=>{over=true;const t=h.innerText.split('\\n').slice(-3).join(' ');h.remove();done((r.won?'WIN ':'LOSE ')+t.slice(0,90))});
  const ports=()=>K.hook().game.ports,use=(t,n)=>{h.querySelector(`[data-tool="${t}"]`).click();h.querySelector(`[data-port="${n}"]`).click()},want=p=>p.use==='empty'?'off':p.use==='phone'?'m2':(p.use==='cam'?'r1':'m1');
  const one=()=>{for(const p of ports()){const w=want(p),has=p.sec&&(p.sec.mode==='restrict'?'r1':'m'+p.sec.max);if(w==='off'){if(!p.off){use('off',p.n);return true}continue}if(has!==w){use(w,p.n);return true}if((p.off||p.err)&&p.attack<=0){use('on',p.n);return true}}return false};
  if(active)while(one());h.querySelector('[data-go]').click();const tick=()=>{if(over)return;if(active)one();setTimeout(tick,wait*1000/8)};setTimeout(tick,wait*1000/8)});
 for(let i=0;i<5;i++)out.push(await run(true));out.push('PASSIVE '+await run(false));return out}"""
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chromium',args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist'])
    p=b.new_page(); p.goto('http://localhost:5215/?floor=lobby'); p.wait_for_function('window.__vd'); p.evaluate('void __vd.game.loop.sleep()')
    for lv in range(3): print(lv,*p.evaluate(JS,[lv,wait]),sep='\n  ')
    b.close()
