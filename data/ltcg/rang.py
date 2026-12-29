"""Ranglisten aus Simulation im echten Meta-Feld + echten Partien -> rang.json
   python3 rang.py umf_listen.json umf_kand2.json   (env BIN = Steigung echter auf simulierte Listenunterschiede innerhalb eines Decktyps, TAUL)"""
import os; WURZEL=os.path.abspath(__file__).rsplit('/',3)[0]+'/'
import json,math,sys,os
from collections import defaultdict
from vorhersage import Vorhersage,serie,lg,sg
from set_cfg import SET, FILES
M6=os.environ.get('MODELL')=='6'; M5=os.environ.get('MODELL')=='5' or M6; SIMD=os.environ.get('SIMD','s10') # Ordner der Paarsimulation mit der neuen KI
if M6: from vorhersage6 import Vorhersage6 as Vorhersage
elif M5: from vorhersage5 import Vorhersage5 as Vorhersage
V=Vorhersage(); U=json.load(open(sys.argv[1])); U2=json.load(open(sys.argv[2])) if len(sys.argv)>2 and sys.argv[2]!='-' else {}
A=json.load(open('alle.json')); L,M=A['L'],A['M']; SK=json.load(open('skill.json')); B=json.load(open('bestand.json')); LC=json.load(open(FILES['listen'])); K2=[d for d in json.load(open('kand2.json')) if d['s']=='tool']; KN=json.load(open(FILES['kn'])); S4=json.load(open(SIMD+'/'+SET+'_sim.json' if M6 else 'c2_sim4.json'))
key=lambda q,ez:','.join(map(str,sorted(q)))+'|'+','.join(map(str,sorted(ez)))
TAU_L=float(os.environ.get('TAUL','0.018')); BIN=float(os.environ.get('BIN','0'))
LW=os.environ.get('LW','1')=='1' # echter Listenwert (lw2.py): Trainerkarten gegenüber der üblichen Liste des Decktyps, Schaden zählt voll, Nutzen kaum
def tv(q,ez,a): return ((V.LW.archwert(q,ez,a) or 0.0)/100 if a else V.LW.typwert(q,ez)/100) if LW else 0.0
sys.path.insert(0,WURZEL+'py')
from modell1 import pl
if M5: _s=json.load(open('skill6.json' if M6 else 'skill5.json')); SK=[0.0]*len(pl); [SK.__setitem__(i,_s.get(n,0.0)) for n,i in pl.items()]
FK=[f['k'] for f in V.F]; FW={f['k']:f['w'] for f in V.F}; TW=sum(FW.values()); IX={k['k']:i for i,k in enumerate(KN)}
byL=defaultdict(list)
for i,l in enumerate(L):
    if l[3] and l[0]==SET: byL[','.join(map(str,sorted(l[3])))].append(i)
GM=defaultdict(list)
for a,b,x in M: GM[a].append((b,x)); GM[b].append((a,1-x))
def liste_real(q,P):
    "exakte Liste: Partien und Überschuss gegenüber der Archetyp-Erwartung P (spielerbereinigt)"
    n=0; ex=0.0; pf=dict(zip(FK,P)); mi=V.mittel(P)
    for i in byL.get(','.join(map(str,sorted(q))),[]):
        for j,x in GM[i]: base=pf.get(L[j][1],mi); ex+=x-sg(lg(min(.95,max(.05,base)))+SK[pl[L[i][2]]]-SK[pl[L[j][2]]]); n+=1
    return n,ex
ok=lambda r:r and all(k in r['by'] for k in FK)
raw=lambda r:sum(FW[k]*r['by'][k][0]/r['by'][k][1] for k in FK)/TW
G=defaultdict(list)
for d in LC:
    r=U.get(key(d['q'],d['ez']))
    if ok(r): G[d['k']].append((d,r))
MAP={'Mega Gewaldro und Quajutsu':'Greninja + Mega Sceptile ex','Entei und Glurak':'Charizard + Entei ex','Mega Lucario und Lucario':'Lucario + Mega Lucario ex','Hoopa, Darkrai und Mega Absol':'Hoopa ex + Mega Absol ex','Suicune, Espinodon und Baojian':'Baxcalibur + Suicune ex','Mega Voltenso und Elezard':'Heliolisk + Mega Manectric ex','Mega Absol und Trikephalo, zweite Liste':'Hydreigon + Mega Absol ex','Dedenne, zweite Liste':'Dedenne ex + Indeedee ex','Mega Fennexis und Quajutsu':'Greninja + Mega Delphox ex'}
TL=defaultdict(list); O=[]
for d in K2:
    r=U2.get(key(d['q'],d['ez']))
    if not ok(r): continue
    a=MAP.get(d['k'].replace('Tool: ',''))
    if a and a in G: TL[a].append((d,r))
    else: TL[None].append((d,r))
