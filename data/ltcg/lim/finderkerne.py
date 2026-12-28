"""Vorschläge für den Finder im Limitierten Kampf aus den Ergebnissen von sim/limsuche.js: python3 finderkerne.py <Zahl geprüfter Kombinationen> <Suche.json> [...] -> finder.json {nk,k:[{m,ez,wr,k}]}
   wr = Simulatorwert der groben Liste, mit eichung.json auf echte Partien umgerechnet; k = Zahl der Listen mit genau diesen Pokémon im Turnier „Dual Fusion only“. Je Energie die besten 25, dasselbe Paar höchstens viermal. Kerne mit unentwickelten Füllkarten (Basis-Pokémon, deren Entwicklung im Pool ist) bleiben weg, die ergänzt der Finder selbst."""
import json,math,os,sys
from collections import Counter
from itertools import combinations
HIER=os.path.dirname(os.path.abspath(__file__))+'/'; E=json.load(open(HIER+'eichung.json')); lg=lambda p:math.log(p/(1-p)); sg=lambda x:1/(1+math.exp(-x)); nz=lambda s:s.replace('’',"'")
PO=set(json.load(open(HIER+'pool.json'))['q']); KA=[c for c in json.load(open(HIER+'../../../app/cards.json')) if c['q'] in PO and not c.get('u')]; VOR={c.get('f') for c in KA}; roh={c['q'] for c in KA if c['s']==0 and c['n'] in VOR}
C1={k['k']:k['w'] for k in json.load(open(HIER+'c1_kerne.json'))}; B={}
for f in sys.argv[2:]:
    for x in json.load(open(f)):
        if any(q in roh for q in x['mons']): continue
        n=sorted(nz(a) for a in x['names']); wr=sg(E['sd']*lg(min(max(x['s'],0.02),0.98))+sum(E['mon'].get(a,0) for a in x['names'])); k=(tuple(n),x['ez'][0] if isinstance(x['ez'],list) else x['ez'])
        if k not in B or x['n']>B[k]['n']: B[k]=dict(m=x['mons'],ez=[k[1]],wr=round(wr,3),k=C1.get(' + '.join(sorted(x['names'])),0),n=x['n'])
K=[]
for e in range(8):
    z=Counter(); l=[]
    for (n,t),x in sorted(B.items(),key=lambda y:-y[1]['wr']):
        if t!=e or len(l)>=25: continue
        p=list(combinations(n,2)) or [n]
        if any(z[a]>=4 for a in p): continue
        z.update(p); l.append({a:b for a,b in x.items() if a!='n' and not (a=='k' and not b)})
    K+=l
K.sort(key=lambda x:-x['wr']); json.dump(dict(nk=int(sys.argv[1]),k=K),open(HIER+'finder.json','w'),ensure_ascii=False); print(len(K),'Kerne,',Counter(x['ez'][0] for x in K),'bester',K[0]['wr'],'letzter',K[-1]['wr'])
