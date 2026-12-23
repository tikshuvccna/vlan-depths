"""Climbers, bats, false bits and worms: they move as promised, stay in the world, can be beaten. Also frame rate and screenshots in tmp/."""
import json,os,sys
from playwright.sync_api import sync_playwright
url=os.getenv('GAME_URL','http://localhost:5215/'); errs=[]
save={'v':1,'vlan':1,'coins':0,'hp':5,'maxHp':5,'abilities':{'paint':True},'lessons':{f'l{n}':{'quiz':True,'medal':1} for n in range(30,36)},'seenTips':{'first':True,'f1':True,'f2':True,'aim':True},'settings':{'calm':False,'music':False,'sfx':False,'touch':False}}
SIM="""([kind,n,keep])=>{const s=__vd,e=s.enemies.find(e=>e.kind===kind&&e.hp&&(!keep||e===window.__e));window.__e=e;const st=new Set(),surf=new Set();let inside=0,x0=1e9,x1=-1e9,y0=1e9,y1=-1e9,hurt=0
  const h=s.hurt.bind(s);s.hurt=(...a)=>{hurt++;h(...a)};for(let i=0;i<n;i++){s.inv=0.02;s.dead=false;s.update(performance.now(),1000/60);st.add(e.state);surf.add(e.gx+','+e.gy);if(s.hits(e.x+1,e.y+1,e.w-2,e.h-2))inside++;x0=Math.min(x0,e.x);x1=Math.max(x1,e.x);y0=Math.min(y0,e.y);y1=Math.max(y1,e.y)}
  s.hurt=h;return {states:[...st],surf:[...surf],inside,dx:Math.round(x1-x0),dy:Math.round(y1-y0),hurt,alive:e.hp>0,at:[+(e.x/32).toFixed(1),+(e.y/32).toFixed(1)]}}"""
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chromium',args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist'])
    c=b.new_context(viewport={'width':1280,'height':720}); c.add_init_script("if(!localStorage['vlan-depths-v1'])localStorage['vlan-depths-v1']="+json.dumps(json.dumps(save)))
    p=c.new_page(); p.set_default_timeout(15000); p.on('pageerror',lambda e:errs.append(str(e))); p.route('https://fonts.googleapis.com/**',lambda r:r.abort())
    def at(f,x=None,y=None):
        p.goto(url+f'?floor={f}'+(f'&x={x}&y={y}' if x else ''),wait_until='domcontentloaded'); p.wait_for_function('window.__vd && __vd.ground'); p.evaluate('void __vd.game.loop.sleep()')
    def only(kind,x): p.evaluate("([k,x])=>{let kept=false;for(const e of __vd.enemies){if(!kept&&e.kind===k&&Math.abs(e.hx/32-x)<2){kept=true;continue}e.hp=0;e.img.destroy();e.lens?.destroy()}}",[kind,x])
    # Climbers that see nobody crawl for 25 seconds on every floor that has them
    for f in ['f2','f3','f5','f7','f8']:
        at(f); r=p.evaluate("""()=>{const s=__vd,out=[];s.clearPath=()=>false;const list=s.enemies.filter(e=>e.kind==='s');for(const e of list){const k={at:[Math.round(e.hx/32),Math.round(e.hy/32)],inside:0,loose:0,walk:0};const surf=new Set();
          for(let i=0;i<900;i++){s.x=e.x;s.y=e.y-500;s.vx=s.vy=0;s.inv=9;s.dashT=0;const ox=e.x,oy=e.y;s.update(performance.now(),1000/60);k.walk+=Math.hypot(e.x-ox,e.y-oy);surf.add(e.gx+','+e.gy);if(s.hits(e.x+1,e.y+1,e.w-2,e.h-2))k.inside++;if(e.state==='patrol'&&!s.hits(e.x+e.gx*6,e.y+e.gy*6,e.w,e.h))k.loose++}
          k.surf=[...surf].join(' ');k.walk=Math.round(k.walk);out.push(k)}return out}"""); print(f,json.dumps(r)); assert all(k['inside']==0 and k['loose']<9 and k['walk']>500 for k in r),f
    # In a trial room every newcomer hunts, hurts and can be beaten
    for kind in 'swiu':
        at('t3',19,16); p.evaluate("""k=>{const s=__vd;s.trial.done=true;s.spawn=0;window.__k=k}""",kind)
        p.evaluate("""async k=>{const src=performance.getEntriesByType('resource').map(r=>r.name).find(n=>n.includes('/src/game/foes.ts'));const m=await import(src);m.spawnFoe(__vd,k,23.5*32,(k==='w'||k==='s'?7:16.9)*32+0,true)}""",kind)
        r=p.evaluate(SIM,[kind,600,False]); print(kind,json.dumps(r)); assert (r['inside']<3 or kind=='w') and r['hurt']>0,kind  # wave fliers may drift through decks
        won=p.evaluate("""()=>{const s=__vd,e=window.__e;for(let i=0;i<60*40&&e.hp;i++){s.inv=9;s.face=Math.sign(e.x-s.x)||1;if(!s.pingCd&&Math.hypot(e.x-s.x,e.y-s.y)<75){s.pingCd=.32;s.doPing()}s.update(performance.now(),1000/60)}return e.hp===0}"""); assert won,kind
    # Live pictures and frame rate
    for name,f,x,y in [('f1','f1',80,16),('f2','f2',45,16),('f3','f3',30,31),('f5','f5',36,43),('f7','f7',62,36),('lobby','lobby',12,16)]:
        at(f,x,y); p.evaluate('void __vd.game.loop.wake()'); p.evaluate("()=>{window.__f=0;__vd.events.on('postupdate',()=>window.__f++);window.__t=performance.now();setInterval(()=>__vd.inv=5,50)}"); p.wait_for_timeout(2300); print(name,'fps',round(p.evaluate('__f/(performance.now()-__t)*1000'))); p.screenshot(path=f'tmp/a-{name}.png')
    print('errors',errs[:3]); assert not errs; print('all ok'); b.close()
