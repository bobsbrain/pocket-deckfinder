"""Prüft, ob jede Karte, die in den Spieltipps eines Decks genannt wird, auch in seiner Liste steckt (eigene Karten; Gegnernamen werden gemeldet und von Hand beurteilt).
Auch die Decks für den Limitierten Kampf (app/limit.json, andere Datei mit LJ=...).
Dazu: Empfiehlt ein Tipp ein Pokémon für den Start, das im Startvergleich (d.sa) deutlich schlechter abschneidet?"""
import os; WURZEL=os.path.abspath(__file__).rsplit('/',2)[0]+'/'
import json,re
C={c['q']:c for c in json.load(open(WURZEL+'app/cards.json'))}; D=json.load(open(WURZEL+'app/decks.json')); LJ=os.environ.get('LJ',WURZEL+'app/limit.json'); D+=json.load(open(LJ))['d'] if os.path.exists(LJ) else []; N=sorted({c['d'] for c in C.values() if c.get('d')},key=len,reverse=True)
AL={'Pokéball':'Pokéball'}
for d in D:
    if d['group'] not in ('top','nie','selten','tipp','limit'): continue
    t=' '.join([d.get('why') or '',d.get('line') or '']+(d.get('play') or [])); own={C[q]['d'] for q in d['q']}; rest=t; miss=[]
    for n in N:
        if len(n)<4: continue
        if re.search(r'(?<![\wäöüß-])'+re.escape(n)+r'(?![\wäöüß-])',rest):
            rest=rest.replace(n,' ')
            if n not in own and not any(n in o or o.replace(' ex','')==n or o.replace('Mega ','').replace(' ex','')==n for o in own): miss.append(n)
    print(('?? ' if miss else 'ok ')+d['name']+(' (Limitierter Kampf)' if d['group']=='limit' else ''),miss or '')
print('\nTipps zum Start gegen den Startvergleich (Siege weniger je 100 Partien, als Erster/als Zweiter):')
for d in D:
    sa=d.get('sa')
    if not sa: continue
    for t in d.get('play') or []:
        s=re.split(r'[.:]',t)[0]; m=re.search(r'\bvorn\b|beste Start',s)
        if not m or re.search(r'Beschädigte|holt|holen|holst|sobald|wenn du einen|Danach|danach|später|Schick|Bring|bring',s): continue
        v=s[:m.start()].split(', ')[-1] if ', ' in s[:m.start()] and ' oder ' not in s[:m.start()] else s[:m.start()]
        for q,a,b in sorted(sa,key=lambda x:-len(C[x[0]]['d'])):
            n=C[q]['d']
            if n in v or (n.endswith(' ex') and n[:-3] in v):
                v=v.replace(n,' ')
                if max(a,b)>=8: print(('?? ' if min(a,b)>=5 else '-- ')+d['id'],'|',n,f'{a}/{b}','| besser:',', '.join(C[x[0]]['d'] for x in sa if max(x[1],x[2])<5),'|',s)
