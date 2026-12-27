"""Versteckte Decks, Schritt 1: Kerne (Menge der Endpokémon) über alle acht Sets sammeln, die selten gespielt wurden und gut abschnitten.
   env NUR="A + B;A + B + C" nimmt genau diese Kerne (ohne Filter), env ZIEL = Ausgabeordner (sonst gem7)
   python3 kernsim.py [Höchstzahl] -> gem7/kerne.json, je Heimatset gem7/<Set>_kn.json + _paare.json (Eichdecks des Sets als Gegner, verteilt wie in echt)"""
import json,sys,os,math
from collections import Counter,defaultdict
from kand3 import kern,ge
NUR=[frozenset(x.strip() for x in k.split(' + ')) for k in os.environ.get('NUR','').split(';') if k.strip()]; ZIEL=os.environ.get('ZIEL','gem7'); os.makedirs(ZIEL,exist_ok=True)
MAXK=int(sys.argv[1]) if len(sys.argv)>1 else 110; SIM=int(os.environ.get('SIM','240')); SETS=('C2','C1','B4b','B4a','B4','B3b','B3a','B3')
A=json.load(open('alle.json')); B=json.load(open('alle_alt.json')); o=len(A['L']); L=A['L']+B['L']; M=[tuple(m) for m in A['M']]+[(a+o,b+o,x) for a,b,x in B['M']]
SK=json.load(open('skill6.json')); KE=[frozenset() if not l[3] or len(l[3])!=20 else kern(l[3]) for l in L]
G=defaultdict(lambda:dict(n=0,w=0.0,m=0,ex=0.0,sp=set(),s=Counter(),ms=Counter(),ez=Counter(),L=defaultdict(lambda:dict(n=0,w=0,l=0,t=0,sp=set(),best=None,s=Counter()))))
for i,l in enumerate(L):
    if not KE[i]: continue
    s,k,pl,q,dt,np_,pc,w,lo,t,ez,tid=l; g=G[KE[i]]; g['n']+=1; g['sp'].add(pl); g['s'][s]+=1
    if ez: g['ez'][tuple(sorted(ez))]+=1
    x=g['L'][tuple(sorted(q))]; x['n']+=1; x['w']+=w; x['l']+=lo; x['t']+=t; x['sp'].add(pl); x['s'][s]+=1; sc=(pc or 999)/(np_ or 999)
    if x['best'] is None or sc<x['best']['sc']: x['best']=dict(sc=sc,place=pc or 999,players=np_,player=pl,date=dt[:10],tid=tid,w=w,l=lo,e=t)
sg=lambda x:1/(1+math.exp(-x))
for a,b,x in M: # spielerbereinigter Überschuss gegen 50 %
    d=SK.get(L[a][2],0)-SK.get(L[b][2],0)
    for u,y,z in ((a,x,d),(b,1-x,-d)):
        if KE[u]: g=G[KE[u]]; g['m']+=1; g['w']+=y; g['ex']+=y-sg(z)+0.5; g['ms'][L[u][0]]+=1
O=[]
for c,g in G.items():
    if NUR:
        if c in NUR: O.append(((g['ex']+60)/(g['m']+120),c,g))
        continue
    if g['m']<24 or g['s']['C2']>25 or g['n']>420 or len(g['sp'])<2: continue
    sh=(g['ex']+60)/(g['m']+120); O.append((sh,c,g))
O.sort(key=lambda x:-x[0]); O=O[:MAXK]; KN={s:json.load(open(f's8/{s}_kn.json')) for s in SETS}; IX={s:{k['k']:i for i,k in enumerate(KN[s])} for s in SETS}; P={s:[] for s in SETS}; EX={s:[] for s in SETS}; out=[]
gi={c:n for n,(_,c,_) in enumerate(O)}; GE=defaultdict(Counter)
for a,b,x in M:
    for u,v in ((a,b),(b,a)):
        if KE[u] in gi and L[v][1] in IX[L[u][0]]: GE[(gi[KE[u]],L[u][0])][IX[L[u][0]][L[v][1]]]+=1
fr={s:Counter() for s in SETS}
for l in L:
    if l[1] in IX[l[0]]: fr[l[0]][IX[l[0]][l[1]]]+=1
for n,(sh,c,g) in enumerate(O):
    base=(g['w']+20)/(g['m']+40); ls=sorted(g['L'].items(),key=lambda y:-((y[1]['w']+y[1]['t']/2+base*20)/(y[1]['w']+y[1]['l']+y[1]['t']+20)))[:3]; ez=list(g['ez'].most_common(1)[0][0]) if g['ez'] else ge(ls[0][0]); name='Kern: '+' + '.join(sorted(c))
    out.append(dict(k=name,ez=ez,n=g['n'],sp=len(g['sp']),m=g['m'],w=g['w'],ex=round(g['ex'],2),sh=round(sh,4),s=dict(g['s']),ms=dict(g['ms']),lists=[dict(q=list(q),n=x['n'],pl=len(x['sp']),w=x['w'],l=x['l'],e=x['t'],best=x['best'],s=dict(x['s'])) for q,x in ls]))
    for s in SETS:
        if g['ms'][s]<8: continue
        inS=[(q,x) for q,x in g['L'].items() if x['s'][s]]; q=max(inS,key=lambda y:(y[1]['s'][s],y[1]['w']-y[1]['l']))[0]; i=len(KN[s])+len(EX[s]); EX[s].append(dict(k=name,s=s,q=list(q),ez=ez,selten=1,echt=g['ms'][s])); ga=GE[(n,s)]; t=sum(ga.values()); need=Counter({j:max(2,round(SIM*0.6*h/t)) for j,h in ga.items()}) if t else Counter(); top=[j for j,_ in fr[s].most_common(20)]; tf=sum(fr[s][j] for j in top)
        for j in top: need[j]+=max(1,round(SIM*0.4*fr[s][j]/tf))
        for j,h in need.items(): P[s].append([j,i,h+h%2])
json.dump(out,open(ZIEL+'/kerne.json','w')); ges=0
for s in SETS: json.dump(KN[s]+EX[s],open(f'{ZIEL}/{s}_kn.json','w')); json.dump(P[s],open(f'{ZIEL}/{s}_paare.json','w')); g=sum(p[2] for p in P[s]); ges+=g; print(s,len(EX[s]),'Kerne',g,'Partien')
print('gesamt',ges,'| Kerne',len(out))
for x in out[:60]: print(f"{100*x['sh']:.1f} {x['n']}L {x['sp']}S {x['w']:.0f}/{x['m']} {x['ms']} {x['k'][6:]}")
