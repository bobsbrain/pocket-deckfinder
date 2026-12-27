"""Lohnt es sich, bei einem Deck zu bleiben? Erfahrung mit demselben Archetyp (frühere Turniere) gegen Siegchance, bei gleicher Spielerstärke, gleichem Deck und gleicher Turniererfahrung.
   python3 treue.py -> treue.json"""
import os; WURZEL=os.path.abspath(__file__).rsplit('/',3)[0]+'/'
import os
os.environ.setdefault('OMP_NUM_THREADS','1'); os.environ.setdefault('OPENBLAS_NUM_THREADS','1')
import sys; sys.path.insert(0,WURZEL+'py')
import json,math,time,numpy as np,scipy.sparse as sp
from scipy.optimize import minimize
from scipy.sparse.linalg import splu
from collections import Counter,defaultdict
t0=time.time(); sg=lambda x:1/(1+np.exp(-x))
A=json.load(open('alle.json')); L,M=A['L'],[tuple(m) for m in A['M']]; B=json.load(open('alle_alt.json')); o=len(L); L=L+B['L']; M=M+[(a+o,b+o,x) for a,b,x in B['M']]
cnt=Counter((l[0],l[1]) for l in L if l[1]); keys={k:i for i,k in enumerate(k for k,n in cnt.items() if n>=2)}; pl={}; [pl.setdefault(l[2],len(pl)) for l in L]; nd=len(keys); P=len(pl)
a=np.array([m[0] for m in M]); b=np.array([m[1] for m in M]); y=np.array([float(m[2]) for m in M]); N=len(M)
dk=np.array([keys.get((l[0],l[1]),-1) for l in L]); pk=np.array([pl[l[2]] for l in L]); tid={}; tk=np.array([tid.setdefault(l[11],len(tid)) for l in L]); rng=np.random.default_rng(3); falt=rng.integers(0,5,len(tid))[tk[a]]
# Erfahrung: frühere Turniere (nach Datum) desselben Menschen insgesamt und mit demselben Archetyp, letztes Deck gleich?
O=sorted(range(len(L)),key=lambda i:(L[i][4],L[i][11])); ges=Counter(); mit=Counter(); letzt={}; T=np.zeros(len(L),int); E=np.zeros(len(L),int); W=np.zeros(len(L),int); set1=set()
tage=defaultdict(list)
for i in O: tage[L[i][4]].append(i)
for d in sorted(tage):
    for i in tage[d]:
        p,k=L[i][2],L[i][1]; T[i]=ges[p]; E[i]=mit[p,k]; W[i]=0 if p not in letzt else 1 if letzt[p]==k else -1
    for i in tage[d]:
        p,k=L[i][2],L[i][1]; ges[p]+=1; mit[p,k]+=1; letzt[p]=k
ke=lambda e:0 if e==0 else 1 if e==1 else 2 if e<=3 else 3 if e<=7 else 4 if e<=15 else 5
kt=lambda t:0 if t==0 else 1 if t<=3 else 2 if t<=10 else 3 if t<=30 else 4 if t<=80 else 5
KE=np.array([ke(x) for x in E]); KT=np.array([kt(x) for x in T]); NE=['noch nie','1 Turnier','2-3','4-7','8-15','16+']
def mat(spalten,n,m):
    r,c,v=[],[],[]
    for (col,val) in spalten:
        ok=col>=0; r.append(np.nonzero(ok)[0]); c.append(col[ok]); v.append(val[ok])
    return sp.csr_matrix((np.concatenate(v),(np.concatenate(r),np.concatenate(c))),shape=(n,m))
def fit(X,y,lam):
    def f(w):
        z=X@w; p=sg(z); return (np.logaddexp(0,z)-y*z).sum()+0.5*(lam*w*w).sum(), X.T@(p-y)+lam*w
    return minimize(f,np.zeros(X.shape[1]),jac=True,method='L-BFGS-B',options=dict(maxiter=800)).x
S=np.zeros((N,2)); npart=np.zeros((N,2)); lam0=np.concatenate([np.full(nd,1/0.25**2),np.full(P,1/0.4**2)])
for k in range(5):
    tr=np.nonzero(falt!=k)[0]; te=np.nonzero(falt==k)[0]; n=len(tr); e=np.ones(n); X=mat([(dk[a[tr]],e),(dk[b[tr]],-e),(nd+pk[a[tr]],e),(nd+pk[b[tr]],-e)],n,nd+P); w=fit(X,y[tr],lam0); sk=w[nd:]; S[te,0]=sk[pk[a[te]]]; S[te,1]=sk[pk[b[te]]]; z=np.bincount(np.concatenate([pk[a[tr]],pk[b[tr]]]),minlength=P); npart[te,0]=z[pk[a[te]]]; npart[te,1]=z[pk[b[te]]]
