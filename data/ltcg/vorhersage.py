"""Siegquoten je Liste gegen das Feld: Simulator geeicht + echte Duelle. Als Modul: Vorhersage(eichung).liste(rec) ; rec = Eintrag aus umfeld.js {k,by,z}"""
import os; WURZEL=os.path.abspath(__file__).rsplit('/',3)[0]+'/'
import json,math,numpy as np
sg=lambda x:1/(1+math.exp(-x)); lg=lambda p:math.log(p/(1-p))
class Vorhersage:
    def __init__(s,eich='eichung.json',feld='feld_c2.json',szen='szen.json'):
        s.E=json.load(open(eich)); s.F=json.load(open(feld)); s.Z=json.load(open(szen)); s.al=s.E['alpha']; s.own=s.E['own']; s.tau=max(0.04,s.E['tau']); K=json.load(open('c2_kn.json')); s.ix={k['k']:i for i,k in enumerate(K)}; s.K=K; s.R={tuple(map(int,k.split(','))):v for k,v in json.load(open('c2_off.json')).items()} # (i<j): [Siege i, Partien, Summe Spielervorteil]
    def feld_own(s,k): return s.own.get('C2|'+k,0.0)
    def merkmale(s,q):
        "Kartenmerkmale (Logit) einer Liste aus der Eichung: Endpokémon, Phase, Energietyp"
        if not hasattr(s,'C'): s.C={c['q']:c for c in json.load(open(WURZEL+'app/cards.json'))}
        N={s.C[x]['n'] for x in q if x<1e7}; pre={s.C[x].get('f') for x in q if x<1e7}; return sum(s.E['w'].get('P:'+x,0.0) for x in N if x not in pre)
    def neu(s,rec,q,abzug=0.0):
        """unbekanntes Deck: (alpha*logit(Simulator) + Merkmale) auf die geprüfte Steigung gestaucht; abzug in Logit VOR der Stauchung (Auslese-Effekt des Optimierers)"""
        g=min(1.0,s.E['guete']['steigung']); m=s.merkmale(q); mo=sum(f['w']*s.feld_own(f['k']) for f in s.F)/sum(f['w'] for f in s.F); P=[]; Zs=[s.al*(lg((rec['by'][f['k']][0]+2)/(rec['by'][f['k']][1]+4))-abzug)+m-s.feld_own(f['k']) for f in s.F]; W=[f['w'] for f in s.F]; zm=sum(w*z for w,z in zip(W,Zs))/sum(W)
        return [sg(g*zm+(z-zm)) for z in Zs]
    def duell(s,a,b):
        "echte Partien Archetyp a gegen b: Siege, Partien, mittlerer Spielervorteil"
        if a not in s.ix or b not in s.ix: return 0,0,0
        i,j=s.ix[a],s.ix[b]
        if (min(i,j),max(i,j)) not in s.R: return 0,0,0
        w,n,o=s.R[(min(i,j),max(i,j))]; return (w,n,o/n) if i<j else (n-w,n,-o/n)
    def liste(s,rec,arch=None,extra=0.0,abzug=0.0,ng=None):
        """arch: Archetyp mit echten Daten oder None (neues Deck). Rückgabe p je Gegner (Reihenfolge s.F)"""
        P=[]; own=s.own.get('C2|'+arch,0.0) if arch else 0.0
        # Decks mit wenigen echten Partien (ng) näher an 50 % rücken: Steigung aus der Weglass-Prüfung, mit Daten gegen 1
        if ng is not None:
            r=ng*0.25/(ng*0.25+25); g=s.E['guete']['steigung']; g=g+(1-g)*r; W=[f['w'] for f in s.F]; zm=sum(f['w']*(s.al*lg((rec['by'][f['k']][0]+2)/(rec['by'][f['k']][1]+4))+own-s.feld_own(f['k'])+extra-abzug) for f in s.F)/sum(W); extra+=(g-1)*zm
        for f in s.F:
            w,n=rec['by'][f['k']]; z=s.al*lg((w+2)/(n+4))+own-s.feld_own(f['k'])+extra-abzug
            if arch==f['k']: P.append(0.5+(sg(z)-0.5)*0.3); continue # Spiegel: fast 50 %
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
def serie(p,k,N=50):
    f=[0]*(N+1); a=p**k
    for n in range(k,N+1): f[n]=a if n==k else f[n-1]+(1-(f[n-k-1] if n-k-1>=0 else 0))*(1-p)*a
    return f[N]
