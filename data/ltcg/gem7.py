"""Versteckte Decks, Schritt 2: eigene Stärke jedes Kerns aus seinen echten Partien in allen Heimatsets (Vorwissen = geeichter Simulator), dann Aussicht gegen das heutige Feld.
   python3 gem7.py kand            -> gem7/kand.json (Listen für umfeld.js: node umfeld.js gem7/kand.json feld_c2.json gem7/umf.json 8)
   python3 gem7.py [umf.json]      -> gem.json (Format wie rang.json) und Rangliste
   env SD = Streuung der eigenen Stärke (Logit), DIR_ = Ordner der Heimat-Simulation (auch für die Ausgabe), KERNE = Liste der Kerne"""
import os; WURZEL=os.path.abspath(__file__).rsplit('/',3)[0]+'/'
import json,sys,os,math
from collections import defaultdict
sys.path.insert(0,WURZEL+'py')
from vorhersage6 import Vorhersage6,sg,lg
from vorhersage import serie
from kand3 import kern
from set_cfg import MODEL_SETS
SETS=tuple(MODEL_SETS); DIR=os.environ.get('DIR_','gem7'); SD=float(os.environ.get('SD','0.09')); V=Vorhersage6(); K=json.load(open(os.environ.get('KERNE','gem7/kerne.json'))); key=lambda q,ez:','.join(map(str,sorted(q)))+'|'+','.join(map(str,sorted(ez)))
if len(sys.argv)>1 and sys.argv[1]=='kand':
    O=[dict(k=k['k'],q=x['q'],ez=k['ez'],s=max(x['s'],key=x['s'].get),r=n) for k in K for n,x in enumerate(k['lists'][:int(os.environ.get('NLI','1'))])]; json.dump(O,open(DIR+'/kand.json','w')); print(len(O),'Listen'); sys.exit()
A=json.load(open('alle.json')); B=json.load(open('alle_alt.json')); o=len(A['L']); L=A['L']+B['L']; M=[tuple(m) for m in A['M']]+[(a+o,b+o,x) for a,b,x in B['M']]; SK=json.load(open('skill6.json')); aM,aD,T2=V.aM,V.aD,V.t2; own=V.E['own']; sA=V.E['simA']; IDX={k['k']:i for i,k in enumerate(K)}
KE=[IDX.get('Kern: '+' + '.join(sorted(kern(l[3])))) if l[3] and len(l[3])==20 else None for l in L]
Z={} # (Kern, Set, Gegner) -> Logit ohne eigene Stärke ; Rauschen der Simulation je Kern und Set
for s in SETS:
    f=f'{DIR}/{s}_sim.json'
    if not os.path.exists(f): continue
    KN=json.load(open(f'{DIR}/{s}_kn.json')); by=defaultdict(dict)
    for kk,(w,n) in json.load(open(f)).items(): j,i=map(int,kk.split(',')); by[i][j]=(n-w,n)
    for i,b in by.items():
        z={j:lg((w+1)/(n+2)) for j,(w,n) in b.items()}; v={j:1/(n*((w+1)/(n+2))*(1-(w+1)/(n+2))) for j,(w,n) in b.items()}; g={j:1/(v[j]+T2) for j in b}; Aj={j:sA[s+'|'+KN[j]['k']][0] for j in b}; a=sum(g[j]*(z[j]+Aj[j]) for j in b)/sum(g.values()); mk=V.merkmale(KN[i]['q'])
        for j in b: Z[(IDX[KN[i]['k']],s,KN[j]['k'])]=V.aN*a+V.cN-aM*Aj[j]+aD*(z[j]-(a-Aj[j]))*T2/(T2+v[j])+mk-own[s+'|'+KN[j]['k']]
        Z[(IDX[KN[i]['k']],s,None)]=V.aN*a+V.cN+mk
