"""Eichung über acht Sets mit einem oder mehreren Simulatoren (env SIMS=alt,s9 …; AUS=Ausgabedatei): echte Partien ~ aM*(Simulator, Mittel) + aD*(Simulator, Matchup-Abweichung) + Pokémon-Effekte + Archetyp-Effekt (über Sets) + Rest je Deck und Set + Spielerstärke.
   python3 modell6.py [nurC]  -> eichung6.json"""
import os; WURZEL=os.path.abspath(__file__).rsplit('/',3)[0]+'/'
import os
os.environ.setdefault('OMP_NUM_THREADS','2'); os.environ.setdefault('OPENBLAS_NUM_THREADS','2')
import sys; sys.path.insert(0,WURZEL+'py')
import json,math,time,subprocess,numpy as np,scipy.sparse as sp
from scipy.optimize import minimize
from collections import Counter,defaultdict
from set_cfg import MODEL_SETS
t0=time.time(); sg=lambda x:1/(1+np.exp(-x)); lg=lambda p:np.log(p/(1-p)); SETS=os.environ.get('SETS',','.join(MODEL_SETS)).split(','); NURC='nurC' in sys.argv
CARD={c['q']:c for c in json.load(open(WURZEL+'app/cards.json'))}
A=json.load(open('alle.json')); L,M=A['L'],[tuple(m) for m in A['M']]
if not NURC and os.path.exists('alle_alt.json'):
    B=json.load(open('alle_alt.json')); o=len(L); L=L+B['L']; M=M+[(a+o,b+o,x) for a,b,x in B['M']]
print(len(L),'Listen',len(M),'Partien',Counter(l[0] for l in L),flush=True)
# ---- 1) Spielerstärke über alle Sets gemeinsam (zufällige Effekte), Deckstärke je Set
def skill():
    cnt=Counter((l[0],l[1]) for l in L if l[1]); keys={k:i for i,k in enumerate(k for k,n in cnt.items() if n>=2)}; pl={}; [pl.setdefault(l[2],len(pl)) for l in L]; nd=len(keys); r,c,v=[],[],[]; y=[]
    for n,(a,b,x) in enumerate(M):
        for i,s in ((a,1),(b,-1)):
            k=(L[i][0],L[i][1])
            if k in keys: r.append(n); c.append(keys[k]); v.append(s)
            r.append(n); c.append(nd+pl[L[i][2]]); v.append(s)
        y.append(x)
    X=sp.csr_matrix((v,(r,c)),shape=(len(M),nd+len(pl)),dtype=float); y=np.array(y); SKSD=float(os.environ.get('SKILLSD','0.28')); lam=np.concatenate([np.full(nd,1/0.25**2),np.full(len(pl),1/SKSD**2)])
    def f(b):
        z=X@b; p=sg(z); return (np.logaddexp(0,z)-y*z).sum()+0.5*(lam*b*b).sum(), X.T@(p-y)+lam*b
    b=minimize(f,np.zeros(X.shape[1]),jac=True,method='L-BFGS-B',options=dict(maxiter=500)).x; return pl,b[nd:]
PL,SK=skill(); print('Spieler',len(PL),'Streuung',round(float(SK.std()),3),f'{time.time()-t0:.0f}s',flush=True)
# ---- 2) Knoten, Simulator (geglättet), echte Paare
KN=[]; Z={}; SIMA=[]; SIMS=os.environ.get('SIMS','alt').split(','); NK=len(SIMS)
def simdatei(s,t): return (s.lower()+'_sim4.json' if s[0]=='C' else 'alt/'+s+'_sim.json') if t=='alt' else f'{t}/{s}_sim.json'
def glatt(f,n0):
    """Simulator-Matrix eines Sets: Stärke je Deck + auf den Rauschanteil geschrumpfte Matchup-Abweichung"""
    R={tuple(map(int,k.split(','))):v for k,v in json.load(open(f)).items()}; I=np.array([k[0] for k in R]); J=np.array([k[1] for k in R]); w=np.array([v[0] for v in R.values()],float); n=np.array([v[1] for v in R.values()],float); N=max(I.max(),J.max())+1; p=(w+1)/(n+2); z=lg(p); h=n*p*(1-p)
    a=np.zeros(N); X=np.zeros((len(I),N)); X[np.arange(len(I)),I]=1; X[np.arange(len(I)),J]=-1; tau2=0.15
    for _ in range(6):
        ww=1/(1/h+tau2); a=np.linalg.solve((X*ww[:,None]).T@X+np.eye(N)*0.05,X.T@(ww*z)); r=z-X@a; tau2=max(0.17,float(((r*r-1/h)*h).sum()/h.sum()))
    d=r*tau2/(tau2+1/h); return a,{(int(i),int(j)):(float(a[i]-a[j]),float(x)) for i,j,x in zip(I,J,d)},tau2
