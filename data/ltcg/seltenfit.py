"""Eichung für Decks, die nicht in der Eichung stecken: Steigung der Simulatorstärke und Versatz aus seltenen Turnierdecks.
   Logit(echt) = cN + aN*Stärke_i - aM*Stärke_j + aD*Matchup + Kartenwert_i - eigene Stärke_j + Spieler. python3 seltenfit.py [schreiben] C2 C1 ...
   schreiben: aN, cN, restN nach eichung6.json, typischer Fehler (Punkte) nach rest_neu.json"""
import json,math,sys,os
import numpy as np
args=sys.argv[1:]; W=bool(args and args[0]=='schreiben'); args=args[1:] if W else args
src=open('seltenpruef.py').read(); src=src.split("r=np.array([x[1:] for x in rows])")[0].replace('sys.argv[1:]','args').replace("aD*Q[i][2][j],Q[i][3],-own[j]+sk,sk))","aD*Q[i][2][j],Q[i][3],-own[j]+sk,sk,aM*Q[i][0],-aM*A[j]))")
exec(src)
r=np.array([x[1:] for x in rows]); g=np.array([x[0] for x in rows]); y=r[:,0]; N=len(info); SI=r[:,6]; AJ=r[:,7]; print(N,'seltene Decks,',len(y),'echte Partien')
def fit(X,off,rs,pr=1e-6):
    k=X.shape[1]; lam=np.concatenate([np.full(k,pr),np.full(N,1/rs**2)]); b=np.zeros(k+N)
    for _ in range(12):
        z=X@b[:k]+b[k+g]+off; p=sg(z); w=p*(1-p); d=y-p
        Hkk=(X*w[:,None]).T@X+np.diag(lam[:k]); Hu=np.bincount(g,w,N)+lam[k:]; Hku=np.stack([np.bincount(g,w*X[:,i],N) for i in range(k)]); gr=np.concatenate([X.T@d-lam[:k]*b[:k],np.bincount(g,d,N)-lam[k:]*b[k:]])
        Sx=Hkk-(Hku/Hu)@Hku.T; db=np.linalg.solve(Sx,gr[:k]-(Hku/Hu)@gr[k:]); du=(gr[k:]-Hku.T@db)/Hu; b=b+np.concatenate([db,du])
    # Laplace-Randdichte für die Wahl von rs
    z=X@b[:k]+b[k+g]+off; ll=float(np.sum(y*z-np.logaddexp(0,z)))-0.5*float(np.sum(b[k:]**2)/rs**2)-0.5*float(np.sum(np.log(Hu*rs**2)))
    return b,np.sqrt(np.diag(np.linalg.inv(Sx))),ll
one=np.ones(len(y)); base=AJ+r[:,2]+r[:,3]+r[:,4]; best=None
for rs in (0.03,0.06,0.09,0.12,0.15,0.18,0.22,0.27):
    b,s,ll=fit(np.stack([one,SI],1),base,rs); best=max(best or (-1e18,),(ll,rs,b[0],s[0],b[1],s[1]))
ll,rs,c0,s0,c1,s1=best; print(f'Versatz {c0:+.3f} ±{s0:.3f} | Steigung c1 {c1:.2f} ±{s1:.2f} -> aN {aM*c1:.3f} statt {aM:.3f} | Streuung je Deck {rs:.2f} Logit = {25*rs:.1f} Punkte')
b,s,_=fit(np.stack([one,SI,r[:,2],r[:,3]],1),AJ+r[:,4],rs); print('alle vier frei: Versatz, Stärke, Matchup, Kartenwert ',' '.join(f'{b[i]:+.2f}±{s[i]:.2f}' for i in range(4)))
b,s,_=fit(np.stack([one,SI,SI*(SI>0)],1),base,rs); print('knickt die Gerade bei starken Decks ab? ',' '.join(f'{b[i]:+.2f}±{s[i]:.2f}' for i in range(3)))
for st in sorted({o['s'] for o in info}):
    t=np.array([info[i]['s']==st for i in g]); q=sg(c0+c1*SI+base); q0=sg(SI+base); print(f"  {st}: {int(t.sum())} Partien echt {100*y[t].mean():.1f} | neu vorhergesagt {100*q[t].mean():.1f} | bisher {100*q0[t].mean():.1f}")
