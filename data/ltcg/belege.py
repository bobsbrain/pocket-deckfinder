"""Echte Belege für die Bausteine eines Decks: alle Teilmengen (ab zwei Pokémon) mit Listen, Spielern, Bilanz, bereinigter Siegquote und Turniersiegen.
   python3 belege.py "A + B + C" ["D + E" ...]"""
import sys
from itertools import combinations
from nachbarn import Nachbarn
N=Nachbarn(); L=N.L
def bil(ix):
    w=sum(L[i][7] or 0 for i in ix); l=sum(L[i][8] or 0 for i in ix); t=sum(L[i][9] or 0 for i in ix); pl=len({L[i][2] for i in ix}); g=[(L[i][5],L[i][4][:10],L[i][2]) for i in ix if L[i][6]==1]; return w,l,t,pl,sorted(g,reverse=True)
for a in sys.argv[1:]:
    ns=a.split(' + '); print('##',a)
    for r in range(len(ns),1,-1):
        for c in combinations(ns,r):
            x=N.paar(list(c)); ix=x[5]
            if not ix: print('   ',' + '.join(c),'| keine Liste'); continue
            w,l,t,pl,g=bil(ix); c2=[i for i in ix if L[i][0]=='C2']; w2,l2,t2,p2,_=bil(c2); print('   ',' + '.join(c),f"| {len(ix)} Listen, {pl} Leute, {w}-{l}-{t} | bereinigt "+(f"{100*x[2]:.1f} ±{100*x[3]:.1f}" if x[1] else '-')+f" | Siege {len(g)} {g[:3]} | C2: {len(c2)} L {w2}-{l2}-{t2}")
