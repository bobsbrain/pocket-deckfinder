"""Echte Bilanz der ausgewählten Geheimtipps (genau dieser Pokémon-Kern, Tabellenwerte wie bei Limitless) -> tipp_real.json {k:{w,l,t,n,sp,sets:{},siege:[[Spieler,Datum,Teilnehmer,w,l,t]],letzte,c2:[w,l,t]}}"""
import json,sys
from collections import defaultdict
from kand3 import kern
from set_cfg import SET
A=json.load(open('alle.json')); B=json.load(open('alle_alt.json')); L=A['L']+B['L']; R={}
for l in L:
    if not l[3] or len(l[3])!=20: continue
    k='Kern: '+' + '.join(sorted(kern(l[3]))); r=R.setdefault(k,dict(w=0,l=0,t=0,n=0,sp=set(),sets=defaultdict(int),siege=[],letzte='',erste='9',c2=[0,0,0])); r['w']+=l[7] or 0; r['l']+=l[8] or 0; r['t']+=l[9] or 0; r['n']+=1; r['sp'].add(l[2]); r['sets'][l[0]]+=1; r['c2']=[a+(b or 0)*(l[0]==SET) for a,b in zip(r['c2'],l[7:10])]; r['letzte']=max(r['letzte'],l[4][:10]); r['erste']=min(r['erste'],l[4][:10])
    if l[6]==1 and (l[5] or 0)>=16: r['siege'].append([l[2],l[4][:10],l[5],l[7],l[8],l[9]])
G=[o['k'] for o in json.load(open('gem.json'))]; O={}
for k in dict.fromkeys(G):
    r=R.get(k)
    if r: O[k]=dict(r,sp=len(r['sp']),sets=dict(r['sets']),siege=sorted(r['siege'],key=lambda x:-x[2]))
json.dump(O,open('tipp_real.json','w')); print(len(O))
if __name__=='__main__':
    for a in sys.argv[1:]:
        r=O.get('Kern: '+a); print(a,'->',r and {**r,'siege':r['siege'][:6]})
