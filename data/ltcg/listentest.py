"""Geht eine Liste noch besser? Prüft jede Karte einzeln, im Simulator und in echten Turnierpartien.
   python3 listentest.py entwurf <Deck-Id aus app/decks.json> <listen.json> [Anzahl 1500] [Saat 1]   Nachbarlisten mit 1 bis 3 getauschten Karten
   LWF=v5d.json CFG=… SEED=… node ../../sim/listentest.js <listen.json> feld_c2.json <aus.json> 40      spielen, danach ebenso mit v5b
   python3 listentest.py effekt <listen.json> <aus1.json,aus2.json>     was jede Karte bringt, in Punkten
   python3 listentest.py direkt <listen.json> <aus1.json,aus2.json>     Listen mit Feld k direkt vergleichen, die erste ist der Maßstab
   python3 listentest.py steigung <listen.json:aus.json> …               sagt der Simulator voraus, welche echten Listen desselben Decks besser sind?
   python3 listentest.py echt <Deck-Id>                                 dieselbe Frage an echte Listen desselben Decks, bereinigt um Spielstärke, Gegner und Person
Grenzen: Unterschiede unter 2 Punkten sind weder im Simulator noch in echten Partien sicher zu trennen (siehe innen.py). Sonderbonbon kommt zu schlecht weg, weil die KI es sofort einsetzt (EVOFIX 2)."""
import json,math,os,random,sys
from collections import Counter,defaultdict
import numpy as np
W=os.path.abspath(__file__).rsplit('/data/',1)[0]+'/'; H=W+'data/ltcg/'; lade=lambda p:json.load(open(p))
C={c['q']:c for c in lade(W+'app/cards.json')}; D=lade(W+'app/decks.json'); D=D if isinstance(D,list) else D.get('d') or D.get('decks')
deck=lambda i:next(d for d in D if d['id']==i); poke=lambda q:not C[q].get('u'); mons=lambda q:{C[x]['n'] for x in q if poke(x)}
mehr=Counter(C[q]['d'] for q in C); nm=lambda q:C[q]['d']+(f' ({q})' if mehr[C[q]['d']]>1 else '')

def entwurf(did,aus,n=1500,saat=1):
    d=deck(did); B=sorted(d['q']); r=random.Random(int(saat)); L=[l for l in lade(H+'alle.json')['L'] if l[3]]; e=set(d['ez']); core=mons(B)
    nah=[l for l in L if l[10] and set(l[10])&e] or L; z=Counter(q for l in nah for q in set(l[3])); T={q:1+3*min(1,v/len(nah)*4) for q,v in z.items() if not poke(q) and v>=.01*len(nah)}
    k=max(1,len(core)-1); P={}
    while True: # Pokémon aus echten Listen, die fast dieselben Pokémon enthalten; bei neuen Decks reicht weniger Übereinstimmung
        dazu=Counter(q for l in L if len(core&mons(l[3]))>=k for q in set(l[3]) if poke(q) and C[q]['n'] not in core and (C[q]['s']==0 or C[q].get('f') in core)); P={q:2 for q,v in dazu.most_common(24) if v>=3}
        if len(P)>=12 or k<2: break
        k-=1
    zu={**T,**P}; weg={q:(1 if poke(q) else 3) for q in set(B)}; S={tuple(B)}; out=[B]*8
    while len(out)<int(n):
        q=list(B); k=r.choices((1,2,3),(3,4,3))[0]
        for _ in range(k): w=[x for x in q if x in weg]; q.remove(r.choices(w,[weg[x] for x in w])[0])
        for _ in range(k):
            for _ in range(200):
                y=r.choices(list(zu),list(zu.values()))[0]
                if sum(C[x]['n']==C[y]['n'] for x in q)<2: q.append(y); break
        q=tuple(sorted(q))
        if len(q)==20 and q not in S and any(poke(x) and C[x]['s']==0 for x in q): S.add(q); out.append(list(q))
    json.dump([dict(q=q,ez=d['ez']) for q in out],open(aus,'w')); print(len(out),'Listen,',len(T),'Trainerkarten und',len(P),'Pokémon als Zugaben')

def logit(X,k,n,lam):
    b=np.zeros(X.shape[1])
    for _ in range(25): p=1/(1+np.exp(-X@b)); A=(X*(n*p*(1-p))[:,None]).T@X+np.diag(lam); b+=np.linalg.solve(A,X.T@(k-n*p)-lam*b)
    return b,np.linalg.inv(A)

