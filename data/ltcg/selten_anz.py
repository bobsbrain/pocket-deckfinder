"""Schätzt die Vorhersage Decks mit vielen verschiedenen Pokémon zu gut ein? Zusatzmerkmale bei den seltenen Turnierdecks: Zahl der Endstufen-Pokémon, Summe der positiven Kartenwerte. python3 selten_anz.py"""
import json,math,sys,os
import numpy as np
args=['B4','B4a','B4b','C1','C2']
src=open('seltenpruef.py').read(); src=src.split("r=np.array([x[1:] for x in rows])")[0].replace('sys.argv[1:]','args').replace("aD*Q[i][2][j],Q[i][3],-own[j]+sk,sk))","aD*Q[i][2][j],Q[i][3],-own[j]+sk,sk,aM*Q[i][0],-aM*A[j]))").replace("w=0.0,p=0.0,off=0.0)","w=0.0,p=0.0,off=0.0,q=K[i]['q'],m=merk(K[i]['q']),l=liste(K[i]['q'],K[i]['ez']))")
exec(src)
f2=open('seltenfit.py').read(); exec(f2[f2.index("r=np.array([x[1:] for x in rows]); g=np"):f2.index("one=np.ones(len(y))")])
def arten(q):
    m={CARD[x]['n']:CARD[x] for x in q if x<1e7}; pre={c.get('f') for c in m.values()}; return [n for n in m if n not in pre]
AR=[arten(o['q']) for o in info]; nA=np.array([len(a) for a in AR],float); pos=np.array([sum(max(0,E['w'].get(n,0.0)) for n in a) for a in AR]); npos=np.array([sum(E['w'].get(n,0.0)>0.02 for n in a) for a in AR],float); mk=np.array([o['m'] for o in info]); lt=np.array([o['l'] for o in info])
one=np.ones(len(y)); base=AJ+r[:,2]+r[:,3]+r[:,4]+E['cN']; rs=0.06
def zeig(n,X):
    b,s,ll=fit(np.stack(X,1),base+SI,rs); print(n.ljust(62),'  '.join(f'{25*b[i]:+.2f} ±{25*s[i]:.2f}' for i in range(len(X))),' LL',round(ll,2))
print('Verteilung der Artenzahl',np.bincount(nA.astype(int)))
print('alle Werte in Punkten je Einheit; 0 = Vorhersage stimmt')
zeig('Versatz, Artenzahl-3',[one,(nA-3)[g]]); zeig('Versatz, Zahl der Pokémon mit Wert über +0,5',[one,npos[g]-npos.mean()]); zeig('Versatz, Summe positiver Werte (je 25 Punkte Logit)',[one,(pos-pos.mean())[g]]); zeig('Versatz, Kartenwert gesamt',[one,(mk-mk.mean())[g]]); zeig('Versatz, Listenwert',[one,(lt-lt.mean())[g]]); zeig('Versatz, Kartenwert, wenn 4+ Arten',[one,((nA>=4)*(mk-mk.mean()))[g]])
p=sg(SI+base); n=np.bincount(g,minlength=N); m=np.bincount(g,p,N); w=np.bincount(g,y,N)
for lo,hi in ((1,2),(3,3),(4,4),(5,9)):
    t=(nA>=lo)&(nA<=hi); print(f'  {lo}-{hi} Arten: {int(t.sum())} Decks, {int(n[t].sum())} Partien, vorhergesagt {100*m[t].sum()/n[t].sum():.1f} echt {100*w[t].sum()/n[t].sum():.1f} ±{50/math.sqrt(n[t].sum()):.1f}')
o=np.argsort(mk); cs=np.cumsum(n[o]); print('nach Kartenwert:')
for z in range(5):
    t=[o[i] for i in range(N) if cs[-1]*z/5<cs[i]<=cs[-1]*(z+1)/5]; print(f'  Kartenwert {25*np.average(mk[t],weights=n[t]):+.1f}: vorhergesagt {100*m[t].sum()/n[t].sum():.1f} echt {100*w[t].sum()/n[t].sum():.1f} ±{50/math.sqrt(n[t].sum()):.1f}')