def stufen(q,n=6):
    m=np.bincount(g,q,N); c=np.bincount(g,minlength=N); w=np.bincount(g,y,N); o=np.argsort(m/c); cs=np.cumsum(c[o]); out=[]
    for z in range(n):
        t=[o[i] for i in range(N) if cs[-1]*z/n<cs[i]<=cs[-1]*(z+1)/n]; out.append(f'{100*m[t].sum()/c[t].sum():.1f}->{100*w[t].sum()/c[t].sum():.1f}')
    return ' '.join(out)
def kreuz(k=10):
    "Vorhersage je Deck ohne dieses Deck in der Anpassung"
    rng=np.random.RandomState(1); f=rng.randint(0,k,N); q=np.zeros(len(y))
    global rows_
    for z in range(k):
        tr=f[g]!=z; te=~tr; X=np.stack([one,SI],1); lam=np.array([1e-6,1e-6]); b=np.zeros(2)
        yy=y[tr]; XX=X[tr]; of=base[tr]
        for _ in range(15): p=sg(XX@b+of); w=p*(1-p); b=b+np.linalg.solve((XX*w[:,None]).T@XX+np.diag(lam),XX.T@(yy-p)-lam*b)
        q[te]=sg(X[te]@b+base[te])
    return q
qk=kreuz(); ll_=lambda q:float(np.mean(y*np.log(q)+(1-y)*np.log(1-q))); q0=sg(SI+base); qn=sg(np.full(len(y),y.mean()*0)+0.0+0*SI) 
print('Stufen bisher ',stufen(q0)); print('Stufen neu (Deck jeweils ausgelassen)',stufen(qk)); print('Güte (mittlere Log-Likelihood, höher ist besser): bisher',round(ll_(q0),5),'neu',round(ll_(qk),5))
# je Deck: Korrelation und typischer Fehler, bereinigt um den Zufall
m=np.bincount(g,qk,N); c=np.bincount(g,minlength=N); w=np.bincount(g,y,N); v=np.bincount(g,qk*(1-qk),N); d=(w-m)/v; ok=c>=15; W_=v[ok]; print('Korrelation Vorhersage/echt je Deck (gewichtet, n>=15):',round(float(np.corrcoef(np.repeat(m[ok]/c[ok],c[ok]),np.repeat(w[ok]/c[ok],c[ok]))[0,1]),3),'| Decks',int(ok.sum()))
tau2=max(0.0,float((np.sum(W_*d[ok]**2)-ok.sum())/np.sum(W_))); print('typischer Fehler unbekannter Decks (ohne Zufall):',round(25*math.sqrt(tau2),2),'Punkte')
besser=ll_(qk)>ll_(q0) and abs(c1-1)>1.5*s1
if not besser: # Steigung wie in der Eichung, nur der Versatz kommt aus den seltenen Decks (auf 0 geschrumpft, Vorwissen ±0,05 Logit)
    b,s_,_=fit(one[:,None],SI+base,rs,pr=1/0.05**2); c1=1.0; c0=float(b[0]); s0=float(s_[0]); q1=sg(SI+base+c0); print(f'nur Versatz: {c0:+.3f} ±{s0:.3f} = {25*c0:+.1f} ±{25*s0:.1f} Punkte | Güte',round(ll_(q1),5)); print('Stufen mit Versatz ',stufen(q1)); json.dump(dict(decks=N,partien=len(y),stufen=[[float(z) for z in t.split('->')] for t in stufen(q1).split()],versatz=round(25*c0,1)),open('selten_kurz.json','w'))
if W:
    E['aN']=round(float(aM*c1),4); E['cN']=round(float(c0),4); E['restN']=round(math.sqrt(tau2),4); json.dump(E,open('eichung6.json','w')); json.dump(round(max(1.0,25*rs,25*math.sqrt(tau2)),2),open('rest_neu.json','w')); print('geschrieben: aN',E['aN'],'cN',E['cN'],'Fehler',round(25*E['restN'],2))
