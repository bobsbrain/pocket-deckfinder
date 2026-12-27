"""Was kostet es direkt, wenn ein übliches Exemplar fehlt, und was bringt eines mehr? Vergleich innerhalb desselben Decktyps (Referenz: frühere Listen, mind. 30), Spielerstärke herausgerechnet -> lw_fehlt.json"""
exec(open('lw_basis.py').read())
TT=[q for q in T if q>=1e7]; tj={q:i for i,q in enumerate(TT)}; RAW=np.zeros((len(X),len(TT)))
for i,l in enumerate(X):
    for q in l[3]:
        if q in tj: RAW[i,tj[q]]+=1
DATE=np.array([l[4] for l in X]); RA=np.full((len(X),len(TT)),np.nan)
for key,g in G.items():
    g=np.array(sorted(g,key=lambda i:DATE[i])); cs=np.cumsum(RAW[g],0); d=DATE[g]; fi=np.searchsorted(d,d,'left')
    for z,i in enumerate(g):
        if fi[z]>=30: RA[i]=cs[fi[z]-1]/fi[z]
k=~np.isnan(RA[:,0]); R=np.round(np.nan_to_num(RA)); D=RAW-R; Yk=Y.copy()
for g in G.values():
    g=np.array([i for i in g if k[i]])
    if len(g): ww=N[g]/N[g].sum(); Yk[g]-=ww@Yk[g]
# gemeinsame Regression: je Karte Fehl-Exemplare und Mehr-Exemplare, leicht geschrumpft (3 Punkte)
idx=np.where(k)[0]; FE=np.maximum(-D[idx],0); ME=np.maximum(D[idx],0); A=np.hstack([FE,ME]); gi={}; 
for key,g in G.items():
    g=[i for i in g if k[i]]
    if g: gi[key]=np.searchsorted(idx,np.array(sorted(g)))
W2=N[idx]
for g in gi.values(): ww=W2[g]/W2[g].sum(); A[g]-=ww@A[g]
w=W2/0.25; H=(A*w[:,None]).T@A+np.eye(A.shape[1])/0.03**2; Hi=np.linalg.inv(H); b=Hi@(A.T@(w*Yk[idx])); se=np.sqrt(np.diag(Hi)); m=len(TT); O=[]
nF=(FE>0).sum(0); nM=(ME>0).sum(0); pF=((FE>0)*W2[:,None]).sum(0)
for q,j in tj.items():
    O.append(dict(q=q,fehlt=[round(100*b[j],2),round(100*se[j],2),int(nF[j]),int(pF[j])],mehr=[round(100*b[m+j],2),round(100*se[m+j],2),int(nM[j])]))
O=[o for o in O if o['fehlt'][2]>=150]; O.sort(key=lambda o:o['fehlt'][0]); json.dump(O,open('lw_fehlt.json','w')); nm=lambda q:C[q].get('d') or C[q]['n']
print('Karte | fehlt eins: Punkte ± (Listen) | eins mehr: Punkte ± (Listen)')
for o in O: print(f"{nm(o['q']):28s} {o['fehlt'][0]:+.2f} ±{o['fehlt'][1]:.2f} ({o['fehlt'][2]}) | {o['mehr'][0]:+.2f} ±{o['mehr'][1]:.2f} ({o['mehr'][2]})")
fw=np.array([o['fehlt'][:2] for o in O]); print('Mittel fehlt',round(float((fw[:,0]/fw[:,1]**2).sum()/(1/fw[:,1]**2).sum()),2))
