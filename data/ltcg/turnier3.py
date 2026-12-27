"""Prüfung der Turnierrechnung über acht Sets: Deck- und Spielerstärke aus ANDEREN Turnieren, dann Chance auf die Endrunde je Teilnehmer gegen echte Endrunden."""
import os; WURZEL=os.path.abspath(__file__).rsplit('/',3)[0]+'/'
import os
os.environ.setdefault('OMP_NUM_THREADS','1'); os.environ.setdefault('OPENBLAS_NUM_THREADS','1')
import sys; sys.path.insert(0,WURZEL+'py')
import json,math,time,numpy as np,scipy.sparse as sp
from scipy.optimize import minimize
from collections import Counter,defaultdict
t0=time.time(); sg=lambda x:1/(1+np.exp(-x))
A=json.load(open('alle.json')); L,M=A['L'],[tuple(m) for m in A['M']]; B=json.load(open('alle_alt.json')); o=len(L); L=L+B['L']; M=M+[(a+o,b+o,x) for a,b,x in B['M']]
cnt=Counter((l[0],l[1]) for l in L if l[1]); keys={k:i for i,k in enumerate(k for k,n in cnt.items() if n>=2)}; pl={}; [pl.setdefault(l[2],len(pl)) for l in L]; nd=len(keys); P=len(pl)
a=np.array([m[0] for m in M]); b=np.array([m[1] for m in M]); y=np.array([float(m[2]) for m in M]); dk=np.array([keys.get((l[0],l[1]),-1) for l in L]); pk=np.array([pl[l[2]] for l in L]); tid={}; tk=np.array([tid.setdefault(l[11],len(tid)) for l in L]); rng=np.random.default_rng(5); fold=rng.integers(0,6,len(tid)); lam=np.concatenate([np.full(nd,1/0.2**2),np.full(P,1/0.34**2)])
def mat(ix):
    n=len(ix); e=np.ones(n); r=np.arange(n); R,C,V=[],[],[]
    for col,v in ((dk[a[ix]],e),(dk[b[ix]],-e),(nd+pk[a[ix]],e),(nd+pk[b[ix]],-e)):
        ok=col>=0; R.append(r[ok]); C.append(col[ok]); V.append(v[ok])
    return sp.csr_matrix((np.concatenate(V),(np.concatenate(R),np.concatenate(C))),shape=(n,nd+P))
TH=np.zeros(len(L)); TD=np.zeros(len(L)); mf=fold[tk[a]]
for k in range(6):
    ix=np.nonzero(mf!=k)[0]; X=mat(ix); yy=y[ix]
    def f(w):
        z=X@w; p=sg(z); return (np.logaddexp(0,z)-yy*z).sum()+0.5*(lam*w*w).sum(), X.T@(p-yy)+lam*w
    w=minimize(f,np.zeros(nd+P),jac=True,method='L-BFGS-B',options=dict(maxiter=500)).x; te=np.nonzero(fold[tk]==k)[0]; TD[te]=np.where(dk[te]>=0,w[np.maximum(dk[te],0)],0); TH[te]=TD[te]+w[nd+pk[te]]
print('Stärken fertig',f'{time.time()-t0:.0f}s',flush=True)
nach=defaultdict(list); [nach[l[11]].append(i) for i,l in enumerate(L)]
def aus(th,R,K,n):
    """Chance auf die Top K von n je Teilnehmer (th deckt alle mit Liste ab, Rest gilt als gleich verteilt)"""
    Q=sg(th[:,None]-th[None,:]); m=len(th); c=[np.ones(m)]
    for r in range(R):
        neu=[np.zeros(m) for _ in range(r+2)]
        for l,x in enumerate(c):
            q=Q@(x/x.sum()); neu[l]+=x*q; neu[l+1]+=x*(1-q)
        c=neu
    p=np.zeros(m); rest=K*m/n
    for x in c:
        f=min(1,rest/x.sum()); p+=f*x; rest-=f*x.sum()
        if rest<=1e-9: break
    return p
PR,RE,DO=[],[],[]; nt=0
for t,ii in nach.items():
    f=('pa/' if os.path.exists(f'pa/{t}.json') else 'pa_alt/')+t+'.json'
    try: J=json.load(open(f))
    except Exception: continue
    e=set(); R=0
    for m in J:
        if str(m.get('phase'))=='1': R=max(R,int(m['round']))
        else: e|={m.get('player1'),m.get('player2')}
    e.discard(None); K=len(e); n=L[ii[0]][5]
    if n<32 or K not in (4,8,16,32) or K>n/2 or len(ii)<0.6*n or R<4: continue
    ii=np.array(ii); th=TH[ii]; p=aus(th,R,K,n); drin=np.array([L[i][2] in e for i in ii],float); PR.append(p); RE.append(drin); DO.append(TD[ii]); nt+=1
p=np.concatenate(PR); r=np.concatenate(RE); print(nt,'Turniere',len(p),'Teilnahmen, in der Endrunde',int(r.sum()),'vorhergesagt',round(p.sum(),1))
s=r.sum()/p.sum(); q=np.quantile(p,[0,.1,.25,.5,.75,.9,.97,1])
for i in range(7):
    k=(p>=q[i])&((p<q[i+1]) if i<6 else (p<=q[i+1])); print(f'vorhergesagt {100*p[k].mean():5.1f} %  echt {100*r[k].mean():5.1f} % ±{100*math.sqrt(r[k].mean()*(1-r[k].mean())/k.sum())*1.96:.1f}  ({k.sum()} Teilnahmen)')
z=np.log(p/(1-p)); X=np.stack([np.ones(len(p)),z],1); w=np.zeros(2)
for _ in range(30):
    g=sg(X@w); H=(X.T*(g*(1-g)))@X; w+=np.linalg.solve(H,X.T@(r-g))
se=np.sqrt(np.diag(np.linalg.inv(H))); print('Steigung (Logit) echt gegen vorhergesagt:',w.round(3),'±',(1.96*se).round(3),f'{time.time()-t0:.0f}s')
