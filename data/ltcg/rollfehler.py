"""Wie weit liegt die Vorhersage für ein bekanntes Deck wirklich daneben? Trennt den Fehler je Deck (u) vom Fehler je Spieler (v): y ~ Vorhersage + u_i - u_j + v_a - v_b, je Stichtag eigene u und v, Randverteilung nach Laplace.
   python3 rollfehler.py [Ordner, sonst roll] [Variante, sonst 0]   (nach rollend.py; W = Prozesse)  -> rollfehler.json {deck, spieler: Streuung in Logit, 25 je Logit = Punkte Siegquote}"""
import numpy as np,glob,sys,os,math,json
import scipy.sparse as sp
from scipy.sparse.linalg import splu
from multiprocessing import Pool
HIER=os.path.abspath(__file__).rsplit('/',1)[0]+'/'; R=HIER+(sys.argv[1] if len(sys.argv)>1 else 'roll')+'/'; V=int(sys.argv[2]) if len(sys.argv)>2 else 0; sg=lambda x:1/(1+np.exp(-x))
def lade(f):
    z=np.load(f); P=z['P']
    if len(P)<150: return None
    i,j=P[:,1].astype(int),P[:,2].astype(int); own=z[f'own{V}']; a=z[f'a{V}']; o=a[0]*P[:,3]+own[i]-own[j]+a[1]*P[:,4]+P[:,5]
    d,di=np.unique(np.r_[i,j],return_inverse=True); s,si=np.unique(z['sp'].T.ravel(),return_inverse=True); n=len(P); r=np.arange(n); nd=len(d)
    X=sp.csr_matrix((np.r_[np.ones(n),-np.ones(n),np.ones(n),-np.ones(n)],(np.r_[r,r,r,r],np.r_[di[:n],di[n:],nd+si[:n],nd+si[n:]])),shape=(n,nd+len(s))); return P[:,0],o,X,nd
def rand(arg):
    (y,o,X,nd),su,sv=arg; m=X.shape[1]; lam=np.r_[np.full(nd,1/max(su,1e-3)**2),np.full(m-nd,1/max(sv,1e-3)**2)]; b=np.zeros(m); D=sp.diags(lam)
    for _ in range(12):
        z=o+X@b; p=sg(z); w=p*(1-p); H=(X.T@X.multiply(w[:,None]).tocsr()+D).tocsc(); F=splu(H); d=F.solve(X.T@(y-p)-lam*b); b=b+d
        if np.abs(d).max()<1e-6: break
    z=o+X@b; ld=np.log(np.abs(F.U.diagonal())).sum()+np.log(np.abs(F.L.diagonal())).sum(); return float((y*z-np.logaddexp(0,z)).sum()-0.5*(lam*b*b).sum()+0.5*np.log(lam).sum()-0.5*ld)
if __name__=='__main__':
    F=[x for x in map(lade,sorted(glob.glob(R+'*.npz'))) if x]; print(len(F),'Stichtage',sum(len(f[0]) for f in F),'Partien')
    SU=(0,.04,.06,.08,.1,.13,.17); SV=(0,.12,.18,.24,.3,.36); A=[(f,u,v) for u in SU for v in SV for f in F]
    with Pool(int(os.environ.get('W','2'))) as P: E=P.map(rand,A,chunksize=8)
    E=np.array(E).reshape(len(SU),len(SV),len(F)); T=E.sum(2); T-=T.max(); print('Deckfehler (Zeilen) x Spielerfehler (Spalten), Unterschied zum besten Wert:'); print('        ',' '.join(f'{v:7.2f}' for v in SV))
    for u,z in zip(SU,T): print(f'{u:6.2f}  ',' '.join(f'{x:7.1f}' for x in z))
    k=np.unravel_index(T.argmax(),T.shape); print('bester Wert: Deckfehler',SU[k[0]],'Logit =',round(25*SU[k[0]],1),'Punkte, Spielerfehler',SV[k[1]],'=',round(25*SV[k[1]],1),'Punkte')
    json.dump(dict(deck=SU[k[0]],spieler=SV[k[1]],stichtage=len(F),partien=sum(len(f[0]) for f in F),tafel=[[round(float(x),1) for x in z] for z in T],su=SU,sv=SV),open(HIER+'rollfehler.json','w'))
