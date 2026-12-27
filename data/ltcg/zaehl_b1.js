/* Zählt die Pokémon-Kombinationen („Kerne“) der älteren Turniere, die hol_b1.py geladen hat (Set B1 bis zum Start von B3).
   node zaehl_b1.js <Ordner mit den Rohdaten> -> kerne_b1.json {von,bis,turniere,listen,unvollstaendig,fehlen,k:{Kern:{Set:[Listen,Siege,Niederlagen,Unentschieden,Turniersiege,größter Turniersieg]}}}
   Turniersiege zählen ab 16 Teilnehmern, wie in tipp_real.py
   Kern = alle End-Pokémon einer Liste (ohne Vorstufen), englische Namen, mit | getrennt. Grundlage für „Noch nie gespielt“ in tool/build_v2.js und haeufig.py */
const fs=require('fs'), {ID,BY}=require('./daten.js'), Z=process.argv[2].replace(/\/$/,'')+'/';
const SETS=[['B2b','2026-03-26'],['B2a','2026-02-26'],['B2','2026-01-29'],['B1a','2025-12-17'],['B1','2025-10-30']], set=d=>(SETS.find(x=>d.slice(0,10)>=x[1])||[])[0];
const KN=new Map([...BY.values()].map(c=>[c.n,c])); const kern=q=>{ const N=new Map(q.map(x=>BY.get(x)).filter(c=>c&&!c.u).map(c=>[c.n,c])), pre=new Set(); for(const c of N.values()) for(let f=c.f;f&&!pre.has(f);f=(KN.get(f)||{}).f) pre.add(f); return [...N.keys()].filter(n=>!pre.has(n)).sort().join('|'); };
const T=JSON.parse(fs.readFileSync(Z+'turniere.json')).filter(t=>t.format===null&&t.players>=8), K={}, unbek=new Map(); let da=0, fehlen=0, listen=0, ohne=0, falsch=0, von='9', bis='0', mitListe=0;
/* Turniere vor dem ersten B3-Eintrag in alle_alt.json zählen hier, alle späteren stehen schon dort */
const schon=new Set(['alle_alt.json','alle.json'].flatMap(f=>JSON.parse(fs.readFileSync(__dirname+'/'+f)).L.map(l=>l[11])));
for(const t of T){ if(schon.has(t.id)) continue; const f=Z+t.id+'.json'; if(!fs.existsSync(f)){ fehlen++; continue; } da++; const s=set(t.date); if(t.date.slice(0,10)<von) von=t.date.slice(0,10); if(t.date.slice(0,10)>bis) bis=t.date.slice(0,10); let hier=0;
 for(const p of JSON.parse(fs.readFileSync(f))){ const dl=p.decklist; if(!dl||!Array.isArray(dl.pokemon)){ ohne++; continue; } const q=[]; let ok=1; for(const c of [...dl.pokemon,...(dl.trainer||[])]){ const x=ID.get(c.set+'|'+(+c.number)); if(x===undefined){ unbek.set(c.set+'|'+c.number,(unbek.get(c.set+'|'+c.number)||0)+1); ok=0; break; } for(let i=0;i<Math.min(20,+c.count||0);i++) q.push(x); }
  if(!ok||q.length!==20){ falsch++; continue; } listen++; hier=1; const k=kern(q), r=p.record||{}, z=((K[k]=K[k]||{})[s]=K[k][s]||[0,0,0,0,0,0]); z[0]++; z[1]+=+r.wins||0; z[2]+=+r.losses||0; z[3]+=+r.ties||0; if(p.placing===1&&t.players>=16){ z[4]++; z[5]=Math.max(z[5],t.players); } }
 mitListe+=hier; }
fs.writeFileSync(__dirname+'/kerne_b1.json','{"von":"'+von+'","bis":"'+bis+'","turniere":'+mitListe+',"listen":'+listen+',"unvollstaendig":'+falsch+',"fehlen":'+fehlen+',"k":{\n'+Object.keys(K).sort().map(k=>JSON.stringify(k)+':'+JSON.stringify(K[k])).join(',\n')+'\n}}\n');
console.log(`${da} Turniere von ${von} bis ${bis} (${mitListe} mit Listen, ${fehlen} fehlen noch), ${listen} vollständige Listen, ${ohne} ohne Liste, ${falsch} unvollständig, ${Object.keys(K).length} Kerne`,'unbekannte Karten',[...unbek].slice(0,8));
