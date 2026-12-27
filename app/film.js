/* Partien zum Ansehen und Selbstspielen.
   E.film   spielt eine Partie KI gegen KI und schreibt jeden Zug mit.
   E.spiel  dein Deck gegen die KI: nennt die erlaubten Aktionen, führt die gewählte aus und spielt danach den Zug des Gegners.
   Karten stehen als Nummern (q) im Ergebnis, Spieler 0 ist das gezeigte Deck. Der Mitschnitt ändert am Spielablauf nichts. */
(function(root){
'use strict';
function install(E){
const {CARDS,eCnt,maxHP,clone}=E, A=E.A, Q=i=>CARDS[i].q, KOST={[A.CANDY]:2,[A.EVO]:1,[A.TOOL]:1,[A.TR]:1,[A.STAD]:1,[A.BENCH]:1};
const en=e=>[0,1,2,3,4,5,6,7].map(t=>eCnt(e,t)), weg=(L,M)=>{ const r=L.slice(); for(const x of M){ const i=r.indexOf(x); if(i>=0) r.splice(i,1); } return r; };
/* Spielfeld zum Zeichnen: [vorn, Bank 1, Bank 2, Bank 3] je Spieler */
const bild=(s,id)=>({f:s.p.map((x,p)=>x.m.map(m=>m&&{i:id(m),q:Q(m.c),h:Math.max(0,maxHP(s,p,m)-m.d),v:maxHP(s,p,m),e:en(m.e),w:[m.t,m.t2].filter(Boolean).map(t=>Q(t-1)),z:m.st})),pk:s.p.map(x=>x.pts),hz:s.p.map(x=>x.hand.length),dz:s.p.map(x=>x.deck.length),st:s.stad?Q(s.stad-1):0,hand:s.p[0].hand.filter(c=>c>=0).map(Q)});
/* Zustand zum Vergleichen: dasselbe Pokémon bleibt im Simulator dasselbe Objekt, auch nach Entwicklung und Platztausch */
const foto=s=>({m:s.p.map((x,p)=>x.m.map(m=>m&&{r:m,q:Q(m.c),d:m.d,e:en(m.e),z:m.st})),pk:s.p.map(x=>x.pts),hz:s.p.map(x=>x.hand.length),h:s.p[0].hand.slice()});
/* Was hat sich geändert? [Art, Spieler, Karte, ...]: s Schaden, h Heilung, e Energie, z Zustand, ko besiegt, weg vom Feld, neu auf der Bank, vorn neu in der Aktiven Position */
function diff(a,b){ const w=[]; for(let p=0;p<2;p++){ const alt=a.m[p].filter(Boolean), neu=b.m[p].filter(Boolean), N=new Map(neu.map(x=>[x.r,x])), W=new Set(alt.map(x=>x.r)); let ko=b.pk[1-p]-a.pk[1-p];
    for(const x of alt){ const y=N.get(x.r); if(!y){ w.push([ko>0?'ko':'weg',p,x.q]); continue; } if(y.d>x.d) w.push(['s',p,y.q,y.d-x.d]); else if(y.d<x.d) w.push(['h',p,y.q,x.d-y.d]); for(let t=0;t<8;t++) if(y.e[t]!==x.e[t]) w.push(['e',p,y.q,t,y.e[t]-x.e[t]]); const z=y.z&~x.z; if(z) w.push(['z',p,y.q,z]); }
    for(const y of neu) if(!W.has(y.r)) w.push(['neu',p,y.q]);
    const u=a.m[p][0], v=b.m[p][0]; if(v&&(!u||u.r!==v.r)) w.push(['vorn',p,v.q]); }
  return w; }
function akt(s,p,a){ const pl=s.p[p], c=i=>pl.m[i]?Q(pl.m[i].c):0; switch(a[0]){
  case A.BENCH: return {a:'bank',q:Q(a[1])}; case A.EVO: return {a:'evo',q:Q(a[1]),x:c(a[2])}; case A.CANDY: return {a:'bonbon',q:Q(a[1]),x:c(a[2])}; case A.EN: return {a:'en',q:c(a[1]),t:pl.ec};
  case A.TOOL: return {a:'tool',q:Q(a[1]),x:c(a[2])}; case A.TR: return {a:'tr',q:Q(a[1])}; case A.STAD: return {a:'st',q:Q(a[1])}; case A.AB: return {a:'ab',q:c(a[1])}; case A.RET: return {a:'re',q:c(a[1]),x:c(0)};
  case A.USE: return {a:'use',q:Q(s.stad-1)}; case A.DISC: return {a:'raus',q:c(a[1])}; case A.ATK:{ const l=E.attackList(s,p,pl.m[0])[a[1]]; return {a:'atk',q:c(0),n:l?l.name:''}; } } return null; }
/* Mitschreiber: ein Eintrag je Zug {t,p,akt:[...],b:Spielfeld danach,v:Siegchance von Spieler 0 laut KI} */
function schreiber(id){ const Z=[]; let z=null,l=null,f=null;
  const zu=s=>{ const b=foto(s), w=diff(f,b); if(l){ l.w.push(...w); if(l.k!==undefined){ const aus=l.c===undefined?[]:[l.c], n=l.p===0?weg(b.h,weg(f.h,aus)).filter(c=>c>=0):[]; if(n.length) l.neu=n.map(Q); else if(b.hz[l.p]!==f.hz[l.p]-l.k) l.h=b.hz[l.p]; } } else if(w.length) z.akt.unshift({a:'auf',w}); f=b; };
  const ende=s=>{ if(!z) return; zu(s); z.b=bild(s,id); if(!s.over&&s.cur!==z.p){ const v=chance(s,z.p); z.v=z.p?1-v:v; } l=null; z=null; };
  return {Z, haken:(s,p,a)=>{ if(!z) return; zu(s); if(a&&a[0]===A.END) return; const x=a?akt(s,p,a):{a:'ende'}; if(!x) return; x.w=[]; if(a&&(KOST[a[0]]||a[0]===A.USE||a[0]===A.AB)){ x.k=KOST[a[0]]||0; x.p=p; if(x.k&&a[0]!==A.CANDY) x.c=a[1]; } z.akt.push(l=x); },
    zug:(s,p)=>{ ende(s); f=foto(s); l=null; Z.push(z={t:s.turn,p,akt:[]}); }, ende,
    fertig:()=>{ for(const y of Z){ y.akt=y.akt.filter(x=>x.a!=='ende'||x.w.length); for(const x of y.akt){ delete x.k; delete x.p; delete x.c; } } return Z; }}; }
/* Siegchance von p direkt nach seinem Zug, wie sie das Wertungsnetz sieht */
const chance=(s,p)=>{ const v=E.evalC(s,p); return 1/(1+Math.exp(-Math.max(-3000,Math.min(3000,v))/100)); };
const nummern=()=>{ const I=new WeakMap(); let nr=0; const id=m=>{ if(!I.has(m)) I.set(m,++nr); return I.get(m); }; id.kopie=s=>{ const c=clone(s); s.p.forEach((x,p)=>x.m.forEach((m,i)=>{ if(m) I.set(c.p[p].m[i],id(m)); })); return c; }; return id; };

E.film=(d0,d1,first,cfg)=>{ const id=nummern(), R=schreiber(id); let start=null;
  const s=E.game(d0,d1,first,cfg,cfg,(s,p,a)=>{ if(a!==null) return; if(!start){ start=bild(s,id); E.mitschnitt(s,R.haken); } R.zug(s,p); });
  R.ende(s); E.mitschnitt(null,null); return {erster:first,sieger:s.win,start,z:R.fertig()}; };

/* Selbst spielen. Braucht ein Effekt eine Entscheidung von dir (Nachrücker, neues aktives Pokémon), bricht der Schritt ab, stellt den alten Stand samt Zufallsfolge wieder her und fragt nach. Mit der Antwort läuft derselbe Schritt noch einmal. */
E.spiel=(d0,d1,first,cfg,seed)=>{ const G={...cfg,lw:E.LW}, id=nummern(); let s=null, opt=[], phase='start', letzte=null, wert=null; const FALL=[], FALLAB=cfg.fall||.08; /* Aktionen, nach denen die Siegchance um mindestens FALLAB fiel */ class Frage{ constructor(o){ Object.assign(this,o); } }
  let ANT=[]; const frage=(L,o)=>{ if(ANT.length){ const x=ANT.shift(); if(L.includes(x)) return x; } throw new Frage(o); };
  const ki=R=>{ while(!s.over&&s.cur===1){ R.zug(s,1); E.playTurn(s,1,G); } R.ende(s); };
  function schritt(fn,ant){ const vor=s&&id.kopie(s), sd=E.getSeed(), R=schreiber(id), h0=s?s.p[0].hand.slice():[]; ANT=(ant||[]).slice();
    try{ if(s){ E.mitschnitt(s,R.haken); E.waehler(s,(x,L,why)=>frage(L,{art:why,L,p:x.p[0].pts,b:bild(x,id)})); } fn(R); }
    catch(e){ if(!(e instanceof Frage)) throw e; s=vor; E.setSeed(sd); return {frage:{art:e.art,L:e.L,b:e.b,roh:e.roh},z:R.fertig()}; }
    finally{ E.mitschnitt(null,null); E.waehler(null,null); E.startHook=null; }
    const z=R.fertig(); return Object.assign(lage(),{z,neu:z.length&&z[z.length-1].p===1&&phase==='zug'?weg(s.p[0].hand,letzte||[]).filter(c=>c>=0).map(Q):[]}); }
  const wk=v=>v>50000?1:v<-50000?0:1/(1+Math.exp(-v/100));
  /* v: Siegchance bei bestem weiterem Spiel, laut Zugsuche */
  const lage=()=>{ opt=s.over?[]:moeglich(); let v; if(!s.over&&phase==='zug'){ const sd=E.getSeed(); v=E.plan(clone(s),0,G).v; v=wk(v); E.setSeed(sd); } wert=v; return {b:bild(s,id),v,t:s.turn,ec:s.p[0].ec,over:s.over,win:s.win,phase,opt:opt.map(o=>o[1])}; };
  /* Auf welcher Seite liegt das Ziel t dieser Aktion? Auf einer Kopie ausprobieren und nachsehen, welcher Platz sich ändert */
  const seite=(a,t)=>{ const x=clone(s), sd=E.getSeed(), k=p=>{ const m=x.p[p].m[t]; return [m,m?[m.c,m.d,m.e,m.t,m.t2,m.st].join():'']; }, v=[k(0),k(1)]; x.sim=1; try{ E.apply(x,0,a); }catch{ } E.setSeed(sd); const w=[0,1].map(p=>{ const n=k(p); return n[0]!==v[p][0]||n[1]!==v[p][1]; }); return w[1]&&!w[0]?1:0; };
  const ziel=(a,t,f)=>{ if(!f) return {}; const q=String(f); if(q.includes('energies(')) return {z:[0,t/10|0],y:t%10}; if(t===9) return {z:[2,0]}; return {z:[seite(a,t),t]}; };
  function moeglich(){ const pl=s.p[0], r=[], c=i=>pl.m[i]?Q(pl.m[i].c):0;
    if(phase==='start'){ if(E.freeSlot(pl)>0) for(const ci of new Set(pl.hand)) if(ci>=0&&CARDS[ci].P&&CARDS[ci].stage===0) r.push([[A.BENCH,ci,0],{a:'bank',q:Q(ci)}]); r.push([[A.END],{a:'los'}]); return r; }
    for(const a of E.acts(s,0,1)){ switch(a[0]){
      case A.BENCH: r.push([a,{a:'bank',q:Q(a[1]),...(CARDS[a[1]].onb&&CARDS[a[1]].onb.opt?{j:a[2]?1:0}:{})}]); break; case A.EVO: r.push([a,{a:'evo',q:Q(a[1]),z:[0,a[2]]}]); break; case A.CANDY: r.push([a,{a:'bonbon',q:Q(a[1]),z:[0,a[2]]}]); break;
      case A.EN: r.push([a,{a:'en',t:pl.ec,z:[0,a[1]]}]); break; case A.TOOL: r.push([a,{a:'tool',q:Q(a[1]),z:[0,a[2]]}]); break; case A.TR: r.push([a,{a:'tr',q:Q(a[1]),...ziel(a,a[2],CARDS[a[1]].play.tg)}]); break; case A.STAD: r.push([a,{a:'st',q:Q(a[1])}]); break;
      case A.AB: r.push([a,{a:'ab',q:c(a[1]),v:a[1],...ziel(a,a[2],CARDS[pl.m[a[1]].c].act.tg)}]); break; case A.RET: r.push([a,{a:'re',z:[0,a[1]]}]); break; case A.USE: r.push([a,{a:'use',q:Q(s.stad-1)}]); break; } }
    for(let i=0;i<4;i++) if(pl.m[i]&&CARDS[pl.m[i].c].fossil&&(i||E.benchCount(pl))) r.push([[A.DISC,i],{a:'raus',q:c(i),v:i}]);
    const L=pl.m[0]?E.attackList(s,0,pl.m[0]):[]; for(const a of E.attacks(s,0)) r.push([a,{a:'atk',q:c(0),n:L[a[1]].name,k:a[1],...(a[2]>=0?{z:[1,a[2]]}:{})}]);
    r.push([[A.END],{a:'end'}]); return r; }
  /* Vorschlag der KI für diese Lage: Aktionen bis zur ersten, die verdeckte Karten aufdeckt (danach sieht alles anders aus) */
  function vorschlag(s){ const x=clone(s), sd=E.getSeed(), L=[]; let stop=false, roh=null, lb=-1; class Halt{}
      /* Basis-Pokémon legt die KI ohne eigene Aktion auf die Bank: am neuen Pokémon erkennen und als Schritt nennen */ const kenn=new Set(x.p[0].m), bank=y=>{ for(const m of y.p[0].m) if(m&&!kenn.has(m)){ kenn.add(m); if(m.c!==lb){ L.push({a:'bank',q:Q(m.c)}); roh=roh||[A.BENCH,m.c,0]; } } lb=-1; };
      E.mitschnitt(x,(y,p,a)=>{ if(stop) throw new Halt(); bank(y); if(!a) throw new Halt(); if(a[0]===A.END) return; if(a[0]===A.BENCH) lb=a[1]; const o=akt(y,p,a); if(o){ roh=roh||a.slice(); L.push(o); } if(E.verdeckt(y,a)) stop=true; });
      let v=null; try{ v=E.plan(clone(s),0,G).v; E.playTurn(x,0,G); }catch(e){ if(!(e instanceof Halt)) throw e; } finally{ E.mitschnitt(null,null); E.setSeed(sd); } return {l:L,v:v===null?null:wk(v),mehr:stop,roh}; }
  /* Siegchance nach dieser Aktion, mit neuem Zufall */
  const ende=s=>s.win===0?1:s.win<0?.5:0;
  function danach(s,a){ const x=clone(s); if(a[0]===A.END) x.done=1; else E.apply(x,0,a); if(x.over) return ende(x); if(!x.done) return wk(E.plan(clone(x),0,G).v); E.endTurn(x); return x.over?ende(x):chance(x,0); }
  return {
    neu(ant){ s=null; phase='start'; E.setSeed(seed); return schritt(R=>{ E.startHook=(x,p,L,b)=>p?b:L.length<2?L[0]:frage(L,{art:'start',L:L.map(Q),b:null,roh:L}); s=E.newGame(d0,d1,first,G,G);
      /* deine Bank legst du selbst: automatisch gelegte Basis-Pokémon zurück auf die Hand */ const pl=s.p[0]; for(let i=1;i<4;i++) if(pl.m[i]){ pl.hand.push(pl.m[i].c); pl.m[i]=null; } if(first===0) phase='zug'; },ant); },
    tu(i,ant){ const a=opt[i][0]; if(phase==='start'){ if(a[0]!==A.END) return schritt(()=>{ E.apply(s,0,a); },ant); phase='zug'; letzte=s.p[0].hand.slice(); const r=schritt(ki,ant); if(r.frage) phase='start'; return r; }
      const vor=wert===undefined?null:{s:id.kopie(s),a,v:wert}, r=schritt(R=>{ R.zug(s,0); if(a[0]===A.END) s.done=1; else E.apply(s,0,a); if(s.over||!s.done) return R.ende(s); letzte=s.p[0].hand.slice(); E.endTurn(s); ki(R); },ant);
      if(!r.frage&&vor){ const z=r.z.find(z=>z.p===0), n=!s.over&&s.cur===0&&s.turn===vor.s.turn?r.v:z&&z.v!==undefined?z.v:s.over?ende(s):null; if(n!==null&&vor.v-n>=FALLAB) FALL.push({...vor,n}); } return r; },
    /* Nach der Partie: Wo hat dich eine Aktion Siegchance gekostet? Die größten Einbrüche werden nachgerechnet: dieselbe Aktion 16-mal mit neuem Zufall, damit Pech beim Ziehen und bei Münzen nicht als Fehler zählt. Nachgespielt kosteten solche Fehler im Schnitt drei Viertel davon (tool/auswtest.js), so viel wird angezeigt.
       -> [{t: Zug, was: deine Aktion, statt: Aktionen der KI, von, auf: Siegchance vorher und nachher}], in der Reihenfolge der Partie */
    auswerten(max){ const sd=E.getSeed(), L=[]; for(const f of FALL.slice().sort((x,y)=>(y.v-y.n)-(x.v-x.n)).slice(0,10)){ const tp=vorschlag(f.s); if(!tp) continue; const g=tp.roh; if(g?g[0]===f.a[0]&&g[1]===f.a[1]&&(g[2]||0)===(f.a[2]||0):f.a[0]===A.END) continue; let m=0; for(let k=0;k<16;k++) m+=danach(f.s,f.a)/16; if(f.v-m<FALLAB) continue; L.push({t:f.s.turn,was:akt(f.s,0,f.a)||{a:'end'},statt:tp.l,mehr:tp.mehr,von:f.v,auf:f.v-.75*(f.v-m),...(cfg.fall?{roh:[f.s,f.a]}:{})}); }
      E.setSeed(sd); return L.sort((x,y)=>(y.von-y.auf)-(x.von-x.auf)).slice(0,max||4).sort((x,y)=>x.t-y.t); },
    /* für die Prüfung: Kartenzahl je Spieler und Nummer der Aktion zum ersten Schritt eines Tipps */
karten:()=>{ const k=c=>c>=0&&CARDS[c].sub==='Stadium'?0:1; return s.p.map((x,p)=>{ let n=0; for(const L of [x.deck,x.hand,x.disc]) for(const c of L) n+=k(c); for(const m of x.m) if(m){ n+=1+(m.un?m.un.length:0)+(m.t?1:0)+(m.t2?1:0); } return n-(p?d1:d0).cards.reduce((q,c)=>q+k(c),0); }); },
    index:tp=>tp.roh?opt.findIndex(([a])=>a[0]===tp.roh[0]&&a[1]===tp.roh[1]&&(a[2]||0)===(tp.roh[2]||0)):-1,
    tipp(){ return !s||s.over||s.cur!==0?null:vorschlag(s); }
  };
 };
}
if(typeof module!=='undefined'&&module.exports) module.exports=install; else root.PFilm=install;
})(typeof globalThis!=='undefined'?globalThis:this);