def rechne(listen,aus):
    """Karteneffekte in Logit: (ft, b, V, Punkte je Logit); ft = [(Karte, '+' eine mehr oder '-' eine weniger als in der ersten Liste)]"""
    L=[Counter(l['q']) for l in lade(listen)]; B=L[0]; F=lade(H+'feld_c2.json'); fw=np.array([f['w'] for f in F],float); fw/=fw.sum()
    ft=sorted({(q,s) for c in L for q in set(c)|set(B) for s in '+-' if (c[q]>B[q] if s=='+' else c[q]<B[q])}); fi={k:i for i,k in enumerate(ft)}; nF=len(ft); E=[]
    for f in aus.split(','):
        G=lade(f); X=np.zeros((len(G),nF+len(F)+1)); k=np.array([g[3] for g in G],float); n=np.array([g[4] for g in G],float)
        for r,(i,j,st,_,_) in enumerate(G):
            for q in set(L[i])|set(B):
                d=L[i][q]-B[q]
                if d: X[r,fi[(q,'+' if d>0 else '-')]]=abs(d)
            X[r,nF+j]=1; X[r,-1]=.5-st
        b,V=logit(X,k,n,np.r_[np.full(nF,1/.12**2),np.full(len(F)+1,1e-3)]); g=1/(1+np.exp(-b[nF:-1])); E.append((b[:nF],np.linalg.inv(V[:nF,:nF]),25*float((fw*4*g*(1-g)).sum()),100*(fw*g).sum(),int(n.sum())))
    V=np.linalg.inv(sum(e[1] for e in E)); return ft,V@sum(e[1]@e[0] for e in E),V,np.mean([e[2] for e in E]),[(e[3],e[4]) for e in E],B

def effekt(listen,aus):
    ft,b,V,s,E,B=rechne(listen,aus); [print(f'Ausgangsliste {g:.1f} % aus {n} Partien') for g,n in E]; ab=[i for i,k in enumerate(ft) if k[1]=='-']; m=np.mean([b[i] for i in ab if not poke(ft[i][0])])
    for t,z in (('HERAUSNEHMEN, verglichen mit einer mittleren Trainerkarte des Decks','-'),('HINZUFÜGEN, wenn dafür eine mittlere Trainerkarte geht','+')):
        print(t); [print(f"  {s*(b[i]-m if z=='-' else b[i]+m):+5.1f} ±{s*math.sqrt(V[i,i]):.1f}  {nm(ft[i][0])}") for i in sorted(range(len(ft)),key=lambda i:-b[i]) if ft[i][1]==z]

def steigung(*paare):
    """Sagt der Simulator voraus, welche echten Listen desselben Decks besser sind? 1 = genau, 0 = gar nicht. Aufruf: steigung <listen1.json:aus1.json,…> <listen2.json:…> …"""
    A=lade(H+'alle.json'); L,M=A['L'],A['M']; SK=lade(H+'skill6.json'); wert={}; art={}; nah={} # jede echte Liste zählt beim Deck, dem sie am nächsten ist
    for z,pa in enumerate(paare):
        ft,b,V,s,E,B=rechne(*pa.split(':')); eff={k:v for k,v in zip(ft,b)}; name={C[q]['n']:q for q in B if poke(q)}
        for i,l in enumerate(L):
            if not l[3]: continue
            c=Counter(name.get(C[q]['n'],q) if poke(q) else q for q in l[3])
            u=sum((c&B).values())
            if u<14 or u<=nah.get(i,0): continue
            v=0; ok=True
            for x in set(c)|set(B):
                d=c[x]-B[x]
                if d: k=(x,'+' if d>0 else '-'); ok&=k in eff; v+=abs(d)*eff.get(k,0)
            if ok: wert[i]=v; art[i]=z; nah[i]=u
    def lauf(ds,titel):
        fam={i for i in wert if art[i] in ds}; G=[(a,b,x) if a in fam else (b,a,1-x) for a,b,x in M if (a in fam)!=(b in fam)]
        if len(G)<100: print(f'{titel}: nur {len(G)} Partien'); return
        op=sorted({(L[b][0],L[b][1] or '?') for _,b,_ in G}); oi={k:i for i,k in enumerate(op)}; hk=sorted({(art[a],L[a][0]) for a,_,_ in G}); hi={k:i for i,k in enumerate(hk)}; nh=len(hk); X=np.zeros((len(G),nh+1+len(op))); y=np.array([g[2] for g in G],float); off=np.zeros(len(G))
        for r,(a,b,_) in enumerate(G): X[r,hi[(art[a],L[a][0])]]=1; X[r,nh]=wert[a]; X[r,nh+1+oi[(L[b][0],L[b][1] or '?')]]=1; off[r]=SK.get(L[a][2],0)-SK.get(L[b][2],0)
        lam=np.r_[np.full(nh,.25),1e-4,np.full(len(op),1/.35**2)]; b=np.zeros(X.shape[1])
        for _ in range(25): p=1/(1+np.exp(-(X@b+off))); Q=(X*(p*(1-p))[:,None]).T@X+np.diag(lam); b+=np.linalg.solve(Q,X.T@(y-p)-lam*b)
        print(f"{titel}: {len(fam)} echte Listen, {len(G)} Partien, Streuung der Simulatorwerte {25*np.std([wert[i] for i in fam]):.1f} Punkte | Steigung {b[nh]:.2f} ±{math.sqrt(np.linalg.inv(Q)[nh,nh]):.2f}")
    for z,pa in enumerate(paare): lauf({z},os.path.basename(pa.split(':')[0]))
    if len(paare)>1: lauf(set(range(len(paare))),'alle zusammen')

