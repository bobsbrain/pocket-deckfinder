"""Alle Kerne des Turniers „Dual Fusion only“ mit ihrer typischsten Liste und die Paare für den Simulator.
   python3 c1kerne.py   -> c1_kerne.json [{k,q,ez,w = Listen,spiele}], c1_paare.json [[i,j,Partien]]: Paare, die es in echten Spielen gab (20 Partien je echtes Spiel, 60 bis 200), dazu jeder Kern gegen die 26 häufigsten (40)"""
import json,os
from collections import Counter,defaultdict
HIER=os.path.dirname(os.path.abspath(__file__))+'/'; c=json.load(open(HIER+'c1.json')); L,M=c['L'],c['M']; g=defaultdict(list); n=Counter(); pa=Counter()
for l in L: g[l[1]].append(l)
aehn=lambda a,b:sum((Counter(a)&Counter(b)).values())
for a,b,x,_ in M: n[L[a][1]]+=1; n[L[b][1]]+=1
F=[]
for k,ls in g.items():
    b=max(ls,key=lambda l:sum(aehn(l[2],m[2]) for m in ls)/len(ls)+2.0*(1-(l[4] or 303)/303)); F.append(dict(k=k,q=sorted(b[2]),ez=b[3],w=len(ls),spiele=n[k]))
F=[f for f in F if f['ez']]; F.sort(key=lambda f:(-f['w'],-f['spiele'])); ix={f['k']:i for i,f in enumerate(F)}
for a,b,x,_ in M:
    i,j=ix.get(L[a][1]),ix.get(L[b][1])
    if i is not None and j is not None and i!=j: pa[min(i,j),max(i,j)]+=1
P={k:max(60,min(200,20*v)) for k,v in pa.items()}
for i in range(len(F)):
    for j in range(26):
        if i!=j: P.setdefault((min(i,j),max(i,j)),40)
json.dump(F,open(HIER+'c1_kerne.json','w'),ensure_ascii=False); json.dump([[i,j,m] for (i,j),m in sorted(P.items())],open(HIER+'c1_paare.json','w')); print(len(F),'Kerne,',len(pa),'Paare in echten Spielen,',len(P),'Paare,',sum(P.values()),'Partien')
