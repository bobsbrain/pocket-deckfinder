"""Kerne für den Deckfinder aus sweep7.json -> app/pairs.json (Kopie paare_tool.json).
   Sortiert nach erwarteter Siegquote (geeicht), höchstens CAP je Pokémon, je Energie mindestens MINT. python3 paare7.py [Anzahl]"""
import os; WURZEL=os.path.abspath(__file__).rsplit('/',2)[0]+'/'
import json,sys,os
from collections import Counter
D=WURZEL+'data/'; N=int(sys.argv[1]) if len(sys.argv)>1 else 200; CAP=9; PCAP=4; MINT=10
S=json.load(open(D+os.environ.get('SW','sweep7.json'))); import re; m=re.search(r'im Rennen (\d+)',open(D+'sweep7.log').read()); nk=int(m.group(1)) if m else len(S) # Zahl aller geprüften Kombinationen (die Datei enthält nur die besten 900)
for t in range(8): # eigene Suche je Energietyp (sweep7t.js)
    f=D+f'sweep7t_{t}.json'
    if os.path.exists(f): S+=json.load(open(f)); m=re.search(r'im Rennen (\d+)',open(D+f'sweep7t_{t}.log').read())
S=[p for p in S if p.get('mons')]; sys.path.insert(0,D+'ltcg'); from vorhersage6 import fremd_abzug,syn,lg; from itertools import combinations; E6=json.load(open(D+'ltcg/eichung6.json')); aN=E6.get('aN',E6['aM'][0]); W6=json.load(open(D+'ltcg/eichung6.json'))['w']
for p in S: p['v']=aN*lg(min(.97,max(.03,p['s'])))+E6.get('cN',0.0)+p['f']+syn(p['names'])-(0 if p.get('kf') else fremd_abzug(W6,p['names'],p['ez'])) # kf: Kartenwerte schon mit der eigenen Energie gerechnet
S.sort(key=lambda p:-p['v'])
cnt=Counter(); pc=Counter(); typ=Counter(); used=set(); R=[]
def nimm(p,CAP=CAP,PCAP=PCAP):
    k=(frozenset(p['names']),tuple(p['ez']))
    pp=[tuple(sorted(x)) for x in combinations(p['names'],2)]
    if k in used or any(cnt[n]>=CAP for n in p['names']) or any(pc[x]>=PCAP for x in pp): return False
    used.add(k); cnt.update(p['names']); pc.update(pp); typ[p['ez'][0]]+=1; R.append(p); return True
for p in S:
    if len(R)>=N: break
    nimm(p)
for t in range(8): # je Energie auffüllen, Obergrenzen hier nur innerhalb des Typs (sonst sind Servol und Fluffeluff schon durch Unlicht und Wasser verbraucht)
    if typ[t]>=MINT: continue
    cnt=Counter(); pc=Counter()
    for p in R:
        if p['ez'][0]==t: cnt.update(p['names']); pc.update(tuple(sorted(x)) for x in combinations(p['names'],2))
    for p in S:
        if typ[t]>=MINT: break
        if p['ez'][0]==t: nimm(p,5,3)
R.sort(key=lambda p:-p['v']); out=[dict(m=p['mons'],ez=p['ez'],wr=round(0.5+0.25*p['v'],3),n=p['n'],k=p['nr']) for p in R]
# bekannte Kerne dazu: Meta-Decks und erprobte vergessene Decks mit erwarteter Siegquote ihrer besten Liste; k = echte Listen mit diesen Pokémon
C={c['q']:c for c in json.load(open(WURZEL+'app/cards.json'))}; nz=lambda x:x.replace('’',"'"); L=D+'ltcg/'; best={}
for o in json.load(open(L+'rang.json')):
    if o['s']=='C2' and (o.get('pl') or 0)>=2 and (o['k'] not in best or o['m'][0]>best[o['k']]['m'][0]): best[o['k']]=o
G=json.load(open(L+'gem.json')); fam=[]
for o in sorted(G,key=lambda o:-o['m'][0]):
    f=frozenset(o['k'][6:].split(' + '))
    if o['m'][0]<0.495 or any(len(f&g)>=min(len(f),len(g))-1 and len(f&g)>=2 for g in fam): continue
    fam.append(f); best[o['k']]=o
RL=[{nz(C[q]['n']) for q in l[3] if q<1e7 and q in C} for f in ('alle.json','alle_alt.json') for l in json.load(open(L+f))['L'] if l[3]]; bek=0; da={frozenset(x['m']) for x in out}
for k,o in best.items():
    if o['m'][0]<0.485: continue
    want=[nz(x) for x in k.replace('Kern: ','').split(' + ')]; n={nz(C[q]['n']):q for q in o['q'] if q<1e7}; mm=[n[x] for x in want if x in n]
    if len(mm)>3: mm=sorted(mm,key=lambda q:(-(3 if C[q]['n'].startswith('Mega ') else 2 if C[q]['n'].endswith(' ex') else 1),-C[q]['s'],-C[q]['h']))[:3]
    if not mm or frozenset(mm) in da: continue
    da.add(frozenset(mm)); w={nz(C[q]['n']) for q in mm}; out.append(dict(m=mm,ez=o['ez'],wr=round(o['m'][0],3),n=0,k=sum(1 for x in RL if w<=x))); bek+=1
out.sort(key=lambda x:-x['wr']); print('bekannte Kerne dazu:',bek)
z=os.environ.get('ZIEL',WURZEL+'app/pairs.json'); open(z,'w').write('[\n'+',\n'.join(json.dumps(x,separators=(',',':')) for x in out)+'\n]\n'); json.dump(out,open(D+'ltcg/paare_tool.json','w'))
json.dump(nk,open(D+'ltcg/nk.json','w')); print(nk,'Kombinationen ->',len(out),'Kerne; je Energie',dict(typ),'| unentdeckt (höchstens 2 Listen):',sum(1 for x in out if x['k']<=2)); print(out[:3])
