/* Pokémon TCG Pocket – eigene Regel-Engine (läuft in Node und im Browser). */
(function(root){
'use strict';
const TY=['Grass','Fire','Water','Lightning','Psychic','Fighting','Darkness','Metal','Colorless','Dragon'];
const TI={}; TY.forEach((t,i)=>TI[t]=i);
const LT={G:0,R:1,W:2,L:3,P:4,F:5,D:6,M:7,C:8,N:9};
const PSN=1,BRN=2,SLP=4,PAR=8,CNF=16, UNK=-1;
// ---------- RNG ----------
let seed=123456789;
const setSeed=x=>{seed=(x|0)||1;}; const getSeed=()=>seed;
function rnd(){ seed^=seed<<13; seed^=seed>>>17; seed^=seed<<5; return (seed>>>0)/4294967296; }
const ri=n=>(rnd()*n)|0;
// ---------- Energie (4 Bit je Typ) ----------
const eOne=t=>(1<<(4*t))|0;
const eCnt=(e,t)=>(e>>>(4*t))&15;
function eSum(e){ let n=0; e>>>=0; while(e){ n+=e&15; e>>>=4; } return n; }
function eKinds(e){ let n=0; e>>>=0; while(e){ if(e&15) n++; e>>>=4; } return n; }
function eRandType(e){ let k=ri(eSum(e)); for(let t=0;t<8;t++){ const c=eCnt(e,t); if(k<c) return t; k-=c; } return 0; }
// ---------- Karten ----------
const CARDS=[]; const BYQ=new Map(); const NID=new Map(); const NAMES=[];
const norm=s=>s==null?s:s.replace(/[’`]/g,"'").replace(/\s+/g,' ').trim();
function nid(n){ n=norm(n); if(!NID.has(n)){ NID.set(n,NAMES.length); NAMES.push(n);} return NID.get(n); }
const unsupported={atk:new Map(),ab:new Map(),tr:new Map()};
const evoFrom=new Map(); // nid -> Set(nid der Vorstufe)

function loadCards(db){
  CARDS.length=0; BYQ.clear();
  for(const e of db){
    const c={i:CARDS.length,q:e.q,name:norm(e.name),n:nid(e.name),P:e.kind==='P',sub:e.sub||null,text:norm(e.text)||null,
      ty:8,ty2:-1,stage:0,hp:0,from:-1,weak:-1,ret:0,ex:false,mega:false,pts:1,ub:false,anc:false,fut:false,fossil:false,ab:null,act:null,evo:null,onb:null,av:0,atks:[],raw:e};
    if(c.P){
      c.ty=TI[e.type]; if(e.sub2) c.ty2=TI[e.sub2]; c.stage=e.stage; c.hp=e.hp; if(e.from_) c.from=nid(e.from_);
      c.weak=e.weak?TI[e.weak]:-1; c.ret=e.retreat; c.ex=/ ex$/.test(c.name); c.mega=c.ex&&/^Mega /.test(c.name); c.pts=c.mega?3:c.ex?2:1;
      const tg=e.tags||[]; c.ub=tg.includes('ultra_beasts'); c.anc=tg.includes('ancient'); c.fut=tg.includes('future');
      c.tr=/^Team Rocket's /.test(c.name);
      if(c.from>=0){ if(!evoFrom.has(c.n)) evoFrom.set(c.n,new Set()); evoFrom.get(c.n).add(c.from); }
      if(e.ability) parseAbility(c,norm(e.ability.effect));
      c.atks=e.attacks.map((a,ix)=>parseAttack(c,a,ix));
    } else if(c.sub==='Fossil'){ c.fossil=true; c.hp=40; c.noRet=true; }
    CARDS.push(c); BYQ.set(c.q,c);
  }
  for(const c of CARDS){ if(!c.P&&!c.fossil) linkTrainer(c); if(c.name==='Sweet Honey') E.honey=c.i; }
  /* gleiche Objektform für alle Karten, Angriffe und Fähigkeiten: die Rechenmaschine greift dann viel schneller zu */
  const at=gleich(CARDS.flatMap(c=>c.atks)),ab=gleich(CARDS.map(c=>c.ab).filter(Boolean)),ac=gleich(CARDS.map(c=>c.act).filter(Boolean)),pl=gleich(CARDS.map(c=>c.play).filter(Boolean)); let x=0,y=0,z=0,w=0; for(const c of CARDS){ c.atks=c.atks.map(()=>at[x++]); if(c.ab) c.ab=ab[y++]; if(c.act) c.act=ac[z++]; if(c.play) c.play=pl[w++]; }
  gleich(CARDS).forEach((c,i)=>{ CARDS[i]=c; BYQ.set(c.q,c); });
}
function gleich(L){ const k=new Set(); for(const o of L) for(const a of Object.keys(o)) k.add(a); const T='{'+[...k].map(a=>JSON.stringify(a)+':null').join(',')+'}'; const R=L.map(o=>{ const r=JSON.parse(T); for(const a of k) r[a]=o[a]; return r; }); return R.map(o=>({...o})); }
const isMonCard=c=>c.P||c.fossil;
const isBasic=c=>(c.P&&c.stage===0)||c.fossil;
const names=arr=>{ const s=new Set(); arr.forEach(n=>s.add(nid(n))); return s; };

// ---------- Zustand ----------
function mkMon(ci,turn){ return {c:ci,d:0,e:0,t:0,t2:0,inp:turn,st:0,u:0,un:null,mv:0,nr:0,na:0,nx:0,nxT:0,rd:0,rdT:0,rdx:0,sh:0,shd:0,shb:0,sh40:0,am:0,amT:0,fl:0,cu:0,cuT:0,ru:0,ruT:0,bo:0,boT:0,boA:0,sb:0,ct:0,ctT:0,nw:0,tm:0,tmT:0,dl:0,dlT:0,fa:0,dg:0,pa:0,ev:0,evf:-1,la:0,ao:0,slE:0,gt:0,ka:0}; }
function clMon(m){ if(!m) return null; return {c:m.c,d:m.d,e:m.e,t:m.t,t2:m.t2,inp:m.inp,st:m.st,u:m.u,un:m.un,mv:m.mv,nr:m.nr,na:m.na,nx:m.nx,nxT:m.nxT,rd:m.rd,rdT:m.rdT,rdx:m.rdx,sh:m.sh,shd:m.shd,shb:m.shb,sh40:m.sh40,am:m.am,amT:m.amT,fl:m.fl,cu:m.cu,cuT:m.cuT,ru:m.ru,ruT:m.ruT,bo:m.bo,boT:m.boT,boA:m.boA,sb:m.sb,ct:m.ct,ctT:m.ctT,nw:m.nw,tm:m.tm,tmT:m.tmT,dl:m.dl,dlT:m.dlT,fa:m.fa,dg:m.dg,pa:m.pa,ev:m.ev,evf:m.evf,la:m.la,ao:m.ao,slE:m.slE,gt:m.gt,ka:m.ka}; }
function clearFx(m){ m.st=0; m.nr=0;m.na=0;m.nx=0;m.rd=0;m.rdT=0;m.rdx=0;m.sh=0;m.shd=0;m.shb=0;m.sh40=0;m.am=0;m.amT=0;m.fl=0;m.cu=0;m.cuT=0;m.ru=0;m.ruT=0;m.bo=0;m.boT=0;m.sb=0;m.ct=0;m.ctT=0;m.nw=0;m.tm=0;m.tmT=0;m.dl=0;m.dlT=0;m.pa=0;m.ao=0;m.slE=0;m.gt=0; }
function mkPlayer(deck,ez){ return {pts:0,hand:[],deck:deck.slice(),disc:[],m:[null,null,null,null],ez,ec:-1,en:ez.length?ez[ri(ez.length)]:0,ed:0,sup:0,rt:0,sta:0,ust:0,mods:NOM,prot:NOM,ni:0,ns:0,nT:0,nev:0,nea:0,np:0,koL:0,koN:0,koD:0,koT:0,ptL:0,ptN:0,sr:0,src:0,will:0,xs:0,cm:NOM,spots:NOM,ph:0,ag:0,rfT:0,rfA:0,bn:0,iris:0,drayd:0,lux:0,list:null}; }
const NOM=Object.freeze([]);
function clPl(p){ return {pts:p.pts,hand:p.hand.slice(),deck:p.deck.slice(),disc:p.disc.slice(),m:[clMon(p.m[0]),clMon(p.m[1]),clMon(p.m[2]),clMon(p.m[3])],ez:p.ez,ec:p.ec,en:p.en,ed:p.ed,sup:p.sup,rt:p.rt,sta:p.sta,ust:p.ust,mods:p.mods,prot:p.prot,ni:p.ni,ns:p.ns,nT:p.nT,nev:p.nev,nea:p.nea,np:p.np,koL:p.koL,koN:p.koN,koD:p.koD,koT:p.koT,ptL:p.ptL,ptN:p.ptN,sr:p.sr,src:p.src,will:p.will,xs:p.xs,cm:p.cm,spots:p.spots,ph:p.ph,ag:p.ag,rfT:p.rfT,rfA:p.rfA,bn:p.bn,iris:p.iris,drayd:p.drayd,lux:p.lux,list:p.list}; }
function clone(s){ return {p:[clPl(s.p[0]),clPl(s.p[1])],turn:s.turn,cur:s.cur,over:s.over,win:s.win,stad:s.stad,sim:s.sim,done:s.done,muk:s.muk,eggs:0}; }
const tcard=m=>m.t?CARDS[m.t-1]:null;
const hasTool=(m,n)=>(m.t&&CARDS[m.t-1].n===n)||(m.t2&&CARDS[m.t2-1].n===n);
const K={}; ['Giant Cape','Leaf Cape','Elegant Cape','Rocky Helmet','Poison Barb','Lum Berry','Electrical Cord','Beastite','Leftovers','Steel Apron','Dark Pendant','Rescue Scarf','Inflatable Boat','Memory Light','Sitrus Berry','Heavy Helmet','Lucky Mittens','Protective Poncho','Metal Core Barrier','Big Air Balloon','Lucky Egg','Ancient Booster Energy Capsule','Future Booster Energy Capsule','Small Balloon','Deceptive Needle','Clear Veil','Eviolite','Light Ball','Giant Bomb',
 'Training Area','Starting Plains','Peculiar Plaza','Mesagoza','Hiking Trail','Fragrant Forest','Arena of Antiquity','Bounded Field','Area Zero',"Kid's Room",'Soothing Shore','Rainbow Cave','Arcade','Abandoned Station','Sunken Temple',
 'Arceus','Arceus ex','Pikachu ex','Eevee','Eevee ex','Poliwhirl','Dondozo','Latias','Latios','Falinks','Unown','Beldum','Lugia ex','Sweet Honey','Regirock','Regice','Registeel','Rare Candy','Mega Mewtwo Y ex'].forEach(n=>K[n]=nid(n));
const stadN=s=>s.stad?CARDS[s.stad-1].n:-1;
const sab=(s,m)=>{ // Fähigkeit aktiv?
  const c=CARDS[m.c]; if(!c.ab||m.ao) return null;
  if(c.stage===0&&s.muk>0&&!c.fossil) return null; return c.ab; };
function upMuk(s){ let k=0; for(let p=0;p<2;p++) for(let i=0;i<4;i++){ const m=s.p[p].m[i]; if(m&&CARDS[m.c].ab&&CARDS[m.c].ab.noBasicAb) k++; } s.muk=k; }
const isType=(c,t)=>c.ty===t||c.ty2===t;
function anyMon(pl,f){ for(let i=0;i<4;i++){ const m=pl.m[i]; if(m&&f(m,i)) return true;} return false; }
function hasName(pl,n){ for(let i=0;i<4;i++){ const m=pl.m[i]; if(m&&CARDS[m.c].n===n) return true;} return false; }
const hasArceus=pl=>hasName(pl,K['Arceus'])||hasName(pl,K['Arceus ex']);
function maxHP(s,p,m){ const c=CARDS[m.c]; let h=c.hp; const pl=s.p[p];
  if(m.t){ const tn=CARDS[m.t-1].n; h+=toolHP(tn,c); if(m.t2) h+=toolHP(CARDS[m.t2-1].n,c); }
  if(s.stad&&c.stage===0&&stadN(s)===K['Starting Plains']) h+=20;
  if(c.ty===0||c.ty2===0) for(let i=0;i<4;i++){ const x=pl.m[i]; if(x){ const a=CARDS[x.c].ab; if(a&&a.hpG&&sab(s,x)) h+=a.hpG; } }
  if(c.ab&&c.ab.hpPer&&sab(s,m)) h+=30*eCnt(m.e,c.ab.hpPer-1);
  return h; }
function toolHP(tn,c){ return tn===K['Giant Cape']?20:tn===K['Leaf Cape']&&isType(c,0)?30:tn===K['Elegant Cape']&&c.stage===1?30:tn===K['Ancient Booster Energy Capsule']&&c.anc?40:0; }
const remHP=(s,p,m)=>maxHP(s,p,m)-m.d;
function retCost(s,p){ const pl=s.p[p], op=s.p[1-p], m=pl.m[0], c=CARDS[m.c]; let r=c.ret; const a=sab(s,m);
  if(a){ if(a.rfE&&m.e) return 0; if(a.rfArc&&hasArceus(pl)) return 0; if(a.rfStad&&s.stad) return 0; if(a.rfFirst&&s.turn<=2) return 0; if(a.rfLatias&&hasName(pl,K['Latias'])) return 0; if(a.beldum){ let k=0; for(let i=0;i<4;i++) if(pl.m[i]&&CARDS[pl.m[i].c].n===K['Beldum']) k++; if(k>1) r-=2; } }
  if(m.t){ const f=tn=>{ if(tn===K['Inflatable Boat']&&isType(c,2)) r--; else if(tn===K['Big Air Balloon']&&c.stage===2) r=-99; else if(tn===K['Small Balloon']&&c.stage===0) r--; }; f(CARDS[m.t-1].n); if(m.t2) f(CARDS[m.t2-1].n); }
  for(let i=0;i<4;i++){ const x=pl.m[i]; if(x){ const b=sab(s,x); if(b){ if(b.rfAll) return 0; if(b.rfDon&&c.n===K['Dondozo']) return 0; if(i>0){ if(b.rBasic&&c.stage===0) r--; if(b.rD&&isType(c,6)) r--; } } } }
  if(s.stad&&stadN(s)===K['Peculiar Plaza']&&isType(c,4)) r-=2;
  r-=pl.xs;
  const o=op.m[0]; for(let i=0;i<4;i++){ const x=op.m[i]; if(x){ const b=sab(s,x); if(b&&b.oRet) r++; } }
  if(m.ruT>=s.turn) r+=m.ru; if(m.gt>=s.turn) r+=1;
  return r<0?0:r; }
function atkCost(s,p,m,atk){ // Aufschlag/Abzug farblos
  let x=0; const pl=s.p[p], c=CARDS[m.c]; const o=s.p[1-p].m[0];
  if(o&&pl.m[0]===m){ const b=sab(s,o); if(b&&b.oCost) x++; }
  if(m.cuT>=s.turn&&m.cu) x+=m.cu;
  let l=0; const a=sab(s,m); if(a){ if(a.cArc&&hasArceus(pl)) l++; }
  if(c.fut) for(let i=0;i<4;i++){ const y=pl.m[i]; if(y){ const b=sab(s,y); if(b&&b.futC) l++; } }
  for(const k of pl.cm) if(k.f(c)) l+=k.n;
  return x-Math.min(l,atk.cc); }
function effE(s,p,m){ // Serperior verdoppelt [G]
  let e=m.e; if((e&15)&&isType(CARDS[m.c],0)){ const pl=s.p[p]; for(let i=0;i<4;i++){ const x=pl.m[i]; if(x){ const b=sab(s,x); if(b&&b.dblG){ const g=Math.min(15,(e&15)*2); e=(e&~15)|g; break; } } } } return e; }
function missing(s,p,m,atk){ // fehlende Energien
  const e=effE(s,p,m); let miss=0, have=eSum(e), need=atk.n+atkCost(s,p,m,atk);
  if(atk.alt&&atk.alt(s,p,m)) { return Math.max(0,1-eCnt(e,atk.altT)); }
  const a=sab(s,m); if(a&&a.toolG&&m.t){ const g=atk.ct[0]; if(g>0){ need--; let mm=0; for(const [t,n] of atk.cl){ const k=eCnt(e,t), q=t===0?n-1:n; if(k<q) mm+=q-k; } return Math.max(mm,need-have,0); } }
  for(const [t,n] of atk.cl){ const k=eCnt(e,t); if(k<n) miss+=n-k; }
  const tot=need-have; return tot>miss?tot:miss; }
function attackList(s,p,m){ // inkl. Memory Light / Celebi
  const c=CARDS[m.c]; let L=c.atks;
  if(m.un&&m.un.length){ let ok=m.t&&hasTool(m,K['Memory Light']); if(!ok){ const pl=s.p[p]; for(let i=0;i<4;i++){ const x=pl.m[i]; if(x){ const b=sab(s,x); if(b&&b.mem){ ok=true; break; } } } }
    if(ok){ L=L.slice(); for(const u of m.un) for(const a of CARDS[u].atks) L.push(a); } }
  return L; }
// ---------- Schaden ----------
function boosts(s,p,a,d,atk){ // Bonus auf aktives gegnerisches Pokémon
  const pl=s.p[p], ca=CARDS[a.c], cd=CARDS[d.c]; let x=0;
  for(const k of pl.mods) x+=k(ca,cd,a,d,s);
  for(let i=0;i<4;i++){ const y=pl.m[i]; if(!y) continue; const b=CARDS[y.c].ab; if(!b||!b.aura) continue; if(sab(s,y)) x+=b.aura(s,p,y,i,a,ca); }
  const ab=sab(s,a); if(ab&&ab.self) x+=ab.self(s,p,a,d);
  if(a.t){ const f=tn=>{ if(tn===K['Beastite']&&ca.ub) x+=10*pl.pts; else if(tn===K['Future Booster Energy Capsule']&&ca.fut) x+=20; else if(tn===K['Light Ball']&&ca.n===K['Pikachu ex']) x+=30; }; f(CARDS[a.t-1].n); if(a.t2) f(CARDS[a.t2-1].n); }
  if(s.stad){ const t=stadN(s); if(t===K['Training Area']){ if(ca.stage===1) x+=10; } else if(t===K['Arena of Antiquity']){ if(isType(ca,5)&&cd.ex) x+=20; } }
  if(a.boT===s.turn&&(a.boA===0||a.boA===atk.ix+1)) x+=a.bo;
  if(a.sb) x+=a.sb;
  if(pl.rfT===s.turn) x+=pl.rfA;
  return x; }
function reduct(s,p,d,a,atkP){ // Abzug für verteidigendes Pokémon (p = Verteidiger)
  const pl=s.p[p], cd=CARDS[d.c], ca=CARDS[a.c]; let x=0; const b=sab(s,d);
  if(b){ if(b.red) x+=b.red; if(b.redRW&&(isType(ca,1)||isType(ca,2))) x+=b.redRW; if(b.redF&&isType(ca,5)) x+=b.redF; if(b.redArc&&hasArceus(pl)) x+=30; if(b.redFull&&d.d===0) x+=40; if(b.falinks){ let k=0; for(let i=0;i<4;i++) if(pl.m[i]&&CARDS[pl.m[i].c].n===cd.n) k++; if(k>1) x+=20; } }
  let ms=false; for(let i=0;i<4;i++){ const y=pl.m[i]; if(!y) continue; const q=CARDS[y.c].ab; if(!q) continue; if(q.guard&&sab(s,y)&&unownOther(pl,y)) x+=10; if(q.scrum&&isType(cd,7)&&!ms&&sab(s,y)){ ms=true; x+=20; } }
  for(const k of pl.prot) if(k.t===s.turn) x+=k.f(cd,ca);
  if(d.rdT===s.turn&&(!d.rdx||ca.ex)) x+=d.rd;
  if(d.t){ const f=tn=>{ if(tn===K['Eviolite']&&cd.stage===0) x+=20; else if(tn===K['Heavy Helmet']&&cd.ret>=3) x+=20; else if(tn===K['Steel Apron']&&isType(cd,7)) x+=10; else if(tn===K['Metal Core Barrier']&&isType(cd,7)) x+=50; }; f(CARDS[d.t-1].n); if(d.t2) f(CARDS[d.t2-1].n); }
  if(d.tmT===s.turn) x-=d.tm;
  return x; }
const unownOther=(pl,y)=>{ const c0=CARDS[y.c]; for(let i=0;i<4;i++){ const z=pl.m[i]; if(z&&CARDS[z.c].n===K['Unown']&&CARDS[z.c].i!==c0.i&&CARDS[z.c].ab) return true; } return false; };
function weakBonus(s,a,d,x){ const cd=CARDS[d.c], ca=CARDS[a.c]; if(cd.weak<0||d.nw===s.turn) return 0; if(ca.ty!==cd.weak&&ca.ty2!==cd.weak) return 0; if(s.stad&&stadN(s)===K['Bounded Field']&&!ca.mega) return x; return 20; }
/* Schaden einer Attacke gegen Slot i des Gegners. x = Rohschaden. */
function calc(s,p,a,i,x,ctx){ const o=1-p, d=s.p[o].m[i]; if(!d||x<=0) return 0; 
  if(i===0){ x+=boosts(s,p,a,d,ctx.atk); if(a.amT===s.turn) x-=a.am; const od=sab(s,d); if(od&&od.oDmg) x-=od.oDmg; if(x<0) x=0; if(!ctx.iw&&x>0) x+=weakBonus(s,a,d,x); }
  else { for(const k of s.p[p].mods) if(k.all) x+=k(CARDS[a.c],CARDS[d.c],a,d,s); if(benchSafe(s,o,d,i)) return 0; }
  if(!ctx.ie){ x-=reduct(s,o,d,a,p); }
  if(x<=0) return 0;
  if(d.sh===s.turn||d.shd===s.turn) return 0;
  if(d.shb===s.turn&&CARDS[a.c].stage===0) return 0;
  if(d.sh40===s.turn&&x<=40) return 0;
  const b=sab(s,d); if(b){ if(b.safeEx&&CARDS[a.c].ex) return 0; if(b.disg&&!d.dg) return ctx.est?x*0.5:-1; }
  if(ctx.est&&b){ if(b.cPrev) x*=0.5; else if(b.cRed) x=x*0.5+Math.max(0,x-b.cRed)*0.5; }
  return x; }
function benchSafe(s,o,d,i,eigen){ if(i===0) return false; if(!eigen&&s.stad&&stadN(s)===K['Sunken Temple']) return true; /* der Tempel hält nur Schaden durch den Gegner ab */ if(d.t&&hasTool(d,K['Protective Poncho'])) return true; const b=sab(s,d); return !!(b&&b.bShield); }
function hit(s,p,i,x,ctx){ // wendet Angriffsschaden an (p Angreifer)
  const o=1-p, d=s.p[o].m[i], a=ctx.a; if(!d) return 0; let v=calc(s,p,a,i,x,ctx); if(v===0) return 0;
  if(v===-1){ d.dg=1; return 0; }
  const b=sab(s,d); if(b){ if(b.cPrev&&coin(s,o)) return 0; if(b.cRed&&coin(s,o)) v=Math.max(0,v-b.cRed); }
  if(v<=0) return 0; const rem=maxHP(s,o,d)-d.d;
  if(v>=rem){ let sv=false; if(b&&b.guts&&coin(s,o)) sv=true; for(const k of s.p[o].prot) if(k.t===s.turn&&k.hala&&k.hala(CARDS[d.c])) sv=true; if(sv){ v=rem-10; } }
  d.d+=v; d.la=s.turn; d.ka=s.turn; ctx.dealt+=v;
  if(i===0){ ctx.hitAct=v; 
    if(b){ if(b.thorn) ctx.back+=b.thorn; if(b.thornP) ctx.backP=1; if(b.jelly) giveE(s,o,2,1,'bench',null,1); }
    if(d.ctT===s.turn) ctx.back+=d.ct;
    if(d.t){ const f=tn=>{ if(tn===K['Rocky Helmet']) ctx.back+=20; else if(tn===K['Poison Barb']) ctx.backP=1; else if(tn===K['Giant Bomb']&&v>=120) ctx.back+=80; else if(tn===K['Dark Pendant']&&isType(CARDS[d.c],6)) handToDeck(s,p,1); }; f(CARDS[d.t-1].n); if(d.t2) f(CARDS[d.t2-1].n); } }
  return v; }
function rawDmg(s,o,i,x,src){ // Schaden durch Fähigkeiten/Trainer (keine Attacke)
  const d=s.p[o].m[i]; if(!d||x<=0) return; if(src!=='self'&&benchSafe(s,o,d,i,src==='eigen')) return; d.d+=x; }
/* Vorgegebene Münzwürfe: Die Suche rechnet damit alle Fälle genau durch (FP = Folge 1 Kopf / 0 Zahl, FI = nächster Wurf, FD = höchstens so viele Würfe aufzählen). */
let FP=null,FI=0,FD=3; const flips=(P,d)=>{ FP=P; FI=0; if(d) FD=d; };
function flip1(){ if(FP){ const k=FI++; if(k<FP.length) return FP[k]===1; if(k<FD){ FP.push(1); return true; } } return rnd()<0.5; }
function coin(s,p){ const pl=s.p[p]; if(pl.will===s.turn){ pl.will=0; return true; } return flip1(); }
function coins(ctx,n){ // Anzahl Kopf
  if(ctx.est) return n>0?n*ctx.hp0+(ctx.s.p[ctx.p].will===ctx.s.turn?0.5:0):0; let h=0; const s=ctx.s; for(let i=0;i<n;i++) if(coin(s,ctx.p)) h++;
  if(h<n/2&&vicStar(s,ctx)){ h=0; for(let i=0;i<n;i++) if(rnd()<0.5) h++; } return h; }
function coinsT(ctx){ if(ctx.est) return ctx.s.p[ctx.p].will===ctx.s.turn?2:1; let h=0; const s=ctx.s; while(h<12&&coin(s,ctx.p)) h++; if(h===0&&vicStar(s,ctx)){ while(h<12&&flip1()) h++; } return h; }
function jumpN(s,p){ let n=0; for(let i=0;i<4;i++){ const m=s.p[p].m[i]; if(m){ const b=sab(s,m); if(b&&b.jump) n+=b.jump; } } return n; } // Kickerlo: mehr Münzen für Rabbit Jumping
function vicStar(s,ctx){ if(ctx.vs||!isType(CARDS[ctx.a.c],1)) return false; const pl=s.p[ctx.p]; for(let i=0;i<4;i++){ const m=pl.m[i]; if(m){ const b=sab(s,m); if(b&&b.vic){ ctx.vs=1; return true; } } } return false; }
// ---------- Energie-Effekte ----------
function canUseE(c,t){ for(const a of c.atks) if(a.ct[t]>0||a.cc>0) return true; return false; }
function eNeed(s,p,m,t){ // wie nützlich ist Energie t auf m (0..)
  const c=CARDS[m.c]; let best=0; const L=c.atks;
  const f=(ats,w)=>{ for(const a of ats){ const e=m.e; let miss=0; for(const [q,n] of a.cl){ const k=eCnt(e,q); if(k<n) miss+=n-k; } const tot=Math.max(miss,a.n-eSum(e)); if(tot>0){ const helps=eCnt(e,t)<a.ct[t]||(a.n-eSum(e)>miss); if(helps) best=Math.max(best,w*(a.ed+20)/tot); } else if(a.scale) best=Math.max(best,w*25); } };
  f(L,1); const pl=s.p[p]; const ev=pl.list?pl.list.evo.get(c.n):null; if(ev) for(const x of ev) f(CARDS[x].atks,0.8);
  return best; }
/* Energie aus der Energiezone durch Effekte: löst dieselben Fähigkeiten aus wie das normale Anlegen (Glurak, Darkrai ex, Cresselia ex, Komala, Porygon2, Blitza ex). atk=1: innerhalb eines Angriffs, die K.-o.-Prüfung folgt dort. */
function zoneTrig(s,p,i,t,n,atk){ const m=s.p[p].m[i]; if(!m) return; const b=CARDS[m.c].ab;
  if(b&&(b.atDmg||b.atHeal||b.atSleep||b.atEvo)&&sab(s,m)){ const o=s.p[1-p].m[0]; if(b.atDmg&&b.atDmg[0]===t&&o){ o.d+=b.atDmg[1]*n; if(!atk){ checkKO(s,null,p); if(s.over) return; } } if(b.atHeal&&b.atHeal[0]===t) heal(s,m,b.atHeal[1]*n); if(b.atSleep&&i===0) status(s,p,m,SLP); if(b.atEvo&&!s.sim) E.evoFromDeck(s,p,i,()=>true); }
  const o=s.p[1-p].m[0]; if(o){ const q=CARDS[o.c].ab; if(q&&q.oAt&&sab(s,o)){ m.d+=q.oAt*n; if(!atk) checkKO(s,null,p); } } }
function zone(s,p,i,t,n,atk){ const m=s.p[p].m[i]; if(!m||n<=0) return; m.e=(m.e+eOne(t)*n)|0; zoneTrig(s,p,i,t,n,atk); }
const zoneA=(x,t,n)=>{ const i=x.s.p[x.p].m.indexOf(x.a); if(i>=0) zone(x.s,x.p,i,t,n,1); else x.a.e=(x.a.e+eOne(t)*n)|0; };
function giveE(s,p,t,n,where,filt,zn){ // sinnvoll verteilen; zn: 1 = aus der Energiezone durch einen Angriff, 2 = durch Fähigkeit oder Trainerkarte
  const pl=s.p[p]; for(let k=0;k<n;k++){ let b=-1,bv=-1; for(let i=(where==='bench'||where==='bench1')?1:0;i<4;i++){ const m=pl.m[i]; if(!m||(filt&&!filt(CARDS[m.c],m))) continue; const v=eNeed(s,p,m,t)+(i===0?3:0)+m.e*1e-12+0.01; if(v>bv){bv=v;b=i;} } if(b<0) return; if(where==='bench1'){ pl.m[b].e=(pl.m[b].e+eOne(t)*n)|0; if(zn) zoneTrig(s,p,b,t,n,zn===1); return; } pl.m[b].e=(pl.m[b].e+eOne(t))|0; if(zn) zoneTrig(s,p,b,t,1,zn===1); } }
function dropE(s,p,m,t,n){ const k=Math.min(n,eCnt(m.e,t)); if(k>0){ m.e=(m.e-eOne(t)*k)|0; addED(s.p[p],t,k); } return k; }
function addED(pl,t,k){ const h=eCnt(pl.ed,t); const q=Math.min(15,h+k)-h; pl.ed=(pl.ed+eOne(t)*q)|0; }
function dropRand(s,p,m,n){ let k=0; for(;k<n&&m.e;k++){ const t=eRandType(m.e); dropE(s,p,m,t,1); } return k; }
function dropAll(s,p,m){ for(let t=0;t<8;t++) dropE(s,p,m,t,15); }
function dropBad(s,p,m,n){ // Rückzugskosten: unnötigste Energie zuerst
  for(let k=0;k<n&&m.e;k++){ const c=CARDS[m.c]; let bt=-1,bv=1e9; for(let t=0;t<8;t++){ const h=eCnt(m.e,t); if(!h) continue; let need=0; for(const a of c.atks) need=Math.max(need,a.ct[t]); const v=(h>need?0:10)+need-h*0.1; if(v<bv){bv=v;bt=t;} } dropE(s,p,m,bt,1); } }
// ---------- Karten ziehen ----------
function draw(s,p,n){ const pl=s.p[p]; for(let k=0;k<n;k++){ if(!pl.deck.length||pl.hand.length>=10) return; if(s.sim){ pl.hand.push(UNK); continue; } const i=ri(pl.deck.length); const c=pl.deck[i]; pl.deck[i]=pl.deck[pl.deck.length-1]; pl.deck.pop(); pl.hand.push(c); } }
function fetch(s,p,f,n){ const pl=s.p[p]; let got=0; for(let k=0;k<(n||1);k++){ if(pl.hand.length>=10) break; const ix=[]; for(let i=0;i<pl.deck.length;i++) if(f(CARDS[pl.deck[i]])) ix.push(i); if(!ix.length) break; const i=ix[ri(ix.length)]; const c=pl.deck[i]; if(s.sim&&!sameCards(pl.deck,ix)){ pl.hand.push(UNK); pl.bn+=4; got++; continue; } pl.deck.splice(i,1); pl.hand.push(c); got++; } return got; }
function sameCards(deck,ix){ const n=CARDS[deck[ix[0]]].n; for(const i of ix) if(CARDS[deck[i]].n!==n) return false; return true; }
const inDeck=(pl,f)=>pl.deck.some(c=>c>=0&&f(CARDS[c]));
function handToDeck(s,p,n){ const pl=s.p[p]; for(let k=0;k<n&&pl.hand.length;k++){ const i=ri(pl.hand.length); pl.deck.push(pl.hand[i]<0?0:pl.hand[i]); if(pl.hand[i]<0) pl.deck.pop(); pl.hand.splice(i,1); } }
function handAllToDeck(s,p){ const pl=s.p[p]; for(const c of pl.hand) if(c>=0) pl.deck.push(c); else pl.deck.push(pl.deck.length?pl.deck[0]:0); pl.hand.length=0; }
function mill(s,p,n){ const pl=s.p[p]; for(let k=0;k<n&&pl.deck.length;k++){ const i=ri(pl.deck.length); pl.disc.push(pl.deck[i]); pl.deck.splice(i,1); } }
function rmHand(pl,ci){ const i=pl.hand.indexOf(ci); if(i>=0) pl.hand.splice(i,1); return i>=0; }
// ---------- Status ----------
function canStatus(s,p,m){ const b=sab(s,m); if(b&&b.noSt) return false; if(m.t&&hasTool(m,K['Steel Apron'])&&isType(CARDS[m.c],7)) return false; const pl=s.p[p]; if(m.e) for(let i=0;i<4;i++){ const y=pl.m[i]; if(y){ const q=sab(s,y); if(q&&(q.stE||(q.stP&&eCnt(m.e,4)))) return false; } } return true; }
function status(s,p,m,bits,ctx,amt){ if(!m||!canStatus(s,p,m)) return; if(ctx&&noFx(s,m,ctx)) return; if(bits&SLP){ const b=sab(s,m); if(b&&b.noSlp) bits&=~SLP; } if(bits&(SLP|PAR|CNF)) m.st&=~(SLP|PAR|CNF); m.st|=bits; if((bits&PSN)) m.pa=amt||10; }
function noFx(s,m,ctx){ if(ctx.ownFx) return false; if(m.sh===s.turn) return true; if(m.t&&hasTool(m,K['Clear Veil'])) return true; const b=sab(s,m); return !!(b&&b.noFx); }
const healBlock=s=>{ for(let p=0;p<2;p++) for(let i=0;i<4;i++){ const m=s.p[p].m[i]; if(m&&CARDS[m.c].ab&&CARDS[m.c].ab.noHeal&&sab(s,m)) return true; } return false; };
function heal(s,m,n){ if(!m||m.d<=0) return 0; if(healBlock(s)) return 0; const h=Math.min(m.d,n); m.d-=h; return h; }
// ---------- Stellungswechsel ----------
function toBench(m){ clearFx(m); }
function swap(s,p,i){ const pl=s.p[p]; const a=pl.m[0],b=pl.m[i]; if(!b) return; if(a) toBench(a); pl.m[0]=b; pl.m[i]=a; b.mv=s.turn; }
let chooser=null; const setChooser=f=>{chooser=f;};
function pickActive(s,p,why){ const pl=s.p[p]; const L=[]; for(let i=1;i<4;i++) if(pl.m[i]) L.push(i); if(!L.length) return -1; if(L.length===1) return L[0]; return chooser?chooser(s,p,L,why):L[0]; }
function forceSwitch(s,o){ // Gegner o wählt neues aktives Pokémon
  const i=pickActive(s,o,'forced'); if(i>0) swap(s,o,i); }
function benchCount(pl){ return (pl.m[1]?1:0)+(pl.m[2]?1:0)+(pl.m[3]?1:0); }
function freeSlot(pl){ for(let i=1;i<4;i++) if(!pl.m[i]) return i; return -1; }
function putBench(s,p,ci){ const pl=s.p[p]; const i=freeSlot(pl); if(i<0) return -1; pl.m[i]=mkMon(ci,s.turn); if(CARDS[ci].ab&&CARDS[ci].ab.noBasicAb) upMuk(s); return i; }
function leave(s,p,i,toHand){ const pl=s.p[p], m=pl.m[i]; if(!m) return; const dest=toHand?pl.hand:pl.disc; dest.push(m.c); if(m.un) for(const u of m.un) dest.push(u); if(m.t) pl.disc.push(m.t-1); if(m.t2) pl.disc.push(m.t2-1); for(let t=0;t<8;t++){ const k=eCnt(m.e,t); if(k) addED(pl,t,k); } if(toHand&&pl.hand.length>10) pl.hand.length=10; pl.m[i]=null; if(CARDS[m.c].ab&&CARDS[m.c].ab.noBasicAb) upMuk(s); }
function shuffleIn(s,p,i){ const pl=s.p[p], m=pl.m[i]; if(!m) return; pl.deck.push(m.c); if(m.un) for(const u of m.un) pl.deck.push(u); if(m.t) pl.deck.push(m.t-1); if(m.t2) pl.deck.push(m.t2-1); pl.m[i]=null; if(CARDS[m.c].ab&&CARDS[m.c].ab.noBasicAb) upMuk(s); }
// ---------- K.O. ----------
function checkKO(s,byAtk,p){ // p = Spieler am Zug (Angreifer)
  if(s.over) return; let gain=[0,0], any=false;
  for(let r=0;r<4;r++){ let ch=false;
    for(let q=0;q<2;q++){ const o=1-q; const pl=s.p[q]; for(let i=0;i<4;i++){ const m=pl.m[i]; if(!m) continue; const c=CARDS[m.c]; if(m.d<maxHP(s,q,m)) continue; ch=true; any=true;
      let pt=c.pts; const b=sab(s,m); if(b&&b.noPt&&coin(s,q)) pt=0;
      const atkKO=byAtk&&q!==p&&m.ka===s.turn; 
      if(atkKO){ pl.koL=s.turn; if(isType(c,6)) pl.koD=s.turn; const A=s.p[p].m[0];
        if(byAtk.irisOK&&i===0&&pt>0) pt+=1;
        if(b&&i===0){ if(b.koDmg&&A) A.d+=b.koDmg; if(b.koKO&&A&&coin(s,q)) A.d=999; if(b.koSpread) for(let k=0;k<4;k++) rawDmg(s,p,k,b.koSpread); if(b.koF){ const n=eCnt(m.e,5); if(n&&benchCount(pl)){ m.e=(m.e-eOne(5)*n)|0; giveE(s,q,5,n,'bench1'); } } }
        if(b&&b.stealth){}
        if(m.t){ const tn=CARDS[m.t-1].n; if(tn===K['Electrical Cord']&&i===0&&isType(c,3)){ const n=Math.min(2,eCnt(m.e,3)); let k=0; for(let j=1;j<4&&k<n;j++) if(pl.m[j]){ m.e=(m.e-eOne(3))|0; pl.m[j].e=(pl.m[j].e+eOne(3))|0; k++; } } else if(tn===K['Lucky Egg']){ s.eggs=(s.eggs||0)|(1<<q); } else if(tn===K['Rescue Scarf']){ leave(s,q,i,true); gain[o]+=pt; pl.koT++; continue; } }
        if(A&&A.t&&hasTool(A,K['Lucky Mittens'])) draw(s,p,1);
      }
      leave(s,q,i,false); gain[o]+=pt; pl.koT++; } }
    if(!ch) break; }
  if(!any) return;
  for(let q=0;q<2;q++) if(gain[q]&&s.p[q].np!==s.turn){ s.p[q].pts+=gain[q]; s.p[q].ptL=s.turn; s.p[q].ptN=gain[q]; }
  if(s.eggs){ for(let q=0;q<2;q++) if(s.eggs&(1<<q)) draw(s,q,Math.max(0,5-s.p[q].hand.length)); s.eggs=0; }
  const w0=s.p[0].pts>=3, w1=s.p[1].pts>=3, n0=!anyMon(s.p[0],()=>true), n1=!anyMon(s.p[1],()=>true);
  if(w0||w1||n0||n1){ s.over=true; if(w0&&w1) s.win=(n0&&!n1)?1:(n1&&!n0)?0:-1; else if(w0) s.win=0; else if(w1) s.win=1; else s.win=(n0&&n1)?-1:n0?1:0; return; }
  const ord=[1-s.cur,s.cur]; for(const q of ord) if(!s.p[q].m[0]){ const i=pickActive(s,q,'ko'); if(i>0){ const pl=s.p[q]; pl.m[0]=pl.m[i]; pl.m[i]=null; pl.m[0].mv=s.turn; } } }

const E={eRandType,own:null,TY,TI,LT,PSN,BRN,SLP,PAR,CNF,UNK,CARDS,BYQ,NAMES,nid,norm,K,setSeed,getSeed,rnd,ri,eOne,eCnt,eSum,eKinds,mkMon,mkPlayer,clone,loadCards,unsupported,isBasic,isMonCard,maxHP,remHP,retCost,missing,attackList,calc,hit,rawDmg,coin,draw,fetch,heal,status,swap,setChooser,pickActive,benchCount,freeSlot,checkKO,sab,isType,hasName,giveE,zone,zoneTrig,flips,eNeed,evoFrom,inDeck,NOM,tcard,hasTool,anyMon,upMuk,stadN};

// ================= ATTACKEN-PARSER =================
const N=x=>parseInt(x,10);
function cond(t){ // Bedingung -> f(ctx) bool
  let m;
  const C=[
   [/^your opponent's Active Pokémon has damage on it$/,()=>x=>x.d.d>0],
   [/^this Pokémon has damage on it$/,()=>x=>x.a.d>0],
   [/^this Pokémon has no damage on it$/,()=>x=>x.a.d===0],
   [/^your opponent's Active Pokémon is a Pokémon ex$/,()=>x=>CARDS[x.d.c].ex],
   [/^your opponent's Active Pokémon is a Basic Pokémon$/,()=>x=>CARDS[x.d.c].stage===0],
   [/^your opponent's Active Pokémon is an Evolution Pokémon$/,()=>x=>CARDS[x.d.c].stage>0],
   [/^your opponent's Active Pokémon is a \[(\w)\] Pokémon$/,m=>{const t=LT[m[1]];return x=>isType(CARDS[x.d.c],t);}],
   [/^your opponent's Active Pokémon is a \[(\w)\] or \[(\w)\] Pokémon$/,m=>{const t=LT[m[1]],u=LT[m[2]];return x=>isType(CARDS[x.d.c],t)||isType(CARDS[x.d.c],u);}],
   [/^your opponent's Active Pokémon is Poisoned$/,()=>x=>!!(x.d.st&PSN)],[/^your opponent's Active Pokémon is Burned$/,()=>x=>!!(x.d.st&BRN)],
   [/^your opponent's Active Pokémon is Asleep$/,()=>x=>!!(x.d.st&SLP)],[/^your opponent's Active Pokémon is Confused$/,()=>x=>!!(x.d.st&CNF)],
   [/^your opponent's Active Pokémon is affected by a Special Condition$/,()=>x=>x.d.st!==0],
   [/^your opponent's Active Pokémon has an Ability$/,()=>x=>!!CARDS[x.d.c].ab],
   [/^your opponent's Active Pokémon has a Pokémon Tool attached$/,()=>x=>!!x.d.t],
   [/^your opponent's Active Pokémon has more remaining HP than this Pokémon$/,()=>x=>remHP(x.s,1-x.p,x.d)>remHP(x.s,x.p,x.a)],
   [/^your opponent's Active Pokémon has less remaining HP than this Pokémon$/,()=>x=>remHP(x.s,1-x.p,x.d)<remHP(x.s,x.p,x.a)],
   [/^your opponent's Active Pokémon has “Team Rocket” in its name$/,()=>x=>!!CARDS[x.d.c].tr],
   [/^your opponent's Active Pokémon is (Zangoose|Seviper)$/,m=>{const n=nid(m[1]);return x=>CARDS[x.d.c].n===n;}],
   [/^this Pokémon has a Pokémon Tool attached$/,()=>x=>!!x.a.t],
   [/^this Pokémon has at least (\d) extra \[(\w)\] Energy attached$/,m=>{const k=N(m[1]),t=LT[m[2]];return x=>{const e=effE(x.s,x.p,x.a);let need=x.atk.ct[t];const other=eSum(e)-eCnt(e,t);let col=x.atk.cc+atkCost(x.s,x.p,x.a,x.atk);let oc=0;for(const [q,n] of x.atk.cl) if(q!==t) oc+=n;col-=Math.max(0,other-oc);if(col<0)col=0;return eCnt(e,t)-need-col>=k;};}],
   [/^this Pokémon has any \[(\w)\] Energy attached$/,m=>{const t=LT[m[1]];return x=>eCnt(x.a.e,t)>0;}],
   [/^this Pokémon has 2 or more different types of Energy attached$/,()=>x=>eKinds(x.a.e)>1],
   [/^this Pokémon has more Energy attached than your opponent's Active Pokémon$/,()=>x=>eSum(x.a.e)>eSum(x.d.e)],
   [/^this Pokémon and your opponent's Active Pokémon have the same amount of Energy attached$/,()=>x=>eSum(x.a.e)===eSum(x.d.e)],
   [/^this Pokémon and your opponent's Active Pokémon have 1 or more of the same type of Energy attached$/,()=>x=>{for(let t=0;t<8;t++) if(eCnt(x.a.e,t)&&eCnt(x.d.e,t)) return true;return false;}],
   [/^this Pokémon moved from your Bench to the Active Spot this turn$/,()=>x=>x.a.mv===x.s.turn&&x.p===x.s.cur],
   [/^this Pokémon evolved during this turn$/,()=>x=>x.a.ev===x.s.turn],
   [/^this Pokémon evolved from (.+) during this turn$/,m=>{const n=nid(m[1]);return x=>x.a.ev===x.s.turn&&x.a.evf===n;}],
   [/^this Pokémon's remaining HP is (\d+) or less$/,m=>{const k=N(m[1]);return x=>remHP(x.s,x.p,x.a)<=k;}],
   [/^this Pokémon was damaged by an attack during your opponent's last turn while it was in the Active Spot$/,()=>x=>x.a.la===x.s.turn-1&&x.a.la>0],
   [/^any of your Pokémon were Knocked Out by damage from an attack during your opponent's last turn$/,()=>x=>x.s.p[x.p].koL===x.s.turn-1&&x.s.turn>1],
   [/^any of your \[D\] Pokémon were Knocked Out by damage from an attack during your opponent's last turn$/,()=>x=>x.s.p[x.p].koD===x.s.turn-1&&x.s.turn>1],
   [/^a Stadium is in play$/,()=>x=>x.s.stad>0],
   [/^you played a Supporter card from your hand during this turn$/,()=>x=>x.s.p[x.p].sup===x.s.turn||x.est2],
   [/^you have (\d) or more \[(\w)\] Energy in play$/,m=>{const k=N(m[1]),t=LT[m[2]];return x=>{let n=0;const pl=x.s.p[x.p];for(let i=0;i<4;i++) if(pl.m[i]) n+=eCnt(pl.m[i].e,t);return n>=k;};}],
   [/^your Pokémon in play have 3 or more different types of Energy attached$/,()=>x=>{let e=0;const pl=x.s.p[x.p];for(let t=0;t<8;t++) for(let i=0;i<4;i++) if(pl.m[i]&&eCnt(pl.m[i].e,t)){e++;break;}return e>=3;}],
   [/^the amount of Energy attached to both Active Pokémon is (\d) or more$/,m=>{const k=N(m[1]);return x=>eSum(x.a.e)+eSum(x.d.e)>=k;}],
   [/^you have any Stage 2 Pokémon on your Bench$/,()=>x=>{const pl=x.s.p[x.p];for(let i=1;i<4;i++) if(pl.m[i]&&CARDS[pl.m[i].c].stage===2) return true;return false;}],
   [/^(?:an? )?([A-Z][\w' .-]+) is on your Bench$/,m=>{const n=nid(m[1]);return x=>{const pl=x.s.p[x.p];for(let i=1;i<4;i++) if(pl.m[i]&&CARDS[pl.m[i].c].n===n) return true;return false;};}],
   [/^your opponent has gotten exactly (\d) points$/,m=>{const k=N(m[1]);return x=>x.s.p[1-x.p].pts===k;}],
   [/^you haven't gotten any points$/,()=>x=>x.s.p[x.p].pts===0],
   [/^1 of your Pokémon used Sweets Relay during your last turn$/,()=>x=>x.s.p[x.p].sr===x.s.turn-2&&x.s.p[x.p].sr>0],
   [/^you have exactly ([\d, or]+) cards in your hand$/,m=>{const k=m[1].match(/\d/g).map(N);return x=>k.includes(x.s.p[x.p].hand.length);}],
   [/^your opponent has exactly ([\d, or]+) cards in their hand$/,m=>{const k=m[1].match(/\d/g).map(N);return x=>k.includes(x.s.p[1-x.p].hand.length);}],
   [/^you have the same number of cards in your hand as your opponent$/,()=>x=>x.s.p[x.p].hand.length===x.s.p[1-x.p].hand.length],
   [/^you have fewer Pokémon in play than your opponent$/,()=>x=>benchCount(x.s.p[x.p])<benchCount(x.s.p[1-x.p])],
   [/^any of your Benched Pokémon have damage on them$/,()=>x=>{const pl=x.s.p[x.p];for(let i=1;i<4;i++) if(pl.m[i]&&pl.m[i].d>0) return true;return false;}],
   [/^(.+) is in your discard pile$/,m=>{const n=nid(m[1]);return x=>x.s.p[x.p].disc.some(c=>CARDS[c].n===n);}],
   [/^your opponent has any \[(\w)\] Pokémon in play$/,m=>{const t=LT[m[1]];return x=>anyMon(x.s.p[1-x.p],y=>isType(CARDS[y.c],t));}],
  ];
  for(const [r,f] of C) if((m=t.match(r))) return f(m); return null; }
function counter(t){ let m; // Zähler -> f(ctx) Zahl
  const C=[
   [/^Energy attached to your opponent's Active Pokémon$/,()=>x=>eSum(x.d.e)],
   [/^Energy attached to all of your opponent's Pokémon$/,()=>x=>{let n=0;const o=x.s.p[1-x.p];for(let i=0;i<4;i++) if(o.m[i]) n+=eSum(o.m[i].e);return n;}],
   [/^Energy attached to this Pokémon$/,()=>x=>eSum(x.a.e)],
   [/^\[(\w)\] Energy attached to this Pokémon$/,m=>{const t=LT[m[1]];return x=>eCnt(effE(x.s,x.p,x.a),t);}],
   [/^\[(\w)\] Energy attached to all of your Pokémon$/,m=>{const t=LT[m[1]];return x=>{let n=0;const o=x.s.p[x.p];for(let i=0;i<4;i++) if(o.m[i]) n+=eCnt(o.m[i].e,t);return n;};}],
   [/^of your opponent's Benched Pokémon$/,()=>x=>benchCount(x.s.p[1-x.p])],
   [/^of your Benched Pokémon$/,()=>x=>benchCount(x.s.p[x.p])],
   [/^Benched Pokémon \(both yours and your opponent's\)$/,()=>x=>benchCount(x.s.p[0])+benchCount(x.s.p[1])],
   [/^of your Benched \[(\w)\] Pokémon$/,m=>{const t=LT[m[1]];return x=>{let n=0;const o=x.s.p[x.p];for(let i=1;i<4;i++) if(o.m[i]&&isType(CARDS[o.m[i].c],t)) n++;return n;};}],
   [/^of your Benched (.+) and (.+)$/,m=>{const a=nid(m[1]),b=nid(m[2]);return x=>{let n=0;const o=x.s.p[x.p];for(let i=1;i<4;i++) if(o.m[i]&&(CARDS[o.m[i].c].n===a||CARDS[o.m[i].c].n===b)) n++;return n;};}],
   [/^of your Benched ([A-Z]\w+)$/,m=>{const a=nid(m[1]);return x=>{let n=0;const o=x.s.p[x.p];for(let i=1;i<4;i++) if(o.m[i]&&CARDS[o.m[i].c].n===a) n++;return n;};}],
   [/^Energy in your opponent's Active Pokémon's Retreat Cost$/,()=>x=>CARDS[x.d.c].ret],
   [/^point you have gotten$/,()=>x=>x.s.p[x.p].pts],[/^point your opponent has gotten$/,()=>x=>x.s.p[1-x.p].pts],
   [/^point your opponent got during their last turn$/,()=>x=>{const o=x.s.p[1-x.p];return o.ptL===x.s.turn-1?o.ptN:0;}],
   [/^Pokémon in your discard pile$/,()=>x=>{let n=0;for(const c of x.s.p[x.p].disc) if(CARDS[c].P) n++;return n;}],
   [/^\[(\w)\] Pokémon in your discard pile$/,m=>{const t=LT[m[1]];return x=>{let n=0;for(const c of x.s.p[x.p].disc) if(CARDS[c].P&&isType(CARDS[c],t)) n++;return n;};}],
   [/^(Item|Supporter) card in your discard pile$/,m=>{const u=m[1];return x=>{let n=0;for(const c of x.s.p[x.p].disc) if(CARDS[c].sub===u) n++;return n;};}],
   [/^Evolution Pokémon on your Bench$/,()=>x=>{let n=0;const o=x.s.p[x.p];for(let i=1;i<4;i++) if(o.m[i]&&CARDS[o.m[i].c].stage>0) n++;return n;}],
   [/^type of Energy attached to this Pokémon$/,()=>x=>eKinds(x.a.e)],
   [/^Special Condition affecting your opponent's Active Pokémon$/,()=>x=>{let n=0,b=x.d.st;while(b){n+=b&1;b>>=1;}return n;}],
   [/^Trainer card in your opponent's deck$/,()=>x=>{let n=0;for(const c of x.s.p[1-x.p].deck) if(!CARDS[c].P) n++;return n;}],
   [/^of your opponent's Pokémon in play that has an Ability$/,()=>x=>{let n=0;const o=x.s.p[1-x.p];for(let i=0;i<4;i++) if(o.m[i]&&CARDS[o.m[i].c].ab) n++;return n;}],
   [/^Pokémon Tool attached to all of your Pokémon$/,()=>x=>{let n=0;const o=x.s.p[x.p];for(let i=0;i<4;i++) if(o.m[i]){ if(o.m[i].t) n++; if(o.m[i].t2) n++; }return n;}],
   [/^time your Pokémon have been Knocked Out during this game$/,()=>x=>x.s.p[x.p].koT],
   [/^time your Pokémon used Sweets Relay during this game$/,()=>x=>x.s.p[x.p].src],
   [/^card in your hand$/,()=>x=>x.s.p[x.p].hand.length],
   [/^Poochyena you have in play$/,()=>x=>{const a=nid('Poochyena');let n=0;const o=x.s.p[x.p];for(let i=0;i<4;i++) if(o.m[i]&&CARDS[o.m[i].c].n===a) n++;return n;}],
  ];
  for(const [r,f] of C) if((m=t.match(r))) return f(m); return null; }
const STB={Poisoned:PSN,Burned:BRN,Asleep:SLP,Paralyzed:PAR,Confused:CNF};
const stBits=t=>t.split(/ and |, /).reduce((a,x)=>a|(STB[x]||0),0);
/* Rückgabe-Phasen: D (Schaden), X (nach dem Schaden), B (vor dem Schaden) */
const AR=[
 // --- Münzen + Schaden ---
 [/^Flip (\d) coins\. This attack does (\d+) damage for each heads\. If this Pokémon has Lucky Mittens attached, flip 4 coins instead\./,(m,A)=>{const n=N(m[1]),d=N(m[2]);A.rand=1;A.D.push(x=>{x.dmg=d*(x.h=coins(x,hasTool(x.a,K['Lucky Mittens'])?4:n));});}],
 [/^Flip (\d+) coins\. This attack does (\d+) damage for each heads\. If at least (\d) of them (?:is|are) heads, your opponent's Active Pokémon is now (\w+)\./,(m,A)=>{const n=N(m[1]),d=N(m[2]),k=N(m[3]),b=stBits(m[4]);A.rand=1;A.D.push(x=>{x.dmg=d*(x.h=coins(x,n));});A.X.push(x=>{if(x.h>=k) status(x.s,1-x.p,x.dm(),b,x);});}],
 [/^Flip (\d+) coins\. This attack does (\d+) damage for each heads\./,(m,A)=>{const n=N(m[1]),d=N(m[2]);A.rand=1;const J=A.name==='Rabbit Jumping';A.D.push(x=>{x.dmg=d*(x.h=coins(x,J?n+jumpN(x.s,x.p):n));});}],
 [/^Flip (\d+) coins\. This attack does (\d+) more damage for each heads\./,(m,A)=>{const n=N(m[1]),d=N(m[2]);A.rand=1;A.D.push(x=>{x.dmg+=d*coins(x,n);});}],
 [/^Flip a coin until you get tails\. This attack does (\d+) damage for each heads\./,(m,A)=>{const d=N(m[1]);A.rand=1;A.D.push(x=>{x.dmg=d*coinsT(x);});}],
 [/^Flip a coin until you get tails\. This attack does (\d+) more damage for each heads\./,(m,A)=>{const d=N(m[1]);A.rand=1;A.D.push(x=>{x.dmg+=d*coinsT(x);});}],
 [/^Flip a coin\. If tails, this attack does nothing\. If heads, /,(m,A,rest)=>{A.rand=1;A.D.push(x=>{ if(x.est) x.dmg*=coins(x,1); else if(!coins(x,1)) x.fail=true; }); return rest[0].toUpperCase()+rest.slice(1);}],
 [/^Flip a coin\. If tails, this attack does nothing\./,(m,A)=>{A.rand=1;A.D.push(x=>{ if(x.est) x.dmg*=coins(x,1); else if(!coins(x,1)) x.fail=true; });}],
 [/^Flip a coin\. If heads, this attack does (\d+) more damage\. If tails, this Pokémon also does (\d+) damage to itself\./,(m,A)=>{const d=N(m[1]),k=N(m[2]);A.rand=1;A.D.push(x=>{const h=coins(x,1);x.dmg+=d*h;x.h=h;});A.X.push(x=>{if(!x.h) x.a.d+=k;});}],
 [/^Flip a coin\. If heads, this attack does (\d+) more damage\./,(m,A)=>{const d=N(m[1]);A.rand=1;A.D.push(x=>{x.dmg+=d*coins(x,1);});}],
 [/^Flip a coin\. If heads, this attack does (\d+) damage to your opponent's Active Pokémon\. If tails, heal (\d+) damage from your opponent's Active Pokémon\./,(m,A)=>{const d=N(m[1]),k=N(m[2]);A.rand=1;A.D.push(x=>{const h=coins(x,1);x.dmg=d*h;x.h=h;});A.X.push(x=>{if(!x.h) heal(x.s,x.dm(),k);});}],
 [/^Flip 2 coins\. If both of them are heads, this attack does (\d+) more damage\./,(m,A)=>{const d=N(m[1]);A.rand=1;A.D.push(x=>{if(x.est) x.dmg+=d/4; else if(coins(x,2)===2) x.dmg+=d;});}],
 [/^Flip 2 coins\. If both of them are tails, this attack does nothing\./,(m,A)=>{A.rand=1;A.D.push(x=>{if(x.est) x.dmg*=0.75; else if(coins(x,2)===0) x.fail=true;});}],
 [/^Flip (\d) coins\. For each heads, discard a random Energy from your opponent's Active Pokémon\. If (?:both|all) of them are tails, this attack does nothing\./,(m,A)=>{const n=N(m[1]);A.rand=1;A.D.push(x=>{if(x.est){x.dmg*=1-Math.pow(0.5,n);return;}x.h=coins(x,n);if(!x.h) x.fail=true;});A.X.push(x=>{const d=x.dm();if(d&&!noFx(x.s,d,x)) dropRand(x.s,1-x.p,d,x.h);});}],
 [/^Flip a coin for each Energy attached to this Pokémon\. This attack does (\d+) (more )?damage for each heads\./,(m,A)=>{const d=N(m[1]),mo=!!m[2];A.rand=1;A.scale=1;A.D.push(x=>{const v=d*coins(x,eSum(effE(x.s,x.p,x.a)));x.dmg=mo?x.dmg+v:v;});}],
 [/^Flip a coin for each \[(\w)\] Energy attached to this Pokémon\. This attack does (\d+) (more )?damage for each heads\./,(m,A)=>{const t=LT[m[1]],d=N(m[2]),mo=!!m[3];A.rand=1;A.scale=1;A.D.push(x=>{const v=d*coins(x,eCnt(effE(x.s,x.p,x.a),t));x.dmg=mo?x.dmg+v:v;});}],
 [/^Flip a coin for each Pokémon you have in play\. This attack does (\d+) damage for each heads\./,(m,A)=>{const d=N(m[1]);A.rand=1;A.D.push(x=>{x.dmg=d*coins(x,1+benchCount(x.s.p[x.p]));});}],
 [/^Flip a coin for each (\w+) and (\w+) you have in play\. This attack does (\d+) damage for each heads\./,(m,A)=>{const a=nid(m[1]),b=nid(m[2]),d=N(m[3]);A.rand=1;A.D.push(x=>{let n=0;const pl=x.s.p[x.p];for(let i=0;i<4;i++) if(pl.m[i]&&(CARDS[pl.m[i].c].n===a||CARDS[pl.m[i].c].n===b)) n++;x.dmg=d*coins(x,n);});}],
 [/^Flip 3 coins\. If 1 of them is heads, this attack does (\d+) more damage\. If 2 of them are heads, this attack does (\d+) more damage\. If all of them are heads, this attack does (\d+) more damage\./,(m,A)=>{const v=[0,N(m[1]),N(m[2]),N(m[3])];A.rand=1;A.D.push(x=>{x.dmg+=x.est?(3*v[1]+3*v[2]+v[3])/8:v[coins(x,3)];});}],
 [/^Flip 3 coins\. For each heads, discard a \[(\w)\] Energy from this Pokémon\. This attack does (\d+) more damage for each \[\w\] Energy you discarded in this way\./,(m,A)=>{const t=LT[m[1]],d=N(m[2]);A.rand=1;A.D.push(x=>{if(x.est){x.dmg+=d*Math.min(1.5,eCnt(x.a.e,t));return;}const k=dropE(x.s,x.p,x.a,t,coins(x,3));x.dmg+=d*k;});}],
 [/^Flip 3 coins\. This attack also does (\d+) damage for each heads to each of your opponent's Benched Pokémon\./,(m,A)=>{const d=N(m[1]);A.rand=1;A.ex=d*1.5;A.X.push(x=>{const h=coins(x,3);if(h) for(let i=1;i<4;i++) hit(x.s,x.p,i,d*h,x);});}],
 // --- Münzen + Effekt ---
 [/^Flip a coin\. If heads, your opponent's Active Pokémon is now ([\w ]+?)\. If tails, your opponent's Active Pokémon is now ([\w ]+?)\./,(m,A)=>{const a=stBits(m[1]),b=stBits(m[2]);A.rand=1;A.ex=20;A.X.push(x=>status(x.s,1-x.p,x.dm(),coins(x,1)?a:b,x));}],
 [/^Flip a coin\. If heads, your opponent's Active Pokémon is now ([\w ]+?)\. If tails, this Pokémon is now (\w+)\./,(m,A)=>{const a=stBits(m[1]),b=stBits(m[2]);A.rand=1;A.X.push(x=>{if(coins(x,1)) status(x.s,1-x.p,x.dm(),a,x); else {x.ownFx=1;status(x.s,x.p,x.a,b,x);x.ownFx=0;}});}],
 [/^Flip a coin\. If heads, your opponent's Active Pokémon is now ([\w ]+?)\./,(m,A)=>{const b=stBits(m[1]);A.rand=1;A.ex=(b&PAR)?25:12;A.X.push(x=>{if(coins(x,1)) status(x.s,1-x.p,x.dm(),b,x);});}],
 [/^Flip a coin\. If heads, during your opponent's next turn, prevent all damage from—and effects of—attacks done to this Pokémon\./,(m,A)=>{A.rand=1;A.ex=25;A.X.push(x=>{if(coins(x,1)) x.a.sh=x.s.turn+1;});}],
 [/^During your opponent's next turn, prevent all damage from—and effects of—attacks done to this Pokémon\./,(m,A)=>{A.ex=40;A.X.push(x=>{x.a.sh=x.s.turn+1;});}],
 [/^Flip a coin\. If heads, during your opponent's next turn, prevent all damage done to this Pokémon by attacks\./,(m,A)=>{A.rand=1;A.ex=22;A.X.push(x=>{if(coins(x,1)) x.a.shd=x.s.turn+1;});}],
 [/^Flip a coin\. If heads, during your opponent's next turn, this Pokémon takes -(\d+) damage from attacks\./,(m,A)=>{const k=N(m[1]);A.rand=1;A.X.push(x=>{if(coins(x,1)){x.a.rd=k;x.a.rdT=x.s.turn+1;x.a.rdx=0;}});}],
 [/^Flip a coin\. If heads, discard a random Energy from your opponent's Active Pokémon\./,(m,A)=>{A.rand=1;A.ex=12;A.X.push(x=>{const d=x.dm();if(coins(x,1)&&d&&!noFx(x.s,d,x)) dropRand(x.s,1-x.p,d,1);});}],
 [/^Flip (\d) coins\. For each heads, discard a random Energy from your opponent's Active Pokémon\./,(m,A)=>{const n=N(m[1]);A.rand=1;A.ex=12*n;A.X.push(x=>{const d=x.dm(),h=coins(x,n);if(d&&!noFx(x.s,d,x)) dropRand(x.s,1-x.p,d,h);});}],
 [/^Flip a coin until you get tails\. For each heads, discard a random Energy from your opponent's Active Pokémon\./,(m,A)=>{A.rand=1;A.ex=22;A.X.push(x=>{const d=x.dm(),h=coinsT(x);if(d&&!noFx(x.s,d,x)) dropRand(x.s,1-x.p,d,h);});}],
 [/^Flip a coin until you get tails\. For each heads, discard the top card of your opponent's deck\./,(m,A)=>{A.rand=1;A.X.push(x=>mill(x.s,1-x.p,coinsT(x)));}],
 [/^Flip a coin\. If tails, this Pokémon also does (\d+) damage to itself\./,(m,A)=>{const k=N(m[1]);A.rand=1;A.X.push(x=>{if(!coins(x,1)) x.a.d+=k;});}],
 [/^Flip a coin\. If tails, during your next turn, this Pokémon can't attack\./,(m,A)=>{A.rand=1;A.X.push(x=>{if(!coins(x,1)) x.a.na=x.s.turn+2;});}],
 [/^Flip a coin\. If heads, the Defending Pokémon can't attack during your opponent's next turn\./,(m,A)=>{A.rand=1;A.ex=20;A.X.push(x=>{const d=x.dm();if(coins(x,1)&&d&&!noFx(x.s,d,x)) d.na=x.s.turn+1;});}],
 [/^Flip a coin\. If heads, heal (\d+) damage from this Pokémon\./,(m,A)=>{const k=N(m[1]);A.rand=1;A.X.push(x=>{if(coins(x,1)) heal(x.s,x.a,k);});}],
 [/^Flip a coin\. If tails, discard (\d) random Energy from this Pokémon\./,(m,A)=>{const k=N(m[1]);A.rand=1;A.X.push(x=>{if(!coins(x,1)) dropRand(x.s,x.p,x.a,k);});}],
 [/^Flip a coin\. If heads, your opponent's Active Pokémon's remaining HP is now 10\./,(m,A)=>{A.rand=1;A.ex=50;A.X.push(x=>{const d=x.dm();if(coins(x,1)&&d&&!noFx(x.s,d,x)) d.d=Math.max(d.d,maxHP(x.s,1-x.p,d)-10);});}],
 [/^Flip 2 coins\. If both of them are heads, your opponent's Active Pokémon is Knocked Out\./,(m,A)=>{A.rand=1;A.ex=40;A.X.push(x=>{const d=x.dm();if(coins(x,2)===2&&d&&!noFx(x.s,d,x)){d.d=999;d.ka=x.s.turn;}});}],
 [/^Flip 2 coins\. If both of them are heads, discard your opponent's Active Pokémon\./,(m,A)=>{A.rand=1;A.ex=30;A.X.push(x=>{const d=x.dm();if(coins(x,2)===2&&d&&!noFx(x.s,d,x)&&benchCount(x.s.p[1-x.p])){leave(x.s,1-x.p,0,false);fillActive(x.s,1-x.p);}});}],
 [/^Flip a coin\. If heads, discard your opponent's Active Pokémon\./,(m,A)=>{A.rand=1;A.ex=50;A.X.push(x=>{const d=x.dm();if(coins(x,1)&&d&&!noFx(x.s,d,x)){leave(x.s,1-x.p,0,false);fillActive(x.s,1-x.p);}});}],
 [/^Flip a coin\. If heads, your opponent shuffles their Active Pokémon into their deck\./,(m,A)=>{A.rand=1;A.ex=50;A.X.push(x=>{const d=x.dm();if(coins(x,1)&&d&&!noFx(x.s,d,x)){shuffleIn(x.s,1-x.p,0);fillActive(x.s,1-x.p);}});}],
 [/^Flip a coin\. If heads, put your opponent's Active Pokémon into their hand\./,(m,A)=>{A.rand=1;A.ex=40;A.X.push(x=>{const d=x.dm();if(coins(x,1)&&d&&!noFx(x.s,d,x)){leave(x.s,1-x.p,0,true);fillActive(x.s,1-x.p);}});}],
 [/^Flip 3 coins\. Take an amount of \[(\w)\] Energy from your Energy Zone equal to the number of heads and attach it to your Benched \[(\w)\] Pokémon in any way you like\./,(m,A)=>{const t=LT[m[1]],u=LT[m[2]];A.rand=1;A.ex=45;A.X.push(x=>giveE(x.s,x.p,t,coins(x,3),'bench',c=>isType(c,u),1));}],
 [/^Flip 3 coins\. For each heads, produce a \[(\w)\] Energy from your Energy Zone and attach it to this Pokémon\./,(m,A)=>{const t=LT[m[1]];A.rand=1;A.ex=45;A.X.push(x=>zoneA(x,t,coins(x,3)));}],
 [/^Flip a coin\. If heads, take 2 \[(\w)\] Energy from your Energy Zone and attach it to 1 of your Benched Pokémon\./,(m,A)=>{const t=LT[m[1]];A.rand=1;A.ex=25;A.X.push(x=>{if(coins(x,1)) giveE(x.s,x.p,t,2,'bench1',null,1);});}],
 [/^Flip a coin\. If heads, take 2 \[(\w)\] Energy from your Energy Zone and attach it to this Pokémon\./,(m,A)=>{const t=LT[m[1]];A.rand=1;A.ex=25;A.X.push(x=>{if(coins(x,1)) zoneA(x,t,2);});}],
 [/^Flip a coin\. If heads, (?:discard a random card from your opponent's hand|your opponent reveals a random card from their hand and shuffles it into their deck|look at a random card from your opponent's hand and shuffle it into their deck)\./,(m,A)=>{A.rand=1;A.ex=8;A.X.push(x=>{if(coins(x,1)) handToDeck(x.s,1-x.p,1);});}],
 [/^Flip a coin\. If heads, your opponent reveals their hand\. Choose a Supporter card you find there and discard it\./,(m,A)=>{A.rand=1;A.ex=8;A.X.push(x=>{if(coins(x,1)) dropSup(x.s,1-x.p);});}],
 [/^Flip 3 coins\. For each heads, a card is chosen at random from your opponent's hand\. Your opponent reveals that card and shuffles it into their deck\./,(m,A)=>{A.rand=1;A.ex=20;A.X.push(x=>handToDeck(x.s,1-x.p,coins(x,3)));}],
 [/^Flip a coin\. If heads, put a random card from your discard pile into your hand\./,(m,A)=>{A.rand=1;A.X.push(x=>{const pl=x.s.p[x.p];if(coins(x,1)&&pl.disc.length&&pl.hand.length<10){const i=ri(pl.disc.length);pl.hand.push(pl.disc[i]);pl.disc.splice(i,1);}});}],
 [/^Flip a coin\. If heads, switch in 1 of your opponent's Benched Pokémon to the Active Spot\./,(m,A)=>{A.rand=1;A.X.push(x=>{if(coins(x,1)) gustBest(x.s,x.p);});}],
 [/^Flip a coin\. If heads, this attack also does (\d+) damage to 1 of your opponent's Benched Pokémon\./,(m,A)=>{const d=N(m[1]);A.rand=1;A.ex=d/2;A.X.push(x=>{if(coins(x,1)) snipe(x,d,1);});}],
 [/^Flip a coin\. If heads, choose 1 of your opponent's Active Pokémon's attacks and use it as this attack\./,(m,A)=>{A.rand=1;A.D.push(x=>{ if(x.est){x.dmg=30;return;} if(coins(x,1)) copyAtk(x,x.d); });}],
 // --- Schaden-Modifikatoren ---
 [/^If (.+?), this attack does (\d+) more damage, and your opponent's Active Pokémon is now Paralyzed\./,(m,A)=>{const d=N(m[2]);const f=/first time this Pokémon has used an attack/.test(m[1])?(x=>!x.a.fa):cond(m[1]);if(!f) return false;A.cond=1;A.D.push(x=>{x.h=f(x)?1:0;if(x.h) x.dmg+=d;});A.X.push(x=>{if(x.h) status(x.s,1-x.p,x.dm(),PAR,x);});}],
 [/^If (.+?), this attack does (\d+) more damage\./,(m,A)=>{const f=cond(m[1]),d=N(m[2]);if(!f) return false;A.cond=1;if(/extra \[/.test(m[1])) A.scale=1;A.D.push(x=>{if(f(x)) x.dmg+=d;});}],
 [/^If (.+?), this attack does -(\d+) damage\./,(m,A)=>{const f=cond(m[1]),d=N(m[2]);if(!f) return false;A.D.push(x=>{if(f(x)) x.dmg=Math.max(0,x.dmg-d);});}],
 [/^If this Pokémon's remaining HP is (\d+) or less, this attack does nothing\./,(m,A)=>{const k=N(m[1]);A.D.push(x=>{if(remHP(x.s,x.p,x.a)<=k) x.fail=true;});}],
 [/^If this Pokémon didn't move from the Bench to the Active Spot this turn, this attack does nothing\./,(m,A)=>{A.D.push(x=>{if(x.a.mv!==x.s.turn) x.fail=true;});}],
 [/^This attack does (\d+) more damage for each (.+?)\./,(m,A)=>{const f=counter(m[2]),d=N(m[1]);if(!f) return false;A.cond=1;if(/attached to (this|all of your)/.test(m[2])) A.scale=1;A.D.push(x=>{x.dmg+=d*f(x);});}],
 [/^This attack does (\d+) damage for each (.+?)\./,(m,A)=>{const f=counter(m[2]),d=N(m[1]);if(!f) return false;A.cond=1;if(/attached to (this|all of your)/.test(m[2])) A.scale=1;A.D.push(x=>{x.dmg=d*f(x);});}],
 [/^This attack does (?:more damage equal to the damage this Pokémon has on it|damage to your opponent's Active Pokémon equal to the damage this Pokémon has on it)\./,(m,A)=>{A.cond=1;A.D.push(x=>{x.dmg+=x.a.d;});}],
 [/^This attack's damage is reduced by the amount of damage this Pokémon has on it\./,(m,A)=>{A.D.push(x=>{x.dmg=Math.max(0,x.dmg-x.a.d);});}],
 [/^This attack does damage to your opponent's Active Pokémon equal to this Pokémon's remaining HP\./,(m,A)=>{A.D.push(x=>{x.dmg=remHP(x.s,x.p,x.a);});}],
 [/^This attack's damage isn't affected by Weakness or by any effects on your opponent's Active Pokémon\./,(m,A)=>{A.D.push(x=>{x.iw=1;x.ie=1;});}],
 [/^This attack's damage isn't affected by Weakness\./,(m,A)=>{A.D.push(x=>{x.iw=1;});}],
 [/^This attack's damage isn't affected by any effects on your opponent's Active Pokémon\./,(m,A)=>{A.D.push(x=>{x.ie=1;});}],
 [/^Halve your opponent's Active Pokémon's remaining HP, rounded down\./,(m,A)=>{A.D.push(x=>{const r=remHP(x.s,1-x.p,x.d);x.dmg=r-Math.floor(r/20)*10;x.iw=1;x.ie=1;x.half=1;});}],
 [/^Discard all \[R\] and \[L\] Energy from this Pokémon, and this attack does (\d+) damage for each Energy you discarded in this way\./,(m,A)=>{const d=N(m[1]);A.scale=1;A.D.push(x=>{const k=eCnt(x.a.e,1)+eCnt(x.a.e,3);x.dmg=d*k;});A.X.push(x=>{dropE(x.s,x.p,x.a,1,15);dropE(x.s,x.p,x.a,3,15);});}],
 [/^You may discard 1 of your Benched Basic \[G\] Pokémon\. If you do, this attack does (\d+) more damage\./,(m,A)=>{const d=N(m[1]);const f=x=>{const pl=x.s.p[x.p];let b=-1,bv=1e9;for(let i=1;i<4;i++){const y=pl.m[i];if(y&&CARDS[y.c].stage===0&&isType(CARDS[y.c],0)&&y.d===0||y&&CARDS[y.c].stage===0&&isType(CARDS[y.c],0)){const v=CARDS[y.c].hp+eSum(y.e)*60;if(v<bv){bv=v;b=i;}}}return b;};A.D.push(x=>{const i=f(x);if(i<0) return;if(x.est){x.dmg+=d*0.7;return;}const need=remHP(x.s,1-x.p,x.d);if(calc(x.s,x.p,x.a,0,x.dmg,x)<need){leave(x.s,x.p,i,false);x.dmg+=d;}});}],
 [/^You may discard any number of your Benched \[W\] Pokémon\. This attack does (\d+) more damage for each Benched Pokémon you discarded in this way\./,(m,A)=>{const d=N(m[1]);A.D.push(x=>{const pl=x.s.p[x.p];const need=remHP(x.s,1-x.p,x.d);let cur=calc(x.s,x.p,x.a,0,x.dmg,x);const L=[];for(let i=1;i<4;i++) if(pl.m[i]&&isType(CARDS[pl.m[i].c],2)) L.push(i);if(cur>=need||!L.length) return;const k=Math.ceil((need-cur)/d);if(k<=L.length){L.sort((a,b)=>CARDS[pl.m[a].c].hp-CARDS[pl.m[b].c].hp);for(let j=0;j<k;j++) if(!x.est) leave(x.s,x.p,L[j],false);x.dmg+=d*k;}});}],
 [/^Discard up to 2 Pokémon Tool cards from your hand\. This attack does (\d+) damage for each card you discarded in this way\./,(m,A)=>{const d=N(m[1]);A.D.push(x=>{const pl=x.s.p[x.p];let k=0;for(let i=pl.hand.length-1;i>=0&&k<2;i--) if(pl.hand[i]>=0&&CARDS[pl.hand[i]].sub==='Tool'){k++;if(!x.est){pl.disc.push(pl.hand[i]);pl.hand.splice(i,1);}}x.dmg=d*k;});}],
 [/^Discard (a card|2 cards) from your hand\. If you can't(?: discard 2 cards)?, this attack does nothing\./,(m,A)=>{const k=m[1]==='a card'?1:2;A.D.push(x=>{const pl=x.s.p[x.p];if(pl.hand.length<k){x.fail=true;return;}if(!x.est) for(let j=0;j<k;j++){const i=worstHand(pl);const c=pl.hand[i];pl.hand.splice(i,1);if(c>=0) pl.disc.push(c);}});}],
 [/^Discard the top card of your deck\. If that card is a \[(\w)\] Pokémon, this attack does (\d+) more damage\./,(m,A)=>{const t=LT[m[1]],d=N(m[2]);A.rand=1;A.D.push(x=>{const pl=x.s.p[x.p];if(x.est){x.dmg+=d*0.3;return;}if(!pl.deck.length) return;const i=ri(pl.deck.length),c=pl.deck[i];pl.deck.splice(i,1);pl.disc.push(c);if(CARDS[c].P&&isType(CARDS[c],t)) x.dmg+=d;});}],
 [/^Discard the top card of your deck, and if that card is an Item, this attack does (\d+) more damage\./,(m,A)=>{const d=N(m[1]);A.rand=1;A.D.push(x=>{const pl=x.s.p[x.p];if(x.est){x.dmg+=d*0.3;return;}if(!pl.deck.length) return;const i=ri(pl.deck.length),c=pl.deck[i];pl.deck.splice(i,1);pl.disc.push(c);if(CARDS[c].sub==='Item') x.dmg+=d;});}],
 [/^Reveal all of your Pokémon in play and in your hand that have the Puppy Pile attack, and this attack does (\d+) damage for each Pokémon you revealed in this way\./,(m,A)=>{const d=N(m[1]);const pp=c=>c.P&&c.atks.some(a=>a.name==='Puppy Pile');A.D.push(x=>{const pl=x.s.p[x.p];let n=0;for(let i=0;i<4;i++) if(pl.m[i]&&pp(CARDS[pl.m[i].c])) n++;for(const c of pl.hand) if(c>=0&&pp(CARDS[c])) n++;x.dmg=d*n;});}],
 [/^Shuffle this Pokémon into your deck\./,(m,A)=>{A.X.push(x=>{if(benchCount(x.s.p[x.p])){shuffleIn(x.s,x.p,0);fillActive(x.s,x.p);}});}],
 [/^Reveal all of the Sweet Honey in your hand, and this attack does (\d+) damage for each card you revealed in this way\./,(m,A)=>{const d=N(m[1]);A.D.push(x=>{let n=0;for(const c of x.s.p[x.p].hand) if(c>=0&&CARDS[c].n===K['Sweet Honey']) n++;x.dmg=d*n;});}],
 [/^Reveal the top 3 cards of your deck\. This attack does (\d+) damage for each Pokémon with a Retreat Cost of 3 or more you find there\. Shuffle the revealed cards back into your deck\./,(m,A)=>{const d=N(m[1]);A.rand=1;A.D.push(x=>{x.dmg=d*peek(x,3,c=>c.P&&c.ret>=3);});}],
 [/^Reveal the top 6 cards of your deck\. This attack does (\d+) damage for each Pokémon you find there that has “Team Rocket” in its name\. Shuffle the revealed cards back into your deck\./,(m,A)=>{const d=N(m[1]);A.rand=1;A.D.push(x=>{x.dmg=d*peek(x,6,c=>c.P&&c.tr);});}],
 [/^Look at your opponent's hand, and this attack does (\d+) damage for each Trainer card you find there\./,(m,A)=>{const d=N(m[1]);A.D.push(x=>{const h=x.s.p[1-x.p].hand;if(x.est||x.s.sim){x.dmg=d*h.length*0.55;x.dmg=Math.round(x.dmg/10)*10;return;}let n=0;for(const c of h) if(!CARDS[c].P) n++;x.dmg=d*n;});}],
 [/^Choose 1 of your opponent's Active Pokémon's attacks and use it as this attack\./,(m,A)=>{A.copy=1;A.D.push(x=>{copyAtk(x,x.d);});}],
 [/^Choose 1 of your opponent's Pokémon's attacks and use it as this attack\. If this Pokémon doesn't have the necessary Energy to use that attack, this attack does nothing\./,(m,A)=>{A.copy=1;A.D.push(x=>{const o=x.s.p[1-x.p];let b=null,bv=-1;for(let i=0;i<4;i++) if(o.m[i]){const c=CARDS[o.m[i].c];for(const a of c.atks) if(missing(x.s,x.p,x.a,a)===0&&a.ed>bv&&!a.copy){bv=a.ed;b=a;}}if(b) runSub(x,b);});}],
 [/^Choose 1 of your Benched Pokémon's attacks, except any Pokémon ex, and use it as this attack\. If this Pokémon doesn't have the necessary Energy to use that attack, this attack does nothing\./,(m,A)=>{A.copy=1;A.D.push(x=>{const o=x.s.p[x.p];let b=null,bv=-1;for(let i=1;i<4;i++) if(o.m[i]&&!CARDS[o.m[i].c].ex){const c=CARDS[o.m[i].c];for(const a of c.atks) if(missing(x.s,x.p,x.a,a)===0&&a.ed>bv&&!a.copy){bv=a.ed;b=a;}}if(b) runSub(x,b);});}],
 [/^1 attack from among the Pokémon in your opponent's hand and deck is chosen at random, and you use the chosen attack as this attack\./,(m,A)=>{A.rand=1;A.copy=1;A.D.push(x=>{if(x.est){x.dmg=50;return;}const o=x.s.p[1-x.p];const L=[];for(const c of o.deck.concat(o.hand)) if(c>=0) for(const a of CARDS[c].atks) if(!a.copy) L.push(a);if(L.length) runSub(x,L[ri(L.length)]);});}],
 // --- Zielschaden ---
 [/^This attack does (\d+) damage to 1 of your opponent's Pokémon that have damage on them\./,(m,A)=>{const d=N(m[1]);A.ch='dam';A.sn=d;A.X.push(x=>{const i=tgt(x,'dam',d);if(i>=0) hit(x.s,x.p,i,d,x);});}],
 [/^This attack does (\d+) damage to 1 of your opponent's Pokémon for each Energy attached to that Pokémon\./,(m,A)=>{const d=N(m[1]);A.ch='any';A.sn=d*1.5;A.X.push(x=>{const i=tgt(x,'any',d);if(i>=0){const o=x.s.p[1-x.p].m[i];hit(x.s,x.p,i,d*eSum(o.e),x);}});}],
 [/^This attack does (\d+) damage to 1 of your opponent's Pokémon\. During your next turn, this Pokémon can't attack\./,(m,A)=>{const d=N(m[1]);A.ch='any';A.sn=d;A.X.push(x=>{const i=tgt(x,'any',d);if(i>=0) hit(x.s,x.p,i,d,x);x.a.na=x.s.turn+2;});}],
 [/^This attack does (\d+) damage to 1 of your opponent's Pokémon\./,(m,A)=>{const d=N(m[1]);A.ch='any';A.sn=d;A.X.push(x=>{const i=tgt(x,'any',d);if(i>=0) hit(x.s,x.p,i,d,x);});}],
 [/^This attack does (\d+) damage to 1 of your opponent's Benched Pokémon\./,(m,A)=>{const d=N(m[1]);A.ch='bench';A.sn=d*0.9;A.X.push(x=>{const i=tgt(x,'bench',d);if(i>0) hit(x.s,x.p,i,d,x);});}],
 [/^This attack does (\d+) damage to 2 of your opponent's Pokémon\./,(m,A)=>{const d=N(m[1]);A.sn=d*1.5;A.X.push(x=>{multi(x,d,2,0);});}],
 [/^This attack does (\d+) damage to each of your opponent's Pokémon\. During your next turn, this Pokémon's (.+?) attack does \+(\d+) damage to each of your opponent's Pokémon\./,(m,A)=>{const d=N(m[1]),k=N(m[3]);A.sn=d*1.6;A.X.push(x=>{const add=x.a.boT===x.s.turn?x.a.bo:0;for(let i=0;i<4;i++) hit(x.s,x.p,i,d+(i?add:0),x);x.a.bo=k;x.a.boA=x.atk.ix+1;x.a.boT=x.s.turn+2;});}],
 [/^This attack does (\d+) damage to each of your opponent's Pokémon\./,(m,A)=>{const d=N(m[1]);A.sn=d*1.7;A.X.push(x=>{for(let i=0;i<4;i++) hit(x.s,x.p,i,d,x);});}],
 [/^This attack also does (\d+) damage to 1 of your opponent's Benched Pokémon that has damage on it\./,(m,A)=>{const d=N(m[1]);A.ex=d*0.3;A.X.push(x=>{snipe(x,d,1,y=>y.d>0);});}],
 [/^This attack also does (\d+) damage to 1 of your opponent's Benched Pokémon\./,(m,A)=>{const d=N(m[1]);A.ch='bench';A.ex=d*0.6;A.X.push(x=>{const i=tgt(x,'bench',d);if(i>0) hit(x.s,x.p,i,d,x);});}],
 [/^This attack also does (\d+) damage to each of your opponent's Benched Pokémon that has damage on it\./,(m,A)=>{const d=N(m[1]);A.ex=d*0.6;A.X.push(x=>{for(let i=1;i<4;i++){const y=x.s.p[1-x.p].m[i];if(y&&y.d>0) hit(x.s,x.p,i,d,x);}});}],
 [/^This attack also does (\d+) damage to each of your opponent's Benched Pokémon that has any Energy attached\./,(m,A)=>{const d=N(m[1]);A.ex=d*0.6;A.X.push(x=>{for(let i=1;i<4;i++){const y=x.s.p[1-x.p].m[i];if(y&&y.e) hit(x.s,x.p,i,d,x);}});}],
 [/^This attack also does (\d+) damage to each of your opponent's Benched Pokémon\./,(m,A)=>{const d=N(m[1]);A.ex=d*1.2;A.X.push(x=>{for(let i=1;i<4;i++) hit(x.s,x.p,i,d,x);});}],
 [/^This attack also does (\d+) damage to each of your Benched Pokémon\./,(m,A)=>{const d=N(m[1]);A.X.push(x=>{for(let i=1;i<4;i++) if(x.s.p[x.p].m[i]) rawDmg(x.s,x.p,i,d,'eigen');});}],
 [/^This attack also does (\d+) damage to 1 of your (?:Benched )?Pokémon\./,(m,A)=>{const d=N(m[1]);A.X.push(x=>{const pl=x.s.p[x.p];let b=-1,bv=-1;for(let i=1;i<4;i++) if(pl.m[i]){const r=remHP(x.s,x.p,pl.m[i]);if(r>bv){bv=r;b=i;}}if(b>0) rawDmg(x.s,x.p,b,d,'eigen');});}],
 [/^This Pokémon also does (\d+) damage to itself and (\d+) damage to all Benched Pokémon \(both yours and your opponent's\)\./,(m,A)=>{const d=N(m[1]),k=N(m[2]);A.ex=k*0.5;A.X.push(x=>{x.a.d+=d;for(let i=1;i<4;i++){hit(x.s,x.p,i,k,x);if(x.s.p[x.p].m[i]) rawDmg(x.s,x.p,i,k,'eigen');}});}],
 [/^1 of your opponent's Pokémon is chosen at random (\d) times\. For each time a Pokémon was chosen, do (\d+) damage to it\./,(m,A)=>{const n=N(m[1]),d=N(m[2]);A.rand=1;A.sn=n*d*0.75;const dr=/Draco Meteor/.test(A.name);A.X.push(x=>{randHits(x,n+(dr?x.s.p[x.p].drayd===x.s.turn?1:0:0),d,0);});}],
 [/^1 of your opponent's Pokémon is chosen at random for each \[(\w)\] Energy attached to this Pokémon\. For each time a Pokémon was chosen, do (\d+) damage to it\./,(m,A)=>{const t=LT[m[1]],d=N(m[2]);A.rand=1;A.scale=1;A.D.push(x=>{x.snE=eCnt(x.a.e,t)*d*0.75;});A.sn=d;A.X.push(x=>{randHits(x,eCnt(x.a.e,t),d,0);});}],
 [/^1 of your opponent's Pokémon is chosen at random\. Do (\d+) damage to it\./,(m,A)=>{const d=N(m[1]);A.rand=1;A.sn=d*0.8;A.X.push(x=>{randHits(x,1,d,0);});}],
 [/^1 of your opponent's Benched Pokémon is chosen at random (\d) times\. For each time a Pokémon was chosen, also do (\d+) damage to it\./,(m,A)=>{const n=N(m[1]),d=N(m[2]);A.rand=1;A.ex=n*d*0.6;A.X.push(x=>{randHits(x,n,d,1);});}],
 [/^1 of your opponent's Benched Pokémon is chosen at random\. This attack also does (\d+) damage to it\./,(m,A)=>{const d=N(m[1]);A.rand=1;A.ex=d*0.6;A.X.push(x=>{randHits(x,1,d,1);});}],
 [/^1 other Pokémon \(either yours or your opponent's\) is chosen at random (\d) times?\. (?:For each time a Pokémon was chosen, do|Do) (\d+) damage to (?:it|the chosen Pokémon)\./,(m,A)=>{const n=N(m[1]),d=N(m[2]);A.rand=1;A.sn=n*d*0.5;A.X.push(x=>{for(let k=0;k<n;k++){const L=[];for(let i=0;i<4;i++){if(x.s.p[1-x.p].m[i]) L.push([1-x.p,i]);if(i>0&&x.s.p[x.p].m[i]) L.push([x.p,i]);}if(!L.length) return;const [q,i]=L[ri(L.length)];if(q!==x.p) hit(x.s,x.p,i,d,x);else rawDmg(x.s,q,i,d);}});}],
 [/^If this Pokémon has at least (\d) extra \[(\w)\] Energy attached, this attack also does (\d+) damage to (1|2) of your opponent's Benched Pokémon\./,(m,A)=>{const f=cond(`this Pokémon has at least ${m[1]} extra [${m[2]}] Energy attached`),d=N(m[3]),k=N(m[4]);A.scale=1;A.X.push(x=>{if(f(x)) multi(x,d,k,1);});}],
 [/^If (\w+) is on your Bench, this attack also does (\d+) damage to each of your opponent's Benched Pokémon\./,(m,A)=>{const f=cond(m[1]+' is on your Bench'),d=N(m[2]);A.X.push(x=>{if(f(x)) for(let i=1;i<4;i++) hit(x.s,x.p,i,d,x);});}],
 [/^Discard an Energy from this Pokémon, and this attack also does (\d+) damage to each of your opponent's Benched Pokémon\./,(m,A)=>{const d=N(m[1]);A.ex=d;A.X.push(x=>{if(!x.a.e) return;dropRand(x.s,x.p,x.a,1);for(let i=1;i<4;i++) hit(x.s,x.p,i,d,x);});}],
 [/^Discard a \[(\w)\] Energy from this Pokémon, and this attack also does (\d+) damage to 1 of your opponent's Benched Pokémon\./,(m,A)=>{const t=LT[m[1]],d=N(m[2]);A.ch='bench';A.ex=d*0.5;A.X.push(x=>{if(!eCnt(x.a.e,t)) return;dropE(x.s,x.p,x.a,t,1);const i=tgt(x,'bench',d);if(i>0) hit(x.s,x.p,i,d,x);});}],
 [/^Discard 2 \[(\w)\] Energy from this Pokémon, and this attack does (\d+) damage to 2 of your opponent's Pokémon\./,(m,A)=>{const t=LT[m[1]],d=N(m[2]);A.sn=d*1.6;A.X.push(x=>{dropE(x.s,x.p,x.a,t,2);multi(x,d,2,0);});}],
 [/^Discard 3 \[(\w)\] Energy from this Pokémon, and this attack does (\d+) damage to each of your opponent's Pokémon\./,(m,A)=>{const t=LT[m[1]],d=N(m[2]);A.sn=d*2;A.X.push(x=>{dropE(x.s,x.p,x.a,t,3);for(let i=0;i<4;i++) hit(x.s,x.p,i,d,x);});}],
 [/^Discard (?:all|2) \[(\w)\] Energy from this Pokémon\. This attack does (\d+) damage to 1 of your opponent's Pokémon\./,(m,A)=>{const t=LT[m[1]],d=N(m[2]),k=/^Discard all/.test(m[0])?15:2;A.ch='any';A.sn=d;A.X.push(x=>{dropE(x.s,x.p,x.a,t,k);const i=tgt(x,'any',d);if(i>=0) hit(x.s,x.p,i,d,x);});}],
 [/^Switch in 1 of your opponent's Benched Pokémon to the Active Spot\. If you do, this attack does (\d+) damage to the new Active Pokémon\./,(m,A)=>{const d=N(m[1]);A.ch='bench';A.sn=d;A.X.push(x=>{const i=tgt(x,'bench',d);if(i>0){swap(x.s,1-x.p,i);hit(x.s,x.p,0,d,x);}});}],
 [/^This attack is used twice in a row\. The second attack does (\d+) damage\.\(If the first attack Knocks Out your opponent's Active Pokémon, the second attack is used after your opponent chooses a new Active Pokémon\.\)/,(m,A)=>{const d=N(m[1]);A.ex=d;A.X.push(x=>{checkKO(x.s,x,x.p);if(!x.s.over&&x.s.p[1-x.p].m[0]&&x.s.p[x.p].m[0]===x.a) hit(x.s,x.p,0,d,x);});}],
 [/^Choose a spot from among your opponent's Active Spot and Bench\. At the end of your opponent's next turn, do (\d+) damage to the Pokémon in the spot you chose\./,(m,A)=>{const d=N(m[1]);A.ch='any';A.sn=d*0.8;A.X.push(x=>{const i=tgt(x,'any',d);const o=x.s.p[1-x.p];o.spots=o.spots.concat([{t:x.s.turn+1,i,d}]);});}],
 [/^Discard all Energy from this Pokémon\. Choose a spot from among your opponent's Active Spot and Bench\. At the end of your opponent's next turn, Knock Out the Pokémon in the spot you chose\./,(m,A)=>{A.ch='any';A.sn=120;A.X.push(x=>{dropAll(x.s,x.p,x.a);const i=tgt(x,'any',999);const o=x.s.p[1-x.p];o.spots=o.spots.concat([{t:x.s.turn+1,i,d:999}]);});}],
 [/^At the end of your opponent's next turn, do (\d+) damage to the Defending Pokémon\./,(m,A)=>{const k=N(m[1]);A.ex=k*0.6;A.X.push(x=>{const d=x.dm();if(d&&!noFx(x.s,d,x)){d.dl=k;d.dlT=x.s.turn+1;}});}],
 [/^Discard all Energy from this Pokémon\. At the end of your opponent's next turn, Knock Out the Defending Pokémon\./,(m,A)=>{A.ex=100;A.X.push(x=>{dropAll(x.s,x.p,x.a);const d=x.dm();if(d&&!noFx(x.s,d,x)){d.dl=999;d.dlT=x.s.turn+1;}});}],
 [/^Discard all Energy from this Pokémon\. Knock Out your opponent's Active Pokémon\./,(m,A)=>{A.ex=150;A.X.push(x=>{dropAll(x.s,x.p,x.a);const d=x.dm();if(d&&!noFx(x.s,d,x)){d.d=999;d.ka=x.s.turn;}});}],
 // --- Selbstschaden / Energie ---
 [/^This Pokémon also does (\d+) damage to itself\./,(m,A)=>{const k=N(m[1]);A.sd=k;A.X.push(x=>{x.a.d+=k;});}],
 [/^If your opponent's Pokémon is Knocked Out by damage from this attack, this Pokémon also does (\d+) damage to itself\./,(m,A)=>{const k=N(m[1]);A.X.push(x=>{const d=x.dm();if(d&&d.d>=maxHP(x.s,1-x.p,d)) x.a.d+=k;});}],
 [/^Discard all Energy (?:from|attached to) this Pokémon\./,(m,A)=>{A.dc=9;A.X.push(x=>dropAll(x.s,x.p,x.a));}],
 [/^Discard all \[(\w)\] Energy from this Pokémon\./,(m,A)=>{const t=LT[m[1]];A.dc=9;A.X.push(x=>dropE(x.s,x.p,x.a,t,15));}],
 [/^Discard (?:a|(\d)) \[(\w)\] Energy from this Pokémon\./,(m,A)=>{const k=m[1]?N(m[1]):1,t=LT[m[2]];A.dc=k;A.X.push(x=>dropE(x.s,x.p,x.a,t,k));}],
 [/^Discard (?:Fire|Grass|Water2 )\[(\w)\] Energy from this Pokémon\./,(m,A)=>{const t=LT[m[1]],k=/Water2/.test(m[0])?2:1;A.dc=k;A.X.push(x=>dropE(x.s,x.p,x.a,t,k));}],
 [/^Discard a \[(\w)\], \[(\w)\], and \[(\w)\] Energy from this Pokémon\./,(m,A)=>{const L=[LT[m[1]],LT[m[2]],LT[m[3]]];A.dc=3;A.X.push(x=>{for(const t of L) dropE(x.s,x.p,x.a,t,1);});}],
 [/^Discard a \[(\w)\] and a \[(\w)\] Energy from this Pokémon\./,(m,A)=>{const L=[LT[m[1]],LT[m[2]]];A.dc=2;A.X.push(x=>{for(const t of L) dropE(x.s,x.p,x.a,t,1);});}],
 [/^Discard (a|\d) (?:random )?Energy from this Pokémon\./,(m,A)=>{const k=m[1]==='a'?1:N(m[1]);A.dc=k;A.X.push(x=>dropBad(x.s,x.p,x.a,k));}],
 [/^Discard (a|\d) random Energy from among the Energy attached to all Pokémon \(both yours and your opponent's\)\./,(m,A)=>{const k=m[1]==='a'?1:N(m[1]);A.rand=1;A.X.push(x=>{for(let j=0;j<k;j++) dropAny(x.s,[0,1]);});}],
 [/^Discard (a|\d) random Energy from among the Energy attached to all of your Pokémon\./,(m,A)=>{const k=m[1]==='a'?1:N(m[1]);A.rand=1;A.X.push(x=>{for(let j=0;j<k;j++) dropAny(x.s,[x.p]);});}],
 [/^Discard (a|\d) random Energy from your opponent's Active Pokémon\./,(m,A)=>{const k=m[1]==='a'?1:N(m[1]);A.ex=22*k;A.X.push(x=>{const d=x.dm();if(d&&!noFx(x.s,d,x)) dropRand(x.s,1-x.p,d,k);});}],
 [/^Discard a \[(\w)\] Energy from your opponent's Active Pokémon\./,(m,A)=>{const t=LT[m[1]];A.ex=5;A.X.push(x=>{const d=x.dm();if(d&&!noFx(x.s,d,x)) dropE(x.s,1-x.p,d,t,1);});}],
 [/^Discard a random Energy from both Active Pokémon\./,(m,A)=>{A.ex=8;A.X.push(x=>{const d=x.dm();dropRand(x.s,x.p,x.a,1);if(d&&!noFx(x.s,d,x)) dropRand(x.s,1-x.p,d,1);});}],
 [/^If this Pokémon evolved from (\w+) during this turn, discard 2 random Energy from your opponent's Active Pokémon\./,(m,A)=>{const n=nid(m[1]);A.X.push(x=>{const d=x.dm();if(x.a.ev===x.s.turn&&x.a.evf===n&&d) dropRand(x.s,1-x.p,d,2);});}],
 [/^Take (a|\d) \[(\w)\] Energy from your Energy Zone and attach it to this Pokémon\./,(m,A)=>{const k=m[1]==='a'?1:N(m[1]),t=LT[m[2]];A.ex=22*k;A.X.push(x=>zoneA(x,t===8?bestT(x):t,k));}],
 [/^Take a \[(\w)\] and a \[(\w)\] Energy from your Energy Zone and attach them to this Pokémon\./,(m,A)=>{const t=LT[m[1]],u=LT[m[2]];A.ex=44;A.X.push(x=>{zoneA(x,t,1);zoneA(x,u,1);});}],
 [/^Take (a|\d) \[(\w)\] Energy from your Energy Zone and attach it to 1 of your Benched (Basic )?(?:\[(\w)\] )?Pokémon\./,(m,A)=>{const k=m[1]==='a'?1:N(m[1]),t=LT[m[2]],bs=!!m[3],u=m[4]?LT[m[4]]:-1;A.ex=22*k;A.X.push(x=>giveE(x.s,x.p,t===8?bestT(x):t,k,'bench1',c=>(!bs||c.stage===0)&&(u<0||isType(c,u)),1));}],
 [/^Take a random Energy from among .+ and attach it to 1 of your Benched Pokémon\./,(m,A)=>{A.rand=1;A.ex=10;A.X.push(x=>giveE(x.s,x.p,ri(8),1,'bench1',null,1));}],
 [/^Take 3 \[P\] Energy from your Energy Zone and attach it to your \[P\] Pokémon in any way you like\./,(m,A)=>{A.ex=66;A.X.push(x=>giveE(x.s,x.p,4,3,'all',c=>isType(c,4),1));}],
 [/^Take a \[R\], \[W\], and \[L\] Energy from your Energy Zone and attach them to your Benched Basic Pokémon in any way you like\./,(m,A)=>{A.ex=60;A.X.push(x=>{for(const t of [1,2,3]) giveE(x.s,x.p,t,1,'bench',c=>c.stage===0,1);});}],
 [/^Take a \[P\] Energy from your Energy Zone and attach it to Mesprit or Azelf\./,(m,A)=>{const S=names(['Mesprit','Azelf']);A.ex=20;A.X.push(x=>giveE(x.s,x.p,4,1,'all',c=>S.has(c.n),1));}],
 [/^Choose 2 of your Benched Pokémon\. For each of those Pokémon, take a \[(\w)\] Energy from your Energy Zone and attach it to that Pokémon\./,(m,A)=>{const t=LT[m[1]];A.ex=40;A.X.push(x=>{const pl=x.s.p[x.p];const L=[];for(let i=1;i<4;i++) if(pl.m[i]) L.push([eNeed(x.s,x.p,pl.m[i],t),i]);L.sort((a,b)=>b[0]-a[0]);for(const [,i] of L.slice(0,2)) zone(x.s,x.p,i,t,1,1);});}],
 [/^Move all Energy from this Pokémon to (?:1 of your Benched Pokémon|your Benched Pokémon in any way you like)\./,(m,A)=>{A.X.push(x=>moveAll(x,-1));}],
 [/^Move all \[(\w)\] Energy from this Pokémon to 1 of your Benched Pokémon\./,(m,A)=>{const t=LT[m[1]];A.X.push(x=>moveAll(x,t));}],
 [/^Move 2 (?:\[(\w)\] |random )Energy from this Pokémon to 1 of your Benched Pokémon\./,(m,A)=>{A.X.push(x=>{const pl=x.s.p[x.p];let e=x.a.e,k=Math.min(2,eSum(e));if(!k||!benchCount(pl)) return;const t=m[1]?LT[m[1]]:eRandType(e);k=Math.min(2,eCnt(e,t));if(!k) return;x.a.e=(x.a.e-eOne(t)*k)|0;giveE(x.s,x.p,t,k,'bench1');});}],
 [/^You may move any amount of Energy from your Pokémon in play to your other Pokémon in any way you like\./,(m,A)=>{A.X.push(x=>{});}],
 // --- Heilen ---
 [/^Heal (\d+) damage from this Pokémon\. During your opponent's next turn, the Defending Pokémon can't retreat\./,(m,A)=>{const k=N(m[1]);A.ex=15;A.X.push(x=>{heal(x.s,x.a,k);const d=x.dm();if(d&&!noFx(x.s,d,x)) d.nr=x.s.turn+1;});}],
 [/^Heal (\d+) damage from this Pokémon\./,(m,A)=>{const k=N(m[1]);A.hl=k;A.ex=k*0.4;A.X.push(x=>heal(x.s,x.a,k));}],
 [/^Heal from this Pokémon the same amount of damage you did to your opponent's Active Pokémon\./,(m,A)=>{A.ex=25;A.X.push(x=>heal(x.s,x.a,x.hitAct));}],
 [/^Heal (\d+) damage from each of your Pokémon\./,(m,A)=>{const k=N(m[1]);A.ex=k*0.7;A.X.push(x=>{for(let i=0;i<4;i++) heal(x.s,x.s.p[x.p].m[i],k);});}],
 [/^Heal (\d+) damage from each of your \[(\w)\] Pokémon\./,(m,A)=>{const k=N(m[1]),t=LT[m[2]];A.ex=k*0.6;A.X.push(x=>{for(let i=0;i<4;i++){const y=x.s.p[x.p].m[i];if(y&&isType(CARDS[y.c],t)) heal(x.s,y,k);}});}],
 [/^Heal (\d+) damage from each of your Benched (Basic )?Pokémon\./,(m,A)=>{const k=N(m[1]),b=!!m[2];A.ex=k*0.4;A.X.push(x=>{for(let i=1;i<4;i++){const y=x.s.p[x.p].m[i];if(y&&(!b||CARDS[y.c].stage===0)) heal(x.s,y,k);}});}],
 [/^Heal (\d+) damage from 1 of your (Benched )?Pokémon\./,(m,A)=>{const k=N(m[1]),b=m[2]?1:0;A.ex=k*0.4;A.X.push(x=>{let y=null;for(let i=b;i<4;i++){const z=x.s.p[x.p].m[i];if(z&&(!y||z.d>y.d)) y=z;}if(y) heal(x.s,y,k);});}],
 [/^If a Stadium is in play, heal (\d+) damage from this Pokémon\./,(m,A)=>{const k=N(m[1]);A.X.push(x=>{if(x.s.stad) heal(x.s,x.a,k);});}],
 [/^If your opponent's Active Pokémon is Poisoned, heal (\d+) damage from this Pokémon\./,(m,A)=>{const k=N(m[1]);A.X.push(x=>{const d=x.dm();if(d&&d.st&PSN) heal(x.s,x.a,k);});}],
 [/^This Pokémon is now Asleep\. Heal (\d+) damage from it\./,(m,A)=>{const k=N(m[1]);A.X.push(x=>{x.ownFx=1;status(x.s,x.p,x.a,SLP,x);x.ownFx=0;heal(x.s,x.a,k);});}],
 // --- Status ---
 [/^Your opponent's Active Pokémon is now Poisoned\. Do (\d+) damage to this Pokémon instead of the usual amount for this Special Condition\./,(m,A)=>{const k=N(m[1]);A.ex=k*1.2;A.X.push(x=>status(x.s,1-x.p,x.dm(),PSN,x,k));}],
 [/^Your opponent's Active Pokémon is now Asleep\. Your opponent flips 2 coins for this Special Condition, and if any of them are tails, that Pokémon is still Asleep\./,(m,A)=>{A.ex=32;A.X.push(x=>{const d=x.dm();if(d){status(x.s,1-x.p,d,SLP,x);d.slE=1;}});}],
 [/^Your opponent's Active Pokémon is now ([\w ]+?)\. Shuffle this Pokémon and all attached cards into your deck\./,(m,A)=>{const b=stBits(m[1]);A.ex=25;A.X.push(x=>{status(x.s,1-x.p,x.dm(),b,x);if(benchCount(x.s.p[x.p])){shuffleIn(x.s,x.p,0);fillActive(x.s,x.p);}});}],
 [/^Your opponent's Active Pokémon is now Poisoned\. During your opponent's next turn, that Pokémon can't retreat\./,(m,A)=>{A.ex=22;A.X.push(x=>{const d=x.dm();status(x.s,1-x.p,d,PSN,x);if(d&&!noFx(x.s,d,x)) d.nr=x.s.turn+1;});}],
 [/^Your opponent's Active Pokémon is now ([\w ]+?)\./,(m,A)=>{const b=stBits(m[1]);if(!b) return false;A.ex=((b&PSN)?14:0)+((b&BRN)?18:0)+((b&SLP)?18:0)+((b&PAR)?40:0)+((b&CNF)?18:0);A.X.push(x=>status(x.s,1-x.p,x.dm(),b,x));}],
 [/^If a Stadium is in play, your opponent's Active Pokémon is now (\w+)\./,(m,A)=>{const b=stBits(m[1]);A.ex=8;A.X.push(x=>{if(x.s.stad) status(x.s,1-x.p,x.dm(),b,x);});}],
 [/^If any of your Pokémon were Knocked Out by damage from an attack during your opponent's last turn, your opponent's Active Pokémon is now Paralyzed\./,(m,A)=>{A.X.push(x=>{if(x.s.p[x.p].koL===x.s.turn-1) status(x.s,1-x.p,x.dm(),PAR,x);});}],
 [/^During this turn, if this Pokémon moved from your Bench to the Active Spot, your opponent's Active Pokémon is now Paralyzed\./,(m,A)=>{A.ex=15;A.X.push(x=>{if(x.a.mv===x.s.turn) status(x.s,1-x.p,x.dm(),PAR,x);});}],
 [/^Both Active Pokémon are now (\w+)\./,(m,A)=>{const b=stBits(m[1]);A.X.push(x=>{status(x.s,1-x.p,x.dm(),b,x);x.ownFx=1;status(x.s,x.p,x.a,b,x);x.ownFx=0;});}],
 [/^This Pokémon is now (\w+)\./,(m,A)=>{const b=stBits(m[1]);A.X.push(x=>{x.ownFx=1;status(x.s,x.p,x.a,b,x);x.ownFx=0;});}],
 [/^Choose either Poisoned or Confused\. Your opponent's Active Pokémon is now affected by that Special Condition\./,(m,A)=>{A.ex=18;A.X.push(x=>{const d=x.dm();if(d) status(x.s,1-x.p,d,(d.st&PSN)?CNF:PSN,x);});}],
 [/^1 Special Condition from among Asleep, Burned, Confused, Paralyzed, and Poisoned is chosen at random.+will not be chosen\./,(m,A)=>{A.rand=1;A.ex=20;A.X.push(x=>{const d=x.dm();if(!d) return;const L=[1,2,4,8,16].filter(b=>!(d.st&b));if(L.length) status(x.s,1-x.p,d,L[ri(L.length)],x);});}],
 [/^This Pokémon recovers from all Special Conditions\./,(m,A)=>{A.X.push(x=>{x.a.st=0;});}],
 // --- Folgezug-Effekte ---
 [/^During your opponent's next turn, the Defending Pokémon can't retreat\./,(m,A)=>{A.ex=8;A.X.push(x=>{const d=x.dm();if(d&&!noFx(x.s,d,x)) d.nr=x.s.turn+1;});}],
 [/^During your opponent's next turn, the Defending Pokémon can't attack\./,(m,A)=>{A.ex=40;A.X.push(x=>{const d=x.dm();if(d&&!noFx(x.s,d,x)) d.na=x.s.turn+1;});}],
 [/^If the Defending Pokémon is a Basic Pokémon, it can't attack during your opponent's next turn\./,(m,A)=>{A.ex=20;A.X.push(x=>{const d=x.dm();if(d&&CARDS[d.c].stage===0&&!noFx(x.s,d,x)) d.na=x.s.turn+1;});}],
 [/^During your opponent's next turn, this Pokémon takes -(\d+) damage from attacks and has no Weakness\./,(m,A)=>{const k=N(m[1]);A.ex=k*0.7;A.X.push(x=>{x.a.rd=k;x.a.rdT=x.s.turn+1;x.a.rdx=0;x.a.nw=x.s.turn+1;});}],
 [/^During your opponent's next turn, this Pokémon takes -(\d+) damage from attacks from your opponent's Pokémon ex\./,(m,A)=>{const k=N(m[1]);A.ex=k*0.4;A.X.push(x=>{x.a.rd=k;x.a.rdT=x.s.turn+1;x.a.rdx=1;});}],
 [/^During your opponent's next turn, this Pokémon takes -(\d+) damage from attacks\./,(m,A)=>{const k=N(m[1]);A.ex=k*0.7;A.X.push(x=>{x.a.rd=k;x.a.rdT=x.s.turn+1;x.a.rdx=0;});}],
 [/^During your opponent's next turn, this Pokémon takes \+(\d+) damage from attacks\./,(m,A)=>{const k=N(m[1]);A.X.push(x=>{x.a.tm=k;x.a.tmT=x.s.turn+1;});}],
 [/^During your opponent's next turn, this Pokémon has no Weakness\./,(m,A)=>{A.X.push(x=>{x.a.nw=x.s.turn+1;});}],
 [/^During your opponent's next turn, prevent all damage done to this Pokémon by attacks if that damage is 40 or less\./,(m,A)=>{A.ex=12;A.X.push(x=>{x.a.sh40=x.s.turn+1;});}],
 [/^Prevent all damage done to this Pokémon by attacks from Basic Pokémon during your opponent's next turn\./,(m,A)=>{A.ex=22;A.X.push(x=>{x.a.shb=x.s.turn+1;});}],
 [/^During your opponent's next turn, attacks used by the Defending Pokémon do -(\d+) damage\./,(m,A)=>{const k=N(m[1]);A.ex=k*0.6;A.X.push(x=>{const d=x.dm();if(d&&!noFx(x.s,d,x)){d.am=k;d.amT=x.s.turn+1;}});}],
 [/^During your opponent's next turn, if the Defending Pokémon tries to use an attack, your opponent flips a coin\. If tails, that attack doesn't happen\./,(m,A)=>{A.ex=22;A.X.push(x=>{const d=x.dm();if(d&&!noFx(x.s,d,x)) d.fl=x.s.turn+1;});}],
 [/^If the Defending Pokémon tries to use an attack, your opponent flips a coin\. If tails, that attack doesn't happen\. This effect lasts until the Defending Pokémon leaves the Active Spot, and it doesn't stack\./,(m,A)=>{A.ex=28;A.X.push(x=>{const d=x.dm();if(d&&!noFx(x.s,d,x)) d.fl=9999;});}],
 [/^During your opponent's next turn, attacks used by the Defending Pokémon cost (\d) \[C\] more(, and its Retreat Cost is (\d) \[C\] more)?\./,(m,A)=>{const k=N(m[1]),r=m[3]?N(m[3]):0;A.ex=12*k;A.X.push(x=>{const d=x.dm();if(d&&!noFx(x.s,d,x)){d.cu=k;d.cuT=x.s.turn+1;if(r){d.ru=r;d.ruT=x.s.turn+1;}}});}],
 [/^During your opponent's next turn, if this Pokémon is damaged by an attack, do (\d+) damage to the Attacking Pokémon\./,(m,A)=>{const k=N(m[1]);A.ex=k*0.6;A.X.push(x=>{x.a.ct=k;x.a.ctT=x.s.turn+1;});}],
 [/^During your next turn, this Pokémon can't attack\./,(m,A)=>{A.cd=1;A.X.push(x=>{x.a.na=x.s.turn+2;});}],
 [/^During your next turn, this Pokémon can't use ([\w' -]+)\./,(m,A)=>{A.cd=1;A.X.push(x=>{x.a.nx=x.atk.ix+1;x.a.nxT=x.s.turn+2;});}],
 [/^During your next turn, this Pokémon's (.+?) attack does \+(\d+) damage\./,(m,A)=>{const k=N(m[2]);A.ex=k*0.3;A.X.push(x=>{x.a.bo=k;x.a.boA=x.atk.ix+1;x.a.boT=x.s.turn+2;});}],
 [/^During your next turn, this Pokémon's (.+?) does -(\d+) damage\./,(m,A)=>{const k=N(m[2]);A.X.push(x=>{x.a.bo=-k;x.a.boA=x.atk.ix+1;x.a.boT=x.s.turn+2;});}],
 [/^Until this Pokémon leaves the Active Spot, this Pokémon's (.+?) attack does \+(\d+) damage\. This effect stacks\./,(m,A)=>{const k=N(m[2]);A.ex=k*0.5;A.X.push(x=>{x.a.sb+=k;});}],
 [/^During your next turn, attacks used by your (?:\[(\w)\] )?Pokémon do \+(\d+) damage to your opponent's Active Pokémon\./,(m,A)=>{const k=N(m[2]);A.ex=k*0.5;A.X.push(x=>{const pl=x.s.p[x.p];pl.rfT=x.s.turn+2;pl.rfA=k;});}],
 [/^During your next turn, the Defending Pokémon takes \+(\d+) damage from attacks\./,(m,A)=>{const k=N(m[1]);A.ex=k*0.4;A.X.push(x=>{const d=x.dm();if(d&&!noFx(x.s,d,x)){d.tm=k;d.tmT=x.s.turn+2;}});}],
 [/^During your opponent's next turn, they can't play any Item cards from their hand\./,(m,A)=>{A.ex=12;A.X.push(x=>{x.s.p[1-x.p].ni=x.s.turn+1;});}],
 [/^Your opponent can't use any Supporter cards from their hand during their next turn\./,(m,A)=>{A.ex=14;A.X.push(x=>{x.s.p[1-x.p].ns=x.s.turn+1;});}],
 [/^During your opponent's next turn, they can't play any Trainer cards from their hand\./,(m,A)=>{A.ex=25;A.X.push(x=>{x.s.p[1-x.p].nT=x.s.turn+1;});}],
 [/^If this is the first time this Pokémon has used an attack after coming into play, during your opponent's next turn, they can't use any Trainer cards from their hand\./,(m,A)=>{A.ex=12;A.X.push(x=>{if(!x.fa0) x.s.p[1-x.p].nT=x.s.turn+1;});}],
 [/^During your opponent's next turn, they can't take any Energy from their Energy Zone to attach to their Active Pokémon\./,(m,A)=>{A.ex=18;A.X.push(x=>{x.s.p[1-x.p].nea=x.s.turn+1;});}],
 [/^During your opponent's next turn, if they attach Energy from their Energy Zone to the Defending Pokémon, that Pokémon will be Asleep\./,(m,A)=>{A.ex=8;}],
 [/^During your opponent's next turn, they can't play any Pokémon from their hand to evolve their Pokémon\./,(m,A)=>{A.ex=12;A.X.push(x=>{x.s.p[1-x.p].nev=x.s.turn+1;});}],
 [/^During your opponent's next turn, they can't get any points\./,(m,A)=>{A.ex=30;A.X.push(x=>{x.s.p[1-x.p].np=x.s.turn+1;});}],
 [/^During your opponent's next turn, if this Pokémon is in the Active Spot when your opponent's Active Pokémon retreats, this attack does \d+ damage to the new Active Pokémon\./,(m,A)=>{A.ex=6;}],
 [/^The Defending Pokémon loses all Abilities\. This effect lasts until the Defending Pokémon leaves the Active Spot\./,(m,A)=>{A.ex=10;A.X.push(x=>{const d=x.dm();if(d&&!noFx(x.s,d,x)) d.ao=1;});}],
 [/^1 of your opponent's Active Pokémon's attacks is chosen at random\. During your opponent's next turn, that Pokémon can't use the chosen attack\./,(m,A)=>{A.rand=1;A.ex=20;A.X.push(x=>{const d=x.dm();if(d&&!noFx(x.s,d,x)){d.nx=1+ri(Math.max(1,CARDS[d.c].atks.length));d.nxT=x.s.turn+1;}});}],
 // --- Wechsel ---
 [/^(?:You may switch|Switch) this Pokémon with 1 of your Benched (?:\[(\w)\] )?Pokémon\./,(m,A)=>{const t=m[1]?LT[m[1]]:-1;A.sw=1;A.ex=15;A.X.push(x=>{x.sw=t;});}],
 [/^Switch out your opponent's Active Pokémon to the Bench\. \(Your opponent chooses the new Active Pokémon\.\)/,(m,A)=>{A.ex=6;A.X.push(x=>{const d=x.dm();if(d&&!noFx(x.s,d,x)) x.osw=1;});}],
 [/^You may shuffle this Pokémon and all attached cards into your deck\./,(m,A)=>{A.X.push(x=>{if(benchCount(x.s.p[x.p])&&x.a.d>=60){shuffleIn(x.s,x.p,0);fillActive(x.s,x.p);}});}],
 // --- Karten ---
 [/^Draw a card for each Poochyena you have in play\./,(m,A)=>{const f=counter('Poochyena you have in play');A.ex=15;A.X.push(x=>draw(x.s,x.p,f(x)));}],
 [/^Draw (a card|\d cards)\./,(m,A)=>{const k=m[1]==='a card'?1:N(m[1]);A.ex=14*k;A.X.push(x=>draw(x.s,x.p,k));}],
 [/^Each player draws a card\./,(m,A)=>{A.ex=2;A.X.push(x=>{draw(x.s,x.p,1);draw(x.s,1-x.p,1);});}],
 [/^Draw cards until you have the same number of cards in your hand as your opponent\./,(m,A)=>{A.ex=15;A.X.push(x=>{const k=x.s.p[1-x.p].hand.length-x.s.p[x.p].hand.length;if(k>0) draw(x.s,x.p,k);});}],
 [/^Shuffle your hand into your deck\. Draw a card for each card in your opponent's hand\./,(m,A)=>{A.ex=10;A.X.push(x=>{const k=x.s.p[1-x.p].hand.length;handAllToDeck(x.s,x.p);draw(x.s,x.p,k);});}],
 [/^Put (?:a|1) random (Basic )?(?:\[(\w)\] )?Pokémon from your deck into your hand\./,(m,A)=>{const b=!!m[1],t=m[2]?LT[m[2]]:-1;A.ex=16;A.X.push(x=>fetch(x.s,x.p,c=>c.P&&(!b||c.stage===0)&&(t<0||isType(c,t)),1));}],
 [/^Put a random (Supporter) card from your deck into your hand\./,(m,A)=>{A.ex=16;A.X.push(x=>fetch(x.s,x.p,c=>c.sub==='Supporter',1));}],
 [/^Put a random card that evolves from (\w+) from your deck into your hand\./,(m,A)=>{const n=nid(m[1]);A.ex=16;A.X.push(x=>fetch(x.s,x.p,c=>c.P&&c.from===n,1));}],
 [/^Put a random Item card from your discard pile into your hand\./,(m,A)=>{A.ex=12;A.X.push(x=>fromDisc(x.s,x.p,c=>c.sub==='Item',1));}],
 [/^Put (\d) random (.+?) from your deck onto your Bench\./,(m,A)=>{const k=N(m[1]);const t=m[2];let f;if(t==='Basic Pokémon') f=c=>c.P&&c.stage===0;else {const L=names(t.replace(/^cards? from among /,'').split(/ and | or /));f=c=>L.has(c.n);}A.ex=18*k;A.X.push(x=>{const pl=x.s.p[x.p];for(let j=0;j<k;j++){if(freeSlot(pl)<0) return;const ix=[];pl.deck.forEach((c,i)=>{if(f(CARDS[c])) ix.push(i);});if(!ix.length) return;const i=ix[ri(ix.length)],c=pl.deck[i];pl.deck.splice(i,1);putBench(x.s,x.p,c);}});}],
 [/^Put a random card from your deck that evolves from this Pokémon onto this Pokémon to evolve it\./,(m,A)=>{A.ex=25;A.X.push(x=>evoFromDeck(x.s,x.p,0,()=>true));}],
 [/^Discard the top (?:card|(\d) cards) of your opponent's deck\./,(m,A)=>{const k=m[1]?N(m[1]):1;A.ex=3*k;A.X.push(x=>mill(x.s,1-x.p,k));}],
 [/^Discard the top (?:card|(\d) cards) of your deck\./,(m,A)=>{const k=m[1]?N(m[1]):1;A.X.push(x=>mill(x.s,x.p,k));}],
 [/^Discard the top 5 cards of each player's deck\./,(m,A)=>{A.X.push(x=>{mill(x.s,0,5);mill(x.s,1,5);});}],
 [/^Your opponent reveals their hand\. Choose a Supporter card you find there and discard it\./,(m,A)=>{A.ex=16;A.X.push(x=>dropSup(x.s,1-x.p));}],
 [/^Your opponent reveals their hand\. Choose a card you find there and shuffle it into your opponent's deck\./,(m,A)=>{A.ex=14;A.X.push(x=>handToDeck(x.s,1-x.p,1));}],
 [/^(?:Discard a random card from your opponent's hand|Your opponent reveals a random card from their hand and shuffles it into their deck|Look at a random card from your opponent's hand and shuffle it into their deck)\./,(m,A)=>{A.ex=13;A.X.push(x=>handToDeck(x.s,1-x.p,1));}],
 [/^Discard a random (Item|Pokémon Tool) card from your opponent's hand\./,(m,A)=>{const u=m[1]==='Item'?'Item':'Tool';A.ex=8;A.X.push(x=>{const h=x.s.p[1-x.p].hand;for(let i=0;i<h.length;i++) if(h[i]>=0&&CARDS[h[i]].sub===u){x.s.p[1-x.p].disc.push(h[i]);h.splice(i,1);return;}});}],
 [/^Your opponent reveals their hand\./,(m,A)=>{}],
 [/^Before doing damage, discard all Pokémon Tools from your opponent's Active Pokémon\./,(m,A)=>{A.ex=6;A.B.push(x=>{if(x.d.t){x.s.p[1-x.p].disc.push(x.d.t-1);x.d.t=0;}});}],
 [/^Discard all Pokémon Tools from your opponent's Active Pokémon\./,(m,A)=>{A.ex=6;A.X.push(x=>{const d=x.dm();if(d&&d.t){x.s.p[1-x.p].disc.push(d.t-1);d.t=0;}});}],
 [/^Before doing damage, shuffle all Pokémon Tools from each of your opponent's Pokémon into their deck\./,(m,A)=>{A.ex=8;A.B.push(x=>{const o=x.s.p[1-x.p];for(let i=0;i<4;i++) if(o.m[i]&&o.m[i].t){o.deck.push(o.m[i].t-1);o.m[i].t=0;}});}],
 [/^(?:Discard a Stadium in play|If your opponent has a Stadium in play, discard it)\./,(m,A)=>{A.ex=4;A.X.push(x=>{x.s.stad=0;});}],
 [/^If your opponent's Active Pokémon is an evolved Pokémon, devolve it by putting the highest Stage Evolution card on it into your opponent's hand\./,(m,A)=>{A.ex=25;A.X.push(x=>{const d=x.dm();if(d&&d.un&&d.un.length&&!noFx(x.s,d,x)){x.s.p[1-x.p].hand.push(d.c);const L=d.un.slice();d.c=L.pop();d.un=L.length?L:null;d.st=0;}});}],
 [/^You can use this attack only if you have Uxie and Azelf on your Bench\. Discard all Energy from this Pokémon\./,(m,A)=>{const a=nid('Uxie'),b=nid('Azelf');A.req=(s,p)=>hasName(s.p[p],a)&&hasName(s.p[p],b);A.X.push(x=>dropAll(x.s,x.p,x.a));}],
 [/^If this Pokémon has damage on it, this attack can be used for 1 \[(\w)\] Energy\./,(m,A)=>{A.altT=LT[m[1]];A.alt=(s,p,y)=>y.d>0;}],
 [/^If you have no cards in your deck, this attack can be used for 1 \[(\w)\] Energy\./,(m,A)=>{A.altT=LT[m[1]];A.alt=(s,p,y)=>s.p[p].deck.length===0;}],
 [/^Change the type of (?:the next Energy|a random Energy).+?\[M\]\./,(m,A)=>{A.ex=10;A.X.push(x=>{const o=x.s.p[1-x.p];if(/next Energy/.test(m[0])) o.en=ri(8);else{const d=x.dm();if(d&&d.e&&!noFx(x.s,d,x)){const t=eRandType(d.e);d.e=(d.e-eOne(t)+eOne(ri(8)))|0;}}});}],
];
const isRand=t=>/random|Flip|coin/i.test(t);
function parseAttack(c,a,ix){
  const A={name:norm(a.name),ix,base:a.dmg||0,D:[],X:[],B:[],rand:0,ch:null,ex:0,sn:0,ed:0,ct:[0,0,0,0,0,0,0,0,0],cc:0,n:0,cl:[],text:norm(a.text)||'',sr:norm(a.name)==='Sweets Relay'};
  for(const t of a.cost){ const k=TI[t]; if(k===8) A.cc++; else A.ct[k]++; A.n++; }
  for(let t=0;t<8;t++) if(A.ct[t]) A.cl.push([t,A.ct[t]]);
  let r=A.text; let guard=0;
  while(r&&guard++<12){ r=r.trim(); if(!r) break; let ok=false;
    for(const [re,f] of AR){ const m=r.match(re); if(!m) continue; const rest=r.slice(m[0].length).trim(); const z=f(m,A,rest); if(z===false) continue; r=typeof z==='string'?z:rest; ok=true; break; }
    if(!ok){ const k=r.indexOf('. '); const st=k<0?r:r.slice(0,k+1); if(!unsupported.atk.has(st)) unsupported.atk.set(st,[]); unsupported.atk.get(st).push(c.name); r=k<0?'':r.slice(k+2); A.uns=1; } }
  // Erwartungsschaden (statisch) für Heuristik
  let ed=A.base; const t=A.text; let m;
  if((m=t.match(/Flip (\d+) coins\. This attack does (\d+) damage for each heads/))) ed=N(m[1])*N(m[2])/2; else if((m=t.match(/until you get tails\. This attack does (\d+) damage/))) ed=N(m[1]);
  else if((m=t.match(/Flip a coin\. If heads, this attack does (\d+) more/))) ed+=N(m[1])/2; else if(/^Flip a coin\. If tails, this attack does nothing/.test(t)) ed*=0.5;
  else if((m=t.match(/does (\d+) (more )?damage for each/))) ed=(m[2]?ed:0)+N(m[1])*2; else if((m=t.match(/^If .+ this attack does (\d+) more damage/))) ed+=N(m[1])*0.5;
  if(A.sn) ed=Math.max(ed,A.sn);
  A.ed=ed; return A; }
// Hilfsfunktionen für Attacken
function fillActive(s,q){ const pl=s.p[q]; if(pl.m[0]) return; const i=pickActive(s,q,'ko'); if(i>0){ pl.m[0]=pl.m[i]; pl.m[i]=null; pl.m[0].mv=s.turn; } else { s.over=true; s.win=1-q; } }
function worstHand(pl){ let b=0,bv=1e9; pl.hand.forEach((c,i)=>{ let v=c<0?5:CARDS[c].P?(CARDS[c].stage===0?3:6):CARDS[c].sub==='Supporter'?5:2; if(v<bv){bv=v;b=i;} }); return b; }
function dropSup(s,q){ const pl=s.p[q]; for(let i=0;i<pl.hand.length;i++) if(pl.hand[i]>=0&&CARDS[pl.hand[i]].sub==='Supporter'){ if(s.sim&&rnd()<0.4) return; pl.disc.push(pl.hand[i]); pl.hand.splice(i,1); return; } }
function fromDisc(s,p,f,n){ const pl=s.p[p]; for(let k=0;k<n&&pl.hand.length<10;k++){ const ix=[]; pl.disc.forEach((c,i)=>{ if(f(CARDS[c])) ix.push(i); }); if(!ix.length) return; const i=ix[ri(ix.length)]; pl.hand.push(pl.disc[i]); pl.disc.splice(i,1); } }
function peek(x,n,f){ const d=x.s.p[x.p].deck; if(!d.length) return 0; let k=0; for(const c of d) if(f(CARDS[c])) k++; if(x.est) return Math.min(n,d.length)*k/d.length; const L=d.slice(); let r=0; for(let j=0;j<n&&L.length;j++){ const i=ri(L.length); if(f(CARDS[L[i]])) r++; L.splice(i,1); } return r; }
function bestT(x){ for(const [t] of x.atk.cl) return t; const pl=x.s.p[x.p]; return pl.ez.length?pl.ez[0]:0; }
function dropAny(s,ps){ let tot=0; for(const p of ps) for(let i=0;i<4;i++) if(s.p[p].m[i]) tot+=eSum(s.p[p].m[i].e); if(!tot) return; let k=ri(tot); for(const p of ps) for(let i=0;i<4;i++){ const m=s.p[p].m[i]; if(!m) continue; const n=eSum(m.e); if(k<n){ dropRand(s,p,m,1); return; } k-=n; } }
function moveAll(x,t){ const pl=x.s.p[x.p]; if(!benchCount(pl)||!x.a.e) return; let b=-1,bv=-1; for(let i=1;i<4;i++) if(pl.m[i]){ let v=0; for(let u=0;u<8;u++) if((t<0||u===t)&&eCnt(x.a.e,u)) v+=eNeed(x.s,x.p,pl.m[i],u)+0.1; if(v>bv){bv=v;b=i;} } if(b<0) return; for(let u=0;u<8;u++) if(t<0||u===t){ const k=eCnt(x.a.e,u); if(k){ x.a.e=(x.a.e-eOne(u)*k)|0; pl.m[b].e=(pl.m[b].e+eOne(u)*k)|0; } } }
function tgt(x,kind,d){ // Zielauswahl: Aktion oder Heuristik
  const o=x.s.p[1-x.p]; if(x.tg>=0&&o.m[x.tg]&&(kind!=='bench'||x.tg>0)&&(kind!=='dam'||o.m[x.tg].d>0)) return x.tg; return bestSnipe(x,d,kind==='bench'?1:0,kind==='dam'?(y=>y.d>0):null); }
function bestSnipe(x,d,from,f){ const s=x.s,o=1-x.p,pl=s.p[o]; let b=-1,bv=-1e9; for(let i=from;i<4;i++){ const y=pl.m[i]; if(!y||(f&&!f(y))) continue; const v=calc(s,x.p,x.a,i,d,Object.assign({},x,{est:1})); const r=remHP(s,o,y); const c=CARDS[y.c]; let q=v>=r?200*c.pts+c.hp*0.2+eSum(y.e)*20:v*(0.5+0.4*c.pts)*(1-0.3*(r-v)/c.hp)+eSum(y.e)*4; if(v<=0) q=-100; if(q>bv){bv=q;b=i;} } return b; }
function snipe(x,d,from,f){ const i=bestSnipe(x,d,from,f||null); if(i>=0) hit(x.s,x.p,i,d,x); }
function multi(x,d,k,from){ const done=new Set(); for(let j=0;j<k;j++){ const o=x.s.p[1-x.p]; const i=bestSnipe(x,d,from,y=>!done.has(y)); if(i<0) return; done.add(o.m[i]); hit(x.s,x.p,i,d,x); } }
function randHits(x,n,d,from){ const o=x.s.p[1-x.p]; for(let k=0;k<n;k++){ const L=[]; for(let i=from;i<4;i++) if(o.m[i]) L.push(i); if(!L.length) return; hit(x.s,x.p,L[ri(L.length)],d,x); } }
function gustBest(s,p){ const o=s.p[1-p]; let b=-1,bv=-1e9; for(let i=1;i<4;i++) if(o.m[i]){ const c=CARDS[o.m[i].c]; const v=c.pts*40-remHP(s,1-p,o.m[i]); if(v>bv){bv=v;b=i;} } if(b>0) swap(s,1-p,b); }
function copyAtk(x,y){ let b=null,bv=-1; for(const a of CARDS[y.c].atks) if(!a.copy&&a.ed>bv){ bv=a.ed; b=a; } if(b) runSub(x,b); }
function runSub(x,b){ x.sub=b; x.dmg=b.base; for(const f of b.D) f(x); if(b.sn&&x.est) x.dmg=Math.max(x.dmg,b.sn); }
function evoFromDeck(s,p,i,f){ const pl=s.p[p], m=pl.m[i]; if(!m) return false; const n=CARDS[m.c].n; const ix=[]; pl.deck.forEach((c,k)=>{ const q=CARDS[c]; if(q.P&&q.from===n&&f(q)) ix.push(k); }); if(!ix.length) return false; const k=ix[ri(ix.length)], c=pl.deck[k]; pl.deck.splice(k,1); evolve(s,p,i,c); return true; }
function evolve(s,p,i,ci){ const m=s.p[p].m[i]; const old=m.c; m.un=(m.un||[]).concat([old]); m.c=ci; const b=m; b.st=0; const sb=b.sb; const keep={t:b.t}; b.nr=0;b.na=0;b.nx=0;b.rdT=0;b.amT=0;b.fl=0;b.cuT=0;b.ruT=0;b.boT=0;b.sb=0;b.tmT=0;b.dlT=0;b.ao=0;b.pa=0;b.gt=0; b.ev=s.turn; b.evf=CARDS[old].n; b.inp=s.turn; b.u=0; b.fa=0; if((CARDS[ci].ab&&CARDS[ci].ab.noBasicAb)||(CARDS[old].ab&&CARDS[old].ab.noBasicAb)) upMuk(s); }
Object.assign(E,{evolve,evoFromDeck,fillActive,dropRand,dropE,dropBad,dropAny,addED,mill,rmHand,handToDeck,handAllToDeck,leave,shuffleIn,putBench,gustBest,forceSwitch,snipe,fromDisc,noFx,canStatus,effE,atkCost,hasArceus,benchSafe,worstHand,isMonCard,names});

// ---------- Attacke ausführen ----------
const EST={s:null,p:0,a:null,d:null,atk:null,est:1,hp0:0.5,dmg:0,h:0,iw:0,ie:0,fail:false,tg:-1,dealt:0,hitAct:0,back:0,backP:0,ownFx:0,vs:1,est2:0,snE:0,sub:null,dm(){return this.d;}};
function est(s,p,i,atk){ // Erwartungsschaden gegen das aktive gegnerische Pokémon
  const x=EST; const pl=s.p[p]; x.s=s;x.p=p;x.a=pl.m[i];x.d=s.p[1-p].m[0];x.atk=atk;x.dmg=atk.base;x.h=0;x.iw=0;x.ie=0;x.fail=false;x.snE=0;x.sub=null;x.est2=0;x.vs=1;x.hp0=0.5; if(!x.d) return atk.ed;
  for(const f of atk.D) f(x); if(x.fail) return 0; let v=x.dmg>0?calc(s,p,x.a,0,x.dmg,x):0;
  const sn=x.snE||atk.sn; if(sn) v=Math.max(v,sn);
  return v; }
function doAttack(s,p,ai,tg){ const pl=s.p[p], a=pl.m[0]; const L=attackList(s,p,a); const atk=L[ai]; const o=1-p;
  if(a.st&CNF){ if(!coin(s,p)){ return; } }
  if(a.fl>=s.turn&&a.fl){ if(!coin(s,p)) return; }
  const x={s,p,a,d:s.p[o].m[0],atk,est:0,hp0:0.5,dmg:atk.base,h:0,iw:0,ie:0,fail:false,tg:tg==null?-1:tg,dealt:0,hitAct:0,back:0,backP:0,ownFx:0,vs:0,sw:undefined,osw:0,sub:null,irisOK:0,fa0:a.fa,dm(){return s.p[o].m[0]===this.d?this.d:null;}};
  const iris=pl.iris===s.turn&&CARDS[a.c].name==='Haxorus'; x.irisOK=iris;
  for(const f of atk.B) f(x);
  for(const f of atk.D) f(x);
  a.fa=1; if(atk.sr){ pl.sr=s.turn; pl.src++; }
  if(x.fail) return;
  if(x.half){ const d=x.d; if(d.sh!==s.turn){ d.d+=x.dmg; d.ka=s.turn; d.la=s.turn; } }
  else if(x.dmg>0) hit(s,p,0,x.dmg,x);
  const eff=x.sub||atk; if(x.sub) x.atk=x.sub;
  for(const f of eff.X) { f(x); if(s.over) return; }
  if(x.back&&s.p[p].m[0]===a) a.d+=x.back;
  if(x.backP&&s.p[p].m[0]===a) { x.ownFx=1; status(s,p,a,PSN,x); x.ownFx=0; }
  if(x.osw&&s.p[o].m[0]&&s.p[o].m[0].d<maxHP(s,o,s.p[o].m[0])&&benchCount(s.p[o])) forceSwitch(s,o);
  const ab=CARDS[a.c].ab; const dd=x.d; if(ab&&ab.stealth&&sab(s,a)&&dd&&dd.ka===s.turn&&dd.d>=maxHP(s,o,dd)) a.sh=s.turn+1;
  checkKO(s,x,p); if(s.over) return;
  if(x.sw!==undefined&&s.p[p].m[0]===a&&benchCount(pl)){ const t=x.sw; const L2=[]; for(let i=1;i<4;i++) if(pl.m[i]&&(t<0||isType(CARDS[pl.m[i].c],t))) L2.push(i); if(L2.length){ const i=chooser?chooser(s,p,L2,'after'):L2[0]; if(i>0) swap(s,p,i); } }
}
E.est=est; E.doAttack=doAttack; E.coins=coins; E.coinsT=coinsT;
// ================= FÄHIGKEITEN =================
const act=(o)=>({once:true,...o});
const own=(s,p,f)=>{ const r=[]; for(let i=0;i<4;i++){ const m=s.p[p].m[i]; if(m&&f(m,CARDS[m.c],i)) r.push(i); } return r; };
E.own=own;
const BA=[
 [/^This Pokémon takes -(\d+) damage from attacks\.$/,(m,c)=>{c.ab.red=N(m[1]);c.av=N(m[1])*0.8;}],
 [/^This Pokémon takes -(\d+) damage from attacks from \[R\] or \[W\] Pokémon\.$/,(m,c)=>{c.ab.redRW=N(m[1]);c.av=8;}],
 [/^This Pokémon takes -(\d+) damage from attacks from \[F\] Pokémon\.$/,(m,c)=>{c.ab.redF=N(m[1]);c.av=4;}],
 [/^If you have Arceus or Arceus ex in play, this Pokémon takes -30 damage from attacks\.$/,(m,c)=>{c.ab.redArc=1;}],
 [/^If you have Arceus or Arceus ex in play, attacks used by this Pokémon do \+30 damage to your opponent's Active Pokémon\.$/,(m,c)=>{c.ab.self=(s,p)=>hasArceus(s.p[p])?30:0;}],
 [/^If you have Arceus or Arceus ex in play, this Pokémon has no Retreat Cost\.$/,(m,c)=>{c.ab.rfArc=1;}],
 [/^If you have Arceus or Arceus ex in play, attacks used by this Pokémon cost 1 less \[C\] Energy\.$/,(m,c)=>{c.ab.cArc=1;}],
 [/^If this Pokémon is in the Active Spot and is damaged by an attack from your opponent's Pokémon, do (\d+) damage to the Attacking Pokémon\.$/,(m,c)=>{c.ab.thorn=N(m[1]);c.av=N(m[1])*0.7;}],
 [/^If this Pokémon is in the Active Spot and is damaged by an attack from your opponent's Pokémon, the Attacking Pokémon is now Poisoned\.$/,(m,c)=>{c.ab.thornP=1;c.av=10;}],
 [/^If this Pokémon is in the Active Spot and is damaged by an attack from your opponent's Pokémon, take a \[W\] Energy from your Energy Zone and attach it to 1 of your Benched Pokémon\.$/,(m,c)=>{c.ab.jelly=1;c.av=18;}],
 [/^At the end of your turn, if this Pokémon is in the Active Spot, draw a card\.$/,(m,c)=>{c.ab.endDraw=1;c.av=22;}],
 [/^At the end of your turn, if this Pokémon is in the Active Spot, heal (\d+) damage from it\.$/,(m,c)=>{c.ab.endHeal=N(m[1]);c.av=14;}],
 [/^This Pokémon can't be affected by any Special Conditions\.$/,(m,c)=>{c.ab.noSt=1;c.av=4;}],
 [/^This Pokémon can't be Asleep\.$/,(m,c)=>{c.ab.noSlp=1;}],
 [/^Prevent all effects of attacks used by your opponent's Pokémon done to this Pokémon\.$/,(m,c)=>{c.ab.noFx=1;c.av=5;}],
 [/^If this Pokémon would be Knocked Out by damage from an attack, flip a coin\. If heads, this Pokémon is not Knocked Out, and its remaining HP becomes 10\.$/,(m,c)=>{c.ab.guts=1;c.av=20;}],
 [/^As long as this Pokémon is in the Active Spot, whenever you attach an Energy from your Energy Zone to it, it is now Asleep\.$/,(m,c)=>{c.ab.atSleep=1;c.av=-10;}],
 [/^As long as this Pokémon is in the Active Spot, attacks used by your opponent's Active Pokémon cost 1 \[C\] more\.$/,(m,c)=>{c.ab.oCost=1;c.av=18;}],
 [/^As long as this Pokémon is in the Active Spot, attacks used by your opponent's Active Pokémon do -20 damage\.$/,(m,c)=>{c.ab.oDmg=20;c.av=16;}],
 [/^If any damage is done to this Pokémon by attacks, flip a coin\. If heads, prevent that damage\.$/,(m,c)=>{c.ab.cPrev=1;c.av=30;}],
 [/^If any damage is done to this Pokémon by attacks, flip a coin\. If heads, this Pokémon takes -(\d+) damage from that attack\.$/,(m,c)=>{c.ab.cRed=N(m[1]);c.av=26;}],
 [/^If your opponent's Pokémon is Knocked Out by damage from this Pokémon's attacks, during your opponent's next turn, prevent all damage/,(m,c)=>{c.ab.stealth=1;c.av=14;}],
 [/^When this Pokémon is Knocked Out, flip a coin\. If heads, your opponent can't get any points for it\.$/,(m,c)=>{c.ab.noPt=1;c.av=20;}],
 [/^As long as this Pokémon is in the Active Spot, your opponent can't use any Supporter cards from their hand\.$/,(m,c)=>{c.ab.oSup=1;c.av=18;}],
 [/^As long as this Pokémon is in the Active Spot, your opponent can't play any Stadium cards from their hand\.$/,(m,c)=>{c.ab.oStad=1;c.av=3;}],
 [/^Your opponent can't play any Pokémon from their hand to evolve their Active Pokémon\.$/,(m,c)=>{c.ab.oEvo=1;c.av=14;}],
 [/^Each \[G\] Energy attached to your \[G\] Pokémon provides 2 \[G\] Energy\./,(m,c)=>{c.ab.dblG=1;c.av=70;}],
 [/^If this Pokémon has any Energy attached, it has no Retreat Cost\.$/,(m,c)=>{c.ab.rfE=1;c.av=8;}],
 [/^If a Stadium is in play, this Pokémon has no Retreat Cost\.$/,(m,c)=>{c.ab.rfStad=1;c.av=4;}],
 [/^During your first turn, this Pokémon has no Retreat Cost\.$/,(m,c)=>{c.ab.rfFirst=1;}],
 [/^If you have Latias in play, this Pokémon has no Retreat Cost\.$/,(m,c)=>{c.ab.rfLatias=1;}],
 [/^Your Active Pokémon has no Retreat Cost\.$/,(m,c)=>{c.ab.rfAll=1;c.av=22;}],
 [/^Your Active Dondozo has no Retreat Cost\.$/,(m,c)=>{c.ab.rfDon=1;c.av=5;}],
 [/^As long as this Pokémon is on your Bench, your Active Basic Pokémon's Retreat Cost is 1 less\.$/,(m,c)=>{c.ab.rBasic=1;c.av=10;}],
 [/^As long as this Pokémon is on your Bench, your Active \[D\] Pokémon's Retreat Cost is 1 less\.$/,(m,c)=>{c.ab.rD=1;c.av=10;}],
 [/^If you have another Beldum in play, this Pokémon's Retreat Cost is 2 less\.$/,(m,c)=>{c.ab.beldum=1;}],
 [/^Your opponent's Active Pokémon's Retreat Cost is 1 more\.$/,(m,c)=>{c.ab.oRet=1;c.av=8;}],
 [/^Attacks used by your \[F\] Pokémon do \+20 damage to your opponent's Active Pokémon\.$/,(m,c)=>{c.ab.aura=(s,p,y,i,a,ca)=>isType(ca,5)?20:0;c.av=32;}],
 [/^Attacks used by your \[P\] Pokémon and \[M\] Pokémon do \+30 damage to your opponent's Active Pokémon\.$/,(m,c)=>{c.ab.aura=(s,p,y,i,a,ca)=>isType(ca,4)||isType(ca,7)?30:0;c.av=42;}],
 [/^As long as this Pokémon is in play, attacks used by your Basic Pokémon do \+30 damage to your opponent's Active Pokémon\.$/,(m,c)=>{c.ab.aura=(s,p,y,i,a,ca)=>ca.stage===0?30:0;c.av=44;}],
 [/^As long as this Pokémon is on your Bench, attacks used by your Pokémon that evolve from Poliwhirl do \+40 damage/,(m,c)=>{c.ab.aura=(s,p,y,i,a,ca)=>i>0&&ca.from===K['Poliwhirl']?40:0;c.av=36;}],
 [/^This Ability works if you have any Unown in play with an Ability other than POWER\./,(m,c)=>{c.ab.aura=(s,p,y)=>unownOther(s.p[p],y)?10:0;c.av=8;}],
 [/^This Ability works if you have any Unown in play with an Ability other than GUARD\./,(m,c)=>{c.ab.guard=1;c.av=8;}],
 [/^If you have another Falinks in play/,(m,c)=>{c.ab.falinks=1;c.ab.self=(s,p,a)=>{let k=0;for(let i=0;i<4;i++) if(s.p[p].m[i]&&CARDS[s.p[p].m[i].c].n===K['Falinks']) k++;return k>1?20:0;};c.av=10;}],
 [/^If this Pokémon's remaining HP is 50 or less, attacks used by this Pokémon do \+60 damage/,(m,c)=>{c.ab.self=(s,p,a)=>remHP(s,p,a)<=50?60:0;c.av=8;}],
 [/^As long as this Pokémon is in play, all of your \[M\] Pokémon take -20 damage from attacks from your opponent's Pokémon\./,(m,c)=>{c.ab.scrum=1;c.av=26;}],
 [/^Each of your \[G\] Pokémon gets \+20 HP\.$/,(m,c)=>{c.ab.hpG=20;c.av=24;}],
 [/^This Pokémon gets \+30 HP for each \[(\w)\] Energy attached to it\.$/,(m,c)=>{c.ab.hpPer=LT[m[1]]+1;c.av=30;}],
 [/^If this Pokémon has full HP, it takes -40 damage/,(m,c)=>{c.ab.redFull=1;c.av=16;}],
 [/^Whenever you attach a \[(\w)\] Energy from your Energy Zone to this Pokémon, do (\d+) damage to your opponent's Active Pokémon\.$/,(m,c)=>{c.ab.atDmg=[LT[m[1]],N(m[2])];c.av=N(m[2])*1.3;}],
 [/^Whenever you attach a \[P\] Energy from your Energy Zone to this Pokémon, heal 20 damage from this Pokémon\.$/,(m,c)=>{c.ab.atHeal=[4,20];c.av=10;}],
 [/^Whenever you attach an Energy from your Energy Zone to this Pokémon, put a random card from your deck that evolves from this Pokémon/,(m,c)=>{c.ab.atEvo=1;c.av=14;}],
 [/^As long as this Pokémon is in the Active Spot, whenever your opponent attaches an Energy from their Energy Zone to 1 of their Pokémon, do 20 damage to that Pokémon\.$/,(m,c)=>{c.ab.oAt=20;c.av=22;}],
 [/^During Pokémon Checkup, if this Pokémon is in the Active Spot, do 10 damage to your opponent's Active Pokémon\.$/,(m,c)=>{c.ab.chk=10;c.av=20;}],
 [/^During Pokémon Checkup, if this Pokémon is in the Active Spot, do 10 damage to each of your opponent's Pokémon\.$/,(m,c)=>{c.ab.chkAll=10;c.av=36;}],
 [/^During Pokémon Checkup, heal 10 damage from each of your Pokémon\.$/,(m,c)=>{c.ab.chkHeal=10;c.av=28;}],
 [/^Prevent all damage done to this Pokémon by attacks from your opponent's Pokémon ex\.$/,(m,c)=>{c.ab.safeEx=1;c.av=45;}],
 [/^As long as this Pokémon is on your Bench, prevent all damage done to this Pokémon by attacks\.$/,(m,c)=>{c.ab.bShield=1;c.av=3;}],
 [/^When this Pokémon is first damaged by an attack after coming into play, prevent that damage\.$/,(m,c)=>{c.ab.disg=1;c.av=34;}],
 [/^Each of your Pokémon that has any \[P\] Energy attached recovers from all Special Conditions/,(m,c)=>{c.ab.stP=1;c.av=6;}],
 [/^Each of your Pokémon that has any Energy attached recovers from all Special Conditions/,(m,c)=>{c.ab.stE=1;c.av=8;}],
 [/^If this Pokémon is in the Active Spot and is Knocked Out by damage from an attack from your opponent's Pokémon, do (\d+) damage to the Attacking Pokémon\.$/,(m,c)=>{c.ab.koDmg=N(m[1]);c.av=N(m[1])*0.5;}],
 [/^If this Pokémon is in the Active Spot and is Knocked Out .+ flip a coin\. If heads, the Attacking Pokémon is Knocked Out\.$/,(m,c)=>{c.ab.koKO=1;c.av=36;}],
 [/^If this Pokémon is in the Active Spot and is Knocked Out .+ do 10 damage to each of your opponent's Pokémon\.$/,(m,c)=>{c.ab.koSpread=10;c.av=10;}],
 [/^If this Pokémon is in the Active Spot and is Knocked Out .+ move all \[F\] Energy/,(m,c)=>{c.ab.koF=1;c.av=16;}],
 [/^Pokémon \(both yours and your opponent's\) can't be healed\.$/,(m,c)=>{c.ab.noHeal=1;c.av=8;}],
 [/^Your opponent's Active Pokémon takes \+10 damage from being Poisoned\.$/,(m,c)=>{c.ab.moreP=10;c.av=12;}],
 [/^At the end of each turn, if your opponent's Active Pokémon is Asleep, do 20 damage to that Pokémon\.$/,(m,c)=>{c.ab.slpDmg=20;c.av=14;}],
 [/^Basic Pokémon in play \(both yours and your opponent's\) have no Abilities\.$/,(m,c)=>{c.ab.noBasicAb=1;c.av=16;}],
 [/^As long as this Pokémon is in play, each player can't attach any Pokémon Tools from their hand\.$/,(m,c)=>{c.ab.noTool=1;c.av=8;}],
 [/^Attacks used by your Future Pokémon cost 1 less \[C\] Energy\.$/,(m,c)=>{c.ab.futC=1;c.av=30;}],
 [/^This Pokémon can evolve into any Pokémon that evolves from Eevee/,(m,c)=>{c.ab.eevee=1;c.av=4;}],
 [/^As long as this Pokémon is in the Active Spot, it can evolve during your first turn or the turn you play it\.$/,(m,c)=>{c.ab.early=1;c.av=10;}],
 [/^Each of your evolved Pokémon can use any attack from its previous Evolutions\./,(m,c)=>{c.ab.mem=1;c.av=8;}],
 [/^This Pokémon may have up to 2 Pokémon Tool cards attached to it\.$/,(m,c)=>{c.ab.two=1;c.av=10;}],
 [/^If this Pokémon has a Pokémon Tool attached, attacks used by this Pokémon cost 1 less \[G\] Energy\.$/,(m,c)=>{c.ab.toolG=1;c.av=6;}],
 [/^If you don't have Regirock, Regice, and Registeel on your Bench, this Pokémon can't attack\.$/,(m,c)=>{c.ab.regi=1;}],
 [/^As long as this Pokémon is in play, it is \[(\w)\] and \[(\w)\] type\.$/,(m,c)=>{const a=LT[m[1]],b=LT[m[2]];c.ty2=c.ty===a?b:a;c.av=4;}],
 [/^Once during your turn, after you flip any coins for an attack of 1 of your \[R\] Pokémon/,(m,c)=>{c.ab.vic=1;c.av=22;}],
 [/^Once during your turn, when you flip any coins for an effect of your Trainer cards/,(m,c)=>{c.ab.lux=1;c.av=10;}],
 [/^At the end of your first turn, take a \[L\] Energy from your Energy Zone and attach it to this Pokémon\.$/,(m,c)=>{c.ab.t1L=1;c.av=10;}],
 [/^At the beginning of your turn, if this Pokémon is in the Active Spot, put a random \[P\] Pokémon from your deck into your hand\.$/,(m,c)=>{c.ab.begP=1;c.av=18;}],
 [/^At the end of your opponent's turn, if this Pokémon is in the Active Spot, put a random card from your deck that evolves from this Pokémon/,(m,c)=>{c.ab.oEndEvo=1;c.av=12;}],
 [/^As long as this Pokémon is in play, flip 3 more coins for the Rabbit Jumping attack/,(m,c)=>{c.ab.jump=3;c.av=40;}],
 // ---- aktivierte Fähigkeiten ----
 [/^Once during your turn, you may heal (\d+) damage from each of your Pokémon\.$/,(m,c)=>{const k=N(m[1]);c.av=k*1.6;c.act=act({auto:1,can:(s,p)=>own(s,p,x=>x.d>0).length>0,run:(s,p)=>{for(let i=0;i<4;i++) heal(s,s.p[p].m[i],k);}});}],
 [/^Once during your turn, you may heal 30 damage from each of your \[W\] Pokémon\.$/,(m,c)=>{c.av=36;c.act=act({auto:1,can:(s,p)=>own(s,p,(x,q)=>x.d>0&&isType(q,2)).length>0,run:(s,p)=>{for(let i=0;i<4;i++){const x=s.p[p].m[i];if(x&&isType(CARDS[x.c],2)) heal(s,x,30);}}});}],
 [/^Once during your turn, you may heal (\d+) damage from your Active Pokémon\.$/,(m,c)=>{const k=N(m[1]);c.av=k*1.2;c.act=act({auto:2,can:(s,p)=>s.p[p].m[0].d>0,run:(s,p)=>heal(s,s.p[p].m[0],k)});}],
 [/^Once during your turn, if this Pokémon is in the Active Spot, you may heal 30 damage from 1 of your Pokémon\.$/,(m,c)=>{c.av=26;c.act=act({auto:1,can:(s,p,i)=>i===0&&own(s,p,x=>x.d>0).length>0,run:(s,p)=>healBest(s,p,30)});}],
 [/^Once during your turn, if this Pokémon has a Pokémon Tool attached, you may heal 30 damage from 1 of your Pokémon\.$/,(m,c)=>{c.av=22;c.act=act({auto:1,can:(s,p,i)=>s.p[p].m[i].t>0&&own(s,p,x=>x.d>0).length>0,run:(s,p)=>healBest(s,p,30)});}],
 [/^Once during your turn, you may heal 60 damage from 1 of your Pokémon ex that has any Energy attached\. If you do, discard a random Energy from that Pokémon\.$/,(m,c)=>{c.av=24;c.act=act({can:(s,p)=>own(s,p,(x,q)=>x.d>=40&&q.ex&&x.e).length>0,tg:(s,p)=>own(s,p,(x,q)=>x.d>=40&&q.ex&&x.e),run:(s,p,i,t)=>{const x=s.p[p].m[t];heal(s,x,60);dropRand(s,p,x,1);}});}],
 [/^Once during your turn, you may do 20 damage to 1 of your opponent's Pokémon\.$/,(m,c)=>{c.av=42;c.act=act({dmg:1,can:()=>true,tg:(s,p)=>own(s,1-p,()=>true),run:(s,p,i,t)=>{rawDmg(s,1-p,t,20);checkKO(s,null,p);}});}],
 [/^Once during your turn, if you have Arceus or Arceus ex in play, you may do 30 damage to your opponent's Active Pokémon\.$/,(m,c)=>{c.av=30;c.act=act({auto:1,can:(s,p)=>hasArceus(s.p[p]),run:(s,p)=>{rawDmg(s,1-p,0,30);checkKO(s,null,p);}});}],
 [/^Once during your turn, you may use this Ability\. Do 10 damage to each of your opponent's Pokémon that has damage on it\.$/,(m,c)=>{c.av=30;c.act=act({auto:3,dmg:1,can:(s,p)=>own(s,1-p,x=>x.d>0).length>0,run:(s,p)=>{for(let i=0;i<4;i++){const x=s.p[1-p].m[i];if(x&&x.d>0) rawDmg(s,1-p,i,10);}checkKO(s,null,p);}});}],
 [/^Once during your turn, you may take a \[(\w)\] Energy from your Energy Zone and attach it to this Pokémon\.$/,(m,c)=>{const t=LT[m[1]];c.av=48;c.gain=['self',t,1,-1];c.act=act({auto:1,can:()=>true,run:(s,p,i)=>zone(s,p,i,t,1)});}],
 [/^Once during your turn, you may take a \[P\] Energy from your Energy Zone and attach it to this Pokémon\. If you use this Ability, your turn ends\.$/,(m,c)=>{c.av=30;c.act=act({ends:1,can:()=>true,run:(s,p,i)=>{zone(s,p,i,4,1);s.done=1;}});}],
 [/^Once during your turn, you may take 2 \[D\] Energy from your Energy Zone and attach it to this Pokémon\. If you do, do 30 damage to this Pokémon\.$/,(m,c)=>{c.av=60;c.gain=['self',6,2,-1];c.act=act({can:(s,p,i)=>remHP(s,p,s.p[p].m[i])>30,run:(s,p,i)=>{const x=s.p[p].m[i];x.e=(x.e+eOne(6)*2)|0;x.d+=30;zoneTrig(s,p,i,6,2);}});}],
 [/^Once during your turn, you may attach a \[R\] Energy from your discard pile to this Pokémon\. If you do, do 20 damage to this Pokémon\.$/,(m,c)=>{c.av=36;c.gain=['selfR',1,1,-1];c.act=act({can:(s,p,i)=>eCnt(s.p[p].ed,1)>0&&remHP(s,p,s.p[p].m[i])>20,run:(s,p,i)=>{const x=s.p[p].m[i];s.p[p].ed=(s.p[p].ed-eOne(1))|0;x.e=(x.e+eOne(1))|0;x.d+=20;}});}],
 [/^Once during your turn, you may take a \[(\w)\] Energy from your Energy Zone and attach it to the \[(\w)\] Pokémon in the Active Spot\.$/,(m,c)=>{const t=LT[m[1]],u=LT[m[2]];c.av=66;c.gain=['act',t,1,u];c.act=act({late:1,can:(s,p)=>isType(CARDS[s.p[p].m[0].c],u),run:(s,p)=>zone(s,p,0,t,1)});}],
 [/^Once during your turn, if this Pokémon is in the Active Spot, you may take a \[G\] Energy from your Energy Zone and attach it to 1 of your \[G\] Pokémon\.$/,(m,c)=>{c.av=46;c.gain=['selfA',0,1,-1];c.act=act({can:(s,p,i)=>i===0,tg:(s,p)=>own(s,p,(x,q)=>isType(q,0)),run:(s,p,i,t)=>zone(s,p,t,0,1)});}],
 [/^As often as you like during your turn, you may move a \[W\] Energy from 1 of your Benched \[W\] Pokémon to your Active \[W\] Pokémon\.$/,(m,c)=>{c.av=34;c.gain=['mvW',2,0,2];c.act=act({once:false,late:1,can:(s,p)=>isType(CARDS[s.p[p].m[0].c],2)&&own(s,p,(x,q,i)=>i>0&&isType(q,2)&&eCnt(x.e,2)).length>0,tg:(s,p)=>own(s,p,(x,q,i)=>i>0&&isType(q,2)&&eCnt(x.e,2)),run:(s,p,i,t)=>{const x=s.p[p].m[t],a=s.p[p].m[0];x.e=(x.e-eOne(2))|0;a.e=(a.e+eOne(2))|0;}});}],
 [/^Once during your turn, you may move all \[P\] Energy from 1 of your Benched \[P\] Pokémon to your Active Pokémon\.$/,(m,c)=>{c.av=34;c.gain=['mvP',4,0,-1];c.act=act({late:1,can:(s,p)=>own(s,p,(x,q,i)=>i>0&&isType(q,4)&&eCnt(x.e,4)).length>0,tg:(s,p)=>own(s,p,(x,q,i)=>i>0&&isType(q,4)&&eCnt(x.e,4)),run:(s,p,i,t)=>{const x=s.p[p].m[t],a=s.p[p].m[0];const k=eCnt(x.e,4);x.e=(x.e-eOne(4)*k)|0;a.e=(a.e+eOne(4)*k)|0;}});}],
 [/^Once during your turn, you may move all \[D\] Energy from each of your Pokémon to this Pokémon\.$/,(m,c)=>{c.av=28;c.gain=['mvD',6,0,-1];c.act=act({can:(s,p,i)=>own(s,p,(x,q,j)=>j!==i&&eCnt(x.e,6)).length>0,run:(s,p,i)=>{const y=s.p[p].m[i];for(let j=0;j<4;j++){const x=s.p[p].m[j];if(x&&j!==i){const k=eCnt(x.e,6);if(k){x.e=(x.e-eOne(6)*k)|0;y.e=(y.e+eOne(6)*k)|0;}}}}});}],
 [/^Once during your turn, if this Pokémon is on your Bench, you may attach an Energy from your discard pile to your Active \[N\] Pokémon\.$/,(m,c)=>{c.av=40;c.gain=['actN',-1,1,9];c.act=act({late:1,can:(s,p,i)=>i>0&&s.p[p].ed!==0&&isType(CARDS[s.p[p].m[0].c],9),run:(s,p)=>{const pl=s.p[p],a=pl.m[0];let bt=-1,bv=-1;for(let t=0;t<8;t++) if(eCnt(pl.ed,t)){const v=eNeed(s,p,a,t);if(v>bv){bv=v;bt=t;}}if(bt>=0){pl.ed=(pl.ed-eOne(bt))|0;a.e=(a.e+eOne(bt))|0;}}});}],
 [/^If this Pokémon is in the Active Spot, once during your turn, you may switch in 1 of your opponent's Benched Basic Pokémon to the Active Spot\.$/,(m,c)=>{c.av=30;c.act=act({can:(s,p,i)=>i===0,tg:(s,p)=>own(s,1-p,(x,q,i)=>i>0&&q.stage===0),run:(s,p,i,t)=>swap(s,1-p,t)});}],
 [/^Once during your turn, if this Pokémon is in the Active Spot, you may switch in 1 of your opponent's Benched Pokémon that has damage on it to the Active Spot\.$/,(m,c)=>{c.av=28;c.act=act({can:(s,p,i)=>i===0,tg:(s,p)=>own(s,1-p,(x,q,i)=>i>0&&x.d>0),run:(s,p,i,t)=>swap(s,1-p,t)});}],
 [/^Once during your turn, you may flip a coin\. If heads, switch in 1 of your opponent's Benched Pokémon to the Active Spot\.$/,(m,c)=>{c.av=28;c.act=act({rand:1,can:(s,p)=>benchCount(s.p[1-p])>0,run:(s,p)=>{if(coin(s,p)) gustBest(s,p);}});}],
 [/^Once during your turn, you may switch out your opponent's Active Pokémon to the Bench\./,(m,c)=>{c.av=30;c.act=act({can:(s,p)=>benchCount(s.p[1-p])>0,run:(s,p)=>forceSwitch(s,1-p)});}],
 [/^Once during your turn, if this Pokémon is in the Active Spot, you may switch out your opponent's Active Pokémon to the Bench\./,(m,c)=>{c.av=22;c.act=act({can:(s,p,i)=>i===0&&benchCount(s.p[1-p])>0,run:(s,p)=>forceSwitch(s,1-p)});}],
 [/^Once during your turn, you may switch out your opponent's Active Basic Pokémon to the Bench\./,(m,c)=>{c.av=22;c.act=act({can:(s,p)=>benchCount(s.p[1-p])>0&&CARDS[s.p[1-p].m[0].c].stage===0,run:(s,p)=>forceSwitch(s,1-p)});}],
 [/^Once during your turn, you may flip a coin\. If heads, your opponent's Active Pokémon is now (\w+)\.$/,(m,c)=>{const b=stBits(m[1]);c.av=26;c.act=act({auto:1,rand:1,can:(s,p)=>!(s.p[1-p].m[0].st&b),run:(s,p)=>{if(coin(s,p)) status(s,1-p,s.p[1-p].m[0],b);}});}],
 [/^Once during your turn, if this Pokémon is in the Active Spot, you may make your opponent's Active Pokémon (\w+)\.$/,(m,c)=>{const b=stBits(m[1]);c.av=20;c.act=act({auto:1,can:(s,p,i)=>i===0&&!(s.p[1-p].m[0].st&b),run:(s,p)=>status(s,1-p,s.p[1-p].m[0],b)});}],
 [/^Once during your turn, you may make your opponent's Active Pokémon Burned\.$/,(m,c)=>{c.av=30;c.act=act({auto:1,can:(s,p)=>!(s.p[1-p].m[0].st&BRN),run:(s,p)=>status(s,1-p,s.p[1-p].m[0],BRN)});}],
 [/^Once during your turn, you may use this Ability\. 1 Special Condition from among Burned, Confused, and Poisoned is chosen at random/,(m,c)=>{c.av=36;c.act=act({auto:1,rand:1,can:(s,p)=>(s.p[1-p].m[0].st&19)!==19,run:(s,p)=>{const d=s.p[1-p].m[0];const L=[1,2,16].filter(b=>!(d.st&b));if(L.length) status(s,1-p,d,L[ri(L.length)]);}});}],
 [/^Once during your turn, if this Pokémon is on your Bench, you may switch it with your Active Pokémon\.$/,(m,c)=>{c.av=24;c.act=act({sw:1,can:(s,p,i)=>i>0,run:(s,p,i)=>swap(s,p,i)});}],
 [/^Once during your turn, you may switch your Active \[(\w)\] Pokémon with 1 of your Benched Pokémon\.$/,(m,c)=>{const t=LT[m[1]];c.av=26;c.act=act({sw:1,can:(s,p)=>isType(CARDS[s.p[p].m[0].c],t)&&benchCount(s.p[p])>0,tg:(s,p)=>own(s,p,(x,q,i)=>i>0),run:(s,p,i,t2)=>swap(s,p,t2)});}],
 [/^Once during your turn, you may switch your Active Ultra Beast with 1 of your Benched Ultra Beasts\.$/,(m,c)=>{c.av=18;c.act=act({sw:1,can:(s,p)=>CARDS[s.p[p].m[0].c].ub,tg:(s,p)=>own(s,p,(x,q,i)=>i>0&&q.ub),run:(s,p,i,t2)=>swap(s,p,t2)});}],
 [/^You must discard a card from your hand in order to use this Ability\. Once during your turn, you may draw a card\.$/,(m,c)=>{c.av=12;c.act=act({draw:1,can:(s,p)=>s.p[p].hand.length>=4&&s.p[p].deck.length>0,run:(s,p)=>{const pl=s.p[p];const i=worstHand(pl),q=pl.hand[i];pl.hand.splice(i,1);if(q>=0) pl.disc.push(q);draw(s,p,1);}});}],
 [/^Once during your turn, you may put a random Pokémon from your deck into your hand\.$/,(m,c)=>{c.av=36;c.act=act({auto:1,draw:1,can:(s,p)=>inDeck(s.p[p],q=>q.P),run:(s,p)=>fetch(s,p,q=>q.P,1)});}],
 [/^Once during your turn, you may put a random Pokémon Tool card from your deck into your hand\.$/,(m,c)=>{c.av=24;c.act=act({auto:1,draw:1,can:(s,p)=>inDeck(s.p[p],q=>q.sub==='Tool'),run:(s,p)=>fetch(s,p,q=>q.sub==='Tool',1)});}],
 [/^Once during your turn, if this Pokémon is in the Active Spot, you may draw a card\.$/,(m,c)=>{c.av=26;c.act=act({auto:1,draw:1,can:(s,p,i)=>i===0&&s.p[p].deck.length>0,run:(s,p)=>draw(s,p,1)});}],
 [/^Once during your turn, you may use this Ability\. Draw a card\.$/,(m,c)=>{c.av=40;c.act=act({auto:1,draw:1,can:(s,p)=>s.p[p].deck.length>0,run:(s,p)=>draw(s,p,1)});}],
 [/^As often as you like during your turn, you may choose 1 of your Pokémon that has damage on it, and move all of its damage to this Pokémon\.$/,(m,c)=>{c.av=34;c.act=act({once:false,can:(s,p,i)=>true,tg:(s,p,i)=>own(s,p,(x,q,j)=>j!==i&&x.d>0&&(s.p[p].m[i].d+x.d<maxHP(s,p,s.p[p].m[i])||q.pts>1&&x.d>=60)),run:(s,p,i,t)=>{const y=s.p[p].m[i],x=s.p[p].m[t];y.d+=x.d;x.d=0;checkKO(s,null,p);}});}],
 [/^Once during your turn, if this Pokémon is on your Bench, you may move 30 damage that your Active Pokémon has on it to this Pokémon\.$/,(m,c)=>{c.av=26;c.act=act({can:(s,p,i)=>i>0&&s.p[p].m[0].d>=10,run:(s,p,i)=>{const a=s.p[p].m[0],y=s.p[p].m[i];const k=Math.min(30,a.d);a.d-=k;y.d+=k;checkKO(s,null,p);}});}],
 [/^Once during your turn, you may discard 1 \[R\] Energy from this Pokémon in order to use this Ability\. During this turn, attacks used by your \[R\] Pokémon do \+50 damage/,(m,c)=>{c.av=36;c.act=act({can:(s,p,i)=>eCnt(s.p[p].m[i].e,1)>0,run:(s,p,i)=>{dropE(s,p,s.p[p].m[i],1,1);const f=ca=>isType(ca,1)?50:0;s.p[p].mods=s.p[p].mods.concat([f]);}});}],
 [/^Once during your turn, if this Pokémon is on your Bench, you may discard all Pokémon Tools from your opponent's Active Pokémon\. If you do, discard this Pokémon\.$/,(m,c)=>{c.av=4;c.act=act({can:(s,p,i)=>i>0&&s.p[1-p].m[0].t>0,run:(s,p,i)=>{const d=s.p[1-p].m[0];s.p[1-p].disc.push(d.t-1);d.t=0;d.t2=0;leave(s,p,i,false);checkKO(s,null,p);}});}],
 [/^Once during your turn, you may discard the top card of your opponent's deck\.$/,(m,c)=>{c.av=6;c.act=act({auto:1,can:(s,p)=>s.p[1-p].deck.length>0,run:(s,p)=>mill(s,1-p,1)});}],
 [/^Once during your turn, you may remove a random Special Condition from your Active Pokémon\.$/,(m,c)=>{c.av=8;c.act=act({auto:1,can:(s,p)=>s.p[p].m[0].st!==0,run:(s,p)=>{const a=s.p[p].m[0];const L=[1,2,4,8,16].filter(b=>a.st&b);a.st&=~L[ri(L.length)];}});}],
 [/^Once during your turn, you may use this Ability\. Put a Sweet Honey rental card into your hand\.$/,(m,c)=>{c.av=16;c.act=act({auto:1,can:(s,p)=>s.p[p].hand.length<10&&!!E.honey,run:(s,p)=>{s.p[p].hand.push(E.honey);}});}],
 // ---- beim Entwickeln ----
 [/when you play this Pokémon from your hand to evolve 1 of your Pokémon, you may draw 2 cards\.$/,(m,c)=>{c.evo=(s,p)=>draw(s,p,2);c.av=6;c.evoDraw=1;}],
 [/when you play this Pokémon from your hand to evolve 1 of your Pokémon, you may take a \[R\] Energy from your Energy Zone and attach it to your Active \[R\] Pokémon\.$/,(m,c)=>{c.evo=(s,p)=>{const a=s.p[p].m[0];if(a&&isType(CARDS[a.c],1)) zone(s,p,0,1,1);};c.av=4;}],
 [/when you play this Pokémon from your hand to evolve 1 of your Pokémon, you may discard a random Energy from your opponent's Active Pokémon\.$/,(m,c)=>{c.evo=(s,p)=>dropRand(s,1-p,s.p[1-p].m[0],1);c.av=4;}],
 [/you may heal 60 damage from 1 of your \[W\] Pokémon\.$/,(m,c)=>{c.evo=(s,p)=>healBest(s,p,60,q=>isType(q,2));c.av=4;}],
 [/you may put a Supporter card from your discard pile into your hand\.$/,(m,c)=>{c.evo=(s,p)=>fromDisc(s,p,q=>q.sub==='Supporter',1);c.av=4;}],
 [/you may have your opponent shuffle their hand into their deck\. For each remaining point that your opponent needs to win, they draw a card\.$/,(m,c)=>{c.evo=(s,p)=>{handAllToDeck(s,1-p);draw(s,1-p,3-s.p[1-p].pts);};c.av=4;}],
 [/you may put 2 random Pokémon Tool cards from your discard pile into your hand\.$/,(m,c)=>{c.evo=(s,p)=>fromDisc(s,p,q=>q.sub==='Tool',2);c.av=4;}],
 [/when you play this Pokémon from your hand to evolve 1 of your Pokémon, you may do (\d+) damage to your opponent's Active Pokémon\.$/,(m,c)=>{const k=N(m[1]);c.evo=(s,p)=>{rawDmg(s,1-p,0,k);checkKO(s,null,p);};c.av=6;}],
 [/you may prevent all damage from—and effects of—attacks from your opponent's Pokémon done to this Pokémon until the end of your opponent's next turn\.$/,(m,c)=>{c.evo=(s,p,i)=>{s.p[p].m[i].sh=s.turn+1;};c.av=8;}],
 [/you may flip a coin\. If heads, your opponent's Active Pokémon is now Paralyzed\.$/,(m,c)=>{c.evo=(s,p)=>{if(coin(s,p)) status(s,1-p,s.p[1-p].m[0],PAR);};c.av=8;}],
 [/you may look at the top 4 cards of your deck and put all Item cards you find there into your hand\./,(m,c)=>{c.evo=(s,p)=>top4(s,p,q=>q.sub==='Item',4);c.av=6;}],
 [/you may make your opponent's Active Pokémon Poisoned and Burned\.$/,(m,c)=>{c.evo=(s,p)=>status(s,1-p,s.p[1-p].m[0],PSN|BRN);c.av=8;}],
 [/you may move a random Energy from your opponent's Active Pokémon to this Pokémon\.$/,(m,c)=>{c.evo=(s,p,i)=>{const d=s.p[1-p].m[0],a=s.p[p].m[i];if(d&&d.e){const t=eRandType(d.e);d.e=(d.e-eOne(t))|0;a.e=(a.e+eOne(t))|0;}};c.av=8;}],
 [/Put a random Frogadier from your deck onto your Bench\.$/,(m,c)=>{c.evo=(s,p)=>{const pl=s.p[p];const n=nid('Frogadier');const k=pl.deck.findIndex(q=>CARDS[q].n===n);if(k>=0&&freeSlot(pl)>0){const q=pl.deck[k];pl.deck.splice(k,1);putBench(s,p,q);}};c.av=12;}],
 // ---- beim Ausspielen auf die Bank ----
 [/^Once during your turn, when you put this Pokémon from your hand onto your Bench, you may switch it with your Active Pokémon\. If you do, move all of your Energy in play to this Pokémon\.$/,(m,c)=>{c.av=6;c.onb={opt:1,run:(s,p,i)=>{const pl=s.p[p];let e=0;for(let j=0;j<4;j++) if(pl.m[j]&&j!==i){ for(let t=0;t<8;t++){const k=eCnt(pl.m[j].e,t); if(k) e=(e+eOne(t)*Math.min(k,15-eCnt(e,t)))|0;} pl.m[j].e=0; } const x=pl.m[i]; x.e=(x.e+e)|0; swap(s,p,i);}};}],
 [/^Once during your turn, when you put this Pokémon from your hand onto your Bench, you may switch out your opponent's Active Pokémon to the Bench\./,(m,c)=>{c.av=6;c.onb={opt:1,run:(s,p)=>{if(benchCount(s.p[1-p])) forceSwitch(s,1-p);}};}],
 [/^Once during your turn, when you put this Pokémon from your hand onto your Bench, you may heal 20 damage from your Active \[G\] Pokémon\.$/,(m,c)=>{c.av=2;c.onb={run:(s,p)=>{const a=s.p[p].m[0];if(a&&isType(CARDS[a.c],0)) heal(s,a,20);}};}],
 [/(?:look at the top card|Look at the top card|reveal their hand|random card from your opponent's hand|random Supporter card from your opponent's hand|look at a random card)/,(m,c)=>{c.av=1;}],
];
function healBest(s,p,k,f){ let b=null; for(let i=0;i<4;i++){ const x=s.p[p].m[i]; if(x&&(!f||f(CARDS[x.c]))&&(!b||Math.min(x.d,k)*CARDS[x.c].pts+(i===0?5:0)>Math.min(b.d,k)*CARDS[b.c].pts)) b=x; } if(b) heal(s,b,k); }
function top4(s,p,f,n){ const pl=s.p[p]; const L=pl.deck.map((c,i)=>i); const take=[]; for(let k=0;k<n&&L.length;k++){ const j=ri(L.length); take.push(L[j]); L.splice(j,1); } take.sort((a,b)=>b-a); for(const i of take) if(f(CARDS[pl.deck[i]])&&pl.hand.length<10){ pl.hand.push(s.sim?UNK:pl.deck[i]); pl.deck.splice(i,1); } }
E.healBest=healBest; E.top4=top4;
function parseAbility(c,t){ c.ab={t}; for(const [r,f] of BA){ const m=t.match(r); if(m){ f(m,c); return; } } if(!unsupported.ab.has(t)) unsupported.ab.set(t,[]); unsupported.ab.get(t).push(c.name); c.ab.uns=1; }
E.linkT=null; function linkTrainer(c){ if(E.linkT) E.linkT(c); }
if(typeof module!=='undefined'&&module.exports) module.exports=E; else root.PEngine=E;
})(typeof globalThis!=='undefined'?globalThis:this);
