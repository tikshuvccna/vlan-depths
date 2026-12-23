"""Traverse chapters 1-8 with browser key events and the real physics loop.
The courier is shielded here: this checks that every route can be walked, not how hard the fights are.
Set CHAPTER to start later and LAST to stop early, so chapters can run side by side."""
import os
import re
from pathlib import Path
from playwright.sync_api import sync_playwright

url = os.getenv('GAME_URL', 'http://localhost:5215/')
bank = (Path(__file__).parents[1]/'src/learn/bank.ts').read_text(encoding='utf8')
answers = list(map(int,re.findall(r'correct["\']?\s*:\s*(\d+)',bank)))
assert len(answers)==40
errors=[]

def pos(keys='', n=1):
    result=p.evaluate("""([keys,n])=>{
      // Ordinary faults are cleared: stomping one would bounce the courier off the route.
      for (const e of __vd.enemies) if (e.hp && !e.wave) { e.hp=0; e.img.destroy(); e.lens?.destroy() }
      for (const key of keys) window.dispatchEvent(new KeyboardEvent('keydown',{key}))
      for(let i=0;i<n;i++) { __vd.inv=9; __vd.update(performance.now(),1000/60) }
      for (const key of keys) window.dispatchEvent(new KeyboardEvent('keyup',{key}))
      const s=__vd
      return [+((s.x+11)/32).toFixed(2),+((s.y+30)/32).toFixed(2),s.boss?.hp,s.dead]
    }""",[keys,n])
    assert not result[3],result
    return result

def walk(x, y, jump=False, attack='jwl'):
    dx=x-pos()[0]
    keys=('a' if dx<0 else 'd')+attack+(' ' if jump else '')
    n=round(abs(dx)*32*60/268)
    pos(keys,n)
    at=pos(attack,max(28,(76 if jump else 30)-n))
    if at[1]!=y: at=pos(attack,32)
    if at[1]==y and .65<abs(x-at[0])<6:
        pos(('d' if x>at[0] else 'a')+attack,round(abs(x-at[0])*32*60/268))
        at=pos(attack,12)
    print('move',x,y,at)
    assert abs(x-at[0])<.84 and at[1]==y, at

def jump(x,y):
    try: walk(x,y,True)
    except AssertionError:
        pos('jwl',32)
        walk(x,y,True)

def wall(y):
    pos('a ',16)
    pos(' ',21)
    pos(' ',21)
    pos('d ',31)
    at=pos('',25)
    print('wall',at)
    assert at[1]==y

def console(commands):
    pos('e')
    for cmd in commands:
        p.locator('.cchips button').get_by_text(cmd,exact=True).click()
    p.wait_for_selector('#console',state='hidden')

def socket(v):
    if p.evaluate('__vd.vlan')!=v:
        console(['switchport mode access',f'switchport access vlan {v}'])
    assert p.evaluate('__vd.vlan')==v

def repair():
    console(['shutdown','no shutdown'])

def ride(y):
    pos('e')
    at=pos('jl',94)
    print('ride',at)
    assert at[1]==y

def lesson(i):
    walk(9.5,pos()[1])
    assert p.evaluate('__vd.isSolid(12,5)')
    pos('e')
    checks=[[1,0,2],[1,0,2],[1,2,0],[0,1,2],[1,0,2]]
    p.evaluate("""answers=>{
      const click=(s,i=0)=>document.querySelectorAll('.lesson '+s)[i].click()
      for(const idx of answers){
        click('.opt',idx)
        click('.checkbox .slot.big')
      }
      click('.kbody > .slot.big')
      for(let level=0;level<3;level++){
        click('.glevel',level)
        for(let n=0;n<8;n++){
          document.querySelectorAll('.labControl:not(:disabled)').forEach(b=>b.click())
          click('.gamehost .slot.big')
          if(!document.querySelector('.labControl:not(:disabled)'))break
        }
        click('.gamehost .slot.big')
      }
      if(document.querySelectorAll('.glevel.done').length!==3)throw Error('lab')
      click('.kbody > .slot.big')
    }""",checks[i]+answers[8*i:8*i+8])
    assert not p.evaluate('__vd.isSolid(12,5)')
    print('lesson',i+31,'all medals')

def wait_room(floor):
    p.wait_for_function('f=>window.__vd && __vd.fl.id===f && __vd.ground && !__vd.dead',arg=floor)
    p.evaluate('void __vd.game.loop.sleep()')
    print(floor,pos())

