"""Meta-Prognose: Anteile der 30 Felddecks in einer Woche. Spieler wechseln zu Decks, die gewinnen, so schnell wie in acht Sets gemessen (dynamik.json).
   python3 szen7.py heute, dann rang.py, dann python3 szen7.py [Tage] -> szen.json (heute, in einer Woche, alle gleich), danach rang.py noch einmal (siehe erneuern.sh)"""
import json,math,sys
from collections import defaultdict
from set_cfg import SET, FILES
F=json.load(open(FILES['feld'])); W=sum(f['w'] for f in F)
if sys.argv[1:]==['heute']: # Anteile von heute aus dem Feld eintragen, die Prognose folgt nach rang.py
    json.dump({f['k']:[round(100*f['w']/W,2),round(100*f['w']/W,2),round(100/len(F),2)] for f in F},open('szen.json','w')); print('szen.json: Anteile von heute für',len(F),'Decks'); sys.exit()
TAGE=int(sys.argv[1]) if len(sys.argv)>1 else 7; R=json.load(open('rang.json')); DY=json.load(open('dynamik.json')); eta=DY['c'][1]/DY['T']; Z=json.load(open('szen.json')); K=[f['k'] for f in F]
P=defaultdict(lambda:[0.0,[0.0]*len(K)])
for o in R:
    if o['s']!=SET or o['k'] not in K or not o.get('n'): continue
    w=o['n']; p=P[o['k']]; p[0]+=w; p[1]=[a+w*b for a,b in zip(p[1],o['p'])]
M={k:[x/v[0] for x in v[1]] for k,v in P.items()}; fehlt=[k for k in K if k not in M]; print('ohne Bewertung',fehlt)
for k in fehlt: M[k]=[1-M[j][K.index(k)] if j in M else 0.5 for j in K]
h=[Z[k][0] for k in K]; T=sum(h); s=[x/T for x in h]; s0=s[:]
for t in range(TAGE):
    wr=[sum(a*b for a,b in zip(s,M[k])) for k in K]; m=sum(a*b for a,b in zip(s,wr)); s=[a*math.exp(eta*(w-m)) for a,w in zip(s,wr)]; g=sum(s); s=[a/g for a in s]
for k,a in zip(K,s): Z[k]=[Z[k][0],round(a*T,3),Z[k][2]]
json.dump(Z,open('szen.json','w')); print('Tempo je Tag',round(eta,2)); o=sorted(range(len(K)),key=lambda i:-(s[i]-s0[i]))
print('gewinnen:',', '.join(f'{K[i]} {100*s0[i]:.1f}→{100*s[i]:.1f}' for i in o[:9])); print('verlieren:',', '.join(f'{K[i]} {100*s0[i]:.1f}→{100*s[i]:.1f}' for i in o[::-1][:9]))
