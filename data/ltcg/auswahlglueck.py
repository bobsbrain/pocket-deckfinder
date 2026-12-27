"""Wie viel vom Vorsprung der ausgewählten Listen war Glück? Vergleicht den ersten Lauf mit dem Bestätigungslauf (gleiche KI, neue Zufallszahlen)
   python3 auswahlglueck.py <kand.json> <erster Lauf,...> <Bestätigung> """
import os; WURZEL=os.path.abspath(__file__).rsplit('/',3)[0]+'/'
import json,sys
from vorhersage6 import Vorhersage6,sg,lg
D=WURZEL+'data/ltcg/'; V=Vorhersage6(); K=json.load(open(D+sys.argv[1])); A=[json.load(open(D+f)) for f in sys.argv[2].split(',')]; B=json.load(open(D+sys.argv[3])); key=lambda q,ez:','.join(map(str,sorted(q)))+'|'+','.join(map(str,sorted(ez))); TW=sum(f['w'] for f in V.F)
raw=lambda r:100*sum(f['w']*r['by'][f['k']][0]/r['by'][f['k']][1] for f in V.F)/TW; wert=lambda r,d:100*V.mittel(V.neu(r,d['q'],ez=d['ez']),0); R=[]
for d in K:
    k=key(d['q'],d['ez']); a=next((x[k] for x in A if k in x),None); b=B.get(k)
    if not a or not b: continue
    R.append((d['k'].startswith('CB: '),raw(a),raw(b),wert(a,d),wert(b,d),d['k']+'#'+str(d['r'])))
for t,n in ((False,'neue Decks'),(True,'Comebacks')):
    L=[r for r in R if r[0]==t]
    if L: m=lambda i:sum(r[i] for r in L)/len(L); print(f"{n}: {len(L)} Listen | Simulator {m(1):.1f} -> {m(2):.1f} | erwartete Siegquote {m(3):.2f} -> {m(4):.2f} | Unterschied {m(4)-m(3):+.2f}")
for r in sorted(R,key=lambda r:-r[4]): print(f"{r[3]:.1f} -> {r[4]:.1f} | roh {r[1]:.0f} -> {r[2]:.0f} | {r[5]}")
