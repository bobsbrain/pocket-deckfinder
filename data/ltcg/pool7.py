"""Alle Simulatorläufe derselben Liste zusammenlegen: python3 pool7.py aus.json v5d1.json[,v5d2.json,...] [v5b1.json,...]
   gleiche KI: Partien addieren ; zweite KI (falls vorhanden) zu gleichen Teilen mischen (wie misch7.py)"""
import json,sys
def addiere(fs):
    O={}
    for f in fs:
        for k,a in json.load(open(f)).items():
            if k not in O: O[k]=dict(a,by={x:list(y) for x,y in a['by'].items()},z=dict(a['z'])); continue
            o=O[k]
            for x,(w,n) in a['by'].items():
                if x in o['by']: o['by'][x][0]+=w; o['by'][x][1]+=n
                else: o['by'][x]=[w,n]
            for x in a['z']: o['z'][x]=o['z'].get(x,0)+a['z'][x]
    return O
A=addiere(sys.argv[2].split(',')); B=addiere(sys.argv[3].split(',')) if len(sys.argv)>3 and sys.argv[3] else {}; n2=0
for k,a in A.items():
    b=B.get(k)
    if not b: continue
    n2+=1; by={}
    for f,(w,n) in a['by'].items():
        if f in b['by']: w2,m2=b['by'][f]; m=n+m2; by[f]=[(w/n+w2/m2)/2*m,m]
        else: by[f]=[w,n]
    a['by']=by; a['z']={x:a['z'][x]+b['z'].get(x,0) for x in a['z']}; a['zwei']=1
json.dump(A,open(sys.argv[1],'w')); print(len(A),'Listen,',n2,'mit beiden KIs')
