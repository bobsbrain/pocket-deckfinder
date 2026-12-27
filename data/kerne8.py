"""Kerne aus der Vierer-Suche (sweep8.json) für den Optimierer -> kerne8.json
   python3 kerne8.py [N gesamt] [je weiterem Energietyp] ; höchstens CAP je Pokémon, höchstens TRI Kerne mit denselben drei Pokémon"""
import os; WURZEL=os.path.abspath(__file__).rsplit('/',2)[0]+'/'
import json,sys,os
from collections import Counter
from itertools import combinations
D=WURZEL+'data/'; N=max(24,int(sys.argv[1]) if len(sys.argv)>1 else 18); NT=int(sys.argv[2]) if len(sys.argv)>2 else 2; CAP=int(os.environ.get('CAP','6')); TRI=int(os.environ.get('TRI','2'))
sys.path.insert(0,D+'ltcg'); from vorhersage6 import lg; E6=json.load(open(D+'ltcg/eichung6.json')); aN=E6.get('aN',E6['aM'][0]); LTN='Pflanze Feuer Wasser Elektro Psycho Kampf Finsternis Metall'.split()
S=[p for p in json.load(open(D+os.environ.get('SW','sweep8.json'))) if p.get('q')]
for p in S: p['v']=aN*lg(min(.97,max(.03,p['s'])))+p['f']
S.sort(key=lambda p:-p['v']); K=[]; cnt=Counter(); tri=Counter()
def nimm(p,art):
    ns=p['names']; T=[frozenset(c) for c in combinations(ns,3)]
    if any(k['name']==' + '.join(ns) and k['ez']==p['ez'] for k in K) or any(cnt[x]>=CAP for x in ns) or any(tri[t]>=TRI for t in T): return False
    cnt.update(ns); tri.update(T); K.append(dict(name=' + '.join(ns),ez=p['ez'],mons=p['mons'],nr=p['nr'],np=None,art=art,s4=round(p['s'],3),v=round(25*p['v'],2),start=p['q'],tech=10,thin=1)); print(f"{art} {50+25*p['v']:.1f} Sim {100*p['s']:.0f} (eigene {100*p['wr']:.0f} aus {p['n']}) Karten {25*p['f']:+.1f} | exakt {p['nr']} | {' + '.join(ns)} {LTN[p['ez'][0]]}"); return True
for p in S:
    if sum(1 for k in K if k['art']=='vier')>=N: break
    nimm(p,'vier')
for t in range(8):
    n=0
    for p in S:
        if n>=NT: break
        if p['ez'][0]==t and sum(1 for k in K if k['ez'][0]==t)<NT+(N if t in (2,6) else 0) and p['v']>-0.06: n+=nimm(p,'viertyp')
json.dump(K,open(D+'kerne8.json','w')); print(len(K),'Kerne |',Counter(LTN[k['ez'][0]] for k in K))