def z(r):
    z=r['z']; g=z['g']; a=z['f1']/z['n1']; b=(sum(x[0] for x in r['by'].values())-z['f1'])/(g-z['n1']); return dict(fs=round(z['d3']/g,3),a=round(a,3),b=round(b,3),t=round(z['t']/g,1),e=round(z['noB']/g,3))
def dazu(d,r,P,se,le=0,n=0,a=None,S=None): O.append(dict(k=d['k'],s=d.get('s',SET),q=d['q'],ez=d['ez'],p=[round(x,4) for x in P],m=[round(V.mittel(P,s),4) for s in range(3)],lo=[round(V.drittel(P,s,S),4) for s in range(3)],ms=[round(x,2) for x in S] if S else None,raw=round(raw(r),4),se=round(se,2),lx=round(100*le,2),tv=round(100*tv(d['q'],d['ez'],a if a in G else None),2),ln=n,n=d.get('n'),pl=d.get('pl'),rec=[d.get('w'),d.get('l'),d.get('e')],wins=d.get('wins'),best=d.get('best'),arec=d.get('arec'),id=d.get('id'),**z(r)))
for a,ls in G.items():
    pool={k:[sum(r['by'][k][0] for _,r in ls),sum(r['by'][k][1] for _,r in ls)] for k in FK}
    if a in IX: # Paarsimulation der Hauptliste dazu
        i=IX[a]
        for k in FK:
            j=IX.get(k); s=S4.get(f'{i},{j}'); t=S4.get(f'{j},{i}')
            if s: pool[k][0]+=s[0]; pool[k][1]+=s[1]
            elif t: pool[k][0]+=t[1]-t[0]; pool[k][1]+=t[1]
    na=B.get(a,{}); ng=na.get('w',0)+na.get('l',0)+na.get('t',0); P0=V.liste({'by':pool},arch=a,ng=ng); S0=list(getattr(V,'S',[])) or None; rp=sum(FW[k]*sum(r['by'][k][0] for _,r in ls)/sum(r['by'][k][1] for _,r in ls) for k in FK)/TW; ase=25*math.sqrt(1/(1/(V.unsicher(a)**2 if M5 else 0.2**2)+ng*0.25))
    for d,r in ls+TL.get(a,[]):
        n,ex=liste_real(d['q'],P0); sh=n/(n+0.25/TAU_L**2); vor=tv(d['q'],d['ez'],a)+BIN*(raw(r)-rp) # Vorwissen über die Liste: echte Kartenwerte und Simulator
        le=vor+sh*((ex/n if n else 0)-vor); P=[sg(lg(p)+4*le) for p in P0]; dazu(d,r,P,math.sqrt(ase**2+(100*TAU_L)**2*(1-sh)),le,n,a,S0)
for d,r in TL[None]: P=V.neu(r,d['q'],ez=d['ez']); dazu(d,r,P,math.sqrt(V.E['guete']['rest']**2+(25*(V.aM if M5 else 1.24*V.al)*2)**2/sum(x[1] for x in r['by'].values())),S=list(getattr(V,'S',[])) or None)
json.dump(O,open('rang.json','w')); print(len(O),'Listen bewertet')
if __name__=='__main__':
    best={}
    for o in O:
        if o['s']==SET and (o['pl'] or 0)>=int(os.environ.get('MINP','2')) and (o['k'] not in best or o['m'][0]>best[o['k']]['m'][0]): best[o['k']]=o
    print('Beste Liste je Archetyp: heute | Trend | gleich | schlechtestes Drittel | 5er 7er 10er | Fehlstart | ± | Simulator roh | Liste echt')
    for o in sorted(best.values(),key=lambda o:-o['m'][0])[:45]:
        m=o['m'][0]; b=B.get(o['k'],{}); print(f"{o['k']:36s} {100*m:5.1f} {100*o['m'][1]:5.1f} {100*o['m'][2]:5.1f} | {100*o['lo'][0]:5.1f} | {100*serie(m,5):3.0f} {100*serie(m,7):3.0f} {100*serie(m,10):4.1f} | {100*o['fs']:3.0f}% | ±{o['se']:.1f} | {100*o['raw']:5.1f} | {o['rec']} n{o['n']} Sp{o['pl']} lx {o['lx']:+.1f} | Tage {b.get('gut')}/{b.get('tage')} x{b.get('faktor')} S{b.get('sieg')}")
