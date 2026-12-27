"""Turniermodell gegen echte Endstände (C2 und C1): Anteil der Top-Runde je Deck."""
import os; WURZEL=os.path.abspath(__file__).rsplit('/',3)[0]+'/'
import os,sys; sys.path.insert(0,WURZEL+'py')
import json,math,glob,numpy as np
from collections import Counter,defaultdict
sg=lambda x:1/(1+np.exp(-x)); lg=lambda p:np.log(p/(1-p)); TP=WURZEL+'app/'
D=json.load(open(TP+'decks.json')); ME=json.load(open(TP+'meta.json')); by={d['id']:np.array(d['by']) for d in D}; F=[f['k'] for f in ME['f']]; FD=json.load(open('feld_c2.json')); print(FD[0].keys())
W=np.array([by[k] for k in F]); MM=(lg(W)-lg(W).T)/2; SIG=0.34
GH=np.polynomial.hermite_e.hermegauss(5); SK=GH[0]*SIG; WK=GH[1]/GH[1].sum()
Q=sg(MM[:,None,:,None]+SK[None,:,None,None]-SK[None,None,None,:]).reshape(150,150)   # (Deck,Stärke) gegen (Deck,Stärke)
def turnier(w,R,held=None,s=0.0):
    """Anteile je Niederlagenzahl nach R Runden ; held = Logit gegen die Felddecks"""
    c=[(w[:,None]*WK[None,:]).ravel()]; spur=[]
    for r in range(R):
        neu=[np.zeros(150) for _ in range(r+2)]; qs=[]
        for l,x in enumerate(c):
            m=x.sum(); q=Q@(x/m); neu[l]+=x*q; neu[l+1]+=x*(1-q); qs.append(x/m)
        spur.append(qs); c=neu
    return c,spur
def cut(c,N,K):
    """wer kommt in die Top K: nach Niederlagen aufgefüllt"""
    rest=K; an=[]; out=np.zeros(150)
    for x in c:
        n=N*x.sum(); f=min(1,rest/n) if n>0 else 0; an.append(f); out+=x*f*N; rest-=n*f
        if rest<=1e-9: break
    return out,an
# echte Turniere: Schweizer Runden, Größe der Endrunde
A=json.load(open('alle.json'))['L']; tn={a['id']:a for a in json.load(open('tournaments.json'))}; nach=defaultdict(list)
for l in A:
    if l[6] is not None: nach[l[11]].append(l)
key=json.load(open('feldid.json')); print(sum(v in F for v in key.values()),'Felddecks zugeordnet'); st=Counter()
for S in ('C2','C1'):
    real=Counter(); basis=Counter(); eint=Counter(); mod=Counter(); nt=0; tot=0; sizes=Counter()
    for t,ls in nach.items():
        if ls[0][0]!=S: continue
        try: J=json.load(open(f'pa/{t}.json'))
        except Exception: continue
        N=ls[0][5]; e=set()
        for m in J:
            if str(m.get('phase'))!='1': e|={m.get('player1'),m.get('player2')}
        e.discard(None); K=len(e)
        if N<48 or K not in (4,8,16,32): continue
        R=max(int(m['round']) for m in J if str(m.get('phase'))=='1'); sizes[(K,R)]+=1; nt+=1
        # Feld dieses Turniers: Felddecks nach echten Anteilen
        w=np.array([sum(1 for l in ls if key.get(l[1])==k) for k in F],float); n=w.sum()
        if n<20: continue
        c,_=turnier(w/n,R); o,_=cut(c,1.0,K/N); o=o.reshape(30,5).sum(1)  # Anteil am ganzen Feld, der in der Endrunde steht
        for j,k in enumerate(F): mod[k]+=o[j]*n; eint[k]+=w[j]; basis[k]+=w[j]*K/N
        for l in ls:
            if key.get(l[1]) and l[2] in e: real[key[l[1]]]+=1
            elif key.get(l[1]) and l[6]<=K and l[2] not in e: st['Platz ohne Endrunde']+=1
    print('==',S,nt,'Turniere',sizes.most_common(6)); print('Deck | Einträge | echt in der Endrunde | erwartet ohne Unterschiede | Modell')
    x=[]; 
    for k in F:
        if eint[k]>=25: x.append((eint[k],real[k],basis[k],mod[k],k))
    x.sort(reverse=True)
    for e_,r_,b_,m_,k in x: print(f'{k:34s} {int(e_):5d} {r_:4d} {b_:6.1f} {m_:6.1f}')
    a=np.array([[q[1],q[2],q[3]] for q in x],float); ll=lambda m:(a[:,0]*np.log(m)-m).sum(); s1=a[:,0].sum()/a[:,1].sum(); s2=a[:,0].sum()/a[:,2].sum(); print('Summe echt/ohne/Modell',a.sum(0).round(1),'Poisson-Gewinn des Modells gegenüber gleichen Quoten:',round(ll(a[:,2]*s2)-ll(a[:,1]*s1),2))
    g=np.log(a[:,2]*s2/(a[:,1]*s1)); wt=a[:,1]; 
    # Steigung: echte Quote ~ Modellquote^b
    from scipy.optimize import minimize_scalar
    f=lambda b:-(a[:,0]*np.log(a[:,1]*np.exp(b*g)*(a[:,0].sum()/(a[:,1]*np.exp(b*g)).sum()))).sum(); b=minimize_scalar(f,bounds=(-3,5),method='bounded').x; h=1e-2; se=1/math.sqrt((f(b+h)-2*f(b)+f(b-h))/h**2); print('Steigung echte gegen vorhergesagte Überquote:',round(b,2),'±',round(se,2))
print(st)
