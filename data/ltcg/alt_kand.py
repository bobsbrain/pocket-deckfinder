"""Vergessene Decks aus den Sets B1 bis B2b (Oktober 2025 bis April 2026): Welche Pokémon-Kombinationen waren damals erfolgreich und werden heute kaum noch gespielt?
   python3 -I alt_kand.py <Ordner mit den Rohdaten von hol_b1.py> <aus.json> [Mindestzahl Listen=15]
   aus.json: Kandidaten für sim/umfeld.js, je Kern die erfolgreichste echte Liste und die meistgespielte. Dazu Bilanz, Spieler, Turniersiege ab 16 Leuten und Listen seit B3"""
import json,os,sys
HIER=os.path.dirname(os.path.abspath(__file__))+'/'; sys.path.insert(0,HIER); os.chdir(HIER)
from collections import Counter,defaultdict
from kand3 import kern
Z=sys.argv[1].rstrip('/')+'/'; AUS=sys.argv[2]; MIN=int(sys.argv[3]) if len(sys.argv)>3 else 15
C=json.load(open('../../app/cards.json')); ID={}
for c in C:
    for p in c['p']:
        t=p.rsplit('-',2)
        if len(t)==3 and t[1].isdigit(): ID[(t[0].replace('PROMO-','P-'),int(t[1]))]=c['q']
BY={c['q']:c for c in C}; ENE={'Grass':0,'Fire':1,'Water':2,'Lightning':3,'Psychic':4,'Fighting':5,'Darkness':6,'Metal':7}; SCHON=set()
seit=Counter(); 
for f in ('alle_alt.json','alle.json'):
    for l in json.load(open(f))['L']:
        SCHON.add(l[11])
        if l[3] and len(l[3])==20: seit[frozenset(kern(l[3]))]+=1
K=defaultdict(lambda:dict(n=0,w=0,l=0,t=0,sp=set(),z=0,g=0,L=[])); nt=0
for t in json.load(open(Z+'turniere.json')):
    f=Z+t['id']+'.json'
    if t['format'] is not None or t['players']<8 or t['id'] in SCHON or not os.path.exists(f): continue
    nt+=1
    for p in json.load(open(f)):
        d=p.get('decklist') or {}
        if not d.get('pokemon'): continue
        q=[]; ok=True
        for c in d['pokemon']+(d.get('trainer') or []):
            try: x=ID.get((c['set'],int(c['number'])))
            except Exception: x=None
            if x is None: ok=False; break
            q+=[x]*int(c['count'])
        if not ok or len(q)!=20: continue
        r=p.get('record') or {}; w,l,u=(int(r.get(x) or 0) for x in ('wins','losses','ties')); k=K[frozenset(kern(q))]; k['n']+=1; k['w']+=w; k['l']+=l; k['t']+=u; k['sp'].add(p['player']); sieg=p.get('placing')==1 and t['players']>=16; k['z']+=sieg; k['g']=max(k['g'],t['players'] if sieg else 0)
        ez=sorted({ENE[e] for e in (d.get('energy') or []) if e in ENE}) if isinstance(d.get('energy'),list) else []
        k['L'].append((w-l,t['players'],w,l,u,p.get('placing'),t['date'][:10],p['player'],t['id'],tuple(sorted(q)),tuple(ez)))
def energie(q): # aus den Angriffskosten der End-Pokémon
    z=Counter()
    for x in set(q):
        for a in BY[x].get('m',[]):
            for e in a[0]:
                if e in 'GRWLPFDM': z['GRWLPFDM'.index(e)]+=1
    return [z.most_common(1)[0][0]] if z else []
print(nt,'Turniere,',len(K),'Kerne'); O=[]; T=[]
for k,v in K.items():
    g=v['w']+v['l']
    if v['n']<MIN or g<60: continue
    p=v['w']/g; T.append((p,k,v))
T.sort(key=lambda x:-x[0])
for p,k,v in T:
    wert=v['z']>=1 or p>=.505
    if not wert or seit[k]>60: continue
    best=max(v['L'],key=lambda x:(x[0],x[1])); viel=Counter(x[9] for x in v['L']).most_common(1)[0]
    for art,q,e,b in [('beste',best[9],best[10],best),('meist',viel[0],(),max((x for x in v['L'] if x[9]==viel[0]),key=lambda x:x[0]))]:
        if art=='meist' and q==best[9]: continue
        O.append(dict(k='Alt: '+' + '.join(sorted(k)),r=0 if art=='beste' else 1,q=list(q),ez=list(e) or energie(q),art=art,nr=0,np=None,alt=dict(n=v['n'],w=v['w'],l=v['l'],t=v['t'],sp=len(v['sp']),z=v['z'],g=v['g'],seit=seit[k],von=min(x[6] for x in v['L']),bis=max(x[6] for x in v['L']),liste=list(b[:9]))))
json.dump(O,open(AUS,'w')); print(len(O),'Listen für',len({o['k'] for o in O}),'Kerne')
for o in O:
    if o['r']==0: a=o['alt']; print(f"{100*a['w']/(a['w']+a['l']):.1f} % {a['w']}-{a['l']}-{a['t']} | {a['n']} Listen, {a['sp']} Leute, {a['z']} Siege (bis {a['g']}) | seit B3 {a['seit']} | {a['von']} bis {a['bis']} | {o['ez']} {o['k'][5:]}")
