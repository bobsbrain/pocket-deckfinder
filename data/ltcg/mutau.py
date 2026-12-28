"""Mittel und Streuung aller feinabgestimmten neuen Listen (umf7_neu.json, 102 Stück) mit der aktuellen Eichung -> mutau.json {mu, tau}
   bewertung.py schrumpft damit Ausreißer: Ein neues Deck, das im Simulator weit über den anderen liegt, hatte meist auch Glück. Nach jeder neuen Eichung laufen lassen (steht in bewerten.sh)."""
import os,sys,json,math,subprocess
os.environ.setdefault('MODELL','6'); os.environ.setdefault('SIMD','s910'); D=os.path.dirname(os.path.abspath(__file__))+'/'; os.chdir(D)
from vorhersage6 import Vorhersage6
from rauschen import Rauschen
subprocess.run([sys.executable,'pool7.py','_mutau.json','umf7_neu.json','umf7_neu_b.json'],check=True,stdout=subprocess.DEVNULL); U=json.load(open('_mutau.json')); os.remove('_mutau.json')
V=Vorhersage6(); R=Rauschen(V,B=24); m=[]; s=[]
for k,r in U.items():
    q,ez=[list(map(int,x.split(','))) for x in k.split('|')]; m.append(100*V.mittel(V.neu(r,q,ez=ez),0)); s.append(R.sd(r,q,ez))
n=len(m); w=[1/(1.5**2+x*x) for x in s]; mu=sum(a*b for a,b in zip(w,m))/sum(w); var=sum((x-mu)**2 for x in m)/(n-1)-sum(x*x for x in s)/n; tau=math.sqrt(max(0.25,var))
json.dump(dict(mu=round(mu,2),tau=round(tau,2),listen=n,rauschen=round(math.sqrt(sum(x*x for x in s)/n),2)),open('mutau.json','w')); print(open('mutau.json').read())
