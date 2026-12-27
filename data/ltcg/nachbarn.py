"""Echte Nachbarn einer Liste: Turnierlisten mit mindestens MIN gleichen Karten und allen Haupt-Pokémon eines Paares, spieler- und gegnerbereinigte Siegquote gegen ein mittleres Feld.
   from nachbarn import Nachbarn; N=Nachbarn(); N.liste(q, minimum) -> (Listen, Partien, Siegquote bereinigt, Standardfehler, beste Beispiele) ; N.paar([namen]) dasselbe für Listen mit all diesen Pokémon
   python3 nachbarn.py <kand.json> [MIN]"""
import os; WURZEL=os.path.abspath(__file__).rsplit('/',3)[0]+'/'
import json,sys,math
from collections import Counter,defaultdict
D=WURZEL+'data/ltcg/'; sg=lambda x:1/(1+math.exp(-x))
class Nachbarn:
    def __init__(s,eich='eichung6.json',skill='skill6.json'):
        A=json.load(open(D+'alle.json')); B=json.load(open(D+'alle_alt.json')); o=len(A['L']); s.L=A['L']+B['L']; M=A['M']+[[a+o,b+o,x] for a,b,x in B['M']]; SK=json.load(open(D+skill)); own=json.load(open(D+eich))['own']; s.C={c['q']:c for c in json.load(open(WURZEL+'app/cards.json'))}; nz=lambda x:x.replace('’',"'"); s.nz=nz
        s.N=[{nz(s.C[q]['n']) for q in l[3] if q in s.C and q<1e7} if l[3] else set() for l in s.L]; s.K=[Counter(l[3]) if l[3] else None for l in s.L]; s.r=defaultdict(lambda:[0,0.0,0.0,0.0]) # Partien, y-p, p(1-p), y
        for a,b,x in M:
            for u,v,y in ((a,b,x),(b,a,1-x)):
                if not s.L[u][3]: continue
                p=sg(SK.get(s.L[u][2],0)-SK.get(s.L[v][2],0)-own.get(f'{s.L[v][0]}|{s.L[v][1]}',-0.1)); r=s.r[u]; r[0]+=1; r[1]+=y-p; r[2]+=p*(1-p); r[3]+=y
    def bilanz(s,ix):
        n=sum(s.r[i][0] for i in ix if i in s.r); e=sum(s.r[i][1] for i in ix if i in s.r); v=sum(s.r[i][2] for i in ix if i in s.r); y=sum(s.r[i][3] for i in ix if i in s.r)
        if not n: return len(ix),0,None,None,None
        return len(ix),n,sg(e/v),0.25/math.sqrt(v),y/n
    def liste(s,q,mi=14,namen=None):
        k=Counter(q); ix=[i for i,c in enumerate(s.K) if c is not None and sum((c&k).values())>=mi and (not namen or all(s.nz(x) in s.N[i] for x in namen))]; return s.bilanz(ix)+(ix,)
    def paar(s,namen,sets=None): w=[s.nz(x) for x in namen]; ix=[i for i,n in enumerate(s.N) if all(x in n for x in w) and (not sets or s.L[i][0] in sets)]; return s.bilanz(ix)+(ix,)
if __name__=='__main__':
    N=Nachbarn(); K=json.load(open(sys.argv[1])); mi=int(sys.argv[2]) if len(sys.argv)>2 else 15; f=lambda r:'keine' if not r[1] else f"{r[0]}L {r[1]}P {100*r[2]:.1f} ±{100*r[3]:.1f} (roh {100*r[4]:.0f})"
    for d in K:
        ns=(d.get('k') or d.get('name')).split(' + '); print(d.get('k') or d.get('name'),'| ab',mi,'Karten:',f(N.liste(d['q'],mi)),'| Paare:','; '.join(a+'+'+b+' '+f(N.paar([a,b])) for i,a in enumerate(ns) for b in ns[i+1:]),'| alle:',f(N.paar(ns)))
