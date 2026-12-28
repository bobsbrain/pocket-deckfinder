"""Kartenpool für den Limitierten Kampf „Legende des Silbernen Meeres & Duale Fusion“ (1. bis 15. Januar 2027): Karten aus C2 und C1, aus den Promopacks C-Serie Vol. 1 (PROMO-C 2–9) und Vol. 2 (PROMO-C 14–23) und sieben ältere Trainerkarten.
   Ältere Karten, die in C1 oder C2 nur als seltene schillernde Fassung (S, SSR) nachgedruckt sind, zählen nicht mit: Ob der normale Druck erlaubt ist, steht in keiner Quelle.
   python3 pool.py  -> pool.json {q:[Kartennummern], c1:[Nummern, die schon im Limitierten Kampf zu C1 erlaubt waren]}"""
import json,os,re
HIER=os.path.dirname(os.path.abspath(__file__))+'/'; CA=json.load(open(HIER+'../../../app/cards.json'))
AUSNAHME={'Potion','X Speed','Hand Scope','Pokédex','Poké Ball','Red Card','Professor’s Research'}
def erlaubt(c,sets=('C1','C2'),promo=(*range(2,10),*range(14,24))):
    if c['n'] in AUSNAHME: return True
    for p in c['p']:
        t=p.split('-')
        if (t[0] in sets and t[2] not in ('S','SSR')) or (t[0]=='PROMO' and t[1]=='C' and int(t[2]) in promo): return True
    return False
if __name__=='__main__':
    q=[c['q'] for c in CA if erlaubt(c)]; q1=[c['q'] for c in CA if erlaubt(c,('C1',),range(2,10))]; json.dump(dict(q=q,c1=q1),open(HIER+'pool.json','w')); C={c['q']:c for c in CA}
    pk=[C[x] for x in q if x<1e7]; tr=[C[x] for x in q if x>=1e7]; print(len(q),'Karten,',len(pk),'Pokémon,',len(tr),'Trainer; C1 allein',len(q1)); print('Trainer:',', '.join(f"{c['d']} ({c['n']}, {c['u']})" for c in tr))
    alt=[c for c in pk+tr if c['n'] not in AUSNAHME and any(not p.startswith(('C1','C2','PROMO-C')) for p in c['p'])]; print('weggelassen, nur schillernd in C1/C2:',[c['d'] for c in CA if c['q'] not in q and any(p.startswith(('C1-','C2-')) for p in c['p'])]); print('auch in älteren Sets:',[(c['d'],c['p']) for c in alt])
    N={c['n'] for c in pk}; print('ohne Vorstufe im Pool:',[(c['d'],c['n'],c['f']) for c in pk if c.get('f') and c['f'] not in N])
    vor={c.get('f') for c in pk}; T='Pflanze Feuer Wasser Elektro Psycho Kampf Finsternis Metall Farblos Drache'.split()
    for t in range(10): print(T[t]+':',', '.join(f"{c['d'] or c['n']}{'' if c['s']==0 else ' (Phase %d)'%c['s']}" for c in pk if c['t']==t and c['n'] not in vor))
