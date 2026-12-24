import csv,collections,os,re,unicodedata,geonamescache,json
def na(s): return re.sub(r'\s+',' ',unicodedata.normalize('NFKD',s).encode('ascii','ignore').decode().lower().replace('-',' ')).strip()
rows=list(csv.DictReader(open('s.csv',encoding='utf-8-sig'))) if os.path.exists('s.csv') else []   # webdaten.py braucht nur die Tabellen
gc=geonamescache.GeonamesCache(min_city_population=500)
C=gc.get_countries();cn={na(v['name']):k for k,v in C.items()}
cn.update({'russian federation':'RU','viet nam':'VN','hong kong':'HK','netherlands antilles':'CW','turkey':'TR','turkiye':'TR','usa':'US','uk':'GB','czech republic':'CZ','the netherlands':'NL','cote d\'ivoire':'CI','p.r. china':'CN','pr china':'CN'})
city=collections.defaultdict(list)
for c in gc.get_cities().values():
    for n in {na(c['name'])}|{na(a) for a in c['alternatenames'] if a.isascii() or len(a)>3}:
        if len(n)>2: city[c['countrycode'],n].append(c)
def country(a):
    n=na(a)
    for k in sorted(cn,key=len,reverse=True):
        if n.endswith(k) and (len(n)==len(k) or not n[-len(k)-1].isalpha()): return cn[k]
def getcity(a,cc):
    ps=[na(p) for p in a.split(',')]
    st=None
    if cc=='US':
        m=re.search(r'\b([A-Z]{2})\b(?=[ ,\d-]*(, )?United States)',a); st=m and m.group(1)
    for p in reversed(ps):
        for q in (p,re.sub(r'\b(cedex|cdx)\b.*','',re.sub(r'\b[a-z]{0,2}\d[\w-]*\b','',p)).strip(' -.')):
            for q2 in (q,re.sub(r' (city|province|shi)$','',q),re.sub(r'\b[a-z]{2}$','',q).strip()):
                L=city.get((cc,q2))
                if L and not(len(q2)<4 and q2!='ulm'):
                    if st: 
                        M=[c for c in L if c['admin1code']==st]
                        if M:L=M
                        else: continue
                    c=max(L,key=lambda c:(na(c['name'])==q2,c['population'])) if cc!='US' else max(L,key=lambda c:c['population'])
                    return c
K=[r'universi|universid|universit|\buniv\b|polit[eé]c|polytechnic|\beth\b|epfl|caltech|virginia tech|\bmit\b',
 r'institut|cent(er|re|ro|rum)\b|agenc|academy|observator|administration|cnrs|inra|cesbio|council|corporation|ltd|inc\b|gmbh|service|survey|nasa|esa\b|csic|company',r'laborat|department|school']
def org(a):
    a=re.sub(r',\s*((Co\.?,? ?)?(Ltd|Inc|LLC|S\.L)\b)',r' \1',a);ps=[p.strip() for p in a.split(',')]
    for i,k in enumerate(K):
        c=[p for p in ps if re.search(k,na(p)) and not re.match(r'(college|school|faculty|department|dept|state key|key lab|laborat)',na(p)) ]
        if c: return c[-1] if i==0 else c[0]
    return ps[0]
