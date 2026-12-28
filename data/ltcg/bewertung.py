"""Endgültige Werte für neue Decks und modernisierte Comebacks aus allen Läufen zusammen, mit Abzug für Auswahlglück.
   python3 bewertung.py <kandidaten.json> <v5d1,v5d2,...> <v5b1,v5b2,...> <aus.json> [Mittel] [Streuung]
   Neue Decks: Wert = Mittel der Grundgesamtheit + k*(gemessen - Mittel), k = Streuung²/(Streuung²+Rauschen²) ; Mittel und Streuung aus allen feinabgestimmten neuen Listen (mutau.py -> mutau.json)
   Comebacks: ursprüngliche Liste = gem.json (echte Partien stecken schon drin); neue Fassung = Original + k*(Unterschied im Simulator * SIMT + Unterschied im Listenwert)
   SIMT 0,5: Die neue Fassung wurde im Simulator feinabgestimmt und nutzt dabei auch dessen Schwächen. An echten Partien ließ sich ein Vorteil einzelner Listen desselben Decks bisher nicht bestätigen (innen.py), deshalb zählt der Gewinn nur halb."""
import os; WURZEL=os.path.abspath(__file__).rsplit('/',3)[0]+'/'
import json,sys,math,subprocess,os
from collections import Counter
from vorhersage6 import Vorhersage6,sg,lg
from vorhersage import serie
from rauschen import Rauschen
D=WURZEL+'data/ltcg/'; KF,FD,FB,OUT=sys.argv[1:5]; MT=json.load(open(D+'mutau.json')); MU=float(sys.argv[5]) if len(sys.argv)>5 else MT['mu']; TAU=float(sys.argv[6]) if len(sys.argv)>6 else MT['tau']
subprocess.run([sys.executable,'pool7.py','_pool.json',FD,FB],check=True,cwd=D); U=json.load(open(D+'_pool.json')); K=json.load(open(D+KF)); V=Vorhersage6(); R=Rauschen(V); C=V.C; key=lambda q,ez:','.join(map(str,sorted(q)))+'|'+','.join(map(str,sorted(ez))); TW=sum(f['w'] for f in V.F); de=lambda q:C[q].get('d') or C[q]['n']; REST=float(os.environ.get('REST','1.5')); SIMT=float(os.environ.get('SIMT','0.5'))
GEM={}
for o in json.load(open(D+'gem.json')):
    if o['k'] not in GEM or o['m'][0]>GEM[o['k']]['m'][0]: GEM[o['k']]=o
raw=lambda r:sum(f['w']*r['by'][f['k']][0]/r['by'][f['k']][1] for f in V.F)/TW
def schieb(P,ziel): # alle Paarungen um denselben Logit verschieben, bis das Mittel gegen das heutige Feld stimmt
    a,b=-1.0,1.0
    for _ in range(40):
        m=(a+b)/2
        if V.mittel([sg(lg(p)+m) for p in P],0)<ziel: a=m
        else: b=m
    return [sg(lg(p)+m) for p in P]
E=[]
for d in K:
    r=U.get(key(d['q'],d['ez']))
    if not r: print('keine Partien',d['k']); continue
    n=min(x[1] for x in r['by'].values()); z=r['z']; g=z['g']; own=0.0; se0=REST
    if d['k'].startswith('CB: '):
        G=GEM.get('Kern: '+d['k'][4:]); own=G['own']/25; P=[sg(lg(p)+own) for p in V.neu(r,d['q'])]; m0=100*V.mittel(P,0); rr=U.get(key(G['q'],G['ez'])); neu=key(G['q'],G['ez'])!=key(d['q'],d['ez'])
        if neu:
            ref=100*V.mittel([sg(lg(p)+own) for p in V.neu(rr,G['q'])],0); lt=25*(V.listenteil(d['q'],d['ez'])-V.listenteil(G['q'],G['ez'])); s2=R.sd(r,d['q'],d['ez'],own)**2+R.sd(rr,G['q'],G['ez'],own)**2; k=1.5**2/(1.5**2+s2); m=100*G['m'][0]+k*(SIMT*(m0-ref)+lt); info=f"Original {100*G['m'][0]:.1f}, Simulator {m0-ref:+.1f} (zählt x{SIMT}), Listenwert {lt:+.1f}, k {k:.2f}"
        else: m=m0; k=1; info='Original'
        sd=R.sd(r,d['q'],d['ez'],own); se=math.sqrt(max(REST,G['se'])**2+(sd*k)**2) if neu else G['se']
    else:
        P=V.neu(r,d['q'],ez=d['ez']); m0=100*V.mittel(P,0); sd=R.sd(r,d['q'],d['ez']); k=TAU**2/(TAU**2+sd**2); m=MU+k*(m0-MU); se=math.sqrt(REST**2+k*sd**2); info=f"gemessen {m0:.1f}, k {k:.2f}"
    P=schieb(P,m/100); ms=V.streu() if hasattr(V,'streu') else V.S
    E.append(dict(k=d['k'],s='neu',art=d.get('art'),r=d['r'],nr=d.get('nr'),np=d.get('np'),q=d['q'],ez=d['ez'],p=[round(x,4) for x in P],m=[round(V.mittel(P,i),4) for i in range(3)],lo=[round(V.drittel(P,i,V.S),4) for i in range(3)],ms=[round(x,2) for x in V.S],raw=round(raw(r),4),se=round(se,2),sd=round(sd,2),n=n,info=info,tv=round(V.LW.typwert(d['q'],d['ez']) or 0,2),fs=round(z['d3']/g,3),a=round(z['f1']/z['n1'],3),b=round((sum(x[0] for x in r['by'].values())-z['f1'])/(g-z['n1']),3),t=round(z['t']/g,1),e=round(z['noB']/g,3)))
json.dump(E,open(D+OUT,'w'))
for o in sorted(E,key=lambda o:-o['m'][0]):
    pp=sorted(zip(o['p'],[f['k'] for f in V.F])); print(f"{100*o['m'][0]:.1f} {100*o['m'][1]:.1f} {100*o['m'][2]:.1f} | Drittel {100*o['lo'][0]:.1f} | roh {100*o['raw']:.1f} n{o['n']} ±{o['se']} (Sim ±{o['sd']}) | FS {100*o['fs']:.0f}% | {o['info']} | {o['k']}#{o['r']} {o['ez']}")
    if os.environ.get('V'): print('     gut: '+', '.join(f'{k} {100*p:.0f}' for p,k in pp[::-1][:4])+' | schlecht: '+', '.join(f'{k} {100*p:.0f}' for p,k in pp[:4])+'\n     '+', '.join(f'{n} {de(q)}' for q,n in Counter(o['q']).items()))
