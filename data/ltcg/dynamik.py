"""Wie reagiert das Meta? Aus acht Sets: Änderung des Anteils eines Decks von einem Zeitfenster zum nächsten, erklärt durch Siegquote und bisherigen Trend.
   python3 dynamik.py [Fenster in Tagen] -> dynamik.json (Koeffizienten)"""
import json,math,sys,datetime
import numpy as np
from collections import Counter,defaultdict
T=int(sys.argv[1]) if len(sys.argv)>1 else 4; D=[json.load(open('alle.json')),json.load(open('alle_alt.json'))]; day=lambda s:datetime.date.fromisoformat(s[:10]).toordinal(); rows=[]
for A in D:
    S=defaultdict(list)
    for i,l in enumerate(A['L']):
        if l[1]: S[l[0]].append((day(l[4]),l[1],l[7],l[8],l[9]))
    for s,L in S.items():
        d0=min(x[0] for x in L); W=defaultdict(lambda:defaultdict(lambda:[0,0.0,0])); 
        for d,k,w,l,t in L: r=W[(d-d0)//T][k]; r[0]+=1; r[1]+=w+t/2; r[2]+=w+l+t
        N={z:sum(r[0] for r in v.values()) for z,v in W.items()}
        for z in sorted(W):
            if z+1 not in W or N[z]<150 or N[z+1]<150: continue
            for k in W[z]:
                n0,w0,m0=W[z][k]; n1=W[z+1].get(k,[0,0,0])[0]
                if n0<6: continue
                p0=n0/N[z]; prev=W.get(z-1,{}).get(k,[0,0,0])[0] if z-1 in W and N.get(z-1,0)>=150 else None
                wr=(w0+0.48*40)/(m0+40); wk=sum(W[y][k][1] for y in W if y<=z and k in W[y]); mk=sum(W[y][k][2] for y in W if y<=z and k in W[y]); wrk=(wk+0.48*40)/(mk+40)
                mom=0.0 if prev is None else math.log((n0+1)/N[z])-math.log((prev+1)/N[z-1])
                rows.append((s,z,k,n0,N[z],n1,N[z+1],wr-0.5,wrk-0.5,mom,prev is not None))
print(len(rows),'Beobachtungen'); X=np.array([[1,r[7],r[8],r[9]] for r in rows]); y=np.array([math.log((r[5]+0.5)/r[6])-math.log((r[3]+0.5)/r[4]) for r in rows]); w=np.array([1/(1/(r[3]+0.5)+1/(r[5]+0.5)+0.05) for r in rows])
def fit(c):
    M=X[:,c]; H=(M*w[:,None]).T@M; b=np.linalg.solve(H,M.T@(w*y)); e=y-M@b; s2=(w*e*e).sum()/(len(y)-len(c)); se=np.sqrt(np.diag(np.linalg.inv(H))*s2); ym=(w*y).sum()/w.sum(); return b,se,1-(w*e*e).sum()/(w*(y-ym)**2).sum()
for n,c in (('Siegquote Fenster',[0,1]),('Siegquote bisher',[0,2]),('Trend',[0,3]),('Siegquote bisher + Trend',[0,2,3]),('beide + Trend',[0,1,2,3])): b,se,r2=fit(c); print(n.ljust(28),' '.join(f'{x:+.2f}±{s:.2f}' for x,s in zip(b,se)),'R²',round(r2,3))
b,se,r2=fit([0,2,3]); json.dump(dict(T=T,c=b.tolist(),se=se.tolist(),r2=r2),open('dynamik.json','w'))
