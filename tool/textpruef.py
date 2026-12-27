"""Prüft, ob jede Karte, die in den Spieltipps eines Decks genannt wird, auch in seiner Liste steckt (eigene Karten; Gegnernamen werden gemeldet und von Hand beurteilt)"""
import os; WURZEL=os.path.abspath(__file__).rsplit('/',2)[0]+'/'
import json,re
C={c['q']:c for c in json.load(open(WURZEL+'app/cards.json'))}; D=json.load(open(WURZEL+'app/decks.json')); N=sorted({c['d'] for c in C.values() if c.get('d')},key=len,reverse=True)
AL={'Pokéball':'Pokéball'}
for d in D:
    if d['group'] not in ('top','nie','selten','tipp'): continue
    t=' '.join([d.get('why') or '',d.get('line') or '']+(d.get('play') or [])); own={C[q]['d'] for q in d['q']}; rest=t; miss=[]
    for n in N:
        if len(n)<4: continue
        if re.search(r'(?<![\wäöüß-])'+re.escape(n)+r'(?![\wäöüß-])',rest):
            rest=rest.replace(n,' ')
            if n not in own and not any(n in o or o.replace(' ex','')==n or o.replace('Mega ','').replace(' ex','')==n for o in own): miss.append(n)
    print(('?? ' if miss else 'ok ')+d['name'],miss or '')
