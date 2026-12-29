# Kennzahlen echter C2-Listen für die Wissensseite -> bau.json
import json
from collections import Counter
from set_cfg import SET
A=json.load(open('alle.json')); L=A['L']; M=A['M']; l=[x for x in L if x[0]==SET and x[3] and len(x[3])==20]; C={c['q']:c for c in json.load(open('../../app/cards.json'))}
use=Counter(); cop=Counter(); mon=bas=sup=0; st=Counter(); en=Counter()
for x in l:
    c=Counter(x[3])
    for q,n in c.items():
        if q>=1e7: use[q]+=1; cop[q]+=n; sup+=n*(C[q]['u']=='Supporter')
        else: mon+=n; bas+=n*(C[q]['s']==0)
    st[max([C[q]['s'] for q in x[3] if q<1e7] or [0])]+=1
    if x[10]: en[len(x[10])]+=1
n=len(l); o=dict(n=n,mon=round(mon/n,1),bas=round(bas/n,1),sup=round(sup/n,1),ein=round(100*en[1]/max(1,sum(en.values()))) if en else None,st={str(k):round(100*v/n) for k,v in st.items()},use=[[q,round(v/n,3),round(cop[q]/v,2)] for q,v in use.most_common(40)],c2=[sum(1 for x in L if x[0]==SET),len({x[11] for x in L if x[0]==SET}),len({x[2] for x in L if x[0]==SET})],alle=[len(L),len({x[11] for x in L}),len(M),len({x[2] for x in L})])
json.dump(o,open('bau.json','w')); print({k:v for k,v in o.items() if k!='use'}); print(dict(en), [x[10] for x in l if x[10]][:3])
