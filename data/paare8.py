"""Beste Vierer-Kerne aus sweep8.json in die Finder-Liste (ltcg/paare_tool.json) mischen, dazu die Zahl aller geprüften Kombinationen in ltcg/nk.json erhöhen.
   python3 paare8.py [je Energie] [insgesamt] ; je Pokémon höchstens CAP Vierer, jedes Trio nur einmal. Ausgangsliste ohne Vierer: paare_ohne4.json (wird beim ersten Lauf angelegt)"""
import os; WURZEL=os.path.abspath(__file__).rsplit('/',2)[0]+'/'
import json,sys,os,re
from collections import Counter
from itertools import combinations
D=WURZEL+'data/'; L=D+'ltcg/'; NT=int(sys.argv[1]) if len(sys.argv)>1 else 3; N=int(sys.argv[2]) if len(sys.argv)>2 else 28; CAP=5
B=L+'paare_ohne4.json'
if not os.path.exists(B): json.dump(json.load(open(L+'paare_tool.json')),open(B,'w'))
E6=json.load(open(L+'eichung6.json')); cN=E6.get('cN',0.0); S=[p for p in json.load(open(D+'sweep8.json')) if p.get('mons')]; S.sort(key=lambda p:-p['v'])
cnt=Counter(); tri=set(); R=[]; typ=Counter()
def nimm(p):
    T=[frozenset(c) for c in combinations(p['names'],3)]
    if any(t in tri for t in T) or any(cnt[x]>=CAP for x in p['names']): return
    tri.update(T); cnt.update(p['names']); typ[p['ez'][0]]+=1; R.append(p)
for p in S:
    if len(R)>=N-8: break
    nimm(p)
for t in range(8):
    for p in S:
        if typ[t]>=NT: break
        if p['ez'][0]==t and p['v']+cN>-0.08: nimm(p)
out=json.load(open(B))+[dict(m=p['mons'],ez=p['ez'],wr=round(0.5+0.25*(p['v']+cN),3),n=p['n'],k=p['nr']) for p in R]; out.sort(key=lambda x:-x['wr']); json.dump(out,open(L+'paare_tool.json','w'))
m=re.search(r'davon neu und im Rennen (\d+)',open(D+'sweep8.log').read()); n0=66853; nk=n0+int(m.group(1)); json.dump(nk,open(L+'nk.json','w'))
print(len(R),'Vierer,',len(out),'Kerne,',nk,'Kombinationen',dict(typ)); 
for p in R: print(f"{50+25*(p['v']+cN):.1f}",p['ez'],' + '.join(p['names']),p['nr'])
