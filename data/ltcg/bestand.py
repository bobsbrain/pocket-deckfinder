# Beständigkeit je Archetyp aus echten Turnieren (C2): Tage über 50 %, Anteil unter den besten 12,5 %, Turniersiege; -> bestand.json
import json,collections,math
from set_cfg import SET
D=json.load(open('alle.json')); L,M=D['L'],D['M']; day=collections.defaultdict(lambda:collections.defaultdict(lambda:[0,0.0])); A=collections.defaultdict(lambda:dict(n=0,top=0,exp=0.0,sieg=0,sp=set(),w=0,l=0,t=0))
for a,b,x in M:
    for i,y in ((a,x),(b,1-x)):
        l=L[i]
        if l[0]==SET and l[1]: d=day[l[1]][l[4][:10]]; d[0]+=1; d[1]+=y
for l in L:
    if l[0]!=SET or not l[1]: continue
    e=A[l[1]]; e['n']+=1; e['sp'].add(l[2]); e['w']+=l[7]; e['l']+=l[8]; e['t']+=l[9]
    if l[5]>=24 and l[6]:
        k=max(1,round(l[5]/8)); e['top']+=l[6]<=k; e['exp']+=k/l[5]; e['sieg']+=l[6]==1
O={}
for k,e in A.items():
    ds=[(n,w/n) for n,w in day[k].values() if n>=8]; g=sum(1 for n,p in ds if p>=0.5)
    O[k]=dict(n=e['n'],sp=len(e['sp']),w=e['w'],l=e['l'],t=e['t'],tage=len(ds),gut=g,top=e['top'],faktor=round(e['top']/e['exp'],2) if e['exp'] else None,sieg=e['sieg'])
json.dump(O,open('bestand.json','w'))
for k,o in sorted(O.items(),key=lambda x:-(x[1]['faktor'] or 0)):
    if o['n']>=17: print(f"{k:38s} Listen {o['n']:3d} Spieler {o['sp']:3d} | Tage über 50 %: {o['gut']}/{o['tage']} | Top-Achtel {o['top']:3d} = {o['faktor']:.2f}x erwartet | Turniersiege {o['sieg']}")
