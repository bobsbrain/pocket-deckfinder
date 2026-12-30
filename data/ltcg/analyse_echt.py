"""Prüft die Decks der Seite #analyse gegen das echte Turnierfeld und trägt das Ergebnis in app/analyse.json ein.
   python3 analyse_echt.py          fehlende Partien nachspielen, dann auswerten (bei jedem Turnier-Update über tool/update_tournaments.sh)
   python3 analyse_echt.py --nur    nur auswerten
   Je Liste entstehen: tw = erwartete Quote in Turnieren gegen das heutige Feld (geeichte Vorhersage), tse = ihr Fehler, bek = bekanntes Turnierdeck, nach dem gerechnet wurde (sonst null)
     real = [Siege, Niederlagen, Unentschieden, Listen] aller echten Turnierlisten mit genau diesen Pokémon (Vorstufen zählen nicht), rw/rse = daraus geschätzte Quote gegen das heutige Feld,
     bereinigt um Spielstärke und Gegner (erst ab MINP Partien)
   wr/first/sec bleiben die rohen Simulatorwerte aus tool/build_analyse.js. Die eigenen Partien liegen in analyse_sim.json: {KI: {Deck: {Gegner: [Siege, Partien]}}}, geschichtet nach heutigem Anteil, mindestens MINDEST je Gegner."""
import os; WURZEL=os.path.abspath(__file__).rsplit('/',3)[0]+'/'
import json,math,subprocess,sys,tempfile
from collections import Counter,defaultdict
os.chdir(WURZEL+'data/ltcg')
from vorhersage6 import Vorhersage6,sg,lg
from rauschen import Rauschen
ZIEL=WURZEL+'app/analyse.json'; SIM='analyse_sim.json'; JE=2000; MINDEST=40; MINP=60; REST=2.0; REST_NEU=2.4; ABZUG_NEU=1.0
KI={'d':('v5d.json',{"beam":14,"depth":10,"smp":2,"maxN":1000,"ds":4,"ef":7,"nch":1,"mz":3}),'b':('v5b.json',{"beam":8,"depth":10,"smp":2,"maxN":500,"ds":4,"ef":7,"nch":1,"mz":3})}
A=json.load(open(ZIEL)); V=Vorhersage6(); F=V.F; TW=sum(f['w'] for f in F); key=lambda q,ez:','.join(map(str,sorted(q)))+'|'+','.join(map(str,sorted(ez)))
D={}
for x in [l for k in A['kerne'] for l in k['listen']]+A['typen']: D.setdefault(key(x['q'],x['ez']),[]).append(x)
U=json.load(open(SIM)) if os.path.exists(SIM) else {}
soll={f['k']:max(MINDEST,round(JE*f['w']/TW)) for f in F}
if '--nur' not in sys.argv:
    for ki,(netz,cfg) in KI.items():
        u=U.setdefault(ki,{}); L=[k for k in D if any(u.get(k,{}).get(g,[0,0])[1]<MINDEST*.7 for g in soll)]
        if not L: print('KI',ki,'nichts nachzuspielen'); continue
        neu=[f for f in F if any(u.get(k,{}).get(f['k'],[0,0])[1]<MINDEST*.7 for k in L)]; n=sum(soll[f['k']] for f in neu)
        with tempfile.TemporaryDirectory() as t:
            json.dump([dict(k=k,q=D[k][0]['q'],ez=D[k][0]['ez']) for k in L],open(t+'/l.json','w')); json.dump([dict(f,w=soll[f['k']]) for f in neu],open(t+'/f.json','w'))
            subprocess.run(['node',WURZEL+'sim/listentest.js',t+'/l.json',t+'/f.json',t+'/a.json',str(n)],check=True,env=dict(os.environ,LWF=netz,CFG=json.dumps(cfg),SEED=os.environ.get('SEED','8123')))
            for i,j,_,w,m in json.load(open(t+'/a.json')): y=u.setdefault(L[i],{}).setdefault(neu[j]['k'],[0,0]); y[0]+=w; y[1]+=m
        U[ki]={k:v for k,v in u.items() if k in D}; json.dump(U,open(SIM,'w'),separators=(',',':'))
# ---- echte Turnierlisten mit denselben Pokémon
C={c['q']:c for c in json.load(open(WURZEL+'app/cards.json'))}; NM={}
for c in C.values(): NM.setdefault(c['n'],c)
def fin(q): # wie in zusatz.py: Pokémon ohne ihre Vorstufen
    m={C[x]['n']:C[x] for x in q if x<1e7}; pre=set()
    for c in m.values():
        f=c.get('f')
        while f and f not in pre: pre.add(f); f=(NM.get(f) or {}).get('f')
    return frozenset(n for n in m if n not in pre)
