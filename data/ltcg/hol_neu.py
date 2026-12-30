"""Lädt alle Standard-Turniere nach, die in tournaments.json noch fehlen: Ranglisten nach st/, Paarungen nach pa/. Festes Tempo, höchstens 50 Abfragen in 5 Minuten (Grenze der Schnittstelle).
   python3 hol_neu.py   danach erneuern.sh. Nie zusammen mit hol.py oder hol_b1.py laufen lassen, die Grenze gilt für alle zusammen."""
import json,os,subprocess,time
os.chdir(os.path.dirname(os.path.abspath(__file__))); B='https://play.limitlesstcg.com/api/tournaments'; T=json.load(open('tournaments.json')); da={t['id'] for t in T}; os.makedirs('st',exist_ok=True); os.makedirs('pa',exist_ok=True)
def get(url):
    for v in range(5):
        r=subprocess.run(['curl','-sS','-m','60','-w','\n%{http_code}',url],capture_output=True,text=True); time.sleep(6.2); k,c=(r.stdout.rsplit('\n',1)+[''])[:2]
        if c=='200':
            try: return json.loads(k)
            except ValueError: pass
        print('Antwort',c,url,'warte',flush=True); time.sleep(30)
    raise SystemExit('nicht ladbar: '+url)
neu=[]; s=1
while True:
    L=get(f'{B}?game=POCKET&limit=100&page={s}'); x=[t for t in L if t['id'] not in da]; neu+=x
    if len(x)<len(L) or not L: break # ab hier ist alles bekannt
    s+=1
# Lücken schließen: bekannte Turniere der beiden jüngsten Sets, deren Rohdaten im Archiv fehlen (älteres Set wie in hol.py erst ab 32 Spielern)
S2=json.load(open('../set_config.json'))['sets'][:2]; offen=lambda t: t['format'] is None and t['date'][:10]>=S2[1]['start'] and t['players']>=(8 if t['date'][:10]>=S2[0]['start'] else 32) and not all(os.path.exists(f"{o}/{t['id']}.json") for o in ('st','pa')); luecke=[t for t in T if offen(t)]
print(len(neu),'neue Turniere,',len(luecke),'mit fehlenden Rohdaten',flush=True)
for t in neu+luecke:
    print(t['date'][:16],t['players'],t['format'] or 'Standard',t['name'][:60],flush=True)
    if t['format'] is not None or t['players']<8: continue
    for k,o in (('standings','st'),('pairings','pa')):
        f=f"{o}/{t['id']}.json"
        if os.path.exists(f): continue
        x=get(f"{B}/{t['id']}/{k}"); json.dump(x,open(f+'.tmp','w')); os.rename(f+'.tmp',f)
json.dump(sorted(T+neu,key=lambda t:t['date'],reverse=True),open('tournaments.json','w')); print('tournaments.json:',len(T)+len(neu),'Turniere')
