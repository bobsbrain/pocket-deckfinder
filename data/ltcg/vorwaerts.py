"""Vorwärtsprobe: Hätte das Modell mit dem Wissen von damals die jüngsten Turniere vorhergesagt? python3 vorwaerts.py [letzter Tag, der bekannt sein darf, z. B. 2026-12-22]  -> vorwaerts.json
   Eicht in einem Zwischenordner nur mit älteren Partien neu (modell6.py) und vergleicht die Vorhersage mit allen Partien danach. Ohne Angabe beginnt die Probe so spät, dass mindestens 3.500 Partien des jüngsten Sets danach liegen.
   Ergebnis: von, ende, n Partien, decks (ab 100 Partien), r = Korrelation der Siegquoten je Deck, abw = mittlere Abweichung in Punkten, zufall = Abweichung, die bei dieser Zahl von Partien schon der Zufall erzeugt, steig/duell = Steigung mit Fehler (1 = genau richtig)"""
import os,sys,json,math,io,shutil,tempfile,subprocess,contextlib
from collections import Counter
W=os.path.abspath(__file__).rsplit('/',3)[0]+'/'; H=W+'data/ltcg/'; D=json.load(open(H+'alle.json')); L2,M2=D['L'],D['M']; SET=max(L2,key=lambda l:l[4])[0]
tage=Counter(L2[a][4] for a,b,x in M2 if L2[a][0]==SET); T=sys.argv[1] if len(sys.argv)>1 else None
if not T:
    s=0
    for t in sorted(tage,reverse=True):
        if s>=3500: T=t; break
        s+=tage[t]
Z0=tempfile.mkdtemp(prefix='vorwaerts-'); O=Z0+'/data/ltcg/'; os.makedirs(O); os.symlink(W+'app',Z0+'/app')
try:
    for f in os.listdir(H):
        if f not in ('alle.json','eichung6.json','skill6.json','modell6.py','__pycache__'): os.symlink(H+f,O+f)
    shutil.copy(H+'modell6.py',O); neu={}; N=[]
    for i,l in enumerate(L2):
        if l[4]<=T: neu[i]=len(N); N.append(l)
    json.dump({**D,'L':N,'M':[[neu[a],neu[b],y] for a,b,y in M2 if a in neu and b in neu]},open(O+'alle.json','w')); os.chdir(O); os.environ.update(SIMS='s910',OMP_NUM_THREADS='2',OPENBLAS_NUM_THREADS='2',SDS='[{"mon":0.035,"stage":0.015,"arch":0.05,"rest":0.045,"lw":1.0}]')
    subprocess.run([sys.executable,'modell6.py'],check=True,stdout=subprocess.DEVNULL); sys.argv=['modell6.py']; src=open('modell6.py').read().split("PR=[(i,j,w/n,n,o/n)")[0].replace('__file__',repr(O+'modell6.py'))
    with contextlib.redirect_stdout(io.StringIO()): exec(src)
    E=json.load(open('eichung6.json')); SK6=json.load(open('skill6.json'))
finally: os.chdir(H); shutil.rmtree(Z0)
aM,aD=E['aM'][0],E['aD'][0]; own=lambda k:E['own'].get(SET+'|'+k,0.0); R=[]
for a,b,x in M2:
    if L2[a][0]!=SET or L2[a][4]<=T: continue
    ka,kb=L2[a][1],L2[b][1]; i,j=ix.get((SET,ka)),ix.get((SET,kb)) # ix: Decks der Eichung (aus modell6.py)
    if i is None or j is None or i==j: continue
    s=1
    if i>j: i,j,s=j,i,-1
    if (i,j) not in Z: continue
    R.append((x,s*aM*Z[(i,j)][0][0]+own(ka)-own(kb),s*aD*Z[(i,j)][1][0],SK6.get(L2[a][2],0)-SK6.get(L2[b][2],0),ka,kb))
y=np.array([r[0] for r in R]); X=np.array([r[1:4] for r in R]); b=np.zeros(3)
for _ in range(20): p=sg(X@b); I=(X*(p*(1-p))[:,None]).T@X; b=b+np.linalg.solve(I,X.T@(y-p))
se=np.sqrt(np.diag(np.linalg.inv(I))); Q={}
for r in R:
    for k,v,o in ((r[4],r[0],1),(r[5],1-r[0],-1)): q=Q.setdefault(k,[0,0,0]); q[0]+=1; q[1]+=v; q[2]+=sg(o*(r[1]+r[2]+r[3]))
G=sorted([(k,*q) for k,q in Q.items() if q[0]>=100],key=lambda t:-t[3]/t[1]); w=np.array([g[1] for g in G],float); e=np.array([g[2]/g[1] for g in G]); v=np.array([g[3]/g[1] for g in G]); mv,me=(w*v).sum()/w.sum(),(w*e).sum()/w.sum()
aus=dict(bis=T,von=min(t for t in tage if t>T),ende=max(tage),n=len(R),decks=len(G),r=round(float((w*(v-mv)*(e-me)).sum()/math.sqrt((w*(v-mv)**2).sum()*(w*(e-me)**2).sum())),2),abw=round(float(100*(w*abs(v-e)).sum()/w.sum()),1),zufall=round(float(100*(w*0.4/np.sqrt(w)).sum()/w.sum()),1),steig=[round(float(b[0]),2),round(float(se[0]),2)],duell=[round(float(b[1]),2),round(float(se[1]),2)])
json.dump(aus,open(H+'vorwaerts.json','w')); print(aus)
for k,n,wi,p in G: print(f"  {k[:40]:40s} {n:4d} Partien | vorhergesagt {100*p/n:.1f} | echt {100*wi/n:.1f} ±{50/math.sqrt(n):.1f}")
