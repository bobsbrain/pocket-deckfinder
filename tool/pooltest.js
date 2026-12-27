/* Prüft, welche Trainerkarten der Finder einem Deck anbietet: node pooltest.js
   1. Keine Liste im Tool verliert durch die Regel eine Karte, die sie selbst spielt.
   2. Karten, die an einen Energietyp gebunden sind, kommen nur in Decks, die damit etwas anfangen können. */
const WURZEL=require('path').resolve(__dirname,'..')+'/';
const fs=require('fs'), D=WURZEL+'app/', E=require(D+'engine.js'); require(D+'trainers.js')(E); require(D+'play.js')(E);
const cards=JSON.parse(fs.readFileSync(D+'cards.json')), texts=JSON.parse(fs.readFileSync(D+'texts.json')); const PC=require(D+'cards.js'); E.loadCards((PC.toEngine||PC.PCards?.toEngine||global.PCards.toEngine)(cards,texts));
const F=require(D+'finder.js')(E), A=E.CARDS, I=q=>E.BYQ.get(q).i, BY=new Map(cards.map(c=>[c.q,c])), er=[]; let n=0;
const pool=(q,ez)=>new Set(F.trainerPool(q.map(I),ez).map(i=>A[i].name));
/* 1. Decks im Tool */
for(const d of JSON.parse(fs.readFileSync(D+'decks.json'))){ if(d.q.length!==20) continue; const m=d.q.filter(q=>A[I(q)].P||A[I(q)].fossil), alt=pool(m), neu=pool(m,d.ez); n++;
  for(const q of new Set(d.q)) if(!m.includes(q)&&alt.has(A[I(q)].name)&&!neu.has(A[I(q)].name)) er.push(`${d.name}: ${BY.get(q).d||BY.get(q).n} steht in der Liste, wird aber nicht mehr angeboten`); }
/* 2. Einzelfälle: [Beschreibung, Pokémon, Energie, muss dabei sein, darf nicht dabei sein] */
const nam=q=>BY.get(q).n, T=[
  ['Mega Lucario mit einem einzelnen Darkrai',[17460,10740,9580,16440],[5],[nam(10001140),nam(10001220)],[nam(10001520)]],
  ['Mega Absol mit Hoopa',[12330,20640],[6],[nam(10001520)],[nam(10001580)]],
  ['Suicune mit Baojian',[10400,15460],[2],[nam(10001580)],[nam(10001520),nam(10000910)]],
  ['Mega Voltenso mit Elezard',[16320,16010,20220,13330],[3],[nam(10001010),nam(10001030),nam(10001440),nam(10001140)],[nam(10001520),nam(10000480)]],
  ['Entei allein',[10210],[1],[nam(10000910),nam(10001700)],[nam(10001140),nam(10001440),nam(10000480)]]
];
for(const [was,m,ez,ja,nein] of T){ n++; const p=pool(m,ez), vor=[...new Set(m)].filter(q=>BY.get(q)==null); if(vor.length){ er.push(`${was}: Karte ${vor} fehlt`); continue; } const norm=x=>x.replace(/’/g,"'"), P=new Set([...p].map(norm));
  for(const x of ja) if(!P.has(norm(x))) er.push(`${was}: ${x} fehlt im Angebot`); for(const x of nein) if(P.has(norm(x))) er.push(`${was}: ${x} dürfte nicht angeboten werden`); }
console.log(er.length?`${er.length} auffällig von ${n}:\n`+er.join('\n'):`${n} Fälle geprüft, alle in Ordnung`); process.exit(er.length?1:0);
