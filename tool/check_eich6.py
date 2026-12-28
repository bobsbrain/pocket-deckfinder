"""Stimmt die Eichung in app.js (eich/own) mit der Python-Fassung (vorhersage6.py) überein? Vergleicht für einige Listen die Werte je Gegner. python3 check_eich6.py [Umfeld-Ergebnis.json] [Kandidaten.json]"""
import os; WURZEL=os.path.abspath(__file__).rsplit('/',2)[0]+'/'
import json,subprocess,sys,os
LT=WURZEL+'data/ltcg/'; os.chdir(LT); sys.path.insert(0,LT)
from vorhersage6 import Vorhersage6
V=Vorhersage6(); P=WURZEL+'app/'; META=json.load(open(P+'meta.json')); D=json.load(open(P+'decks.json')); G=json.load(open(sys.argv[2] if len(sys.argv)>2 else 'kand3.json')); UG=json.load(open(sys.argv[1] if len(sys.argv)>1 else 'umf_kand3_c2.json'))
key=lambda q,ez:','.join(map(str,sorted(q)))+'|'+','.join(map(str,sorted(ez)))
F=[d for d in D if d.get('w') is not None]
js='const WURZEL='+json.dumps(WURZEL)+';'+'''const fs=require('fs'); const C=JSON.parse(fs.readFileSync(WURZEL+'app/cards.json')), META=JSON.parse(fs.readFileSync(WURZEL+'app/meta.json')), FIELD=JSON.parse(fs.readFileSync(WURZEL+'app/decks.json')).filter(d=>d.w!==undefined); const BY=new Map(C.map(c=>[c.q,c])), NM=new Map(C.map(c=>[c.n,c])); const src=fs.readFileSync(WURZEL+'app/app.js','utf8'); const i=src.indexOf('const lgt=p=>'), j=src.indexOf('/* ---------- Bausteine'); const {eich}=new Function('META','BY','NM','FIELD',src.slice(i,j)+';return {eich};')(META,BY,NM,FIELD); const I=JSON.parse(fs.readFileSync(0)); console.log(JSON.stringify(I.map(x=>eich(x.by,x.q,x.ez,x.n))));'''
names=json.loads(subprocess.run(['node','-e',"console.log(JSON.stringify(Object.fromEntries(Object.entries(require('"+WURZEL+"tool/texte2.js')).map(([k,t])=>[t.id,k]))))"],capture_output=True,text=True).stdout)
fk=[names[d['id']] for d in F]; inp=[]; ref=[]
for g in G[:60]:
    r=UG.get(key(g['q'],g['ez']))
    if not r: continue
    ns=[x[1] for x in r['by'].values()]; n0=max(set(ns),key=ns.count); r=dict(r,by={k:r['by'][k] if (r['by'].get(k) or [0,0])[1]==n0 else [n0/2,n0] for k in fk}); ns={n0} # hier zählt nur, ob beide Fassungen gleich rechnen: Gegner, die später ins Feld kamen, gelten als ausgeglichen
    p=dict(zip([f['k'] for f in V.F],V.neu(r,g['q'],ez=g['ez']))); inp.append(dict(q=g['q'],ez=g['ez'],by=[r['by'][k][0]/r['by'][k][1] for k in fk],n=ns.pop())); ref.append(([p[k] for k in fk],g.get('k')))
NM={}
for c in V.C.values(): NM.setdefault(c['n'],c)
def ende(n): # Namen ohne alle Vorstufen, wie kernVon in app.js
    pre=set()
    for x in n:
        f=NM[x].get('f')
        while f and f not in pre: pre.add(f); f=(NM.get(f) or {}).get('f')
    return set(n)-pre
o=subprocess.run(['node','-e',js],input=json.dumps(inp),capture_output=True,text=True)
if o.returncode: sys.exit(o.stderr[:1500])
out=json.loads(o.stdout); mx=0; own=0; mk=0
for o,(p,k),g in zip(out,ref,inp):
    d=max(abs(a-b) for a,b in zip(o,p)); n={V.C[x]['n'] for x in g['q'] if x<1e7}
    if k and META['ex'].get('|'.join(sorted(k.replace('Kern: ','').split(' + ')))): own+=1; continue # Comeback mit eigener Stärke: wird unten gegen gem.json geprüft
    if any(all(y in n for y in z[0].split('|')) and ende(n)<=set(z[0].split('|'))|set(z[7]) for z in META['own']) and '|'.join(sorted(ende(n))) not in META['ex']: own+=1; mk=max(mk,d) # bekannte Decks ohne ungewöhnliche Zusätze haben in app.js die eigene Stärke des Archetyps
    else: mx=max(mx,d)
# Comebacks: Deckbauer und Deckseite müssen dieselben Werte je Gegner liefern
GEM=json.load(open('gem.json')); UP=json.load(open('gem7/umf_pool.json' if os.path.exists('gem7/umf_pool.json') else 'gem7/umf_plus.json')); KP={k['k']:k for k in json.load(open('gem7/kerne_plus.json'))}; ci=[]; cr=[]
KP.update({k['k']:k for k in json.load(open('gross/kerne.json'))}); UP.update(json.load(open('gross/umf_pool.json'))) # früher sehr häufige Decks (über 420 Listen)
for d in D:
    if d['group']!='tipp': continue
    o=next((o for o in GEM if o['q']==d['q']),None)
    if not o: print('verbesserte Fassung, eigener Wert aus bewertung.py:',d['name']); continue
    rs=[UP[key(x['q'],d['ez'])] for x in KP[o['k']]['lists'] if key(x['q'],d['ez']) in UP]; pool={k:[sum(r['by'][k][z] for r in rs) for z in (0,1)] for k in fk}; ns={pool[k][1] for k in fk}
    if len(ns)>1: print('ungleiche Partienzahl',d['id'],ns)
    ci.append(dict(q=d['q'],ez=d['ez'],by=[pool[k][0]/pool[k][1] for k in fk],n=max(ns))); cr.append((d['id'],[dict(zip([f['k'] for f in V.F],o['p']))[k] for k in fk]))
o=subprocess.run(['node','-e',js],input=json.dumps(ci),capture_output=True,text=True)
if o.returncode: sys.exit(o.stderr[:1500])
for (i,p),x in zip(cr,json.loads(o.stdout)): print('Comeback',i,'größte Abweichung',round(max(abs(a-b) for a,b in zip(p,x)),4),'Mittel',round(sum(a-b for a,b in zip(x,p))/len(p),4))
print(len(out),'Listen, davon unbekannt',len(out)-own,', bei bekannten höchstens',round(mk,3),', größte Abweichung bei unbekannten Kernen',round(mx,5)); sys.exit(0 if mx<0.002 and len(out)>own else 1)
