# Netz v4 mit Vorausschau-Zielen lernen: env EX=<Datensätze> (Dateien .L.k, nur für TY=A sinnvoll), EXN=wie oft diese je Epoche zählen; TY=A python3 train5.py <Datensätze,Komma> <aus> <H> <HB> <D1> <D2> <Epochen> [Startnetz]
import os; WURZEL=os.path.abspath(__file__).rsplit('/',2)[0]+'/'
import sys,os,time,json; sys.path.insert(0,WURZEL+'py2')
import numpy as np, jax, jax.numpy as jnp
K=24; G=48; N=8*K+G; NR=N+1+48
CARDS=json.load(open(WURZEL+'data/kartenindex.json')) # Index -> q
NC=len(CARDS)+1
def load(ps,ty,ks):
    R=[np.fromfile(f'{p}.{ty}.{k}',dtype=np.int16).reshape(-1,NR) for p in ps for k in ks]
    X=np.concatenate(R); return X
def decks(*Xs):
    """Decklisten in eine Tabelle auslagern: gibt Tabelle und je Datensatz die zwei Nummern"""
    A=np.concatenate([np.concatenate([X[:,N+9:N+29],X[:,N+29:N+49]]) for X in Xs]); A=np.sort(A,1); v=np.ascontiguousarray(A).view(np.dtype((np.void,A.dtype.itemsize*20))).ravel(); u,ix,inv=np.unique(v,return_index=True,return_inverse=True); T=A[ix].astype(np.int32); out=[]; o=0
    for X in Xs: n=len(X); out.append(np.stack([inv[o:o+n],inv[o+n:o+2*n]],1).astype(np.int32)); o+=2*n
    return T,out
def init(key,H,B,D1,D2):
    k=jax.random.split(key,8); K4=K+D1; M=4*K4+2*B+G+2*D2
    return dict(lin=jnp.zeros(M),b2=jnp.zeros(()),w1=jax.random.normal(k[0],(M,H))*0.1,b1=jnp.zeros(H),w2=jax.random.normal(k[1],(H,))*0.05,wm=jax.random.normal(k[2],(K4,B))*0.25,bm=jnp.zeros(B),wo=jax.random.normal(k[3],(K4,B))*0.25,bo=jnp.zeros(B),em=jax.random.normal(k[4],(NC,D1))*0.03,ed=jax.random.normal(k[5],(NC,D2))*0.03)
def fwd(P,X,ci,T,dk,mc=None,md=None):
    mons=X[:,:8*K].reshape(-1,8,K); g=X[:,8*K:]; E1=P['em'][ci]*(ci>0)[:,:,None]
    if mc is not None: E1=E1*mc[:,:,None]
    mons=jnp.concatenate([mons,E1],2); mb=mons[:,1:4]; ob=mons[:,5:8]; D=P['ed'][T[dk]].sum(2)*0.2 # n,2,D2
    if md is not None: D=D*md[:,:,None]
    em=(jax.nn.relu(mb@P['wm']+P['bm'])*(mb[:,:,:1]>0)).sum(1); eo=(jax.nn.relu(ob@P['wo']+P['bo'])*(ob[:,:,:1]>0)).sum(1)
    Z=jnp.concatenate([mons[:,0],mons[:,4],mb.sum(1),ob.sum(1),em,eo,g,D[:,0],D[:,1]],1)
    return Z@P['lin']+P['b2']+jax.nn.relu(Z@P['w1']+P['b1'])@P['w2']
bce=lambda o,y:jnp.maximum(o,0)-o*y+jnp.log1p(jnp.exp(-jnp.abs(o)))
def loss(P,X,ci,T,dk,y,wd,we,mc,md):
    return jnp.mean(bce(fwd(P,X,ci,T,dk,mc,md),y))+wd*sum(jnp.sum(P[k]**2) for k in ('lin','w1','w2','wm','wo'))+we*(jnp.sum(P['em']**2)+jnp.sum(P['ed']**2))