for s in SETS:
    if NURC and s[0]=='B': continue
    fk='s8/'+s+'_kn.json'; fs=[simdatei(s,t) for t in SIMS]
    if not (os.path.exists(fk) and all(map(os.path.exists,fs))): print('fehlt',s); continue
    K=json.load(open(fk)); o=len(KN); KN+=K; gl=[glatt(f,0) for f in fs]; SIMA+=[[float(g[0][i]) if i<len(g[0]) else 0.0 for g in gl] for i in range(len(K))]; print(s,len(K),'Decks',[len(g[1]) for g in gl],'Paare, Matchup-Streuung im Simulator (Logit)',[round(math.sqrt(g[2]),2) for g in gl])
    for (i,j) in gl[0][1]:
        if all((i,j) in g[1] for g in gl): Z[(i+o,j+o)]=([g[1][(i,j)][0] for g in gl],[g[1][(i,j)][1] for g in gl])
SIMA=np.array(SIMA); ix={(k['s'],k['k']):i for i,k in enumerate(KN)}; P={}
for a,b,x in M:
    i,j=ix.get((L[a][0],L[a][1])),ix.get((L[b][0],L[b][1]))
    if i is None or j is None or i==j: continue
    of=SK[PL[L[a][2]]]-SK[PL[L[b][2]]]
    if i>j: i,j,x,of=j,i,1-x,-of
    r=P.setdefault((i,j),[0,0,0]); r[0]+=x; r[1]+=1; r[2]+=of
PR=[(i,j,w/n,n,o/n) for (i,j),(w,n,o) in P.items() if (i,j) in Z]; I=np.array([p[0] for p in PR]); J=np.array([p[1] for p in PR]); Y=np.array([p[2] for p in PR]); W=np.array([p[3] for p in PR],float); O=np.array([p[4] for p in PR]); ZM=np.array([Z[(p[0],p[1])][0] for p in PR]); ZD=np.array([Z[(p[0],p[1])][1] for p in PR]); # je Simulator eine Spalte
N=len(KN); NA=[k['k'] for k in KN]; print(len(PR),'Paare',int(W.sum()),'echte Partien,',N,'Decks,',len(set(NA)),'Archetypen',f'{time.time()-t0:.0f}s',flush=True)
def mons(q):
    m={CARD[x]['n']:CARD[x] for x in q if x<1e7}; pre={c.get('f') for c in m.values()}; return [n for n in m if n not in pre],max(c['s'] for c in m.values())
FE=[mons(k['q']) for k in KN]; MN=sorted({n for f,_ in FE for n in f}); AN=sorted(set(NA)); mi={n:i for i,n in enumerate(MN)}; ai={n:i for i,n in enumerate(AN)}
def extra(k):
    "Zusatzmerkmale einer Liste: Trainerkarten (Anzahl), Energietyp, Bauart"
    f={}; cs=[CARD[x] for x in k['q']]; mo={c['n']:c for c in cs if 'u' not in c}; pre={c.get('f') for c in mo.values()}
    for c in cs:
        if 'u' in c: f['T:'+c['n']]=f.get('T:'+c['n'],0)+1
    for e in k['ez']: f['E:%d'%e]=1
    end=[c for n,c in mo.items() if n not in pre]; npk=sum(1 for c in cs if 'u' not in c)
    f['B:mega']=float(any(c['n'].startswith('Mega ') for c in end)); f['B:linien']=(len(end)-2.5)/1.0; f['B:pk']=(npk-7.5)/2; f['B:basis']=(sum(1 for c in cs if 'u' not in c and c['s']==0)-5)/1.5; f['B:s2']=float(sum(1 for c in end if c['s']==2))-0.7; f['B:ohneEx']=float(all(not c['n'].endswith(' ex') for c in end)); f['B:bonbon']=float(any(c['n']=='Rare Candy' for c in cs)); f['B:faeh']=float(sum(1 for c in end if c.get('a')))-1.2; f['B:kp']=(sum(c['h'] for c in end)/len(end)-130)/30
    return f
