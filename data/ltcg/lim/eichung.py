"""Eicht den Simulator für den eingeschränkten Kartenpool an den echten Einzelspielen des Turniers „Dual Fusion only“.
   python3 eichung.py <Kerne.json> <Simulation.json> [weitere Simulationen]   -> eichung.json
   Modell je Spiel (Logit): sd·(D_i-D_j) + sm·R_ij + sk·(Können a - Können b) + u_i - u_j + Spieler a - Spieler b
   D = mittlerer Simulatorwert eines Decks gegen das Feld, R = Rest der Paarung, u = Summe der Pokémon-Abweichungen + Rest des Decks. Streuungen nach größter Randwahrscheinlichkeit (Laplace)."""
import json,sys,os,math,itertools
import numpy as np
from collections import defaultdict
HIER=os.path.dirname(os.path.abspath(__file__))+'/'; sg=lambda x:1/(1+np.exp(-x)); lg=lambda p:math.log(p/(1-p))
def zusammen(dateien):
    """Simulationsergebnisse mehrerer Läufe addieren: {(i,j): [Siege von i, Partien]} mit i<j"""
    R=defaultdict(lambda:[0.0,0])
    for f in dateien:
        for k,(w,n) in json.load(open(f)).items():
            i,j=map(int,k.split(',')); R[min(i,j),max(i,j)][0]+=w if i<j else n-w; R[min(i,j),max(i,j)][1]+=n
    return R
def zerlegen(R,n,w):
    """Paarungstafel -> D (Stärke gegen das Feld), Rest (auf Rauschen geschrumpft). Fehlende Paare zählen nicht mit."""
    Z=np.full((n,n),np.nan); V=np.full((n,n),np.nan)
    for (i,j),(a,m) in R.items():
        if m<=0 or i==j: continue
        p=(a+1)/(m+2); z=lg(p); v=1/((m+2)*p*(1-p)); Z[i,j],Z[j,i]=z,-z; V[i,j]=V[j,i]=v
    # D aus Z_ij ~ D_i - D_j, gewichtet mit Partien und Feldanteil des Gegners
    W=np.where(np.isnan(Z),0,1/(np.nan_to_num(V,nan=1.0)+0.15)); D=np.zeros(n); wf=np.sqrt(np.outer(w,w)); W=W*wf; Z0=np.nan_to_num(Z); L=np.diag(W.sum(1)+1e-9)-W; b=(W*Z0).sum(1); D=np.linalg.lstsq(L+np.ones((n,n))*1e-6,b,rcond=None)[0]; D=D-(D*w).sum()/w.sum()
    Q=Z-(D[:,None]-D[None,:]); m=~np.isnan(Q); vt=max(0.01,float(np.average(Q[m]**2-V[m],weights=1/V[m]))); Q=np.where(m,np.nan_to_num(Q)*vt/(vt+np.nan_to_num(V,nan=1.0)),0.0); return D,Q,math.sqrt(vt)
def laplace(y,o,X,lam,b=None):
    b=np.zeros(X.shape[1]) if b is None else b.copy()
    for _ in range(40):
        z=o+X@b; p=sg(z); g=X.T@(y-p)-lam*b; H=(X*(p*(1-p))[:,None]).T@X+np.diag(lam); d=np.linalg.solve(H,g); b+=d
        if np.abs(d).max()<1e-7: break
    z=o+X@b; ll=float((y*z-np.logaddexp(0,z)).sum()-0.5*(lam*b*b).sum()+0.5*np.log(lam).sum()-0.5*np.linalg.slogdet(H)[1]); return ll,b,H
def koennen():
    sk=json.load(open(HIER+'../skill6.json')); sk=sk.get('s',sk) if isinstance(sk,dict) else sk; return lambda p:float(sk[p][0] if isinstance(sk.get(p),list) else sk.get(p,0) or 0), sk
