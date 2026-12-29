"""Siegquoten nach dem Acht-Sets-Modell mit der neuen KI (eichung6.json, erster Simulator). Schnittstelle wie vorhersage.py: neu(rec,q), liste(rec,arch), mittel, drittel, merkmale, feld_own
   Logit = aM*(Stärke im Simulator, Mittel) + aD*(Matchup-Abweichung) + Kartenwert bzw. eigene Stärke - Stärke des Gegners"""
import os; WURZEL=os.path.abspath(__file__).rsplit('/',3)[0]+'/'
import json,math,random
from lw2 import Listenwert
from set_cfg import SET as CUR_SET, FILES
sg=lambda x:1/(1+math.exp(-x)); lg=lambda p:math.log(p/(1-p))
# Kartenwerte, die nur mit der eigenen Energie verdient wurden: Zeraora kann ohne Elektro-Energie nie angreifen, Entei ex ohne Feuer nur Karten ziehen -> (Energietyp, Anteil in anderen Decks)
FREMD={'Zeraora':(3,0.0),'Entei ex':(1,0.3)}
# Suicune ex ohne Espinodon (Baxcalibur) blieb in zwölf Fällen aus acht Sets im Schnitt 1,0 Punkte hinter Simulator und Kartenwerten zurück
SYN=[('Suicune ex','Baxcalibur',-0.042)]
def syn(namen): return sum(v for a,b,v in SYN if a in namen and b not in namen)
def fremd_abzug(w,namen,ez): return sum(w.get(n,0.0)*(1-FREMD[n][1]) for n in namen if n in FREMD and FREMD[n][0] not in ez and w.get(n,0.0)>0)
class Vorhersage6:
    def __init__(s,eich='eichung6.json',feld=FILES['feld'],szen='szen.json',off=FILES['off'],st=CUR_SET):
        s.E=json.load(open(eich)); s.F=json.load(open(feld)); s.Z=json.load(open(szen)); s.aM=s.E['aM'][0]; s.aN=s.E.get('aN',s.aM); s.cN=s.E.get('cN',0.0); # aN, cN: Steigung und Versatz für Decks außerhalb der Eichung (seltenfit.py)
        s.aD=s.E['aD'][0]; s.own=s.E['own']; s.sA={k:v[0] for k,v in s.E['simA'].items()}; s.tau=max(0.04,s.E['tau']); s.st=st
        K=json.load(open(FILES['s8_kn'] if st==CUR_SET else f's8/{st}_kn.json')); s.ix={k['k']:i for i,k in enumerate(K)}; s.R={tuple(map(int,k.split(','))):v for k,v in json.load(open(off)).items()}; s.C={c['q']:c for c in json.load(open(WURZEL+'app/cards.json'))}; s.t2=0.17; s.LW=Listenwert()
    def unsicher(s,k):
        "Streuung (Logit) der eigenen Stärke im aktuellen Set, bevor dessen Partien zählen: Rest je Set + Unsicherheit des Archetyp-Effekts aus den anderen Sets"
        if not hasattr(s,'ngs'): s.ngs=s.E.get('ngs',{})
        n=sum(v for a,v in s.ngs.items() if a.split('|',1)[1]==k and not a.startswith(s.st+'|')); r2=s.E['sd']['rest']**2; a2=s.E['sd']['arch']**2+s.E['sd']['mon']**2; return math.sqrt(r2+1/(1/a2+(1/(r2+4/n) if n else 0)))
    def feld_own(s,k): return s.own.get(s.st+'|'+k,0.0)
    def wert(s,n,ez=None):
        w=s.E.get('wn',s.E['w']).get(n,0.0); t=FREMD.get(n); # wn: Kartenwerte für Decks außerhalb der Eichung, mit dem Befund aus seltenen Turnierdecks (seltenpkm.py)
        
        if w<=0 or not ez: return w
        if t: return w if t[0] in ez else w*t[1]
        T=s.E.get('wt',{}).get(n); return w if T is None or any(e in T for e in ez) else 0.0 # wt: Energietypen, in denen sich das Pokémon in echten Listen bewährt hat
    def merkmale(s,q,ez=None):
        m={s.C[x]['n']:s.C[x] for x in q if x<1e7}; pre={c.get('f') for c in m.values()}; return sum(s.wert(n,ez) for n in m if n not in pre)+s.E['stage'][max(c['s'] for c in m.values())]+syn(m)
    def listenteil(s,q,ez):
        "echter Wert der Trainerkarten gegenüber Decks gleicher Energie und Stufe (Logit)"
        l=s.E.get('lw')
        if not l or not ez: return 0.0
        S,N=s.LW.teile(q,ez); return l['faktor']*(l['neg']*(S-l['mitte'][0])+l['pos']*(N-l['mitte'][1]))/25
    def zerlege(s,rec):
        "Simulator-Ergebnis in Stärke (auf der Skala der Turnierdecks) und geschrumpfte Matchup-Abweichung zerlegen"
        z=[];h=[];A=[]
        for f in s.F:
            w,n=rec['by'][f['k']]; p=(w+1)/(n+2); z.append(lg(p)); h.append(n*p*(1-p)); A.append(s.sA.get(s.st+'|'+f['k'],0.0))
        s.h=h; g=[1/(1/x+s.t2) for x in h]; a=sum(gg*(zz+aa) for gg,zz,aa in zip(g,z,A))/sum(g); return a,A,[(zz-(a-aa))*s.t2/(s.t2+1/x) for zz,aa,x in zip(z,A,h)]
    def streu(s):
        "Unsicherheit jedes Matchups (Logit): Rest gegenüber echten Duellen, dazu mehr oder weniger Simulationsrauschen als bei der Eichung (24 Partien je Paar)"
        nv=lambda v:s.t2*v/(s.t2+v); return [math.sqrt(max(0.0225,s.tau**2+s.aD**2*(nv(1/x)-nv(1/6)))) for x in s.h]
    def neu(s,rec,q,abzug=0.0,ez=None):
        a,A,d=s.zerlege(rec); s.S=s.streu(); m=s.merkmale(q,ez)+s.listenteil(q,ez); return [sg(s.aN*(a-abzug)+s.cN-s.aM*aa+s.aD*dd+m-s.feld_own(f['k'])) for f,aa,dd in zip(s.F,A,d)]
    def duell(s,a,b):
        if a not in s.ix or b not in s.ix: return 0,0,0
        i,j=s.ix[a],s.ix[b]
        if (min(i,j),max(i,j)) not in s.R: return 0,0,0
        w,n,o=s.R[(min(i,j),max(i,j))]; return (w,n,o/n) if i<j else (n-w,n,-o/n)
    def liste(s,rec,arch=None,extra=0.0,abzug=0.0,ng=None):
        a,A,d=s.zerlege(rec); own=s.own.get(s.st+'|'+arch,0.0) if arch else 0.0; P=[]; s.S=s.streu()
        for jj,(f,aa,dd) in enumerate(zip(s.F,A,d)):
            z=s.aM*(a-abzug-aa)+s.aD*dd+own-s.feld_own(f['k'])+extra
            if arch==f['k']: P.append(0.5+(sg(z)-0.5)*0.3); s.S[jj]=0.03; continue
            if arch:
                rw,rn,ro=s.duell(arch,f['k'])
                if rn>=4: p0=min(0.9,max(0.1,sg(z+ro))); I=rn*p0*(1-p0); z+=(rw/rn-p0)/(p0*(1-p0))*I/(I+1/s.tau**2); s.S[jj]=1/math.sqrt(1/s.S[jj]**2+I)
            P.append(sg(z))
        return P
    def mittel(s,P,sz=0): return sum(s.Z[f['k']][sz]*p for f,p in zip(s.F,P))/sum(s.Z[f['k']][sz] for f in s.F)
    def drittel(s,P,sz=0,S=None):
        "mittlere Siegquote gegen das unangenehmste Drittel der Gegner. Mit S (Unsicherheit je Matchup) als Erwartungswert über die wahren Matchups: Sonst sehen Decks mit wenig Daten zu gleichmäßig aus, weil ihre Matchups zur Mitte geschätzt sind."
        if S is not None:
            if not hasattr(s,'NZ'): r=random.Random(5); s.NZ=[[r.gauss(0,1) for _ in s.F] for _ in range(150)]; s.NZ+=[[-x for x in z] for z in s.NZ]
            L=[lg(min(.98,max(.02,p))) for p in P]; return sum(s.drittel([sg(l+x*y) for l,x,y in zip(L,S,z)],sz) for z in s.NZ)/len(s.NZ)
        W=[s.Z[f['k']][sz] for f in s.F]; T=sum(W); g=T/3; o=0
        for p,w in sorted(zip(P,W)):
            u=min(w,g); o+=u*p; g-=u
            if g<=1e-9: break
        return o/(T/3)
