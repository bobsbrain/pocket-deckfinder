"""Wie oft wurden genau diese Pokémon in echten Turnierlisten zusammen gespielt? Grundlage für „Noch nie gespielt“ und „Selten gespielt“ im Tool.
   python3 haeufig.py -> haeufig.json {Deck-id: {n: Listen mit allen End-Pokémon des Decks (auch mit weiteren Pokémon), g: davon Listen mit genau diesen, w,l,t: Bilanz aller n Listen, sp: Spieler, c2: Listen im aktuellen Set, voll: ausgewertete Listen}}
   liest die Decks der Gruppen nie, selten und tipp aus app/decks.json; muss zu hf und real passen, die build_v2.js selbst zählt"""
import os; WURZEL=os.path.abspath(__file__).rsplit('/',3)[0]+'/'
import json,sys
os.chdir(WURZEL+'data/ltcg'); from kand3 import kern
D=[d for d in json.load(open(WURZEL+'app/decks.json')) if d['group'] in ('nie','selten','tipp')]; Z={d['id']:frozenset(kern(d['q'])) for d in D}; R={i:dict(n=0,g=0,w=0,l=0,t=0,sp=set(),c2=0) for i in Z}; voll=0
for x in json.load(open('alle_alt.json'))['L']+json.load(open('alle.json'))['L']:
    if not x[3] or len(x[3])!=20: continue
    voll+=1; k=frozenset(kern(x[3]))
    for i,z in Z.items():
        if z<=k: r=R[i]; r['n']+=1; r['g']+=k==z; r['w']+=x[7]; r['l']+=x[8]; r['t']+=x[9]; r['sp'].add(x[2]); r['c2']+=x[0]=='C2'
O={i:dict(r,sp=len(r['sp']),voll=voll) for i,r in R.items()}; json.dump(O,open('haeufig.json','w'),indent=1)
print('vollständige Listen',voll)
for d in D: r=O[d['id']]; print(f"{d['group']} {100*d['pe']:.1f} {d['id']:46s} n {r['n']} genau {r['g']} | {r['w']}-{r['l']}-{r['t']} | {r['sp']} Spieler | C2 {r['c2']} | {' + '.join(sorted(Z[d['id']]))}")
