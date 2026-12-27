"""Turnierchancen (Top 8 und Sieg bei 128 Leuten) für Siegchancen gegen die 30 Felddecks in der Reihenfolge von feld_c2.json. Gleiche Rechnung wie im Tool."""
import os; WURZEL=os.path.abspath(__file__).rsplit('/',3)[0]+'/'
import json,numpy as np
LT=WURZEL+'data/ltcg/'; TP=WURZEL+'app/'
sg=lambda x:1/(1+np.exp(-x)); lg=lambda p:np.log(p/(1-p))
ID=json.load(open(LT+'feldid.json')); FD=json.load(open(LT+'feld_c2.json')); ME=json.load(open(TP+'meta.json')); P={d['id']:np.array(d['p']) for d in ME['d']}; F=[f['k'] for f in ME['f']]
REIHE=[F.index(ID[f['k']]) for f in FD]   # Stelle des Felddecks n in der Reihenfolge des Tools
W0=np.array([f['w'][0] for f in ME['f']],float); W0/=W0.sum(); Z=lg(np.array([P[k] for k in F])); MM=(Z-Z.T)/2
KST=[(-2.857,.01126),(-1.3556,.22208),(0,.53333),(1.3556,.22208),(2.857,.01126)]; SK=np.array([z*.34 for z,_ in KST]); WK=np.array([g for _,g in KST])
Q=sg(MM[:,None,:,None]+SK[None,:,None,None]-SK[None,None,None,:]).reshape(150,150)
def feld(w=W0):
    s=lambda c:Q@(c/c.sum()) if c.sum()>0 else np.zeros(150)
    A=(w[:,None]*WK[None,:]).ravel(); B=np.zeros(150); R=[]
    for r in range(7):
        R.append((A/A.sum(),B/B.sum() if B.sum() else B)); a,b=s(A),s(B); B=B*b+A*(1-a); A=A*a
    c=(A+B)/(A+B).sum(); KO=[]
    for r in range(3): KO.append(c); c=c*s(c); c=c/c.sum()
    return R,KO
STD=feld()
def held(p,staerke=0.0,T=STD,reihe='feld'):
    """p in der Reihenfolge von feld_c2.json (reihe='feld') oder des Tools (reihe='tool')"""
    p=np.array(p,float); 
    if reihe=='feld': x=np.empty(30); x[REIHE]=p; p=x
    g=sg(lg(np.clip(p,.02,.98))[:,None]+staerke-SK[None,:]).ravel(); a,b=1.0,0.0
    for x,y in T[0]: q=g@x; b=b*(g@y)+a*(1-q); a*=q
    t=a+b; s=t
    for c in T[1]: s*=g@c
    return t,s
if __name__=='__main__':
    D={d['id']:d for d in json.load(open(TP+'decks.json'))}
    R=sorted(((held(D[k]['by'],reihe='tool'),k) for k in P),reverse=True)
    for (t,s),k in R[:14]: print(f'{100*t:.1f} % Top 8, {100*s:.2f} % Sieg  {100*D[k]["pe"]:.1f}',k)
