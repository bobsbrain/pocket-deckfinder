"""Vorwärtsprobe für viele Stichtage: Eichung jeweils nur mit älteren Partien, Vorhersage für die Partien der folgenden TAGE Tage im selben Set. Eine einzelne Probe (vorwaerts.py) kann Glück oder Pech haben, diese hier ist belastbar.
   python3 rollend.py                      alle Stichtage (W Prozesse, etwa 15 Sekunden je Stichtag und Prozess), danach Auswertung -> rollend.json
   python3 rollend.py teil 2026-12-22      ein Stichtag -> roll/<Tag>.npz
   python3 rollend.py aus                  nur auswerten
   Umgebung: TAGE (4), W (4 Prozesse), SCHRITT (4 Tage zwischen zwei Stichtagen), ROLL (Ordner), VAR = JSON-Liste mit Streuungen für die Eichung, die erste ist die im Einsatz, SKSD = Streuung der Spielstärke (sonst wie in modell6.py)
   Danach zeigt rollfehler.py, wie weit die Vorhersage für ein einzelnes Deck danebenliegt."""
import os,sys,json,math,io,shutil,tempfile,subprocess,contextlib,glob
from datetime import date,timedelta
HIER=os.path.abspath(__file__).rsplit('/',1)[0]+'/'; WU=HIER.rsplit('/',3)[0]+'/'; ROLL=HIER+os.environ.get('ROLL','roll')+'/'; TAGE=int(os.environ.get('TAGE','4')); os.makedirs(ROLL,exist_ok=True)
VAR=json.loads(os.environ.get('VAR','null')) or [dict(mon=0.035,stage=0.015,arch=0.05,rest=0.045,lw=1.0),dict(mon=0.06,stage=0.03,arch=0.06,rest=0.12,lw=1.0),dict(mon=0.02,stage=0.015,arch=0.05,rest=0.045,lw=1.0),dict(mon=0.05,stage=0.015,arch=0.04,rest=0.04,lw=1.0),dict(mon=0.035,stage=0.015,arch=0.05,rest=0.08,lw=1.0)]
def loese(X,g):
    """wie loese() in modell6.py, aber ohne leere Spalten und mit dünn besetzten Matrizen (gleiches Ergebnis, viel schneller)"""
    import numpy as np,scipy.sparse as sp
    from scipy.linalg import cho_factor,cho_solve
    voll=np.flatnonzero(np.abs(X).sum(0)>0); S=sp.csr_matrix(X[:,voll]); W,Y,O=g['W'],g['Y'],g['O']; b=np.zeros(len(voll))
    for _ in range(12):
        p=1/(1+np.exp(-(S@b+O))); w=W*p*(1-p); H=(S.T@S.multiply(w[:,None]).tocsr()).toarray(); H[np.diag_indices_from(H)]+=1.0; d=cho_solve(cho_factor(H),S.T@(W*(Y-p))-b); b=b+d
        if np.abs(d).max()<1e-6: break
    aus=np.zeros(X.shape[1]); aus[voll]=b; return aus
