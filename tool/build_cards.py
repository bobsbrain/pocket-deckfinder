# erzeugt cards.json (ein Datensatz je Zeile) und texts.json für die Seite
import os; WURZEL=os.path.abspath(__file__).rsplit('/',2)[0]+'/'
import json,sys
S=WURZEL+''; OUT=WURZEL+'app/'
db=json.load(open(S+'data/db.json')); D=json.load(open(S+'data/de_texts.json')); NM=json.load(open(S+'de/names.json'))
TY=['Grass','Fire','Water','Lightning','Psychic','Fighting','Darkness','Metal','Colorless','Dragon']; LT='GRWLPFDMCN'; TI={t:i for i,t in enumerate(TY)}
T=[];TX={}
def tx(t):
    if not t: return -1
    if t not in TX: TX[t]=len(T); T.append([t,D[t]])
    return TX[t]
out=[]
for e in db:
    r={'q':e['q'],'n':e['name'],'d':e['de'],'p':[f"{s}-{n}-{ra}" for s,n,ra in e['prints']],'l':e['rel']}
    if e['kind']=='P':
        r.update(t=TI[e['type']],s=e['stage'],h=e['hp'],r=e['retreat'])
        if e.get('sub2'): r['t2']=TI[e['sub2']]
        if e.get('from_'): r['f']=e['from_']
        if e.get('weak'): r['w']=TI[e['weak']]
        if e.get('pts',1)!=1: r['v']=e['pts']
        if e.get('tags'): r['g']=e['tags']
        if e.get('ability'): r['a']=[e['ability']['title'],NM.get(e['ability']['title'],''),tx(e['ability']['effect'])]
        r['m']=[[''.join(LT[TI[c]] for c in a['cost']),a['name'],NM.get(a['name'],'') if NM.get(a['name'])!=a['name'] else '',a['dmg'],tx(a['text'])] for a in e['attacks']]
    else: r['u']=e['sub']; r['x']=tx(e['text'])
    out.append(r)
w=lambda f,l: open(OUT+f,'w',encoding='utf8').write('[\n'+',\n'.join(json.dumps(x,ensure_ascii=False,separators=(',',':')) for x in l)+'\n]\n')
w('cards.json',out); w('texts.json',T)
sets=json.load(open(S+'data/sets.json')); L=[]
for g in sets.values():
    for s in g: L.append([s['code'],(s['name'].get('de') or s['name']['en']) if isinstance(s['name'],dict) else s['name'],s['name']['en'] if isinstance(s['name'],dict) else s['name'],s.get('releaseDate')])
w('sets.json',L); print(len(out),len(T),len(L)); print(L[-6:])
