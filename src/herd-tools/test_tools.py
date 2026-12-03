import os
HERE=os.path.dirname(os.path.realpath(__file__)); REPO=os.path.abspath(os.path.join(HERE,'..','..')); OUT=os.path.join(HERE,'.out'); os.makedirs(OUT, exist_ok=True)
import threading, http.server, socketserver, functools, sys
from playwright.sync_api import sync_playwright

ROOT=REPO; PORT=8766
Handler=functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)
Handler.log_message=lambda *a: None
class Q(socketserver.TCPServer): allow_reuse_address=True
httpd=Q(('127.0.0.1',PORT),Handler); threading.Thread(target=httpd.serve_forever,daemon=True).start()
fails=[]
def check(name, cond, detail=''):
    print(('PASS ' if cond else 'FAIL ')+name+(' — '+str(detail) if detail!='' else ''))
    if not cond: fails.append(name)
def route(r):
    u=r.request.url
    if u.startswith('http://127.0.0.1'): return r.continue_()
    return r.fulfill(status=200, body='', headers={'content-type':'text/css'})
O=os.path.join(OUT,'')
with sync_playwright() as pw:
    b=pw.chromium.launch(); ctx=b.new_context(viewport={'width':1360,'height':900}); ctx.route('**/*', route); pg=ctx.new_page()
    errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(f'http://127.0.0.1:{PORT}/herd-tools/index.html'); pg.wait_for_timeout(400)
    H='window.HerdTools'
    # --- engine: water matches the published table exactly at table points
    check('water table point: nursing 900 lb 70F = 16.9', abs(pg.evaluate(H+".water('lactating',900,70).gal")-16.9)<1e-9)
    check('water table point: growing 600 lb 90F = 12.7', abs(pg.evaluate(H+".water('growing',600,90).gal")-12.7)<1e-9)
    check('water interpolates 700 lb growing at 65F', abs(pg.evaluate(H+".water('growing',700,65).gal")-((6.5+7.9)/2+((7.8+9.2)/2-(6.5+7.9)/2)*0.5))<1e-9)
    check('nursing cows above 900 lb are not scaled up (NASEM Table 9-1, 409 kg and over)', abs(pg.evaluate(H+".water('lactating',1200,60).gal")-14.5)<1e-9)
    check('nursing cows default case 1,200 lb at 95F = 17.9', abs(pg.evaluate(H+".water('lactating',1200,95).gal")-17.9)<1e-9)
    check('dry pregnant 1,100 lb row at 70F = 8.7', abs(pg.evaluate(H+".water('pregnant',1100,70).gal")-8.7)<1e-9)
    check('dry pregnant above 1,100 lb not scaled', abs(pg.evaluate(H+".water('pregnant',1200,70).gal")-8.7)<1e-9)
    check('dry pregnant 1,000 lb interpolates 900 and 1,100', abs(pg.evaluate(H+".water('pregnant',1000,70).gal")-(9.7+8.7)/2)<1e-9)
    check('growing 800 lb at 40F = 6.1', abs(pg.evaluate(H+".water('growing',800,40).gal")-6.1)<1e-9)
    check('nursing cows never less water when hotter', pg.evaluate(H+".water('lactating',900,90).gal")>=pg.evaluate(H+".water('lactating',900,80).gal"))
    q=pg.evaluate(H+".waterQuality({tds:4000,no3:150,so4:'',hard:200})")
    check('water quality: NASEM Tables 9-2 and 9-4 bands, blank skipped', len(q)==3 and q[0]['level']==1 and q[1]['level']==2 and 'Very hard' in q[2]['text'], q)
    q2=pg.evaluate(H+".waterQuality({as:0.53,f:1.5})")
    q2b=pg.evaluate(H+".waterQuality({as:0.04})")
    q2c=pg.evaluate(H+".waterQuality({as:0.08})")
    check('water quality: arsenic 0.04 ppm ok, 0.08 caution (limit 0.05, Table 9-5)', q2b[0]['level']==0 and q2c[0]['level']==1, [q2b, q2c])
    check('water quality: arsenic 0.53 ppm flagged, fluoride under 2 ppm ok (Table 9-5)', q2[0]['level']>=2 and q2[1]['level']==0, q2)
    q3=pg.evaluate(H+".waterQuality({ph:9.2,h2s:0.2,coli:12,se:0.03,pb:0.05})")
    check('water quality: pH, H2S, coliforms and Table 9-5 metals', [x['level'] for x in q3]==[2,2,2,2,0], [(x['item'],x['level']) for x in q3])
    check('water quality: 7,000 ppm TDS = do not use', pg.evaluate(H+".waterQuality({tds:7000})[0].level")==3)
    check('dry cows above 70F extended', pg.evaluate(H+".water('pregnant',900,90).gal")>9.7)
    # --- pearson
    p=pg.evaluate(H+".pearson(7,22,10)")
    check('pearson fractions', abs(p['fa']-12/15)<1e-9 and abs(p['fb']-3/15)<1e-9 and abs(p['fa']*7+p['fb']*22-10)<1e-9)
    check('pearson rejects target outside', pg.evaluate(H+".pearson(7,22,25)") is None)
    # --- gain & spa
    g=pg.evaluate(H+".gain({start:450,now:540,days:60,target:1.75,sale:750,shrink:3})")
    check('gain ADG and days', abs(g['adg']-1.5)<1e-9 and abs(g['daysReal']-140)<1e-9 and abs(g['pay']-727.5)<1e-9)
    s=pg.evaluate(H+".spa({exposed:100,heifers:18,tested:98,preg:90,weaned:84,wwt:540})")
    check('SPA measures', abs(s['pregExp']-90)<1e-9 and abs(s['wean']-84)<1e-9 and abs(s['lbExp']-453.6)<1e-9)
    # --- UI
    check('water shows by default', pg.is_visible('#tool-water') and not pg.is_visible('#tool-ration'))
    check('water herd total', pg.inner_text('#w_herd').replace(',','')==str(round(pg.evaluate(H+".water('lactating',1200,95).gal")*100)))
    pg.fill('#w_head','50'); pg.wait_for_timeout(100)
    check('water updates on input', pg.inner_text('#w_herd').replace(',','')==str(round(pg.evaluate(H+".water('lactating',1200,95).gal")*50)))
    check('above 90F note', '90°F' in pg.inner_text('#w_note'))
    pg.click('[data-tool="ration"]'); pg.wait_for_timeout(100)
    check('tab switches and hash', pg.is_visible('#tool-ration') and pg.evaluate('location.hash')=='#ration')
    check('ration pill shows mix', '80% Grass hay' in pg.inner_text('#r_pill'), pg.inner_text('#r_pill'))
    check('ration cost per head', pg.inner_text('#r_costHead').startswith('$'))
    pg.fill('#r_target','30'); pg.wait_for_timeout(100)
    check('ration target outside feeds warns', 'must be between' in pg.inner_text('#r_pill') and not pg.is_visible('#r_out'))
    pg.fill('#r_target','10'); pg.wait_for_timeout(100)
    bm=pg.evaluate(H+".bestMix([{cp:7,dmCost:0.1},{cp:22,dmCost:0.2},{cp:12,dmCost:0.11}],'cp',10)")
    check('bestMix picks the cheapest pair around the target', bm['i']==0 and bm['j']==2, bm)
    check('ration wording: beef cow, US tons', 'beef cow ration mix' in pg.inner_text('#tool-ration h2').lower() and '2,000 lb' in pg.inner_text('#tool-ration'))
    pg.click('#r_add'); pg.wait_for_timeout(100)
    check('+ adds a feed with category and state', pg.is_visible('#r_x0_cat') and pg.is_visible('#r_x0_state'))
    pg.fill('#r_x0_cp','9'); pg.fill('#r_x0_tdn','60'); pg.fill('#r_x0_price','100'); pg.wait_for_timeout(100)
    check('cheaper third feed is used', 'Feed 3' in pg.inner_text('#r_pill'), pg.inner_text('#r_pill'))
    pg.select_option('#r_x0_state','silage'); pg.wait_for_timeout(100)
    check('state sets dry matter', pg.input_value('#r_x0_dm')=='40')
    pg.click('[data-rm="0"]'); pg.wait_for_timeout(100)
    check('remove feed', not pg.query_selector('#r_x0_cat') and '80% Grass hay' in pg.inner_text('#r_pill'))
    pg.click('[data-tool="gain"]'); pg.wait_for_timeout(100)
    check('gain behind target', 'Behind target' in pg.inner_text('#g_pill') and pg.inner_text('#g_adg')=='1.50')
    pg.click('[data-tool="herd"]'); pg.wait_for_timeout(100)
    check('herd year has no head-count check', not pg.query_selector('#h_count') and not pg.query_selector('#h_pill'))
    pg.fill('#h_exposed','120'); pg.wait_for_timeout(100)
    pg.screenshot(path=O+'ht-herd.png')
    pg.reload(); pg.wait_for_timeout(300)
    check('inputs and tab persist', pg.is_visible('#tool-herd') and pg.input_value('#h_exposed')=='120')
    for t in ['water','ration','gain']:
        pg.click(f'[data-tool="{t}"]'); pg.wait_for_timeout(150); pg.screenshot(path=O+f'ht-{t}.png')
    pg.click('#themeToggle'); pg.wait_for_timeout(200); pg.click('[data-tool="ration"]'); pg.wait_for_timeout(150); pg.screenshot(path=O+'ht-ration-dark.png'); pg.click('#themeToggle')
    m=ctx.new_page(); m.set_viewport_size({'width':390,'height':844}); m.goto(f'http://127.0.0.1:{PORT}/herd-tools/index.html#gain'); m.wait_for_timeout(400)
    m.screenshot(path=O+'ht-mobile.png', full_page=True)
    check('no horizontal scroll on phone', m.evaluate('document.documentElement.scrollWidth')<=390, m.evaluate('document.documentElement.scrollWidth'))
    # portal card
    pg.goto(f'http://127.0.0.1:{PORT}/index.html'); pg.wait_for_timeout(300)
    check('front page door links to herd calculators', pg.locator('.doors a.door[href="herd-tools/index.html"]').count()==1)
    check('no JS errors', not errs, errs)
    b.close()
print('\n%d failures' % len(fails)); sys.exit(1 if fails else 0)
