/* Decksuche: passender Trainer-Pool, Pokémon-Linien und ein lernender Optimierer.
   Der Optimierer schätzt für jede Karte, wie viel ihr 1. und 2. Exemplar zur Siegquote beiträgt
   (Bayes-Regression) und probiert gezielt die Listen aus, die am meisten versprechen (Thompson-Sampling). */
(function(root){
'use strict';
function install(E){
const {CARDS}=E, SIZE=20;
const LT={G:0,R:1,W:2,L:3,P:4,F:5,D:6,M:7,C:8,N:9};
const byName=new Map(); CARDS.forEach((c,i)=>{ if(!byName.has(c.name)) byName.set(c.name,[]); byName.get(c.name).push(i); });
const trainer=n=>(byName.get(n)||[])[0];
/* Eingeschränkter Kartenpool, zum Beispiel für den Limitierten Kampf: nur diese Kartenindizes sind erlaubt, null = alle */
let FREI=null; const frei=i=>!FREI||FREI.has(i), setPool=s=>{ FREI=s?new Set(s):null; };
const esc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const MON=[...new Set(CARDS.filter(c=>c.P||c.fossil).map(c=>c.name))].sort((a,b)=>b.length-a.length);
const MON_RE=new RegExp('(?<![A-Za-zé])('+MON.map(esc).join('|')+')(?![A-Za-zé])','g');

/* Karten, deren Effekt der Simulator nicht abbildet oder die ohne Zusatzwissen nichts bringen */
const SKIP=new Set(['Hand Scope','Pokédex','Rotom Dex','Looker','Hiker','Morty','Prank Spinner','Silver','Pokémon Flute',"Team Rocket's Boss",'Penny','Area Zero','Arcade','Elesa','Rescue Scarf','Maintenance','Celestic Town Elder','Pokémon Communication','Memory Light',"Kid's Room",'Traveling Merchant','Arven','Order Pad','Fisher','Fishing Net','Parasol Lady','Budding Expeditioner','Juggler','Rising Star','Psychic','Squirt Bottle','Full Heal','Big Malasada','Will','Leaf','Lyra','Poké Mart Guy','Max Repel','Whitney','Koga']);
/* Vorwissen aus den ausgewerteten Turnierlisten: so üblich ist das 1. und 2. Exemplar */
const PRIOR={'Poké Ball':[3.2,3],"Professor's Research":[3,2.4],'Copycat':[2,0.6],'Cyrus':[1.4,-0.2],'Sabrina':[0.9,-1],"Serena's Choice":[1.4,-3],'Rare Candy':[3,2.6],'Mars':[0.4,-1]};

/* Welche Trainerkarten kommen für diese Pokémon überhaupt in Frage? Karten, die an einen Energietyp gebunden sind (etwa die Trügerische Nadel), nur
   wenn das Deck diese Energie spielt, sein Mega-Pokémon-ex den Typ hat oder mindestens die Hälfte seiner Pokémon (ohne Vorstufen). Ein einzelner Helfer reicht nicht. */
function trainerPool(poke,ez){
  const cs=[...new Set(poke)].map(i=>CARDS[i]), nm=new Set(cs.map(c=>c.name)), ty=new Set(), st=new Set(cs.map(c=>c.stage)), out=[], seen=new Set();
  cs.forEach(c=>{ ty.add(c.ty); if(c.ty2>=0) ty.add(c.ty2); });
  const some=f=>cs.some(f), eevee=E.nid('Eevee'), pre=new Set(cs.map(c=>c.from)), end=[...new Map(cs.filter(c=>!pre.has(c.n)).map(c=>[c.n,c])).values()], halb=f=>2*end.filter(f).length>=end.length;
  const typ=t=>c=>c.ty===t||c.ty2===t, nutzt=t=>ty.has(t)&&(!ez||ez.includes(t)||halb(typ(t))||end.some(c=>typ(t)(c)&&(c.mega||(t===8&&/ ex$/.test(c.name)))));
  CARDS.forEach((c,i)=>{
    if(c.P||c.fossil||!frei(i)||seen.has(c.n)) return; seen.add(c.n);
    if(SKIP.has(c.name)||c.name==='Draco Meteor') return;
    const x=c.text||'', named=(x.replace(/Special Conditions?/g,'').match(MON_RE)||[]).filter(n=>n!==c.name);
    if(c.name==='Eevee Bag'){ if(!some(d=>d.from===eevee)) return; }
    else if(named.length&&!named.some(n=>nm.has(n))) return;
    const ts=[...x.matchAll(/\[([GRWLPFDMC])\]/g)].map(m=>LT[m[1]]);
    if(ts.length&&!ts.some(nutzt)&&c.name!=='Wally') return;
    if(/Ultra Beast/.test(x)&&!some(d=>d.ub)) return;
    if(/Ancient Pok/.test(x)&&!some(d=>d.anc)) return;
    if(/Future Pok/.test(x)&&!some(d=>d.fut)) return;
    if(/Team Rocket.? in its name/.test(x)&&!some(d=>d.tr)) return;
    if(/Mega Evolution/.test(x)&&!some(d=>d.mega)&&c.name!=='Bounded Field') return;
    if(/Puppy Pile/.test(x)) return;
    if(/Stage 2 Pok/.test(x)&&!st.has(2)) return;
    if(/Stage 1 Pok/.test(x)&&!end.some(d=>d.stage===1)&&!(st.has(1)&&!/attached to|used by/.test(x))) return;
    if(['Eviolite','Small Balloon','Starting Plains','Young Expeditioner'].includes(c.name)&&!some(d=>d.stage===0&&d.hp>=70)) return;
    if(c.name==='Lisia'&&!some(d=>d.stage===0&&d.hp<=50)) return;
    if(c.name==='Rare Candy'&&!st.has(2)) return;
    if(c.name==='Heavy Helmet'&&!some(d=>d.ret>=3)) return;
    if(/Draco Meteor/.test(x)&&!some(d=>d.atks.some(a=>a.name==='Draco Meteor'))) return;
    out.push(i);
  });
  return out;
}

/* Energietypen aus den Angriffskosten der stärksten Angreifer (höchstens zwei) */
function energyOf(cards){
  const w=new Array(8).fill(0);
  for(const i of new Set(cards)){ const c=CARDS[i]; if(!c.P) continue; const v=E.pw(i); for(const a of c.atks) for(const [t,n] of a.cl) if(t<8) w[t]+=n*v; }
  const m=Math.max(...w); if(!m) return [];
  return w.map((x,i)=>[x,i]).filter(x=>x[0]>=m*0.34).sort((a,b)=>b[0]-a[0]).slice(0,2).map(x=>x[1]);
}
const pre=i=>CARDS[i].from<0?[]:byName.get(E.NAMES[CARDS[i].from])||[];
const strength=i=>E.pw(i)+CARDS[i].hp*0.15+(CARDS[i].ab?6:0);
const bestPre=i=>pre(i).filter(frei).sort((a,b)=>strength(b)-strength(a))[0];
/* Entwicklungslinie: [[Karte, mindestens, höchstens], ...] oder null, wenn eine Vorstufe fehlt */
function line(i,min){
  const c=CARDS[i]; min=min||1;
  if(c.fossil||c.stage===0) return [[i,min,2]];
  const a=bestPre(i); if(a===undefined) return null;
  if(CARDS[a].fossil||c.stage===1) return [[a,2,2],[i,min,2]];
  const b=bestPre(a); if(b===undefined) return null;
  return [[b,2,2],[a,frei(trainer('Rare Candy'))?0:2,2],[i,min,2]]; /* ohne Sonderbonbon im Kartenpool geht es nur über die Phase 1 */
}
/* bis zu drei Alternativen gleichen Namens, damit der Optimierer die beste Vorstufe wählen kann */
function variants(i){
  const c=CARDS[i]; if(!CARDS.some(d=>d.P&&d.from===c.n)) return [i];
  const l=(byName.get(c.name)||[]).filter(x=>CARDS[x].stage===c.stage&&frei(x)).sort((a,b)=>strength(b)-strength(a)).slice(0,3);
  return [...new Set([i,...l])];
}
/* starke Basis-Pokémon, die mit der Energie des Decks angreifen können (ranked: Kartenindizes, beste zuerst) */
function techs(ez,used,ranked,n){
  const names=new Set(used.map(i=>CARDS[i].n)), r=[];
  for(const i of ranked){ const c=CARDS[i]; if(c.stage!==0||!frei(i)||names.has(c.n)) continue; if(!c.atks.some(a=>a.cl.every(([t])=>t>7||ez.includes(t)))) continue; r.push(i); names.add(c.n); if(r.length>=n) break; }
  return r;
}

const gauss=()=>Math.sqrt(-2*Math.log(1-E.rnd()))*Math.cos(6.283185307*E.rnd());
function cholesky(A,n){ const L=new Float64Array(n*n); for(let j=0;j<n;j++){ let s=A[j*n+j]; for(let k=0;k<j;k++) s-=L[j*n+k]**2; const d=Math.sqrt(Math.max(s,1e-9)); L[j*n+j]=d; for(let i=j+1;i<n;i++){ let t=A[i*n+j]; for(let k=0;k<j;k++) t-=L[i*n+k]*L[j*n+k]; L[i*n+j]=t/d; } } return L; }

class Optimizer{
  /* pool: {field, rows(rows,seed)}; core: [[Karte,min,max]]; tech: Karten; start: 20 Karten oder null;
     prior: gelernte Kartenwerte aus den langen Läufen {Nummer:{a:[1.,2.], Energietyp:[1.,2.]}} in Prozentpunkten;
     lamP/lamU: Gewicht des Vorwissens für bekannte/unbekannte Karten, mU: Startwert unbekannter Karten;
     bon: was das 1. und 2. Exemplar einer Trainerkarte in echten Turnieren wert war {Nummer:[1.,2.]}, Skala des Simulators (siehe bonusOf) */
  constructor(pool,ez,core,tech,start,seed,prior,lamP,lamU,mU,bon){
    this.pool=pool; this.ez=ez; this.seed=seed||1; this.start=start; const g=new Map();
    const add=(i,min,max)=>{ const n=CARDS[i].n; if(!g.has(n)) g.set(n,{n,min,max,v:[]}); const x=g.get(n); x.min=Math.max(x.min,min); x.max=Math.max(x.max,max); if(!x.v.includes(i)) x.v.push(i); };
    for(const [i,a,b] of core) for(const v of variants(i)) add(v,v===i?a:0,b);
    for(const i of tech||[]) add(i,0,2);
    const mons=core.map(x=>x[0]).concat((start||[]).filter(c=>CARDS[c].P));
    for(const t of trainerPool(mons,ez)) add(t,0,CARDS[t].sub==='Stadium'?1:2);
    for(const c of new Set(start||[])) add(c,0,2);
    this.candy=trainer('Rare Candy'); if(mons.some(i=>CARDS[i].stage===2)&&g.has(CARDS[this.candy].n)) g.get(CARDS[this.candy].n).min=1;
    this.groups=[...g.values()]; this.id=new Map(); this.V=[]; for(const x of this.groups) for(const i of x.v){ this.id.set(i,this.V.length); this.V.push(i); }
    this.B=this.V.map(i=>bon&&bon[CARDS[i].q]||[0,0]);
    /* Phase-2-Decks: zwei Hilfen (Sonderbonbon oder Phase 1), als Mindestzahlen für die Listenwahl */
    const c2=this.groups.find(x=>x.n===CARDS[this.candy].n), s2=mons.some(i=>CARDS[i].stage===2), s1=this.groups.filter(x=>x.v.some(i=>CARDS[i].stage===1)); this.need=c2&&s2?[[[c2,2]],...s1.map(x=>[[c2,1],[x,1]])]:[];
    const D=this.D=this.V.length, M=this.M=2*D+pool.field.length, lam=lamU||110; this.A=new Float64Array(M*M); this.b=new Float64Array(M); const m0=new Float64Array(M);
    const sure=new Uint8Array(D);
    this.V.forEach((i,j)=>{ const k=prior&&prior[CARDS[i].q], v=k&&(k[ez[0]]||k.a), p=CARDS[i].P?null:PRIOR[CARDS[i].name]; if(v){ m0[2*j]=v[0]/100; m0[2*j+1]=v[1]/100; sure[j]=1; } else if(p){ m0[2*j]=0.012*p[0]; m0[2*j+1]=0.012*p[1]; } else if(mU){ m0[2*j]=mU; m0[2*j+1]=mU; } });
    if(start) this.count(start).forEach((k,j)=>{ if(k>=1) m0[2*j]+=0.02; if(k>=2) m0[2*j+1]+=0.02; });
    for(let i=0;i<M;i++){ const l=i<2*D?(sure[i>>1]?(lamP||700):lam):1; this.A[i*M+i]=l; this.b[i]=l*m0[i]; }
    this.games=0;
  }
  count(cards){ const c=new Array(this.D).fill(0); for(const x of cards) c[this.id.get(x)]++; return c; }
  cards(c){ const r=[]; c.forEach((k,j)=>{ for(let z=0;z<k;z++) r.push(this.V[j]); }); return r; }
  /* beste Liste zu gegebenen Kartenwerten: genau 20 Karten, höchstens 2 je Name (dynamische Programmierung) */
  best(w){ const B=this.B; w=w.slice(); for(let j=0;j<this.D;j++){ w[2*j]+=B[j][0]; w[2*j+1]+=B[j][1]; }
    const a=this.plan(w); if(!a||!this.need.length||this.valid(a.c)) return a&&a.c;
    let b=null; for(const n of this.need){ const old=n.map(([g])=>g.min); n.forEach(([g,m])=>{ g.min=Math.min(g.max,Math.max(g.min,m)); }); const x=this.plan(w); n.forEach(([g],k)=>{ g.min=old[k]; }); if(x&&this.valid(x.c)&&(!b||x.v>b.v)) b=x; } return b?b.c:a.c;
  }
  plan(w){
    let dp=new Float64Array(SIZE+1).fill(-1e9); dp[0]=0; const trace=[];
    for(const x of this.groups){
      const js=x.v.map(i=>this.id.get(i)); let one=[-1e9,-1],two=[-1e9,-1,-1];
      for(const j of js){ if(w[2*j]>one[0]) one=[w[2*j],j]; const z=w[2*j]+w[2*j+1]; if(z>two[0]) two=[z,j,j]; for(const k of js) if(k>j&&w[2*j]+w[2*k]>two[0]) two=[w[2*j]+w[2*k],j,k]; }
      const nd=new Float64Array(SIZE+1).fill(-1e9), pick=new Int8Array(SIZE+1).fill(-1);
      for(let s=0;s<=SIZE;s++){ if(dp[s]<-1e8) continue; for(let k=x.min;k<=x.max&&s+k<=SIZE;k++){ const v=dp[s]+(k===0?0:k===1?one[0]:two[0]); if(v>nd[s+k]){ nd[s+k]=v; pick[s+k]=k; } } }
      trace.push([pick,one,two]); dp=nd;
    }
    if(dp[SIZE]<-1e8) return null;
    const c=new Array(this.D).fill(0); let s=SIZE;
    for(let q=this.groups.length-1;q>=0;q--){ const [pick,one,two]=trace[q], k=pick[s]; if(k===1) c[one[1]]++; if(k===2){ c[two[1]]++; c[two[2]]++; } s-=k; }
    return {c,v:dp[SIZE]};
  }
  /* Phase-2-Linien brauchen Zwischenstufe oder Sonderbonbon; mindestens ein Basis-Pokémon */
  valid(c){
    const cs=this.cards(c), s2=cs.filter(i=>CARDS[i].stage===2).length;
    if(s2){ const help=cs.filter(i=>i===this.candy||CARDS[i].stage===1).length; if(help<Math.min(2,s2+1)) return false; }
    return cs.some(i=>E.isBasic(CARDS[i]));
  }
  fit(){ const M=this.M; this.L=cholesky(this.A,M); const y=new Float64Array(M); for(let i=0;i<M;i++){ let s=this.b[i]; for(let k=0;k<i;k++) s-=this.L[i*M+k]*y[k]; y[i]=s/this.L[i*M+i]; } this.w=this.back(y); }
  back(y){ const M=this.M,x=new Float64Array(M); for(let i=M-1;i>=0;i--){ let s=y[i]; for(let k=i+1;k<M;k++) s-=this.L[k*M+i]*x[k]; x[i]=s/this.L[i*M+i]; } return x; }
  draw(t){ const z=new Float64Array(this.M); for(let i=0;i<this.M;i++) z[i]=gauss()*0.5*t; const d=this.back(z); for(let i=0;i<this.M;i++) d[i]+=this.w[i]; return d; }
  bonus(c){ let v=0; for(let j=0;j<this.D;j++) v+=(c[j]>=1?this.B[j][0]:0)+(c[j]>=2?this.B[j][1]:0); return v; }
  value(c){ let v=this.bonus(c); for(let j=0;j<this.D;j++){ if(c[j]>=1) v+=this.w[2*j]; if(c[j]>=2) v+=this.w[2*j+1]; } return v; }
  opponent(){ const f=this.pool.field; if(!this.tw) this.tw=f.reduce((a,x)=>a+(x.w||1),0); let r=E.rnd()*this.tw,i=0; while(i<f.length-1&&(r-=f[i].w||1)>=0) i++; return i; }
  async round(lists,per){
    const rows=[],own=[]; for(const c of lists){ const cs=this.cards(c); for(let k=0;k<per;k++){ const o=this.opponent(); rows.push([cs,this.ez,o]); own.push([c,o]); } }
    const y=await this.pool.rows(rows,this.seed++*13+5), M=this.M;
    own.forEach(([c,o],r)=>{ const ix=[]; for(let j=0;j<this.D;j++){ if(c[j]>=1) ix.push(2*j); if(c[j]>=2) ix.push(2*j+1); } ix.push(2*this.D+o); for(const a of ix){ this.b[a]+=y[r]-0.5; for(const q of ix) this.A[a*M+q]++; } });
    this.games+=rows.length;
  }
  /* Nachprüfung: jede Liste gleich oft gegen jeden Gegner, alle mit denselben Zufallszahlen */
  async check(lists,per){
    const f=this.pool.field, sd=this.seed++*7+500, tw=f.reduce((a,x)=>a+(x.w||1),0);
    const R=await Promise.all(lists.map(async c=>{ const cs=this.cards(c), rows=[]; f.forEach((_,o)=>{ for(let k=0;k<per;k++) rows.push([cs,this.ez,o]); }); const y=await this.pool.rows(rows,sd); this.games+=rows.length; const by=f.map((_,o)=>{ let s=0; for(let k=0;k<per;k++) s+=y[o*per+k]; return s/per; }); return {c,cards:cs,by,bon:this.bonus(c),wr:by.reduce((a,p,o)=>a+p*(f[o].w||1),0)/tw,se:Math.sqrt(f.reduce((a,x)=>a+(x.w||1)**2*0.25/per,0))/tw}; }));
    return R.sort((a,b)=>b.wr+b.bon-a.wr-a.bon);
  }
  async run(o,tell){
    o=Object.assign({rounds:5,lists:50,per:18,finals:8,p1:20,p2:60},o||{}); this.fit(); const st=this.start?this.count(this.start):null, key=c=>c.join(); tell=tell||(()=>{});
    for(let r=0;r<o.rounds;r++){
      const S=new Map(); if(st) S.set(key(st),st); let g=0;
      while(S.size<o.lists&&g++<o.lists*6){ const c=this.best(this.draw(r?1:1.4)); if(!c) throw new Error('Mit diesen Karten entsteht kein vollständiges Deck.'); if(this.valid(c)) S.set(key(c),c); }
      await this.round([...S.values()],o.per); this.fit(); const top=this.best(this.w); tell({phase:'search',round:r+1,rounds:o.rounds,games:this.games,list:top&&this.valid(top)?this.cards(top):null}); if(this.stop) return null;
    }
    const S=new Map(); if(st) S.set(key(st),st); const top=this.best(this.w); if(top&&this.valid(top)) S.set(key(top),top);
    const cand=[]; for(let g=0;g<300;g++){ const d=this.best(this.draw(0.6)); if(d&&this.valid(d)) cand.push([this.value(d),d]); } cand.sort((a,b)=>b[0]-a[0]);
    for(const [,d] of cand){ if(S.size>=o.finals) break; if([...S.values()].every(e=>e.reduce((a,v,j)=>a+Math.abs(v-d[j]),0)>=2)) S.set(key(d),d); }
    if(!S.size) throw new Error('Mit diesen Karten entsteht kein spielbares Deck.');
    tell({phase:'final',games:this.games}); const A=await this.check([...S.values()],o.p1); if(this.stop) return null; let fin=A.slice(0,3).map(x=>x.c); if(st&&!fin.some(c=>key(c)===key(st))) fin.push(st);
    const B=await this.check(fin,o.p2); B.forEach(x=>{ x.start=!!st&&key(x.c)===key(st); }); return B;
  }
  effects(){ return this.V.map((i,j)=>({i,one:this.w[2*j],two:this.w[2*j+1]})).sort((a,b)=>b.one-a.one); }
}
/* Wert des 1. und 2. Exemplars jeder Trainerkarte gegenüber der üblichen Zahl: was fehlt oder schadet zählt mit neg, was darüber hinausgeht mit pos (Punkte geteilt durch skala) */
function bonusOf(v,ref,neg,pos,skala){ const o={}; for(const q in v){ const f=n=>{ const d=v[q]*(n-(ref[q]||0)); return d*(d<0?neg:pos)/skala; }; o[q]=[f(1)-f(0),f(2)-f(1)]; } return o; }
return {byName,trainer,setPool,trainerPool,energyOf,line,variants,techs,Optimizer,bonusOf};
}
if(typeof module!=='undefined'&&module.exports) module.exports=install; else root.PFinder=install;
})(typeof globalThis!=='undefined'?globalThis:this);