R=[[0.0,1/SD**2,0,0.0] for _ in K]; RS=[defaultdict(lambda:[0,0.0,0.0]) for _ in K]
for a,b,x in M:
    for u,v,y in ((a,b,x),(b,a,1-x)):
        c=KE[u]
        if c is None: continue
        s=L[u][0]; z=Z.get((c,s,L[v][1]))
        if z is None:
            z=Z.get((c,s,None))
            if z is None or not L[v][1]: continue
        p=sg(z+SK.get(L[u][2],0)-SK.get(L[v][2],0)); r=R[c]; r[0]+=y-p; r[1]+=p*(1-p); r[2]+=1; r[3]+=p; t=RS[c][s]; t[0]+=1; t[1]+=y; t[2]+=p
own_=[(r[0]/r[1],1/math.sqrt(r[1]),r[2]) for r in R]
U=json.load(open(sys.argv[1] if len(sys.argv)>1 else 'gem7/umf.json')); O=[]; TW=sum(f['w'] for f in V.F)
for c,k in enumerate(K):
    ls=[(x,U.get(key(x['q'],k['ez']))) for x in k['lists']]; ls=[(x,r) for x,r in ls if r and all(f['k'] in r['by'] for f in V.F)]
    if not ls: continue
    ow,se,n=own_[c]; pool={f['k']:[sum(r['by'][f['k']][0] for _,r in ls),sum(r['by'][f['k']][1] for _,r in ls)] for f in V.F}; ng=sum(x[1] for x in pool.values()); P=[sg(lg(x)+ow) for x in V.neu({'by':pool},ls[0][0]['q'])]; MS=list(V.S)
    for x,r in ls:
        z=r['z']; g=z['g']; raw=sum(f['w']*r['by'][f['k']][0]/r['by'][f['k']][1] for f in V.F)/TW
        O.append(dict(k=k['k'],s=max(x['s'],key=x['s'].get),q=x['q'],ez=k['ez'],p=[round(y,4) for y in P],m=[round(V.mittel(P,i),4) for i in range(3)],lo=[round(V.drittel(P,i,MS),4) for i in range(3)],ms=[round(y,2) for y in MS],raw=round(raw,4),se=round(math.sqrt((25*se)**2+(aM*100)**2*0.25/ng+1.5**2),2),own=round(25*ow,2),lx=0.0,ln=0,gn=n,n=x['n'],pl=x['pl'],rec=[x['w'],x['l'],x['e']],best=x['best'],arec=[round(k['w']),k['m']-round(k['w'])],an=k['n'],asp=k['sp'],aset=k['s'],sets=sorted(x['s']),fs=round(z['d3']/g,3),a=round(z['f1']/z['n1'],3),b=round((sum(y[0] for y in r['by'].values())-z['f1'])/(g-z['n1']),3),t=round(z['t']/g,1),e=round(z['noB']/g,3)))
json.dump(O,open(DIR+'/gem.json','w')); best={}
for o in O:
    if o['k'] not in best or o['raw']>best[o['k']]['raw']: best[o['k']]=o
print('heute Trend gleich | schl. Drittel | ± | roh | eigene Stärke | echt/erwartet je Set')
for o in sorted(best.values(),key=lambda o:-o['m'][0])[:int(os.environ.get('TOP','60'))]: c=IDX[o['k']]; print(f"{100*o['m'][0]:5.1f} {100*o['m'][1]:5.1f} {100*o['m'][2]:5.1f} | {100*o['lo'][0]:5.1f} | ±{o['se']:.1f} | {100*o['raw']:5.1f} | {o['own']:+.1f} | {o['an']}L {o['asp']}S {o['arec'][0]}:{o['arec'][1]} "+' '.join(f"{s} {100*t[1]/t[0]:.0f}/{100*t[2]/t[0]:.0f}(n{t[0]})" for s,t in RS[c].items())+f" | FS {100*o['fs']:.0f}% | {o['k'][6:]}")
