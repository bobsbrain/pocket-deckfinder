"""Auswahl für das Tool: beste Meta-Decks (konstant UND stark) und je Archetyp die empfohlene echte Liste -> auswahl.json"""
import json,sys,math
from set_cfg import SET, FILES
R=json.load(open('rang.json')); B=json.load(open('bestand.json')); F={f['k'] for f in json.load(open(FILES['feld']))}
best={}; VS=lambda o:o['m'][0]-0.5*0.018*math.sqrt(1-(o.get('ln') or 0)/((o.get('ln') or 0)+0.25/0.018**2))+0.010*min(1,sum(x or 0 for x in (o.get('rec') or [0]))/80)*(1 if (o.get('rec') or [0,0])[0]>=(o.get('rec') or [0,0])[1] else 0.3) # vorsichtiger Wert: wenig gespielte Listen müssen klar besser aussehen
for o in R:
    if o['s']!=SET or not o.get('n'): continue
    if (o['pl'] or 0)<2 and (o['n'] or 0)<4: continue
    k=o['k']
    if k not in best or VS(o)>VS(best[k]): best[k]=o
S=[]
for k,o in best.items():
    b=B.get(k,{}); t=b.get('tage',0); g=(b.get('gut',0)+2)/(t+4); S.append((0.45*o['m'][0]+0.25*o['m'][1]+0.3*o['lo'][0]+0.02*(g-0.5),k,o,b))
S.sort(key=lambda x:-x[0]); N=int(sys.argv[1]) if len(sys.argv)>1 else 8; wr=lambda b:(b.get('w',0)+b.get('t',0)/2)/max(1,b.get('w',0)+b.get('l',0)+b.get('t',0)); top=[k for _,k,o,b in S if (b.get('n') or 0)>=15 and wr(b)>=0.5][:N]
json.dump(dict(top=top,sz=['Heute','In einer Woche','Alle gleich'],opt=float(sys.argv[2]) if len(sys.argv)>2 else 0.0,minSpieler=1,liste={k:o['q'] for k,o in best.items()}),open('auswahl.json','w'))
for s,k,o,b in S[:16]: print(f"{100*s:.1f} {k:38s} heute {100*o['m'][0]:.1f} Trend {100*o['m'][1]:.1f} Drittel {100*o['lo'][0]:.1f} FS {100*o['fs']:.0f}% | Tage {b.get('gut')}/{b.get('tage')} | {o['rec']} n{o['n']} Sp{o['pl']}",'TOP' if k in top else '','' if k in F else '(nicht im Feld)')
