const WURZEL=require('path').resolve(__dirname,'..')+'/';
const Q=require('../app/qr.js');const {DECKS}=require('../sim/lib.js');const fs=require('fs');
// 1) Rundlauf auf den neun echten Codes
let ok=0; const names=Object.keys(DECKS); const out=[];
for(const k of names){ const src=DECKS[k][0]; const d=Q.decodeDeck(src); const re=Q.encodeDeck(d.trainers.concat(d.pokemon),d.energy); const d2=Q.decodeDeck(re); const s=a=>a.slice().sort((x,y)=>x-y).join(); const same=s(d.trainers)===s(d2.trainers)&&s(d.pokemon)===s(d2.pokemon)&&d.energy.join()===d2.energy.join(); console.log(k.padEnd(28),same?'Inhalt gleich':'FEHLER',re===src?'| Byte für Byte identisch':'| andere Reihenfolge der Trainer'); if(same) ok++; out.push({k,re,src}); }
console.log(ok+'/'+names.length);
// 2) Matrizen für alle EC-Stufen als JSON zum Gegenlesen mit einem fremden Decoder
const mats=[]; for(const o of out) for(const l of ['L','M','Q','H']){ const m=Q.encode(o.re,l); mats.push({k:o.k,l,t:o.re,v:m.version,m:m.modules.map(r=>Array.from(r))}); }
for(let n=1;n<=300;n+=13) for(const l of ['L','M','Q','H']){ const t=Array.from({length:n},(_,i)=>'ABCxyz0189+/='[(i*7+n)%13]).join(''); const m=Q.encode(t,l); mats.push({k:'len'+n,l,t,v:m.version,m:m.modules.map(r=>Array.from(r))}); }
fs.writeFileSync(WURZEL+'data/mats.json',JSON.stringify(mats));
