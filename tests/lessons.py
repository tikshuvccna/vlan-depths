"""Plays whole lessons through their buttons: every step, picture and command exercise, the quiz, and all three game levels.
Usage: python tests/lessons.py l31 l34    (all six when none is named). SHOTS=1 saves a picture of every step."""
import json,os,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
url=os.getenv('GAME_URL','http://localhost:5215/'); errs=[]; shots=os.getenv('SHOTS'); W,H=map(int,os.getenv('SIZE','1280x720').split('x'))
save={'v':1,'vlan':1,'coins':0,'hp':5,'maxHp':5,'abilities':{'paint':True},'lessons':{},'seenTips':{'first':True},'settings':{'calm':False,'music':False,'sfx':False,'touch':False}}
bot=(Path(__file__).parent/'lab_bot.js').read_text(encoding='utf8')
WIDE="()=>{const b=document.querySelector('.kraft.lesson');return b.scrollWidth>b.clientWidth+1?[...b.querySelectorAll('*')].filter(e=>e.getBoundingClientRect().left<b.getBoundingClientRect().left-1).slice(0,3).map(e=>e.className||e.tagName):null}"
LOSE="""async id=>{const {$,$$,sleep,byText}=labBot;$$('.glevel')[1].click();let n=0;while(!$('.bigicon')&&n++<4000){
 if(id==='l30')byText('.slot.big','בדיקה (פינג)').click();
 else if(id==='l31'){const go=$('.gpal .slot.big');if(go)go.click();}
 else if(id==='l32'){const g=window.__learn.game,right=[...g.faults].map(g.fix);$$('.fixes .wcmd').find(b=>!b.disabled&&!right.includes(b.textContent)).click();}
 else if(id==='l33'){const go=$('[data-go]');if(go)go.click();}
 else if(id==='l34'){$$('[data-ap]').forEach(a=>a.dispatchEvent(new MouseEvent('click')));$('[data-test]').click();}
 else $('[data-test]').click();
 await sleep(10)} if($('.bigicon').textContent!=='🔧')throw Error('not lost')}"""
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chromium',args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist'])
    for id in sys.argv[1:] or ['l30','l31','l32','l33','l34','l35']:
        c=b.new_context(viewport={'width':W,'height':H}); c.add_init_script("if(!localStorage['vlan-depths-v1'])localStorage['vlan-depths-v1']="+json.dumps(json.dumps(save)))
        p=c.new_page(); p.set_default_timeout(20000); p.on('pageerror',lambda e:errs.append(str(e))); p.route('https://fonts.googleapis.com/**',lambda r:r.abort())
        p.goto(url+'?floor=lobby',wait_until='domcontentloaded'); p.wait_for_function('window.__vd && __vd.ground'); p.evaluate(bot); p.evaluate('void __vd.game.loop.sleep()')
        shot=lambda n: shots and p.screenshot(path=f'tmp/les_{id}_{n}.png')
        p.evaluate('id=>{(window.__learn??={}).speed=6;__vd.startLesson(id)}',id)
        n=0
        while p.locator('.lesson .stitle').count():
            assert not p.evaluate(WIDE),(id,n,p.evaluate(WIDE)); shot(f's{n}')
            # Press every control of the picture; commands are done to the end.
            for i in range(p.locator('.widget button').count()):
                if p.locator('.widget [data-next]').count(): break
                p.evaluate("i=>document.querySelectorAll('.widget button')[i]?.click()",i); p.wait_for_timeout(60)
            p.evaluate("()=>{let n=0;while(document.querySelector('.widget [data-next]')&&n++<20)document.querySelector('.widget [data-next]').click()}")
            assert not p.evaluate(WIDE),(id,n,'after'); 
            if shots: p.wait_for_timeout(500); shot(f's{n}b')
            assert p.locator('.stitle').inner_text() and p.locator('.opt').count()>=3
            p.evaluate("()=>{const t=window.__learn.answer;[...document.querySelectorAll('.opt')].find(b=>b.textContent===t).click();document.querySelector('.checkbox .slot.big').click()}"); n+=1
        # A failed quiz does not open the game, and a new one asks other questions.
        first=p.evaluate("labBot.quiz(4)"); assert p.locator('.stitle').inner_text()=='עוד קצת'; p.get_by_text('בוחן חדש',exact=True).click()
        second=p.evaluate("labBot.quiz()"); assert p.locator('.stitle').inner_text()=='עברתם את הבוחן!',p.locator('.lesson').inner_text(); assert len(second)==8 and set(first)!=set(second)
        p.locator('.kbody > .slot.big').click(); shot('levels'); assert p.locator('.glevel.lock').count()==2
        p.evaluate("id=>labBot.levels(id)",id)
        s=p.evaluate("JSON.parse(localStorage['vlan-depths-v1'])"); assert s['lessons'][id]=={'quiz':True,'medal':3} and s['maxHp']==6 and s['coins']==160,s
        # Playing badly loses, explains, and offers another try. The medals stay.
        p.evaluate(LOSE,id); assert p.get_by_text('עוד ניסיון',exact=True).count()==1 and len(p.locator('.gbody .stext').inner_text())>20
        p.get_by_text('עוד ניסיון',exact=True).click(); assert p.locator('.bigicon').count()==0; p.locator('.lesson .back').click(); p.evaluate("id=>__vd.startLesson(id)",id)
        assert p.evaluate("id=>JSON.parse(localStorage['vlan-depths-v1']).lessons[id].medal",id)==3
        if shots:
            for lv in range(3):
                p.evaluate("lv=>{window.__learn.speed=1;document.querySelectorAll('.glevel')[lv].click()}",lv); p.wait_for_timeout(150)
                assert not p.evaluate(WIDE),(id,'game',lv,p.evaluate(WIDE)); 
                go=p.locator('.gamehost [data-go], .track ~ .gpal .slot.big'); 
                if go.count(): go.first.click()
                p.wait_for_timeout(2600); shot(f'g{lv}'); p.evaluate("id=>{document.querySelector('.lesson .back').click();__vd.startLesson(id)}",id)
        p.locator('.lesson .back').click(); assert p.locator('.lesson').count()==0
        print(id,'steps',n,'quiz and three levels ok',flush=True); c.close()
    assert not errs,errs; print('all ok'); b.close()
