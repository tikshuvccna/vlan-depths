"""Every guardian: doors, every attack in every phase, blade hits, shield colours, knock-down, phases, death, reward.
The courier is shielded: tests/fighter.py plays mortal fights. Usage: python tests/bosses.py [f1 f3 ...]"""
import json,os,sys
from playwright.sync_api import sync_playwright
url=os.getenv('GAME_URL','http://localhost:5215/'); errs=[]
save={'v':1,'vlan':1,'coins':0,'hp':5,'maxHp':5,'abilities':{'paint':True,'wings':True},'lessons':{f'l{n}':{'quiz':True,'medal':1} for n in range(30,36)},'seenTips':{'first':True,'f1':True},'rooms':{'sword:paid':True},'settings':{'calm':False,'music':False,'sfx':False,'touch':False}}
AT={'f1':(153,16),'f2':(115,16),'f3':(148,19),'f4':(150,16),'f5':(150,43),'f6':(150,15),'f7':(160,12)}
RUN="""([fn,limit])=>{const s=__vd,b=s.boss,F=eval(fn);let n=0;while(n++<limit&&!F(s,b,n)){s.inv=9;s.update(performance.now(),1000/60);
  if(!b.dead)for(const a of b.all){if(!isFinite(a.x+a.y)||a.x<b.left||a.x>b.right||a.y>b.deck+5||a.y<b.deck-460)throw Error('left the arena '+a.move+' '+a.x+' '+a.y)}}return n<limit}"""
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chromium',args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist'])
    c=b.new_context(viewport={'width':1280,'height':720}); c.add_init_script("if(!localStorage['vlan-depths-v1'])localStorage['vlan-depths-v1']="+json.dumps(json.dumps(save)))
    p=c.new_page(); p.set_default_timeout(15000); p.on('pageerror',lambda e:errs.append(str(e))); p.route('https://fonts.googleapis.com/**',lambda r:r.abort())
    run=lambda fn,limit=900: p.evaluate(RUN,[fn,limit])
    for f in sys.argv[1:] or list(AT):
        x,y=AT[f]; p.goto(f'{url}?floor={f}&x={x}&y={y}',wait_until='domcontentloaded'); p.wait_for_function('window.__vd && __vd.ground && __vd.boss'); p.evaluate('void __vd.game.loop.sleep()')
        assert not p.evaluate('__vd.boss.active')
        assert p.evaluate("(()=>{const s=__vd;s.x=s.boss.left+80;return 1})()") and run('(s,b)=>b.state==="fight"',400),f+' never starts'
        lock="(()=>{const b=__vd.boss;return [__vd.isSolid(b.room.lock,b.room.deck-1),__vd.isSolid(b.room.end+1,b.room.deck-1)]})()"; assert p.evaluate(lock)==[True,True]
        out={}
        for phase in range(p.evaluate('__vd.boss.phases')):
            # Each attack alone, with the courier walking left and right
            moves=p.evaluate("ph=>__vd.boss.kit.moves[ph]",phase); 
            for m in moves:
                r=p.evaluate("""m=>{const s=__vd,b=s.boss,a=b.all[0];for(const o of b.all){o.move=null;o.wait=99}s.enemies.forEach(e=>{if(e.hp&&e.wave){e.hp=0;e.img.destroy()}});b.clear();let hot=0,hurt=0,n=0;s.x=b.left+260;const h=s.hurt;s.hurt=()=>{hurt++};b.begin(a,m)
                  while(a.move&&n++<900){s.inv=9;s.x=Math.max(b.left+30,Math.min(b.right-60,s.x+Math.sin(n/40)*3));s.update(performance.now(),1000/60);if(!isFinite(a.x+a.y)||a.x<b.left||a.x>b.right)throw Error('out '+m)}
                  for(let i=0;i<50;i++){a.wait=99;s.update(performance.now(),1000/60)} s.hurt=h;return [+(n/60).toFixed(1),hurt,b.all.length]}""",m)
                assert r[0]<9,(f,m,r); out[f'{m}{phase+1}']=r[:2]
            if p.evaluate('__vd.boss.shield'):
                r=p.evaluate("()=>{const s=__vd,b=s.boss,h=b.hp;s.vlan=99;b.strike({x:b.x-20,y:b.y-20,w:40,h:40},null,99,1);const same=b.hp===h;s.vlan=b.vlan;return same}"); assert r,'wrong colour hurt it'
            stun=p.evaluate("""()=>{const s=__vd,b=s.boss,ph=b.phase;let stun=0,n=0;for(const o of b.all){o.wait=99;o.move=null}
              while(b.phase===ph&&b.state!=='dying'&&n++<1500){const a=b.all[0];if(b.state==='fight'||b.state==='stagger'){if(b.state==='stagger')stun=1;a.gone=false;a.alpha=1;b.strike({x:a.x-20,y:a.y-20,w:40,h:40},null,b.vlan,1)}for(const o of b.all)if(!o.move)o.wait=9;s.inv=9;s.stop=0;s.update(performance.now(),1000/60)}return stun}"""); assert stun,(f,'never knocked down')
            assert run('(s,b)=>b.state==="fight"||b.dead',500)
        end=p.evaluate('[__vd.boss.dead,__vd.gateIsOpen(),__vd.slow,__vd.boss.state,__vd.boss.hp,__vd.boss.phase]'); assert end[:3]==[True,True,1],end; assert p.evaluate(lock)[0]==False
        k=p.evaluate("JSON.parse(localStorage['vlan-depths-v1'])"); assert k['coins']>50
        print(f,'ok',json.dumps(out),flush=True)
    assert not errs,errs; print('all ok'); b.close()
