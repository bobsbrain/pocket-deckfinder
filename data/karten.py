"""Kartentexte zu Decks: python3 karten.py <json-Datei> <Kern> [...]  oder python3 karten.py q <nr> ..."""
import os; WURZEL=os.path.abspath(__file__).rsplit('/',2)[0]+'/'
import json,sys
C={c['q']:c for c in json.load(open(WURZEL+'app/cards.json'))}; T=json.load(open(WURZEL+'app/texts.json')); TY='PFWEYKDM*N'
def zeig(q):
    c=C[q]; tx=lambda i:T[i][1] if i is not None and i>=0 else ''
    if 'u' in c: return f"[{q}] {c.get('d') or c['n']} ({c['u']}): {tx(c.get('x'))}"
    return f"[{q}] {c.get('d') or c['n']} {c['h']}KP {TY[c['t']]} Ph{c['s']} Rückzug{c['r']} schwach{TY[c['w']] if c.get('w') is not None else '-'}"+(f" | FÄHIGKEIT {c['a'][1] or c['a'][0]}: {tx(c['a'][2])}" if c.get('a') else '')+''.join(f" | [{m[0]}] {m[2] or m[1]} {m[3]} {tx(m[4])}" for m in c['m'])
if __name__=='__main__':
    if sys.argv[1]=='q':
        for q in sys.argv[2:]: print(zeig(int(q)))
    else:
        G=json.load(open(sys.argv[1])); seen=set()
        for k in sys.argv[2:]:
            o=next(o for o in G if o['k'] in (k,'Kern: '+k)); print('##',k)
            for q in dict.fromkeys(o['q']):
                if q in seen: print('  (s.o.)',C[q].get('d') or C[q]['n']); continue
                seen.add(q); print('  ',o['q'].count(q),zeig(q))
