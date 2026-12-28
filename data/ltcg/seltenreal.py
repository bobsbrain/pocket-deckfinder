"""Seltene Decks, die in echten Turnieren auffallen: Bilanz je Kern (End-Pokémon), Spielerstärke und Stärke der Gegnerdecks herausgerechnet.
   python3 seltenreal.py [Sets, z. B. C2 oder C2,C1] [mindestens Partien] [höchstens Listen insgesamt]
   Wert = Siegquote gegen das heutige Feld für einen durchschnittlichen Spieler, geschrumpft (Streuung seltener Decks 0,16 Logit um -0,10), ± = Unsicherheit. Danach lohnt die Simulation (umfeld.js)."""
import json,math,sys,os
from collections import defaultdict
H=os.path.abspath(__file__).rsplit('/',1)[0]+'/'; W=H.rsplit('/',3)[0]+'/'; SETS=(sys.argv[1] if len(sys.argv)>1 else 'C2').split(','); MINP=int(sys.argv[2]) if len(sys.argv)>2 else 12; MAXL=int(sys.argv[3]) if len(sys.argv)>3 else 100
C={c['q']:c for c in json.load(open(W+'app/cards.json'))}; A=json.load(open(H+'alle.json')); B=json.load(open(H+'alle_alt.json')); L,M=A['L'],A['M']; E=json.load(open(H+'eichung6.json')); SK=json.load(open(H+'skill6.json')); F=json.load(open(H+'feld_c2.json')); DE={c['n']:c['d'] for c in C.values()}
sg=lambda x:1/(1+math.exp(-x))
VOR={c['n']:c.get('f') for c in C.values() if c.get('f')}
def kern(q):
    m={C[x]['n'] for x in q if x<1e7 and x in C}; pre=set()
    for n in m: # alle Vorstufen, auch wenn die Phase 1 fehlt (Sonderbonbon)
        f=VOR.get(n)
        while f: pre.add(f); f=VOR.get(f)
    return tuple(sorted(m-pre))
K=[kern(l[3]) if l[3] else None for l in L]; ZA=defaultdict(int)
for k in K:
    if k: ZA[k]+=1
for l in B['L']:
    if l[3]: ZA[kern(l[3])]+=1
def staerke(s,k): x=E['simA'].get(s+'|'+k); return None if x is None else E['aM'][0]*x[0]+E['own'].get(s+'|'+k,0.0)
fw=sum(f['w'] for f in F); mitte={s:sum(f['w']*(staerke(s,f['k']) or 0) for f in F)/fw for s in SETS}; R=defaultdict(list)
for a,b,y in M:
    s=L[a][0]
    if s not in SETS: continue
    for i,j,x in ((a,b,y),(b,a,1-y)):
        if K[i] is None or ZA[K[i]]>MAXL: continue
        g=staerke(s,L[j][1]) if L[j][1] else None
        R[K[i]].append((x,SK.get(L[i][2],0.0)-SK.get(L[j][2],0.0)-((g-mitte[s]) if g is not None else -0.1),L[i][2],i))
aus=[]
for k,r in R.items():
    if len(r)<MINP: continue
    d=-0.10
    for _ in range(12): # Newton mit Vorwissen: seltene Decks liegen im Schnitt etwas unter dem Feld
        p=[sg(d+x[1]) for x in r]; g=sum(x[0]-q for x,q in zip(r,p))-(d+0.10)/0.16**2; h=sum(q*(1-q) for q in p)+1/0.16**2; d+=g/h
    roh=sum(x[0] for x in r); aus.append((sg(d),25/math.sqrt(h),k,roh,len(r),len({x[2] for x in r}),len({x[3] for x in r}),sum(x[1] for x in r)/len(r)))
aus.sort(reverse=True); print('Wert  ±    Siege aus Partien  Vorteil durch Spieler/Gegner  Listen Leute (insgesamt seit B3)  Kern')
for v,se,k,w,n,sp,li,of in aus[:int(os.environ.get('N','40'))]: print(f"{100*v:.1f} {se:.1f}  {w:5.1f}/{n:<4d} {100*w/n:3.0f} %   {25*of:+5.1f}   {li:3d} {sp:3d} ({ZA[k]})  {' + '.join(DE.get(n,n) for n in k)}")
