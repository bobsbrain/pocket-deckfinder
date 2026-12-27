const Q=require('../app/qr.js');const {DECKS,E}=require('../sim/lib.js');const fs=require('fs'); const sub=q=>E.BYQ.get(q).sub; let same=0;
for(const k in DECKS){ const src=DECKS[k][0],d=Q.decodeDeck(src); const re=d.energy.length?Q.encodeDeck(d.pokemon.concat(d.trainers),d.energy,sub):Q.encodeDeck(d.pokemon.concat(d.trainers),[]); console.log(k.padEnd(28),re===src?'identisch':'ABWEICHUNG'); same+=re===src; }
console.log(same+'/9 Byte für Byte identisch');
const m=[]; for(const k in DECKS) for(const l of ['L','M','Q','H']){ const x=Q.encode(DECKS[k][0],l); m.push({t:DECKS[k][0],l,v:x.version,mask:x.mask,m:x.modules.map(r=>Array.from(r).join(''))}); } fs.writeFileSync('../data/mats2.json',JSON.stringify(m));
