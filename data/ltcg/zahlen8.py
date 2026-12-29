"""Gesamtzahlen für die Wissensseite -> zahlen8.json: Listen, Partien, Spieler und Turniere seit Set B3, dazu je Deck des aktuellen Sets Turniersiege und Anteil je Tag.
   python3 zahlen8.py [alle.json] [aus.json]"""
import json,sys
from collections import Counter,defaultdict
from set_cfg import SET
EIN=sys.argv[1] if len(sys.argv)>1 else 'alle.json'; AUS=sys.argv[2] if len(sys.argv)>2 else 'zahlen8.json'
A=[json.load(open(f)) for f in ('alle_alt.json',EIN)]; L=[l for a in A for l in a['L']]; N=[l for l in L if l[0]==SET]
sieg=Counter(l[1] for l in N if l[1] and l[6]==1 and l[5]>=16); tag=defaultdict(Counter)
for l in N: tag[l[4]][l[1] or '?']+=1
Z=dict(listen=len(L),partien=sum(len(a['M']) for a in A),spieler=len({l[2] for l in L}),turniere=len({l[11] for l in L}),von=min(l[4] for l in L),bis=max(l[4] for l in L),
 c2=dict(listen=len(N),turniere=len({l[11] for l in N}),spieler=len({l[2] for l in N})),mitKarten=sum(1 for l in L if l[3]),siege=dict(sieg.most_common()),
 tage={t:dict(n=sum(c.values()),k={k:v for k,v in c.most_common() if k!='?' and v>=3}) for t,c in sorted(tag.items())})
json.dump(Z,open(AUS,'w'),ensure_ascii=False); print({k:v for k,v in Z.items() if k not in('siege','tage')}); print('Turniersiege',sieg.most_common(9))
