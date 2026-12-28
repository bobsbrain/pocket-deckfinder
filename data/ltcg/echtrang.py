"""Rangliste allein aus echten Turnierpartien: jede Pokémon-Zusammenstellung, bereinigt um Spielstärke und Gegner (Bradley-Terry mit Schrumpfung).
   python3 echtrang.py [Sets C2] [Mindestpartien 60]
Ausgegeben wird die Siegquote gegen das heutige Gegnerfeld (feld_c2.json) bei gleich starken Spielern."""
import json,math,sys
from collections import defaultdict,Counter
import numpy as np
import scipy.sparse as sp
from scipy.sparse.linalg import cg
W=__file__.rsplit('/data/',1)[0]+'/' if '/data/' in __file__ else '../../'; lade=lambda p:json.load(open(p)); H=W+'data/ltcg/'
C={c['q']:c for c in lade(W+'app/cards.json')}; A=lade(H+'alle.json'); L,M=A['L'],A['M']; SK=lade(H+'skill6.json'); F=lade(H+'feld_c2.json')
sets=(sys.argv[1] if len(sys.argv)>1 else 'C2').split(','); MIN=int(sys.argv[2]) if len(sys.argv)>2 else 60
pk=lambda q:tuple(sorted(Counter(C[x]['n'] for x in q if not C[x].get('u')).items())); de={c['n']:c['d'] for c in C.values()}
I=[i for i,l in enumerate(L) if l[0] in sets]; on=set(I); lab=lambda l:l[1] or '?'
komp={i:(L[i][0],pk(L[i][3]) if L[i][3] else ('?',lab(L[i]))) for i in I}; arch={i:(L[i][0],lab(L[i])) for i in I}
# Spalten: Deck über alle Sets, Deck je Set, Zusammenstellung, Person im Deck (Rest der Spielstärke). Streuungen in Logit: Decks unterscheiden sich um 2,5 Punkte, Fassungen desselben Decks kaum
cols={}; ci=lambda k:cols.setdefault(k,len(cols)); G=[(a,b,x) for a,b,x in M if a in on and b in on]
def teile(i): k=komp[i]; return [ci(('A',arch[i][1])),ci(('a',)+arch[i]),ci(('k',k[1])),ci(('p',L[i][2],lab(L[i])))]
r,c,v=[],[],[]
for n,(a,b,x) in enumerate(G):
    for t in teile(a): r.append(n); c.append(t); v.append(1.)
    for t in teile(b): r.append(n); c.append(t); v.append(-1.)
X=sp.csr_matrix((v,(r,c)),shape=(len(G),len(cols))); y=np.array([g[2] for g in G],float); off=np.array([SK.get(L[a][2],0)-SK.get(L[b][2],0) for a,b,_ in G])
SD={'A':.085,'a':.05,'k':.035,'p':.10}; lam=np.zeros(len(cols))
for k,i in cols.items(): lam[i]=1/SD[k[0]]**2
w=np.zeros(len(cols)); XT=X.T.tocsr()
def loese(Q,b): d=1/Q.diagonal(); return cg(Q,b,rtol=1e-6,maxiter=2000,M=sp.diags(d))[0]
for _ in range(8):
    p=1/(1+np.exp(-(X@w+off))); Q=(XT@sp.diags(p*(1-p))@X+sp.diags(lam)).tocsr(); dw=loese(Q,XT@(y-p)-lam*w); w+=dw
    if abs(dw).max()<1e-4: break
# Gegnerfeld: Deck je neuestem Set
fk=[f for f in F if ('a','C2',f['k']) in cols]; fw=np.array([f['w'] for f in fk]); fw=fw/fw.sum(); fx=np.array([w[cols[('a','C2',f['k'])]]+w[cols[('A',f['k'])]] for f in fk])
T=defaultdict(lambda:[0,0.,0,0]); 
for a,b,x in G:
    for i,z in ((a,x),(b,1-x)): t=T[komp[i][1]]; t[0]+=1; t[1]+=z
for i in I: t=T[komp[i][1]]; t[2]+=1; t[3]+=(L[i][6] or 999)<=8
aus=[]
for k,t in T.items():
    if t[0]<MIN or k[0]=='?': continue
    labs=Counter(arch[i] for i in I if komp[i][1]==k); s=max(sets,key=lambda s:(sum(v for (q,_),v in labs.items() if q==s)>0,s=='C2')); la=max((v,a) for (q,a),v in labs.items() if q==s)[1]
    u=np.zeros(len(cols)); u[cols[('A',la)]]=1; u[cols[('a',s,la)]]=1; u[cols[('k',k)]]=1
    m=u@w; sd=math.sqrt(u@loese(Q,u)); g=1/(1+np.exp(-(m-fx))); aus.append((100*(g*fw).sum(),25*sd,t,k,s))
aus.sort(key=lambda x:-x[0])
if __name__=='__main__':
    print(len(G),'Partien,',len(I),'Listen; Siegquote gegen das heutige Feld bei gleicher Spielstärke')
    for e,s,t,k,q in aus[:int(sys.argv[3]) if len(sys.argv)>3 else 30]: print(f"{e:5.1f} ±{s:.1f}  {t[1]:.0f}/{t[0]}, {t[2]} Listen, {t[3]}x Top 8  "+', '.join(f"{n} {de.get(d,d)}" for d,n in k))