def teil(T):
    import numpy as np
    A=json.load(open(HIER+'alle.json')); B=json.load(open(HIER+'alle_alt.json')); bis=str(date.fromisoformat(T)+timedelta(days=TAGE)); Z0=tempfile.mkdtemp(prefix='roll-'); O=Z0+'/data/ltcg/'; os.makedirs(O); os.symlink(WU+'app',Z0+'/app')
    alle=[(l,D is A) for D in (A,B) for l in D['L']]; SET=max((l for l,_ in alle if l[4]<=T and l[1]),key=lambda l:l[4])[0]
    try:
        for f in os.listdir(HIER):
            if f not in ('alle.json','alle_alt.json','eichung6.json','skill6.json','modell6.py','__pycache__','roll'): os.symlink(HIER+f,O+f)
        shutil.copy(HIER+'modell6.py',O)
        for D,f in ((A,'alle.json'),(B,'alle_alt.json')):
            neu={}; N=[]
            for i,l in enumerate(D['L']):
                if l[4]<=T: neu[i]=len(N); N.append(l)
            json.dump({**D,'L':N,'M':[[neu[a],neu[b],y] for a,b,y in D['M'] if a in neu and b in neu]},open(O+f,'w'))
        os.chdir(O); os.environ.update(SIMS='s910',OMP_NUM_THREADS='1',OPENBLAS_NUM_THREADS='1'); sys.argv=['modell6.py']; g={'__name__':'roll'}
        src=open('modell6.py').read().replace('__file__',repr(O+'modell6.py'))
        if os.environ.get('SKSD'): assert src.count('1/SKSD**2')==1; os.environ['SKILLSD']=os.environ['SKSD']
        with contextlib.redirect_stdout(io.StringIO()): exec(src,g)
        P=[]; SP=[]; D=A if any(l[0]==SET for l in A['L'][:1]) or SET in {l[0] for l in A['L']} else B; LL=D['L']; ix,Z,SK,PL=g['ix'],g['Z'],g['SK'],g['PL']; gs=lambda n:float(SK[PL[n]]) if n in PL else 0.0
        for a,b,x in D['M']:
            if LL[a][0]!=SET or not T<LL[a][4]<=bis: continue
            i,j=ix.get((SET,LL[a][1])),ix.get((SET,LL[b][1]))
            if i is None or j is None or i==j: continue
            s=1
            if i>j: i,j,s=j,i,-1
            if (i,j) not in Z: continue
            P.append((x,i if s==1 else j,j if s==1 else i,s*Z[(i,j)][0][0],s*Z[(i,j)][1][0],gs(LL[a][2])-gs(LL[b][2]))); SP.append((LL[a][2],LL[b][2]))
        nr={}; P=np.array(P); aus={'P':P,'sp':np.array([[nr.setdefault(x,len(nr)),nr.setdefault(y,len(nr))] for x,y in SP],int).reshape(-1,2),'namen':np.array([k['s']+'|'+k['k'] for k in g['KN']])}
        for v,sd in enumerate(VAR):
            G,X=g['bau'](sd); b=loese(X,g); NK=g['NK']; aus[f'own{v}']=G@b[2*NK:]; aus[f'a{v}']=b[:2*NK]; c=b[2*NK:]; gr=np.cumsum([0,len(g['MN']),3,len(g['AN']),g['N'],G.shape[1]-len(g['MN'])-3-len(g['AN'])-g['N']]); aus[f'teile{v}']=np.array([G[:,x:y]@c[x:y] for x,y in zip(gr[:-1],gr[1:])])
    finally: os.chdir(HIER); shutil.rmtree(Z0)
    np.savez_compressed(f'{ROLL}{T}.npz',**aus); print(T,SET,len(P),'Partien',flush=True)
