"""Welche KI-Fassung passt besser zu echten Turnieren? python3 vgl8.py <Set>:<sim.json>,<sim.json>,... ... ; Vergleich auf denselben Paaren, Zahl der Partien je Paar auf 12 vereinheitlicht"""
import os; WURZEL=os.path.abspath(__file__).rsplit('/',3)[0]+'/'
import sys,json,math,numpy as np
sys.path.insert(0,WURZEL+'py')
from collections import defaultdict
sg=lambda x:1/(1+np.exp(-x)); lg=lambda p:math.log(p/(1-p)); rng=np.random.default_rng(3)
SK=json.load(open('skill5.json')); D={'C':json.load(open('alle.json')),'B':json.load(open('alle_alt.json'))}
ALL=defaultdict(list)
for arg in sys.argv[1:]:
    s,fs=arg.split(':'); fs=fs.split(','); K=json.load(open(f's8/{s}_kn.json')); ix={k['k']:i for i,k in enumerate(K)}; A=D[s[0]]; L=A['L']; P={}
    for a,b,x in A['M']:
        if L[a][0]!=s: continue
        i,j=ix.get(L[a][1]),ix.get(L[b][1])
        if i is None or j is None or i==j: continue
        o=SK.get(L[a][2],0)-SK.get(L[b][2],0)
        if i>j: i,j,x,o=j,i,1-x,-o
        r=P.setdefault((i,j),[0,0,0]); r[0]+=x; r[1]+=1; r[2]+=o
    S=[{tuple(map(int,k.split(','))):v for k,v in json.load(open(f)).items()} for f in fs]; Q=[k for k in P if all(k in x and x[k][1]>=8 for x in S)]
    n=np.array([P[k][1] for k in Q],float); y=np.array([P[k][0]/P[k][1] for k in Q]); o=np.array([P[k][2]/P[k][1] for k in Q]); I=np.array([k[0] for k in Q]); J=np.array([k[1] for k in Q]); N=len(K)
    def sim(x):
        r=[]
        for k in Q:
            w,m=x[k]
            if m>12: w=rng.hypergeometric(int(round(w)),m-int(round(w)),12); m=12
            r.append((w+1)/(m+2))
        return np.array(r)
    # echte Stärke je Deck gegen seine echten Gegner, spielerbereinigt; Simulator mit denselben Gewichten
    off=sg(o)-0.5; ya=y-off
    def deck(v): 
        a=np.zeros(N); w=np.zeros(N); np.add.at(a,I,n*v); np.add.at(w,I,n); np.add.at(a,J,n*(1-v)); np.add.at(w,J,n); return a/np.maximum(w,1),w
    R,W=deck(ya); ok=W>=100; out=[]
    for f,x in zip(fs,S):
        reps=[]
        for _ in range(9):
            p=sim(x); T,_w=deck(p); c=np.average; m1,m2=c(T[ok],weights=np.sqrt(W[ok])),c(R[ok],weights=np.sqrt(W[ok])); ww=np.sqrt(W[ok]); cv=(ww*(T[ok]-m1)*(R[ok]-m2)).sum(); r=cv/math.sqrt((ww*(T[ok]-m1)**2).sum()*(ww*(R[ok]-m2)**2).sum()); sl=cv/(ww*(T[ok]-m1)**2).sum()
            z=np.log(p/(1-p)); wz=n; mm=np.average(z,weights=wz); yy=ya; rm=((wz*(z-mm)*(yy-np.average(yy,weights=wz))).sum())/math.sqrt((wz*(z-mm)**2).sum()*(wz*(yy-np.average(yy,weights=wz))**2).sum()); reps.append((r,sl,rm,100*np.std(T[ok])))
        e=np.mean(reps,0); out.append(e); ALL[f.split('/')[-2] if '/' in f else 'alt0'].append(e)
        print(s,f.ljust(26),f'Decks {ok.sum()} Paare {len(Q)} | Deckstärke r {e[0]:.3f} Steigung {e[1]:.2f} Streuung Sim {e[3]:.1f} | Paarungen r {e[2]:.3f}')
        if '-v' in fs or len(sys.argv)<3: 
            T,_w=deck(sim(x)); d=[(100*(R[i]-T[i]),K[i]['k'],100*T[i],100*R[i],int(W[i])) for i in range(N) if W[i]>=200]; d.sort(); print('   zu gut:',', '.join(f'{k} {a:.0f}/{b:.0f}' for _,k,a,b,c in d[:7])); print('   zu schlecht:',', '.join(f'{k} {a:.0f}/{b:.0f}' for _,k,a,b,c in d[::-1][:9]))