EPS=dict(em=2e-4,ed=2e-4)
@jax.jit
def step(P,M,V,t,lr,Xi,T,dk,wd,we,key):
    X=Xi[:,1:N+1].astype(jnp.float32)*1e-3; y=Xi[:,0].astype(jnp.float32)*1e-3; ci=Xi[:,N+1:N+9].astype(jnp.int32); k1,k2=jax.random.split(key); mc=(jax.random.uniform(k1,ci.shape)>0.08).astype(jnp.float32); md=(jax.random.uniform(k2,dk.shape)>0.12).astype(jnp.float32)
    g=jax.grad(loss)(P,X,ci,T,dk,y,wd,we,mc,md); M=jax.tree.map(lambda m,x:0.9*m+0.1*x,M,g); V=jax.tree.map(lambda v,x:0.999*v+0.001*x*x,V,g)
    P={k:P[k]-lr*(M[k]/(1-0.9**t))/(jnp.sqrt(V[k]/(1-0.999**t))+EPS.get(k,1e-8)) for k in P}; return P,M,V
@jax.jit
def ev(P,Xi,T,dk):
    X=Xi[:,1:N+1].astype(jnp.float32)*1e-3; y=Xi[:,0].astype(jnp.float32)*1e-3; o=fwd(P,X,Xi[:,N+1:N+9].astype(jnp.int32),T,dk); return jnp.sum(bce(o,y)),jnp.sum((o>0)==(y>0.5))
def evl(P,X,T,dk):
    a=b=0
    for i in range(0,len(X),16384): x,y=ev(P,X[i:i+16384],T,dk[i:i+16384]); a+=float(x); b+=float(y)
    return a/len(X),b/len(X)
@jax.jit
def pr(P,Xi,T,dk): return jax.nn.sigmoid(fwd(P,Xi[:,1:N+1].astype(jnp.float32)*1e-3,Xi[:,N+1:N+9].astype(jnp.int32),T,dk))
def evx(P,X,T,dk):
    p=np.concatenate([np.array(pr(P,X[i:i+16384],T,dk[i:i+16384])) for i in range(0,len(X),16384)]); y=X[:,0]*1e-3; q=np.clip(p,1e-5,1-1e-5); return float(-np.mean(y*np.log(q)+(1-y)*np.log(1-q))),float(100*np.sqrt(np.mean((p-y)**2)))
def frm(d):
    H,B,D1,D2=d['h'],d['hb'],d['d1'],d['d2']; K4=K+D1; M=4*K4+2*B+G+2*D2; A=lambda k,*s:jnp.array(np.array(d[k],np.float32).reshape(*s)); em=np.zeros((NC,D1),np.float32); ed=np.zeros((NC,D2),np.float32); r={q:i+1 for i,q in enumerate(CARDS)}
    e0=np.array(d['em'],np.float32).reshape(-1,D1); d0=np.array(d['ed'],np.float32).reshape(-1,D2)
    for i,q in enumerate(d['qs']): em[r[q]]=e0[i]; ed[r[q]]=d0[i]
    return dict(lin=A('lin',M),b2=jnp.array(np.float32(d['b2'])),w1=A('w1',H,M).T,b1=A('b1',H),w2=A('w2',H),wm=A('wm',B,K4).T,bm=A('bm',B),wo=A('wo',B,K4).T,bo=A('bo',B),em=jnp.array(em),ed=jnp.array(ed))