if __name__=='__main__':
    F=json.load(open(sys.argv[1])); n=len(F); ix={f['k']:i for i,f in enumerate(F)}; c=json.load(open(HIER+'c1.json')); w=np.array([f['w'] for f in F],float); D,Q,sr=zerlegen(zusammen(sys.argv[2:]),n,w); K,sk=koennen()
    G=[(ix[c['L'][a][1]],ix[c['L'][b][1]],c['L'][a][0],c['L'][b][0],x,m) for a,b,x,m in c['M'] if c['L'][a][1] in ix and c['L'][b][1] in ix and c['L'][a][1]!=c['L'][b][1]]
    y=np.array([g[4] for g in G],float); X0=np.array([[D[i]-D[j],Q[i,j],K(a)-K(b)] for i,j,a,b,_,_ in G]); mons=sorted({m for f in F for m in f['k'].split(' + ')}); mi={m:z for z,m in enumerate(mons)}; pl=sorted({p for g in G for p in g[2:4]}); pi={p:z for z,p in enumerate(pl)}
    N=len(G); A=np.zeros((N,len(mons))); B=np.zeros((N,n)); P=np.zeros((N,len(pl)))
    for r,(i,j,a,b,_,_) in enumerate(G):
        for m in F[i]['k'].split(' + '): A[r,mi[m]]+=1
        for m in F[j]['k'].split(' + '): A[r,mi[m]]-=1
        B[r,i]+=1; B[r,j]-=1; P[r,pi[a]]+=1; P[r,pi[b]]-=1
    X=np.c_[X0,A,B,P]; print(N,'Spiele,',n,'Kerne,',len(mons),'Pokémon,',len(pl),'Leute | Streuung im Simulator: Deck %.2f, Rest der Paarung %.2f'%(D.std(),sr))
    def lam(tm,tr,tp): return np.r_[np.full(3,1/4.0),np.full(len(mons),1/tm**2),np.full(n,1/tr**2),np.full(len(pl),1/tp**2)]
    best=None; T=[]
    for tm,tr,tp in itertools.product((0.02,0.1,0.15,0.2,0.3),(0.02,0.1,0.2,0.3),(0.02,0.2,0.35,0.5)):
        ll,b,H=laplace(y,np.zeros(N),X,lam(tm,tr,tp),best[2] if best else None); T.append((ll,tm,tr,tp))
        if best is None or ll>best[0]: best=(ll,(tm,tr,tp),b,H)
    ll,(tm,tr,tp),b,H=best; C=np.linalg.inv(H); se=np.sqrt(np.diag(C)); T.sort(reverse=True); print('Streuungen Pokémon %.2f, Deck %.2f, Leute %.2f | nächstbeste:'%(tm,tr,tp),[(round(t[0]-ll,1),)+t[1:] for t in T[1:6]])
    print('Steigung Deck %.2f ±%.2f, Paarung %.2f ±%.2f, Können %.2f ±%.2f'%(b[0],se[0],b[1],se[1],b[2],se[2]))
    Xo=X.copy(); Xo[:,:2]=0; ohne=max(laplace(y,np.zeros(N),Xo,lam(*t[1:]))[0] for t in T[:1]+[(0,a,b_,c_) for a in (0.1,0.2,0.3) for b_ in (0.1,0.3) for c_ in (0.2,0.35)]); print('Randwahrscheinlichkeit %.1f, ohne Simulator %.1f: Gewinn %.1f'%(ll,ohne,ll-ohne))
    um=dict(zip(mons,b[3:3+len(mons)])); ur=b[3+len(mons):3+len(mons)+n]; cnt=np.abs(A).sum(0); print('Pokémon (Punkte):',', '.join(f'{m} {25*v:+.1f} ({int(cnt[mi[m]])})' for m,v in sorted(um.items(),key=lambda x:-abs(x[1]))[:24]))
    u=np.array([sum(um[m] for m in f['k'].split(' + ')) for f in F])+ur; ges=b[0]*D+u; ges=ges-(ges*w).sum()/w.sum(); erg=[]
    for i in np.argsort(-ges):
        z=np.array([sg(ges[i]-ges[j]+b[1]*Q[i,j]) for j in range(n)]); m=np.arange(n)!=i; erg.append((F[i]['k'],F[i]['w'],F[i]['spiele'],100*(z*w)[m].sum()/w[m].sum(),25*b[0]*D[i],25*u[i]))
    print('Deck | Listen, Spiele | geeichte Siegquote gegen das Turnierfeld | davon Simulator, Abweichung (Punkte)'); [print(f'{p:5.1f}  {s:+5.1f} {a:+5.1f}  {l:3d} {g:4d}  {k}') for k,l,g,p,s,a in erg if g>=20]
    json.dump(dict(sd=b[0],sm=b[1],sk=b[2],se=[float(x) for x in se[:3]],tm=tm,tr=tr,tp=tp,mon={k:round(float(v),4) for k,v in um.items()},monn={k:int(cnt[mi[k]]) for k in mons},monse={k:round(float(se[3+mi[k]]),4) for k in mons},deck={f['k']:round(float(x),4) for f,x in zip(F,ur)},spiele=N),open(HIER+'eichung.json','w'),ensure_ascii=False)
