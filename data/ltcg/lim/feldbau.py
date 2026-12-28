"""Baut das Feld der erwarteten Gegner im Limitierten Kampf: python3 feldbau.py [neue.json]
   Teil 1 (Gewicht ALT, 0,45): Decks aus dem Turnier „Dual Fusion only“, jeweils die typischste Liste (c1_kerne.json), Gewicht nach Zahl der Listen; Kerne mit weniger als 3 Listen und weniger als 33 Spielen fallen weg.
   Teil 2 (Gewicht 1-ALT): Decks mit neuen Karten aus neue.json [{k,q,ez,w}] (Leihdecks, in Ratgebern empfohlene Decks, beste Funde der eigenen Suche). Ausgabe feld.json [{k,q,ez,w}], Gewichte in Prozent"""
import json,os,sys
HIER=os.path.dirname(os.path.abspath(__file__))+'/'; ALT=float(os.environ.get('ALT','0.45')); K=[k for k in json.load(open(HIER+'c1_kerne.json')) if k['w']>=3 or k['spiele']>=33]; N=json.load(open(sys.argv[1] if len(sys.argv)>1 else HIER+'neue.json'))
s=sum(k['w'] for k in K); t=sum(n['w'] for n in N); F=[dict(k=k['k'],q=k['q'],ez=k['ez'],w=round(100*ALT*k['w']/s,2)) for k in K]+[dict(k=n['k'],q=n['q'],ez=n['ez'],w=round(100*(1-ALT)*n['w']/t,2)) for n in N]
assert len({f['k'] for f in F})==len(F); F.sort(key=lambda f:-f['w']); json.dump(F,open(HIER+'feld.json','w'),ensure_ascii=False); print(len(F),'Gegner:',', '.join(f"{f['k']} {f['w']}" for f in F))