def auswerten():
    import numpy as np
    sg=lambda x:1/(1+np.exp(-x)); D=[(os.path.basename(f)[:-4],np.load(f)) for f in sorted(glob.glob(ROLL+'*.npz'))]; D=[(t,z) for t,z in D if len(z['P'])>=300]; erg=[]
    for v,sd in enumerate(VAR):
        Y=[];X=[];LLn=0;tag=[]
        for t,z in D:
            P=z['P']; own=z[f'own{v}']; a=z[f'a{v}']; i,j=P[:,1].astype(int),P[:,2].astype(int); x=np.c_[a[0]*P[:,3]+own[i]-own[j],a[1]*P[:,4],P[:,5]]; Y.append(P[:,0]); X.append(x); p=np.clip(sg(x.sum(1)),1e-6,1-1e-6); y=P[:,0]; tag.append((t,len(y),float(-(y*np.log(p)+(1-y)*np.log(1-p)).mean())))
        y=np.concatenate(Y); x=np.concatenate(X); b=np.zeros(3)
        for _ in range(20): p=sg(x@b); I=(x*(p*(1-p))[:,None]).T@x; b=b+np.linalg.solve(I,x.T@(y-p))
        se=np.sqrt(np.diag(np.linalg.inv(I))); p=np.clip(sg(x.sum(1)),1e-6,1-1e-6); ll=float(-(y*np.log(p)+(1-y)*np.log(1-p)).mean())
        # je Stichtag und Deck: vorhergesagt gegen echt
        Q={}
        for (t,z),xx in zip(D,X):
            P=z['P']; pp=sg(xx.sum(1))
            for (yy,i,j),q in zip(P[:,:3],pp):
                for k,a,e in ((i,yy,q),(j,1-yy,1-q)): r=Q.setdefault((t,int(k)),[0,0.0,0.0,0.0]); r[0]+=1; r[1]+=a; r[2]+=e; r[3]+=q*(1-q)
        G=[q for q in Q.values() if q[0]>=100]; n=np.array([q[0] for q in G],float); w=np.array([q[1] for q in G])/n; e=np.array([q[2] for q in G])/n; va=np.array([q[3] for q in G])/n**2; mw,me=(n*w).sum()/n.sum(),(n*e).sum()/n.sum(); r=float((n*(w-mw)*(e-me)).sum()/math.sqrt((n*(w-mw)**2).sum()*(n*(e-me)**2).sum())); abw=float(100*(n*abs(w-e)).sum()/n.sum()); zuf=float(100*(n*np.sqrt(va)*math.sqrt(2/math.pi)).sum()/n.sum())
        erg.append(dict(sd=sd,ll=round(ll,5),steig=[[round(float(x),2),round(float(s),2)] for x,s in zip(b,se)],n=len(y),zellen=len(G),r=round(r,2),abw=round(abw,2),zufall=round(zuf,2),chi=round(float(((w-e)**2/va).mean()),2)))
        print({k:sd[k] for k in ('mon','arch','rest')},'Verlust',f'{ll:.5f}','| Steigung Deck, Duell, Können',erg[-1]['steig'],f'| {len(G)} Zellen r {r:.2f} Abweichung {abw:.2f} Zufall {zuf:.2f} Chi²/n {erg[-1]["chi"]}',flush=True)
        if v==0: erg[-1]['tage']=[(t,n,round(l,4)) for t,n,l in tag]
    json.dump(dict(tage=TAGE,stichtage=[t for t,_ in D],erg=erg),open(HIER+'rollend.json','w')); print(len(D),'Stichtage von',D[0][0],'bis',D[-1][0])
if __name__=='__main__':
    if sys.argv[1:2]==['teil']: teil(sys.argv[2])
    else:
        if sys.argv[1:2]!=['aus']:
            t=set()
            for f in ('alle.json','alle_alt.json'):
                for l in json.load(open(HIER+f))['L']: t.add((l[4],l[0]))
            je={}
            for d,s in t: je.setdefault(s,set()).add(d)
            stich=[]
            for s,d in je.items():
                d=sorted(d); erst,letzt=date.fromisoformat(d[0]),date.fromisoformat(d[-1]); x=erst+timedelta(days=4)
                while x<letzt: stich.append(str(x)); x+=timedelta(days=int(os.environ.get('SCHRITT','4')))
            for f in glob.glob(ROLL+'*.npz'): os.remove(f)
            stich=sorted(stich,reverse=True)[:int(os.environ.get('MAX','999'))]; print(len(stich),'Stichtage',flush=True); lauf=[]; W=int(os.environ.get('W','4'))
            for s in stich:
                while len([p for p in lauf if p.poll() is None])>=W:
                    import time; time.sleep(.3)
                lauf.append(subprocess.Popen([sys.executable,os.path.abspath(__file__),'teil',s]))
            for p in lauf: p.wait()
        auswerten()
