# Lädt Standings und Paarungen der Standard-Turniere, höchstens 50 Abfragen in 5 Minuten (Grenze der Schnittstelle)
import json,os,time,subprocess,re,sys
A=json.load(open('tournaments.json'))
def per(d): return 'C2' if d>='2026-12-16' else 'C1' if d>='2026-10-29' else 'alt'
L=[a for a in A if a['format'] is None]
c2=sorted([a for a in L if per(a['date'])=='C2' and a['players']>=8],key=lambda a:-a['players']); c1=sorted([a for a in L if per(a['date'])=='C1' and a['players']>=32],key=lambda a:-a['players'])
Q=[(k,a) for a in c2+c1 for k in ('standings','pairings')]; print(len(c2),len(c1),len(Q),flush=True)
def get(url,out):
    r=subprocess.run(['curl','-sS','-m','60','-D','kopf.txt','-o',out+'.tmp','-w','%{http_code}',url],capture_output=True,text=True); h=open('kopf.txt').read().lower()
    m=re.search(r'r=(\d+); t=(\d+)',h); return r.stdout,(int(m[1]),int(m[2])) if m else (1,60)
for n,(k,a) in enumerate(Q):
    out=('st/' if k=='standings' else 'pa/')+a['id']+'.json'
    if os.path.exists(out): continue
    for v in range(6):
        code,(rest,t)=get(f"https://play.limitlesstcg.com/api/tournaments/{a['id']}/{k}",out)
        if code=='200':
            try: json.load(open(out+'.tmp')); os.rename(out+'.tmp',out); break
            except Exception as e: print('kein JSON',out,e,flush=True)
        print('Antwort',code,out,'warte',flush=True); time.sleep(max(20,t+2) if code=='429' else 15)
    if n%20==0: print(n,'von',len(Q),per(a['date']),a['players'],rest,t,flush=True)
    time.sleep(t+1 if rest<=1 else 6.2) # festes Tempo: der Zähler des Servers gilt je Adresse, und die kann wechseln
print('fertig',flush=True)
