"""Zufallsfehler der erwarteten Siegquote allein durch die endliche Zahl an Simulatorpartien (Bootstrap über die einzelnen Paarungen).
   from rauschen import Rauschen; R=Rauschen(V); R.sd(rec,q,ez,own=0,i=0) -> Standardabweichung in Prozentpunkten"""
import random,math
from vorhersage6 import sg,lg
class Rauschen:
    def __init__(s,V,B=60,seed=5): s.V=V; s.B=B; s.rnd=random.Random(seed)
    def wert(s,rec,q,ez,own=0.0,i=0): return s.V.mittel([sg(lg(p)+own) for p in s.V.neu(rec,q,ez=ez)],i)
    def zieh(s,rec):
        by={}
        for f,(w,n) in rec['by'].items():
            p=min(.97,max(.03,(w+.5)/(n+1))); x=p+s.rnd.gauss(0,1)*math.sqrt(p*(1-p)/n); by[f]=[min(.995,max(.005,x))*n,n]
        return dict(rec,by=by)
    def sd(s,rec,q,ez,own=0.0,i=0):
        X=[s.wert(s.zieh(rec),q,ez,own,i) for _ in range(s.B)]; m=sum(X)/len(X); return 100*math.sqrt(sum((x-m)**2 for x in X)/(len(X)-1))
