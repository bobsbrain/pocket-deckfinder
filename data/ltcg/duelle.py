"""Echte Duelle je Deckpaar in C2 -> c2_off.json {"i,j": [Siege von i, Partien, Summe des Spielerausgleichs]}; i, j = Nummern aus s8/C2_kn.json, Spielerstärke aus skill6.json (modell6.py)"""
import json
from collections import defaultdict
ix={k['k']:i for i,k in enumerate(json.load(open('s8/C2_kn.json')))}; S=json.load(open('skill6.json')); A=json.load(open('alle.json')); L=A['L']; P=defaultdict(lambda:[0,0,0.0])
for a,b,x in A['M']:
    a,b=L[a],L[b]
    if a[0]!='C2' or b[0]!='C2' or a[1]==b[1] or a[1] not in ix or b[1] not in ix: continue
    i,j=ix[a[1]],ix[b[1]]; o=S.get(a[2],0.0)-S.get(b[2],0.0)
    if i>j: i,j,x,o=j,i,1-x,-o
    p=P[i,j]; p[0]+=x; p[1]+=1; p[2]+=o
json.dump({f'{i},{j}':v for (i,j),v in P.items()},open('c2_off.json','w')); print(len(P),'Deckpaare mit',sum(v[1] for v in P.values()),'echten Duellen')
