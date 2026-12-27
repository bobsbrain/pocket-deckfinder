# Siegesserien je Archetyp aus den echten Paarungen (Reihenfolge der Runden): python3 serien.py C2|C1|alle [minListen]
import os; WURZEL=os.path.abspath(__file__).rsplit('/',3)[0]+'/'
import sys; sys.path.insert(0,WURZEL+'py')
import json,os,numpy as np
from collections import defaultdict
S=sys.argv[1] if len(sys.argv)>1 else 'C2'; MIN=int(sys.argv[2]) if len(sys.argv)>2 else 30
D=json.load(open('alle.json')); KEY={(l[11],l[2]):l for l in D['L']}
per=lambda d:'C2' if d>='2026-12-16' else 'C1' if d>='2026-10-29' else 'alt'
T={t['id']:t for t in json.load(open('tournaments.json'))}
A=defaultdict(lambda:dict(n=0,w=0,g=0,runs=[],start=[],best=[]))
for f in os.listdir('pa'):
    t=f[:-5]; 
    if t not in T or not os.path.exists('st/'+f): continue
    s=per(T[t]['date']); 
    if S!='alle' and s!=S: continue
    G=defaultdict(list)
    for m in json.load(open('pa/'+f)):
        a,b,w=m.get('player1'),m.get('player2'),m.get('winner')
        if not a or not b: continue
        r=(m.get('phase') or 1,m.get('round') or 0,m.get('match') or 0)
        for x,y in ((a,b),(b,a)): G[x].append((r,1 if w==x else 0 if w==y else 0.5))
    for p,g in G.items():
        l=KEY.get((t,p)); 
        if not l or not l[1]: continue
        g.sort(key=lambda z:str(z[0][0]).zfill(3)+str(z[0][1]).zfill(4)); e=[x for _,x in g]; a=A[l[1]]; a['n']+=1; a['w']+=sum(e); a['g']+=len(e)
        run=best=0; 
        for x in e:
            run=run+1 if x==1 else 0; best=max(best,run)
        st=0
        for x in e:
            if x==1: st+=1
            else: break
        a['start'].append(st); a['best'].append((best,p,t,len(e)))
R=[]
for k,a in A.items():
    if a['n']<MIN: continue
    p=a['w']/a['g']; b=[x[0] for x in a['best']]; R.append((k,a['n'],a['g'],p,np.mean([x>=5 for x in b]),np.mean([x>=7 for x in b]),max(b),np.mean(a['start']),max(a['best'])))
R.sort(key=lambda r:-r[4]); al=sum(len(a['best']) for a in A.values()); print(S,'Listen',al,'Schnitt Serie>=5:',round(100*np.mean([x[0]>=5 for a in A.values() for x in a['best']]),1),'%  >=7:',round(100*np.mean([x[0]>=7 for a in A.values() for x in a['best']]),1),'%')
print('Archetyp'.ljust(42),'Listen','Partien','Quote','5+ Serie','7+ Serie','längste','Start-Serie')
for k,n,g,p,s5,s7,m,st,bb in R[:45]: print(k.ljust(42),str(n).rjust(5),str(g).rjust(6),f'{100*p:6.1f} {100*s5:7.1f}% {100*s7:7.1f}% {m:6d} {st:8.2f}',bb[1][:18],T[bb[2]]['date'][:10],T[bb[2]]['players'])
if S=='alle':
    O={}
    for k,a in A.items():
        if a['n']<3: continue
        b=max(a['best'],key=lambda x:(x[0],T[x[2]]['date'])); O[k]=dict(n=a['n'],p=round(a['w']/a['g'],4),s5=round(float(np.mean([x[0]>=5 for x in a['best']])),4),s7=round(float(np.mean([x[0]>=7 for x in a['best']])),4),max=b[0],wer=KEY[(b[2],b[1])][2],wann=T[b[2]]['date'][:10],tid=b[2])
    json.dump(O,open('serien.json','w')); print('serien.json',len(O))
