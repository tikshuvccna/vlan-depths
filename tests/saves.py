"""An old save keeps its progress, gets the price of retired upgrades back once, and moves the shoot key to the light key."""
import json,os
from playwright.sync_api import sync_playwright
old={'v':1,'vlan':20,'coins':100,'hp':4,'maxHp':6,'abilities':{'paint':True,'wings':True,'magnet':True,'fan':True,'power':True},'lessons':{'l30':{'quiz':True,'medal':2}},'cards':[],'paid':{'boss.flood':True},'defeated':{'flood':True},'checkpoint':{'floor':'f2','x':6,'y':16},'rooms':{},'best':{},'seenTips':{'first':True},'settings':{'calm':False,'music':False,'sfx':False,'touch':False,'keys':{'shoot':['KeyF']}},'playMs':5}
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chromium'); c=b.new_context(); p=c.new_page(); errs=[]; p.on('pageerror',lambda e:errs.append(str(e)))
    u=os.getenv('GAME_URL','http://localhost:5215/'); p.goto(u); p.evaluate("s=>localStorage['vlan-depths-v1']=JSON.stringify(s)",old)
    for _ in range(2):
        p.goto(u+'?floor=f2'); p.wait_for_function('window.__vd&&__vd.ground'); s=p.evaluate("JSON.parse(localStorage['vlan-depths-v1'])")
        assert s['coins']==100+45+240+240,s['coins']; assert s['lessons']['l30']['medal']==2 and s['defeated']['flood'] and s['maxHp']==6
        assert set(s['abilities'])>={'paint','wings','power'} and 'magnet' not in s['abilities'] and 'fan' not in s['abilities']; assert s['settings']['keys']=={'focus':['KeyF']}
    assert not errs,errs; print('all ok'); b.close()
