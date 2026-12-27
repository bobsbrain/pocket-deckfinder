"""Welche zusätzlichen Pokémon sind in einem bekannten Deck üblich, und was kosten ungewöhnliche? python3 zusatz.py -> zusatz.json
   a: {Deck: [übliche Zusatz-Pokémon, in mindestens GRENZE der Listen]}, gezählt in den Listen des jüngsten Sets (ab 8 Listen) oder der beiden jüngsten zusammen
   minus: Nachteil in Punkten Siegquote von Listen mit einem Zusatz unter GRENZE gegenüber den üblichen Listen desselben Decks (alle Sets, Spielerstärke herausgerechnet); se: Fehler; n: Partien
   Das Tool gibt den Turnierwert eines bekannten Decks nur Listen, deren übrige Pokémon üblich sind. Alles andere bewertet es wie ein unbekanntes Deck."""
import json,math,os
import numpy as np
from collections import Counter,defaultdict
W=os.path.abspath(__file__).rsplit('/',3)[0]+'/'; os.chdir(W+'data/ltcg'); C={c['q']:c for c in json.load(open(W+'app/cards.json'))}; E=json.load(open('eichung6.json')); SK=json.load(open('skill6.json')); sg=lambda x:1/(1+np.exp(-x)); GRENZE=0.10
NM={}
for c in C.values(): NM.setdefault(c['n'],c)
def fin(q): # Pokémon ohne alle Vorstufen (auch die der Phase 2, wenn die Phase 1 wegen Sonderbonbon fehlt)
    m={C[x]['n']:C[x] for x in q if x<1e7}; pre=set()
    for c in m.values():
        f=c.get('f')
        while f and f not in pre: pre.add(f); f=(NM.get(f) or {}).get('f')
    return frozenset(n for n in m if n not in pre)
NEU=max(json.load(open('alle.json'))['L'],key=lambda l:l[4])[0]; gz=Counter(); ga=defaultdict(Counter); nz=Counter(); na=defaultdict(Counter); R=[] # NEU: jüngstes Set
for f in ('alle.json','alle_alt.json'):
    D=json.load(open(f)); L=D['L']; F=[fin(l[3]) if l[3] else None for l in L]; an=defaultdict(Counter); n=Counter(); K=[l[0]+'|'+(l[1] or '') for l in L]
    for k,x in zip(K,F):
        if x is not None and k in E['own']:
            n[k]+=1; an[k].update(x)
            if f=='alle.json':
                d=k.split('|')[1]; gz[d]+=1; ga[d].update(x)
                if k.startswith(NEU+'|'): nz[d]+=1; na[d].update(x)
    A=[None]*len(L)
    for i,(k,x) in enumerate(zip(K,F)):
        if x is None or n[k]<30: continue
        z=[an[k][p]/n[k] for p in x if p not in k.split('|')[1].split(' + ')]; A[i]=min(z) if z else 1.0
    for a,b,y in D['M']:
        for u,v,z in ((a,b,y),(b,a,1-y)):
            if A[u] is not None: R.append((A[u],z,E['own'][K[u]]-E['own'].get(K[v],-0.1)+SK.get(L[u][2],0)-SK.get(L[v][2],0)))
R=np.array(R)
def wert(m):
    y,o=R[m,1],R[m,2]; d=0.0
    for _ in range(25): p=sg(o+d); d+=float((y-p).sum()/(p*(1-p)).sum())
    return 25*d,50/math.sqrt(m.sum()),int(m.sum())
for t0,t1,nm in ((.5,2,'ab 50 %'),(.2,.5,'20 bis 50 %'),(.1,.2,'10 bis 20 %'),(.05,.1,'5 bis 10 %'),(.02,.05,'2 bis 5 %'),(.01,.02,'1 bis 2 %'),(0,.01,'unter 1 %')):
    d,s,n=wert((R[:,0]>=t0)&(R[:,0]<t1)); print(f'{nm:12s} {n:6d} Partien {d:+.1f} ±{s:.1f}')
a,s1,_=wert(R[:,0]>=GRENZE); b,s2,n=wert(R[:,0]<GRENZE)
aus={'a':{k:sorted(x for x,c in ga[k].items() if (c/gz[k]>=GRENZE or nz[k]>=8 and na[k][x]/nz[k]>=GRENZE) and x not in k.split(' + ')) for k in gz if gz[k]>=8},'minus':round(a-b,1),'se':round(math.hypot(s1,s2),1),'n':n}
json.dump(aus,open('zusatz.json','w'),ensure_ascii=False); print('jüngstes Set',NEU,'|',len(aus['a']),'Decks | Nachteil ungewöhnlicher Zusätze',aus['minus'],'±',aus['se'],'Punkte aus',n,'Partien')
for k in ('Charizard + Entei ex','Chien-Pao ex + Mega Sharpedo ex','Hoopa ex + Mega Absol ex','Hydreigon + Mega Absol ex'): print(k,aus['a'].get(k))
