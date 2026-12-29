"""Schreibt in app/sets.json, welcher Booster eines Sets welche Karten enthält (nur Sets mit mehreren verschiedenen Boostern).
python3 -I data/booster.py <cards.json von flibustier/pokemon-tcg-pocket-database>
Fünfter Eintrag je Set: [[deutsche Boosternamen], Ziffernfolge]; die Ziffer an Stelle n gehört zur Kartennummer n+1 und sagt als Bitmuster, in welchen Boostern sie steckt (1 = erster, 2 = zweiter, 4 = dritter)."""
import json
import os
import sys
from collections import defaultdict

W = __file__.rsplit('/', 2)[0] + '/' if '/' in __file__.rsplit('data/', 1)[0] else './'
NAME = {'Charizard': 'Glurak', 'Mewtwo': 'Mewtu', 'Pikachu': 'Pikachu', 'Dialga': 'Dialga', 'Palkia': 'Palkia', 'Solgaleo': 'Solgaleo', 'Lunala': 'Lunala', 'Ho-Oh': 'Ho-Oh', 'Lugia': 'Lugia',
        'Mega Blaziken': 'Mega Lohgock', 'Mega Gyarados': 'Mega Garados', 'Mega Altaria': 'Mega Altaria', 'Dual Fusion Pikachu': 'Pikachu', 'Dual Fusion Mega Mewtwo X': 'Mega Mewtu X'}
P = defaultdict(dict)
for c in json.load(open(sys.argv[1])):
    P[c['set']][int(c['number'])] = c.get('packs') or []
sets = json.load(open(W + 'app/sets.json'))
for s in sets:
    del s[4:]
    namen = sorted({p for l in P.get(s[0], {}).values() for p in l}, key=lambda p: NAME.get(p, p))
    if len(namen) < 2 or s[0].startswith('PROMO'):
        continue
    unbekannt = [p for p in namen if p not in NAME]
    if unbekannt:
        if os.environ.get('ALLOW_UNKNOWN') == '1':
            print('UNBEKANNTE_BOOSTER:', s[0], ', '.join(unbekannt))
        else:
            assert not unbekannt, (s[0], unbekannt)
    assert len(namen) < 4, (s[0], namen)
    k = P[s[0]]
    s.append([[NAME.get(p, p) for p in namen], ''.join(str(sum(1 << i for i, p in enumerate(namen) if p in k.get(n, []))) for n in range(1, max(k) + 1))])
    print(s[0], s[4][0], len(s[4][1]), 'Karten')
open(W + 'app/sets.json', 'w').write('[\n' + ',\n'.join(json.dumps(s, ensure_ascii=False, separators=(',', ':')) for s in sets) + '\n]\n')
