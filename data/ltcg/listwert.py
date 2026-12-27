"""Taugen Kartenwerte aus echten Partien, um innerhalb eines Decktyps die bessere Liste zu erkennen? Lernen auf sieben Sets, prüfen auf dem achten.
   python3 listwert.py -> listwert.json (Karten-id -> Wert je Exemplar in Punkten, geschrumpft)"""
import os; WURZEL=os.path.abspath(__file__).rsplit('/',3)[0]+'/'
import os
os.environ.setdefault('OMP_NUM_THREADS','1'); os.environ.setdefault('OPENBLAS_NUM_THREADS','1')
import json,math,sys,numpy as np
from collections import Counter,defaultdict
C={c['q']:c for c in json.load(open(WURZEL+'app/cards.json'))}; SK=json.load(open('skill6.json'))
D=[json.load(open('alle.json')),json.load(open('alle_alt.json'))]; X=[]; W=[]; N=[]; EX=[]
for A in D:
    L=A['L']; n=np.zeros(len(L)); w=np.zeros(len(L)); e=np.zeros(len(L)); s=np.array([SK.get(l[2],0.0) for l in L]); sg=lambda x:1/(1+math.exp(-x))
    for a,b,x in A['M']: p=sg(s[a]-s[b]); n[a]+=1; n[b]+=1; w[a]+=x; w[b]+=1-x; e[a]+=p; e[b]+=1-p
    for i,l in enumerate(L):
        if n[i] and l[3] and l[1] and len(l[3])==20: X.append(l); N.append(n[i]); W.append(w[i]); EX.append(e[i])
N=np.array(N); Y=(np.array(W)-np.array(EX))/N; SET=np.array([l[0] for l in X]); print(len(X),'Listen',int(N.sum()),'Partien-Seiten')
G=defaultdict(list)
for i,l in enumerate(X): G[(l[0],l[1])].append(i)
cnt=Counter(q for l in X for q in set(l[3])); T=[q for q,k in cnt.items() if k>=200]; tx={q:i for i,q in enumerate(T)}; istT=np.array([q>=1e7 for q in T]); M=np.zeros((len(X),len(T)),np.float32)
for i,l in enumerate(X):
    for q in l[3]:
        if q in tx: M[i,tx[q]]+=1
M=M.astype(float)
for g in G.values(): g=np.array(g); ww=N[g]/N[g].sum(); M[g]-=ww@M[g]; Y[g]-=ww@Y[g]
print('Karten',len(T),'davon Trainer',int(istT.sum()))
def fit(idx,tT,tP):
    m=M[idx]; w=N[idx]/0.25; H=(m*w[:,None]).T@m; lam=np.where(istT,1/tT**2,1/tP**2); Hi=np.linalg.inv(H+np.diag(lam)); return Hi@(m.T@(w*Y[idx])),np.sqrt(np.diag(Hi))
SETS=['C2','C1','B4b','B4a','B4','B3b','B3a','B3']
for tT,tP in ((0.005,1e-5),(0.01,1e-5),(0.02,1e-5),(0.01,0.005),(0.01,0.01)):
    num=den=0; r=[]
    for s in SETS:
        te=SET==s; b,_=fit(~te,tT,tP); p=M[te]@b; w=N[te]; a=(w*p*Y[te]).sum(); d=(w*p*p).sum(); num+=a; den+=d; r.append((s,round(a/d,2),round(1/math.sqrt(d/0.25),2),round(100*math.sqrt(d/w.sum()),2)))
    print(f'Streuung Trainer {tT} Pokémon {tP}: Steigung echt auf vorhergesagt {num/den:.2f} ±{1/math.sqrt(den/0.25):.2f} | je Set (Steigung, ±, Streuung der Vorhersage in Punkten)',r)
b,se=fit(np.ones(len(X),bool),0.01,0.005); O=sorted(((100*b[i],100*se[i],q,cnt[q]) for q,i in tx.items()),reverse=True); nm=lambda q:C[q].get('d') or C[q]['n']
print('beste Trainer:',' | '.join(f"{nm(q)} {e:+.2f}±{s:.2f}" for e,s,q,k in O if q>=1e7)[:1500]); print('schwächste:',' | '.join(f"{nm(q)} {e:+.2f}±{s:.2f}" for e,s,q,k in O[::-1] if q>=1e7)[:900]); print('Pokémon beste:',' | '.join(f"{nm(q)} {e:+.2f}±{s:.2f}" for e,s,q,k in O if q<1e7)[:700]); json.dump({str(q):[round(float(e),3),round(float(s),3),k] for e,s,q,k in O},open('listwert.json','w'))
