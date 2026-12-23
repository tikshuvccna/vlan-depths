"""A simple mortal player. It dodges, pings and shoots with a human-like reaction delay, and can lose.
Use it to compare difficulty between rooms, not as proof of how a student will feel.
Usage: python tests/fighter.py tries hearts [chips] room room ...   (rooms: f1..f7 boss, t3..t7, abyss)"""
import json,sys,os
from playwright.sync_api import sync_playwright
tries,hearts=int(sys.argv[1]),int(sys.argv[2]); rest=sys.argv[3:]
gear={'paint':True,'wings':True,'flare':True}
if rest[0]=='chips':
    rest=rest[1:]; gear.update(dict.fromkeys(['lance','mirror','thorns','twinping','capacitor','focus','bloom','fan','reach'],True))
save={'v':1,'vlan':10,'coins':0,'hp':hearts,'maxHp':hearts,'abilities':gear,'lessons':{f'l{n}':{'quiz':True,'medal':1} for n in range(30,36)},'seenTips':{'first':True,'f1':True,'f2':True},'settings':{'calm':bool(os.getenv('CALM')),'music':False,'sfx':False,'touch':False}}
BOT="""([limit,delay])=>{
  const s=__vd,key=(k,on)=>window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{key:k}))
  const down={}; const want=(k,on)=>{ if(!!down[k]!==!!on){down[k]=on;key(k,on)} }
  const start={hp:JSON.parse(localStorage['vlan-depths-v1']).maxHp}
  let seed=window.__seed=(window.__seed||7)*16807%2147483647; const rnd=()=>(seed=seed*16807%2147483647)/2147483647
  let t=0,think=0,plan={x:0,jump:false,dash:false},hits=0,last=null; const over=()=>s.dead||(s.boss?s.boss.dead:s.trial?.done)
  const orig=s.hurt.bind(s); let lost=0; s.hurt=(...a)=>{const i=s.inv;orig(...a);if(s.inv>i&&s.inv>1)lost++}
  s.faint=()=>{s.dead=true}
  while(t<limit&&!over()){
    if(think<=0){ think=delay*(.7+rnd()*.6)
      const cx=s.x+11,cy=s.y+15,b=s.boss?.active&&!s.boss.dead?s.boss:null
      let foes=s.enemies.filter(e=>e.hp&&(e.wave||s.fl.boss&&e.x>s.fl.boss.arena*32)).map(e=>({e,x:e.x+e.w/2,y:e.y+e.h/2})).sort((p,q)=>Math.hypot(p.x-cx,p.y-cy)-Math.hypot(q.x-cx,q.y-cy))
      const f=foes[0]; let tx=f?f.x:b?b.x:(s.fl.boss?(s.fl.boss.arena+12)*32:19*32), ty=f?f.y:b?b.y:cy
      let dir=0,jump=false,dash=false; const dx=tx-cx
      const danger=s.orbs.find(o=>o.vlan!==s.vlan&&Math.hypot(o.x-cx,o.y-cy)<95&&((cx-o.x)*o.vx+(cy-o.y)*o.vy)>0)
      const rush=foes.find(q=>(q.e.state==='rush'||q.e.state==='aim'&&q.e.timer<.2)&&Math.abs(q.x-cx)<150&&Math.abs(q.y-cy)<90)
      if(Math.abs(dx)>58) dir=Math.sign(dx); else if(Math.abs(dx)<30) dir=-Math.sign(dx)||1
      if(Math.abs(dx)<=70) s.face=Math.sign(dx)||1
      if(danger){ if(Math.abs(danger.vy)<60) jump=true; else dir=Math.sign(cx-danger.x)||1; if(rnd()<.35) dash=true }
      if(rush){ jump=true; if(rnd()<.45) dash=true }
      if(b){ const st=b.strikes?.find(k=>k.t<.85&&Math.abs(k.x-cx)<46); if(st) dir=Math.sign(cx-st.x)||1
        if(b.move==='dash'&&b.mt>.85&&Math.abs(b.x-cx)<230) jump=true
        if(b.move==='slam'&&b.mt<.9&&Math.abs(b.aimX-cx)<70) dir=Math.sign(cx-b.aimX)||1
        if(!f&&Math.abs(b.y-cy)>40&&Math.abs(dx)<90) jump=true }
      if(ty<cy-45&&Math.abs(dx)<110&&rnd()<.5) jump=true
      if(s.fl.boss?.shield&&b&&b.vlan!==s.vlan) s.vlan=b.vlan
      if(f&&f.e.lens) s.vlan=+f.e.kind*10
      plan={dir,jump,dash,up:ty<cy-30&&Math.abs(dx)<40||!!gearLance&&ty<cy-20,shoot:ty<cy-30&&Math.abs(dx)<40||!!gearLance&&ty<cy-20||Math.abs(dx)<250&&Math.abs(ty-cy)<30} }
    want('a',plan.dir<0);want('d',plan.dir>0);want('j',true);want('w',plan.up);want('l',plan.shoot)
    if(plan.jump&&!down[' ']&&(s.ground||s.vy>40)) want(' ',true); else if(s.vy>0) want(' ',false)
    want('k',plan.dash); plan.dash=false
    s.update(performance.now(),1000/60); t+=1/60; think-=1/60
  }
  for(const k of Object.keys(down)) want(k,false)
  window.__end=[+(s.x/32).toFixed(1),+(s.y/32).toFixed(1),s.boss?.active,s.enemies.filter(e=>e.hp&&(e.wave||s.fl.boss&&e.x>s.fl.boss.arena*32)).map(e=>[e.kind,+(e.x/32).toFixed(1),+(e.y/32).toFixed(1),e.state,e.hp,e.dir])]
  return {win:!s.dead&&over(),t:+t.toFixed(0),lost,wave:s.trial?.wave,boss:s.boss?.hp}
}"""
BOT=BOT.replace('gearLance',str('lance' in gear).lower())
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chromium',args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist'])
    c=b.new_context(viewport={'width':640,'height':360}); c.add_init_script("localStorage['vlan-depths-v1']="+json.dumps(json.dumps(save)))
    p=c.new_page(); p.set_default_timeout(20000); errs=[]; p.on('pageerror',lambda e:errs.append(str(e)))
    p.route('https://fonts.googleapis.com/**',lambda r:r.abort())
    for room in rest:
        out=[]
        for n in range(tries):
            q=f'floor={room}' if room[0] in 'ta' else None
            if not q:
                num=int(room[1]); o=[79,85,87,81,89]; w=[178,180,180,180,190]
                if num>2: x,y=w[num-3]-28,[19,16,43,15,12][num-3]
                else: x,y=(156,16) if num==1 else (116,16)
                q=f'floor={room}&x={x}&y={y}'
            else: q+='&x=6&y=16'
            p.goto('http://localhost:5215/?'+q,wait_until='domcontentloaded'); p.wait_for_function('window.__vd && __vd.ground')
            p.evaluate(f"void __vd.game.loop.sleep(); window.__seed={n*991+7}")
            out.append(p.evaluate(BOT,[80,.13]))
            if os.getenv('WHY') and out[-1]['t']>=79: print(room,json.dumps(p.evaluate('__end'))[:420])
        wins=sum(r['win'] for r in out)
        print(room,f'{wins}/{tries}','time',[r['t'] for r in out],'hits',[r['lost'] for r in out],'wave',[r.get('wave') for r in out],'boss left',[r.get('boss') for r in out],flush=True)
    print('errors',errs[:3]); b.close()
