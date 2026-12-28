/* Zugablauf + KI (Zugsuche mit Bewertungsfunktion) */
(function(root){
'use strict';
function install(E){
const {CARDS,BYQ,K,nid,eOne,eCnt,eSum,isType,heal,draw,fetch,coin,swap,benchCount,freeSlot,own,checkKO,sab,hasTool,maxHP,remHP,retCost,missing,attackList,est,doAttack:doAttack0,evolve,evoFromDeck,leave,putBench,rmHand,dropBad,isBasic,mkPlayer,clone,ri,rnd,NOM,PSN,BRN,SLP,PAR,CNF,UNK,evoFrom,stadN,calc,forceSwitch,benchSafe,eRandType}=E;
let INA=0,INE=0; /* läuft gerade ein Angriff / ein Zugende? */ function doAttack(s,p,k,t){ INA++; try{ return doAttack0(s,p,k,t); } finally{ INA--; } }
const BENCH=1,EVO=2,CANDY=3,EN=4,TOOL=5,TR=6,STAD=7,AB=8,RET=9,USE=10,ATK=11,END=12,DISC=13;
const EEV=nid('Eevee'); const CN=nid('Rare Candy'); const EVI=nid('Eviolite'); const CAVE=nid('Rainbow Cave');
// ------------ Deckdaten ------------
const pwC=new Map();
const fd=d=>d<=100?d*0.5:50+(Math.min(d,260)-100)*0.32;
const spd=[1.06,1,0.88,0.72,0.56,0.42];
function pw(ci){ let v=pwC.get(ci); if(v!==undefined) return v; const c=CARDS[ci]; let b=0; for(const a of c.atks){ let x=fd(a.ed)*(spd[a.n]||0.35); if(a.dc>=3) x*=0.6; else if(a.dc) x*=0.88; if(a.cd) x*=0.62; if(a.sd) x-=a.sd*0.25; x+=a.ex*0.3; if(x>b) b=x; } v=b+c.hp*0.12+(c.av||0)*0.9; pwC.set(ci,v); return v; }
function mkList(cards){ const L={cards,evo:new Map(),candy:new Map(),cnt:new Map()}; const uniq=[...new Set(cards)];
  for(const ci of cards) L.cnt.set(ci,(L.cnt.get(ci)||0)+1);
  for(const ci of uniq){ const c=CARDS[ci]; if(!c.P||c.from<0) continue; const add=(M,k)=>{ if(!M.has(k)) M.set(k,[]); if(!M.get(k).includes(ci)) M.get(k).push(ci); };
    add(L.evo,c.from); if(c.from===EEV) for(const x of uniq) if(CARDS[x].ab&&CARDS[x].ab.eevee) add(L.evo,CARDS[x].n); }
  L.hasCandy=uniq.some(ci=>CARDS[ci].n===CN);
  if(L.hasCandy) for(const ci of uniq){ const c=CARDS[ci]; if(c.P&&c.stage===2){ const b=evoFrom.get(c.from); if(b) for(const n of b){ if(!L.candy.has(n)) L.candy.set(n,[]); L.candy.get(n).push(ci); } } }
  L.stage2=uniq.filter(ci=>CARDS[ci].stage===2&&CARDS[ci].P);
  return L; }
function deck(qs,ez){ const cards=qs.map(q=>{ const c=BYQ.get(q); if(!c) throw new Error('unbekannte Karte '+q); return c.i; }); return {cards,ez:ez.slice(),list:mkList(cards)}; }
// ------------ Spielstart ------------
function newGame(d0,d1,first,cfg0,cfg1){ const s={p:[mkPlayer(d0.cards,d0.ez),mkPlayer(d1.cards,d1.ez)],turn:0,cur:first,over:false,win:-1,stad:0,sim:0,done:0,muk:0,eggs:0};
  [d0,d1].forEach((d,p)=>{ const pl=s.p[p]; pl.list=d.list; if(d.list&&d.list.em===undefined) d.list.em=emask(d.cards,d.ez); const bs=[]; pl.deck.forEach((c,i)=>{ if(CARDS[c].P&&CARDS[c].stage===0) bs.push(i); }); if(!bs.length){ pl.deck.forEach((c,i)=>{ if(CARDS[c].fossil) bs.push(i); }); } const i=bs[ri(bs.length)]; pl.hand.push(pl.deck[i]); pl.deck.splice(i,1); draw(s,p,4); });
  const K0=[cfg0,cfg1]; CHQ=[cfg0&&cfg0.nch?1:0,cfg1&&cfg1.nch?1:0]; STY=[cfg0&&cfg0.sty||null,cfg1&&cfg1.sty||null]; PLW=[cfg0&&cfg0.lw||null,cfg1&&cfg1.lw||null]; for(let p=0;p<2;p++){ NBF=K0[p]&&K0[p].nb?1:0; if(!netStart(s,p,K0[p])) setup(s,p); }
  s.cur=1-first; startTurn(s); return s; }
function setup(s,p){ const pl=s.p[p]; let b=-1,bv=-1e9; const seen=new Set(); for(const c of pl.hand){ if(!isBasic(CARDS[c])||seen.has(c)) continue; seen.add(c); const v=startVal(pl,c,p===s.cur); if(v>bv){bv=v;b=c;} }
  if(E.startHook) b=E.startHook(s,p,[...seen],b);
  rmHand(pl,b); pl.m[0]=E.mkMon(b,0); benchAll(s,p); E.upMuk(s); }
/* Startaufstellung per Netz: jede Basis-Karte der Hand als aktives Pokémon durchrechnen, gegen zufällige (unbekannte) gegnerische Startpokémon */
const NS=typeof process!=="undefined"&&process.env&&process.env.NS?+process.env.NS:0;
function netStart(s,p,cfg){ const w=cfg&&cfg.lw!==undefined?cfg.lw:E.LW; const on=cfg&&cfg.ns!==undefined?cfg.ns:(w&&w.v>=3?1:NS); if(!on||!w||!(w.v>=2)) return false; const pl=s.p[p]; const L=[...new Set(pl.hand.filter(c=>isBasic(CARDS[c])))]; if(L.length<2) return false; const o=1-p; const real=s.p[o];
  const ob=[]; { const B=real.list?[...real.list.cnt.keys()].filter(c=>isBasic(CARDS[c])):[]; for(let k=0;k<2&&B.length;k++) ob.push(B[ri(B.length)]); } if(!ob.length) return false; const first=p===s.cur; let b=-1,bv=-1e18;
  for(const c of L){ let v=0; for(const x of ob){ const t=clone(s); t.sim=1; const me=t.p[p]; rmHand(me,c); me.m[0]=E.mkMon(c,0); benchAll(t,p); const op=t.p[o]; op.m=[E.mkMon(x,0),null,null,null]; op.hand=[UNK,UNK,UNK,UNK]; t.turn=1; t.cur=first?p:o; LW=w; if(w.v>=3) v+=E.valS(t,p,w,first?1:0); else { feat2(t,p,FV2); v+=E.valF(first?1:0,FV2,w); } } if(v>bv){ bv=v; b=c; } }
  if(E.startHook) b=E.startHook(s,p,L,b); rmHand(pl,b); pl.m[0]=E.mkMon(b,0); benchAll(s,p); E.upMuk(s); return true; }
function startVal(pl,ci,first){ const c=CARDS[ci]; let v=c.hp*0.35-c.ret*7-(c.pts-1)*14; let e=0; for(const a of c.atks){ const t=a.n+(first?1:0); let k=fd(a.ed)+a.ex*0.5; e=Math.max(e,k*(t<=1?1:t===2?0.75:t===3?0.4:0.2)); }
  v+=e*0.8; const ev=pl.list.evo.get(c.n); if(ev&&ev.length){ const cp=pl.hand.filter(x=>CARDS[x].n===c.n).length; v-=cp>1?4:12; }
  const b=c.ab; if(b){ if(b.rBasic||b.rD) v-=20; if(b.begP||b.endDraw||b.oSup) v+=16; if(c.act&&!/Active Spot/.test(b.t)) v-=8; if(b.early) v+=18; } if(c.fossil) v-=40; return v; }
function basicPrio(s,p,ci){ const pl=s.p[p],c=CARDS[ci]; let v=pw(ci)*0.6; const ev=pl.list.evo.get(c.n); let x=0; if(ev) for(const e of ev){ x=Math.max(x,pw(e)); const e2=pl.list.evo.get(CARDS[e].n); if(e2) for(const f of e2) x=Math.max(x,pw(f)*0.9); } const cd=pl.list.candy.get(c.n); if(cd) for(const f of cd) x=Math.max(x,pw(f)*0.95); v=Math.max(v,x*0.9+8); let k=0; for(let i=0;i<4;i++) if(pl.m[i]&&(CARDS[pl.m[i].c].n===c.n||(ev&&ev.some(e=>CARDS[e].n===CARDS[pl.m[i].c].n)))) k++; return v*(k===0?1:k===1?0.75:0.45); }
let NBF=0; /* 1 = nur sichere Bank-Karten automatisch (leere Bank, Entwicklungslinien), alles andere entscheidet die Suche */
function benchAll(s,p){ const pl=s.p[p]; if(NBF){ for(let g=0;g<4;g++){ if(freeSlot(pl)<0) return; let b=-1,bv=-1; const bc=benchCount(pl); for(const c of pl.hand){ if(c<0||!isBasic(CARDS[c])||(CARDS[c].onb&&s.turn>0)) continue; if(bc>0){ const ev=pl.list&&(pl.list.evo.get(CARDS[c].n)||pl.list.candy.get(CARDS[c].n)); if(!ev||!ev.length) continue; let k=0; for(let i=0;i<4;i++) if(pl.m[i]&&(CARDS[pl.m[i].c].n===CARDS[c].n)) k++; if(k>1) continue; } const v=basicPrio(s,p,c); if(v>bv){bv=v;b=c;} } if(b<0) return; if(bc===2&&s.turn>0&&bv<26) return; rmHand(pl,b); putBench(s,p,b); } return; }
  for(let g=0;g<4;g++){ if(freeSlot(pl)<0) return; let b=-1,bv=-1; for(const c of pl.hand){ if(c<0||!isBasic(CARDS[c])||(CARDS[c].onb&&s.turn>0)) continue; const v=basicPrio(s,p,c); if(v>bv){bv=v;b=c;} } if(b<0) return;
    if(benchCount(pl)===2&&s.turn>0&&bv<26){ let better=false; for(const c of pl.deck) if(isBasic(CARDS[c])&&basicPrio(s,p,c)>bv+14){better=true;break;} if(better) return; }
    rmHand(pl,b); putBench(s,p,b); } }
function startTurn(s){ s.turn++; if(s.turn>30){ s.over=true; s.win=-1; return; } s.cur=1-s.cur; const p=s.cur,pl=s.p[p]; s.done=0; pl.xs=0; pl.mods=NOM; pl.cm=NOM; if(pl.prot.length) pl.prot=NOM;
  if(s.turn>1){ pl.ec=pl.en; pl.en=pl.ez[ri(pl.ez.length)]; } else pl.ec=-1;
  const a=pl.m[0]; if(a){ const b=sab(s,a); if(b&&b.begP) fetch(s,p,c=>c.P&&isType(c,4),1); }
  draw(s,p,1); }
const tools=(m,n)=>m.t&&(CARDS[m.t-1].n===n||(m.t2&&CARDS[m.t2-1].n===n));
function dropTool(pl,m,n){ if(m.t&&CARDS[m.t-1].n===n){ pl.disc.push(m.t-1); m.t=m.t2; m.t2=0; } else if(m.t2&&CARDS[m.t2-1].n===n){ pl.disc.push(m.t2-1); m.t2=0; } }
function endTurn(s){ if(s.over) return; if(s===FS) FH(s,s.cur,null); INE++; try{ return endTurn0(s); } finally{ INE--; } }
function endTurn0(s){ if(s.over) return; const p=s.cur,o=1-p,pl=s.p[p],op=s.p[o]; const a=pl.m[0]; const sim=s.sim;
  if(a){ const b=sab(s,a); if(b){ if(b.endDraw) draw(s,p,1); if(b.endHeal) heal(s,a,b.endHeal); } if(a.dlT===s.turn){ a.d+=a.dl; a.dlT=0; } }
  if(pl.spots.length){ for(const q of pl.spots) if(q.t===s.turn&&pl.m[q.i]&&(q.d>900||!benchSafe(s,p,pl.m[q.i],q.i))) pl.m[q.i].d+=q.d; pl.spots=pl.spots.filter(q=>q.t>s.turn); }
  for(let i=0;i<4;i++){ const m=op.m[i]; if(m&&m.t){ dropTool(op,m,K['Metal Core Barrier']); if(m.t) dropTool(op,m,K['Giant Bomb']); } }
  if(s.turn<=2) for(let i=0;i<4;i++){ const m=pl.m[i]; if(m){ const b=sab(s,m); if(b&&b.t1L) E.zone(s,p,i,3,1,1); } }
  const st=stadN(s); if(st===K['Hiking Trail']){ const k=3-pl.hand.length; if(k>0) draw(s,p,k); } else if(st===K['Soothing Shore']) for(let i=0;i<4;i++){ const m=pl.m[i]; if(m&&eCnt(m.e,2)) heal(s,m,20); }
  if(a&&a.t){ if(tools(a,K['Leftovers'])) heal(s,a,10); if(tools(a,K['Deceptive Needle'])&&isType(CARDS[a.c],6)&&op.m[0]) op.m[0].d+=10; }
  for(let z=0;z<2;z++){ const q=z?o:p; const P=s.p[q],X=s.p[1-q].m[0]; for(let i=0;i<4;i++){ const m=P.m[i]; if(!m) continue; if(m.t){ if(m.st&&tools(m,K['Lum Berry'])){ m.st=0; dropTool(P,m,K['Lum Berry']); } if(tools(m,K['Sitrus Berry'])){ const h=maxHP(s,q,m); if((h-m.d)*2<=h){ heal(s,m,30); dropTool(P,m,K['Sitrus Berry']); } } }
      const b=CARDS[m.c].ab; if(b&&b.slpDmg&&X&&(X.st&SLP)&&sab(s,m)) X.d+=b.slpDmg; } }
  for(let z=0;z<2;z++){ const q=z?o:p; const m=s.p[q].m[0]; if(!m||!m.st) continue;
    if(m.st&PSN){ let k=m.pa||10; const R=s.p[1-q]; for(let i=0;i<4;i++){ const y=R.m[i]; if(y){ const b=CARDS[y.c].ab; if(b&&b.moreP&&sab(s,y)) k+=b.moreP; } } m.d+=k; }
    if(m.st&BRN){ m.d+=20; if(!sim&&rnd()<0.5) m.st&=~BRN; }
    if(m.st&SLP){ if(!sim&&(m.slE?rnd()<0.25:rnd()<0.5)){ m.st&=~SLP; m.slE=0; } }
    if((m.st&PAR)&&q===p) m.st&=~PAR; }
  for(let q=0;q<2;q++){ const P=s.p[q]; for(let i=0;i<4;i++){ const m=P.m[i]; if(!m) continue; const b=CARDS[m.c].ab; if(b&&b.chkHeal&&sab(s,m)) for(let j=0;j<4;j++) if(P.m[j]) heal(s,P.m[j],10); }
    const m=P.m[0]; if(m){ const b=CARDS[m.c].ab; if(b&&m.d<maxHP(s,q,m)&&sab(s,m)){ const R=s.p[1-q]; if(b.chk&&R.m[0]) R.m[0].d+=b.chk; if(b.chkAll) for(let j=0;j<4;j++) if(R.m[j]&&!benchSafe(s,1-q,R.m[j],j)) R.m[j].d+=b.chkAll; } } }
  const z=op.m[0]; if(z&&!sim){ const b=sab(s,z); if(b&&b.oEndEvo) evoFromDeck(s,o,0,()=>true); }
  pl.mods=NOM; pl.cm=NOM; pl.xs=0;
  checkKO(s,null,p); if(s.over) return; startTurn(s); }
// ------------ Regeln: was ist erlaubt? ------------
const itemOK=(s,p)=>s.p[p].ni!==s.turn&&s.p[p].nT!==s.turn;
function supOK(s,p){ const pl=s.p[p]; if(pl.sup===s.turn||pl.ns===s.turn||pl.nT===s.turn) return false; const o=s.p[1-p].m[0]; if(o){ const b=sab(s,o); if(b&&b.oSup) return false; } return true; }
function stadOK(s,p,ci){ const pl=s.p[p]; if(pl.sta===s.turn||pl.nT===s.turn) return false; if(s.stad&&CARDS[s.stad-1].n===CARDS[ci].n) return false; const o=s.p[1-p].m[0]; if(o){ const b=sab(s,o); if(b&&b.oStad) return false; } return true; }
const noTools=s=>{ for(let q=0;q<2;q++) for(let i=0;i<4;i++){ const m=s.p[q].m[i]; if(m&&CARDS[m.c].ab&&CARDS[m.c].ab.noTool&&sab(s,m)) return true; } return false; };
function evoOK(s,p,i,m){ const pl=s.p[p]; if(pl.nev===s.turn) return false; if(i===0){ const o=s.p[1-p].m[0]; for(let j=0;j<4;j++){ const y=s.p[1-p].m[j]; if(y){ const b=CARDS[y.c].ab; if(b&&b.oEvo&&sab(s,y)) return false; } } const b=sab(s,m); if(b&&b.early) return true; } return s.turn>2&&m.inp<s.turn; }
const fits=(c,e)=>e.from===c.n||(c.ab&&c.ab.eevee&&e.from===EEV);
function canRet(s,p){ const pl=s.p[p],m=pl.m[0]; if(!m||pl.rt===s.turn||(m.st&(SLP|PAR))||m.nr===s.turn||CARDS[m.c].fossil||!benchCount(pl)) return false; return eSum(m.e)>=retCost(s,p); }
function atkOK(s,p,m,a){ if(m.st&(SLP|PAR)) return false; if(m.na===s.turn) return false; if(m.nxT===s.turn&&m.nx===a.ix+1) return false; const b=CARDS[m.c].ab; if(b&&b.regi&&sab(s,m)&&!(E.hasName(s.p[p],K['Regirock'])&&E.hasName(s.p[p],K['Regice'])&&E.hasName(s.p[p],K['Registeel']))) return false; if(a.req&&!a.req(s,p)) return false; return missing(s,p,m,a)===0; }
// ------------ Aktion ausführen ------------
/* Mitschnitt für die Beispielpartie (film.js): FS ist die gefilmte Partie, sonst null */
let FS=null, FH=null; E.mitschnitt=(s,f)=>{ FS=s; FH=f; };
/* Selbst spielen: Entscheidungen von Spieler 0 im echten Spielstand trifft der Mensch */
let HS=null, HF=null; E.waehler=(s,f)=>{ HS=s; HF=f; };
function apply(s,p,a){ if(s===FS) FH(s,p,a); const pl=s.p[p]; switch(a[0]){
  case BENCH:{ rmHand(pl,a[1]); const i=putBench(s,p,a[1]); const c=CARDS[a[1]]; if(c.onb&&(!c.onb.opt||a[2])) c.onb.run(s,p,i); return; }
  case EVO:{ rmHand(pl,a[1]); evolve(s,p,a[2],a[1]); const c=CARDS[a[1]]; if(c.evo) c.evo(s,p,a[2]); return; }
  case CANDY:{ const k=pl.hand.find(c=>c>=0&&CARDS[c].n===CN); rmHand(pl,k); pl.disc.push(k); rmHand(pl,a[1]); evolve(s,p,a[2],a[1]); const c=CARDS[a[1]]; if(c.evo) c.evo(s,p,a[2]); return; }
  case EN:{ const m=pl.m[a[1]],t=pl.ec; pl.ec=-1; m.e=(m.e+eOne(t))|0; E.zoneTrig(s,p,a[1],t,1,0); return; }
  case TOOL:{ rmHand(pl,a[1]); const m=pl.m[a[2]]; if(!m.t) m.t=a[1]+1; else m.t2=a[1]+1; return; }
  case TR:{ const c=CARDS[a[1]]; rmHand(pl,a[1]); pl.disc.push(a[1]); if(c.sub==='Supporter') pl.sup=s.turn; c.play.run(s,p,a[2],a[1]); return; }
  case STAD:{ rmHand(pl,a[1]); s.stad=a[1]+1; pl.sta=s.turn; checkKO(s,null,p); return; }
  case AB:{ const m=pl.m[a[1]],c=CARDS[m.c]; if(c.act.once) m.u=s.turn; c.act.run(s,p,a[1],a[2]); return; }
  case RET:{ const n=retCost(s,p); if(n) dropBad(s,p,pl.m[0],n); swap(s,p,a[1]); pl.rt=s.turn; return; }
  case USE:{ pl.ust=s.turn; CARDS[s.stad-1].use.run(s,p); return; }
  case ATK: doAttack(s,p,a[1],a[2]); s.done=1; return;
  case DISC: leave(s,p,a[1],false); if(a[1]===0) E.fillActive(s,p); return;
  case END: s.done=1; return; } }
const isInfo=a=>a[0]===TR?!!CARDS[a[1]].play.info:a[0]===USE?true:a[0]===EVO||a[0]===CANDY?!!CARDS[a[1]].evoDraw:a[0]===AB?2:false;
// ------------ Bewertung ------------
const W={asset:0.5,av:0.8,hp:0.11,opp:1,pt1:100,pt2:235,win:620,thr:0.95,my:0.55,unk:12,hand:1,ohand:7,evoH:0.92,evoD:0.52,risk:0.2,dmg:0.28,ret:3};
const RD=[1,0.72,0.48,0.31,0.2,0.13,0.08,0.05,0.04,0.03];
let V2=1;
/* Welche Energietypen kann dieses Deck überhaupt anlegen? (Energiezone + eigene Karten) */
const ELET='GRWLPFDM';
function emask(cards,ez){ let k=0; for(const t of ez) k|=1<<t; for(const ci of new Set(cards)){ const r=CARDS[ci].raw||{}; const T=[r.ability?r.ability.effect||'':'',r.cab||'',r.ctext||'',r.text||''].concat((r.attacks||[]).map(a=>a.text||'')).join(' '); for(const x of T.matchAll(/((?:\[[GRWLPFDM]\][^.\[]{0,12})+)Energy from your Energy Zone/g)) for(const y of x[1].matchAll(/\[([GRWLPFDM])\]/g)) k|=1<<ELET.indexOf(y[1]); if(/any type|every type|random type/.test(T)&&/Energy/.test(T)) k|=255; } return k; }
E.emask=emask;
function pot(s,q,m,c){ let b=0; const em=V2&&s.p[q].list&&s.p[q].list.em; for(const a of c.atks){ const e=m.e; let ms=0; for(const [t,n] of a.cl){ const k=eCnt(e,t); if(k<n){ if(em&&t<8&&!(em>>t&1)){ ms=99; break; } ms+=n-k; } } if(ms>=99) continue; const tot=a.n-eSum(e); if(tot>ms) ms=tot; let x=fd(a.ed)*RD[ms>9?9:ms]; if(a.dc>=3) x*=0.62; else if(a.dc) x*=0.88; if(a.cd) x*=0.62; if(a.sd) x-=a.sd*0.2; x+=a.ex*0.25*RD[ms>9?9:ms]; if(a.scale){ x+=eSum(e)*2.5; } if(x>b) b=x; } return b; }
const inHand=(pl,ci)=>pl.hand.indexOf(ci)>=0;
function asset(s,q,i,mine){ const pl=s.p[q],m=pl.m[i],c=CARDS[m.c]; const rem=maxHP(s,q,m)-m.d; let v=pot(s,q,m,c)+(c.av||0)*W.av;
  const L=pl.list; if(L){ const ev=L.evo.get(c.n); let x=v; if(ev) for(const e of ev){ const d=CARDS[e]; let f; if(mine) f=inHand(pl,e)?W.evoH:pl.deck.indexOf(e)>=0||hasU(pl)?W.evoD:0.1; else f=0.6; let y=pot(s,q,m,d)+(d.av||0)*W.av; const ev2=L.evo.get(d.n); if(ev2) for(const g of ev2){ const z=(pot(s,q,m,CARDS[g])+(CARDS[g].av||0)*W.av)*(mine&&inHand(pl,g)?0.85:0.55); if(z>y) y=z; } y=v+(y-v)*f; if(y>x) x=y; }
    const cd=L.candy.get(c.n); if(cd) for(const e of cd){ const d=CARDS[e]; let f; if(mine){ const h=inHand(pl,e),k=hasCandy(pl); f=h&&k?W.evoH:h||k?0.6:0.36; } else f=0.45; let y=pot(s,q,m,d)+(d.av||0)*W.av; y=v+(y-v)*f; if(y>x) x=y; } v=x; }
  if(m.t) v+=6; if(m.t2) v+=5; const fr=m.d/(m.d+rem); aP=v; aH=rem; aR=fr*fr*c.pts; v+=rem*W.hp; v-=fr*fr*c.pts*100*W.dmg; return v; }
let aP=0,aH=0,aR=0,tL=0,tN=0;
const hasU=pl=>pl.hand.indexOf(UNK)>=0;
const hasCandy=pl=>{ for(const c of pl.hand) if(c>=0&&CARDS[c].n===CN) return true; return false; };
const AS=[0,0,0,0,0,0,0,0];
let REC=0; const TD0=new Float64Array(8),TD1=new Float64Array(8),TDE=new Float64Array(8),SNK=new Float64Array(8),GUK=new Float64Array(8);
/* Bedrohung: Erwartungsgewinn des Angreifers q im nächsten Zug (s.turn = sein Zug) */
function threat(s,q,energy,off){ tL=0; tN=0; const pl=s.p[q],op=s.p[1-q]; const d=op.m[0]; if(!d) return 0; const a0=pl.m[0]; if(!a0) return 0; let ret=0.25; { const c=retCost(s,q); if(pl.m[0].st&(SLP|PAR)||a0.nr===s.turn) ret=0.12; else if(eSum(a0.e)>=c) ret=c===0?0.9:0.72; else if(eSum(a0.e)+1>=c) ret=0.35; }
  const need=3-pl.pts; const oneLeft=benchCount(op)===0; 
  const loss=i=>{ const c=CARDS[op.m[i].c]; if(c.pts>=need||(i===0&&oneLeft)) return W.win; const b=pl.pts+c.pts>=2?W.pt2-(pl.pts===1?W.pt1:0):W.pt1; return b+Math.max(0,AS[(1-q)*4+i])*0.9; };
  const rem=maxHP(s,1-q,d)-d.d; const L0=loss(0); let best=0,bL=0,bN=0;
  if(REC){ const z=q*4; for(let i=0;i<4;i++){ TD0[z+i]=TD1[z+i]=TDE[z+i]=0; SNK[(1-q)*4+i]=GUK[(1-q)*4+i]=0; } } for(let i=0;i<4;i++){ const m=pl.m[i]; if(!m) continue; let pr=i===0?1:ret; if(i===0){ if(m.st&PAR||m.na===s.turn) continue; if(m.st&SLP) pr*=0.5; if(m.st&CNF) pr*=0.5; if(m.fl>=s.turn&&m.fl) pr*=0.5; } else if(m.na===s.turn) continue;
    let e0=m.e; const c0=m.c; const forms=[c0]; if(s.turn>2&&pl.list&&m.inp<s.turn){ const ev=pl.list.evo.get(CARDS[c0].n); if(ev) for(const x of ev) forms.push(x); const cd=pl.list.candy.get(CARDS[c0].n); if(cd) for(const x of cd) if(!forms.includes(x)) forms.push(x); }
    for(let f=0;f<forms.length;f++){ const ci=forms[f]; const c=CARDS[ci]; let pf=pr; if(f>0){ if(off===2){ pf*=inHand(pl,ci)?(c.stage===2&&CARDS[c0].stage===0&&!hasCandy(pl)?0.2:0.95):hasU(pl)?0.35:0.22; } else pf*=0.36; }
      if(pf*W.win<=best&&!REC) continue; m.c=ci; 
      const ge=gains(s,q,i,c); const u0=e0; m.e=e0=safeAdd(u0,ge);
      for(let z=0;z<2;z++){ if(z===1){ if(energy<0||(i===0&&pl.nea===s.turn)) break; m.e=safeAdd(e0,eOne(energy)); } 
        for(const a of c.atks){ if(!atkOK2(s,q,m,a)) continue; let g=0; const x=est(s,q,i,a); const mainD=a.sn&&!a.base?0:x; if(REC){ const u=q*4+i; if(f===0){ if(z===0){ if(mainD>TD0[u]) TD0[u]=mainD; } if(mainD>TD1[u]) TD1[u]=mainD; } else { const w=mainD*(off===2?(inHand(pl,ci)?(c.stage===2&&CARDS[c0].stage===0&&!hasCandy(pl)?0.15:1):hasU(pl)?0.3:0.15):0.35); if(w>TDE[u]) TDE[u]=w; } } 
          if(mainD>=rem) g=L0*(a.rand&&a.base<rem?0.6:1); else if(mainD>0){ if(rem-mainD<=20) g=L0*0.16; g+=mainD*0.32*(1+0.35*(CARDS[d.c].pts-1)); } g+=a.ex*0.3; 
          if(a.sn||a.ex){ const sd=a.sn||(a.ch==='bench'?a.ex/0.6:a.ex/1.2); for(let j=a.sn?0:1;j<4;j++){ const y=op.m[j]; if(!y||(j>0&&benchSafe(s,1-q,y,j))) continue; const r=maxHP(s,1-q,y)-y.d; if(REC&&j>0&&sd>=r){ const u=(1-q)*4+j,w=pf*(a.ch||a.sn?1:0.55); if(w>SNK[u]) SNK[u]=w; } if(sd>=r){ const k=loss(j)*(a.ch?1:0.55); g=a.sn?Math.max(g,k):g+k*0.9; } else if(a.sn) g=Math.max(g,sd*0.3); } }
          g*=pf; if(g>best) best=g; if(mainD>=rem&&L0===W.win){ if(g>bL) bL=g; } else if(g>bN) bN=g; } }
      m.e=e0=u0; m.c=c0; } }
  // Gust-Gefahr: verletzte / schwache Bankpokémon
  let gu=0,gL=0; const am=pl.m[0]; if(am&&!(am.st&PAR)&&am.na!==s.turn){ let md=0; for(const a of CARDS[am.c].atks) if(a.n<=eSum(am.e)+1&&a.ed>md) md=a.ed; for(let j=1;j<4;j++){ const y=op.m[j]; if(y&&maxHP(s,1-q,y)-y.d<=md){ if(REC) GUK[(1-q)*4+j]=1; const k=loss(j)*(y.d>0?W.risk:W.risk*0.2); if(k>gu){ gu=k; gL=loss(j)===W.win?1:0; } } } }
  { const l=gL?gu:0,n=gL?0:gu; tL=(Math.max(bL,l)+Math.min(bL,l)*0.3)/W.win; tN=Math.max(bN,n)+Math.min(bN,n)*0.3; }
  return Math.max(best,gu)+Math.min(best,gu)*0.3; }
/* welche Energie aus dem Ablagestapel hilft der Form c am meisten (vom stärksten Angriff aus gedacht)? */
function needFrom(ed,used,have,c){ let bt=-1,bv=0; for(const a of c.atks){ let ms=0; for(const [t,n] of a.cl){ const k=eCnt(have,t); if(k<n) ms+=n-k; } const tot=Math.max(ms,a.n-eSum(have)); if(tot<=0&&!a.scale) continue; for(let t=0;t<8;t++){ if(eCnt(ed,t)-used[t]<=0) continue; const h=eCnt(have,t)<a.ct[t]||(a.n-eSum(have)>ms)||(a.scale&&a.ct[t]>0); if(!h) continue; const v=(a.ed+20)/Math.max(1,tot); if(v>bv){ bv=v; bt=t; } } } return bt; }
function gains(s,q,i,c){ // zusätzliche Energie durch Fähigkeiten im nächsten Zug für Angreifer i (Form c)
  const pl=s.p[q]; let e=0; const add=(t,n)=>{ e=(e+eOne(t)*n)|0; }; const used=[0,0,0,0,0,0,0,0];
  if(c.gain&&!pl.m[i].ao){ const g=c.gain; if(g[0]==='self'||g[0]==='selfA') add(g[1],g[2]); else if(g[0]==='selfR'){ if(eCnt(pl.ed,1)) add(1,1); } else if(g[0]==='mvD'){ let k=0; for(let j=0;j<4;j++) if(pl.m[j]&&j!==i) k+=eCnt(pl.m[j].e,6); if(k) add(6,Math.min(k,8)); } }
  for(let j=0;j<4;j++){ const y=pl.m[j]; if(!y||(j===i&&CARDS[y.c]!==c)) continue; const g=CARDS[y.c].gain; if(!g||!sab(s,y)) continue; if(g[3]>=0&&!isType(c,g[3])) continue;
    if(g[0]==='act') add(g[1],1); else if(g[0]==='actN'){ if(j!==i&&pl.ed){ const t=needFrom(pl.ed,used,safeAdd(pl.m[i].e,e),c); if(t>=0){ add(t,1); used[t]++; } } } else if(g[0]==='mvW'&&!(e>>>8&15&&0)){ let k=0; for(let x=0;x<4;x++) if(pl.m[x]&&x!==i&&isType(CARDS[pl.m[x].c],2)) k+=eCnt(pl.m[x].e,2); if(k) add(2,Math.min(k,6)); } else if(g[0]==='mvP'){ let k=0; for(let x=0;x<4;x++) if(pl.m[x]&&x!==i&&isType(CARDS[pl.m[x].c],4)) k=Math.max(k,eCnt(pl.m[x].e,4)); if(k) add(4,Math.min(k,6)); } }
  return e; }
function atkOK2(s,q,m,a){ if(m.nxT===s.turn&&m.nx===a.ix+1) return false; if(a.req&&!a.req(s,q)) return false; const b=CARDS[m.c].ab; if(b&&b.regi) return atkOK(s,q,m,a); return missing(s,q,m,a)===0; }
const safeAdd=(a,b)=>{ if(!b) return a; let r=0; for(let t=0;t<8;t++) r=(r+eOne(t)*Math.min(15,eCnt(a,t)+eCnt(b,t)))|0; return r; };
function mlp(n,F){ let r=n.b2; const H=n.h,W1=n.w1,B=n.b1,W2=n.w2,L=n.lin; for(let i=0;i<NF;i++) r+=L[i]*F[i]; let k=0; for(let j=0;j<H;j++){ let x=B[j]; for(let i=0;i<NF;i++) x+=W1[k++]*F[i]; if(x>0) r+=W2[j]*x; } return r; }
const sig=x=>1/(1+Math.exp(-(x>3000?30:x<-3000?-30:x/100))); const unsig=q=>100*Math.log(Math.max(1e-6,q)/Math.max(1e-6,1-q));
const pv=x=>x<=0?0:x===1?W.pt1:W.pt2;
function handVal(s,p){ const pl=s.p[p]; let v=0,sup=0,u=0; const seen=[]; for(const c of pl.hand){ if(c<0){ u++; continue; } const C=CARDS[c]; let x=need(s,p,c,seen); seen.push(c); if(C.sub==='Supporter'){ sup++; if(sup>1) x*=0.6; if(sup>2) x*=0.6; } v+=x; } v+=u*W.unk*(u>4?0.85:1); return v*W.hand; }
function need(s,p,ci,seen){ const pl=s.p[p],c=CARDS[ci]; const dup=seen?seen.filter(x=>x===ci).length:0;
  if(isBasic(c)){ const bc=benchCount(pl); if(bc===3) return 3; let v=8+basicPrio(s,p,ci)*0.22; if(bc===0) v+=22; else if(bc===1) v+=4; return v*(dup?0.6:1); }
  if(c.P){ let t=0,g=0; for(let i=0;i<4;i++){ const m=pl.m[i]; if(m&&fits(CARDS[m.c],c)){ t++; g=Math.max(g,pw(ci)-pw(m.c)); } } if(t>dup) return 16+Math.max(0,g)*0.45; if(c.stage===2){ const b=evoFrom.get(c.from); let k=0; if(b) for(let i=0;i<4;i++) if(pl.m[i]&&b.has(CARDS[pl.m[i].c].n)) k++; if(k>dup) return hasCandy(pl)?16+pw(ci)*0.4:13; } return dup||t?4:7; }
  if(c.sub==='Item'){ if(c.n===CN){ let k=0; for(let i=0;i<4;i++) if(pl.m[i]&&pl.list.candy.has(CARDS[pl.m[i].c].n)) k++; if(!k) return 5; for(const x of pl.hand) if(x>=0&&CARDS[x].stage===2&&CARDS[x].P) return 26; return 13; } if(c.play.info&&c.play.auto) return c.play.can(s,p)?11:1; return 7; }
  if(c.sub==='Supporter'){ if(c.name==="Professor's Research") return 14; if(c.name==='Copycat') return 6+Math.min(8,s.p[1-p].hand.length*1.4); if(c.play.info&&!c.play.can(s,p)) return 2; if(c.play.info) return 13; return 10; }
  if(c.sub==='Tool') return 9; return s.stad&&CARDS[s.stad-1].n===c.n?1:7; }
E.cardNeed=(s,p,c)=>need(s,p,c,s.p[p].hand.filter(x=>x===c));
const NF=52; const FV=new Float64Array(NF);
function avgNeed(s,p){ const pl=s.p[p]; const D=pl.deck; if(!D.length) return 0; let v=0; const seen=new Map(); for(const c of D){ let x=seen.get(c); if(x===undefined){ x=need(s,p,c,pl.hand); seen.set(c,x); } v+=x; } return v/D.length; }
function feat(s,p,F){ const o=1-p,me=s.p[p],op=s.p[o]; F.fill(0); F[0]=1; const k=Math.min(2,me.pts)*3+Math.min(2,op.pts); if(k) F[k]=1;
  for(let z=0;z<2;z++){ const q=z?o:p,b=9+z*11; let en=0,bc=0,px=0; for(let i=0;i<4;i++){ const m=s.p[q].m[i]; if(!m){ AS[q*4+i]=0; continue; } AS[q*4+i]=asset(s,q,i,q===p); if(i===0){ F[b]=aP/100; F[b+1]=aH/100; F[b+9]=(m.st&(PSN|BRN))?1:0; F[b+10]=(m.st&(SLP|PAR))?1:(m.st&CNF)?0.5:0; } else { F[b+2]+=aP/100; F[b+3]+=aH/100; if(aP/100>F[b+5]) F[b+5]=aP/100; bc++; } F[b+4]+=aR; en+=eSum(m.e); px+=CARDS[m.c].pts; } F[b+6]=en/5; F[b+7]=bc?0:1; F[b+8]=bc/3; F[46+z]=px/6; }
  if(s.cur===o){ threat(s,o,op.ec,1); F[31]=tL; F[32]=tN/100; s.turn++; threat(s,p,me.en,2); s.turn--; F[33]=tL; F[34]=tN/100; }
  else { threat(s,p,me.ec,2); F[33]=tL; F[34]=tN/100; s.turn++; threat(s,o,op.en,1); s.turn--; F[31]=tL; F[32]=tN/100; }
  let hv=0,u=0,sup=0; const seen=[]; for(const c of me.hand){ if(c<0){ u++; continue; } let x=need(s,p,c,seen); seen.push(c); if(CARDS[c].sub==='Supporter'){ sup++; if(sup>1) x*=0.6; } hv+=x; } F[35]=hv/100; F[36]=u/5; F[37]=u?avgNeed(s,p)*u/100:0; F[38]=sup?1:0; F[39]=me.hand.length/10; F[40]=op.hand.length/10; F[41]=retCost(s,p)/3; F[42]=op.m[0]?retCost(s,o)/3:0; F[43]=me.deck.length/20; F[44]=op.deck.length/20; F[45]=s.turn/30; F[48]=me.bn/100; F[49]=op.bn/100; return F; }

/* ---- Bewertung v2: mehr Merkmale (fehlende Energie, Schadensanteil, Sperren), größeres Netz ---- */
const NF2=95; const FV2=new Float64Array(NF2); // 0..78 wie bisher, 79.. neu (Netze tragen ihre Merkmalszahl in nf)
function itemShare(L){ if(L.is===undefined){ let k=0; for(const c of L.cards) if(CARDS[c].sub==='Item') k++; L.is=k/L.cards.length; } return L.is; }
let rM=0,rD=0;
function ready(s,q,i,extra){ // fehlende Energie des besten Angriffs und erreichbarer Schadensanteil am gegnerischen aktiven Pokémon
  const pl=s.p[q],m=pl.m[i],c=CARDS[m.c],d=s.p[1-q].m[0]; const rem=d?Math.max(10,maxHP(s,1-q,d)-d.d):100; const em=pl.list?pl.list.em:255; let bm=4,bv=-1,bd=0; for(const a of c.atks){ let ms=0,bad=false; for(const [t,n] of a.cl){ const k=eCnt(m.e,t); if(k<n){ if(t<8&&!(em>>t&1)){ bad=true; break; } } } if(bad) continue; ms=missing(s,q,m,a); if(ms>4) ms=4; const x=d?est(s,q,i,a):a.ed; const f=Math.min(1.3,x/rem)+(a.ex?0.08:0); const g=ms<=extra?f:ms===extra+1?f*0.45:f*0.15; if(g>bd) bd=g; const w=fd(a.ed)*RD[ms]; if(w>bv){ bv=w; bm=ms; } } rM=bm; rD=bd; }
function feat2(s,p,F){ const o=1-p,me=s.p[p],op=s.p[o]; F.fill(0); F[0]=1; const k=Math.min(2,me.pts)*3+Math.min(2,op.pts); if(k) F[k]=1; F[9]=s.turn/30; F[10]=Math.min(s.turn,6)/6; F[11]=me.deck.length/20; F[12]=op.deck.length/20; F[13]=me.hand.length/10; F[14]=op.hand.length/10;
  for(let z=0;z<2;z++){ const q=z?o:p,b=31+z*24,pl=s.p[q]; const ex=q===s.cur?(pl.ec>=0?1:0):1; let mb=5,mr=9; for(let i=0;i<4;i++){ const m=pl.m[i]; if(!m){ AS[q*4+i]=0; continue; } const c=CARDS[m.c]; AS[q*4+i]=asset(s,q,i,q===p); const P=aP/100,H=aH/100,R=aR; ready(s,q,i,ex); const rem=maxHP(s,q,m)-m.d;
      if(i===0){ F[b]=P; F[b+1]=H; F[b+2]=rem/200; F[b+3]=c.pts/3; F[b+4]=eSum(m.e)/4; F[b+5]=rM/3; F[b+6]=rD; F[b+7]=(m.st&(PSN|BRN))?1:0; F[b+8]=(m.st&(SLP|PAR))?1:0; F[b+9]=(m.st&CNF)?1:0; const rc=retCost(s,q); F[b+10]=eSum(m.e)>=rc?1:0; F[b+11]=rc/3; }
      else { F[b+13]+=1/3; F[b+14]+=P; if(P>F[b+15]) F[b+15]=P; F[b+16]+=H; if(rD>F[b+17]) F[b+17]=rD; if(rM<mb) mb=rM; F[b+19]+=eSum(m.e)/5; F[b+20]+=c.pts/6; if(rem/100<mr) mr=rem/100; }
      F[b+12]+=R; F[b+22]+=(c.av||0)/50; if(m.t) F[b+23]+=1/3; } F[b+18]=(mb>4?4:mb)/3; F[b+21]=mr>2?2:mr; }
  if(s.cur===o){ threat(s,o,op.ec,1); F[19]=tL; F[20]=tN/100; s.turn++; threat(s,p,me.en,2); s.turn--; F[21]=tL; F[22]=tN/100; }
  else { threat(s,p,me.ec,2); F[21]=tL; F[22]=tN/100; s.turn++; threat(s,o,op.en,1); s.turn--; F[19]=tL; F[20]=tN/100; }
  let hv=0,u=0,sup=0; const seen=[]; for(const c of me.hand){ if(c<0){ u++; continue; } let x=need(s,p,c,seen); seen.push(c); if(CARDS[c].sub==='Supporter'){ sup++; if(sup>1) x*=0.6; } hv+=x; } F[15]=hv/100; F[16]=u/5; F[17]=u?avgNeed(s,p)*u/100:0; F[18]=sup?1:0;
  F[23]=me.bn/100; F[24]=op.bn/100; const tm=s.cur===p?s.turn:s.turn+1,to=s.cur===o?s.turn:s.turn+1; const il=pl=>pl.list?Math.min(1.5,itemShare(pl.list)*(pl.hand.length+1)/1.5):0.5;
  if(op.ni===to||op.nT===to) F[25]=il(op); if(me.ni===tm||me.nT===tm) F[26]=il(me); if(op.ns===to||op.nT===to) F[27]=1; if(me.ns===tm||me.nT===tm) F[28]=1; if(op.nev===to) F[29]=1; if(me.nev===tm) F[30]=1;
  for(let z=0;z<2;z++){ const q=z?o:p,b=79+z*8,pl=s.p[q],L=pl.list; const rec=L?E.recMask(L):0; if(rec&&pl.ed){ let k=0; for(let t=0;t<8;t++) if(rec>>t&1) k+=eCnt(pl.ed,t); F[b]=Math.min(k,5)/3; }
    if(s.stad&&L&&L.cnt.has(s.stad-1)&&!(s.p[1-q].list&&s.p[1-q].list.cnt.has(s.stad-1))) F[b+1]=1;
    let ev=0,rdy=0,two=0,eg=0; for(let i=0;i<4;i++){ const m=pl.m[i]; if(!m) continue; const c=CARDS[m.c]; if(c.stage>0) ev++; if(c.stage===2) two++; if(c.gain) eg++; let ok=false; for(const a of c.atks) if(a.ed>=40&&missing(s,q,m,a)===0){ ok=true; break; } if(ok) rdy++; }
    F[b+2]=ev/3; F[b+3]=two/2; F[b+4]=eg/2; F[b+5]=rdy/3; const d=s.p[1-q].m[0],a0=pl.m[0]; if(d&&a0){ F[b+6]=isWeak(s,1-q,d,a0)?1:0; F[b+7]=hits(s,q)/3; } }
  return F; }
/* Schwäche des Verteidigers gegen den aktiven Angreifer */
function isWeak(s,o,d,a){ const w=CARDS[d.c].weak; return w!==undefined&&w>=0&&isType(CARDS[a.c],w); }
/* wie viele Angriffe braucht das aktive Pokémon (mit einer Energie mehr), um den Gegner zu besiegen? 0 = keiner in Sicht, sonst 3/n */
function hits(s,q){ const pl=s.p[q],m=pl.m[0],d=s.p[1-q].m[0]; const rem=maxHP(s,1-q,d)-d.d; let best=0; for(const a of CARDS[m.c].atks){ if(missing(s,q,m,a)>1) continue; const x=est(s,q,0,a); if(x>best) best=x; } if(best<=0) return 0; return 3/Math.max(1,Math.ceil(rem/best)); }
function mlp2(n,F){ let r=n.b2; const H=n.h,W1=n.w1,B=n.b1,W2=n.w2,L=n.lin,N=n.nf||79; let nz=0; for(let i=0;i<N;i++){ const f=F[i]; if(f!==0){ r+=L[i]*f; NZ[nz++]=i; } } for(let j=0;j<H;j++){ let x=B[j]; const k=j*N; for(let y=0;y<nz;y++){ const i=NZ[y]; x+=W1[k+i]*F[i]; } if(x>0) r+=W2[j]*x; } return r; }
const NZ=new Int32Array(NF2);
E.valF=(ty,F,w)=>{ const n=ty?w.B:w.A; return 1/(1+Math.exp(-(w.v===3?net3(n,F):mlp2(n,F)))); }; // Gewinnchance laut Netz aus fertigen Merkmalen (ty 1 = am Zug)

/* ---- Bewertung v3: jedes Pokémon einzeln (8 Plätze x 24 Merkmale: ich aktiv, ich Bank 1-3, Gegner aktiv, Gegner Bank 1-3) + allgemeine Merkmale ---- */
const K3=24, G3=48, NF3=8*K3+G3; const FV3=new Float64Array(NF3); let uE=0,uM=0;
function formsOf(L,ci){ if(!L.fm) L.fm=new Map(); let r=L.fm.get(ci); if(r) return r; const set=new Set([ci]); const add=x=>{ if(!set.has(x)){ set.add(x); const ev=L.evo.get(CARDS[x].n); if(ev) ev.forEach(add); } }; const c=CARDS[ci]; const ev=L.evo.get(c.n); if(ev) ev.forEach(add); const cd=L.candy.get(c.n); if(cd) cd.forEach(add); r=[...set]; L.fm.set(ci,r); return r; }
/* nützliche Energie (zahlt einen Angriff dieser Karte oder ihrer Entwicklungen) und fehlende Energie bis zum stärksten Angriff */
function useful(s,q,m){ const pl=s.p[q],L=pl.list,e=m.e,sum=eSum(e),em=L?L.em:255; let bu=0,bm=4,bv=-1; const fs=L?formsOf(L,m.c):[m.c]; for(let f=0;f<fs.length;f++){ const c=CARDS[fs[f]]; for(const a of c.atks){ let sat=0,ms=0,bad=false; for(const [t,n] of a.cl){ const k=eCnt(e,t); if(k<n){ if(t<8&&!(em>>t&1)){ bad=true; break; } ms+=n-k; sat+=k; } else sat+=n; } if(bad) continue; const rest=sum-sat; sat+=a.scale?rest:Math.min(rest,a.cc); const tot=Math.max(ms,a.n-sum,0); if(a.ed>0||a.ex>0){ if(sat>bu) bu=sat; const w=fd(a.ed)*(f?0.8:1)+a.ex*0.2; if(w>bv){ bv=w; bm=tot; } } } } uE=bu; uM=bm>4?4:bm; }
function feat3(s,p,F){ const o=1-p,me=s.p[p],op=s.p[o]; F.fill(0); const g=8*K3;
  for(let z=0;z<2;z++){ const q=z?o:p; for(let i=0;i<4;i++){ const m=s.p[q].m[i]; if(!m){ AS[q*4+i]=0; continue; } AS[q*4+i]=asset(s,q,i,q===p); const b=(z*4+i)*K3; F[b+10]=aP/100; } }
  REC=1; if(s.cur===o){ threat(s,o,op.ec,1); F[g+19]=tL; F[g+20]=tN/100; s.turn++; threat(s,p,me.en,2); s.turn--; F[g+21]=tL; F[g+22]=tN/100; }
  else { threat(s,p,me.ec,2); F[g+21]=tL; F[g+22]=tN/100; s.turn++; threat(s,o,op.en,1); s.turn--; F[g+19]=tL; F[g+20]=tN/100; } REC=0;
  for(let z=0;z<2;z++){ const q=z?o:p,pl=s.p[q],d=s.p[1-q].m[0]; const dr=d?maxHP(s,1-q,d)-d.d:999; const own=q===s.cur; const L=pl.list;
    for(let i=0;i<4;i++){ const m=pl.m[i]; if(!m) continue; const b=(z*4+i)*K3,u=q*4+i,c=CARDS[m.c]; const mh=maxHP(s,q,m),rem=mh-m.d; F[b]=1; F[b+1]=rem/100; F[b+2]=m.d/mh; F[b+3]=c.pts/3; const d0=TD0[u],d1=TD1[u],de=TDE[u]; F[b+4]=(d0>250?250:d0)/100; F[b+5]=(d1>250?250:d1)/100; F[b+6]=(de>250?250:de)/100; F[b+7]=d0>=dr?1:0; F[b+8]=d1>=dr?1:0; F[b+9]=de>=dr?1:0;
      useful(s,q,m); const su=eSum(m.e); F[b+11]=uM/4; F[b+12]=uE/4; F[b+13]=(su-uE)/4; F[b+16]=(c.av||0)/50; F[b+17]=c.stage/2; if(m.t) F[b+22]=1; if(c.gain) F[b+23]=1;
      if(!z&&L){ const fs=formsOf(L,m.c); for(let f=1;f<fs.length;f++) if(inHand(pl,fs[f])){ const e=CARDS[fs[f]]; F[b+18]=Math.max(F[b+18],e.stage===c.stage+1||hasCandy(pl)?1:0.4); } }
      if(i===0){ const rc=retCost(s,q); F[b+14]=rc/3; F[b+15]=su>=rc?1:0; F[b+19]=(m.st&(SLP|PAR))?1:0; F[b+20]=(m.st&CNF)?1:0; F[b+21]=(m.st&(PSN|BRN))?1:0; }
      else { F[b+14]=c.ret/3; F[b+15]=m.inp<s.turn?1:0; F[b+19]=SNK[u]; F[b+20]=GUK[u]; F[b+21]=rem<=50?1:0; } } }
  F[g]=1; const k=Math.min(2,me.pts)*3+Math.min(2,op.pts); if(k) F[g+k]=1; F[g+9]=s.turn/30; F[g+10]=Math.min(s.turn,6)/6; F[g+11]=me.deck.length/20; F[g+12]=op.deck.length/20; F[g+13]=me.hand.length/10; F[g+14]=op.hand.length/10;
  let hv=0,un=0,sup=0; const seen=[]; for(const c of me.hand){ if(c<0){ un++; continue; } let x=need(s,p,c,seen); seen.push(c); if(CARDS[c].sub==='Supporter'){ sup++; if(sup>1) x*=0.6; } hv+=x; } F[g+15]=hv/100; F[g+16]=un/5; F[g+17]=un?avgNeed(s,p)*un/100:0; F[g+18]=sup?1:0;
  F[g+23]=me.bn/100; F[g+24]=op.bn/100; const tm=s.cur===p?s.turn:s.turn+1,to=s.cur===o?s.turn:s.turn+1; const il=pl=>pl.list?Math.min(1.5,itemShare(pl.list)*(pl.hand.length+1)/1.5):0.5;
  if(op.ni===to||op.nT===to) F[g+25]=il(op); if(me.ni===tm||me.nT===tm) F[g+26]=il(me); if(op.ns===to||op.nT===to) F[g+27]=1; if(me.ns===tm||me.nT===tm) F[g+28]=1; if(op.nev===to) F[g+29]=1; if(me.nev===tm) F[g+30]=1;
  for(let z=0;z<2;z++){ const q=z?o:p,b=g+31+z*8,pl=s.p[q],L=pl.list; const rec=L?E.recMask(L):0; if(rec&&pl.ed){ let k=0; for(let t=0;t<8;t++) if(rec>>t&1) k+=eCnt(pl.ed,t); F[b]=Math.min(k,5)/3; }
    if(s.stad&&L&&L.cnt.has(s.stad-1)&&!(s.p[1-q].list&&s.p[1-q].list.cnt.has(s.stad-1))) F[b+1]=1; const d=s.p[1-q].m[0],a0=pl.m[0]; if(d&&a0){ F[b+2]=isWeak(s,1-q,d,a0)?1:0; F[b+3]=hits(s,q)/3; if(CARDS[d.c].pts>=3-pl.pts) F[b+4]=1; } if(benchCount(pl)===0) F[b+5]=1;
    const t=q===s.cur&&pl.ec>=0?pl.ec:pl.en; let nu=0; for(let i=0;i<4;i++){ const m=pl.m[i]; if(m&&E.eNeed(s,q,m,t)>0) nu++; } F[b+6]=nu/4; F[b+7]=q===s.cur&&pl.ec>=0?1:0; }
  F[g+47]=s.cur===p?1:0; return F; }
/* Netz v3: Bankplätze laufen durch einen gemeinsamen kleinen Kodierer und werden aufsummiert */
const X3=new Float64Array(4*K3+2*32+G3), Z3=new Int32Array(4*K3+2*32+G3);
function net3(n,F){ const H=n.h,B=n.hb,X=X3; const M=4*K3+2*B+G3; let k=0; for(let i=0;i<K3;i++) X[i]=F[i]; for(let i=0;i<K3;i++) X[K3+i]=F[4*K3+i]; for(let i=0;i<2*K3+2*B;i++) X[2*K3+i]=0;
  for(let z=0;z<2;z++){ const W=z?n.wo:n.wm,bb=z?n.bo:n.bm,r=2*K3+z*K3,h=4*K3+z*B; for(let i=1;i<4;i++){ const f=(z*4+i)*K3; if(F[f]===0) continue; for(let j=0;j<K3;j++) X[r+j]+=F[f+j]; for(let j=0;j<B;j++){ let x=bb[j]; const w=j*K3; for(let y=0;y<K3;y++) x+=W[w+y]*F[f+y]; if(x>0) X[h+j]+=x; } } }
  for(let i=0;i<G3;i++) X[4*K3+2*B+i]=F[8*K3+i]; let nz=0,r=n.b2; const L=n.lin; for(let i=0;i<M;i++) if(X[i]!==0){ r+=L[i]*X[i]; Z3[nz++]=i; }
  const W1=n.w1,b1=n.b1,w2=n.w2; for(let j=0;j<H;j++){ let x=b1[j]; const w=j*M; for(let y=0;y<nz;y++){ const i=Z3[y]; x+=W1[w+i]*X[i]; } if(x>0) r+=w2[j]*x; } return r; }
/* Netz v4: wie v3, dazu je Pokémon auf dem Feld ein gelernter Kartenvektor (d1) und je Deckliste ein Vektor (d2) */
const X4=new Float64Array(1024), Z4=new Int32Array(1024);
function n4prep(n){ const ix=new Int32Array(CARDS.length).fill(-1); n.qs.forEach((q,r)=>{ const c=BYQ.get(q); if(c) ix[c.i]=r; }); n._ix=ix; n._em=Float64Array.from(n.em); n._ed=Float64Array.from(n.ed); for(const k of ['w1','b1','w2','lin','wm','bm','wo','bo']) n['_'+k]=Float64Array.from(n[k]); n._dv=new WeakMap(); }
function deckVec(n,L){ let v=n._dv.get(L); if(v) return v; const D=n.d2; v=new Float64Array(D); for(const c of L.cards){ const r=n._ix[c]; if(r>=0) for(let j=0;j<D;j++) v[j]+=0.2*n._ed[r*D+j]; } n._dv.set(L,v); return v; }
function net4(n,s,p,F){ if(!n._ix) n4prep(n); const o=1-p,H=n.h,B=n.hb,D1=n.d1,D2=n.d2,K4=K3+D1,X=X4,ix=n._ix,em=n._em; const hb=4*K4,hg=hb+2*B,hd=hg+G3,M=hd+2*D2; for(let i=0;i<hg;i++) X[i]=0;
  for(let z=0;z<2;z++){ const pl=s.p[z?o:p]; const a=z*K4,f0=z*4*K3; for(let i=0;i<K3;i++) X[a+i]=F[f0+i]; { const m=pl.m[0]; const r=m?ix[m.c]:-1; if(r>=0) for(let j=0;j<D1;j++) X[a+K3+j]=em[r*D1+j]; }
    const W=z?n._wo:n._wm,bb=z?n._bo:n._bm,r0=(2+z)*K4,h=hb+z*B; for(let i=1;i<4;i++){ const f=(z*4+i)*K3; if(F[f]===0) continue; const m=pl.m[i]; const r=m?ix[m.c]:-1; for(let j=0;j<K3;j++) X[r0+j]+=F[f+j]; if(r>=0) for(let j=0;j<D1;j++) X[r0+K3+j]+=em[r*D1+j]; for(let j=0;j<B;j++){ let x=bb[j]; const w=j*K4; for(let y=0;y<K3;y++) x+=W[w+y]*F[f+y]; if(r>=0) for(let y=0;y<D1;y++) x+=W[w+K3+y]*em[r*D1+y]; if(x>0) X[h+j]+=x; } }
    const L=pl.list; if(L){ const v=deckVec(n,L); for(let j=0;j<D2;j++) X[hd+z*D2+j]=v[j]; } else for(let j=0;j<D2;j++) X[hd+z*D2+j]=0; }
  for(let i=0;i<G3;i++) X[hg+i]=F[8*K3+i]; let nz=0,r=n.b2; const L=n._lin; for(let i=0;i<M;i++) if(X[i]!==0){ r+=L[i]*X[i]; Z4[nz++]=i; }
  const W1=n._w1,b1=n._b1,w2=n._w2; for(let j=0;j<H;j++){ let x=b1[j]; const w=j*M; for(let y=0;y<nz;y++){ const i=Z4[y]; x+=W1[w+i]*X[i]; } if(x>0) r+=w2[j]*x; } return r; }
/* Derselbe Rechenkern in WebAssembly mit SIMD (wasm/netz.c); ohne Unterstützung rechnet net4 in JavaScript */
const WKERN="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AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";
let WX=null, WF=FV3, WC=null; const WDS=512; /* WF = Merkmalspuffer im WASM-Speicher, WC = Kartenzeilen, WDS = Deckplätze je Netz */
function wAlloc(bytes){ const a=WX.top; WX.top=(a+bytes+15)&~15; const need=WX.top-WX.mem.buffer.byteLength; if(need>0){ WX.mem.grow(Math.ceil(need/65536)+64); } if(WX.buf!==WX.mem.buffer){ WX.buf=WX.mem.buffer; WX.f=new Float32Array(WX.buf); WX.i=new Int32Array(WX.buf); WF=new Float32Array(WX.buf,WX.fp,NF3); WC=new Int32Array(WX.buf,WX.cp,8); } return a; }
function wInit(){ if(WX!==null) return WX; WX=false; try{ if(typeof WebAssembly==='undefined'||(typeof process!=='undefined'&&process.env&&process.env.OHNEWASM)) return WX; const bin=typeof atob==='function'?Uint8Array.from(atob(WKERN),c=>c.charCodeAt(0)):Uint8Array.from(Buffer.from(WKERN,'base64')); const mem=new WebAssembly.Memory({initial:128,maximum:16384}); const I=new WebAssembly.Instance(new WebAssembly.Module(bin),{env:{memory:mem}}); const hb=(I.exports.__heap_base.value+15)&~15; WX={ev:I.exports.ev,mem,buf:null,fp:hb,cp:hb+NF3*4,top:hb+NF3*4+64}; wAlloc(16); }catch(e){ WX=false; } return WX; }
function wPrep(n){ if(!n._ix) n4prep(n); const H=n.h,B=n.hb,D1=n.d1,D2=n.d2,K4=K3+D1,hb=4*K4,hg=hb+2*B,hd=hg+G3,M=hd+2*D2,R=n.qs.length+1,S=H+4,N0=4*K3+2*B+G3; const w1=n._w1,L=n._lin,em=n._em; const P={}; const al=(k,m)=>P[k]=wAlloc(m*4);
  al('st',16); al('b1',H); al('w2',H); al('W',N0*H); al('lin',N0); for(let z=0;z<2;z++){ al('enc'+z,K3*B); al('act'+z,R*S); al('ben'+z,R*S); al('encb'+z,R*B); al('dk'+z,(WDS+1)*S); }
  const f=WX.f,I=WX.i; const o=k=>P[k]>>2; for(let j=0;j<H;j++){ f[o('b1')+j]=n._b1[j]; f[o('w2')+j]=n._w2[j]; }
  const col=(k,c)=>{ for(let j=0;j<H;j++) f[o('W')+k*H+j]=w1[j*M+c]; f[o('lin')+k]=L[c]; }; for(let q=0;q<4;q++) for(let i=0;i<K3;i++) col(q*K3+i,q*K4+i); for(let j=0;j<2*B;j++) col(4*K3+j,hb+j); for(let i=0;i<G3;i++) col(4*K3+2*B+i,hg+i);
  for(let z=0;z<2;z++){ const W=z?n._wo:n._wm,bb=z?n._bo:n._bm; for(let y=0;y<K3;y++) for(let j=0;j<B;j++) f[o('enc'+z)+y*B+j]=W[j*K4+y];
    for(let r=0;r<R;r++){ const e=(r-1)*D1; for(const [k,c0] of [['act'+z,z*K4+K3],['ben'+z,(2+z)*K4+K3]]){ const a=o(k)+r*S; for(let j=0;j<H;j++){ let x=0; if(r) for(let y=0;y<D1;y++) x+=em[e+y]*w1[j*M+c0+y]; f[a+j]=x; } let l=0; if(r) for(let y=0;y<D1;y++) l+=em[e+y]*L[c0+y]; f[a+H]=l; }
      for(let j=0;j<B;j++){ let x=bb[j]; if(r) for(let y=0;y<D1;y++) x+=W[j*K4+K3+y]*em[e+y]; f[o('encb'+z)+r*B+j]=x; } } for(let j=0;j<S;j++) f[o('dk'+z)+j]=0; }
  I.set([H,B,P.b1,P.w2,P.W,P.lin,P.enc0,P.enc1,P.act0,P.act1,P.ben0,P.ben1,P.encb0,P.encb1],P.st>>2); f[(P.st>>2)+14]=n.b2; const ix=new Int32Array(CARDS.length); for(let i=0;i<ix.length;i++) ix[i]=n._ix[i]+1;
  return n._w={p:P.st,ix,dk:[P.dk0,P.dk1],m:[new WeakMap(),new WeakMap()],g:[0,0],l:[null,null],a:[P.dk0,P.dk1],H,D2,M,hd,S}; }
/* Zeiger auf den vorgerechneten Deckvektor (Ring aus WDS Plätzen) */
function wDeck(n,w,z,L){ if(!L) return w.dk[z]; if(w.l[z]===L) return w.a[z]; let x=w.m[z].get(L); if(!x||w.g[z]-x.g>=WDS){ const g=w.g[z]++; x={g,a:w.dk[z]+(1+g%WDS)*w.S*4}; w.m[z].set(L,x); const v=deckVec(n,L),f=WX.f,a=x.a>>2,c0=w.hd+z*w.D2; for(let j=0;j<w.H;j++){ let y=0; for(let q=0;q<w.D2;q++) y+=v[q]*n._w1[j*w.M+c0+q]; f[a+j]=y; } let l=0; for(let q=0;q<w.D2;q++) l+=v[q]*n._lin[c0+q]; f[a+w.H]=l; } w.l[z]=L; return w.a[z]=x.a; }
function wnet(n,s,p){ const w=n._w||wPrep(n); const a=s.p[p],b=s.p[1-p],ix=w.ix; const d0=wDeck(n,w,0,a.list),d1=wDeck(n,w,1,b.list); for(let i=0;i<4;i++){ let m=a.m[i]; WC[i]=m?ix[m.c]:0; m=b.m[i]; WC[4+i]=m?ix[m.c]:0; } return WX.ev(w.p,WX.fp,d0,d1,WX.cp); }
/* gepacktes Netz (Int16 mit Maßstab in base64, siehe tool/netzpack.js) auspacken */
E.entpacken=w=>{ if(!w||!w.pk) return w; const F=([m,b])=>{ const u=typeof atob==='function'?Uint8Array.from(atob(b),c=>c.charCodeAt(0)):Uint8Array.from(Buffer.from(b,'base64')); const i=new Int16Array(u.buffer,0,u.length>>1),f=new Float64Array(i.length); for(let k=0;k<i.length;k++) f[k]=i[k]*m; return f; }; const N=n=>Object.fromEntries(Object.entries(n).map(([k,v])=>[k,Array.isArray(v)&&typeof v[1]==='string'?F(v):v])); return {v:w.v,fx:w.fx||0,A:N(w.A),B:N(w.B)}; };
E.netTest=(n,s,p)=>{ if(!wInit()) return null; feat3(s,p,FV3); const x=net4(n,s,p,FV3); if(!n._w) wPrep(n); WF.set(FV3); return [x,wnet(n,s,p)]; };
/* Gewinnchance der Stellung aus Sicht von p laut Netz w (v3 oder v4), ty 1 = p ist am Zug */
E.net4raw=(n,s,p,F)=>net4(n,s,p,F);
E.valS=(t,p,w,ty)=>{ if(ty===undefined) ty=t.cur===p?1:0; feat3(t,p,FV3); const n=ty?w.B:w.A; return 1/(1+Math.exp(-(w.v===4?net4(n,t,p,FV3):net3(n,FV3)))); };
let LW=null; // {A:Gewichte wenn Gegner am Zug, B:wenn selbst am Zug}
/* angekündigter Schaden (Blumentrick u. ä.), den das Netz nicht sieht: Stellung mit sofort eingetretenem Schaden zu 65 % mitbewerten */
const pend=s=>{ for(let q=0;q<2;q++){ const pl=s.p[q]; if(pl.spots.length||(pl.m[0]&&pl.m[0].dlT>=s.turn)) return true; } return false; };
function evalS(s,p){ if(s.over||!LW||!(LW.v>=3)||!pend(s)) return evalN(s,p); const x=evalN(s,p); const t=clone(s); for(let q=0;q<2;q++){ const pl=t.p[q]; for(const z of pl.spots){ const m=pl.m[z.i]; if(m&&(z.d>900||!benchSafe(t,q,m,z.i))) m.d+=z.d; } pl.spots=NOM; const a=pl.m[0]; if(a&&a.dlT>=t.turn){ a.d+=a.dl; a.dlT=0; } } checkKO(t,null,t.cur); return unsig(0.35*sig(x)+0.65*sig(evalN(t,p))); }
/* Spielstil je Spieler, nur für Trainingspartien: Lieblingsangreifer (f, Linie ln, Angriff at) mit Energie versorgen (be), aktiv angreifen (ba), Schaden machen (bd). So lernt das Netz auch Pläne kennen, die es sonst nie ausprobiert. */
let STY=[null,null];
function stil(s,p,y){ const pl=s.p[p],op=s.p[1-p]; let v=0,bp=0; for(let i=0;i<4;i++){ const m=pl.m[i]; if(!m) continue; const n=CARDS[m.c].n; if(!y.ln.includes(n)) continue; const x=1-Math.min(y.at.n,missing(s,p,m,y.at))/y.at.n; if(x>bp) bp=x; if(i===0&&n===y.f) v+=x>=1?y.ba:y.ba*0.3*x; } v+=y.be*bp; if(y.bd){ let d=pl.pts*10; for(let i=0;i<4;i++) if(op.m[i]) d+=op.m[i].d/10; v+=y.bd*d; } return v; }
function evalN(s,p){ const v=evalN0(s,p),y=STY[p]; return y&&!s.over?v+stil(s,p,y):v; }
function evalN0(s,p){ const o=1-p; if(s.over) return s.win===p?100000-s.turn*50:s.win===o?-100000+s.turn*50:-9000;
  if(LW&&LW.v===4){ const n=s.cur===o?LW.A:LW.B; if(WX||wInit()){ if(!n._w) wPrep(n); feat3(s,p,WF); return wnet(n,s,p)*100; } feat3(s,p,FV3); return net4(n,s,p,FV3)*100; }
  if(LW&&LW.v===3){ feat3(s,p,FV3); return net3(s.cur===o?LW.A:LW.B,FV3)*100; }
  if(LW&&LW.v===2){ feat2(s,p,FV2); if(LW.e){ let r=0; for(const n of LW.e) r+=mlp2(s.cur===o?n.A:n.B,FV2); return r/LW.e.length*100; } return mlp2(s.cur===o?LW.A:LW.B,FV2)*100; }
  if(LW){ feat(s,p,FV); const w=s.cur===o?LW.A:LW.B; if(w.h) return mlp(w,FV)*100; let v=0; for(let i=0;i<NF;i++) v+=w[i]*FV[i]; return v*100; }
  const me=s.p[p],op=s.p[o]; let v=pv(me.pts)-pv(op.pts);
  for(let q=0;q<2;q++) for(let i=0;i<4;i++){ const m=s.p[q].m[i]; if(m){ const x=asset(s,q,i,q===p); AS[q*4+i]=x; v+=q===p?x:-x*W.opp; } else AS[q*4+i]=0; }
  if(s.cur===o){ const t1=threat(s,o,op.ec,1); v-=t1*W.thr; s.turn++; const t2=threat(s,p,me.en,2); s.turn--; v+=t2*W.my; }
  else { const t2=threat(s,p,me.ec,2); v+=t2*W.thr; s.turn++; const t1=threat(s,o,op.en,1); s.turn--; v-=t1*W.my; }
  v+=handVal(s,p)-op.hand.length*W.ohand+me.bn-op.bn; v-=retCost(s,p)*W.ret; return v; }
// ------------ Gezwungene Wahl eines neuen aktiven Pokémon ------------
let CHQ=[0,0],PLW=[null,null]; /* je Spieler: Nachrücker per Netz wählen, eigenes Netz */
function netChoose(s,q,L,why){ const w=s.sim?LW:(PLW[q]||LW); if(!w||!(w.v>=3)) return -1; if(!s.p[1-q].m[0]) return -1; /* beide aktiven Plätze leer */ const keep=LW; LW=w; const pl=s.p[q]; const a0=pl.m[0]; let b=L[0],bv=-1e18; for(const i of L){ const m=pl.m[i]; pl.m[0]=m; pl.m[i]=null; const t=clone(s); pl.m[0]=a0; pl.m[i]=m; t.sim=1; if(why==='ko'&&!t.over){ if(INE>0){ t.turn++; t.cur=1-t.cur; t.p[t.cur].ec=t.p[t.cur].en; } else if(INA>0) endTurn(t); } const v=evalC(t,q); if(v>bv){ bv=v; b=i; } } LW=keep; return b; }
E.setChooser((s,q,L,why)=>{ if(L.length<2) return L[0]; if(s===HS&&q===0) return HF(s,L,why); if(CHQ[q]&&V2){ const x=netChoose(s,q,L,why); if(x>=0) return x; } const pl=s.p[q],op=s.p[1-q]; const mineNext=q!==s.cur&&why==='ko'; let b=L[0],bv=-1e9; const a0=pl.m[0]; const T=s.turn;
  for(const i of L){ const m=pl.m[i],c=CARDS[m.c]; pl.m[0]=m; pl.m[i]=null; const rem=maxHP(s,q,m)-m.d; let v=rem*0.12-c.pts*6-c.ret*2;
    if(op.m[0]){ let md=0; const o=op.m[0]; const e0=o.e; if(op.ec>=0||mineNext) o.e=(o.e+eOne(mineNext?op.en:op.ec))|0; for(const a of CARDS[o.c].atks) if(missing(s,1-q,o,a)===0){ const x=est(s,1-q,0,a); if(x>md) md=x; } o.e=e0; if(o.st&PAR||(q!==s.cur&&!mineNext&&o.na===s.turn)) md=0;
      if(md>=rem) v-=(c.pts*70+(3-op.pts<=c.pts?400:0)+pw(m.c)*0.4)*(mineNext?0.7:1); else v-=md*0.15;
      s.turn=T+(mineNext?1:2); let my=0; const e1=m.e; m.e=(e1+eOne(pl.en))|0; const R=maxHP(s,1-q,o)-o.d; for(const a of c.atks) if(missing(s,q,m,a)===0){ const x=est(s,q,0,a)+a.ex*0.3; const y=x>=R?70+CARDS[o.c].pts*60+(3-pl.pts<=CARDS[o.c].pts?500:0):x*0.5; if(y>my) my=y; } m.e=e1; s.turn=T; v+=my*(mineNext?1:0.6); }
    pl.m[0]=a0; pl.m[i]=m; if(v>bv){bv=v;b=i;} } return b; });
// ------------ Zugsuche ------------
function hash(s,p){ let a=s.stad*7919+s.cur|0,b=17; const mix=x=>{ a=Math.imul(a^x,0x9E3779B1); a^=a>>>15; b=Math.imul(b+x|0,0x85EBCA6B); b^=b>>>13; };
  for(let q=0;q<2;q++){ const pl=s.p[q]; for(let i=0;i<4;i++){ const m=pl.m[i]; if(!m){ mix(i+1); continue; } mix(m.c*31+m.d); mix(m.e); mix(m.t*64+m.st+(m.u===s.turn?32:0)+m.t2*7); mix((m.mv===s.turn?1:0)+(m.bo|0)*2+m.sb*3+m.rd*5); } mix(pl.pts); }
  const pl=s.p[p]; let h=0; for(const c of pl.hand) h=h+Math.imul(c+7,0x27D4EB2F)|0; mix(h); mix((pl.sup===s.turn?1:0)+(pl.rt===s.turn?2:0)+(pl.sta===s.turn?4:0)+(pl.ust===s.turn?8:0)+pl.xs*16+(pl.ec+1)*256+pl.mods.length*4096+pl.prot.length*65536+pl.cm.length*262144+(pl.will===s.turn?1048576:0)); mix(s.p[1-p].hand.length*31+pl.bn); return a*2097152+(b>>>11); }
/* Zählt bei diesem Pokémon schon, dass irgendeine Ausrüstung angelegt ist (Mimigma, Absol …), oder zählt ein Angreifer des Decks alle Ausrüstungen (Dedenne ex, Emolga)? */
const txt=C=>C.atks.map(a=>a.text||'').join(' ')+' '+(C.ab?C.ab.t||'':'');
function willT(pl,C){ if(C.wt===undefined) C.wt=/this Pokémon has a Pokémon Tool attached/.test(txt(C))?1:0; if(C.wt) return 1; const L=pl.list; if(!L) return 0; if(L.wt===undefined) L.wt=L.cards.some(c=>CARDS[c].P&&/for each Pokémon Tool attached to all of your Pokémon/.test(txt(CARDS[c])))?1:0; return L.wt; }
function acts(s,p,alle){ /* alle=1: auch erlaubte Aktionen, die die Suche als nutzlos auslässt */ const pl=s.p[p],op=s.p[1-p]; const r=[]; const seen=new Set(); const it=itemOK(s,p),su=supOK(s,p); const act=pl.m[0]; if(!act) return r; let ready=false; for(const a of CARDS[act.c].atks) if(missing(s,p,act,a)<=(pl.ec>=0?1:0)) { ready=true; break; }
  let nt=-1; const free=freeSlot(pl)>0;
  for(const ci of pl.hand){ if(ci<0||seen.has(ci)) continue; seen.add(ci); const c=CARDS[ci];
    if(isBasic(c)){ if(free){ if(c.onb&&c.onb.opt){ r.push([BENCH,ci,1]); r.push([BENCH,ci,0]); } else if(!s.nob) r.push([BENCH,ci,0]); } }
    else if(c.P){ for(let i=0;i<4;i++){ const m=pl.m[i]; if(m&&fits(CARDS[m.c],c)&&evoOK(s,p,i,m)) r.push([EVO,ci,i]); } }
    else if(c.sub==='Item'){ if(!it) continue; if(c.n===CN){ for(const x of pl.hand) if(x>=0&&CARDS[x].P&&CARDS[x].stage===2){ const b=evoFrom.get(CARDS[x].from); if(b) for(let i=0;i<4;i++){ const m=pl.m[i]; if(m&&b.has(CARDS[m.c].n)&&s.turn>2&&m.inp<s.turn&&evoOK(s,p,i,m)) r.push([CANDY,x,i]); } } }
      else if(c.play.can(s,p)&&(alle||!(c.play.pre&&!ready))) tgPush(r,s,p,ci,c); }
    else if(c.sub==='Supporter'){ if(su&&c.play.can(s,p)&&(alle||!(c.play.pre&&!ready))) tgPush(r,s,p,ci,c); }
    else if(c.sub==='Tool'){ if(pl.nT===s.turn) continue; if(nt<0) nt=noTools(s)?1:0; if(nt) continue; const f=E.TU[c.n]; for(let i=0;i<4;i++){ const m=pl.m[i]; if(!m) continue; const C=CARDS[m.c]; if(m.t&&!(C.ab&&C.ab.two&&!m.t2)) continue; const v=f&&!alle?f(C,i)||((E.EVOFIX&16)&&willT(pl,C)):1; if(v) r.push([TOOL,ci,i]); } }
    else if(c.sub==='Stadium'){ if(stadOK(s,p,ci)) r.push([STAD,ci]); } }
  if(pl.ec>=0) for(let i=0;i<4;i++){ const m=pl.m[i]; if(m&&!(i===0&&pl.nea===s.turn)&&!CARDS[m.c].fossil) r.push([EN,i]); }
  for(let i=0;i<4;i++){ const m=pl.m[i]; if(!m) continue; const c=CARDS[m.c]; if(!c.act||(c.act.once&&m.u===s.turn)||!sab(s,m)) continue; if(!c.act.can(s,p,i)) continue; if(c.act.tg){ for(const t of c.act.tg(s,p,i)) r.push([AB,i,t]); } else r.push([AB,i,0]); }
  if(canRet(s,p)) for(let i=1;i<4;i++) if(pl.m[i]) r.push([RET,i]);
  if(s.stad&&pl.ust!==s.turn){ const u=CARDS[s.stad-1].use; if(u&&u.can(s,p)) r.push([USE]); }
  return r; }
function tgPush(r,s,p,ci,c){ const q=c.play; if(q.tg){ for(const t of q.tg(s,p)) r.push([TR,ci,t]); } else r.push([TR,ci,0]); }
function attacks(s,p){ const pl=s.p[p],m=pl.m[0],r=[]; if(!m||(m.st&(SLP|PAR))||m.na===s.turn) return r; const L=attackList(s,p,m); const op=s.p[1-p]; for(let k=0;k<L.length;k++){ const a=L[k]; if(!atkOK(s,p,m,a)) continue; if(a.ch){ let any=false; for(let i=a.ch==='bench'?1:0;i<4;i++) if(op.m[i]&&!(a.ch==='dam'&&!op.m[i].d)){ r.push([ATK,k,i]); any=true; } if(!any) r.push([ATK,k,-1]); } else r.push([ATK,k,-1]); } return r; }
const CFG={beam:6,depth:9,smp:4,maxN:260};
function term(s,p,a,smp){ // Wert nach Angriff + Zugende
  const at=a[0]===ATK; let n=1,zz=false; if(at){ const L=attackList(s,p,s.p[p].m[0]); const k=L[a[1]]; zz=!!k.rand; if(k.rand||s.p[p].m[0].st&CNF||(s.p[p].m[0].fl>=s.turn&&s.p[p].m[0].fl)) n=smp; else { const d=s.p[1-p].m[0]; const b=d&&CARDS[d.c].ab; if(b&&(b.cPrev||b.cRed||b.guts||b.koKO||b.noPt)) n=smp; } }
  if(n>1&&MZ) return termZ(s,p,a,zz);
  let v=0; for(let i=0;i<n;i++){ const t=clone(s); if(at){ doAttack(t,p,a[1],a[2]); } if(!t.over) endTurn(t); const x=evalC(t,p); if(n===1) return x; v+=LW?sig(x):x; } return LW?unsig(v/n):v/n; }
/* Zufallsangriffe genau statt mit wenigen Proben: alle Münzfälle (bis MZ Würfe) mit ihrer Wahrscheinlichkeit; Angriffe mit Zufallszielen mit MR Proben. Gleiche Zufallszahlen für alle Zweige eines Zuges (CRS), damit die Suche nicht den Zweig mit der glücklichsten Probe wählt. */
let MZ=0,MR=4,CRS=1; const PW2=[1,0.5,0.25,0.125,0.0625,0.03125];
function termZ(s,p,a,zz){ const back=E.getSeed(); const P=[]; let v=0,r=0,any=false; for(;;){ E.setSeed(CRS+r*7919); E.flips(P,MZ); const t=clone(s); doAttack(t,p,a[1],a[2]); if(!t.over) endTurn(t); E.flips(null); const x=evalC(t,p); if(P.length) any=true; v+=PW2[P.length]*(LW?sig(x):x); r++; let k=P.length-1; while(k>=0&&P[k]===0) k--; if(k<0) break; P[k]=0; P.length=k+1; }
  if(!any&&zz){ for(;r<MR;r++){ E.setSeed(CRS+r*7919); const t=clone(s); doAttack(t,p,a[1],a[2]); if(!t.over) endTurn(t); const x=evalC(t,p); v+=LW?sig(x):x; } v/=r; }
  E.setSeed(back); return LW?unsig(v):v; }
/* Schlaf nach Zugende: jeder Schläfer wacht mit 50 % auf (in der Vorausschau bleibt er sonst sicher liegen) */
function evalC(t,p){ if(t.over||!V2) return evalS(t,p); const a=t.p[0].m[0],b=t.p[1].m[0]; const A=a&&(a.st&SLP)?a:null,B=b&&(b.st&SLP)?b:null; if(!A&&!B) return evalS(t,p); const x1=evalS(t,p); const m=A||B; const w=m.slE?0.25:0.5; m.st&=~SLP; const x2=evalS(t,p); m.st|=SLP; return LW?unsig(sig(x1)*(1-w)+sig(x2)*w):x1*(1-w)+x2*w; }
function wake(t){ if(!V2||t.over) return; for(let q=0;q<2;q++){ const m=t.p[q].m[0]; if(m&&(m.st&SLP)&&rnd()<(m.slE?0.25:0.5)){ m.st&=~SLP; m.slE=0; } } }
function plan(s,p,cfg){ cfg=cfg||CFG; MZ=cfg.mz||0; if(MZ){ MR=cfg.mr||4; CRS=(rnd()*2147483000)|0||1; } LW=cfg.lw===undefined?E.LW||null:cfg.lw; if(LW&&LW.fx) E.EVOFIX|=LW.fx; V2=cfg.v2===undefined?1:cfg.v2; if(cfg.hook&&!s.sim){ const r=cfg.hook(s,p,cfg); if(r) return r; } /* hook: Zugwahl von außen, sim/ausspiel.js */ if(cfg.ds&&cfg.eps&&rnd()<cfg.eps){ const top=[]; top.k=6; const b=plan1(s,p,cfg,top); if(top.length>1&&b.v<50000){ const C=top[ri(top.length)]; return {v:C.v,seq:C.n.q.concat([C.a]),nodes:b.nodes,s:C.n.s,a:C.a}; } return b; } if(cfg.ds){ const r=planD(s,p,cfg); if(!cfg.ply2||r.draw||r.v>50000) return r; } if(cfg.ply2) return plan2(s,p,cfg); if(cfg.eps&&rnd()<cfg.eps){ const top=[]; top.k=6; const b=plan1(s,p,cfg,top); if(top.length>1&&b.v<50000){ const C=top[ri(top.length)]; return {v:C.v,seq:C.n.q.concat([C.a]),nodes:b.nodes,s:C.n.s,a:C.a}; } return b; } return plan1(s,p,cfg); }
function plan1(s,p,cfg,top,DI){ const R=clone(s); R.sim=1; R.nob=0; let best={v:-1e18,seq:null}; const note=DI?(n,v,q)=>{ const k=n.inf; if(k===undefined){ if(v>DI.v0){ DI.v0=v; DI.q0=q; } } else { const x=DI.m.get(k.key); if(!x) DI.m.set(k.key,{v,pre:k.pre,s:k.s,a:k.a}); else if(v>x.v){ x.v=v; x.pre=k.pre; x.s=k.s; x.a=k.a; } } }:null; const seen=new Set([hash(R,p)]); let nodes=0;
  const scoreN=(n)=>{ let bv=-1e18; if(n.s.over){ bv=evalS(n.s,p); if(bv>best.v) best={v:bv,seq:n.q}; if(note) note(n,bv,n.q); return bv; } if(n.s.done){ const t=clone(n.s); endTurn(t); bv=evalC(t,p); if(bv>best.v) best={v:bv,seq:n.q}; if(note) note(n,bv,n.q); return bv; }
    let L=attacks(n.s,p); if(L.length>5) L=L.slice(0,5); for(const a of L){ const v=term(n.s,p,a,cfg.smp); if(v>bv) bv=v; if(top) push(top,v,n,a); if(v>best.v) best={v,seq:n.q.concat([a]),s:n.s,a}; if(note) note(n,v,n.q.concat([a])); } const v=term(n.s,p,[END],1); if(v>bv) bv=v; if(top) push(top,v,n,[END]); if(v>best.v) best={v,seq:n.q.concat([[END]]),s:n.s,a:[END]}; if(note) note(n,v,n.q.concat([[END]])); return bv; };
  let beam=[{s:R,q:[],v:0}]; beam[0].v=scoreN(beam[0]);
  for(let d=0;d<cfg.depth&&beam.length;d++){ const nx=[]; for(const n of beam){ if(n.s.over||n.s.done) continue; for(const a of acts(n.s,p)){ const c=clone(n.s); apply(c,p,a); const h=hash(c,p); if(seen.has(h)) continue; seen.add(h); nodes++; const k={s:c,q:n.q.concat([a]),v:0}; if(DI){ if(n.inf) k.inf=n.inf; else if(drawAct(n.s,p,a)) k.inf={key:a[0]*100000+(a[0]===AB?n.s.p[p].m[a[1]].c:a[1]|0),pre:n.q,s:n.s,a}; } k.v=scoreN(k); nx.push(k); if(nodes>=cfg.maxN) break; } if(nodes>=cfg.maxN) break; }
    nx.sort((a,b)=>b.v-a.v); beam=nx.slice(0,cfg.beam); if(nodes>=cfg.maxN) break; }
  best.nodes=nodes; return best; }
/* zieht oder sucht diese Aktion Karten? */
function drawAct(s,p,a){ const i=isInfo(a); if(i===true) return true; if(i===2){ const m=s.p[p].m[a[1]]; const c=m&&CARDS[m.c].act; return !!(c&&c.draw); } return false; }
/* Ziehen ehrlich bewerten: für jede Zieh-Aktion K mögliche Nachziehkarten auslosen und den restlichen Zug damit durchrechnen */
function planD(s,p,cfg){ const DI={v0:-1e18,q0:null,m:new Map()}; const b=plan1(s,p,cfg,null,DI); if(!DI.m.size||b.v>50000) return b; const K=cfg.ds,K2={beam:cfg.db||2,depth:cfg.dd||5,smp:1,maxN:cfg.dn||40}; const g=LW?sig:(x=>x); const C=[...DI.m.values()].sort((x,y)=>y.v-x.v).slice(0,cfg.dk||3); const sd=[]; for(let z=0;z<K;z++) sd.push(ri(2147483646)+1); const back=ri(2147483646)+1;
  let bb=DI.q0?{v:g(DI.v0),seq:DI.q0}:{v:-1e18,seq:null}; for(const c of C){ let v=0; for(let z=0;z<K;z++){ E.setSeed(sd[z]); const t=clone(c.s); t.sim=0; apply(t,p,c.a); t.sim=1; auto(t,p); const r=t.over?{v:evalS(t,p)}:plan1(t,p,K2); v+=g(r.v); } v/=K; if(v>bb.v) bb={v,seq:c.pre.concat([c.a]),draw:1}; } E.setSeed(back); return bb.seq?{v:LW?unsig(Math.min(0.99999,Math.max(1e-5,bb.v))):bb.v,seq:bb.seq,nodes:b.nodes,draw:bb.draw}:b; }
function push(top,v,n,a){ if(top.length>=top.k&&v<=top[top.length-1].v) return; const key=a[0]+','+a[1]+','+a[2]+'|'+ssig(n.s); for(const x of top) if(x.key===key){ if(v>x.v){ x.v=v; x.n=n; x.a=a; top.sort((p,q)=>q.v-p.v); } return; } top.push({v,n,a,key}); top.sort((p,q)=>q.v-p.v); if(top.length>top.k) top.length=top.k; }
function ssig(s){ let r=''; for(let q=0;q<2;q++) for(let i=0;i<4;i++){ const m=s.p[q].m[i]; r+=m?m.c+'.'+m.d+'.'+m.e+'.'+m.t+'.'+m.st+';':'-;'; } return r+s.p[s.cur].hand.length; }
const FAST={beam:3,depth:6,smp:1,maxN:70};
/* Zwei Züge tief: beste Antwort des Gegners mit zufällig verteilter (unbekannter) Hand. cfg.sh = Kandidatenzahl je Handstichprobe (z. B. [6,4,3,2]); ohne sh rechnet jede der m Stichproben alle k Kandidaten */
function antwort(C,p,P,sd,cfg,z,c){ const o=1-p; E.setSeed(sd); const t=clone(C.n.s); const O=t.p[o]; const hl=O.hand.length; if(hl+O.deck.length===P.length){ O.hand=P.slice(0,hl); O.deck=P.slice(hl); } if(C.a[0]===ATK) doAttack(t,p,C.a[1],C.a[2]); if(!t.over) endTurn(t); if(t.over) return wk(evalS(t,p)); const T=cfg.recA?clone(t):null; wake(t);
  const oh=t.p[o].hand; for(let i=0;i<oh.length;i++) if(oh[i]<0&&t.p[o].deck.length) oh[i]=t.p[o].deck[ri(t.p[o].deck.length)];
  let v; autoS(t,o); if(!t.over&&!t.done){ const r=plan1(t,o,cfg.rf||FAST); if(r.s){ const f=clone(r.s); if(r.a[0]===ATK) doAttack(f,o,r.a[1],r.a[2]); if(!f.over) endTurn(f); if(cfg.t2&&!f.over){ /* noch den eigenen nächsten Zug dazu */ wake(f); const h=f.p[p].hand,D=f.p[p].deck; for(let i=0;i<h.length;i++) if(h[i]<0&&D.length) h[i]=D[ri(D.length)]; autoS(f,p); v=f.over||f.done?wk(evalS(f,p)):wk(plan1(f,p,cfg.rf||FAST).v); } else v=wk(evalC(f,p)); } else v=wk(-r.v); } else v=wk(evalS(t,p)); if(T) cfg.recA(T,p,v,z,c); return v; }
const wk=x=>{ if(LW) return 1000*sig(x); return x>1500?1500:x<-1500?-1500:x; };
function plan2(s,p,cfg){ const o=1-p; const top=[]; const SH=cfg.sh; top.k=SH?SH[0]:cfg.k||5; const b=plan1(s,p,cfg,top); if(top.length<2||b.v>50000) return b; const gap=cfg.gap||160; while(top.length>1&&top[0].v-top[top.length-1].v>gap) top.pop(); if(top.length<2&&!cfg.recA) return b;
  const M=SH?SH.length:cfg.m||2; const hands=[],sd=[]; for(let z=0;z<M;z++){ const P=s.p[o].hand.concat(s.p[o].deck); for(let i=P.length-1;i>0;i--){ const j=ri(i+1); const x=P[i];P[i]=P[j];P[j]=x; } hands.push(P); } for(let z=0;z<M;z++) sd.push(ri(2147483646)+1); const back=ri(2147483646)+1;
  const mix=cfg.mix===undefined?0.25:cfg.mix; let L=top.map((C,c)=>({C,c,v:0,n:0})); const w=x=>x.v/x.n*(1-mix)+wk(x.C.v)*mix;
  for(let z=0;z<M;z++){ if(SH&&z&&L.length>SH[z]){ L.sort((x,y)=>w(y)-w(x)); L=L.slice(0,SH[z]); } if(L.length<2&&z&&!cfg.recA) break; for(const x of L){ x.v+=antwort(x.C,p,hands[z],sd[z],cfg,z,x.c); x.n++; } }
  if(E.dbg) for(const x of L) E.dbg.push({v1:x.C.v,v2:x.v/x.n,seq:x.C.n.q.concat([x.C.a])});
  let m=L[0]; for(const x of L) if(w(x)>w(m)) m=x; E.setSeed(back); return {v:w(m),seq:m.C.n.q.concat([m.C.a]),nodes:b.nodes}; }
/* Steht beim Gegner ein Blitza ex vorne, kostet jede Energie 20 Schaden: dann entscheidet die Suche statt der Automatik */
const oWall=(s,p)=>{ const o=s.p[1-p].m[0]; if(!o) return false; const q=CARDS[o.c].ab; return !!(q&&q.oAt&&sab(s,o)); };
function autoS(s,p){ const k=s.sim; s.sim=1; auto(s,p); s.sim=k; }
// Automatische, praktisch immer richtige Aktionen (echter Spielstand)
function auto(s,p){ const pl=s.p[p]; let g=0; for(;;){ if(s.over||g++>25) return; let done=false;
    if(itemOK(s,p)) for(const c of pl.hand){ if(c<0) continue; const C=CARDS[c]; if(C.sub==='Item'&&C.play.auto&&C.play.can(s,p)){ apply(s,p,[TR,c,0]); done=true; break; } } if(done) continue;
    benchAll(s,p);
    // Sonderbonbon: Phase 2 sofort legen (vor Phase 1)
    if((E.EVOFIX&2)&&itemOK(s,p)&&s.turn>2){ const cd=candyBest(s,p); if(cd){ apply(s,p,cd); continue; } }
    // Entwicklungen
    let ev=null,bv=0; for(const c of pl.hand){ if(c<0) continue; const C=CARDS[c]; if(!C.P||C.from<0) continue; if(C.atks.some(a=>/evolved/.test(a.text))) continue; for(let i=0;i<4;i++){ const m=pl.m[i]; if(m&&fits(CARDS[m.c],C)&&evoOK(s,p,i,m)){ if((E.EVOFIX&4)&&heavy(s,p,m,C)) continue; const v=pw(c)-pw(m.c)*0.5+eSum(m.e)*8+(i===0?3:0)+1000; if(pw(c)+12>pw(m.c)&&v>bv){bv=v;ev=[EVO,c,i];} } } } 
    if(ev&&(!multiEvo(s,p,ev)||((E.EVOFIX&1)&&s.sim))){ apply(s,p,ev); continue; }
    if(pl.sta!==s.turn&&pl.nT!==s.turn) for(const c of pl.hand){ if(c<0) continue; const u=CARDS[c].sub==='Stadium'&&CARDS[c].use; if(u&&u.auto&&stadOK(s,p,c)&&!(s.stad&&pl.list&&pl.list.cnt.has(s.stad-1))&&(CARDS[c].n!==CAVE||pl.ez.length>1||E.recMask(pl.list))){ apply(s,p,[STAD,c]); done=true; break; } } if(done) continue;
    if(s.stad&&pl.ust!==s.turn){ const u=CARDS[s.stad-1].use; if(u&&u.auto&&u.can(s,p)){ apply(s,p,[USE]); continue; } }
    for(let i=0;i<4;i++){ const m=pl.m[i]; if(!m) continue; const c=CARDS[m.c]; if(c.act&&c.act.auto===1&&(!c.act.once||m.u!==s.turn)&&sab(s,m)&&!(c.gain&&oWall(s,p))&&c.act.can(s,p,i)){ apply(s,p,[AB,i,0]); done=true; break; } } if(done) continue;
    return; } }
E.EVOFIX=typeof process!=="undefined"&&process.env&&process.env.EVOFIX?+process.env.EVOFIX:3; const EF0=E.EVOFIX; // 1 = Ziel wählen und sofort entwickeln, 2 = Sonderbonbon sofort, 4 = siehe heavy, 8 = Entwicklung eines einschläfernden Pokémon der Suche überlassen, 16 = Ausrüstung auch dort, wo nur zählt, dass eine da ist. Ein Netz kann Schalter mitbringen (Feld fx).
/* beste Sonderbonbon-Entwicklung aus der Hand (null = keine sinnvolle) */
function candyBest(s,p){ const pl=s.p[p]; if(!hasCandy(pl)) return null; let b=null,bv=0; for(const x of pl.hand){ if(x<0) continue; const C=CARDS[x]; if(!C.P||C.stage!==2) continue; const f=evoFrom.get(C.from); if(!f) continue; for(let i=0;i<4;i++){ const m=pl.m[i]; if(!m||!f.has(CARDS[m.c].n)||m.inp>=s.turn||!evoOK(s,p,i,m)||((E.EVOFIX&4)&&heavy(s,p,m,C))) continue; const v=pw(x)-pw(m.c)*0.5+eSum(m.e)*8+(i===0?3:0)+1000; if(pw(x)+12>pw(m.c)&&v>bv){ bv=v; b=[CANDY,x,i]; } } } return b; }
/* mehrere gleiche Ziele, zu wenige Entwicklungskarten: bestes Ziel per Vorausschau wählen, aber auf jeden Fall entwickeln */
function evoPick(s,p,cfg){ const pl=s.p[p]; let any=null; const L=[]; for(const c of new Set(pl.hand)){ if(c<0) continue; const C=CARDS[c]; if(!C.P||C.from<0||C.atks.some(a=>/evolved/.test(a.text))) continue; const T=[]; for(let i=0;i<4;i++){ const m=pl.m[i]; if(m&&fits(CARDS[m.c],C)&&evoOK(s,p,i,m)&&pw(c)+12>pw(m.c)&&!((E.EVOFIX&4)&&heavy(s,p,m,C))) T.push([EVO,c,i]); } if(T.length>1&&(!any||pw(c)>pw(any[0][1]))) any=T; } if(!any) return null; const K2=Object.assign({},cfg,{depth:2,maxN:24,beam:2,smp:1}); let b=any[0],bv=-1e18; for(const a of any){ const t=clone(s); t.sim=1; apply(t,p,a); const r=plan1(t,p,K2); if(r.v>bv){ bv=r.v; b=a; } } return b; }
/* Entwicklung auf dem aktiven Platz wäre eine Last: teurerer Rückzug oder Bank-Fähigkeit, und die neue Form kann (mit einer weiteren Energie) nicht angreifen */
function heavy(s,p,m,C){ const pl=s.p[p]; const i=pl.m.indexOf(m),M=CARDS[m.c]; const x=pl.ec>=0?1:0; const d=s.p[1-p].m[0];
  if(d&&CARDS[d.c].ab&&i>=0){ /* Mauer (Schutz vor ex, vor Entwicklungen …): bisherige Form kommt durch, die neue nicht */ const hit=(ci,lim)=>{ const o=m.c; m.c=ci; let b=0; for(const a of CARDS[ci].atks){ if(Math.max(0,a.n-eSum(m.e))>lim) continue; const v=est(s,p,i,a); if(v>b) b=v; } m.c=o; return b; }; const now=hit(m.c,x+1); if(now>=20&&hit(C.i,9)<=0) return true; }
  if(i===0&&(E.EVOFIX&8)){ for(const a of M.atks) if(/opponent's Active Pokémon is now (Asleep|Paralyzed)/.test(a.text||'')&&missing(s,p,m,a)<=x) return true; if(m.t&&M.stage===0&&CARDS[m.t-1].n===EVI) return true; }
  if(i!==0) return false; const bo=C.act&&C.ab&&/on your Bench/.test(C.ab.t||''); if(!bo&&!(C.ret>M.ret)) return false; let best=9; for(const a of C.atks){ let ms=0; for(const [t,n] of a.cl){ const k=eCnt(m.e,t); if(k<n) ms+=n-k; } ms=Math.max(ms,a.n-eSum(m.e)); if((a.ed>=40||a.ex>=15)&&ms<best) best=ms; } if(best<=x&&!bo) return false; let o=false; for(let k=1;k<4;k++) if(pl.m[k]) o=true; return o; }
function multiEvo(s,p,ev){ const pl=s.p[p]; let k=0; const C=CARDS[ev[1]]; for(let i=0;i<4;i++){ const m=pl.m[i]; if(m&&fits(CARDS[m.c],C)&&evoOK(s,p,i,m)&&!((E.EVOFIX&4)&&heavy(s,p,m,C))) k++; } let n=0; for(const c of pl.hand) if(c===ev[1]) n++; return k>n&&k>1; }
const FIRST=new Set(["Professor's Research",'Team Galactic Grunt','Celestic Town Elder','Gladion','Traveling Merchant','Lisia','Clemont','Serena','Sightseer','Arven','Calem','Cabbie','Juliana','Puppy-Loving Girl',"Team Rocket's Researcher","Serena's Choice",'Poké Mart Guy','Canari'].map(nid));
/* Passt eine geplante Aktion noch zur Stellung? Nach einem K. o. oder Wechsel, den der Gegner anders wählt als erwartet, wird neu geplant. */
function valid(s,p,a){ const pl=s.p[p],op=s.p[1-p]; switch(a[0]){ case EN: return pl.ec>=0&&!!pl.m[a[1]]; case EVO: case CANDY: return pl.hand.indexOf(a[1])>=0&&!!pl.m[a[2]]; case BENCH: case STAD: return pl.hand.indexOf(a[1])>=0; case TOOL: return pl.hand.indexOf(a[1])>=0&&!!pl.m[a[2]];
  case TR:{ if(pl.hand.indexOf(a[1])<0) return false; const q=CARDS[a[1]].play; return !!q.can(s,p)&&(!q.tg||q.tg(s,p).indexOf(a[2])>=0); }
  case AB:{ const m=pl.m[a[1]],c=m&&CARDS[m.c]; return !!(c&&c.act&&c.act.can(s,p,a[1])&&(!c.act.tg||c.act.tg(s,p,a[1]).indexOf(a[2])>=0)); }
  case RET: return !!pl.m[a[1]]&&canRet(s,p); case ATK: return !!pl.m[0]&&!!op.m[0]&&(a[2]===undefined||a[2]<0||!!op.m[a[2]]); default: return true; } }
function playTurn(s,p,cfg,log){ let g=0; NBF=cfg&&cfg.nb?1:0; E.EVOFIX=(cfg&&cfg.ef!==undefined?cfg.ef:EF0)|((cfg&&cfg.lw||E.LW||0).fx||0); if(cfg&&cfg.rec) cfg.rec(s,p,null); while(!s.over&&!s.done&&g++<14){ auto(s,p); if(s.over) return; if(E.EVOFIX&1){ let z=0; while(z++<4){ const e=evoPick(s,p,cfg||CFG); if(!e) break; if(log) log(s,p,e); apply(s,p,e); auto(s,p); if(s.over) return; } } let b=plan(s,p,cfg); if(cfg&&cfg.rec) cfg.rec(s,p,b); if(!(cfg&&cfg.df===0)&&b.seq){ const j=b.seq.findIndex(a=>a[0]===TR&&FIRST.has(CARDS[a[1]].n)); if(j>0){ const c=CARDS[b.seq[j][1]]; if(s.p[p].hand.indexOf(b.seq[j][1])>=0&&supOK(s,p)&&c.play.can(s,p)) b={v:b.v,seq:[b.seq[j]]}; } } if(!b.seq||!b.seq.length){ s.done=1; break; } let re=false; for(const a of b.seq){ if(!valid(s,p,a)){ re=true; break; } if(log) log(s,p,a); const o0=s.p[1-p].m[0],k0=s.p[0].pts+s.p[1].pts; apply(s,p,a); if(s.over||s.done) break; if(s.p[1-p].m[0]!==o0||s.p[0].pts+s.p[1].pts!==k0){ re=true; break; } const inf=isInfo(a); if(inf===true||(inf===2&&CARDS[s.p[p].m[a[1]]?s.p[p].m[a[1]].c:0].act&&(CARDS[s.p[p].m[a[1]].c].act.draw||CARDS[s.p[p].m[a[1]].c].act.rand))){ re=true; break; } } if(!re) break; } if(!s.over) endTurn(s); }
function game(d0,d1,first,cfg0,cfg1,log){ const s=newGame(d0,d1,first,cfg0,cfg1); let g=0; while(!s.over&&g++<40){ const p=s.cur; if(log) log(s,p,null); playTurn(s,p,p===0?cfg0:cfg1,log); } return s; }
function match(d0,d1,n,cfg0,cfg1){ let w=0,l=0,t=0,tu=0; for(let i=0;i<n;i++){ const s=game(d0,d1,i&1,cfg0,cfg1||cfg0); if(s.win===0) w++; else if(s.win===1) l++; else t++; tu+=s.turn; } return {w,l,t,n,turns:tu/n}; }
E.drawAct=drawAct; Object.assign(E,{feat,NF,feat2,NF2,feat3,NF3,plan1,threat,deck,mkList,newGame,startTurn,endTurn,apply,acts,attacks,plan,playTurn,game,match,evalS,evalC,verdeckt:(s,a)=>{ const i=isInfo(a); if(i===true) return true; if(i===2){ const m=s.p[s.cur].m[a[1]], c=m&&CARDS[m.c].act; return !!(c&&(c.draw||c.rand)); } return false; },W,CFG,pw,auto,A:{BENCH,EVO,CANDY,EN,TOOL,TR,STAD,AB,RET,USE,ATK,END,DISC}});
}
if(typeof module!=='undefined'&&module.exports) module.exports=install; else root.PPlay=install;
})(typeof globalThis!=='undefined'?globalThis:this);
