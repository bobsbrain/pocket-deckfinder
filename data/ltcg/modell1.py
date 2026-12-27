# Bradley-Terry mit Spielerstärke: P(a schlägt b) = sigma(deck_a - deck_b + spieler_a - spieler_b) ; Gewichte per Ridge (zufällige Effekte)
import os; WURZEL=os.path.abspath(__file__).rsplit('/',3)[0]+'/'
import sys; sys.path.insert(0,WURZEL+'py')
import json,numpy as np,scipy.sparse as sp
from scipy.optimize import minimize
from collections import Counter
D=json.load(open('alle.json')); L,M=D['L'],D['M']; 
def fit(X,y,w,lam,off=None):
    off=np.zeros(X.shape[0]) if off is None else off
    def f(b):
        z=X@b+off; p=1/(1+np.exp(-z)); ll=np.logaddexp(0,z)-y*z; return (w*ll).sum()+0.5*(lam*b*b).sum(), X.T@(w*(p-y))+lam*b
    r=minimize(f,np.zeros(X.shape[1]),jac=True,method='L-BFGS-B',options=dict(maxiter=600)); return r.x
def bau(sd_deck,sd_pl,M,keys,pl):
    nd,np_=len(keys),len(pl); r,c,v=[],[],[]; y=[]; n=0
    for a,b,x in M:
        ka,kb=(L[a][0],L[a][1]),(L[b][0],L[b][1])
        for k,s in ((ka,1),(kb,-1)):
            if k in keys: r.append(n); c.append(keys[k]); v.append(s)
        r.append(n); c.append(nd+pl[L[a][2]]); v.append(1); r.append(n); c.append(nd+pl[L[b][2]]); v.append(-1); y.append(x); n+=1
    X=sp.csr_matrix((v,(r,c)),shape=(n,nd+np_)); lam=np.concatenate([np.full(nd,1/sd_deck**2),np.full(np_,1/sd_pl**2)]); return X,np.array(y),lam
cnt=Counter((l[0],l[1]) for l in L if l[1]); keys={k:i for i,k in enumerate(k for k,n in cnt.items() if n>=2)}; pl={}; [pl.setdefault(l[2],len(pl)) for l in L]
if __name__=='__main__':
    # beste Streuungen per zurückgehaltener Partien
    rng=np.random.default_rng(1); idx=rng.permutation(len(M)); te=set(idx[:len(M)//8].tolist()); tr=[m for i,m in enumerate(M) if i not in te]; tm=[m for i,m in enumerate(M) if i in te]
    for sd_d,sd_p in ((0.3,0.001),(0.3,0.3),(0.3,0.5),(0.3,0.7),(0.2,0.5),(0.45,0.5),(0.001,0.5)):
        X,y,lam=bau(sd_d,sd_p,tr,keys,pl); b=fit(X,y,np.ones(len(y)),lam); Xt,yt,_=bau(sd_d,sd_p,tm,keys,pl); z=Xt@b; print('Deck-SD',sd_d,'Spieler-SD',sd_p,'Logverlust',round(float((np.logaddexp(0,z)-yt*z).mean()),4))
