/* Kartendaten laden und für Oberfläche (deutsch) und Simulator (englische Regeltexte) aufbereiten. */
(function(root){
'use strict';
const TYPES=['Grass','Fire','Water','Lightning','Psychic','Fighting','Darkness','Metal','Colorless','Dragon'], LT='GRWLPFDMCN';
/* Datensatz -> Format, das engine.js erwartet */
function toEngine(cards,texts){
  const t=i=>i<0?null:texts[i][0];
  return cards.map(c=>c.u?{q:c.q,name:c.n,kind:'T',sub:c.u,text:t(c.x)}:{q:c.q,name:c.n,kind:'P',type:TYPES[c.t],sub2:c.t2===undefined?null:TYPES[c.t2],stage:c.s,hp:c.h,from_:c.f||null,weak:c.w===undefined?null:TYPES[c.w],retreat:c.r,tags:c.g||null,ability:c.a?{title:c.a[0],effect:t(c.a[2])}:null,attacks:c.m.map(m=>({cost:[...m[0]].map(x=>TYPES[LT.indexOf(x)]),name:m[1],dmg:m[3],text:t(m[4])}))});
}
const api={TYPES,LT,toEngine};
if(typeof module!=='undefined'&&module.exports) module.exports=api; else root.PCards=api;
})(typeof globalThis!=='undefined'?globalThis:this);