def main():
    ps=sys.argv[1].split(','); out=sys.argv[2]; H,B,D1,D2=map(int,sys.argv[3:7]); ep=float(sys.argv[7]); st=json.load(open(sys.argv[8])) if len(sys.argv)>8 else None; ty=os.environ['TY']; t0=time.time(); rng=np.random.default_rng(0)
    ex=os.environ.get('EX'); ex=ex.split(',') if ex and ty=='A' else []; sub=float(os.environ.get('SUB','1')) # SUB = Anteil der Ausgangsdaten je Epoche
    Tr=load(ps,ty,[0,1,2]); Va=load(ps[-3:],ty,[3]); n1=len(Tr)
    if ex: X1=load(ex,'L',[0,1,2]); Vx=load(ex[-2:],'L',[3]); Tr=np.concatenate([Tr,X1])
    else: Vx=Va[:16]
    T,(dt,dv,dx)=decks(Tr,Va,Vx); T=jnp.array(T); Tr=np.delete(Tr,np.s_[N+9:],1); Va=np.delete(Va,np.s_[N+9:],1); Vx=np.delete(Vx,np.s_[N+9:],1); print(ty,'geladen',n1,'+',len(Tr)-n1,'Prüfung',len(Va),len(Vx),'Decks',len(T),f'{time.time()-t0:.0f}s',flush=True)
    P=frm(st[ty]) if st else init(jax.random.PRNGKey(1),H,B,D1,D2); M=jax.tree.map(jnp.zeros_like,P); V=jax.tree.map(jnp.zeros_like,P)
    bs=2048; nE=int(n1*sub)+len(Tr)-n1; n=nE//bs; tot=int(ep*n); lr0=float(os.environ.get('LR','3e-3' if not st else '1e-3')); wd=float(os.environ.get('WD','2e-5')); we=float(os.environ.get('WE','1e-6')); best=(9,None,0); t=0; e=0; key=jax.random.PRNGKey(5)
    while t<tot:
        idx=rng.permutation(np.concatenate([rng.choice(n1,int(n1*sub),replace=False),np.arange(n1,len(Tr))]))
        for i in range(n):
            if t>=tot: break
            t+=1; lr=lr0*min(1,t/200)*(0.5*(1+np.cos(np.pi*t/tot))+0.02); ii=np.sort(idx[i*bs:(i+1)*bs]); key,k=jax.random.split(key); P,M,V=step(P,M,V,float(t),lr,Tr[ii],T,dt[ii],wd,we,k)
        e+=1
        if e>=ep*0.6 or t>=tot or e in (1,3):
            l,h=evl(P,Va,T,dv); lx,sx=evx(P,Vx,T,dx); print(ty,'Epoche',e,'Logloss',round(l,4),'Treffer',round(h,4),'Vorausschau: Fehler (Punkte)',round(sx,2),f'{time.time()-t0:.0f}s',flush=True)
            if ex: l=l+lx
            if l<best[0]: best=(l,{k:np.array(v) for k,v in P.items()},h)
    P=best[1]; R=lambda a:[round(float(x),4) for x in np.ravel(a)]; y=Va[:,0]*1e-3; m=Tr[:,0].mean()*1e-3; base=-np.mean(y*np.log(m)+(1-y)*np.log(1-m)); z0,_=evl({**{k:jnp.array(v) for k,v in P.items()},'em':jnp.zeros((NC,D1)),'ed':jnp.zeros((NC,D2))},Va,T,dv)
    print(ty,'H',H,'B',B,'D',D1,D2,'n',len(Tr),'Logloss',round(best[0],4),'ohne Kartenwissen',round(z0,4),'Trefferquote',round(best[2],4),'Basis',round(float(base),4),f'{time.time()-t0:.0f}s',flush=True)
    nr=np.abs(P['em']).max(1)+np.abs(P['ed']).max(1); used=[i for i in range(1,NC) if nr[i]>0.012]
    json.dump(dict(h=H,hb=B,d1=D1,d2=D2,b2=float(P['b2']),lin=R(P['lin']),w1=R(P['w1'].T),b1=R(P['b1']),w2=R(P['w2']),wm=R(P['wm'].T),bm=R(P['bm']),wo=R(P['wo'].T),bo=R(P['bo']),qs=[CARDS[i-1] for i in used],em=R(P['em'][used]),ed=R(P['ed'][used])),open(out+'.'+ty,'w'))
main()
