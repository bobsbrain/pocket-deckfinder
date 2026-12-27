"""Auswertung der großen Suche (sweep7, sweep7t, sweep8, sweep9) mit den Kartenwerten für unbekannte Decks (eichung6.json: wn, wt)
   python3 kerne9.py kerne [Anzahl] [je Energie]  -> kerne9.json für opt4.js: beste neue Kerne, höchstens CAP je Pokémon und TRI je Paar, dazu aufgefrischte alte Kerne aus alt9.json
   python3 kerne9.py finder [Anzahl] [je Energie] -> ltcg/paare_tool.json (Vorschläge im Finder) und ltcg/nk.json (Zahl der geprüften Kombinationen)"""
import os; WURZEL=os.path.abspath(__file__).rsplit('/',2)[0]+'/'
import json,sys,math,re
from collections import Counter
from itertools import combinations
D=WURZEL+'data/'; L=D+'ltcg/'; sys.path.insert(0,L); from vorhersage6 import FREMD,SYN,lg
E=json.load(open(L+'eichung6.json')); aN=E.get('aN',E['aM'][0]); cN=E.get('cN',0.0); WN=E.get('wn',E['w']); WT=E.get('wt',{}); C={c['q']:c for c in json.load(open(WURZEL+'app/cards.json'))}; LTN='Pflanze Feuer Wasser Elektro Psycho Kampf Finsternis Metall'.split(); de=lambda q:C[q]['d']
def wert(n,ez):
    w=WN.get(n,0.0); t=FREMD.get(n)
    if w<=0: return w
    if t: return w if t[0] in ez else w*t[1]
    T=WT.get(n); return w if T is None or any(e in T for e in ez) else 0.0
def f(mons,ez):
    N=[C[q]['n'] for q in mons]; return sum(wert(n,ez) for n in N)+E['stage'][max(C[q]['s'] for q in mons)]+sum(v for a,b,v in SYN if a in N and b not in N)
def lade():
    S={}; nk=0
    for name in ['sweep9.json','sweep9t.json','sweep8.json','sweep7.json']+[f'sweep7t_{t}.json' for t in range(8)]:
        if not os.path.exists(D+name): continue
        for p in json.load(open(D+name)):
            if not p.get('mons') or not p.get('q'): continue
            k=(frozenset(p['mons']),tuple(p['ez']))
            if k in S and S[k]['n']>=p['n']: continue
            S[k]=dict(p,v=aN*lg(min(.97,max(.03,p['s'])))+cN+f(p['mons'],p['ez']),aus=name)
    return sorted(S.values(),key=lambda p:-p['v'])
S=lade(); print(len(S),'Kombinationen aus',Counter(p['aus'] for p in S)); was=sys.argv[1] if len(sys.argv)>1 else 'kerne'; N=int(sys.argv[2]) if len(sys.argv)>2 else 40; NT=int(sys.argv[3]) if len(sys.argv)>3 else 3
if was=='kerne':
    CAP=int(os.environ.get('CAP','9')); TRI=int(os.environ.get('TRI','5')); cnt=Counter(); paar=Counter(); typ=Counter(); da=set(); K=[]
    # schon gründlich geprüfte Kerne überspringen
    alt={frozenset(o['k'].replace('CB: ','').split(' + ')) for i in (7,8,9,10) if os.path.exists(L+f'best{i}.json') for o in json.load(open(L+f'best{i}.json'))}
    def nimm(p,art):
        ns=[C[q]['n'] for q in p['mons']]; fs=frozenset(ns); PP=[tuple(sorted(x)) for x in combinations(ns,2)]
        if fs in alt or (fs,tuple(p['ez'])) in da or any(cnt[x]>=CAP for x in ns) or any(paar[x]>=TRI for x in PP): return False
        da.add((fs,tuple(p['ez']))); cnt.update(ns); paar.update(PP); typ[p['ez'][0]]+=1; K.append(dict(name=' + '.join(ns),ez=p['ez'],mons=p['mons'],nr=p.get('nr'),art=art,s4=round(p['s'],3),v=round(50+25*p['v'],2),start=p['q'],tech=10,thin=1)); return True
    for p in S:
        if len(K)>=N: break
        if p['n']>=40: nimm(p,'neu')
    for t in range(8):
        for p in S:
            if typ[t]>=NT: break
            if p['ez'][0]==t and p['n']>=13: nimm(p,'neu')
    if os.path.exists(D+'alt9.json'): K+=json.load(open(D+'alt9.json'))
    json.dump(K,open(D+'kerne9.json','w'),ensure_ascii=False); print(len(K),'Kerne',{LTN[t]:n for t,n in typ.items()})
    for k in K: print(f"{k.get('v',0):5.1f} Sim {100*k['s4']:.0f} | {LTN[k['ez'][0]]:10s} {' + '.join(de(q) for q in k['mons'])} | {k.get('nr')} Listen {k['art']}")
