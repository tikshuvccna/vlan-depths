"""Keyboard and scene regression checks. Run with Vite running and Python Playwright installed."""
from playwright.sync_api import sync_playwright
import os
url = os.getenv('GAME_URL', 'http://localhost:5215/')
errors = []

def scene(floor, x, foes=False):
    p.goto(f'{url}?floor={floor}&cheat&x={x}', wait_until='domcontentloaded')
    p.wait_for_function('window.__vd && __vd.ground')
    p.evaluate("""()=>{
      __vd.game.loop.sleep()
      window.god=true
      window.sim=(keys,n,ms=1000/60)=>{
        for(const key of Array.from(keys))window.dispatchEvent(new KeyboardEvent('keydown',{key}))
        for(let i=0;i<n;i++){if(window.god)__vd.inv=9;__vd.update(performance.now(),ms)}
        for(const key of Array.from(keys))window.dispatchEvent(new KeyboardEvent('keyup',{key}))
        const s=__vd
        return [+((s.x+11)/32).toFixed(2),+((s.y+30)/32).toFixed(2),s.boss?.hp,s.dead]
      }
    }""")
    if not foes: p.evaluate(CLEAR)

CLEAR='()=>{for(const e of __vd.enemies)if(e.hp){e.hp=0;e.img.destroy();e.lens?.destroy()}}'
def sim(keys='', n=1, ms=1000/60):
    result=p.evaluate('args=>sim(...args)',[keys,n,ms])
    assert not result[3],result
    return result

def socket(vlan):
    sim('e')
    assert p.is_visible('#console')
    for cmd in ['switchport mode access',f'switchport access vlan {vlan}']:
        p.locator('.cchips button').get_by_text(cmd, exact=True).click(timeout=1500)
    p.wait_for_selector('#console',state='hidden',timeout=2000)
    assert p.evaluate('__vd.vlan')==vlan

def star():
    'Jump and swing upward, then land.'
    sim('wj ',34)
    return sim('',34)

def jump(frames, height):
    sim('d j',frames)
    pos=sim('j',48-frames)
    print('jump',pos)
    assert pos[1]==height,pos