def until(js, keys='', limit=900):
    for _ in range(limit//4):
        if p.evaluate(js): return
        pos(keys,4)
    raise AssertionError(js)
CAR='''(i)=>{const m=__vd.machines.list.filter(m=>m.kind==='car')[i],v=__vd.machines.t/m.period%1,u=v<.5?v*2:2-v*2,q=Math.min(1,Math.max(0,(u-.12)/.76)),e=q*q*(3-2*q);return [m.a[0]+(m.b[0]-m.a[0])*e,m.a[1]+(m.b[1]-m.a[1])*e]}'''
def car(i, x, y):
    # Wait for the tram at the near stop, hop on, ride to the far stop, hop off.
    near=p.evaluate(f"__vd.machines.list.filter(m=>m.kind==='car')[{i}].a")
    far=p.evaluate(f"__vd.machines.list.filter(m=>m.kind==='car')[{i}].b")
    at_stop=lambda q:f"(()=>{{const c=({CAR})({i});return Math.hypot(c[0]-{q[0]},c[1]-{q[1]})<.02}})()"
    until(f"!({at_stop(near)})")
    until(at_stop(near))
    dx=near[0]+2-pos()[0]
    pos('d ',round(abs(dx)*32*60/268))
    until("__vd.machines.riding!==null",limit=80)
    until(at_stop(far))
    dx=x-pos()[0]
    pos('d ',round(abs(dx)*32*60/268))
    at=pos('',35)
    print('tram',i,at)
    assert at[1]==y,at
def hop(steps):
    # Radio decks: jump as soon as the next channel comes on.
    for x,y,ch in steps:
        if ch is not None: until(f"(()=>{{const q=((__vd.machines.t-{ch}*1.6)%4.8+4.8)%4.8;return q<.35}})()")
        dx=x-pos()[0]
        n=round(abs(dx)*32*60/268)
        pos('d ',n)
        at=pos('',max(4,56-n))
        print('deck',at)
        assert abs(at[1]-y)<.05,at

def press(xs):
    for x in xs:
        until("__vd.machines.list.filter(m=>m.kind==='press').every(m=>m.x!==%d||(__vd.machines.t/m.period+m.phase)%%1<.06)"%x,limit=1400)
        walk(x+4.5,44,attack='')

def arena(x,y,num):
    walk(x+1.5,y)
    pos('e')
    pos('',4)
    walk(x+4.5,y,attack='')
    for phase in range(3):
        if num==7:
            if phase: walk(x+4.5+9*phase,y,attack='')
            socket(10+10*phase)
        for _ in range(60):
            at=pos(' jwl' if num!=6 else 'wl',47)
            print('battle',num,at)
            if p.evaluate('__vd.boss.dead||__vd.boss.phase')!=phase: break
        assert p.evaluate('__vd.boss.dead||__vd.boss.phase')!=phase
    assert p.evaluate('__vd.gateOpen')
    walk(x+28.5,y,attack='')
    if num<7:
        p.evaluate('void __vd.game.loop.wake()')
        p.keyboard.press('e')
        wait_room('f'+str(num+1))

with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chromium',args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist'] if os.name=='nt' else ['--enable-unsafe-swiftshader'])
    p=b.new_page(viewport={'width':1024,'height':576},ignore_https_errors=True)
    p.set_default_timeout(5000)
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.route('https://fonts.googleapis.com/**',lambda r:r.abort())
    start=int(os.getenv('CHAPTER',3))
    last=int(os.getenv('LAST',8))
    p.goto(f'{url}?floor=f{start}&cheat',wait_until='domcontentloaded')
    wait_room('f'+str(start))
    if start<=3:
        lesson(0)
        walk(17.5,41)
        ride(24)
        walk(27.5,24)
        jump(31.8,21)
        jump(36.8,18)
        jump(41.8,17)
        walk(46.6,17)
        wall(7)
        walk(58.5,10)
        ride(27)
        walk(62.9,27)
        jump(67.8,25)
        jump(72.8,22)
        jump(77.8,20)
        walk(81,20)
        car(0,99.5,20)
        walk(105.5,20)
        car(1,114,10)
        walk(125.5,10)
        car(2,139.5,20)
        arena(147,20,3)
    if start<=4<=last:
        lesson(1)
        walk(17.5,32)
        socket(10)
        walk(21.7,32)
        jump(24.8,29)
        jump(29.5,26)
        ride(12)
        walk(44.5,12)
        walk(49,15)
        walk(54,18)
        walk(57.3,31)
        walk(56.5,31)
        socket(20)
        walk(64.5,31)
        ride(30)
        walk(77.6,30)
        wall(20)
        jump(84.5,18)
        jump(86.5,17)
        walk(89.5,17)
        socket(10)
        walk(98.8,17)
        jump(105,17)
        walk(108.5,17)
        socket(30)
        walk(116.5,17)
        ride(8)
        walk(130,8)
        walk(134.5,11)
        walk(138.5,14)
        jump(141.5,17)
        socket(20)
        walk(147,17)
        arena(149,17,4)
    if start<=5<=last:
        lesson(2)
        walk(18.5,12)
        repair()
        walk(28,15)
        walk(34,18)
        walk(40,21)
        walk(44,29)
        walk(48.5,29)
        repair()
        walk(59,33)
        walk(66,36)
        walk(68.4,44)
        walk(79.5,44)
        repair()
        walk(94.5,44)
        press([96,102,108])
        walk(119,44)
        press([121,127])
        walk(135.5,44)
        repair()
        arena(149,44,5)
    if start<=6<=last:
        lesson(3)
        walk(18.8,36)
        jump(22.9,33)
        jump(27.9,30)
        jump(32.9,27)
        jump(37.9,25)
        walk(45.5,25)
        jump(49.9,22)
        jump(54.9,19)
        jump(59.9,16)
        walk(63.8,16)
        jump(67.9,18)
        jump(72.9,20)
        jump(77.9,18)
        jump(81.8,16)
        walk(83,16)
        hop([(86.5,16,0),(91.5,15,1),(96.5,16,2),(101,16,None)])
        walk(109.5,16)
        hop([(113.5,14,0),(118.5,12,1),(123.5,10,2),(128,9,None)])
        walk(134.8,9)
        hop([(138.9,11,0),(142,16,None)])
        arena(149,16,6)
    if start<=7<=last:
        lesson(4)
        walk(17.5,53)
        pos(' ',65)
        walk(22.5,40)
        walk(30.4,40)
        jump(34.7,37)
        jump(39.7,34)
        jump(44.7,32)
        walk(50.5,32)
        pos(' ',56)
        walk(55.5,21)
        walk(64.6,21)
        wall(11)
        walk(73.5,11)
        jump(79,14)
        walk(84,16)
        jump(88.9,13)
        walk(91,13)
        pos('d ',26)
        pos(' ',50)
        at=pos('d ',30); at=pos('',40)
        print('wind',at); assert at[1]==8
        walk(107.3,8)
        car(0,126.5,13)
        socket(20)
        walk(136.8,13)
        pos('d ',26)
        pos(' ',45)
        at=pos('d ',44); at=pos('',40)
        print('wind',at); assert at[1]==13
        arena(159,13,7)
        pos('e')
        p.wait_for_selector('.ending')
        p.evaluate('void __vd.game.loop.wake()')
        p.locator('.ending .big').click()
        wait_room('f8')
    if last<8:
        assert not errors,errors
        b.close()
        raise SystemExit
    for v,x,y,star in [(10,7.5,30,11.5),(20,21.5,18,26.5),(30,43.5,10,48.5)]:
        if v==20:
            walk(16.5,30)
            pos(' ',61)
        if v==30:
            walk(29,18)
            jump(32.9,15)
            jump(37.9,12)
            jump(42.9,10)
        walk(x,y)
        socket(v)
        walk(star,y)
        pos('wl',42)
    assert p.evaluate('__vd.gateOpen')
    walk(58.5,10)
    pos('e')
    p.wait_for_selector('.ending')
    p.evaluate('void __vd.game.loop.wake()')
    p.locator('.ending .big').click()
    wait_room('lobby')
    assert not errors,errors
    print('bonus and return ok')
    if start<=7:
        p.evaluate('void __vd.game.loop.wake()')
        p.keyboard.press('Escape')
        p.get_by_text('מסילת נסיעה מהירה',exact=True).click()
        p.get_by_text('גג השחר',exact=True).click()
        wait_room('f7')
        assert p.evaluate('__vd.gateOpen && !__vd.boss')
        p.goto(url)
        p.locator('.title .big').click()
        wait_room('f7')
        assert p.evaluate('__vd.gateOpen && !__vd.boss')
        print('travel and reload ok')
    # Independent optional routes use chapter entry hooks with a fresh save.
    p.evaluate('localStorage.clear()')
    for stage,x,y,path in [
        (3,54,27,[(50.5,24),(45.5,21)]),
        (4,40,12,[(43.5,9),(48.9,6)]),
        (5,67,44,[(70.9,41),(75.8,38),(70.8,35),(75.8,32)]),
        (6,54,36,[(51.5,33),(46.5,30)]),
        (7,60,37,[(63.5,34),(58.5,31),(54.5,28)])
    ]:
        p.goto(f'{url}?floor=f{stage}&cheat&x={x}&y={y-1}',wait_until='domcontentloaded')
        wait_room('f'+str(stage))
        walk(x+.5,y)
        for dest,height in path:
            jump(dest,height)
        walk({3:45.5,4:49.5,5:76.5,6:46.5,7:54.5}[stage],path[-1][1])
        assert p.evaluate("__vd.things.some(t=>t.ch==='I' && t.got)")
    p.goto(url+'?floor=lobby&x=5',wait_until='domcontentloaded')
    wait_room('lobby')
    first=pos('k',11)
    second=pos('k',11)
    third=pos('k',11)
    print('twin dash',first,second,third)
    assert second[0]-first[0]>3.5 and third[0]-second[0]<1
    assert not errors,errors
    b.close()