else:
    # Vorschläge im Finder: höchstens CAP je Pokémon, zwei je Paar (Vierer und Dreier mit denselben drei Pokémon nur einmal); bekannte Kerne bleiben mit dem Wert ihrer besten Liste
    CAP=8; cnt=Counter(); paar=Counter(); typ=Counter(); da=[]; R=[]; P=[p for p in json.load(open(L+'paare_tool.json')) if not p['n']]
    def nimm(p,cap,pc):
        m=frozenset(p['mons']); PP=[tuple(sorted(x)) for x in combinations(p['mons'],2)]
        if any((m<=x or x<=m or len(m&x)>=3) and e==p['ez'] for x,e in da) or any(cnt[q]>=cap for q in m) or any(paar[x]>=pc for x in PP): return False
        da.append((m,p['ez'])); cnt.update(m); paar.update(PP); typ[p['ez'][0]]+=1; R.append(p); return True
    for p in S:
        if len(R)>=N: break
        if p['n']>=20: nimm(p,CAP,3)
    for t in range(8):
        cnt=Counter(q for p in R if p['ez'][0]==t for q in p['mons']); paar=Counter(tuple(sorted(x)) for p in R if p['ez'][0]==t for x in combinations(p['mons'],2))
        for p in S:
            if typ[t]>=NT: break
            if p['ez'][0]==t: nimm(p,4,2)
    best={}
    for f_ in ('rang.json','gem.json'):
        for o in json.load(open(L+f_)):
            k=(frozenset(C[q]['n'] for q in o['q'] if q<1e7),tuple(o['ez']))
            for p in P:
                if {C[q]['n'] for q in p['m']}<=k[0] and p['ez']==o['ez'] and o['m'][0]>best.get(id(p),0) and {x.replace('Kern: ','') for x in o['k'].split(' + ')}<=k[0]:
                    ks={x for x in o['k'].replace('Kern: ','').split(' + ')}
                    if {C[q]['n'] for q in p['m']}<=ks and len(ks)-len(p['m'])<=2: best[id(p)]=o['m'][0]
    out=[dict(p,wr=round(best.get(id(p),p['wr']),3)) for p in P]+[dict(m=p['mons'],ez=p['ez'],wr=round(0.5+0.25*p['v'],3),n=p['n'],k=p.get('nr') or 0) for p in R]; out.sort(key=lambda x:-x['wr']); json.dump(out,open(L+'paare_tool.json','w'))
    nk=json.load(open(L+'nk.json')); m=re.search(r'davon neu und im Rennen (\d+)',open(os.environ['LOG']).read()) if os.environ.get('LOG') else None
    if m: nk+=int(m.group(1)); json.dump(nk,open(L+'nk.json','w'))
    print(len(P),'bekannte und',len(R),'neue Kerne',{LTN[t]:n for t,n in typ.items()},'|',nk,'Kombinationen geprüft')
    for p in R[:40]: print(f"{50+25*p['v']:.1f} {LTN[p['ez'][0]]} {' + '.join(de(q) for q in p['mons'])} n{p['n']}")
