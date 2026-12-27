/* Rechenarbeiter: spielt Partien im Hintergrund, damit die Seite bedienbar bleibt. */
importScripts('engine.js','trainers.js','play.js','cards.js','film.js');
const E=PEngine; PTrainers(E); PPlay(E); PFilm(E);
let SP=null; /* laufende eigene Partie */
const CFG={beam:14,depth:10,smp:2,maxN:1000,ef:7,nch:1,mz:3}; let F=[];
const mk=d=>({cards:d.cards,ez:d.ez,list:E.mkList(d.cards)});
onmessage=ev=>{ const m=ev.data;
  if(m.init){ E.loadCards(PCards.toEngine(m.init.cards,m.init.texts)); E.LW=E.entpacken(m.init.weights); postMessage({ready:1}); return; }
  if(m.field){ F=m.field.map(mk); return; }
  if(m.sp) try{ const x=m.sp; if(x.d) SP=E.spiel(mk(x.d[0]),mk(x.d[1]),x.first,{...CFG,ds:4},x.seed); return postMessage({id:m.id,r:x.tipp?SP.tipp():x.auswerten?SP.auswerten(x.auswerten):x.tu===undefined?SP.neu(x.ant):SP.tu(x.tu,x.ant)}); }catch(e){ return postMessage({id:m.id,err:String(e&&e.message||e)}); }
  if(m.film){ E.setSeed(m.seed); postMessage({id:m.id,r:E.film(mk(m.film[0]),mk(m.film[1]),m.first,{...CFG,ds:4})}); return; }
  E.setSeed(m.seed); const G=m.ds?{...CFG,ds:m.ds}:CFG, out=[]; let last='',D=null;
  for(const [cards,ez,o] of m.rows){ const k=cards.join(); if(k!==last){ D=mk({cards,ez}); last=k; } const s=E.game(D,F[o],E.ri(2),G,G); out.push(s.win===0?1:s.win<0?0.5:0); }
  postMessage({id:m.id,r:out});
};
