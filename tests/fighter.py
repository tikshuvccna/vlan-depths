"""A simple mortal player with the sword. It dodges with a human-like reaction delay, heals in openings, and can lose.
Use it to compare difficulty between fights, not as proof of how a student will feel.
Usage: python tests/fighter.py tries hearts [chips] room room ...   (f1..f7 guardian, t3..t7 trial, abyss)   CALM=1 for the calm mode"""
import json,sys,os
from playwright.sync_api import sync_playwright
tries,hearts=int(sys.argv[1]),int(sys.argv[2]); rest=sys.argv[3:]
gear={'paint':True,'wings':True}
if rest[0]=='chips': rest=rest[1:]; gear.update(dict.fromkeys(['lance','capacitor','focus','reach','power','rapid','quick','range'],True))
save={'v':1,'vlan':10,'coins':0,'hp':hearts,'maxHp':hearts,'abilities':gear,'lessons':{f'l{n}':{'quiz':True,'medal':1} for n in range(30,36)},'rooms':{'sword:paid':True},'seenTips':{'first':True,'f1':True,'f2':True},'settings':{'calm':bool(os.getenv('CALM')),'music':False,'sfx':False,'touch':False}}
AT={'f1':(153,16),'f2':(115,16),'f3':(148,19),'f4':(150,16),'f5':(150,43),'f6':(150,15),'f7':(160,12)}
BOT="""([limit,delay,maxHp])=>{
  const s=__vd,key=(k,on)=>window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{key:k}))
  const down={},want=(k,on)=>{if(!!down[k]!==!!on){down[k]=!!on;key(k,!!on)}}
  let seed=window.__seed; const rnd=()=>(seed=seed*16807%2147483647)/2147483647
  let t=0,think=0,hold=0,hp=maxHp,healed=0,lost=0,pl={dir:0,jump:0,dash:0,up:0,down:0,cut:0,heal:0}; const by={}
  const over=()=>s.dead||(s.boss?s.boss.dead||s.boss.state==='dying':s.trial?.done), orig=s.hurt.bind(s)
  s.hurt=(n=1,...a)=>{const i=s.inv;if(i<=0&&s.dashT<=0&&!s.dead&&!s.ride){lost+=n;const m=s.boss?.all.map(a=>a.move).filter(Boolean).join('+')||'touch';by[m]=(by[m]||0)+n}orig(n,...a)}
  s.faint=()=>{s.dead=true}
  while(t<limit&&!over()){
    if(think<=0){ think=delay*(.7+rnd()*.6)
      const cx=s.x+11,cy=s.y+15,b=s.boss?.active?s.boss:null,left=b?b.left+20:64,right=b?b.right-20:s.fl.w*32-64
      const foes=s.enemies.filter(e=>e.hp&&(e.wave||s.trial)).map(e=>({x:e.x+e.w/2,y:e.y+e.h/2,w:e.w,h:e.h,e}))
      const bodies=b?b.all.filter(a=>!a.gone).map(a=>({x:a.x,y:a.y,w:b.kit.w,h:b.kit.h,a})):[]
      const all=[...foes,...bodies].sort((p,q)=>Math.hypot(p.x-cx,p.y-cy)-Math.hypot(q.x-cx,q.y-cy)),f=all[0]
      let dir=0,jump=0,dash=0,up=0,dn=0,cut=0,heal=0
      const gap=f?Math.abs(f.x-cx)-f.w/2:999,side=f?Math.sign(f.x-cx)||1:1,low=f?f.y+f.h/2>cy-30:true
      if(f){ if(gap>46)dir=side; else if(gap<16)dir=-side; else if((s.face!==side))dir=side
        if(gap<70){cut=1;if(!low&&Math.abs(f.x-cx)<f.w/2+34){up=1;if(cy-(f.y+f.h/2)>70)jump=1}else if(!low)jump=1}
        if(!s.ground&&f.y>cy+10&&Math.abs(f.x-cx)<f.w/2+20){dn=1;cut=1}
      } else dir=Math.sign((s.fl.boss?(s.fl.boss.arena+12)*32:19*32)-cx)
      if(b?.shield&&b.vlan!==s.vlan) s.vlan=b.vlan
      const bs=b?.all??[]
      for(const a of bs){ const dx=cx-a.x,toward=dx*a.dir>0,near=Math.abs(dx)
        if(b.state!=='fight')continue
        if(['dash','sweep'].includes(a.move)&&a.mark===1&&toward&&near<270){jump=1;if(near<130)dash=1;dir=-a.dir}
        if(['airdash','plunge','leap'].includes(a.move)&&a.mark>0&&!a.ground&&near<130){dir=Math.sign(dx)||1;dash=1}
        if(['smash','combo','rage'].includes(a.move)&&a.pose===2&&near<215){dir=Math.sign(dx)||1;if(near<150&&rnd()<.7)dash=1}
        if(a.move==='dig'&&a.mark===2&&near<100){dir=Math.sign(dx)||1;dash=1}
        if(a.move==='rage'&&near<200){dir=Math.sign(dx)||1} }
      for(const o of s.orbs){ if(o.vlan===s.vlan)continue; const dx=o.x-cx,dy=o.y-cy,d=Math.hypot(dx,dy); if(d<105&&-(dx*o.vx+dy*o.vy)>0){ if(Math.abs(o.vy)<70&&dy>-14)jump=1; else dir=-Math.sign(dx)||1; if(d<60&&rnd()<.4)dash=1; if(d<74)cut=1 } }
      const bad=x=>(b?.hazards??[]).some(h=>'rock strike pillar blade'.includes(h.k)&&Math.abs(h.x-x)<h.w/2+17&&(h.k==='rock'?h.t>h.warn-.35:h.t>h.warn-.6)&&h.t<h.life)
      if(b){ if(bad(cx)){for(let d=16;d<330;d+=16){const r=cx+d<right&&!bad(cx+d),l=cx-d>left&&!bad(cx-d);if(r||l){dir=r&&(!l||rnd()<.5)?1:-1;break}}cut=0}
        else if(dir&&bad(cx+dir*36))dir=0
        for(const h of b.hazards){const dx=h.x-cx,dy=h.y-cy,d=Math.hypot(dx,dy);if('ball lance seek'.includes(h.k)&&!h.mine&&d<120){ if(d<92&&Math.abs(dy)<38){s.face=Math.sign(dx)||1;cut=1;up=dn=0} if(h.k==='lance'&&dy>-20)jump=1; else if(d<55)dash=1 }
          if(h.k==='beam'&&h.t>h.warn-.25&&h.t<h.life){if(h.y>b.deck-60)jump=1;else jump=0}} }
      const calm=b&&(b.stunned||b.all.every(a=>Math.abs(a.x-cx)>260&&!a.move))&&!b.hazards.length&&!s.orbs.length
      if(JSON.parse(localStorage['vlan-depths-v1']).hp<=maxHp-1&&s.energy===3&&calm&&s.ground){heal=1;dir=jump=dash=cut=0}
      if(cx<left+30&&dir<0||cx>right-30&&dir>0){dir*=-1;jump=1}
      pl={dir,jump,dash,up,down:dn,cut,heal} }
    want('a',pl.dir<0);want('d',pl.dir>0);want('w',pl.up);want('s',pl.down&&!s.ground);want('j',pl.cut);want('l',pl.heal)
    if(pl.jump&&!down[' ']&&s.ground) want(' ',true); else if(s.vy>0) want(' ',false)
    want('k',pl.dash);pl.dash=0
    s.update(performance.now(),1000/60); t+=1/60; think-=1/60
  }
  for(const k of Object.keys(down)) want(k,false)
  return {win:!s.dead&&over(),t:Math.round(t),lost,by,wave:s.trial?.wave,boss:s.boss?.hp}
}"""
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chromium',args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist'])
    c=b.new_context(viewport={'width':640,'height':360}); c.add_init_script("localStorage['vlan-depths-v1']="+json.dumps(json.dumps(save)))
    p=c.new_page(); p.set_default_timeout(60000); errs=[]; p.on('pageerror',lambda e:errs.append(str(e)))
    p.route('https://fonts.googleapis.com/**',lambda r:r.abort())
    for room in rest:
        out=[]; by={}
        for n in range(tries):
            x,y=AT.get(room,(6,16)); p.goto(f'http://localhost:5215/?floor={room}&x={x}&y={y}',wait_until='domcontentloaded'); p.wait_for_function('window.__vd && __vd.ground')
            p.evaluate(f"void __vd.game.loop.sleep(); window.__seed={n*991+7}")
            out.append(p.evaluate(BOT,[200,.15,hearts]))
            for k,v in out[-1]['by'].items(): by[k]=by.get(k,0)+v
        print(room,f"{sum(r['win'] for r in out)}/{tries}",'time',[r['t'] for r in out],'hits',[r['lost'] for r in out],'wave',[r.get('wave') for r in out],'left',[r.get('boss') for r in out],by,flush=True)
    print('errors',errs[:3]); b.close()