use=np.arange(N); n=len(use); e=np.ones(n)
def lauf(use,name,extra=None):
    n=len(use); e=np.ones(n); c0=nd+1; sp_=[(dk[a[use]],e),(dk[b[use]],-e),(np.full(n,nd),S[use,0]-S[use,1])]
    f=lambda K,off:[(np.where(K[a[use]]>0,off+K[a[use]]-1,-1),e),(np.where(K[b[use]]>0,off+K[b[use]]-1,-1),-e)]
    sp_+=f(KE,c0)+f(KT,c0+5); m=c0+10; X=mat(sp_,n,m); lam=np.concatenate([np.full(nd,1/0.2**2),np.full(11,1e-4)]); w=fit(X,y[use],lam); p=sg(X@w); H=(X.T@sp.diags(p*(1-p))@X+sp.diags(lam)).tocsc(); lu=splu(H); r=[]
    for i in range(10):
        v=np.zeros(m); v[c0+i]=1; r.append((w[c0+i]*25,math.sqrt(lu.solve(v)[c0+i])*25))
    zahl=np.bincount(np.concatenate([KE[a[use]],KE[b[use]]]),minlength=6); print(f'== {name}: {n} Partien, Steigung der Stärke {w[nd]:.2f}'); print('  Erfahrung mit dem Deck (Punkte gegenüber dem ersten Mal):',' | '.join(f'{NE[i+1]}: {r[i][0]:+.1f} ±{1.96*r[i][1]:.1f} (n {zahl[i+1]})' for i in range(5))); print('  Turniererfahrung insgesamt:',' | '.join(f'{x[0]:+.1f} ±{1.96*x[1]:.1f}' for x in r[5:])); return r
R=lauf(use,'alle Partien'); u2=np.nonzero((npart[:,0]>=30)&(npart[:,1]>=30))[0]; R2=lauf(u2,'nur Leute mit mindestens 30 weiteren Partien')
# im selben Menschen: Paare Mensch x Archetyp mit mindestens 6 Turnieren als eigener Effekt
cp=Counter((l[2],l[1]) for l in L); pa={}; ppk=np.array([pa.setdefault((l[2],l[1]),len(pa)) if cp[l[2],l[1]]>=6 else -1 for l in L]); print('Paare Mensch x Deck mit 6+ Turnieren:',len(pa))
n=N; e=np.ones(n); c0=nd+P; q0=c0+len(pa); f=lambda K,off,i0=1:[(np.where(K[a]>=i0,off+K[a]-i0,-1),e),(np.where(K[b]>=i0,off+K[b]-i0,-1),-e)]
X=mat([(dk[a],e),(dk[b],-e),(nd+pk[a],e),(nd+pk[b],-e),(np.where(ppk[a]>=0,c0+ppk[a],-1),e),(np.where(ppk[b]>=0,c0+ppk[b],-1),-e)]+f(KE,q0)+f(KT,q0+5),n,q0+10); lam=np.concatenate([np.full(nd,1/0.25**2),np.full(P,1/0.35**2),np.full(len(pa),1/0.25**2),np.full(10,1e-4)]); w=fit(X,y,lam); p=sg(X@w); H=(X.T@sp.diags(p*(1-p))@X+sp.diags(lam)).tocsc(); lu=splu(H); r=[]
for i in range(10):
    v=np.zeros(X.shape[1]); v[q0+i]=1; r.append((w[q0+i]*25,math.sqrt(lu.solve(v)[q0+i])*25))
print('== im selben Menschen, eigener Effekt je Mensch und je Mensch x Deck'); print('  Erfahrung mit dem Deck:',' | '.join(f'{NE[i+1]}: {r[i][0]:+.1f} ±{1.96*r[i][1]:.1f}' for i in range(5))); print('  insgesamt:',' | '.join(f'{x[0]:+.1f} ±{1.96*x[1]:.1f}' for x in r[5:]))
json.dump(dict(alle=R,geübt=R2,innen=r),open('treue.json','w')); print(f'{time.time()-t0:.0f}s')