LWA=json.load(open('lw_arch.json')) if os.path.exists('lw_arch.json') else {}
LWM=np.mean(list(LWA.values()),0) if LWA else (0,0); LNEG,LPOS=map(float,os.environ.get('LWFAK','0.5,0.5').split(','))
def mitlw(k):
    f=extra(k); z=LWA.get(k['s']+'|'+k['k']); f['L:liste']=(LNEG*(z[0]-LWM[0])+LPOS*(z[1]-LWM[1]))/25 if z else 0.0; return f
EX=[mitlw(k) for k in KN]; XN=sorted({n for f in EX for n in f}); xi={n:i for i,n in enumerate(XN)}
def bau(sd):
    if sd.get('tr') or sd.get('typ') or sd.get('bau') or sd.get('lw'):
        G,X=bau0(sd); Q=np.zeros((N,len(XN)))
        for i,f in enumerate(EX):
            for n,v in f.items(): Q[i,xi[n]]=v*(sd.get('tr',0) if n[0]=='T' else sd.get('typ',0) if n[0]=='E' else sd.get('lw',0) if n[0]=='L' else sd.get('bau',0))
        return np.hstack([G,Q]),np.hstack([X,Q[I]-Q[J]])
    return bau0(sd)
def bau0(sd):
    G=np.zeros((N,len(MN)+3+len(AN)+N))
    for i,(f,st) in enumerate(FE):
        for n in f: G[i,mi[n]]=sd['mon']
        G[i,len(MN)+st]=sd['stage']; G[i,len(MN)+3+ai[NA[i]]]=sd['arch']; G[i,len(MN)+3+len(AN)+i]=sd['rest']
    return G,np.hstack([ZM,ZD,G[I]-G[J]])
def loese(X,b,it=10):
    lam=np.ones(X.shape[1]); lam[:2*NK]=1.0
    for _ in range(it):
        p=sg(X@b+O); w=W*p*(1-p); H=(X*w[:,None]).T@X+np.diag(lam); d=np.linalg.solve(H,X.T@(W*(Y-p))-lam*b); b=b+d
        if np.abs(d).max()<1e-5: break
    return b,H,lam
def guete(o,c=2,mn=60):
    o=[x for x in o if x[5]>=mn]; p=np.array([x[c] for x in o]); y=np.array([x[4] for x in o]); n=np.array([x[5] for x in o]); w=1/(0.25/n+0.02**2); mp=(w*p).sum()/w.sum(); my=(w*y).sum()/w.sum(); cv=(w*(p-mp)*(y-my)).sum()/w.sum(); vp=(w*(p-mp)**2).sum()/w.sum(); vy=(w*(y-my)**2).sum()/w.sum(); b=cv/vp; e=y-p; no=0.25/n; rv=(w*(e*e-no)).sum()/w.sum(); return dict(n=len(o),r=round(float(cv/math.sqrt(vp*vy)),3),steigung=round(float(b),2),rest=round(100*math.sqrt(max(0,rv)),2),mae=round(float(100*(w*abs(e)).sum()/w.sum()),2))
def weglass(X,b0,H,lam,sets=None):
    """je Archetyp: alle seine Partien (alle Sets) weglassen, einen Newton-Schritt vom Gesamtfit aus, dann vorhersagen"""
    out=[]; p0=sg(X@b0+O); g0=X.T@(W*(Y-p0))-lam*b0; w0=W*p0*(1-p0)
    for name in AN:
        idx=[i for i in range(N) if NA[i]==name]; m=np.isin(I,idx)|np.isin(J,idx)
        if W[m].sum()<60: continue
        Xa=X[m]; Hm=H-(Xa*w0[m][:,None]).T@Xa; gm=g0-Xa.T@(W[m]*(Y[m]-p0[m])); b=b0+np.linalg.solve(Hm,gm)
        for i in idx:
            a=I==i; c=J==i; n=W[a].sum()+W[c].sum()
            if n<60: continue
            pa=sg(X[a]@b+O[a]); pc=1-sg(X[c]@b+O[c]); ra=sg((ZM[a]+ZD[a]).mean(1)); rc=1-sg((ZM[c]+ZD[c]).mean(1)); oa=sg(O[a])-0.5; oc=0.5-sg(O[c]); out.append((name,KN[i]['s'],float(((W[a]*pa).sum()+(W[c]*pc).sum())/n),float(((W[a]*ra).sum()+(W[c]*rc).sum())/n),float(((W[a]*Y[a]).sum()+(W[c]*(1-Y[c])).sum())/n),float(n),float(((W[a]*oa).sum()+(W[c]*oc).sum())/n)))
    return out
