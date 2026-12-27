"""Ausgewählte neue Decks und modernisierte Comebacks für das Tool: python3 endauswahl.py
   liest best7.json (bewertung.py: alle Läufe beider KIs zusammen, Auswahlglück abgezogen; env QUELLE für mehrere Dateien), wahl7.json {neu:[k|k#r,...], modern:[k ohne 'CB: ',...]} -> neu2.json, tipp_modern.json"""
import os; WURZEL=os.path.abspath(__file__).rsplit('/',3)[0]+'/'
import json
from collections import Counter
D=WURZEL+'data/ltcg/'; import os; E={}
for f in os.environ.get('QUELLE','best7.json').split(','): # die zuerst genannte Datei hat Vorrang (dort stecken mehr Partien drin)
    for o in json.load(open(D+f)): E.setdefault((o['k'],o['r']),o)
E=list(E.values()); W=json.load(open(D+'wahl7.json')); C={c['q']:c for c in json.load(open(WURZEL+'app/cards.json'))}
def hol(k,ez=None):
    r=None
    if '#' in k: k,r=k.split('#'); r=int(r)
    L=[o for o in E if o['k']==k and (r is None or o['r']==r) and o['r']>=0]; assert L,k
    return max(L,key=lambda o:o['m'][0])
def ordnung(q): # Pokémon zuerst in Entwicklungsreihenfolge wie bei den anderen Decks, dann Trainer aufsteigend
    m=[x for x in q if x<1e7]; t=sorted(x for x in q if x>=1e7); return m+t
neu=[dict(hol(k),q=ordnung(hol(k)['q'])) for k in W['neu']]; neu.sort(key=lambda o:-o['m'][0]); json.dump(neu,open(D+'neu2.json','w'))
mod={'Kern: '+k.split('#')[0]:dict(hol('CB: '+k),q=ordnung(hol('CB: '+k)['q'])) for k in W.get('modern',[])}; json.dump(mod,open(D+'tipp_modern.json','w'))
for o in neu+list(mod.values()): print(f"{100*o['m'][0]:.1f} | Woche {100*o['m'][1]:.1f} | Drittel {100*o['lo'][0]:.1f} | ±{o['se']} | {o['k']} | {', '.join(f'{n} {C[q].get(chr(100)) or C[q][chr(110)]}' for q,n in Counter(o['q']).items())}")
