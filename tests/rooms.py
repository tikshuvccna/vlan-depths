"""Floor 1 beyond the lesson gate, then every hidden trial: star, portal, waves, chip, way back.
Waves are cleared by the script. tests/fighter.py plays the fights."""
import json,sys
from playwright.sync_api import sync_playwright
save={'v':1,'vlan':1,'coins':0,'hp':5,'maxHp':5,'abilities':{'paint':True},'lessons':{f'l{n}':{'quiz':True,'medal':1} for n in range(30,36)},'seenTips':{'first':True,'f1':True},'settings':{'calm':False,'music':False,'sfx':False,'touch':False}}
errs=[]
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chromium',args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist'])
    c=b.new_context(viewport={'width':960,'height':540}); c.add_init_script("if(!localStorage['vlan-depths-v1'])localStorage['vlan-depths-v1']="+json.dumps(json.dumps(save)))
    p=c.new_page(); p.set_default_timeout(9000); p.on('pageerror',lambda e:errs.append(str(e)))
    p.route('https://fonts.googleapis.com/**',lambda r:r.abort())
    def at(f,x,y):
        p.goto(f'http://localhost:5215/?floor={f}&x={x}&y={y}',wait_until='domcontentloaded'); p.wait_for_function('window.__vd && __vd.ground'); p.evaluate('void __vd.game.loop.sleep()')
    def sim(keys='',n=1,kill=True):
        return p.evaluate("""([keys,n,kill])=>{const s=__vd
          for(const key of keys)window.dispatchEvent(new KeyboardEvent('keydown',{key}))
          for(let i=0;i<n;i++){s.inv=9;if(kill)for(const e of s.enemies)if(e.hp){e.hp=0;e.img.destroy();e.lens?.destroy()};s.update(performance.now(),1000/60)}
          for(const key of keys)window.dispatchEvent(new KeyboardEvent('keyup',{key}))
          return [+((s.x+11)/32).toFixed(2),+((s.y+30)/32).toFixed(2)]}""",[keys,n,kill])
    def walk(x,jump=False):
        d=x-sim()[0]; sim(('d' if d>0 else 'a')+(' ' if jump else ''),round(abs(d)*32*60/268)); return sim('',45)
    # Floor 1: two gaps, a closed guardian gate, then the stairs
    at('f1',101,16)
    print(walk(118),walk(123.8,True),walk(131),walk(136.8,True),walk(153))
    assert p.evaluate('__vd.isSolid(181,10)')
    walk(160)
    for _ in range(200):
        p.evaluate("()=>{const b=__vd.boss;if(b.active&&b.state!=='dying'){b.strike({x:b.x-20,y:b.y-20,w:40,h:40},null,b.vlan,3)}}"); sim('',12)
        if p.evaluate('__vd.boss.dead'): break
    assert p.evaluate('__vd.boss.dead && !__vd.isSolid(181,10)'); assert walk(183.4)[1]==17
    p.evaluate('void __vd.game.loop.wake()'); p.keyboard.press('e'); p.wait_for_function("__vd.fl.id==='f2'&&__vd.ground&&!__vd.dead"); print('echo flood ok')
    for f,room,x,y in [('f3','t3',101,19),('f4','t4',124,7),('f5','t5',116,43),('f6','t6',104,15),('f7','t7',101,7)]:
        at(f,x,y); assert not p.evaluate("__vd.explore.portals[0].visible")
        (sim('wj ',34),sim('',34)); assert p.evaluate("__vd.explore.portals[0].visible"),f
        p.evaluate('void __vd.game.loop.wake()'); p.keyboard.press('e'); p.wait_for_function(f"__vd.fl.id==='{room}'&&__vd.ground&&!__vd.dead"); p.evaluate('void __vd.game.loop.sleep()')
        assert not p.evaluate("__vd.things.find(t=>t.ch==='G').img.visible")
        walk(8)
        for _ in range(40):
            sim('',60)
            if p.evaluate('__vd.trial.done'): break
        assert p.evaluate('__vd.trial.done'); 
        for tx in (13,19.5):
            if room=='t5' : walk(tx+2 if tx==13 else tx,True)
            else: walk(tx)
        assert p.evaluate("JSON.parse(localStorage['vlan-depths-v1']).abilities[__vd.fl.trial.chip]"),room
        for tx in (12,2.5): walk(tx,room=='t5')
        p.evaluate('void __vd.game.loop.wake()'); p.keyboard.press('e'); p.wait_for_function(f"__vd.fl.id==='{f}'&&__vd.ground&&!__vd.dead"); print(room,'ok',flush=True)
    at('f8',11,29); (sim('wj ',34),sim('',34)); p.evaluate("__vd.vlan=10"); (sim('wj ',34),sim('',34)); assert p.evaluate("__vd.explore.portals[0].visible")
    # The phoenix chip stands up once, then the courier sleeps
    at('f1',101,16)
    r=p.evaluate("()=>{const s=__vd;for(let i=0;i<5;i++){s.inv=0;s.hurt()} const a=s.dead;for(let i=0;i<2;i++){s.inv=0;s.hurt()} return [a,s.risen,s.dead]}"); print('phoenix',r); assert r==[False,True,True]
    if len(sys.argv)>1:
        at('f1',101,16); p.evaluate('void __vd.game.loop.wake()'); p.keyboard.press('Escape'); p.wait_for_selector('.panel')
        for name,file in [('אלבום התקלות','album'),('יומן החקירה','journal')]:
            p.get_by_text(name,exact=True).click(); p.wait_for_timeout(500); p.screenshot(path=f'tmp/{file}.png'); p.get_by_text('חזרה',exact=True).last.click()
    assert not errs,errs; print('all ok'); b.close()
