"""Übersicht der bewerteten Kandidaten: python3 sicht.py best8.json[,best7.json] [Anzahl]
   Wert heute / in einer Woche, unangenehmstes Drittel, Top-8- und Turniersieg-Chance (128 Leute), 5 Siege am Stück, beste und schlechteste Paarungen (gewichtet nach Häufigkeit), Energie"""
import os; WURZEL=os.path.abspath(__file__).rsplit('/',3)[0]+'/'
import json,sys
from turn_mod import held
D=WURZEL+'data/ltcg/'; F=json.load(open(D+'feld_c2.json')); W=[f['w'] for f in F]; TY='Pflanze Feuer Wasser Elektro Psycho Kampf Finsternis Metall'.split()
E={}
for f in sys.argv[1].split(','):
    for o in json.load(open(D+f)): E.setdefault((o['k'],o['r']),o)
N=int(sys.argv[2]) if len(sys.argv)>2 else 40; tm=max(W); mx=sum(W)
for o in sorted(E.values(),key=lambda o:-o['m'][0])[:N]:
    t,s=held(o['p']); pp=[(p,w/mx,f['k']) for p,w,f in zip(o['p'],W,F)]; gr=[x for x in pp if x[1]>=0.03]; gr.sort(reverse=True)
    print(f"{100*o['m'][0]:.1f} W{100*o['m'][1]:.1f} D{100*o['lo'][0]:.1f} T8 {100*t:.1f} Sieg {100*s:.2f} n{o['n']} ±{o['se']} FS{100*o['fs']:.0f} {TY[o['ez'][0]][:5]} | {o['k']}#{o['r']} | + "+', '.join(f"{k[:26]} {100*p:.0f}" for p,w,k in gr[:3])+' | - '+', '.join(f"{k[:26]} {100*p:.0f}" for p,w,k in gr[::-1][:3]))
