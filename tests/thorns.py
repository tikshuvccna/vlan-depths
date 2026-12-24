"""Path of Thorns: a bot crosses it with real keys, bouncing on lanterns with the downward blade. Then the hall, a rematch, the journey, and the way back."""
import json,os
from playwright.sync_api import sync_playwright
url=os.getenv('GAME_URL','http://localhost:5215/'); errs=[]
save={'v':1,'vlan':1,'coins':0,'hp':5,'maxHp':5,'abilities':{'paint':True},'lessons':{},'rooms':{'sword:paid':True},'defeated':{k:True for k in ['flood','colorManager','rail','compass','forge','storm','eclipse']},'seenTips':{'first':True},'settings':{'calm':False,'music':False,'sfx':False,'touch':False}}
BOT="""()=>{const s=__vd,key=(k,on)=>window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{key:k})),down={},want=(k,on)=>{if(!!down[k]!==!!on){down[k]=!!on;key(k,!!on)}}
 const lamps=s.things.filter(t=>t.ch==='*').map(t=>[t.img.x,t.img.y]).sort((a,b)=>a[0]-b[0]); const pads=[[1,9,17],[26,31,17],[51,56,10],[76,81,16],[97,102,12]];
 let falls=0,far=0,log=[],i=0,lx=s.x; const h=s.hurt.bind(s); s.hurt=(...a)=>{falls++;log.push(Math.round(s.x/32))}
 // Route order: pads and lanterns, the shaft lanterns in their own order
 const goals=[...lamps.slice(0,3),[27.5*32,'p'],...lamps.slice(3,7),[52.5*32,'p'],...lamps.slice(7,11),[77.5*32,'p']]; goals.push(...[[85,14],[88,12],[85,10],[89,8],[93,9]].map(([x,y])=>lamps.find(l=>Math.floor(l[0]/32)===x&&Math.floor(l[1]/32)===y)),[98.5*32,'p']);
 let g=0,t=0; while(t++<60*70&&g<goals.length){const [gx,gy]=goals[g],cx=s.x+11,pad=gy==='p',vy0=s.vy
   if(s.ground&&pad&&cx>gx-20){g++;continue}
   if(s.ground&&!pad){const back=goals.slice(0,g).map((q,j)=>[q,j]).filter(([q])=>q[1]==='p').pop();const base=back?back[1]+1:0;g=base}
   const [tx,ty]=goals[g]; const dx=tx-cx-(s.vx*.05); want('d',dx>7);want('a',dx<-7)
   const edge=s.ground&&!s.hits(s.x+10,s.y+34,20,4); want(' ',s.ground?edge||false:s.vy<0)
   const under=!pad&&Math.abs(tx-cx)<34&&ty>s.y&&ty-s.y<84&&s.vy>0; want('s',!s.ground&&!pad);want('j',under)
   s.update(performance.now(),1000/60)
   if(!pad&&vy0>0&&s.vy<-400){g++;far=Math.max(far,g)} }
 for(const k in down)want(k,false); return {done:g>=goals.length,g,far,falls,log:log.slice(0,12),t:Math.round(t/60),x:s.x/32,y:s.y/32}}"""
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chromium',args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist'])
    c=b.new_context(viewport={'width':1280,'height':720}); c.add_init_script("if(!localStorage['vlan-depths-v1'])localStorage['vlan-depths-v1']="+json.dumps(json.dumps(save)))
    p=c.new_page(); p.set_default_timeout(12000); p.on('pageerror',lambda e:errs.append(str(e))); p.route('https://fonts.googleapis.com/**',lambda r:r.abort())
    go=lambda f,x=None,y=None:(p.goto(url+f'?floor={f}'+(f'&x={x}&y={y}' if x else ''),wait_until='domcontentloaded'),p.wait_for_function('window.__vd && __vd.ground'))
    go('thorns',12,10); p.wait_for_timeout(400); p.screenshot(path='tmp/th0.png'); go('thorns',28,16); p.wait_for_timeout(600); p.screenshot(path='tmp/th1.png')
    go('thorns',7,16); p.evaluate('void __vd.game.loop.sleep()'); r=p.evaluate(BOT); print(json.dumps(r))
    S="JSON.parse(localStorage['vlan-depths-v1'])"
    go('thorns',99,11); p.wait_for_timeout(500); print('heart',p.evaluate(S+'.maxHp'),p.evaluate(S+'.rooms')); assert p.evaluate(S+'.maxHp')==6
    go('lobby',41,16); p.wait_for_timeout(300); p.keyboard.press('e'); p.wait_for_selector('.hall'); p.wait_for_timeout(700); p.screenshot(path='tmp/hall.png')
    assert p.locator('.hall .kbtn').count()==7
    kill="""()=>{const b=__vd.boss;if(!b)return;if(b.state==='sleep')__vd.x=b.left+90;__vd.inv=5;if(b.active&&!['dying','shift','intro'].includes(b.state)){const a=b.all[0];a.gone=false;a.alpha=1;b.strike({x:a.x-30,y:a.y-30,w:60,h:60},null,b.vlan,30)}}"""
    p.locator('.hall .kbtn').nth(2).click(); p.wait_for_function("__vd.fl.id==='f3'&&__vd.boss&&!__vd.dead")
    p.evaluate("k=>{window.__k=setInterval(eval(k),60)}",kill); p.wait_for_function("__vd.fl.id==='lobby'&&!__vd.dead",timeout=40000); print('rematch ok',p.evaluate(S+'.best'))
    p.keyboard.press('e'); p.wait_for_selector('.hall'); p.locator('.hall .mbtn.big').click(); p.wait_for_function("__vd.fl.id==='f7'",timeout=100000); print('at the last one')
    p.wait_for_function("__vd.fl.id==='lobby'&&!__vd.dead",timeout=40000); assert p.evaluate(S+'.best.rush')==1; assert not errs,errs; assert r['done'],r; print('all ok'); b.close()
