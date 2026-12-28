"""Übungsdecks für die KI im eingeschränkten Kartenpool: python3 uebungsdecks.py <Übungsdecks aus limsuche.js (TOPF)> <feld.json> <aus.json>
   35 % der Plätze gehen an die 303 echten Listen vom Turnier „Dual Fusion only“ (halb nach Häufigkeit, halb jeder Kern gleich oft), 57 % an Listen aus der Suche, 8 % an die von Hand gebauten Decks des Feldes. Ausgabe [{q,ez,w}] für gen10.js (LISTEN)."""
import json,sys,os
from collections import Counter
HIER=os.path.dirname(os.path.abspath(__file__))+'/'; T,F,AUS=sys.argv[1:4]
L=[l for l in json.load(open(HIER+'c1.json'))['L'] if l[2] and len(l[2])==20 and l[3]]; n=Counter(l[1] for l in L); k=len(n)
D=[dict(q=l[2],ez=l[3],w=0.35*(0.5/len(L)+0.5/k/n[l[1]])) for l in L]
S=json.load(open(T)); s=sum(x['w'] for x in S); D+=[dict(q=x['q'],ez=x['ez'],w=0.57*x['w']/s) for x in S]
H=[x for x in json.load(open(F)) if x['k'] not in n]; D+=[dict(q=x['q'],ez=x['ez'],w=0.08/len(H)) for x in H]
json.dump(D,open(AUS,'w')); print(len(L),'echte Listen,',k,'Kerne |',len(S),'aus der Suche |',len(H),'Felddecks |',len(D),'zusammen, Gewicht',round(sum(x['w'] for x in D),3))
