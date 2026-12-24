from b import *
import sys
site={};S=[];raw=[];names=collections.defaultdict(collections.Counter);memo={}
CITYDE={'Vienna':'Wien','Munich':'München','Rome':'Rom','Beijing':'Peking','Zürich':'Zürich'}
def sid(a):
    if a in memo:return memo[a]
    p=place(a)
    if not p: memo[a]=None;return
    if len(p)==5: k=('R',p[0])
    else:
        o=p[0];kk=key(o);gen=not re.search(K[0],na(o))
        k=('F',p[4],kk,p[5] if gen else '')
    if k not in site:
        site[k]=len(S);S.append(dict(n=p[0],la=p[1],lo=p[2],p=p[3],c=p[4],cities=collections.Counter()))
    i=site[k]
    if len(p)==6: names[i][p[0].strip(' .')]+=1;S[i]['cities'][(p[5],p[1],p[2])]+=1
    memo[a]=i;return i
P=[];left=0;miss=collections.Counter();noaff=0
for x in rows:
    au=[a.strip() for a in x['Authors'].split(';')] if ';' in x['Authors'] else [a.strip() for a in re.split(r'(?<=\.),\s',x['Authors'])]
    full=[re.sub(r'\s*\(\d+\)','',f).strip() for f in x['Author full names'].split(';')]
    ids=[i.strip() for i in x['Author(s) ID'].split(';')]
    affs=sorted({a.strip() for a in x['Affiliations'].split('; ') if a.strip()},key=len,reverse=True)
    
    if not x['Affiliations'].strip(): print('OHNE AFF',x['Year'],x['Title']);continue
    ent=x['Authors with affiliations'].split('; ')
    # Einträge ohne passenden Autorennamen gehören zum vorigen (Semikolon in Affiliation)
    out=[]
    if len(ent)!=len(full): miss['entries!=authors']+=1
    for n,e in enumerate(ent):
        st=[];r=e
        for a in affs:
            if a in r: r=r.replace(a,'\x00',1);i=sid(a); 
            else: continue
            if i is not None and i not in st: st.append(i)
        rest=re.sub(r'[\x00,\s]','',r)
        if len(rest)>60: left+=1
        nm=full[n] if len(ent)==len(full) else e.split(',')[0]
        aid=ids[n] if len(ent)==len(full)==len(ids) else nm
        out.append([nm,st,aid])
    if not any(o[1] for o in out): noaff+=1
    P.append(dict(y=int(x['Year']),t=x['Title'],j=x['Source title'],d=x['DOI'],e=x['Link'],c=int(x['Cited by'] or 0),a=out))
for i,s in enumerate(S):
    if s['cities']:
        c=s['cities'].most_common(1)[0][0];s['la'],s['lo']=c[1:];s['city']=c[0]
        nm=names[i].most_common(1)[0][0]
        s['n']=re.sub(r'\s+',' ',nm)
        if na(c[0]) not in na(nm) and len(nm)<70: s['n']+=', '+CITYDE.get(c[0],c[0])
print(len(P),'papers',len(S),'sites; ohne Ort',noaff,'rest',left,dict(miss))
print('dupDOI',[d for d,k in collections.Counter(p['d'].lower() for p in P if p['d']).items() if k>1],'dupT',[t for t,k in collections.Counter(na(p['t']) for p in P).items() if k>1])
AL={'Ocean University of China, Qingdao':'Ocean University of China','FSSM, Université Cadi Ayyad, Marrakesch':'Université Cadi Ayyad, Marrakesch','DEIMOS, Lisbon':'DEIMOS Engenharia, Lisbon','Jiangsu Center for Collab. Innovation in Geographical Information Resource Development':'Jiangsu Center for Collab. Innovation in Geographical Information Resource Development and Application','Ministry OfWater Resources Information Center, Peking':'Information Center of Ministry of Water Resources of China, Peking','Collecte Localisation Satellites (CLS), Brest':'Collecte Localisation Satellites (CLS), Plouzané'}
ix={s['n']:i for i,s in enumerate(S)};assert all(a in ix and b in ix for a,b in AL.items()),[x for t in AL.items() for x in t if x not in ix]
mv={ix[a]:ix[b] for a,b in AL.items()};keep=[i for i in range(len(S)) if i not in mv];nw={o:n for n,o in enumerate(keep)}
S=[S[i] for i in keep]
for p in P:
    for a in p['a']: a[1]=sorted({nw[mv.get(i,i)] for i in a[1]})