SK=json.load(open('skill6.json')); OWN=json.load(open('eichung6.json'))['own']; ges=defaultdict(lambda:[0,0,0,0]); PA=defaultdict(list); LB=defaultdict(Counter); WF={fin(x['q']) for v in D.values() for x in v}
for datei in ('alle.json','alle_alt.json'):
    X=json.load(open(datei)); L=X['L']; G=[fin(l[3]) if l[3] else None for l in L]
    for l,g in zip(L,G):
        if g in WF: r=ges[g]; r[0]+=l[7]; r[1]+=l[8]; r[2]+=l[9]; r[3]+=1; LB[g][l[1]]+=1
    for a,b,y in X['M']:
        for u,v,z in ((a,b,y),(b,a,1-y)):
            if G[u] in WF and G[v]!=G[u]: PA[G[u]].append((z,SK.get(L[u][2],0)-SK.get(L[v][2],0)-OWN.get(L[v][0]+'|'+(L[v][1] or ''),-0.1)))
def echt(g): # Stärke b so, dass die erwarteten Siege den echten entsprechen; dann Mittel gegen das heutige Feld
    P=PA[g]
    if len(P)<MINP: return None
    s=sum(z for z,_ in P); b=0.0
    for _ in range(40): p=[sg(b+o) for _,o in P]; h=sum(x*(1-x) for x in p); b+=max(-1,min(1,(s-sum(p))/h))
    m=sum(f['w']*sg(b-V.feld_own(f['k'])) for f in F)/TW; return round(100*m,1),round(100*m*(1-m)/math.sqrt(h),1),len(P)
Z=json.load(open('zusatz.json'))['a']; N=Counter(l[1] for l in json.load(open('alle.json'))['L']); R=Rauschen(V); MT=json.load(open('mutau.json'))
def bekannt(g): # Turnierdeck, dessen Namen alle vorkommen und bei dem alle übrigen Pokémon üblich sind
    K=[k for k,z in Z.items() if set(k.split(' + '))<=g and g-set(k.split(' + '))<=set(z) and OWN.get(V.st+'|'+k) is not None]; return max(K,key=lambda k:N[k]) if K else None
BE=json.load(open('bestand.json')); erg=[]
for k,xs in D.items():
    a,b=U['d'][k],U['b'][k]; q,ez=xs[0]['q'],xs[0]['ez']; g=fin(q); rec={'by':{}}
    for f in F: (w,n),(w2,n2)=a[f['k']],b[f['k']]; m=n+n2; rec['by'][f['k']]=[(w/n+w2/n2)/2*m,m]
    roh=100*sum(f['w']*rec['by'][f['k']][0]/rec['by'][f['k']][1] for f in F)/TW; arch=bekannt(g)
    if arch: na=BE.get(arch,{}); t=100*V.mittel(V.liste(rec,arch=arch,ng=na.get('w',0)+na.get('l',0)+na.get('t',0)),0); se=REST
    else: m0=100*V.mittel(V.neu(rec,q,ez=ez),0); sd=R.sd(rec,q,ez); kk=MT['tau']**2/(MT['tau']**2+sd**2); t=MT['mu']+kk*(m0-MT['mu'])-ABZUG_NEU; se=math.hypot(REST_NEU,sd*kk)
    e=echt(g)
    for x in xs: x.update(tw=round(t,1),tse=round(se,1),bek=arch,real=ges[g][:] if ges[g][3] else [0,0,0,0]); x['rw'],x['rse']=(e[0],e[1]) if e else (None,None)
    erg.append((t,se,roh,xs[0]['wr'],arch,ges[g],e,xs[0]['name'],sorted(g),LB[g].most_common(2)))
A['echt']={'stand':max(l[4] for l in json.load(open('alle.json'))['L'])[:10],'partien':sum(n for u in U.values() for d in u.values() for _,n in d.values()),'decks':len(D),'gegner':len(F)}
json.dump(A,open(ZIEL,'w'),ensure_ascii=False,separators=(',',':'))
print('erwartet | Simulator hier | Simulator analyse.json | bekannt | echte Bilanz S-N-U, Listen | echt bereinigt (Fehler, Partien) | Liste')
for t,se,roh,wr,arch,r,e,n,g,lb in sorted(erg,key=lambda o:-o[0]): print(f'{t:5.1f} ±{se:.1f} | {roh:5.1f} | {wr:5.1f} | {arch or "-":32s} | {r[0]}-{r[1]}-{r[2]}, {r[3]} | {e or "-"} | {n}')
