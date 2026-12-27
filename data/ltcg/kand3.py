"""Versteckte echte Decks: Kerne aus C1+C2 (nach Menge der Endpokémon), selten gespielt, starke Bilanz -> kand3.json ; dazu feld_c1.json (30 häufigste C1-Decks)"""
import os; WURZEL=os.path.abspath(__file__).rsplit('/',3)[0]+'/'
import json,math
from collections import Counter,defaultdict
A=json.load(open('alle.json'))['L']; C={c['q']:c for c in json.load(open(WURZEL+'app/cards.json'))}; LT='GRWLPFDM'
en=lambda q:C[q]['n']; evo={c['f'] for c in C.values() if c.get('f')}; into=defaultdict(set)
for c in C.values():
    if c.get('f'): into[c['f']].add(c['n'])
def kern(q):
    N={en(x) for x in q if x<1e7}; r=set()
    for n in N:
        nxt=into.get(n,set()); far=set().union(*[into.get(m,set()) for m in nxt]) if nxt else set()
        if (nxt|far)&N: continue
        r.add(n)
    return frozenset(r)
def ge(q):
    w=[0]*8
    for x in set(q):
        c=C[x]
        if 'u' in c: continue
        for m in c['m']:
            for l in m[0]:
                t=LT.find(l)
                if t>=0: w[t]+=m[3]/len(m[0])+10
    mx=max(w); return sorted([i for v,i in sorted(((v,i) for i,v in enumerate(w)),reverse=True) if v>=mx*0.34][:2])
if __name__!="__main__": A=[]
G=defaultdict(lambda:dict(n=0,w=0,l=0,t=0,sp=set(),s=Counter(),ez=Counter(),L=defaultdict(lambda:dict(n=0,w=0,l=0,t=0,sp=set(),best=None,s=Counter()))))
for s,k,pl,q,dt,np_,pc,w,l,t,ez,tid in A:
    if not q or len(q)!=20: continue
    g=G[kern(q)]; g['n']+=1; g['w']+=w; g['l']+=l; g['t']+=t; g['sp'].add(pl); g['s'][s]+=1
    if ez: g['ez'][tuple(sorted(ez))]+=1
    x=g['L'][tuple(sorted(q))]; x['n']+=1; x['w']+=w; x['l']+=l; x['t']+=t; x['sp'].add(pl); x['s'][s]+=1; sc=(pc or 999)/(np_ or 999)
    if x['best'] is None or sc<x['best']['sc']: x['best']=dict(sc=sc,place=pc or 999,players=np_,player=pl,date=dt[:10],tid=tid,w=w,l=l,e=t)
PR=150; O=[]
for c,g in G.items():
    n=g['w']+g['l']+g['t']
    if n<20 or g['n']>80: continue
    sh=(g['w']+g['t']/2+PR/2)/(n+PR); g['sh']=sh
    if sh<0.513 and not (len(g['sp'])>=2 and sh>=0.508): continue
    O.append((sh,c,g))
O.sort(key=lambda x:-x[0]); out=[]
for sh,c,g in O[:46]:
    n=g['w']+g['l']+g['t']; base=(g['w']+g['t']/2+20)/(n+40); ls=sorted(g['L'].items(),key=lambda y:-((y[1]['w']+y[1]['t']/2+base*16)/(y[1]['w']+y[1]['l']+y[1]['t']+16)))[:2]
    for q,x in ls:
        ez=list(g['ez'].most_common(1)[0][0]) if g['ez'] else ge(q)
        out.append(dict(k='Kern: '+' + '.join(sorted(c)),s='C2' if x['s']['C2'] else 'C1',q=list(q),ez=ez,n=x['n'],pl=len(x['sp']),w=x['w'],l=x['l'],e=x['t'],best=x['best'],an=g['n'],asp=len(g['sp']),arec=[g['w'],g['l'],g['t']],aset=dict(g['s']),sh=round(sh,4)))
if __name__=="__main__":
    json.dump(out,open('kand3.json','w')); print(len(out),'Listen aus',len(O),'Kernen')
    for sh,c,g in O[:46]: print(f"{100*sh:.1f} {g['n']}L {len(g['sp'])}S {g['w']}-{g['l']}-{g['t']} {dict(g['s'])} {' + '.join(sorted(c))} ez {g['ez'].most_common(1)}")
    K=json.load(open('c1_kn.json')); K.sort(key=lambda x:-x['n']); T=sum(x['n'] for x in K); json.dump([dict(k=x['k'],q=x['q'],ez=x['ez'],w=round(100*x['n']/T,2),n=x['n']) for x in K[:30]],open('feld_c1.json','w')); print('C1-Feld',[x['k'] for x in K[:30]][:8])
