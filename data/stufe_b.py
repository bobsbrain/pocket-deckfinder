"""Aus der schnellen Feinabstimmung (opt7a.json) die aussichtsreichsten Kerne für die gründliche Runde wählen -> kerne7b.json. python3 stufe_b.py [Anzahl neue] ; Wert = aM*logit(Simulator) + Kartenwerte + Listenwert, bekannte Decks laufen alle weiter"""
import os; WURZEL=os.path.abspath(__file__).rsplit('/',2)[0]+'/'
import json,sys,math
sys.path.insert(0,WURZEL+'data/ltcg'); import os; os.chdir(WURZEL+'data/ltcg')
from vorhersage6 import Vorhersage6,lg,sg
V=Vorhersage6(); D=WURZEL+'data/'; N=int(sys.argv[1]) if len(sys.argv)>1 else 24; K={k['name']+'|'+','.join(map(str,k['ez'])):k for f in ('kerne7.json','kerne7x.json') if os.path.exists(D+f) for k in json.load(open(D+f))}; O=[o for f in ('opt7a.json','opt7ax.json') if os.path.exists(D+f) for o in json.load(open(D+f))]; R=[]
for o in O:
    k=K.get(o['name']+'|'+','.join(map(str,o['ez'])))
    if not k: continue
    L=sorted(o['best'],key=lambda b:-(b['wr']+(b.get('bon') or 0)))
    v=max((V.aN*lg(min(.95,max(.05,b['wr'])))+V.merkmale(b['q'],o['ez'])+V.listenteil(b['q'],o['ez']),b['wr'],i) for i,b in enumerate(L[:2])); R.append((v[0],v[1],k,L[v[2]]['q']))
R.sort(key=lambda x:-x[0]); out=[]; n=0; typ={}
for v,wr,k,q in R:
    z=k.get('kn')
    if not z: n+=1
    t=k['ez'][0]; typ[t]=typ.get(t,0)+(0 if z else 1)
    nimm=z or n<=N or typ[t]<=1 # je Energietyp mindestens ein neuer Kern
    print(('+' if nimm else '-'),k['art'].ljust(7),f"{50+25*v:.1f} Sim {100*wr:.0f}",k['name'],k.get('nr'),k.get('np'))
    if nimm: x=dict(k); x['start']=q if not z else k['start']; out.append(x)
# erprobte, heute vergessene Decks mitsamt ihrer besten Turnierliste: Findet der Optimierer mit den Karten aus C1 und C2 eine bessere Fassung?
CB=['Bombirdier + Hydreigon + Mega Absol ex + Roaring Moon','Darkrai ex + Hoopa ex + Indeedee ex + Mega Absol ex','Entei ex','Furfrou + Happiny + Mega Altaria ex + Oricorio','Mega Manectric ex + Zeraora','Chien-Pao ex + Cramorant + Mega Sharpedo ex','Chingling + Comfey + Gourgeist + Jirachi + Mega Altaria ex','Dedenne ex + Indeedee ex + Oricorio + Teal Mask Ogerpon ex','Chingling + Mega Sableye ex + Umbreon','Celebi + Chingling + Mega Sceptile ex + Sceptile','Pheromosa + Teal Mask Ogerpon ex + Vespiquen ex','Lugia ex + Milotic ex + Suicune ex']
G=json.load(open('gem.json'))
for t in CB:
    o=next((o for o in G if o['k']=='Kern: '+t),None)
    if not o: print('fehlt in gem.json',t); continue
    n={V.C[q]['n']:q for q in o['q'] if q<1e7}; vor={V.C[q].get('f') for q in n.values()}; end=[q for x,q in n.items() if x not in vor]; vors=end if t!='Entei ex' else end
    out.append(dict(name='CB: '+t,ez=o['ez'],mons=vors,start=o['q'],art='comeback',cb='Kern: '+t,tech=10,thin=1)); print('+ comeback',f"{100*o['m'][0]:.1f}",t,vors)
json.dump(out,open(D+'kerne7b.json','w')); print(len(out),'Kerne für die gründliche Runde')
