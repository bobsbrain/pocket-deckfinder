"""Zahlen im Tool auf Plausibilität prüfen: alle Quoten zwischen 0 und 1, Siege als Erster/Zweiter passen zur Siegquote, Listen vollständig. python3 werte_check.py"""
import os; WURZEL=os.path.abspath(__file__).rsplit('/',2)[0]+'/'
import json,sys
P=WURZEL+'app/'; D=json.load(open(P+'decks.json')); M=json.load(open(P+'meta.json')); C={c['q']:c for c in json.load(open(P+'cards.json'))}; er=[]
for d in D:
    z=d['z']; i=d['id']; n={}
    for q in d['q']: n[C[q]['n']]=n.get(C[q]['n'],0)+1
    if len(d['q'])!=20 or max(n.values())>2: er.append(f'{i}: Liste ungültig')
    if not any(C[q].get('s')==0 and not C[q].get('u') for q in d['q']): er.append(f'{i}: kein Basis-Pokémon')
    if not 0.35<d['pe']<0.62: er.append(f"{i}: Siegquote {d['pe']}")
    if not 0<=z['fs']<=1: er.append(f"{i}: langsamer Start {z['fs']}")
    if 'a' in z and (not 0.3<z['a']<0.7 or not 0.3<z['b']<0.7 or abs((z['a']+z['b'])/2-d['pe'])>0.0002): er.append(f"{i}: Erster {z['a']} Zweiter {z['b']} gesamt {d['pe']}")
    if not 5<z['t']<20: er.append(f"{i}: Züge {z['t']}")
    if any(not 0.08<x<0.92 for x in d['by']): er.append(f"{i}: Duelle {min(d['by'])} {max(d['by'])}")
    if d.get('real') and (d['real'][0]+d['real'][1]<=0 or d['real'][3]<=0): er.append(f"{i}: Bilanz {d['real']}")
    if d.get('rs') is not None and not 0<=d['rs']<=0.5: er.append(f"{i}: Serienanteil {d['rs']}")
w=sum(f['w'][0] for f in M['f']); print(len(D),'Decks, Anteil des Feldes',round(w,3)); 
if not 0.5<w<1.001 and not 50<w<100.1: er.append(f'Anteile {w}')
print('\n'.join(er) or 'alle Werte plausibel'); sys.exit(1 if er else 0)
