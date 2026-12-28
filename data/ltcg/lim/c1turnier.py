"""Turnier „PMPT #51 - Dual Fusion only“ (14. November 2026, 303 Leute, nur Karten aus C1 und sieben ältere Trainerkarten) als Prüfstein für das eingeschränkte Format.
   python3 c1turnier.py <Ordner mit den Rohdaten>   liest <id>_standings.json und <id>_pairings.json (Limitless-Schnittstelle), schreibt c1.json
   c1.json: L = [Spieler, Kern (End-Pokémon), 20 Karten, Energien, Platz, Siege, Niederlagen, Unentschieden], M = [Liste A, Liste B, Ergebnis eines einzelnen Spiels, Match-Nummer]"""
import json,os,sys
HIER=os.path.dirname(os.path.abspath(__file__))+'/'; WU=HIER+'../../../'; ID='6af1f933c931f53978d97345'; EN=['Grass','Fire','Water','Lightning','Psychic','Fighting','Darkness','Metal']
CA=json.load(open(WU+'app/cards.json')); C={c['q']:c for c in CA}; D={}
for c in CA:
    for x in c['p']:
        t=x.split('-'); D[('P-'+t[1],t[2]) if t[0]=='PROMO' else (t[0],t[1])]=c
VOR={}
for c in CA:
    if c.get('f'): VOR.setdefault(c['n'],set()).add(c['f'])
def kern(q):
    m={C[x]['n'] for x in q if x<1e7}; weg=set(); offen=list(m)
    while offen:
        for f in VOR.get(offen.pop(),()):
            if f not in weg: weg.add(f); offen.append(f)
    return ' + '.join(sorted(m-weg))
if __name__=='__main__':
    R=sys.argv[1].rstrip('/')+'/'+ID; s=json.load(open(R+'_standings.json')); p=json.load(open(R+'_pairings.json')); L=[]; ix={}
    for x in s:
        d=x.get('decklist') or {}; q=[]
        for g in ('pokemon','trainer'):
            for c in d.get(g,[]): q+=[D[(c['set'],c['number'])]['q']]*c['count']
        r=x['record']; ix[x['player']]=len(L); L.append([x['player'],kern(q),q,[EN.index(e) for e in d.get('energy',[]) if e in EN],x.get('placing'),r['wins'],r['losses'],r['ties']])
    M=[]
    for n,g in enumerate(p):
        a,b=g.get('player1'),g.get('player2')
        if a not in ix or b not in ix: continue
        for z in (g.get('games') or {}).values():
            w=z.get('winner')
            if w in (a,b): M.append([ix[a],ix[b],1 if w==a else 0,n])
    json.dump(dict(turnier='PMPT #51 - Dual Fusion only',datum='2026-11-14',leute=len(L),L=L,M=M),open(HIER+'c1.json','w'),ensure_ascii=False); print(len(L),'Listen',len(M),'einzelne Spiele aus',len({m[3] for m in M}),'Matches')