def direkt(listen,aus):
    L=lade(listen); K=list(dict.fromkeys(l['k'] for l in L)); F=lade(H+'feld_c2.json'); w=np.array([f['w'] for f in F],float); w/=w.sum(); E=[]
    for f in aus.split(','):
        A=np.zeros((len(K),len(F))); N=A.copy()
        for i,j,_,a,n in lade(f): z=K.index(L[i]['k']); A[z,j]+=a; N[z,j]+=n
        p=(A+.5)/(N+1); E.append((100*(p*w).sum(1),1e4*(p*(1-p)/np.maximum(N,1)*w*w).sum(1),N.sum(1)))
    m=np.mean([e[0] for e in E],0); s=np.sqrt(sum(e[1] for e in E))/len(E)
    for i in np.argsort(-m): print(f"{m[i]:.1f} %  {m[i]-m[0]:+.1f} ±{math.hypot(s[i],s[0]) if i else 0:.1f}  "+' '.join(f'[{e[0][i]-e[0][0]:+.1f}]' for e in E)+f"  {int(sum(e[2][i] for e in E))} Partien  {K[i]}")

def echt(did):
    B=deck(did)['q']; core=mons(B); A=lade(H+'alle.json'); L,M=A['L'],A['M']; SK=lade(H+'skill6.json'); fam={i for i,l in enumerate(L) if l[3] and mons(l[3])==core}; cnt={i:Counter(l for l in L[i][3]) for i in fam}; N=len(fam)
    use=Counter((q,z) for c in cnt.values() for q,v in c.items() for z in range(1,v+1)); ft=[k for k,v in use.items() if 6<=v<=N-6]; fi={k:i for i,k in enumerate(ft)}; G=[(a,b,x) if a in fam else (b,a,1-x) for a,b,x in M if (a in fam)!=(b in fam)]
    op=sorted({(L[b][0],L[b][1] or '?') for _,b,_ in G}); oi={k:i for i,k in enumerate(op)}; pl=sorted({L[a][2] for a,_,_ in G}); pi={p:i for i,p in enumerate(pl)}; n=len(ft); X=np.zeros((len(G),2+n+len(op)+len(pl))); y=np.array([g[2] for g in G],float); off=np.zeros(len(G))
    for r,(a,b,_) in enumerate(G):
        X[r,L[a][0]!='C2']=1; X[r,2:2+n]=[(cnt[a][q]>=z)-use[(q,z)]/N for q,z in ft]; X[r,2+n+oi[(L[b][0],L[b][1] or '?')]]=1; X[r,2+n+len(op)+pi[L[a][2]]]=1; off[r]=SK.get(L[a][2],0)-SK.get(L[b][2],0)
    lam=np.r_[.25,.25,np.full(n,1/.3**2),np.full(len(op),1/.35**2),np.full(len(pl),1/.12**2)]; b=np.zeros(X.shape[1])
    for _ in range(25): p=1/(1+np.exp(-(X@b+off))); Q=(X*(p*(1-p))[:,None]).T@X+np.diag(lam); b+=np.linalg.solve(Q,X.T@(y-p)-lam*b)
    se=np.sqrt(np.diag(np.linalg.inv(Q))); print(f'{N} echte Listen, {len(G)} Partien'); [print(f"  {25*b[2+i]:+5.1f} ±{25*se[2+i]:.1f}  {ft[i][1]}. {nm(ft[i][0])}, in {use[ft[i]]} Listen") for i in sorted(range(n),key=lambda i:-b[2+i])]

if __name__=='__main__':
    w=sys.argv[1:]
    if not w or w[0] not in ('entwurf','effekt','direkt','steigung','echt'): sys.exit(__doc__)
    globals()[w[0]](*w[1:])
