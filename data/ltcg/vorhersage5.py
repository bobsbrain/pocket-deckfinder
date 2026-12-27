"""Siegquoten nach dem Acht-Sets-Modell (eichung5.json). Schnittstelle wie vorhersage.py: neu(rec,q), liste(rec,arch), mittel, drittel, merkmale, feld_own
   Logit = aM*(Stärke im Simulator, Mittel) + aD*(Matchup-Abweichung) + Kartenwert bzw. eigene Stärke - Stärke des Gegners"""
import os; WURZEL=os.path.abspath(__file__).rsplit('/',3)[0]+'/'
import json,math
sg=lambda x:1/(1+math.exp(-x)); lg=lambda p:math.log(p/(1-p))
class Vorhersage5:
    def __init__(s,eich='eichung5.json',feld='feld_c2.json',szen='szen.json',off='c2_off.json',st='C2'):
        s.E=json.load(open(eich)); s.F=json.load(open(feld)); s.Z=json.load(open(szen)); s.aM=s.E['aM']; s.aD=s.E['aD']; s.own=s.E['own']; s.sA=s.E['simA']; s.tau=max(0.04,s.E['tau']); s.st=st
        K=json.load(open('c2_kn.json')); s.ix={k['k']:i for i,k in enumerate(K)}; s.R={tuple(map(int,k.split(','))):v for k,v in json.load(open(off)).items()}; s.C={c['q']:c for c in json.load(open(WURZEL+'app/cards.json'))}; s.t2=0.17
    def unsicher(s,k):
        "Streuung (Logit) der eigenen Stärke im aktuellen Set, bevor dessen Partien zählen: Rest je Set + Unsicherheit des Archetyp-Effekts aus den anderen Sets"
        if not hasattr(s,'ngs'): s.ngs=s.E.get('ngs',{})
        n=sum(v for a,v in s.ngs.items() if a.split('|',1)[1]==k and not a.startswith(s.st+'|')); r2=s.E['sd']['rest']**2; a2=s.E['sd']['arch']**2+s.E['sd']['mon']**2; return math.sqrt(r2+1/(1/a2+(1/(r2+4/n) if n else 0)))
    def feld_own(s,k): return s.own.get(s.st+'|'+k,0.0)
    def merkmale(s,q):
        m={s.C[x]['n']:s.C[x] for x in q if x<1e7}; pre={c.get('f') for c in m.values()}; return sum(s.E['w'].get(n,0.0) for n in m if n not in pre)+s.E['stage'][max(c['s'] for c in m.values())]
    def zerlege(s,rec):
        "Simulator-Ergebnis in Stärke (auf der Skala der Turnierdecks) und geschrumpfte Matchup-Abweichung zerlegen"
        z=[];h=[];A=[]
        for f in s.F:
            w,n=rec['by'][f['k']]; p=(w+1)/(n+2); z.append(lg(p)); h.append(n*p*(1-p)); A.append(s.sA.get(s.st+'|'+f['k'],0.0))
        g=[1/(1/x+s.t2) for x in h]; a=sum(gg*(zz+aa) for gg,zz,aa in zip(g,z,A))/sum(g); return a,A,[(zz-(a-aa))*s.t2/(s.t2+1/x) for zz,aa,x in zip(z,A,h)]
    def neu(s,rec,q,abzug=0.0):
        a,A,d=s.zerlege(rec); m=s.merkmale(q); return [sg(s.aM*(a-abzug-aa)+s.aD*dd+m-s.feld_own(f['k'])) for f,aa,dd in zip(s.F,A,d)]
    def duell(s,a,b):
        if a not in s.ix or b not in s.ix: return 0,0,0
        i,j=s.ix[a],s.ix[b]
        if (min(i,j),max(i,j)) not in s.R: return 0,0,0
        w,n,o=s.R[(min(i,j),max(i,j))]; return (w,n,o/n) if i<j else (n-w,n,-o/n)
    def liste(s,rec,arch=None,extra=0.0,abzug=0.0,ng=None):
        a,A,d=s.zerlege(rec); own=s.own.get(s.st+'|'+arch,0.0) if arch else 0.0; P=[]
        for f,aa,dd in zip(s.F,A,d):
            z=s.aM*(a-abzug-aa)+s.aD*dd+own-s.feld_own(f['k'])+extra
            if arch==f['k']: P.append(0.5+(sg(z)-0.5)*0.3); continue
            if arch:
                rw,rn,ro=s.duell(arch,f['k'])
                if rn>=4: p0=min(0.9,max(0.1,sg(z+ro))); I=rn*p0*(1-p0); z+=(rw/rn-p0)/(p0*(1-p0))*I/(I+1/s.tau**2)
            P.append(sg(z))
        return P
    def mittel(s,P,sz=0): return sum(s.Z[f['k']][sz]*p for f,p in zip(s.F,P))/sum(s.Z[f['k']][sz] for f in s.F)
    def drittel(s,P,sz=0):
        W=[s.Z[f['k']][sz] for f in s.F]; T=sum(W); g=T/3; o=0
        for p,w in sorted(zip(P,W)):
            u=min(w,g); o+=u*p; g-=u
            if g<=1e-9: break
        return o/(T/3)
