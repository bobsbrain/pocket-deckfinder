"""Listenwert aus echten Partien, zweite Fassung: Eine Trainerkarte zählt gegenüber der üblichen Zahl. Schädliche Abweichungen (gute Karte fehlt, schlechte Karte zu viel) wiegen voll, günstige kaum.
   python3 lw2.py -> lw2.json {v: Kartenwert je Exemplar, typ: {'Energie|Stufe': {q: übliche Zahl}}, arch: {'Set|Deck': [{q: übliche Zahl}, Mittel des Listenwerts]}, neg,pos (Typ-Referenz), negA,posA (Deck-Referenz)}
   Geprüft in lw_ref.py: Schaden 1,70 ±0,20 / Nutzen 0,31 ±0,26 (Deck-Referenz); 1,24 ±0,24 / 0,31 ±0,31 (Typ-Referenz, innerhalb); 1,09 ±0,34 / 0,49 ±0,35 (Typ-Referenz, zwischen Decks)"""
import os; WURZEL=os.path.abspath(__file__).rsplit('/',3)[0]+'/'
import json,sys
from collections import Counter,defaultdict
from set_cfg import SET
P=WURZEL+'data/ltcg/'; C={c['q']:c for c in json.load(open(WURZEL+'app/cards.json'))}
NEG,POS,NEGA,POSA=0.8,0.31,1.7,0.31
stufe=lambda q:max((C[x].get('s',0) for x in q if x<1e7),default=0)
def wert(q,ref,v,neg,pos):
    c=Counter(x for x in q if x>=1e7); s=0.0
    for k in set(c)|set(ref):
        w=v.get(k)
        if w is None: continue
        d=w*(c.get(k,0)-ref.get(k,0.0)); s+=d*(neg if d<0 else pos)
    return s # Punkte
def teile(q,ref,v):
    c=Counter(x for x in q if x>=1e7); s=[0.0,0.0]
    for k in set(c)|set(ref):
        w=v.get(k)
        if w is not None: d=w*(c.get(k,0)-ref.get(k,0.0)); s[d>=0]+=d
    return s
class Listenwert:
    def __init__(s,f=P+'lw2.json'):
        J=json.load(open(f)); i=lambda d:{int(k):x for k,x in d.items()}; s.v=i(J['v']); s.typ={k:i(d) for k,d in J['typ'].items()}; s.arch={k:(i(d),m) for k,(d,m) in J['arch'].items()}; s.J=J
    def typwert(s,q,ez): return wert(q,s.typ[f'{ez[0]}|{stufe(q)}'],s.v,s.J['neg'],s.J['pos'])
    def teile(s,q,ez): return teile(q,s.typ[f'{ez[0]}|{stufe(q)}'],s.v)
    def archwert(s,q,ez,a,st=SET):
        "Punkte gegenüber einer durchschnittlichen Liste desselben Decks; unbekanntes Deck: None"
        r=s.arch.get(st+'|'+a)
        return None if r is None else wert(q,r[0],s.v,s.J['negA'],s.J['posA'])-r[1]
if __name__=='__main__':
    LW=json.load(open(P+'listwert.json')); v={int(q):x[0] for q,x in LW.items() if int(q)>=1e7}; A=json.load(open(P+'alle.json'))['L']; A=[l for l in A if l[3] and len(l[3])==20 and l[10]]
    # Typ-Referenz aus C2 und C1 (C2 dreifach), je Decktyp höchstens wie 150 Listen, geschrumpft auf Energie und Stufe
    cell=defaultdict(Counter); n=Counter(); na=Counter((l[0],l[1]) for l in A)
    for l in A:
        w=(3 if l[0]==SET else 1)*min(1,150/na[(l[0],l[1])]); t=[x for x in l[3] if x>=1e7]; e,s=l[10][0],stufe(l[3])
        for k in (f'{e}|{s}',f'{e}|*',f'*|{s}','*|*'):
            n[k]+=w
            for x in t: cell[k][x]+=w
    typ={}
    for e in range(8):
        for s in range(3):
            g={q:cell['*|*'][q]/n['*|*'] for q in cell['*|*']}; mix=lambda k,base,z:{q:(cell[k][q]+z*base.get(q,0))/(n[k]+z) for q in set(cell[k])|set(base)}
            st=mix(f'*|{s}',g,20); te=mix(f'{e}|*',g,20); base={q:(st.get(q,0)+te.get(q,0))/2 for q in set(st)|set(te)}; r=mix(f'{e}|{s}',base,30); typ[f'{e}|{s}']={q:round(x,2) for q,x in r.items() if x>=0.03 and q in v}
    arch={}
    G=defaultdict(list)
    for l in A: G[(l[0],l[1])].append(l)
    for (s,a),ls in G.items():
        if len(ls)<3: continue
        c=Counter(); nn=0
        for l in ls: c.update(x for x in l[3] if x>=1e7); nn+=1
        tr=typ[f'{ls[0][10][0]}|{stufe(ls[0][3])}']; z=8 if nn<60 else 0; ref={q:round((c[q]+z*tr.get(q,0))/(nn+z),2) for q in set(c)|(set(tr) if z else set())}; # auch Karten ohne Wert, für den Vergleich im Deckbauer
        ref={q:x for q,x in ref.items() if x>=0.03}; g=[(l[7]+l[8]+l[9],wert(l[3],ref,v,NEGA,POSA)) for l in ls]; t=sum(x[0] for x in g) or 1; arch[f'{s}|{a}']=[ref,round(sum(x*y for x,y in g)/t,3)]
    json.dump(dict(v=v,typ=typ,arch=arch,neg=NEG,pos=POS,negA=NEGA,posA=POSA),open(P+'lw2.json','w')); print(len(v),'Kartenwerte',len(typ),'Typ-Referenzen',len(arch),'Decks; Listen je Zelle',{k:int(x) for k,x in n.items() if '*' not in k})
    L=Listenwert(); de=lambda q:C[q].get('d') or C[q]['n']
    for a in ('Charizard + Entei ex','Hydreigon + Mega Absol ex','Hoopa ex + Mega Sableye ex'):
        if SET+'|'+a not in L.arch: print('fehlt',a); continue
        ls=G[(SET,a)]; x=sorted(((L.archwert(l[3],l[10],a),l) for l in ls),key=lambda z:-z[0]); print(a,'Mittel',L.arch[SET+'|'+a][1],'beste',round(x[0][0],2),'Median',round(x[len(x)//2][0],2),'schlechteste',round(x[-1][0],2),'| Typwert der besten',round(L.typwert(x[0][1][3],x[0][1][10]),2),'der schlechtesten',round(L.typwert(x[-1][1][3],x[-1][1][10]),2))
        print('   übliche Karten:',', '.join(f'{de(q)} {n}' for q,n in sorted(L.arch[SET+'|'+a][0].items(),key=lambda z:-z[1])[:16]))
    print('Typ Feuer Stufe 2:',', '.join(f'{de(q)} {n}' for q,n in sorted(L.typ['1|2'].items(),key=lambda z:-z[1])[:18]))
    print('Typ Pflanze Stufe 0:',', '.join(f'{de(q)} {n}' for q,n in sorted(L.typ['0|0'].items(),key=lambda z:-z[1])[:18]))
