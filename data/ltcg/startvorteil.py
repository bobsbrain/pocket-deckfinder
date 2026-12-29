"""Unterschied zwischen Partien als Erster und als Zweiter je Liste, aus allen Einzelläufen gegen das heutige Feld -> startvorteil.json {Karten|Energie: [Quote als Erster, Quote als Zweiter, Partien]}
   Nur Läufe, in denen Partien und Zählwerk (z) zusammenpassen; gemischte Dateien (zwei KIs, zusammengelegte Läufe) bleiben außen vor. python3 startvorteil.py"""
import os; WURZEL=os.path.abspath(__file__).rsplit('/',3)[0]+'/'
import json,glob,os
from set_cfg import FILES
os.chdir(WURZEL+'data/ltcg'); F={f['k'] for f in json.load(open(FILES['feld']))}; key=lambda q,ez:','.join(map(str,sorted(q)))+'|'+','.join(map(str,sorted(ez)))
O={}; files=[]; seen=set()
for f in sorted(glob.glob('*.json')+glob.glob('gem7/*.json')+glob.glob('gross/*.json')+glob.glob('loh/*.json')):
    if os.path.getsize(f)<500 or not os.path.basename(f).startswith(('umf','_pool')): continue
    try: U=json.load(open(f))
    except Exception: continue
    if not isinstance(U,dict): continue
    n=0
    for k,r in U.items():
        if not isinstance(r,dict) or 'z' not in r or r.get('zwei') or not F<=set(r['by']): continue
        W=sum(x[0] for x in r['by'].values()); G=sum(x[1] for x in r['by'].values()); z=r['z']
        if abs(G-z['g'])>0.5: continue
        s=(k,round(W,1),G,z['f1']) # derselbe Lauf in mehreren Dateien zählt nur einmal
        if s in seen: continue
        seen.add(s); o=O.setdefault(k,[0,0,0,0]); o[0]+=z['f1']; o[1]+=z['n1']; o[2]+=W-z['f1']; o[3]+=G-z['n1']; n+=1
    if n: files.append((f,n))
R={k:[round(a/b,4),round(c/d,4),b+d] for k,(a,b,c,d) in O.items()}; json.dump(R,open('startvorteil.json','w')); print(len(R),'Listen aus',len(files),'Dateien'); 
D=json.load(open(WURZEL+'app/decks.json')); fehlt=[d['id'] for d in D if key(d['q'],d['ez']) not in R]; print('ohne Wert:',fehlt)
for d in D:
    r=R.get(key(d['q'],d['ez']))
    if r: print(f"{d['id']:38s} Erster {100*r[0]:.1f} Zweiter {100*r[1]:.1f} aus {r[2]} | Unterschied {100*(r[0]-r[1]):+.1f} | bisher {d['z'].get('a')} {d['z'].get('b')}")
