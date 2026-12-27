"""Versteckte echte Decks bewerten: Simulator (geeicht) + eigene Stärke aus ihren echten Partien -> gem.json (Format wie rang.json)
   python3 gem.py umf_kand3_c2.json umf_kand3_c1.json"""
import os; WURZEL=os.path.abspath(__file__).rsplit('/',3)[0]+'/'
import json,math,sys
from collections import defaultdict
sys.path.insert(0,WURZEL+'py')
from vorhersage import Vorhersage,serie,lg,sg
from modell1 import L,M,pl
from kand3 import kern
V=Vorhersage(); SK=json.load(open('skill.json')); K=json.load(open('kand3.json')); U={'C2':json.load(open(sys.argv[1])),'C1':json.load(open(sys.argv[2]))}; FL={'C2':json.load(open('feld_c2.json')),'C1':json.load(open('feld_c1.json'))}
key=lambda q,ez:','.join(map(str,sorted(q)))+'|'+','.join(map(str,sorted(ez))); SD=0.1; g0=min(1.0,V.E['guete']['steigung']) # Vorwissen: geeichte Vorhersage, Restfehler der Weglass-Prüfung ~2,1 Punkte = 0,085 Logit, etwas weiter gefasst
IX=defaultdict(list)
for i,l in enumerate(L):
    if l[3] and len(l[3])==20: IX['Kern: '+' + '.join(sorted(kern(l[3])))].append(i)
GM=defaultdict(list)
for a,b,x in M: GM[a].append((b,x)); GM[b].append((a,1-x))
own={}
for k in {d['k'] for d in K}:
    ls=[d for d in K if d['k']==k]; Z={}
    for s in ('C1','C2'):
        for f in FL[s]:
            w=n=0
            for d in ls:
                r=U[s].get(key(d['q'],d['ez']))
                if r and f['k'] in r['by']: w+=r['by'][f['k']][0]; n+=r['by'][f['k']][1]
            if n: Z[(s,f['k'])]=V.al*lg((w+2)/(n+4))-V.own.get(s+'|'+f['k'],0.0)
    mk=V.merkmale(ls[0]['q'])
    for s in ('C1','C2'):
        fs=[f for f in FL[s] if (s,f['k']) in Z]
        if not fs: continue
        zm=sum(f['w']*(Z[(s,f['k'])]+mk) for f in fs)/sum(f['w'] for f in fs)
        for f in fs: Z[(s,f['k'])]+=mk+(g0-1)*zm
    av={s:(sum(f['w']*Z[(s,f['k'])] for f in FL[s] if (s,f['k']) in Z)/max(1e-9,sum(f['w'] for f in FL[s] if (s,f['k']) in Z))) for s in ('C1','C2')}
    num=0; den=1/SD**2; n=0
    for i in IX[k]:
        s=L[i][0]
        for j,x in GM[i]:
            p=sg(Z.get((s,L[j][1]),av[s])+SK[pl[L[i][2]]]-SK[pl[L[j][2]]]); num+=x-p; den+=p*(1-p); n+=1
    own[k]=(num/den,1/math.sqrt(den),n)
O=[]; TAU_L=0.018; LX=defaultdict(list)
for i,l in enumerate(L):
    if l[3] and len(l[3])==20: LX[','.join(map(str,sorted(l[3])))].append(i)
for k in dict.fromkeys(d['k'] for d in K):
    ls=[(d,U['C2'].get(key(d['q'],d['ez']))) for d in K if d['k']==k]; ls=[(d,r) for d,r in ls if r]
    if not ls: continue
    o,se,n=own[k]; pool={f['k']:[sum(r['by'][f['k']][0] for _,r in ls),sum(r['by'][f['k']][1] for _,r in ls)] for f in V.F}; P0=[sg(lg(x)+o) for x in V.neu({'by':pool},ls[0][0]['q'])]
    # exakte Liste: Überschuss gegenüber dem Kern, an echten Partien (spielerbereinigt), stark geschrumpft
    zz={}
    for s in ('C1','C2'):
        for f in FL[s]:
            w=m=0
            for d,_ in ls:
                r=U[s].get(key(d['q'],d['ez']))
                if r and f['k'] in r['by']: w+=r['by'][f['k']][0]; m+=r['by'][f['k']][1]
            if m: zz[(s,f['k'])]=V.al*lg((w+2)/(m+4))-V.own.get(s+'|'+f['k'],0.0)
    mk=V.merkmale(ls[0][0]['q']); av={}
    for s in ('C1','C2'):
        fs=[f for f in FL[s] if (s,f['k']) in zz]
        if not fs: continue
        zm=sum(f['w']*(zz[(s,f['k'])]+mk) for f in fs)/sum(f['w'] for f in fs)
        for f in fs: zz[(s,f['k'])]+=mk+(g0-1)*zm+o
        av[s]=g0*zm+o
    for d,r in ls:
        ex=0.0; m=0
        for i in LX[','.join(map(str,sorted(d['q'])))]:
            for j,x in GM[i]: p=sg(zz.get((L[i][0],L[j][1]),av.get(L[i][0],0.0))+SK[pl[L[i][2]]]-SK[pl[L[j][2]]]); ex+=x-p; m+=1
        sh=m/(m+0.25/TAU_L**2); le=sh*(ex/m if m else 0); P=[sg(lg(p)+4*le) for p in P0]; z=r['z']; g=z['g']; raw=sum(f['w']*r['by'][f['k']][0]/r['by'][f['k']][1] for f in V.F)/sum(f['w'] for f in V.F)
        O.append(dict(k=k,s=d['s'],q=d['q'],ez=d['ez'],p=[round(x,4) for x in P],m=[round(V.mittel(P,s),4) for s in range(3)],lo=[round(V.drittel(P,s),4) for s in range(3)],raw=round(raw,4),se=round(math.sqrt((25*se)**2+(g0*V.al*100)**2*0.25/sum(x[1] for x in pool.values())+(100*TAU_L)**2*(1-sh)),2),own=round(25*o,2),lx=round(100*le,2),ln=m,gn=n,n=d['n'],pl=d['pl'],rec=[d['w'],d['l'],d['e']],best=d['best'],arec=d['arec'],an=d['an'],asp=d['asp'],aset=d['aset'],sets=sorted({L[i][0] for i in LX[','.join(map(str,sorted(d['q'])))]}),fs=round(z['d3']/g,3),a=round(z['f1']/z['n1'],3),b=round((sum(x[0] for x in r['by'].values())-z['f1'])/(g-z['n1']),3),t=round(z['t']/g,1),e=round(z['noB']/g,3)))
json.dump(O,open('gem.json','w')); best={}
for o in O:
    if o['k'] not in best or o['m'][0]>best[o['k']]['m'][0]: best[o['k']]=o
print('Kern | heute Trend gleich | schl. Drittel | ± | Simulator roh | eigene Stärke | echte Bilanz des Kerns')
for o in sorted(best.values(),key=lambda o:-o['m'][0]): print(f"{100*o['m'][0]:5.1f} {100*o['m'][1]:5.1f} {100*o['m'][2]:5.1f} | {100*o['lo'][0]:5.1f} | ±{o['se']:.1f} | {100*o['raw']:5.1f} | {o['own']:+.1f} | Liste {o['rec']} {o['lx']:+.1f} | {o['arec']} {o['an']}L {o['asp']}S {o['aset']} | FS {100*o['fs']:.0f}% | {o['k'][6:]}")
