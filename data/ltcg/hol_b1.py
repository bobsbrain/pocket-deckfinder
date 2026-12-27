"""Lädt die Ranglisten (mit Decklisten) aller Standard-Turniere von Oktober 2025 bis Ende April 2026, höchstens 50 Abfragen in 5 Minuten (Grenze der Schnittstelle).
   python3 hol_b1.py <Ordner für die Rohdaten>   Grundlage für haeufig.py: „Noch nie gespielt“ soll für die ganze Zeit seit Set B1 gelten, nicht erst ab B3"""
import json,os,re,subprocess,sys,time
Z=sys.argv[1].rstrip('/')+'/'; os.makedirs(Z,exist_ok=True); VON,BIS='2025-10-30','2026-04-30T18'; B='https://play.limitlesstcg.com/api/tournaments'
TAKT=6.2; letzte=[0.0]
def get(url,out):
    "höchstens 50 Abfragen in 5 Minuten: festes Tempo, denn der Zähler des Servers gilt je Adresse, und die kann wechseln"
    time.sleep(max(0,letzte[0]+TAKT-time.time())); letzte[0]=time.time()
    r=subprocess.run(['curl','-sS','-m','90','-D',Z+'kopf.txt','-o',out+'.tmp','-w','%{http_code}',url],capture_output=True,text=True); h=open(Z+'kopf.txt').read().lower() if os.path.exists(Z+'kopf.txt') else ''
    m=re.search(r'r=(\d+); t=(\d+)',h); return r.stdout,(int(m[1]),int(m[2])) if m else (1,60)
def hol(url,out):
    "True, sobald die Datei vollständig da ist"
    if os.path.exists(out): return True
    for v in range(6):
        code,(rest,t)=get(url,out)
        if code=='200':
            try: json.load(open(out+'.tmp')); os.rename(out+'.tmp',out); time.sleep(t+1 if rest<=1 else 0); return True
            except Exception as e: print('kein JSON',out,e,flush=True)
        print('Antwort',code,out,'warte',flush=True); time.sleep(max(20,t+2) if code=='429' else 15)
    return False
T={}; s=1
while True:
    f=f'{Z}seite_{s}.json'
    if not hol(f'{B}?game=POCKET&limit=400&page={s}',f): sys.exit('Turnierliste nicht ladbar')
    L=json.load(open(f)); print('Seite',s,len(L),L[0]['date'] if L else None,L[-1]['date'] if L else None,flush=True)
    for a in L: T[a['id']]=a
    if not L or L[-1]['date'][:10]<VON: break
    s+=1
A=sorted([a for a in T.values() if VON<=a['date'][:10] and a['date']<BIS],key=lambda a:-a['players']); json.dump(A,open(Z+'turniere.json','w')); S=[a for a in A if a['format'] is None and a['players']>=8]
print('Turniere',len(A),'davon Standard ab 8 Leuten',len(S),'Teilnahmen',sum(a['players'] for a in S),flush=True); fehlt=0
for n,a in enumerate(S):
    if not hol(f"{B}/{a['id']}/standings",f"{Z}{a['id']}.json"): fehlt+=1
    if n%25==0: print(n,'von',len(S),a['date'][:10],a['players'],time.strftime('%H:%M:%S',time.gmtime()),flush=True)
print('fertig, nicht geladen:',fehlt,flush=True)
