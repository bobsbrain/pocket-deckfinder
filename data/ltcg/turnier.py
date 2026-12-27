"""Turniermodell prüfen: Schweizer System mit gleich vielen Niederlagen gegeneinander, Decks und Spielerstärke entwickeln sich von Runde zu Runde.
   1) Streuung der Spielerstärke (Evidenz), 2) Aufbau echter Turniere, 3) Vorhersage der Top-8-Quote je Deck gegen echte Endstände (C2, C1)."""
import os; WURZEL=os.path.abspath(__file__).rsplit('/',3)[0]+'/'
import os
os.environ.setdefault('OMP_NUM_THREADS','1'); os.environ.setdefault('OPENBLAS_NUM_THREADS','1')
import sys; sys.path.insert(0,WURZEL+'py')
import json,math,time,glob,numpy as np,scipy.sparse as sp
from scipy.optimize import minimize
from scipy.sparse.linalg import splu
from collections import Counter,defaultdict
t0=time.time(); sg=lambda x:1/(1+np.exp(-x)); lg=lambda p:np.log(p/(1-p))
A=json.load(open('alle.json')); L,M=A['L'],A['M']
# 1) Evidenz für die Streuung der Spielerstärke, C2 und C1 zusammen
cnt=Counter((l[0],l[1]) for l in L if l[1]); keys={k:i for i,k in enumerate(k for k,n in cnt.items() if n>=2)}; pl={}; [pl.setdefault(l[2],len(pl)) for l in L]; nd=len(keys); P=len(pl)
r,c,v,y=[],[],[],[]
for n,(a,b,x) in enumerate(M):
    for i,s in ((a,1),(b,-1)):
        k=(L[i][0],L[i][1])
        if k in keys: r.append(n); c.append(keys[k]); v.append(s)
        r.append(n); c.append(nd+pl[L[i][2]]); v.append(s)
    y.append(x)
X=sp.csr_matrix((v,(r,c)),shape=(len(M),nd+P),dtype=float); y=np.array(y,float); ev={}
for sd in (0.2,0.3,0.36,0.42,0.5):
    lam=np.concatenate([np.full(nd,1/0.2**2),np.full(P,1/sd**2)])
    def f(w):
        z=X@w; p=sg(z); return (np.logaddexp(0,z)-y*z).sum()+0.5*(lam*w*w).sum(), X.T@(p-y)+lam*w
    w=minimize(f,np.zeros(nd+P),jac=True,method='L-BFGS-B',options=dict(maxiter=500)).x; z=X@w; p=sg(z); H=(X.T@sp.diags(p*(1-p))@X+sp.diags(lam)).tocsc(); lu=splu(H); ev[sd]=-(np.logaddexp(0,z)-y*z).sum()-0.5*(lam*w*w).sum()+0.5*np.log(lam).sum()-0.5*np.log(np.abs(lu.U.diagonal())).sum()
print('Streuung der Spielerstärke, Evidenz:',{k:round(v-max(ev.values()),1) for k,v in ev.items()},f'{time.time()-t0:.0f}s')
# 2) Aufbau echter Turniere
T={}; 
for f in glob.glob('pa/*.json')[:400]:
    try: J=json.load(open(f))
    except Exception: continue
    if not isinstance(J,list) or not J: continue
    ph=defaultdict(set); ko=Counter()
    for m in J: ph[m.get('phase')].add(m.get('round')); 
    T[os.path.basename(f)[:-5]]={k:len(v) for k,v in ph.items()}
sz={a['id']:a['players'] for a in json.load(open('tournaments.json'))}
b=defaultdict(Counter)
for t,x in T.items():
    n=sz.get(t,0); k='32-63' if 32<=n<64 else '64-127' if 64<=n<128 else '128-255' if 128<=n<256 else '256+' if n>=256 else '<32'; b[k][tuple(sorted((str(p),r) for p,r in x.items()))]+=1
for k in ('<32','32-63','64-127','128-255','256+'): print(k,b[k].most_common(5))
