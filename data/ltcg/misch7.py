"""Zwei Simulatorläufe (verschiedene KIs) zu gleichen Teilen mischen: python3 misch7.py a.json b.json aus.json"""
import json,sys
A,B=(json.load(open(f)) for f in sys.argv[1:3]); O={}
for k,a in A.items():
    b=B.get(k)
    if not b: O[k]=a; continue
    by={}
    for f,(w,n) in a['by'].items():
        w2,n2=b['by'][f]; m=n+n2; by[f]=[(w/n+w2/n2)/2*m,m]
    O[k]=dict(a,by=by,z={x:a['z'][x]+b['z'][x] for x in a['z']},zwei=1)
json.dump(O,open(sys.argv[3],'w')); print(len(O),'Listen,',sum(1 for o in O.values() if o.get('zwei')),'mit beiden KIs')