A=sum(len(p['a']) for p in P);print('autorschaften',A,'mit Institut',sum(bool(a[1]) for p in P for a in p['a']))
# Streuung bei gleichem Stadtzentrum
g=collections.defaultdict(list)
for i,s in enumerate(S): g[round(s['la'],3),round(s['lo'],3)].append(i)
from math import *
for k,v in g.items():
    if len(v)>1:
        for m,i in enumerate(v):
            r=.012*sqrt(m);t=m*2.39996;S[i]['la']+=r*sin(t);S[i]['lo']+=r*cos(t)/cos(radians(k[0]))
for _ in range(20):
    mvd=0
    for i in range(len(S)):
        for j in range(i):
            f=cos(radians(S[i]['la']));dx=(S[i]['lo']-S[j]['lo'])*f;dy=S[i]['la']-S[j]['la'];q=hypot(dx,dy)
            if q<.004:
                t=atan2(dy,dx) if q>1e-6 else i;S[i]['lo']+=(.0042-q)*cos(t)/f;S[i]['la']+=(.0042-q)*sin(t);mvd+=1
    if not mvd:break
from en import en,titel,D
unb=[k for k in D if k not in {s['n'] for s in S}]
for s in S: s['n']=en(s['n'])
print('UNBENUTZT',unb);print('DOPPELT',[n for n,k in collections.Counter(s['n'] for s in S).items() if k>1])
def pairs(p):
    who=collections.defaultdict(set)
    for n,(nm,st,aid) in enumerate(p['a']):
        for i in st: who[i].add(n)
    q=sorted(who);return [(i,j) for x,i in enumerate(q) for j in q[x+1:] if len(who[i]|who[j])>1]
E=collections.Counter(e for p in P for e in pairs(p));N=collections.Counter(i for p in P for i in {i for a in p['a'] for i in a[1]})
print('Kanten',len(E),'>=2',sum(v>1 for v in E.values()),'pairs total',sum(E.values()))
for i,k in N.most_common(45):print(k,S[i]['n'],end=' | ')
print()
for (i,j),k in E.most_common(12):print(k,S[i]['n'],'—',S[j]['n'])
for p in P:
    if p['y'] in(1978,2027):print(p['y'],p['t'])
print('max',sorted((len({i for a in p['a'] for i in a[1]}),p['t'][:60]) for p in P)[-4:])
import os;os.makedirs('../site',exist_ok=True)
def dump(f,L): open(f,'w').write('[\n'+',\n'.join(json.dumps(x,ensure_ascii=False,separators=(',',':')) for x in L)+'\n]')
dump('../site/institute.json',[[s['n'],round(s['la'],4),round(s['lo'],4),s['p'],'' if 'Sevast' in s['n'] else s['c']] for s in S])
aid={};AU=[]
for p in P:
    for a in p['a']:
        if a[2] not in aid: aid[a[2]]=len(AU);AU.append(a[0])
dump('../site/autoren.json',AU)
from klass import kat
dump('../site/paper.json',[[p['y'],titel(p['t']),p['j'],p['d'] or p['e'],p['c'],[[aid[a[2]],a[1]] for a in p['a']],kat(p['t'])] for p in P])
print(len(AU),'autoren');json.dump({'N':{S[i]['n']:k for i,k in N.items()},'E':len(E)},open('check.json','w'))
