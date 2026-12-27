"""Kerne für den Optimierer: beste unbekannte Paare (sweep4), Dreier und Phase-2-Paare (sweep5), bekannte Decks als Vergleich -> kerne5.json"""
import os; WURZEL=os.path.abspath(__file__).rsplit('/',2)[0]+'/'
import json,math
from collections import Counter
D=WURZEL+'data/'; P=json.load(open(D+'sweep4.json')); Q=json.load(open(D+'sweep5.json')); PR=json.load(open(D+'kerne4.json')); BON={}
E=json.load(open(D+'ltcg/eichung.json')); CD={c['q']:c for c in json.load(open(WURZEL+'app/cards.json'))}; lg=lambda x:math.log(x/(1-x))
def wert(wr,n,q):
    "geeichte Erwartung (Logit) einer groben Liste: Simulator + Kartenmerkmale, auf 62 % gestaucht wie bei unbekannten Decks"
    N={CD[x]['n'] for x in q if x<1e7}; pre={CD[x].get('f') for x in q if x<1e7}; return 0.62*(E['alpha']*lg((wr*n+0.35*40)/(n+40))+sum(E['w'].get('P:'+x,0) for x in N if x not in pre))
C=[]
for p in P:
    if p['n']>=250 and p['b'] and not p['kn'] and p['nr']<=3: C.append(dict(name=f"{p['an']} + {p['bn']}",ez=p['ez'],mons=[p['a'],p['b']],nr=p['nr'],s4=round(p['wr'],3),v=wert(p['wr'],p['n'],p['q']),art='Paar'))
for p in Q:
    if p['n']>=60 and p['nr']<=2: C.append(dict(name=' + '.join(p['names']),ez=p['ez'],mons=p['mons'],nr=p['nr'],nr2=p.get('nr2'),s4=round(p['wr'],3),v=wert(p['wr'],p['n'],p['q']),art='Dreier' if len(p['mons'])>2 else 'Phase2',thin=1))
C.sort(key=lambda x:-x['v']); cnt=Counter(); pc=Counter(); K=[]; seen=set(); art=Counter()
for c in C:
    nm=c['name'].split(' + '); key=tuple(sorted(nm))
    if key in seen: continue
    lim=9
    if any(cnt[n]>=lim for n in nm): continue
    prs=[tuple(sorted((a,b))) for i,a in enumerate(nm) for b in nm[i+1:]]
    if any(pc[x]>=2 for x in prs): continue
    if art[c['art']]>=(17 if c['art']=='Paar' else 13 if c['art']=='Dreier' else 8): continue
    seen.add(key); cnt.update(nm); pc.update(prs); art[c['art']]+=1; K.append(dict(c,start=None,tech=14))
B=[k for k in PR if k.get('kn')][:6]; json.dump(K+B,open(D+'kerne5.json','w')); print(dict(art),'+',len(B),'bekannt')
for k in K: print(f"{100*k['s4']:.0f} v{25*k['v']:+.1f} {k['art']} nr{k['nr']}/{k.get('nr2')} {k['name']} {k['ez']}")
