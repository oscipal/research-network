from parse import *
cn['netherlands']='NL';cn['netherlands antilles']='NL'
R=[]
for l in open('rules.txt'):
    n,la,lo,rx=l.rstrip('\n').split('|',3); R.append((n,float(la),float(lo),re.compile(rx)))
STOP=set('university universita universitat universite universidad universidade universitaet universiteit universiti universitet universitesi univ of de del della di des du da la the and et y e at in for a an d degli studi dept department faculty school'.split())
MAPW={'technical':'technology','technological':'technology','tech':'technology','technische':'technology','sciences':'science','politecnico':'polytechnic','politecnica':'polytechnic','universitas':'university','agricultural':'agriculture'}
from math import *
def dist(a,b,c,d):
    p=pi/180;x=sin((c-a)*p/2)**2+cos(a*p)*cos(c*p)*sin((d-b)*p/2)**2;return 12742*asin(sqrt(x))
_all=list(gc.get_cities().values())
RC={}
def rcc(r):
    k=(r[1],r[2])
    if k not in RC: RC[k]=min((c for c in _all if abs(c['latitude']-k[0])<3 and abs(c['longitude']-k[1])<5),key=lambda c:(c['latitude']-k[0])**2+(c['longitude']-k[1])**2)['countrycode']
    return RC[k]
def rule(a):
    n=na(a);cc=country(a)
    for r in R:
        if r[3].search(n) and (cc is None or rcc(r)==cc or 'Sewast' in r[0] or 'Réunion' in r[0] or r[0] in('ARGANS, Plymouth','Université Cadi Ayyad, Marrakesch','INRAE Bordeaux (ISPA)')): return r
def key(o):
    t=re.findall(r'[a-z0-9]+',re.sub(r'\([^)]*\)|\b\d{4,}\b','',na(o)))
    return ' '.join(sorted({MAPW.get(x,x) for x in t}-STOP)) or na(o)
KEEP=re.compile('Jet Prop|Salamanca|Shanghai Ocean|ICHARM|Parthenope|South Carolina|Oregon|Albany|Llanuras|Buenos Aires|IRHOB|South China Sea|Henan Univ|Pacific Northwest|Goddard|, Paris|Oceanographic')
EXO={'Zhoushan':'Zhejiang University (Ocean College), Zhoushan'}
def place(a):
    '''-> (name, lat, lon, precise, cc) or None'''
    r=rule(a);cc=country(a);c=cc and getcity(a,cc)
    if r:
        if c and dist(r[1],r[2],c['latitude'],c['longitude'])>45 and (not KEEP.search(r[0]) or c['name']=='Ávila') and not(c['name'] in('San Román',)):
            if r[0].startswith('Zhejiang') and c['name']=='Zhoushan': return EXO['Zhoushan'],c['latitude'],c['longitude'],0,cc
            return re.sub(r', [^,(]*$','',re.sub(r', (Peking|Ottawa|Toronto|Toulouse|Brest|Roma|Perugia)$','',r[0])).replace('CSIRO Canberra','CSIRO').replace('CONAE, Argentinien','CONAE')+', '+c['name'],c['latitude'],c['longitude'],0,cc
        return r[0],r[1],r[2],1,rcc(r)
    if not c: return None
    return None if BAD.search(a) else (org(a),c['latitude'],c['longitude'],0,cc,c['name'])
BAD=re.compile(r'^(IEEE|Independent|American (Geo|Met)|Consultant|Sigma Xi)|^Independent Research',re.I)
U=collections.Counter(a.strip() for x in rows for a in x['Affiliations'].split('; ') if a.strip())
if __name__=='__main__':
    H=collections.Counter();G=collections.defaultdict(collections.Counter);ex=collections.defaultdict(set)
    for a,k in U.items():
        r=rule(a)
        if r:H[r[0]]+=k;ex[r[0]].add((country(a),(getcity(a,country(a)) or {'name':'?'})['name'] if country(a) else '?'));continue
        cc=country(a);ci=cc and getcity(a,cc)
        G[cc,key(org(a))][(org(a)[:60],ci['name'] if ci else '?')]+=k
    print('ruled',sum(H.values()),'rest',sum(sum(g.values()) for g in G.values()),len(G))
    print('zero',[r[0] for r in R if not H[r[0]]])
    for n,s in ex.items():
        if len({c for c,_ in s if c})>1: print('MULTI',n,[(c) for c in s if c[0]][:8])
    for (c,k),g in sorted(G.items(),key=lambda t:(str(t[0][0]),-sum(t[1].values()))):
        (o,ci),n=g.most_common(1)[0]; cs={x[1] for x in g}
        print(f"{c}|{o}|{'/'.join(sorted(cs)[:3])}|{sum(g.values())}")
