// Baut alle.json (Sets C1 und C2) aus den Rohdaten in st/ und pa/ sowie tournaments.json. Aufruf in data/ltcg: node export.js
const fs=require('fs'), D=__dirname+'/'; const {lade}=require('./daten.js'); const {key,energy}=require('./arch.js'); const {L,M,nt,miss}=lade();
fs.writeFileSync(D+'alle.json',JSON.stringify({L:L.map(l=>[l.s,key(l),l.name,l.q,l.d,l.np,l.pl,l.w,l.l,l.e,energy(l),l.t]),M}));
const z={}; for(const l of L) z[l.s]=(z[l.s]||0)+1; console.log(nt,'Turniere',L.length,'Listen',JSON.stringify(z),M.length,'Partien, unbekannte Karten',[...miss].slice(0,10));
