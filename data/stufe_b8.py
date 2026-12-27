"""Aus der schnellen Feinabstimmung der Vierer (opt8a.json) die besten Kerne für die gründliche Runde -> kerne8b.json ; python3 stufe_b8.py [Anzahl]"""
import os; WURZEL=os.path.abspath(__file__).rsplit('/',2)[0]+'/'
import json,sys,os
D=WURZEL+'data/'; sys.path.insert(0,D+'ltcg'); os.chdir(D+'ltcg')
from vorhersage6 import Vorhersage6,lg
# weitere Kerne je Energie (kerne8t.json) mit denselben Einstellungen nachholen, damit nicht nur Unlicht und Wasser in die gründliche Runde kommen
import subprocess; subprocess.run(['node','opt4.js','../data/kerne8t.json','../data/opt8at.json','../data/ltcg/feld_c2.json'],cwd=D+'../sim',env=dict(os.environ,RO='{"rounds":2,"lists":30,"per":10,"finals":3,"p1":4,"p2":8}'),stdout=open(D+'opt8at.log','w'),stderr=subprocess.STDOUT)
V=Vorhersage6(); N=int(sys.argv[1]) if len(sys.argv)>1 else 14; K={k['name']+'|'+','.join(map(str,k['ez'])):k for f in ('kerne8.json','kerne8t.json') for k in json.load(open(D+f))}; R=[]
for o in json.load(open(D+'opt8a.json'))+json.load(open(D+'opt8at.json')):
    k=K.get(o['name']+'|'+','.join(map(str,o['ez'])))
    if not k: continue
    L=sorted(o['best'],key=lambda b:-(b['wr']+(b.get('bon') or 0))); v=max((V.aN*lg(min(.95,max(.05,b['wr'])))+V.merkmale(b['q'],o['ez'])+V.listenteil(b['q'],o['ez']),b['wr'],i) for i,b in enumerate(L[:2])); R.append((v[0],v[1],k,L[v[2]]['q']))
R.sort(key=lambda x:-x[0]); out=[]; typ={}
for n,(v,wr,k,q) in enumerate(R):
    t=k['ez'][0]; typ[t]=typ.get(t,0)+1; nimm=n<N or (typ[t]<=2 and v>-0.05) or (typ[t]<=1 and v>-0.09); print('+' if nimm else '-',f"{50+25*v:.1f} Sim {100*wr:.0f}",k['name'],k['ez'])
    if nimm: out.append(dict(k,start=q))
# weitere erprobte, heute vergessene Decks mit neuen Karten verbessern (gleiche Vorgehensweise wie stufe_b.py)
CB=['Darkrai + Gourgeist + Igglybuff + Mega Altaria ex','Hitmonlee + Mega Lucario ex + Sawk','Bombirdier + Darkrai ex + Hoopa ex + Mega Absol ex + Zoroark ex','Chien-Pao ex + Mega Sharpedo ex + Suicune ex','Darkrai + Igglybuff + Milotic ex']
G=sorted(json.load(open('gem.json')),key=lambda o:-o['m'][0])
for t in CB:
    o=next((o for o in G if o['k']=='Kern: '+t),None)
    if not o: print('fehlt in gem.json',t); continue
    n={V.C[q]['n']:q for q in o['q'] if q<1e7}; vor={V.C[q].get('f') for q in n.values()}
    out.append(dict(name='CB: '+t,ez=o['ez'],mons=[q for x,q in n.items() if x not in vor],start=o['q'],art='comeback',cb='Kern: '+t,tech=10,thin=1)); print('+ comeback',f"{100*o['m'][0]:.1f}",t)
json.dump(out,open(D+'kerne8b.json','w')); print(len(out),'Kerne für die gründliche Runde')
