"""Kerne für den Deckfinder im Tool: beste Paare (sweep4) und Dreier/Phase-2-Paare (sweep5) nach geeichtem Wert -> ltcg/paare_tool.json [{m:[q..],ez,wr,n,k}] ; k = echte C1/C2-Listen mit allen Karten"""
import json
from collections import Counter
from kerne5 import wert,P,Q
L=[]
for p in P:
    if p['b'] and p['n']>=90: L.append(dict(m=[p['a'],p['b']],nm=(p['an'],p['bn']),ez=p['ez'],wr=p['wr'],n=p['n'],k=p['nr'],v=wert(p['wr'],p['n'],p['q'])))
for p in Q:
    if p['n']>=60: L.append(dict(m=p['mons'],nm=tuple(p['names']),ez=p['ez'],wr=p['wr'],n=p['n'],k=p['nr'],v=wert(p['wr'],p['n'],p['q'])))
L.sort(key=lambda x:-x['v']); seen=set(); c=Counter(); pc=Counter(); O=[]; ne=0
for x in L:
    key=tuple(sorted(x['nm']))
    if key in seen: continue
    pr=[tuple(sorted((a,b))) for i,a in enumerate(x['nm']) for b in x['nm'][i+1:]]
    if any(c[n]>=14 for n in x['nm']) or any(pc[q]>=4 for q in pr): continue
    seen.add(key); c.update(x['nm']); pc.update(pr); O.append(dict(m=x['m'],ez=x['ez'],wr=round(x['wr'],3),n=x['n'],k=x['k'] or None))
    if len(O)>=160: break
O=[{k:v for k,v in o.items() if v is not None} for o in O]; json.dump(O,open('ltcg/paare_tool.json','w')); print(len(O),'Kerne, unentdeckt',sum('k' not in o for o in O),Counter(o['ez'][0] for o in O))
