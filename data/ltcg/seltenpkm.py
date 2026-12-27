"""Liegt die Vorhersage bei seltenen Decks mit bestimmten Pokémon regelmäßig daneben? python3 seltenpkm.py [schreiben] C2 C1 B4b B4a B4 (env SEL=Ordner der Simulationen seltener Decks)
   Zufallseffekte je Deck (rs) und je End-Pokémon (rp) auf den Rest nach der Vorhersage; Stärke der Effekte über die Randdichte, Gegenprobe an Decks, die nicht in der Anpassung stecken.
   schreiben: seltenpkm.json {rs, rp, w:{Pokémon:[Effekt, Fehler, Decks, Partien]}} in Logit, dazu nach eichung6.json die Tabelle wn = Kartenwert w + Effekt und wt = Energietypen, in denen sich das Pokémon bewährt hat. Sie gilt für alle Decks außerhalb der Eichung (vorhersage6.py, Tool)"""
import os; WURZEL=os.path.abspath(__file__).rsplit('/',3)[0]+'/'
import sys,json,math
import numpy as np
args=sys.argv[1:]; W=bool(args and args[0]=='schreiben'); args=args[1:] if W else args
src=open('seltenpruef.py').read().split("r=np.array([x[1:] for x in rows])")[0].replace('sys.argv[1:]','args'); exec(src)
r=np.array([x[1:] for x in rows]); g=np.array([x[0] for x in rows]); y=r[:,0]; N=len(info)
aN,cN=E.get('aN',[aM])[0] if isinstance(E.get('aN'),list) else E.get('aN',aM), E.get('cN',[0])[0] if isinstance(E.get('cN'),list) else E.get('cN',0.0)
off=r[:,1]*aN/aM+r[:,2]+r[:,3]+r[:,4]+cN
P=sorted({n for o in info for n in o['k'].split(' + ')}); ip={n:i for i,n in enumerate(P)}; M=np.zeros((N,len(P)))
for i,o in enumerate(info):
    for n in o['k'].split(' + '): M[i,ip[n]]=1
K=len(P); print(N,'Decks,',len(y),'Partien,',K,'End-Pokémon; aN',round(aN,3),'cN',round(cN,3))
def fit(tr,rs,rp):
    """Newton für c0 + Deckeffekt + Summe der Pokémon-Effekte ; tr = Maske der Partien"""
    gg=g[tr]; yy=y[tr]; oo=off[tr]; lam=np.concatenate([[1/0.1**2],np.full(K,1/rp**2),np.full(N,1/rs**2)]); b=np.zeros(1+K+N); A=np.concatenate([np.ones((N,1)),M],1)
    for _ in range(15):
        eta=A@b[:1+K]+b[1+K:]; p=sg(oo+eta[gg]); w=np.bincount(gg,p*(1-p),N); d=np.bincount(gg,yy-p,N)
        Huu=w+lam[1+K:]; Hku=A.T*w; gr=np.concatenate([A.T@d-lam[:1+K]*b[:1+K],d-lam[1+K:]*b[1+K:]]); Sx=(A.T*w)@A+np.diag(lam[:1+K])-(Hku/Huu)@Hku.T
        db=np.linalg.solve(Sx,gr[:1+K]-(Hku/Huu)@gr[1+K:]); du=(gr[1+K:]-Hku.T@db)/Huu; b=b+np.concatenate([db,du])
        if abs(db).max()<1e-7: break
    eta=A@b[:1+K]+b[1+K:]; z=oo+eta[gg]; ll=float(np.sum(yy*z-np.logaddexp(0,z)))-0.5*float(np.sum(lam*b*b))+0.5*float(np.sum(np.log(lam)))-0.5*(float(np.sum(np.log(Huu)))+float(np.linalg.slogdet(Sx)[1]))
    return b,np.sqrt(np.diag(np.linalg.inv(Sx))),ll
al=np.ones(len(y),bool); best=None; print('Randdichte (rs Streuung je Deck, rp je Pokémon, in Punkten):')
for rp in (0.004,0.04,0.06,0.08,0.10,0.12,0.16,0.20):
    z=[(fit(al,rs,rp)[2],rs) for rs in (0.06,0.12,0.18,0.24,0.30)]; l,rs=max(z); best=max(best or (-1e18,),(l,rs,rp)); print(f'  rp {25*rp:4.1f}  bestes rs {25*rs:4.1f}  {l:.2f}')
l,rs,rp=best; b,s,_=fit(al,rs,rp); ndk=M.sum(0); npa=M.T@np.bincount(g,minlength=N); print(f'gewählt: rs {25*rs:.1f} Punkte, rp {25*rp:.1f} Punkte')
# Gegenprobe: zehnfach, ganze Decks weglassen
rng=np.random.RandomState(3); f=rng.randint(0,10,N); q0=np.zeros(len(y)); q1=np.zeros(len(y))
for z in range(10):
    te=f[g]==z
    for q,rr in ((q0,0.004),(q1,rp)):
        bb,_,_=fit(~te,rs,rr); q[te]=sg(off[te]+(bb[0]+M@bb[1:1+K])[g[te]])
L=lambda q:float(np.sum(y*np.log(q)+(1-y)*np.log(1-q))); dl=(y*np.log(q1/q0)+(1-y)*np.log((1-q1)/(1-q0))); dk=np.bincount(g,dl,N); print(f'Gegenprobe an weggelassenen Decks: Gewinn {L(q1)-L(q0):+.2f} ±{math.sqrt(float(np.sum((dk-dk.mean())**2))):.2f} (Log-Wahrscheinlichkeit, positiv = Pokémon-Effekte helfen)')
o=sorted(range(K),key=lambda i:b[1+i]); print('niedrigste und höchste Effekte (Punkte, Fehler, Decks, Partien):')
for i in o[:12]+o[-10:]: print(f'  {P[i][:26]:26s} {25*b[1+i]:+.1f} ±{25*s[1+i]:.1f}  {int(ndk[i])} Decks {int(npa[i])}')
print('Versatz c0 in Punkten',round(25*float(b[0]),2))
if W:
  json.dump(dict(rs=rs,rp=rp,c0=float(b[0]),w={P[i]:[round(float(b[1+i]),4),round(float(s[1+i]),4),int(ndk[i]),int(npa[i])] for i in range(K)}),open('seltenpkm.json','w'),ensure_ascii=False)
  E['wn']={n:round(E['w'].get(n,0.0)+(float(b[1+ip[n]]) if n in ip else 0.0),5) for n in sorted(set(E['w'])|set(P))}; 
  # wt: Energietypen, mit denen ein Pokémon in echten Listen vorkam (mindestens 20 Listen oder ein Zehntel). Nur dort zählt ein positiver Kartenwert
  LI=json.load(open('alle.json'))['L']+json.load(open('alle_alt.json'))['L']; cnt={}
  for l in LI:
    if not l[3] or not l[10]: continue
    m={CARD[q]['n']:CARD[q] for q in l[3] if q in CARD and q<1e7}; pre={c.get('f') for c in m.values()}
    for x in m:
      if x in pre: continue
      z=cnt.setdefault(x,[0]*8+[0]); z[8]+=1
      for e in set(l[10]):
        if e<8: z[e]+=1
  E['wt']={x:[e for e in range(8) if z[e]>=20 or z[e]>=0.1*z[8]] for x,z in sorted(cnt.items()) if E['wn'].get(x,0)>0.001}; json.dump(E,open('eichung6.json','w')); print('seltenpkm.json und eichung6.json (wn) geschrieben')
