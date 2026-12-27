"""Hält die Vorhersage bei seltenen Decks, die nicht in der Eichung stecken? python3 seltenpruef.py C2 C1 ... (env SIMD=Ordner der Eichsimulation nur für die Namen, EICH=eichung6.json, SEL=sel)
   Logit(echt) = c0 + c1*aM*(Stärke_i-Stärke_j) + c2*aD*Matchup + c3*Kartenwert_i - eigene Stärke_j + Spieler; c0=0 und c1=c2=c3=1 hieße: Vorhersage stimmt"""
import os; WURZEL=os.path.abspath(__file__).rsplit('/',3)[0]+'/'
import json,math,sys,os
import numpy as np
from collections import defaultdict
sg=lambda x:1/(1+np.exp(-x)); E=json.load(open(os.environ.get('EICH','eichung6.json'))); SK=json.load(open('skill6.json')); aM,aD=E['aM'][0],E['aD'][0]; SEL=os.environ.get('SEL','sel'); T2=0.17
CARD={c['q']:c for c in json.load(open(WURZEL+'app/cards.json'))}
from lw2 import Listenwert
LWX=Listenwert(); LL=E.get('lw')
def liste(q,ez):
    if not LL or os.environ.get('OHNELISTE'): return 0.0
    S,N=LWX.teile(q,ez); return LL['faktor']*(LL['neg']*(S-LL['mitte'][0])+LL['pos']*(N-LL['mitte'][1]))/25
def merk(q):
    m={CARD[x]['n']:CARD[x] for x in q if x<1e7}; pre={c.get('f') for c in m.values()}; return sum(E['w'].get(n,0.0) for n in m if n not in pre)+E['stage'][max(c['s'] for c in m.values())]
D={'C':json.load(open('alle.json')),'B':json.load(open('alle_alt.json'))}; rows=[]; info=[]
for s in sys.argv[1:]:
    K=json.load(open(f'{SEL}/{s}_kn.json')); R=json.load(open(f'{SEL}/{s}_sim.json')); by=defaultdict(dict)
    for k,(w,n) in R.items(): j,i=map(int,k.split(',')); by[i][j]=(n-w,n)
    A={i:E['simA'][s+'|'+k['k']][0] for i,k in enumerate(K) if not k.get('selten')}; own={i:E['own'][s+'|'+k['k']] for i,k in enumerate(K) if not k.get('selten')}; ix={k['k']:i for i,k in enumerate(K)}; Q={}
    for i,b in by.items():
        z={j:math.log((w+1)/(n-w+1)) for j,(w,n) in b.items()}; v={j:1/(n*((w+1)/(n+2))*(1-(w+1)/(n+2))) for j,(w,n) in b.items()}; g={j:1/(v[j]+T2) for j in b}; a=sum(g[j]*(z[j]+A[j]) for j in b)/sum(g.values()); Q[i]=(a,1/sum(g.values()),{j:(z[j]-(a-A[j]))*T2/(T2+v[j]) for j in b},merk(K[i]['q'])+liste(K[i]['q'],K[i]['ez']))
    L=D[s[0]]['L']; ii={}
    for a,b,x in D[s[0]]['M']:
        if L[a][0]!=s: continue
        for u,v,y in ((a,b,x),(b,a,1-x)):
            i,j=ix.get(L[u][1]),ix.get(L[v][1])
            if i is None or j is None or not K[i].get('selten') or K[j].get('selten') or i not in Q or j not in Q[i][2]: continue
            if i not in ii: ii[i]=len(info); info.append(dict(s=s,k=K[i]['k'],a=Q[i][0],va=Q[i][1],f=Q[i][3],n=0,w=0.0,p=0.0,off=0.0))
            sk=SK.get(L[u][2],0)-SK.get(L[v][2],0); rows.append((ii[i],y,aM*(Q[i][0]-A[j]),aD*Q[i][2][j],Q[i][3],-own[j]+sk,sk))
r=np.array([x[1:] for x in rows]); g=np.array([x[0] for x in rows]); y=r[:,0]; N=len(info); print(N,'seltene Decks,',len(y),'echte Partien, Siegquote echt',round(100*y.mean(),1))
va=np.array([o['va'] for o in info]); aa=np.array([o['a'] for o in info]); print('Streuung der Simulatorstärke',round(float(aa.std()),2),'davon Rauschen',round(float(math.sqrt(va.mean())),2))
def fit(X,off,rs=0.25):
    """logistisch mit Zufallseffekt je Deck"""
    k=X.shape[1]; Z=np.zeros((len(y),k+N)); Z[:,:k]=X; Z[np.arange(len(y)),k+g]=1; lam=np.concatenate([np.full(k,1e-6),np.full(N,1/rs**2)]); b=np.zeros(k+N)
    for _ in range(12):
        p=sg(Z@b+off); w=p*(1-p); H=(Z*w[:,None]).T@Z+np.diag(lam); b=b+np.linalg.solve(H,Z.T@(y-p)-lam*b)
    C=np.linalg.inv(H); return b,np.sqrt(np.diag(C))
o=r[:,4]; one=np.ones(len(y)); f=lambda n,X,off: (lambda b,s:print(n.ljust(48),'  '.join(f'{b[i]:+.3f} ±{s[i]:.3f}' for i in range(X.shape[1]))))(*fit(X,off))
f('nur Versatz c0 (Vorhersage sonst geglaubt)',one[:,None],r[:,1]+r[:,2]+r[:,3]+o); f('c0, c1 Stärke, c2 Matchup, c3 Kartenwert',np.stack([one,r[:,1],r[:,2],r[:,3]],1),o); f('c0, c1',np.stack([one,r[:,1]],1),r[:,2]+r[:,3]+o)
p=sg(r[:,1]+r[:,2]+r[:,3]+o); p0=sg(r[:,1]+r[:,2]+r[:,3]+o-r[:,5]) # ohne Spielerstärke
m=np.zeros(N); n=np.zeros(N); w=np.zeros(N); np.add.at(n,g,1); np.add.at(m,g,p); np.add.at(w,g,y); q=m/n; ordn=np.argsort(q); cs=np.cumsum(n[ordn]); print('Nach vorhergesagter Siegquote sortiert (je ein Fünftel der Partien):')
for z in range(5):
    t=[ordn[i] for i in range(N) if cs[-1]*z/5<cs[i]<=cs[-1]*(z+1)/5]; print(f'  vorhergesagt {100*m[t].sum()/n[t].sum():.1f}  echt {100*w[t].sum()/n[t].sum():.1f} ±{50/math.sqrt(n[t].sum()):.1f}  ({len(t)} Decks, {int(n[t].sum())} Partien)')
if os.environ.get('V'):
    for i in ordn[::-1][:40]: print(f"  {info[i]['s']} {info[i]['k'][:44]:44s} vorhergesagt {100*q[i]:.0f} echt {100*w[i]/n[i]:.0f} n{int(n[i])} Sim {info[i]['a']:+.2f} Karten {25*info[i]['f']:+.1f}")
if os.environ.get('V') and len(sys.argv)>5: os.system('python3 seltenfit.py schreiben '+' '.join(sys.argv[1:])+' > seltenfit.log 2>&1')
