# neue.json: erwartete Gegner mit neuen Karten, beste abgestimmte Liste je Kern (limlisten.js). python3 neue_bau.py <listen.json> [weitere]
import json,sys,os
R=os.path.abspath(__file__).rsplit('/data/',1)[0]+'/'; nz=lambda s:s.replace('’',"'"); L={}
for f in sys.argv[1:]:
    for x in json.load(open(f)): L[x['name']]=x
G={'Kingdra + Piplup ex':13,'Lugia ex + Mega Starmie ex + Piplup ex':9,'Fuecoco ex + Mega Delphox ex':6,'Kingambit + Liepard':6,'Mega Victreebel ex':3,'Mega Greninja ex + Mega Starmie ex + Piplup ex':13,'Lapras + Mega Greninja ex + Piplup ex':5,'Mega Greninja ex + Lapras + Piplup ex':5,'Blastoise + Mega Starmie ex + Piplup ex':6,
   'Mega Mewtwo X ex + Mega Mewtwo Y ex + Mew ex + Polteageist':6,'Blastoise + Mega Mewtwo X ex + Mega Mewtwo Y ex + Mew ex':3,'Mega Skarmory ex + Pidgeot + Zangoose':4,'Mega Eelektross ex + Snorlax + Zeraora':4,'Mega Eelektross ex + Pidgeot + Pikachu ex':3}
C={c['q']:c for c in json.load(open(R+'app/cards.json'))}; out=[]
for n,x in L.items():
    if n not in G: continue
    b=x['best'][0]; ns={C[q]['n'] for q in b['q'] if not C[q].get('u')}; end=sorted(nz(m) for m in ns if not any(C[q].get('f')==m for q in b['q'])); out.append(dict(k=' + '.join(end),q=b['q'],ez=x['ez'],w=G[n])); print(f"{100*b['wr']:.1f}",out[-1]['k'],G[n],', '.join(f"{b['q'].count(q)} {C[q]['d']}" for q in dict.fromkeys(b['q'])))
assert len({o['k'] for o in out})==len(out); json.dump(out,open(R+'data/ltcg/lim/neue.json','w'),ensure_ascii=False)
