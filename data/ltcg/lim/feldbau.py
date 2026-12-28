"""Baut das Feld der erwarteten Gegner im Limitierten Kampf: python3 feldbau.py [neue.json]
   Teil 1 (Gewicht ALT, 0,40): Decks aus dem Turnier „Dual Fusion only“, jeweils die typischste Liste (c1_kerne.json), Gewicht nach Zahl der Listen; Kerne mit weniger als 3 Listen und weniger als 33 Spielen fallen weg.
   Teil 2 (Gewicht 1-ALT-LEIH): Decks mit neuen Karten aus neue.json [{k,q,ez,w}] (in Ratgebern empfohlene Decks, beste Funde der eigenen Suche).
   Teil 3 (Gewicht LEIH, 0,10): die drei Leihdecks aus leih.json. Laut Ankündigung gelten Leihdecks in allen Kampfarten; ob auch hier, ist nicht ausdrücklich bestätigt. Sie enthalten Karten außerhalb des Pools.
   Ausgabe feld.json [{k,q,ez,w,leih?}], Gewichte in Prozent"""
import json,os,sys
HIER=os.path.dirname(os.path.abspath(__file__))+'/'; ALT=float(os.environ.get('ALT','0.40')); LEIH=float(os.environ.get('LEIH','0.10')); H=json.load(open(HIER+'leih.json')); K=[k for k in json.load(open(HIER+'c1_kerne.json')) if k['w']>=3 or k['spiele']>=33]; N=json.load(open(sys.argv[1] if len(sys.argv)>1 else HIER+'neue.json'))
s=sum(k['w'] for k in K); t=sum(n['w'] for n in N); h=sum(x['w'] for x in H); F=[dict(k=k['k'],q=k['q'],ez=k['ez'],w=round(100*ALT*k['w']/s,2)) for k in K]+[dict(k=n['k'],q=n['q'],ez=n['ez'],w=round(100*(1-ALT-LEIH)*n['w']/t,2)) for n in N]+[dict(k=x['k'],q=x['q'],ez=x['ez'],w=round(100*LEIH*x['w']/h,2),leih=1) for x in H if LEIH]
assert len({f['k'] for f in F})==len(F); F.sort(key=lambda f:-f['w']); json.dump(F,open(HIER+'feld.json','w'),ensure_ascii=False); print(len(F),'Gegner:',', '.join(f"{f['k']} {f['w']}" for f in F))
