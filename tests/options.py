"""Aiming, key binding, workshop tiers, manager mode, and faults that sleep or patrol. Screenshots go to tmp/."""
import json,os
from playwright.sync_api import sync_playwright
url=os.getenv('GAME_URL','http://localhost:5215/'); errs=[]
SAVE="JSON.parse(localStorage['vlan-depths-v1'])"
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chromium',args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist'])
    p=b.new_page(viewport={'width':1024,'height':576}); p.set_default_timeout(6000); p.on('pageerror',lambda e:errs.append(str(e)))
    def at(f,x=3,y=None,sleep=True):
        p.goto(f'{url}?floor={f}&x={x}'+(f'&y={y}' if y else ''),wait_until='domcontentloaded'); p.wait_for_function('window.__vd && __vd.ground && !__vd.dead')
        if sleep: p.evaluate('void __vd.game.loop.sleep()')
    def sim(keys,n=1): p.evaluate("""([keys,n])=>{for(const code of keys)window.dispatchEvent(new KeyboardEvent('keydown',{code}));
        for(let i=0;i<n;i++){__vd.inv=9;__vd.update(performance.now(),1000/60)} for(const code of keys)window.dispatchEvent(new KeyboardEvent('keyup',{code}))}""",[keys,n])
    menu=lambda name: p.get_by_role('button',name=name,exact=True).click()
    # The blade: forward, upward and downward
    way=lambda: p.evaluate('[__vd.sword.way,__vd.sword.show>0]')
    at('lobby',12); assert not way()[1]; sim(['KeyJ']); assert way()==['side',True],way(); sim([],40); assert not way()[1]
    y=p.evaluate('__vd.y'); sim(['ArrowUp','KeyJ'],2); assert way()==['up',True] and p.evaluate('__vd.y')==y; sim([],40)
    sim(['Space'],12); sim(['ArrowDown','KeyJ'],2); assert way()==['down',True],way(); sim([],60)
    p.evaluate('void(__vd.energy=3)'); sim(['KeyL'],2); sim([],1); assert p.evaluate('__vd.energy')<1,'the light did not burst'
    print('blade directions, light burst, no jump on the up arrow: ok')
    # Bind: light on F, then give the blade the jump key and see the swap
    at('lobby',12,sleep=False); p.keyboard.press('Escape'); menu('הגדרות'); menu('שינוי מקשים'); p.screenshot(path='tmp/o-keys.png')
    p.locator('[data-bind=focus0]').click(); p.keyboard.press('f'); assert p.locator('[data-bind=focus0]').inner_text()=='F'
    p.locator('[data-bind=focus0]').click(); p.keyboard.press('F5'); assert p.locator('[data-bind=focus0]').inner_text()=='F'
    p.locator('[data-bind=ping0]').click(); p.keyboard.press('Space'); assert p.locator('[data-bind=ping0]').inner_text()=='רווח' and p.locator('[data-bind=jump0]').inner_text()=='J'
    at('lobby',12); e='__vd.energy'; p.evaluate('void(__vd.energy=3)'); sim(['KeyL'],2); sim([],1); assert p.evaluate(e)==3; sim(['KeyF'],2); sim([],1); assert p.evaluate(e)<1
    sim(['KeyJ'],3); assert p.evaluate('!__vd.ground'); print('rebind, reserved key, swap, reload: ok')
    p.evaluate('void __vd.game.loop.wake()'); p.keyboard.press('Escape'); menu('הגדרות'); menu('שינוי מקשים'); menu('איפוס לברירת המחדל'); assert p.locator('[data-bind=ping0]').inner_text()=='J'
    # Manager mode
    at('f3',3,sleep=False); p.keyboard.press('Escape'); menu('הגדרות'); menu('מצב מנהל')
    p.locator('.admincode').fill('0000'); p.keyboard.press('Enter'); assert not p.evaluate(SAVE+'.settings.admin')
    p.locator('.admincode').fill('1234'); p.keyboard.press('Enter'); assert p.evaluate(SAVE+'.settings.admin'); p.screenshot(path='tmp/o-admin.png')
    p.keyboard.press('Escape'); p.wait_for_function('!__vd.overlay'); assert 'מנהל' in p.locator('#where').inner_text()
    blocked="(f=>{const s=__vd;for(let y=0;y<s.fl.rows.length;y++){const x=s.fl.rows[y].indexOf('|');if(x>=0)return s.isSolid(x,y)}return null})()"
    assert p.evaluate(blocked)==False
    p.keyboard.press('Escape'); menu('מסילת נסיעה מהירה'); assert p.locator('.panel .mbtn').count()==10,p.locator('.panel .mbtn').count(); p.keyboard.press('Escape')
    at('f1',101,16); assert p.evaluate('__vd.gateOpen')
    at('f2',11); assert p.evaluate('__vd.vlan')==1; sim(['KeyE']); assert p.evaluate('__vd.vlan')==10 and p.locator('#console').is_hidden()
    p.evaluate('()=>{for(let i=0;i<15000;i++)__vd.stepTimer(50)}'); assert not p.evaluate('__vd.dead')
    assert p.evaluate(SAVE+'.lessons.l31')is None
    p.evaluate('void __vd.game.loop.wake()'); p.keyboard.press('Escape'); menu('הגדרות'); menu('מצב מנהל · פועל'); menu('כיבוי מצב מנהל'); p.keyboard.press('Escape'); assert not p.evaluate(SAVE+'.abilities.paint')
    at('f1',101,16); assert not p.evaluate('__vd.gateOpen'); print('manager mode on and off: ok')
    # Workshop: every tier can be bought and does something harmless
    p.evaluate("()=>{const s="+SAVE+";s.coins=99999;localStorage['vlan-depths-v1']=JSON.stringify(s)}")
    at('lobby',26); sim(['KeyE']); p.screenshot(path='tmp/o-shop.png'); n=0
    free='.ware button:not(:disabled):not([data-item=magnet])'
    while p.locator(free).count(): p.locator(free).first.click(); n+=1; assert n<60
    print('tiers',n,'total',99999-p.evaluate(SAVE+'.coins')); p.screenshot(path='tmp/o-shop2.png'); p.keyboard.press('Escape')
    at('f1',5); assert p.evaluate('__vd.energy')==3; sim(['KeyJ']); assert way()[1]
    # Flat floor: asleep, then woken by walking up, or by a broadcast
    p.evaluate('localStorage.clear()'); at('f1',3); A="__vd.enemies.filter(e=>e.awake).length"; print('awake at start',p.evaluate(A),'of',p.evaluate('__vd.enemies.length'))
    f='__vd.enemies.find(e=>Math.floor(e.hx/32)===12).awake'; sim([],5); assert not p.evaluate(f); sim(['KeyD'],40); assert p.evaluate(f); print('wakes when near: ok')
    at('f1',3); sim(['KeyJ']); assert p.evaluate(f) and 'ההנפה העירה' in p.locator('#toast').inner_text()
    # Every crab moves while nobody is seen
    for fl in ['f2','f4','f5','f6','f7','f8']:
        at(fl); r=p.evaluate("""()=>{const s=__vd,out=[];for(const e of s.enemies.filter(e=>e.kind==='h')){let a=1e9,z=-1e9;for(let i=0;i<400;i++){s.x=e.x;s.y=e.y-400;s.inv=9;const clear=s.clearPath;s.clearPath=()=>false;
          s.stepOne?.();window.__step(s);s.clearPath=clear;a=Math.min(a,e.x);z=Math.max(z,e.x)}out.push([Math.round(e.hx/32),Math.round(z-a)])}return out}""") if p.evaluate("""async()=>{const src=performance.getEntriesByType('resource').map(r=>r.name).find(n=>n.includes('/src/game/foes.ts'));if(!src)return false;const m=await import(src);window.__step=s=>m.stepFoes(s,1/60);return true}""") else 'built site'
        print(fl,'crab [tile, px walked]',r)
    # Phone
    m=b.new_context(viewport={'width':740,'height':360},has_touch=True,is_mobile=True).new_page(); m.on('pageerror',lambda e:errs.append(str(e))); m.goto(url+'?floor=f1'); m.wait_for_function('window.__vd&&__vd.ground'); m.wait_for_timeout(800)
    m.evaluate("document.querySelector('[data-k=\"up ping\"]').dispatchEvent(new PointerEvent('pointerdown'))"); m.wait_for_timeout(120); assert m.evaluate('__vd.sword.way')=='up'; m.screenshot(path='tmp/o-phone.png')
    assert not errs,errs; print('all ok'); b.close()