with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chromium',args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist'] if os.name=='nt' else ['--enable-unsafe-swiftshader'])
    p=b.new_page(viewport={'width':1024,'height':576},ignore_https_errors=True)
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.route('https://fonts.googleapis.com/**',lambda r:r.abort())
    p.goto(url)
    p.locator('.title .big').click()
    p.wait_for_function("window.__vd && __vd.fl.id==='lobby'")
    p.locator('#bPause').click()
    p.wait_for_selector('.panel:not(.title)')
    p.keyboard.press('Escape')
    p.wait_for_function('!__vd.overlay')
    p.keyboard.press('m')
    p.wait_for_selector('.mapcv')
    p.keyboard.press('Escape')
    p.wait_for_function('!__vd.overlay')
    print('title, pause, map ok')
    for ms in [1000/30,1000/60,1000/120]:
        scene('lobby',5)
        x=sim()[0]
        distance=sim('k',round(170/ms),ms)[0]-x
        assert 3.5<distance<4.1,distance
        sim('',18)
        assert sim(' ',round(350/ms),ms)[1]<13.25
        assert sim('',round(700/ms),ms)[1]==17
        print('dash, jump and landing',ms,distance)
    scene('lobby',27)
    jump(29,14)
    jump(28,12)
    jump(28,10)
    assert p.evaluate('__vd.airJump')
    sim(' ',20)
    assert sim(' ',15)[1]<4
    print('wings ok')
    scene('f1',5,True)
    assert p.evaluate('!__vd.enemies.find(e=>e.kind==="e").awake')
    sim('j')
    print('ping',p.evaluate('__vd.enemies.map(e=>[e.hp,e.awake])'))
    assert p.evaluate('__vd.enemies.some(e=>e.awake || !e.hp)')
    p.evaluate('localStorage.clear()')
    scene('f2',59)
    jump(28,14)
    jump(28,12)
    jump(29,10)
    assert sim('dj',61)[0]>78
    print('vault without wings ok')
    scene('f2',89)
    jump(28,15)
    jump(36,13)
    sim('d j',36)
    pos=sim('j',22)
    print('spikes',pos)
    assert pos[1]==15
    assert sim('d j',38)[0]>106
    scene('f2',118)
    assert p.evaluate('__vd.isSolid(22,16)')
    socket(10)
    assert not p.evaluate('__vd.isSolid(22,16)')
    p.evaluate('()=>{__vd.x=__vd.boss.left+90}')
    # The colour of the shield changes with the phase; tests/bosses.py checks the fight itself
    seen=p.evaluate("""()=>{const s=__vd,b=s.boss,seen=[];for(let n=0;n<6000&&!b.dead;n++){s.inv=9;if(!seen.includes(b.vlan))seen.push(b.vlan);s.vlan=b.vlan;if(b.state!=='dying'&&n%6===0)b.strike({x:b.x-20,y:b.y-20,w:40,h:40},null,s.vlan,1);s.update(performance.now(),1000/60)}return b.dead&&seen}""")
    assert seen==[10,20,30],seen
    sim('',5)
    assert p.evaluate('__vd.gateOpen && __vd.boss.dead')
    p.evaluate("()=>{const x=__vd.fl.rows.map((r,y)=>[r.indexOf('X'),y]).find(a=>a[0]>0);__vd.x=x[0]*32+5;__vd.y=x[1]*32+2}")
    sim('',20)
    p.evaluate('void __vd.game.loop.wake()')
    p.keyboard.press('e')
    p.wait_for_function("__vd.fl.id==='f3' && __vd.ground && !__vd.dead",timeout=4500)
    assert p.evaluate("__vd.isSolid(12,5) && Math.abs(__vd.x/32-3)<1")
    print('chapter 2 exit into rail shaft ok')
    p.evaluate("localStorage.clear()")
    p.goto(url+'?floor=lobby&x=47')
    p.wait_for_function("window.__vd && __vd.ground")
    p.keyboard.press('e')
    p.wait_for_function("__vd.fl.id==='f1' && __vd.ground && !__vd.dead",timeout=4000)
    assert p.evaluate('!__vd.gateOpen')
    p.keyboard.press('e')
    p.wait_for_function("__vd.fl.id==='lobby' && !__vd.dead",timeout=4000)
    p.goto(url+'?floor=f1&x=100')
    p.wait_for_function("window.__vd && __vd.ground")
    p.keyboard.press('e')
    p.wait_for_selector('.lesson .back',timeout=2500)
    p.locator('.lesson .back').click()
    p.wait_for_function('!__vd.overlay')
    print('round trip and lesson ok')
    scene('f2',11)
    socket(10)
    assert p.evaluate("__vd.hero.scene.textures.exists('v10courier0')")
    pos=sim('d',100)
    assert pos[0]>22,pos
    print('colour door ok')
    scene('f2',66)
    socket(30)
    sim('d',52)
    assert p.evaluate("__vd.things.some(t=>t.ch==='K' && t.got)")
    p.goto(url)
    p.locator('.title .big').click()
    p.wait_for_function('window.__vd && __vd.ground')
    assert p.evaluate("__vd.vlan===30 && !__vd.things.some(t=>t.ch==='K')")
    print('power save and reload ok')
    print('boss and gate ok')
    # A fresh save, with the lesson hook only. No wings or purchased powers.
    p.evaluate("localStorage.clear()")
    scene('lobby',26)
    sim('e')
    assert p.locator('[data-item=power]').is_disabled()
    p.keyboard.press('Escape')
    for floor, x in [('f1',63),('f2',29)]:
        scene(floor,x)
        star()
        assert p.evaluate('__vd.explore.portals[0].visible')
    scene('lobby',9)
    assert p.evaluate('__vd.explore.portals.every(i=>!i.visible)')
    star()
    assert p.evaluate('__vd.explore.portals.every(i=>i.visible)')
    p.evaluate('void __vd.game.loop.wake()')
    p.keyboard.press('e')
    p.wait_for_function('__vd.fl.id==="spire" && __vd.ground && !__vd.dead',timeout=3500)
    p.wait_for_timeout(650)
    p.keyboard.press('e')
    p.wait_for_function('__vd.fl.id==="lobby" && __vd.ground && !__vd.dead',timeout=3500)
    assert p.evaluate('Math.abs(__vd.x/32-9)<1')
    print("passage return ok")
    scene('spire',11)
    sim('a ',16)
    assert sim(' ',21)[0]>14
    assert sim(' ',21)[0]<12
    sim('d ',31)
    sim('',25)
    assert p.evaluate('__vd.y===7*32-30')
    sim('d',16);sim('',12)
    sim('d ',36)
    assert sim('',24)[1]==9
    jump(43,7)
    assert p.evaluate('__vd.things.some(t=>t.ch==="R"&&t.got)')
    scene('echo',6)
    star()
    assert not p.evaluate('__vd.gateOpen')
    scene('echo',16)
    star()
    assert not p.evaluate('__vd.explore.complete')
    assert not p.evaluate("JSON.parse(localStorage['vlan-depths-v1']).rooms['star:echo:16']")
    scene('echo',24)
    sim('a j',25);sim('j',21)
    print('right',star())
    assert not p.evaluate('__vd.gateOpen')
    scene('echo',8)
    jump(26,14)
    jump(32,11)
    print('shot',star())
    assert p.evaluate('__vd.gateOpen')
    print('echo ok')
    scene('prism',7)
    star()
    assert not p.evaluate("JSON.parse(localStorage['vlan-depths-v1']).rooms['star:prism:7']")
    for x,id,target in [(4,10,7),(10,20,15),(20,30,24)]:
        scene('prism',x)
        socket(id)
        if id==20:jump(35,14)
        else:sim('d',round((target-x)*7.16));sim('',6)
        print('prism',id,star())
    assert p.evaluate('__vd.gateOpen')
    print('prism ok')
    scene('prism',30)
    sim()
    scene('echo',27)
    jump(23,14)

    assert p.evaluate("__vd.shield && JSON.parse(localStorage['vlan-depths-v1']).rooms['memory:echo']")
    p.evaluate("window.god=false;__vd.inv=0;__vd.hurt()")
    assert not p.evaluate('__vd.shield')
    print('all three memories and shield ok')
    scene('lobby',26)
    sim('e')
    p.evaluate("()=>{const s=JSON.parse(localStorage['vlan-depths-v1']);s.coins=2000;localStorage['vlan-depths-v1']=JSON.stringify(s)}")
    scene('lobby',26)
    sim('e')
    before=p.evaluate("JSON.parse(localStorage['vlan-depths-v1']).coins")
    print('wallet',before)
    for item in ['range','power','heart']:
        button=p.locator('[data-item='+item+']')
        button.click(timeout=1800)
    assert p.evaluate("JSON.parse(localStorage['vlan-depths-v1']).coins") == before-690
    p.keyboard.press('Escape')
    scene('lobby',26)
    sim('e')
    assert p.locator('.ware:has([data-item=range]) i').inner_text()=='◆◇'
    assert p.evaluate("JSON.parse(localStorage['vlan-depths-v1']).maxHp===6")
    p.keyboard.press('Escape')
    print('shop purchases, single payment and reload ok')
    scene('echo',12,True)
    p.evaluate('void(__vd.energy=3)');sim('l',2);sim('',1)
    assert p.evaluate('__vd.pulse>0 && __vd.energy<3')
    sim('dj',60)
    assert p.evaluate('__vd.combo>=3')
    sim('',165)
    assert p.evaluate('__vd.combo===0')
    assert p.evaluate("JSON.parse(localStorage['vlan-depths-v1']).best.combo>=3")
    print('light burst, chain, record, timeout ok')
    assert not errors,errors
    b.close()