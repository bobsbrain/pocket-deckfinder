/* Stimmt die angezeigte Siegchance? node chancetest.js <Partien> <Startzahl> ; schreibt [Zug, Chance, Ergebnis] */
const WURZEL=require('path').resolve(__dirname,'..')+'/';
const fs=require('fs'), D=WURZEL+'app/'; const E=require(D+'engine.js'); require(D+'trainers.js')(E); require(D+'play.js')(E); require(D+'film.js')(E); const PC=require(D+'cards.js'); const J=f=>JSON.parse(fs.readFileSync(D+f)); const C=J('cards.json'),T=J('texts.json'),DK=J('decks.json');
E.loadCards(PC.toEngine(C,T)); E.LW=E.entpacken(J('weights.json')); const mk=d=>{ const c=d.q.map(q=>E.BYQ.get(q).i); return {cards:c,ez:d.ez,list:E.mkList(c)}; }; const N=+process.argv[2], sd=+process.argv[3], G={beam:14,depth:10,smp:2,maxN:1000,ef:7,nch:1,mz:3,ds:4}; const R=[];
for(let g=0;g<N;g++){ const a=DK[(g*7+sd)%DK.length], b=DK[(g*13+5*sd)%DK.length]; E.setSeed(sd*1000+g*37); const F=E.film(mk(a),mk(b),g&1,G); if(F.sieger<0) continue; for(const z of F.z) if(z.v!==undefined) R.push([z.t,+z.v.toFixed(4),F.sieger===0?1:0,z.p]); }
fs.writeFileSync(process.argv[4],JSON.stringify(R)); console.log(R.length);
