// Wirkungstest für besondere C2-Karten: baut Stellungen von Hand und prüft das Ergebnis eines Angriffs
const {E}=require('./lib.js'); const {CARDS,TY}=E; const B=q=>E.BYQ.get(q).i; const EN=n=>n; let ok=0,bad=0; const t=(n,c,x)=>{ if(c) ok++; else { bad++; console.log('FEHLER',n,x===undefined?'':JSON.stringify(x)); } };
const dc=Array(20).fill(B(10)); const deck={cards:dc,ez:[0],list:E.mkList(dc)}; const X={beam:3,depth:6,maxN:60,lw:null};
function st(me,op){ E.setSeed(5); const s=E.newGame(deck,deck,0,X,X); s.turn=6; s.cur=0; const put=(p,L)=>{ s.p[p].m=[null,null,null,null]; L.forEach((x,k)=>{ if(!x) return; const m=E.mkMon(B(x.q),1); if(x.e) for(const [ty,n] of x.e) m.e+=n*E.eOneT(ty); if(x.d) m.d=x.d; s.p[p].m[k]=m; }); s.p[p].hand=(L.hand||[]).map(B); }; put(0,me); put(1,op); return s; }
E.eOneT=ty=>E.eOne(ty);
module.exports={E,B,st,t,res:()=>[ok,bad]};