if __name__=='__main__':
    best=None
    SDS=json.loads(os.environ['SDS']) if os.environ.get('SDS') else (dict(mon=0.12,stage=1e-3,arch=1e-3,rest=0.15),dict(mon=0.12,stage=0.06,arch=0.08,rest=0.1),dict(mon=0.16,stage=0.06,arch=0.08,rest=0.1),dict(mon=0.2,stage=0.06,arch=0.1,rest=0.1),dict(mon=0.12,stage=0.06,arch=0.12,rest=0.08),dict(mon=0.09,stage=0.05,arch=0.12,rest=0.1),dict(mon=0.16,stage=1e-3,arch=0.12,rest=0.12))
    for sd in SDS:
        G,X=bau(sd); b,H,lam=loese(X,np.zeros(X.shape[1])); out=weglass(X,b,H,lam); C=[o for o in out if o[1][0]=='C']; g=guete(out); gc=guete(C); p=np.clip(sg(X@b+O),1e-9,1-1e-9); v=gc['r']+g['r']-0.05*abs(g['steigung']-1)-0.05*abs(gc['steigung']-1)
        print(sd,'alle',g,'| nur C1/C2',gc,'| roh',guete(out,3)['r'],guete(C,3)['r'],'| aM',b[:NK].round(3).tolist(),'aD',b[NK:2*NK].round(3).tolist(),f'{time.time()-t0:.0f}s',flush=True)
        if best is None or v>best[0]: best=(v,sd,out,g,gc,b)
    v,sd,out,g,gc,b=best; G,X=bau(sd); own=G@b[2*NK:]; p=sg(X@b+O); vv=p*(1-p); tau=math.sqrt(max(0,float((W**2*((Y-p)**2-vv/W)).sum()/(W**2*vv*vv).sum()))); w={n:float(b[2*NK+i]*sd['mon']) for n,i in mi.items()}; ar={n:float(b[2*NK+len(MN)+3+i]*sd['arch']) for n,i in ai.items()}; st=[float(b[2*NK+len(MN)+i]*sd['stage']) for i in range(3)]
    print('gewählt',sd,'alle',g,'C',gc,'tau',round(tau,3)); T=sorted(w.items(),key=lambda x:-abs(x[1])); print('Pokémon (Punkte):',[(n,round(25*x,1)) for n,x in T[:44]])
    ex={n:float(b[2*NK+len(MN)+3+len(AN)+N+i]*(sd.get('tr',0) if n[0]=='T' else sd.get('typ',0) if n[0]=='E' else sd.get('lw',0) if n[0]=='L' else sd.get('bau',0))) for n,i in xi.items()} if len(b)>2*NK+len(MN)+3+len(AN)+N else {}
    if ex: print('Zusatz (Punkte je Einheit):',[(n,round(25*v,2)) for n,v in sorted(ex.items(),key=lambda x:-abs(x[1]))[:30]],{n:round(25*v,2) for n,v in ex.items() if n[0]!='T'})
    json.dump(dict(lw=dict(neg=LNEG,pos=LPOS,mitte=[float(x) for x in LWM],faktor=ex.get('L:liste',0.0)),extra=ex,sims=SIMS,aM=b[:NK].tolist(),aD=b[NK:2*NK].tolist(),sd=sd,w=w,arch=ar,stage=st,own={k['s']+'|'+k['k']:float(own[i]) for i,k in enumerate(KN)},simA={k['s']+'|'+k['k']:SIMA[i].tolist() for i,k in enumerate(KN)},tau=tau,guete=g,gueteC=gc,ngs={KN[i]['s']+'|'+KN[i]['k']:float(W[(I==i)|(J==i)].sum()) for i in range(N)},loao=[list(x) for x in out],partien=int(W.sum()),decks=N),open(os.environ.get('AUS','eichung6.json'),'w')); json.dump({n:float(SK[i]) for n,i in PL.items()},open('skill6.json','w')); print(f'fertig {time.time()-t0:.0f}s')
