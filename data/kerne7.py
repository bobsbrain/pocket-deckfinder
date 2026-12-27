"""Kerne für den Optimierer aus sweep7.json: ganz neue Paarungen, neue Varianten bewährter Paare und Decks mit neuen C2-Karten; dazu bekannte Spitzendecks (Messlatte und Feinschliff) -> kerne7.json
   python3 kerne7.py [A] [B] [C]   Anzahl ganz neuer Kerne, neuer Varianten, zusätzlicher Kerne mit C2-Karten"""
import os; WURZEL=os.path.abspath(__file__).rsplit('/',2)[0]+'/'
import json,sys,os
from collections import Counter
D=WURZEL+'data/'; NA,NB,NC=(int(x) for x in (sys.argv[1:4]+['16','10','5'][len(sys.argv)-1:]))
S=json.load(open(D+os.environ.get('SW','sweep7.json'))); C={c['q']:c for c in json.load(open(WURZEL+'app/cards.json'))}; NEU={q for q,c in C.items() if 'u' not in c and all(p.startswith('C2-') for p in c['p'])}
paar=lambda p: max(p['np']) if p.get('np') else p['nr']  # wie oft kam eine der Paarungen in 73.000 echten Listen vor?
sys.path.insert(0,D+'ltcg'); from vorhersage6 import fremd_abzug,syn,lg; E6=json.load(open(D+'ltcg/eichung6.json')); W6=E6['w']; aN=E6.get('aN',E6['aM'][0])
wert=lambda p: aN*lg(min(.97,max(.03,p['s'])))+p['f'] # Steigung für unbekannte Decks (seltenfit.py)
for p in S: x=fremd_abzug(W6,p['names'],p['ez'])-syn(p['names']); p['f']-=x; p['v']=wert(p)
S=[p for p in S if p.get('q')]; S.sort(key=lambda p:-p['v']); K=[]; cnt=Counter(); used=set(); sets=[]
def nimm(p,art,cap):
    ns=p['names']; fs=frozenset(ns)
    if fs in used or any(cnt[(art,x)]>=cap for x in ns) or any(len(fs&s)>=2 and art==a for a,s in sets): return False
    used.add(fs); sets.append((art,fs)); [cnt.update([(art,x)]) for x in ns]; K.append(dict(name=' + '.join(ns),ez=p['ez'],mons=p['mons'],nr=p['nr'],np=p.get('np'),art=art,s4=round(p['s'],3),v=round(25*p['v'],2),start=p['q'],tech=10,thin=1)); print(f"{art} {50+25*p['v']:.1f} Sim {100*p['s']:.0f} n{p['n']} Karten {25*p['f']:+.1f} | exakt {p['nr']} Paare {p.get('np')} | {' + '.join(ns)} {p['ez']}"); return True
def runde(art,ok,N,cap):
    n=0
    for p in S:
        if n>=N: break
        if ok(p): n+=nimm(p,art,cap)
runde('neu',lambda p:paar(p)<=40,NA,3); runde('var',lambda p:paar(p)>40,NB,3); runde('c2',lambda p:any(q in NEU for q in p['mons']),NC,2)
# je Energietyp die besten neuen Kerne aus der eigenen Suche (sweep7t.js), damit nicht nur zwei Typen übrig bleiben
NT=int(os.environ.get('NT','2')); LTN='Pflanze Feuer Wasser Elektro Psycho Kampf Finsternis Metall'.split()
for t in range(8):
    f=D+f'sweep7t_{t}.json'
    if not os.path.exists(f): continue
    S=sorted([p for p in json.load(open(f)) if p.get('q') and p.get('mons')],key=lambda p:-p['v']); print('---',LTN[t]); runde('typ',lambda p:True,NT,3)
# von Hand gewählte Kombinationen (hand.py, sweep_hand.js), höchstens 8 echte Listen mit genau diesen Pokémon
HA=['Venomoth + Hoopa ex + Mega Sableye ex','Hoopa ex + Zeraora + Mega Absol ex','Togekiss + Hoopa ex + Mega Absol ex','Hoopa ex + Mega Sableye ex + Igglybuff','Hoopa ex + Umbreon + Mega Sableye ex','Lugia ex + Milotic ex + Suicune ex','Mega Starmie ex + Baxcalibur + Suicune ex','Mega Starmie ex + Mantyke + Suicune ex','Liepard + Hoopa ex + Mega Absol ex','Togekiss + Suicune ex',"Team Rocket's Articuno ex + Baxcalibur + Suicune ex",'Kingdra + Suicune ex + Baxcalibur','Swanna ex + Suicune ex + Mantyke']
def hand():
    n=0
    for p in json.load(open(D+'hand2.json')):
        k=' + '.join(p['names']).replace('’',"'"); fs=frozenset(p['names'])
        p['f']+=syn(p['names'])-fremd_abzug(W6,p['names'],p['ez']); p['v']=wert(p)
        if k not in HA or fs in used or not p.get('q') or p['v']<0: continue # unter 50 % lohnt die Feinabstimmung nicht
        used.add(fs); n+=1; K.append(dict(name=' + '.join(p['names']),ez=p['ez'],mons=p['mons'],nr=p['nr'],np=p.get('np'),art='hand',s4=round(p['s'],3),v=round(25*p['v'],2),start=p['q'],tech=10,thin=1)); print(f"hand {50+25*p['v']:.1f} Sim {100*p['s']:.0f} | exakt {p['nr']} | {k}")
    print('von Hand',n,'von',len(HA))
hand()
R=json.load(open(D+'ltcg/rang.json')); A=json.load(open(D+'ltcg/auswahl.json'))
for k in A['top'][:int(os.environ.get('KN','8'))]:
    q=A['liste'][k]; o=next(o for o in R if o['k']==k and o['q']==q); end=[x for x in dict.fromkeys(q) if x<1e7 and C[x]['n'] in k.split(' + ')]; K.append(dict(name=k,ez=o['ez'],mons=end,kn=1,art='bekannt',start=q,tech=10,thin=1)); print('bekannt',k,end)
json.dump(K,open(D+'kerne7.json','w')); print(len(K),'Kerne')
