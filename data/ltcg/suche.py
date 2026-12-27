"""Echte Listen aus acht Sets durchsuchen: python3 suche.py "2 Suicune ex,-Baxcalibur" ... ; Zahl davor = Mindestanzahl, - = nicht enthalten ; Ausgabe je Set: Listen, Spieler, Bilanz, Quote; dazu häufigste Archetypnamen"""
import os; WURZEL=os.path.abspath(__file__).rsplit('/',3)[0]+'/'
import json,sys,os
from collections import Counter,defaultdict
D=WURZEL+'data/ltcg/'; C={c['q']:c for c in json.load(open(WURZEL+'app/cards.json'))}; nz=lambda s:s.replace('’',"'"); NM={q:nz(c['n']) for q,c in C.items()}
L=json.load(open(D+'alle.json'))['L']; 
if os.path.exists(D+'alle_alt.json'): L=L+json.load(open(D+'alle_alt.json'))['L']
X=[(l,Counter(NM[q] for q in l[3])) for l in L if l[3]]; O=['C2','C1','B4b','B4a','B4','B3b','B3a','B3']
for a in sys.argv[1:]:
    T=[]; 
    for t in a.split(','):
        t=t.strip(); neg=t.startswith('-'); t=t.lstrip('-').strip(); n=1
        if t[:1].isdigit() and t[1:2]==' ': n=int(t[0]); t=t[2:]
        T.append((nz(t),n,neg))
    H=[(l,c) for l,c in X if all((c.get(t,0)<n) if neg else (c.get(t,0)>=n) for t,n,neg in T)]; G=defaultdict(lambda:[0,0,0,0,set()])
    for l,c in H: g=G[l[0]]; g[0]+=1; g[1]+=l[7]; g[2]+=l[8]; g[3]+=l[9]; g[4].add(l[2])
    w,v,u=(sum(g[i] for g in G.values()) for i in (1,2,3)); n=w+v+u; print(f"{a}: {len(H)} Listen, {len({l[2] for l,_ in H})} Spieler, {w}-{v}-{u}"+(f" = {100*(w+u/2)/n:.1f}% ±{50/n**.5:.1f}" if n else '')); print('    ',' | '.join(f"{s} {G[s][0]}L {100*(G[s][1]+G[s][3]/2)/max(1,sum(G[s][1:4])):.0f}%" for s in O if s in G)); print('    ',Counter(l[1] for l,_ in H).most_common(6))
