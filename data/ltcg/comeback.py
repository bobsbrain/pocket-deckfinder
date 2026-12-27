"""Vergessene starke Decks aus B3 bis B4b (Listen und Bilanzen aus st_alt), die im aktuellen Set kaum jemand spielt -> komm.json (Format wie kand3.json)
   python3 comeback.py [Höchstzahl Kerne]"""
import json,glob,sys,math
from collections import Counter,defaultdict
from kand3 import kern,ge,C
MAXK=int(sys.argv[1]) if len(sys.argv)>1 else 60
P2Q={}
for c in C.values():
    for p in c['p']: P2Q[p.rsplit('-',1)[0].replace('PROMO-','P-')]=c['q']
EN=['Grass','Fire','Water','Lightning','Psychic','Fighting','Darkness','Metal']
T={t['id']:t for t in json.load(open('tournaments.json'))}; L=[]; fehlt=Counter()
for f in glob.glob('st_alt/*.json'):
    s,tid=f.split('/')[-1][:-5].split('_'); t=T[tid]; D=json.load(open(f)); np_=len(D)
    for x in D:
        dl=x.get('decklist')
        if not dl or not dl.get('pokemon'): continue
        q=[]
        for y in dl['pokemon']+dl.get('trainer',[]):
            k=P2Q.get(f"{y.get('set')}-{y.get('number')}")
            if k is None: fehlt[(y.get('set'),y.get('number'),y['name'])]+=1; break
            q+=[k]*int(y['count'])
        else:
            if len(q)!=20: continue
            r=x.get('record') or {}; L.append((s,tuple(sorted(q)),tuple(sorted(EN.index(e) for e in dl.get('energy') or [] if e in EN)),x.get('player') or x.get('name'),r.get('wins',0),r.get('losses',0),r.get('ties',0),x.get('placing') or np_,np_,t['date'][:10],tid))
print(len(L),'Listen',Counter(l[0] for l in L),'nicht zugeordnet',sum(fehlt.values()),fehlt.most_common(5))
G=defaultdict(lambda:dict(n=0,w=0,l=0,t=0,sp=set(),s=Counter(),ez=Counter(),L=defaultdict(lambda:dict(n=0,w=0,l=0,t=0,sp=set(),best=None,s=Counter()))))
for s,q,ez,pl,w,l,t,pc,np_,dt,tid in L:
    g=G[kern(q)]; g['n']+=1; g['w']+=w; g['l']+=l; g['t']+=t; g['sp'].add(pl); g['s'][s]+=1
    if ez: g['ez'][ez]+=1
    x=g['L'][q]; x['n']+=1; x['w']+=w; x['l']+=l; x['t']+=t; x['sp'].add(pl); x['s'][s]+=1; sc=pc/np_
    if x['best'] is None or sc<x['best']['sc']: x['best']=dict(sc=sc,place=pc,players=np_,player=pl,date=dt,tid=tid,w=w,l=l,e=t)
A=json.load(open('alle.json'))['L']; neu=Counter(); alt1=Counter()
for l in A:
    if l[3] and len(l[3])==20: (neu if l[0]=='C2' else alt1)[kern(l[3])]+=1
O=[]
for c,g in G.items():
    n=g['w']+g['l']+g['t']
    if n<30 or neu[c]>3: continue
    sh=(g['w']+g['t']/2+60)/(n+120)
    if sh<0.505: continue
    O.append((sh,c,g))
O.sort(key=lambda x:-x[0]); out=[]
for sh,c,g in O[:MAXK]:
    n=g['w']+g['l']+g['t']; base=(g['w']+g['t']/2+20)/(n+40); ls=sorted(g['L'].items(),key=lambda y:-((y[1]['w']+y[1]['t']/2+base*20)/(y[1]['w']+y[1]['l']+y[1]['t']+20)))[:2]
    for q,x in ls:
        ez=list(g['ez'].most_common(1)[0][0]) if g['ez'] else ge(q)
        out.append(dict(k='Kern: '+' + '.join(sorted(c)),s=x['s'].most_common(1)[0][0],q=list(q),ez=ez,n=x['n'],pl=len(x['sp']),w=x['w'],l=x['l'],e=x['t'],best=x['best'],an=g['n'],asp=len(g['sp']),arec=[g['w'],g['l'],g['t']],aset=dict(g['s']),c1=alt1[c],c2=neu[c],sh=round(sh,4)))
json.dump(out,open('komm.json','w')); print(len(out),'Listen aus',len(O),'Kernen')
for sh,c,g in O[:MAXK]: print(f"{100*sh:.1f} {g['n']}L {len(g['sp'])}S {g['w']}-{g['l']}-{g['t']} {dict(g['s'])} C1 {alt1[c]} C2 {neu[c]} {' + '.join(sorted(c))}")
