"""Endbewertung der Vierer-Decks zusammen mit den besten bisherigen neuen Decks, Comebacks und bekannten Decks.
   python3 end8.py kand -> kand8.json ; python3 end8.py umf8_ab.json -> Tabelle und neu8.json (Format wie neu7.json)"""
import os; WURZEL=os.path.abspath(__file__).rsplit('/',3)[0]+'/'
import json,sys,math,os
from collections import Counter
D=WURZEL+'data/'; key=lambda q,ez:','.join(map(str,sorted(q)))+'|'+','.join(map(str,sorted(ez)))
if sys.argv[1]=='kand':
    KE={k['name']+'|'+','.join(map(str,k['ez'])):k for k in json.load(open(D+'kerne8b.json'))}; K=[]; seen=set()
    def add(k,q,ez,**x):
        if key(q,ez) in seen: return
        seen.add(key(q,ez)); K.append(dict(k=k,q=q,ez=ez,**x))
    for o in json.load(open(D+'opt8.json')):
        ke=KE.get(o['name']+'|'+','.join(map(str,o['ez'])),{})
        for z,b in enumerate(sorted(o['best'],key=lambda b:-(b['wr']+(b.get('bon') or 0)))[:2]): add(o['name'],b['q'],o['ez'],art=ke.get('art','vier'),r=z,wr=round(b['wr'],4),bon=b.get('bon'),nr=ke.get('nr'),np=None)
    n=len(K); E=json.load(open('neu7.json')); best={}
    for o in E:
        if o['k'] not in best or o['m'][0]>best[o['k']]['m'][0]: best[o['k']]=o
    B=sorted(best.values(),key=lambda o:-o['m'][0]); neu=[o for o in B if o['art'] not in ('bekannt','comeback') and o['k']!='Venomoth + Hoopa ex + Mega Sableye ex'][:6]; cb=[o for o in B if o['art']=='comeback'][:4]; bk=[o for o in B if o['art']=='bekannt'][:4]
    for o in neu+cb+bk: add(o['k'],o['q'],o['ez'],art=o['art'],r=o['r'],wr=None,nr=o['nr'],np=o['np'])
    json.dump(K,open('kand8.json','w')); print(n,'Vierer-Listen,',len(K),'Listen insgesamt'); sys.exit()
from vorhersage6 import Vorhersage6,sg,lg
from vorhersage import serie
V=Vorhersage6(); U=json.load(open(sys.argv[1])); K=json.load(open('kand8.json')); C=V.C; TW=sum(f['w'] for f in V.F); de=lambda q:C[q].get('d') or C[q]['n']; GEM={o['k']:o for o in json.load(open('gem.json'))}; E=[]; raw=lambda r:sum(f['w']*r['by'][f['k']][0]/r['by'][f['k']][1] for f in V.F)/TW
fl=[(d['wr'],raw(U[key(d['q'],d['ez'])])) for d in K if d.get('wr') and key(d['q'],d['ez']) in U and d['r']==0]; print('Auslese-Effekt des Optimierers (Punkte im Simulator):',round(100*sum(a-b for a,b in fl)/max(1,len(fl)),1))
for d in K:
    r=U.get(key(d['q'],d['ez']))
    if not r: continue
    if d['art']=='comeback': ow=GEM['Kern: '+d['k'][4:]]['own']/25; P=[sg(lg(x)+ow) for x in V.neu(r,d['q'],ez=d['ez'])]
    else: P=V.neu(r,d['q'],ez=d['ez']) if d['art']!='bekannt' else V.liste(r,arch=d['k'],extra=(V.LW.archwert(d['q'],d['ez'],d['k']) or 0)/25)
    z=r['z']; g=z['g']; ng=sum(x[1] for x in r['by'].values()); se=math.sqrt(float(os.environ.get('REST','1.5'))**2+(100*V.aM)**2*0.25/ng*1.2)
    E.append(dict(k=d['k'],s='neu',art=d['art'],r=d['r'],nr=d.get('nr'),np=d.get('np'),q=d['q'],ez=d['ez'],p=[round(x,4) for x in P],m=[round(V.mittel(P,i),4) for i in range(3)],lo=[round(V.drittel(P,i,V.S),4) for i in range(3)],ms=[round(x,2) for x in V.S],raw=round(raw(r),4),se=round(se,2),tv=round(V.LW.typwert(d['q'],d['ez']) or 0,2),fs=round(z['d3']/g,3),a=round(z['f1']/z['n1'],3),b=round((sum(x[0] for x in r['by'].values())-z['f1'])/(g-z['n1']),3),t=round(z['t']/g,1),e=round(z['noB']/g,3)))
json.dump(E,open('neu8.json','w')); best={}
for o in E:
    if o['k'] not in best or o['m'][0]>best[o['k']]['m'][0]: best[o['k']]=o
for o in sorted(best.values(),key=lambda o:-o['m'][0]):
    pp=sorted(zip(o['p'],[f['k'] for f in V.F])); print(f"{o['art']:8s} {100*o['m'][0]:.1f} {100*o['m'][1]:.1f} {100*o['m'][2]:.1f} | Drittel {100*o['lo'][0]:.1f} | roh {100*o['raw']:.1f} | FS {100*o['fs']:.0f}% | 5er {100*serie(o['m'][0],5):.0f} | TV {o['tv']:.1f} | nr{o['nr']} | {o['k']} {o['ez']}\n     gut: "+', '.join(f'{k} {100*p:.0f}' for p,k in pp[::-1][:4])+' | schlecht: '+', '.join(f'{k} {100*p:.0f}' for p,k in pp[:4])+'\n     '+', '.join(f'{n} {de(q)}' for q,n in Counter(o['q']).items()))
