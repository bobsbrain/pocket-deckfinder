"""Neue Decks endprüfen und bewerten. python3 neu7.py kand -> kand7.json (je Kern die zwei besten Listen aus opt7.json, bei bekannten auch die echte Liste) ; python3 neu7.py [umf7_neu.json] -> Tabelle und neu7.json (Format wie rang.json)
   Ablauf: SEED=977 node umfeld.js kand7.json feld_c2.json umf7_neu.json 40"""
import os; WURZEL=os.path.abspath(__file__).rsplit('/',3)[0]+'/'
import json,sys,math,os
from collections import Counter
D=WURZEL+'data/'; O=json.load(open(D+os.environ.get('OPT','opt7.json'))); KE={k['name']+'|'+','.join(map(str,k['ez'])):k for f in ('kerne7.json','kerne7b.json') if os.path.exists(D+f) for k in json.load(open(D+f))}
ko=lambda o:o['name']+'|'+','.join(map(str,o['ez']))
if len(sys.argv)>1 and sys.argv[1]=='kand':
    K=[]; seen=set(); add=lambda k,q,ez,**x: None if (tuple(sorted(q)),tuple(ez)) in seen else (seen.add((tuple(sorted(q)),tuple(ez))),K.append(dict(k=k,q=q,ez=ez,**x)))
    for o in O:
        ke=KE.get(ko(o),{}); L=sorted(o['best'],key=lambda b:-(b['wr']+(b.get('bon') or 0)))
        if ke.get('kn') or ke.get('cb'): add(o['name'],ke['start'],o['ez'],art=ke['art'],r=-1,wr=None)
        for z,b in enumerate(L[:2]): add(o['name'],b['q'],o['ez'],art=ke.get('art','?'),r=z,wr=round(b['wr'],4),bon=b.get('bon'),nr=ke.get('nr'),np=ke.get('np'))
    json.dump(K,open('kand7.json','w')); print(len(K),'Listen'); sys.exit()
from vorhersage6 import Vorhersage6,sg,lg
from vorhersage import serie
V=Vorhersage6(); U=json.load(open(sys.argv[1] if len(sys.argv)>1 else 'umf7_neu.json')); K=json.load(open('kand7.json')); C=V.C; key=lambda q,ez:','.join(map(str,sorted(q)))+'|'+','.join(map(str,sorted(ez))); tv=lambda q,ez:V.LW.typwert(q,ez); TW=sum(f['w'] for f in V.F); de=lambda q:C[q].get('d') or C[q]['n']
raw=lambda r:sum(f['w']*r['by'][f['k']][0]/r['by'][f['k']][1] for f in V.F)/TW
fl=[(d['wr'],raw(U[key(d['q'],d['ez'])])) for d in K if d.get('wr') is not None and key(d['q'],d['ez']) in U and d['r']==0]; cur=sum(lg(a)-lg(b) for a,b in fl)/max(1,len(fl)); print('Auslese-Effekt des Optimierers (Punkte im Simulator):',round(25*cur,1))
# Vorteil des Optimierers: wie viel besser sieht seine Liste im Simulator aus als die echte Liste desselben bekannten Decks? Echte Lohnt sich das nicht, darum wird es neuen Decks abgezogen.
bk={}
for d in K:
    if d['art'] in ('bekannt','comeback') and key(d['q'],d['ez']) in U: bk.setdefault(d['k'],{})[d['r']]=raw(U[key(d['q'],d['ez'])])
df=[(k,lg(v[0])-lg(v[-1])) for k,v in bk.items() if 0 in v and -1 in v]; AB=sum(x for _,x in df)/len(df) if df else 0.0; AB=max(0.0,AB); print('Vorteil optimierter Listen bekannter Decks (Punkte im Simulator):',round(25*AB,1),'| je Deck',', '.join(f'{k} {25*x:+.1f}' for k,x in df))
GEM={o['k']:o for o in json.load(open('gem.json'))}; E=[]
for d in K:
    r=U.get(key(d['q'],d['ez']))
    if not r: continue
    if d['art']=='comeback': ow=GEM['Kern: '+d['k'][4:]]['own']/25; P=[sg(lg(x)+ow) for x in V.neu(r,d['q'],abzug=AB if d['r']>=0 else 0.0,ez=d['ez'])] # eigene Stärke des Decks aus echten Partien
    else: P=V.neu(r,d['q'],abzug=AB,ez=d['ez']) if d['art']!='bekannt' else V.liste(r,arch=d['k'],extra=(V.LW.archwert(d['q'],d['ez'],d['k']) or 0)/25)
    z=r['z']; g=z['g']; ng=sum(x[1] for x in r['by'].values()); se=math.sqrt(float(os.environ.get('REST','2.0'))**2+(100*V.aM)**2*0.25/ng*1.2)
    E.append(dict(k=d['k'],s='neu',art=d['art'],r=d['r'],nr=d.get('nr'),np=d.get('np'),q=d['q'],ez=d['ez'],p=[round(x,4) for x in P],m=[round(V.mittel(P,i),4) for i in range(3)],lo=[round(V.drittel(P,i,V.S),4) for i in range(3)],ms=[round(x,2) for x in V.S],raw=round(raw(r),4),se=round(se,2),tv=round(tv(d['q'],d['ez']) if d['art']!='bekannt' else (V.LW.archwert(d['q'],d['ez'],d['k']) or 0),2),fs=round(z['d3']/g,3),a=round(z['f1']/z['n1'],3),b=round((sum(x[0] for x in r['by'].values())-z['f1'])/(g-z['n1']),3),t=round(z['t']/g,1),e=round(z['noB']/g,3)))
json.dump(E,open('neu7.json','w')); best={}
for o in E:
    v=o['m'][0]
    if o['k'] not in best or v>best[o['k']][0]: best[o['k']]=(v,o)
for v,o in sorted(best.values(),key=lambda x:(x[1]['art']=='bekannt',-x[1]['m'][0])):
    pp=sorted(zip(o['p'],[f['k'] for f in V.F])); L=Counter(o['q']); print(f"{o['art']:7s} {100*o['m'][0]:.1f} {100*o['m'][1]:.1f} {100*o['m'][2]:.1f} | Drittel {100*o['lo'][0]:.1f} | roh {100*o['raw']:.1f} | FS {100*o['fs']:.0f}% | 5er {100*serie(o['m'][0],5):.0f} | TV {o['tv']:.1f} | nr{o['nr']} {o['np']} | {o['k']} {o['ez']}\n     gut: "+', '.join(f'{k} {100*p:.0f}' for p,k in pp[::-1][:4])+' | schlecht: '+', '.join(f'{k} {100*p:.0f}' for p,k in pp[:4])+'\n     '+', '.join(f'{n} {de(q)}' for q,n in L.items()))
