"""Endwerte für den Limitierten Kampf: rechnet Simulatorpartien mit der Eichung am echten C1-Turnier in Siegquoten gegen die erwarteten Gegner um.
   python3 wert.py <Kandidaten.json [{k,r,q,ez}]> <Partien der Felddecks untereinander (simpaare.js), mehrere mit Komma> <Partien der Kandidaten gegen das Feld (umfeld.js), mehrere mit Komma> [aus = wert.json]
   Feld: feld.json [{k,q,ez,w}], Eichung: eichung.json. Ergebnis {feld:[k],d:{"Kern#Nr": {k,q,ez,pe,se,by,n,roh,u}}}
   Fehler (se) = Streuung der Pokémon- und Deckabweichungen aus der Eichung, Unsicherheit der Steigung und Zufall der Simulation."""
import json,sys,os,math
import numpy as np
from collections import defaultdict
from eichung import zerlegen,zusammen,sg
HIER=os.path.dirname(os.path.abspath(__file__))+'/'; key=lambda q,ez:','.join(map(str,sorted(q)))+'|'+','.join(map(str,sorted(ez)))
def rechne(K,RR,UM,aus=None,zeig=20):
    F=json.load(open(HIER+'feld.json')); E=json.load(open(HIER+'eichung.json')); nf=len(F); w=np.array([f['w'] for f in F],float); R=zusammen(RR); U=[json.load(open(f)) for f in UM]; A=list(F)
    for k in K:
        by=defaultdict(lambda:[0.0,0])
        for u in U:
            for o,(a,n) in (u.get(key(k['q'],k['ez'])) or {}).get('by',{}).items(): by[o][0]+=a; by[o][1]+=n
        i=len(A); A.append(k); k['n']=int(sum(v[1] for v in by.values()))
        for j,f in enumerate(F):
            if by[f['k']][1]: R[j,i]=[by[f['k']][1]-by[f['k']][0],by[f['k']][1]]
    n=len(A); W=np.r_[w,np.full(n-nf,1e-6)]; D,Q,sr=zerlegen(R,n,W); mon,dk=E['mon'],E['deck']; u=np.zeros(n); vu=np.zeros(n)
    for i,d in enumerate(A):
        ms=d['k'].split(' + '); u[i]=sum(mon.get(m,0) for m in ms)+dk.get(d['k'],0); vu[i]=sum(E['monse'].get(m,E['tm'])**2 for m in ms)+E['tr']**2
    g=E['sd']*D+u; P=np.array([[sg(g[i]-g[j]+E['sm']*Q[i,j]) for j in range(nf)] for i in range(n)]); out={}
    for i,d in enumerate(A):
        by=P[i].copy()
        if i<nf: by[i]=0.5
        nn=d.get('n') or sum(R[min(i,j),max(i,j)][1] for j in range(nf) if j!=i); pe=float((by*w).sum()/w.sum()); se=25*math.sqrt(vu[i]+(E['se'][0]*(D[i]-(D[:nf]*w).sum()/w.sum()))**2+E['sd']**2*4/max(nn,1))
        out[d['k']+'#'+str(d.get('r','feld'))]=dict(k=d['k'],q=d['q'],ez=d['ez'],pe=round(pe,4),se=round(se,1),by=[round(float(x),4) for x in by],n=int(nn),roh=round(float(sg(D[i])),4),u=round(float(25*u[i]),1))
    if aus: json.dump(dict(feld=[f['k'] for f in F],fa=[round(float(x),4) for x in D[:nf]],fo=[round(float(x),4) for x in u[:nf]],t=round(sr*sr,4),d=out),open(aus,'w'),ensure_ascii=False) # fa, fo, t braucht der Finder im Tool (limEich in app.js)
    for k,v in sorted(out.items(),key=lambda x:-x[1]['pe'])[:zeig]:
        s=sorted(zip(v['by'],w)); t=0; a=0
        for b,x in s:
            x=min(x,w.sum()/3-t); t+=x; a+=b*x
        print(f"{100*v['pe']:5.1f} ±{v['se']:.1f} | Simulator {100*v['roh']:5.1f} Abweichung {v['u']:+.1f} | schwächstes Drittel {100*a/max(t,1e-9):.0f} | {v['n']} | {k}")
    return out
if __name__=='__main__': rechne(json.load(open(sys.argv[1])),[f for f in sys.argv[2].split(',') if f],[f for f in sys.argv[3].split(',') if f],sys.argv[4] if len(sys.argv)>4 else HIER+'wert.json',60)
