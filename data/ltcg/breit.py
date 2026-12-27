"""Echte Bilanz aller Listen mit bestimmten Pokémon je Set (roh und bereinigt): python3 breit.py "A + B" ..."""
import sys,json
from collections import defaultdict
from nachbarn import Nachbarn
N=Nachbarn(); f=lambda r:'-' if not r[1] else f"{r[0]}L {r[1]}P roh {100*r[4]:.0f} bereinigt {100*r[2]:.0f}±{100*r[3]:.0f}"
for a in sys.argv[1:]:
    ns=a.split(' + '); r=N.paar(ns); sp={N.L[i][2] for i in r[-1]}; w=sum(N.L[i][7] or 0 for i in r[-1]); l=sum(N.L[i][8] or 0 for i in r[-1]); t=sum(N.L[i][9] or 0 for i in r[-1]); bs=defaultdict(list); [bs[N.L[i][0]].append(i) for i in r[-1]]; win=[N.L[i] for i in r[-1] if N.L[i][6]==1]
    print('##',a,'|',f(r),'| Spieler',len(sp),'| Bilanz',w,l,t,'| Turniersiege',len(win),[(x[2],x[4],x[5],f'{x[7]}-{x[8]}-{x[9]}') for x in sorted(win,key=lambda x:-x[5])[:4]])
    for s in ('C2','C1','B4b','B4a','B4','B3b','B3a','B3'):
        if s in bs: q=N.bilanz(bs[s]); print('    ',s,f(q))
