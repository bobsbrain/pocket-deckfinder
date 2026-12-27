# Sagt der Simulator Unterschiede zwischen Listen DESSELBEN Archetyps voraus? python3 innen.py <umfeld-ausgabe> [Set]
# echte Listenbilanz (spielerbereinigt) minus Archetyp-Mittel gegen Simulator-Wert minus Archetyp-Mittel
import os; WURZEL=os.path.abspath(__file__).rsplit('/',3)[0]+'/'
import sys,json,math,numpy as np
sys.path.insert(0,WURZEL+'py'); sys.path.insert(0,WURZEL+'data/ltcg')
from modell1 import L,M,pl
SK=np.array(json.load(open('skill.json'))); R=json.load(open(sys.argv[1])); F=json.load(open('feld_c2.json')); W={f['k']:f['w'] for f in F}; T=sum(W.values()); SET=sys.argv[2] if len(sys.argv)>2 else 'C2'
sg=lambda x:1/(1+math.exp(-x)); sim={}
for key,r in R.items():
    if all(k in r['by'] for k in W): sim[key.split('|')[0]]=(sum(W[k]*r['by'][k][0]/r['by'][k][1] for k in W)/T, sum((W[k]/T)**2*0.25/r['by'][k][1] for k in W), r['k'])
real={}
for a,b,x in M:
    for i,j,y in ((a,b,x),(b,a,1-x)):
        l=L[i]
        if l[0]!=SET or not l[3]: continue
        k=','.join(map(str,sorted(l[3])))
        if k not in sim: continue
        o=SK[pl[l[2]]]-SK[pl[L[j][2]]]; e=real.setdefault(k,[0,0.0,0.0]); e[0]+=1; e[1]+=y; e[2]+=sg(o)
A={}
for k,(n,w,e) in real.items(): A.setdefault(sim[k][2],[]).append((k,n,w,e))
X=[];Y=[];G=[];VS=[]
for a,ls in A.items():
    ls=[l for l in ls if l[1]>=8]
    if len(ls)<2: continue
    n=np.array([l[1] for l in ls],float); r=np.array([(l[2]-l[3])/l[1] for l in ls]); s=np.array([sim[l[0]][0] for l in ls]); v=np.array([sim[l[0]][1] for l in ls])
    rm=np.average(r,weights=n); sm=np.average(s,weights=n); X+=list(s-sm); Y+=list(r-rm); G+=list(n); VS+=list(v)
X,Y,G,VS=map(np.array,(X,Y,G,VS)); sxx=(G*X*X).sum(); b=(G*X*Y).sum()/sxx; se=math.sqrt(0.25*sxx)/sxx; vx=np.average(X*X,weights=G); vn=np.average(VS,weights=G); vy=np.average(Y*Y,weights=G); ny=np.average(0.25/G,weights=G)
print(len(X),'Listen',int(G.sum()),'Partien | Steigung real auf Simulator',round(b,3),'±',round(1.96*se,3),'| Streuung Simulator',round(100*math.sqrt(vx),2),'davon Rauschen',round(100*math.sqrt(vn),2),'| Streuung echt',round(100*math.sqrt(vy),2),'davon Rauschen',round(100*math.sqrt(ny),2),'| entrauschte Steigung',round(b*vx/max(1e-9,vx-vn),2))
