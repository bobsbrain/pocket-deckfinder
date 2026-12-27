exec(open('lw_basis.py').read())
SETS=['C2','C1','B4b','B4a','B4','B3b','B3a','B3']; TT=[q for q in T if q>=1e7]; ti=np.array([tx[q] for q in TT]); RAW=np.zeros((len(X),len(TT)))
for i,l in enumerate(X):
    for q in l[3]:
        if q>=1e7 and q in tx: RAW[i,TT.index(q)]+=1
V=np.zeros((len(X),len(TT)))
for s in SETS: te=SET==s; b,_=fit(~te,0.01,1e-5); V[te]=b[ti]*100
st=np.array([max((C[q].get('s',0) for q in l[3] if q<1e7),default=0) for l in X]); et=np.array([(l[10][0] if l[10] else -1) for l in X]); DATE=np.array([l[4] for l in X])
# Referenz A: übliche Zahl im Decktyp (frühere Listen, mind. 30); Referenz B: übliche Zahl bei gleicher Energie und Entwicklungsstufe in den beiden Sets davor/gleich (ohne den eigenen Decktyp)
RA=np.full((len(X),len(TT)),np.nan); 
for key,g in G.items():
    g=np.array(sorted(g,key=lambda i:DATE[i])); cs=np.cumsum(RAW[g],0); d=DATE[g]; fi=np.searchsorted(d,d,'left')
    for z,i in enumerate(g):
        if fi[z]>=30: RA[i]=cs[fi[z]-1]/fi[z]
RB=np.full((len(X),len(TT)),np.nan); AR=np.array([l[1] for l in X])
for s in SETS:
    for e in range(8):
        for q in range(3):
            z=(SET==s)&(et==e)&(st==q)
            if z.sum()<60: continue
            tot=RAW[z].sum(0); n=z.sum()
            for a in set(AR[z]):
                y=z&(AR==a); m=n-y.sum()
                if m>=40: RB[y]=(tot-RAW[y].sum(0))/m
def test(R,name):
    k=~np.isnan(R[:,0]); D=RAW-np.nan_to_num(R); val=V*D; neg=np.minimum(val,0).sum(1); pos=np.maximum(val,0).sum(1); dist=np.abs(D).sum(1)/2
    # ganzzahlige Referenz (gerundet)
    D2=RAW-np.round(np.nan_to_num(R)); v2=V*D2; neg2=np.minimum(v2,0).sum(1); pos2=np.maximum(v2,0).sum(1)
    y=Y.copy(); F={'Schaden':neg,'Nutzen':pos,'Abstand':dist,'Schaden (gerundet)':neg2,'Nutzen (gerundet)':pos2}
    def dm(v):
        v=v.astype(float).copy()
        for g in G.values():
            g=np.array([i for i in g if k[i]])
            if len(g): ww=N[g]/N[g].sum(); v[g]-=ww@v[g]
        return v
    y=dm(y); F={n:dm(v) for n,v in F.items()}; print(name,'Listen',k.sum(),'Partien',int(N[k].sum()))
    for names in (['Schaden','Nutzen'],['Schaden','Nutzen','Abstand'],['Schaden (gerundet)','Nutzen (gerundet)']):
        A=np.stack([F[n][k] for n in names],1); w=N[k]/0.25; H=(A*w[:,None]).T@A; Hi=np.linalg.inv(H); b=Hi@(A.T@(w*y[k])); print('   ',' | '.join(f'{n} {100*x:+.2f}±{100*q:.2f}' for n,x,q in zip(names,b,np.sqrt(np.diag(Hi)))))
test(RA,'Referenz: übliche Liste des Decktyps (frühere Listen)'); test(RB,'Referenz: gleiche Energie und Stufe, andere Decktypen')
# Zwischen Decktypen: erklärt der mittlere Schaden (Referenz B) die Stärke des Decktyps?
k=~np.isnan(RB[:,0]); D=RAW-np.nan_to_num(RB); val=V*D; neg=np.minimum(val,0).sum(1); pos=np.maximum(val,0).sum(1)
Y0=(np.array(W)-np.array(EX))/N; g2=defaultdict(list)
for i in np.where(k)[0]: g2[(X[i][0],X[i][1])].append(i)
R=[(N[g].sum(),(N[g]*Y0[g]).sum()/N[g].sum(),(N[g]*neg[g]).sum()/N[g].sum(),(N[g]*pos[g]).sum()/N[g].sum(),g[0]) for g in map(np.array,g2.values()) if N[g].sum()>=60]; n=np.array([r[0] for r in R]); y=np.array([r[1] for r in R]); A=np.stack([np.ones(len(R)),[r[2] for r in R],[r[3] for r in R]],1); w=1/(0.25/n+0.04**2); H=(A*w[:,None]).T@A; Hi=np.linalg.inv(H); b=Hi@(A.T@(w*y)); print('zwischen Decktypen',len(R),': Schaden',round(100*b[1],2),'±',round(100*Hi[1,1]**.5,2),'Nutzen',round(100*b[2],2),'±',round(100*Hi[2,2]**.5,2))
