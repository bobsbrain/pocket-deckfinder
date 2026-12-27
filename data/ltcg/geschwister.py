"""Gegenprobe für Comebacks und seltene Decks: Wie schnitten sie in denselben Sets gegen das jeweilige Feld ab, verglichen mit ihren bekannten Geschwistern (fast gleiche Pokémon)?
   python3 geschwister.py [A + B + C ...]   ohne Angabe: alle Comebacks und seltenen Decks im Tool
   Ein Deck, das in denselben Sets deutlich schwächer war als sein Geschwister im Meta, verdient keine höhere Vorhersage als dieses. Unterschiede in Punkten, um das Können der Spieler bereinigt."""
import os; WURZEL=os.path.abspath(__file__).rsplit('/',3)[0]+'/'
import json,sys,math
from collections import defaultdict
os.chdir(WURZEL+'data/ltcg'); from kand3 import kern
sg=lambda x:1/(1+math.exp(-x)); C={c['q']:c for c in json.load(open(WURZEL+'app/cards.json'))}; DE={c['n']:c['d'] for c in C.values()}; de=lambda k:' + '.join(DE.get(n,n) for n in sorted(k))
A=json.load(open('alle.json')); B=json.load(open('alle_alt.json')); o=len(A['L']); L=A['L']+B['L']; M=[tuple(m) for m in A['M']]+[(a+o,b+o,x) for a,b,x in B['M']]; SK=json.load(open('skill6.json'))
K=[frozenset(kern(l[3])) if l[3] and len(l[3])==20 else None for l in L]; R=defaultdict(lambda:defaultdict(lambda:[0,0.0,0.0]))
for a,b,x in M:
    for u,v,y in ((a,b,x),(b,a,1-x)):
        if K[u] is None: continue
        p=sg(SK.get(L[u][2],0)-SK.get(L[v][2],0)); r=R[K[u]][L[u][0]]; r[0]+=1; r[1]+=y-p; r[2]+=p*(1-p)
D=json.load(open(WURZEL+'app/decks.json')); PE={}
for d in D:
    k=frozenset(kern(d['q'])); PE[k]=max(PE.get(k,0),d['pe'])
Z=[frozenset(x.strip() for x in a.split(' + ')) for a in sys.argv[1:]] or [frozenset(kern(d['q'])) for d in D if d['group'] in ('tipp','selten')]
def vergleich(a,b): # Unterschied a minus b, je Set nach Genauigkeit gewichtet
    s=w=0.0; n=0
    for st in R[a]:
        x,y=R[a][st],R[b].get(st)
        if not y or x[0]<20 or y[0]<20: continue
        v=x[2]/x[0]**2+y[2]/y[0]**2; s+=(x[1]/x[0]-y[1]/y[0])/v; w+=1/v; n+=x[0]
    return (100*s/w,100/math.sqrt(w),n) if w else None
for z in Z:
    n=sum(r[0] for r in R[z].values()); print(f"\n{de(z)} | {n} Partien seit B3"+(f" | Vorhersage {100*PE[z]:.1f}" if z in PE else '')); X=[]
    if n<40: print('   zu wenige Partien'); continue
    for k in R:
        if k==z or len(z^k)>2 or len(z&k)<max(1,len(z)-1): continue
        m=sum(r[0] for r in R[k].values())
        if m<300: continue
        v=vergleich(z,k)
        if v and v[2]>=40: X.append((m,k,v))
    for m,k,(d,se,g) in sorted(X,key=lambda x:-x[0])[:6]: print(f"   {d:+5.1f} ±{se:.1f} gegenüber {de(k)} ({m} Partien)"+(f", dessen Vorhersage {100*PE[k]:.1f}" if k in PE else '')+(' <-- auffällig' if k in PE and z in PE and 100*(PE[z]-PE[k])-d>2*math.hypot(se,1.6) else ''))
