import asyncio,json,http.server,threading,functools,os
from playwright.async_api import async_playwright
H=functools.partial(http.server.SimpleHTTPRequestHandler,directory='../site');H.log_message=lambda *a:0
s=http.server.ThreadingHTTPServer(('127.0.0.1',8123),H);threading.Thread(target=s.serve_forever,daemon=True).start()
M={'d3@':'d3/dist/d3.min.js','topojson':'topojson-client/dist/topojson-client.min.js',
   'mediabunny':'mediabunny/dist/bundles/mediabunny.min.mjs','gifenc':'gifenc/dist/gifenc.esm.js'}
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
        async def neu(w,h,sch='light'):
            pg=await b.new_page(viewport={'width':w,'height':h},color_scheme=sch);await pg.add_init_script("localStorage.setItem('tour-seen','1')")
            async def r(ro):
                u=ro.request.url
                if '127.0.0.1' in u: return await ro.continue_()
                for k,v in M.items():
                    if k in u: return await ro.fulfill(path='node_modules/'+v,content_type='text/javascript',headers={'access-control-allow-origin':'*'})
                await ro.abort()
            await pg.route('**/*',r)
            pg.on('pageerror',lambda e:print('ERR',e))
            await pg.goto('http://127.0.0.1:8123/index.html?data=local');await pg.wait_for_function('window.__karte');await pg.wait_for_timeout(500);return pg
        pg=await neu(1280,800);await pg.screenshot(path='1.png')
        # Gegenrechnung
        ck=json.load(open('check.json'))
        r=await pg.evaluate("""()=>{const {S,P}=__karte,n={},k=new Set;P.forEach(p=>{p.inst.forEach(i=>n[S[i][0]]=(n[S[i][0]]||0)+1);p.paare.forEach(q=>k.add(q+''))});return {n,e:k.size}}""")
        print('Abgleich Python/JS', r['n']==ck['N'], r['e']==ck['E'], r['e'])
        # Europa
        for _ in range(3):
            await pg.mouse.move(470,330);await pg.mouse.wheel(0,-500);await pg.wait_for_timeout(120)
        await pg.wait_for_timeout(300);await pg.screenshot(path='2.png')
        await pg.click('#ganz');await pg.wait_for_timeout(900);await pg.click('#namen');await pg.wait_for_timeout(200);await pg.screenshot(path='6.png');await pg.click('#namen');await pg.click('#kat2');await pg.wait_for_timeout(200);await pg.screenshot(path='2.png');print('Filter',await pg.evaluate('[__karte.zustand().aktiv.length,document.querySelector("#kat2 b").textContent]'));await pg.click('#kat2');print('Vorgabe: Farben an, Namen aus',await pg.evaluate("['#bunt','#namen'].map(q=>document.querySelector(q).getAttribute('aria-pressed'))+''=='true,false'"));await pg.fill('#suche','cesbio');await pg.click('#treffer button');await pg.wait_for_timeout(1100);await pg.screenshot(path='3.png')
        await pg.keyboard.press('Escape');await pg.click('#ganz');await pg.wait_for_timeout(1000);await pg.select_option('#tempo','2');await pg.click('#play');await pg.wait_for_timeout(3000);
        F=await pg.evaluate('''async()=>{const a=[],f=[];let l=performance.now();for(let i=0;i<90;i++){const t=await new Promise(requestAnimationFrame);const n=performance.now();f.push(n-l);l=n;const z=__karte.zustand();a.push(+(z.N.reduce((s,o)=>s+o.n,0)).toFixed(1))}return [a.filter((_,i)=>i%6==0),Math.max(...f),f.reduce((x,y)=>x+y)/90]}''');print('Verlauf',F)
        await pg.screenshot(path='7.png');await pg.click('#play');await pg.wait_for_timeout(1000);print('nach Ende stimmt',await pg.evaluate('__karte.zustand().N.every(o=>o.n>0)'));print(await pg.eval_on_selector_all('#von,#bis','e=>e.map(x=>x.value)'))
        t=await pg.evaluate("""()=>{const a=performance.now();for(let i=0;i<10;i++)__karte.zeit(2000,2027);return (performance.now()-a)/10}""");print('ms je Zeitschritt',t)
        await pg.evaluate("__karte.zeit(2000,2010)");await pg.wait_for_timeout(60);print('abrupt',await pg.evaluate('__karte.zustand().N.every(o=>o.n>0)'));await pg.screenshot(path='8.png');d=await neu(1280,800,'dark');await d.screenshot(path='4.png')
        m=await neu(390,844);await m.screenshot(path='5.png',full_page=True);print('overflow',await m.evaluate('document.documentElement.scrollWidth'))
        # Export: Bild, Video, GIF; die Karte selbst darf sich dabei nicht ändern
        e=await neu(1280,800);Z="(()=>{const z=__karte.zustand();return JSON.stringify([z.T,z.L,z.N.length,z.E.length,z.aktiv.length])})()";vor=await e.evaluate(Z)
        for art,fmt,kopf in ((1,None,b'\x89PNG'),(2,'video',None),(2,'gif',b'GIF89a'),(3,None,b'\x89PNG')):
            await e.click('#export');await e.click(f'#exp .art button:nth-child({art})')
            if fmt: await e.select_option('#exp .felder label:nth-child(1) select',fmt)
            async with e.expect_download(timeout=60000) as d: await e.click('#exp .los')
            d=await d.value;x=open(await d.path(),'rb').read();ok=x.startswith(kopf) if kopf else x[4:8]==b'ftyp' or x[:4]==b'\x1aE\xdf\xa3'
            print('Export',d.suggested_filename,len(x),ok)
        print('Karte unverändert',vor==await e.evaluate(Z))
        await b.close()
asyncio.run(main())
