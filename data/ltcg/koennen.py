"""Welche Decks belohnen gutes Spiel? Spielerstärke aus anderen Turnieren (5 Faltungen), dann Steigung der Spielerstärke je Archetyp (zufällige Effekte).
   python3 koennen.py -> koennen.json"""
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
cnt=Counter((l[0],l[1]) for l in L if l[1]); keys={k:i for i,k in enumerate(k for k,n in cnt.items() if n>=2)}; pl={}; [pl.setdefault(l[2],len(pl)) for l in L]; nd=len(keys)
a=np.array([m[0] for m in M]); b=np.array([m[1] for m in M]); y=np.array([float(m[2]) for m in M]); N=len(M)
dk=np.array([keys.get((l[0],l[1]),-1) for l in L]); pk=np.array([pl[l[2]] for l in L]); tid={}; tk=np.array([tid.setdefault(l[11],len(tid)) for l in L]); rng=np.random.default_rng(3); falt=rng.integers(0,5,len(tid))[tk[a]]
print(len(L),'Listen',N,'Partien',len(pl),'Leute',len(tid),'Turniere; Werte',Counter(y.tolist()),flush=True)
def mat(ix,spalten):
    r,c,v=[],[],[]
    for (col,val) in spalten:
        ok=col>=0; r.append(np.nonzero(ok)[0]); c.append(col[ok]); v.append(val[ok])
    return np.concatenate(r),np.concatenate(c),np.concatenate(v)
def fit(X,y,lam,x0=None):
    def f(b):
        z=X@b; p=sg(z); return (np.logaddexp(0,z)-y*z).sum()+0.5*(lam*b*b).sum(), X.T@(p-y)+lam*b
    return minimize(f,np.zeros(X.shape[1]) if x0 is None else x0,jac=True,method='L-BFGS-B',options=dict(maxiter=600)).x
P=len(pl); lam0=np.concatenate([np.full(nd,1/0.25**2),np.full(P,1/0.4**2)]); S=np.zeros((N,2)); npart=np.zeros((N,2)); e1=np.ones(N)
def X0(ix):
    r,c,v=mat(ix,[(dk[a[ix]],np.ones(len(ix))),(dk[b[ix]],-np.ones(len(ix))),(nd+pk[a[ix]],np.ones(len(ix))),(nd+pk[b[ix]],-np.ones(len(ix)))]); return sp.csr_matrix((v,(r,c)),shape=(len(ix),nd+P))
for k in range(5):
    tr=np.nonzero(falt!=k)[0]; te=np.nonzero(falt==k)[0]; w=fit(X0(tr),y[tr],lam0); sk=w[nd:]; S[te,0]=sk[pk[a[te]]]; S[te,1]=sk[pk[b[te]]]; z=np.bincount(np.concatenate([pk[a[tr]],pk[b[tr]]]),minlength=P); npart[te,0]=z[pk[a[te]]]; npart[te,1]=z[pk[b[te]]]; print('Faltung',k,f'{time.time()-t0:.0f}s',flush=True)
# Archetyp über alle Sets
arch={}; ak=np.array([arch.setdefault(l[1],len(arch)) if l[1] else -1 for l in L]); na=len(arch); an=list(arch)
use=np.nonzero((npart[:,0]>=10)&(npart[:,1]>=10))[0]; print('Partien mit bekannter Stärke beider Spieler:',len(use),'Streuung',S[use].std().round(3),flush=True)
ya=y[use]; sa,sb=S[use,0],S[use,1]
def X1(mit):
    n=len(use); col=[(dk[a[use]],np.ones(n)),(dk[b[use]],-np.ones(n)),(np.full(n,nd),sa-sb)]; 
    if mit: col+=[(np.where(ak[a[use]]>=0,nd+1+ak[a[use]],-1),sa),(np.where(ak[b[use]]>=0,nd+1+ak[b[use]],-1),-sb)]
    r,c,v=mat(use,col); return sp.csr_matrix((v,(r,c)),shape=(n,nd+1+(na if mit else 0)))
Xm=X1(True)
def laplace(tau):
    lam=np.concatenate([np.full(nd,1/0.2**2),[1e-6],np.full(na,1/tau**2)]); w=fit(Xm,ya,lam); z=Xm@w; p=sg(z); ll=-(np.logaddexp(0,z)-ya*z).sum()-0.5*(lam*w*w).sum(); H=(Xm.T@sp.diags(p*(1-p))@Xm+sp.diags(lam)).tocsc(); lu=splu(H); ld=np.log(np.abs(lu.U.diagonal())).sum(); return ll+0.5*np.log(lam).sum()-0.5*ld,w,H
R={}
for tau in (0.02,0.1,0.2,0.3,0.45):
    e,w,H=laplace(tau); R[tau]=e; print(f'tau {tau}: Evidenz {e:.2f}, Grundsteigung {w[nd]:.3f}  {time.time()-t0:.0f}s',flush=True)
best=max(R,key=R.get); e,w,H=laplace(best); lu=splu(H); n=Counter(); [n.update([x]) for x in ak[a[use]]]; [n.update([x]) for x in ak[b[use]]]
out=[]
for i in range(na):
    if n[i]<1200: continue
    ei=np.zeros(H.shape[0]); ei[nd+1+i]=1; se=math.sqrt(lu.solve(ei)[nd+1+i]); out.append((round(w[nd+1+i]/w[nd],3),round(se/w[nd],3),n[i],an[i]))
out.sort(reverse=True); json.dump(dict(tau=best,ev=R,steig=float(w[nd]),out=out),open('koennen.json','w')); print('bestes tau',best,'gegen fast 0:',round(R[best]-R[0.02],2))
for x in out[:14]+[('...',)]+out[-14:]: print(*x)
