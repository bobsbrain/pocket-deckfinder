/* Trainerkarten: Effekte. can = spielbar & sinnvoll, tg = Ziele, run = Effekt. info=1 -> danach neu planen */
(function(root){
'use strict';
function install(E){
const {CARDS,K,nid,eOne,eCnt,eSum,isType,heal,draw,fetch,coin,swap,forceSwitch,benchCount,freeSlot,own,checkKO,leave,shuffleIn,status,giveE,eNeed,dropRand,dropE,PSN,BRN,SLP,PAR,CNF,UNK,retCost,ri,rnd,maxHP,putBench,fromDisc,top4,handToDeck,handAllToDeck,evoFromDeck,inDeck,hasName,anyMon,addED,worstHand,noFx,canStatus,fillActive}=E;
const nm=(...a)=>{ const S=new Set(a.map(nid)); return c=>S.has(c.n); };
const EEV=nid('Eevee'), EEVX=nid('Eevee ex');
const mod=(s,p,f)=>{ s.p[p].mods=s.p[p].mods.concat([f]); };
const prot=(s,p,o)=>{ s.p[p].prot=s.p[p].prot.concat([Object.assign({t:s.turn+1},o)]); };
const A=(s,p)=>s.p[p].m[0], O=(s,p)=>s.p[1-p].m[0];
const dam=(s,p,f)=>own(s,p,(m,c)=>m.d>0&&(!f||f(c,m)));
const energies=(s,p,f)=>{ const r=[]; for(let i=1;i<4;i++){ const m=s.p[p].m[i]; if(m&&m.e) for(let t=0;t<8;t++) if(eCnt(m.e,t)&&(!f||f(t,m,CARDS[m.c]))) r.push(i*10+t); } return r; };
const moveE=(s,p,t)=>{ const i=(t/10)|0,y=t%10,m=s.p[p].m[i],a=A(s,p); m.e=(m.e-eOne(y))|0; a.e=(a.e+eOne(y))|0; };
const attE=(m,t,n)=>{ m.e=(m.e+eOne(t)*n)|0; };
const healT=(k,f)=>({can:(s,p)=>dam(s,p,f).length>0,tg:(s,p)=>dam(s,p,f),run:(s,p,t)=>heal(s,s.p[p].m[t],k)});
const boost=(n,f,k)=>({pre:1,can:(s,p)=>!f||f(CARDS[A(s,p).c]),run:(s,p)=>mod(s,p,ca=>(!f||f(ca))?n:0)});
const shield=(n,f)=>({can:(s,p)=>own(s,p,(m,c)=>!f||f(c)).length>0,run:(s,p)=>prot(s,p,{f:(cd)=>(!f||f(cd))?n:0})});
/* Monetigo (Luxury Coin): Wer es im Spiel hat, darf einmal pro Zug alle Münzen einer eigenen Trainerkarte neu werfen. neuWurf verbraucht das */
const luxDa=(s,p)=>{ const pl=s.p[p]; if(pl.lux===s.turn||s.cur!==p) return false; for(let i=0;i<4;i++){ const m=pl.m[i],b=m&&E.sab(s,m); if(b&&b.lux) return true; } return false; };
const neuWurf=(s,p)=>{ if(!luxDa(s,p)) return false; s.p[p].lux=s.turn; return true; };
const oneHead=(s,p)=>coin(s,p)||(neuWurf(s,p)&&coin(s,p));
const wieder=(s,p,wurf,schlecht)=>{ const h=wurf(); return schlecht(h)&&neuWurf(s,p)?wurf():h; };
const tilTails=(s,p)=>wieder(s,p,()=>{ let h=0; while(h<12&&coin(s,p)) h++; return h; },h=>h<1);
const vals=E.vals=(s,p,c)=>{ // grober Kartenwert für Auswahl (Serenas Wahl, Kommunikation ...)
  const f=E.cardNeed; return f?f(s,p,c):1; };
const best=(s,p,L)=>{ let b=-1,bv=-1e9; for(const c of L){ const v=vals(s,p,c); if(v>bv){bv=v;b=c;} } return b; };
const T={
// ------- Items -------
'Potion':healT(20),
'X Speed':{pre:1,can:(s,p)=>s.p[p].rt!==s.turn&&benchCount(s.p[p])>0&&retCost(s,p)>0,run:(s,p)=>{s.p[p].xs+=1;}},
'Poké Ball':{info:1,auto:1,can:(s,p)=>s.p[p].hand.length<=10&&inDeck(s.p[p],c=>c.P&&c.stage===0),run:(s,p)=>fetch(s,p,c=>c.P&&c.stage===0,1)},
'Hand Scope':{can:()=>false},'Pokédex':{can:()=>false},'Rotom Dex':{can:()=>false},
'Red Card':{can:(s,p)=>s.p[1-p].hand.length>=4,run:(s,p)=>{handAllToDeck(s,1-p);draw(s,1-p,3);}},
'Mythical Slab':{info:1,auto:1,can:(s,p)=>inDeck(s.p[p],c=>c.P&&isType(c,4)),run:(s,p)=>{const pl=s.p[p];const i=ri(pl.deck.length);const c=CARDS[pl.deck[i]];if(c.P&&isType(c,4)&&pl.hand.length<10){if(s.sim) pl.hand.push(UNK);else{pl.hand.push(pl.deck[i]);pl.deck.splice(i,1);}}}},
'Pokémon Flute':{can:(s,p)=>freeSlot(s.p[1-p])>0&&s.p[1-p].disc.some(c=>CARDS[c].P&&CARDS[c].stage===0&&CARDS[c].hp<=70),run:(s,p)=>{const o=s.p[1-p];let b=-1,bv=-1;o.disc.forEach((c,i)=>{const k=CARDS[c];if(k.P&&k.stage===0){const v=k.pts*100-k.hp;if(b<0||v>bv){bv=v;b=i;}}});if(b>=0){const c=o.disc[b];o.disc.splice(b,1);putBench(s,1-p,c);}}},
'Pokémon Communication':{info:1,can:(s,p)=>s.p[p].hand.some(c=>c>=0&&CARDS[c].P)&&inDeck(s.p[p],c=>c.P),run:(s,p)=>{const pl=s.p[p];let b=-1,bv=1e9;for(const c of pl.hand) if(c>=0&&CARDS[c].P){const v=vals(s,p,c);if(v<bv){bv=v;b=c;}}if(b<0) return;E.rmHand(pl,b);fetch(s,p,c=>c.P,1);pl.deck.push(b);}},
'Big Malasada':{can:(s,p)=>A(s,p).d>0||A(s,p).st!==0,run:(s,p)=>{const a=A(s,p);heal(s,a,10);const L=[1,2,4,8,16].filter(b=>a.st&b);if(L.length) a.st&=~L[ri(L.length)];}},
'Fishing Net':{info:1,auto:1,can:(s,p)=>s.p[p].disc.some(c=>CARDS[c].P&&CARDS[c].stage===0&&isType(CARDS[c],2)),run:(s,p)=>fromDisc(s,p,c=>c.P&&c.stage===0&&isType(c,2),1)},
'Rare Candy':{candy:1,can:()=>false},
'Beast Wall':{can:(s,p)=>s.p[1-p].pts===0&&own(s,p,(m,c)=>c.ub).length>0,run:(s,p)=>prot(s,p,{f:cd=>cd.ub?20:0})},
'Repel':{can:(s,p)=>benchCount(s.p[1-p])>0&&CARDS[O(s,p).c].stage===0,run:(s,p)=>forceSwitch(s,1-p)},
'Max Repel':{can:(s,p)=>benchCount(s.p[1-p])>0&&CARDS[O(s,p).c].stage===2,run:(s,p)=>forceSwitch(s,1-p)},
'Eevee Bag':{can:(s,p)=>own(s,p,(m,c)=>c.from===EEV).length>0,tg:(s,p)=>{const r=[];if(CARDS[A(s,p).c].from===EEV) r.push(0);if(own(s,p,(m,c)=>c.from===EEV&&m.d>0).length) r.push(1);return r;},run:(s,p,t)=>{if(t===0) mod(s,p,ca=>ca.from===EEV?10:0);else for(let i=0;i<4;i++){const m=s.p[p].m[i];if(m&&CARDS[m.c].from===EEV) heal(s,m,20);}}},
'Elemental Switch':{can:(s,p)=>energies(s,p,t=>t>=1&&t<=3).length>0,tg:(s,p)=>energies(s,p,t=>t>=1&&t<=3),run:moveE},
'Squirt Bottle':{auto:1,can:(s,p)=>eCnt(O(s,p).e,1)>0,run:(s,p)=>dropE(s,1-p,O(s,p),1,1)},
'Prank Spinner':{can:(s,p)=>s.p[1-p].hand.length>=s.p[p].hand.length+2,run:(s,p)=>{const a=s.p[p].hand.length,b=s.p[1-p].hand.length;if(ri(a+b)<b) handToDeck(s,1-p,1);else handToDeck(s,p,1);}},
'Hitting Hammer':{auto:1,info:1,can:(s,p)=>O(s,p).e!==0,run:(s,p)=>{if(s.sim){s.p[p].bn+=5;return;}if(wieder(s,p,()=>{const x=coin(s,p),y=coin(s,p);return x&&y;},h=>!h)) dropRand(s,1-p,O(s,p),1);}},
'Flame Patch':{can:(s,p)=>eCnt(s.p[p].ed,1)>0&&isType(CARDS[A(s,p).c],1),run:(s,p)=>{const pl=s.p[p];pl.ed=(pl.ed-eOne(1))|0;attE(A(s,p),1,1);}},
"Clemont's Backpack":{pre:1,can:(s,p)=>nm('Magneton','Heliolisk')(CARDS[A(s,p).c]),run:(s,p)=>{const f=nm('Magneton','Heliolisk');const g=ca=>f(ca)?20:0;g.all=1;mod(s,p,g);}},
'Quick-Grow Extract':{can:(s,p)=>s.turn>2&&growT(s,p).length>0,tg:(s,p)=>growT(s,p),info:1,run:(s,p,t)=>evoFromDeck(s,p,t,c=>isType(c,0))},
'Lucky Ice Pop':{can:(s,p)=>A(s,p).d>0,run:(s,p,t,ci)=>{const h=heal(s,A(s,p),20);if(h>0){if(s.sim) s.p[p].bn+=5;else if(oneHead(s,p)){const pl=s.p[p];const k=pl.disc.lastIndexOf(ci);if(k>=0&&pl.hand.length<10){pl.disc.splice(k,1);pl.hand.push(ci);}}}},info:1},
'Electric Generator':{auto:1,info:1,can:(s,p)=>own(s,p,(m,c,i)=>i>0&&isType(c,3)).length>0,run:(s,p)=>{if(s.sim||oneHead(s,p)) giveE(s,p,3,1,'bench',c=>isType(c,3),2);}},
'Nasty Notice':{can:(s,p)=>s.p[1-p].hand.length>4,run:(s,p)=>{const h=s.p[1-p].hand;while(h.length>4){const i=worstHand(s.p[1-p]);const c=h[i];h.splice(i,1);if(c>=0) s.p[1-p].disc.push(c);}}},
'Maintenance':{info:1,can:(s,p)=>s.p[p].hand.length>=2&&s.p[p].deck.length>0,run:(s,p)=>{const pl=s.p[p];for(let k=0;k<2;k++){let b=0,bv=1e9;pl.hand.forEach((c,i)=>{const v=c<0?10:vals(s,p,c);if(v<bv){bv=v;b=i;}});const c=pl.hand[b];pl.hand.splice(b,1);if(c>=0) pl.deck.push(c);}draw(s,p,1);}},
'Field Blower':{can:(s,p)=>own(s,1-p,m=>m.t>0).length>0||(s.stad>0&&!eigenStad(s,p)),tg:(s,p)=>{const r=own(s,1-p,m=>m.t>0);if(s.stad&&!eigenStad(s,p)) r.push(9);return r;},run:(s,p,t)=>{if(t===9) s.stad=0;else{const m=s.p[1-p].m[t];s.p[1-p].disc.push(m.t-1);m.t=m.t2;m.t2=0;checkKO(s,null,p);}}},
'Order Pad':{auto:1,info:1,can:(s,p)=>inDeck(s.p[p],c=>c.sub==='Item'),run:(s,p)=>{if(s.sim){s.p[p].bn+=6;return;}if(oneHead(s,p)) fetch(s,p,c=>c.sub==='Item',1);}},
"Team Rocket's Thieving Machine":{auto:1,info:1,can:(s,p)=>s.p[1-p].disc.some(c=>CARDS[c].sub==='Item'&&CARDS[c].n!==nid("Team Rocket's Thieving Machine")),run:(s,p)=>{const o=s.p[1-p],ix=[];o.disc.forEach((c,i)=>{if(CARDS[c].sub==='Item'&&CARDS[c].n!==nid("Team Rocket's Thieving Machine")) ix.push(i);});if(!ix.length||s.p[p].hand.length>=10) return;const i=ix[ri(ix.length)];s.p[p].hand.push(s.sim?UNK:o.disc[i]);o.disc.splice(i,1);}},
"Team Rocket's Goo-zooka":{can:(s,p)=>true,run:(s,p)=>{O(s,p).gt=s.turn+1;}},
'Sweet Honey':{info:1,can:(s,p)=>dam(s,p).length>0,tg:(s,p)=>dam(s,p),run:(s,p,t)=>heal(s,s.p[p].m[t],20*(s.sim?1:tilTails(s,p)))},
'Super Potion':{can:(s,p)=>dam(s,p,(c,m)=>m.e).length>0,tg:(s,p)=>dam(s,p,(c,m)=>m.e),run:(s,p,t)=>{const m=s.p[p].m[t];if(heal(s,m,40)>0) dropRand(s,p,m,1);}},
'Full Heal':{can:(s,p)=>A(s,p).st!==0,run:(s,p)=>{A(s,p).st=0;}},
'Genome Converter Y':{can:(s,p)=>CARDS[A(s,p).c].n===K['Mega Mewtwo Y ex']&&energies(s,p,(t,m,c)=>t===4&&isType(c,4)).length>0,tg:(s,p)=>energies(s,p,(t,m,c)=>t===4&&isType(c,4)),run:(s,p,t)=>{const m=s.p[p].m[(t/10)|0],a=A(s,p);const k=eCnt(m.e,4);m.e=(m.e-eOne(4)*k)|0;attE(a,4,k);}},
'Silver Feather':{can:(s,p)=>CARDS[A(s,p).c].n===K['Lugia ex']&&eCnt(s.p[p].ed,2)>0,run:(s,p)=>{const pl=s.p[p];const k=Math.min(2,eCnt(pl.ed,2));pl.ed=(pl.ed-eOne(2)*k)|0;attE(A(s,p),2,k);}},
// ------- Unterstützer -------
"Professor's Research":{info:1,can:(s,p)=>s.p[p].deck.length>0,run:(s,p)=>draw(s,p,2)},
'Erika':healT(50,c=>isType(c,0)),
'Misty':{info:1,can:(s,p)=>own(s,p,(m,c)=>isType(c,2)).length>0,tg:(s,p)=>own(s,p,(m,c)=>isType(c,2)),run:(s,p,t)=>{const h=s.sim?1:tilTails(s,p);if(s.sim) s.p[p].bn-=6;if(h) E.zone(s,p,t,2,h);}},
'Blaine':boost(30,nm('Ninetales','Rapidash','Magmar')),
'Koga':{can:(s,p)=>nm('Muk','Weezing')(CARDS[A(s,p).c])&&benchCount(s.p[p])>0,run:(s,p)=>{leave(s,p,0,true);fillActive(s,p);}},
'Giovanni':boost(10),
'Brock':{can:(s,p)=>own(s,p,(m,c)=>nm('Golem','Onix')(c)).length>0,tg:(s,p)=>own(s,p,(m,c)=>nm('Golem','Onix')(c)),run:(s,p,t)=>E.zone(s,p,t,5,1)},
'Sabrina':{can:(s,p)=>benchCount(s.p[1-p])>0,run:(s,p)=>forceSwitch(s,1-p)},
'Lt. Surge':{can:(s,p)=>nm('Raichu','Electrode','Electabuzz')(CARDS[A(s,p).c])&&energies(s,p,t=>t===3).length>0,run:(s,p)=>{for(let i=1;i<4;i++){const m=s.p[p].m[i];if(m){const k=eCnt(m.e,3);m.e=(m.e-eOne(3)*k)|0;attE(A(s,p),3,k);}}}},
'Blue':shield(10),
'Budding Expeditioner':{can:(s,p)=>CARDS[A(s,p).c].n===nid('Mew ex')&&benchCount(s.p[p])>0,run:(s,p)=>{leave(s,p,0,true);fillActive(s,p);}},
'Leaf':{pre:1,can:(s,p)=>s.p[p].rt!==s.turn&&benchCount(s.p[p])>0&&retCost(s,p)>0,run:(s,p)=>{s.p[p].xs+=2;}},
'Cyrus':{can:(s,p)=>own(s,1-p,(m,c,i)=>i>0&&m.d>0).length>0,tg:(s,p)=>own(s,1-p,(m,c,i)=>i>0&&m.d>0),run:(s,p,t)=>swap(s,1-p,t)},
'Team Galactic Grunt':{info:1,can:(s,p)=>inDeck(s.p[p],nm('Glameow','Stunky','Croagunk')),run:(s,p)=>fetch(s,p,nm('Glameow','Stunky','Croagunk'),1)},
'Cynthia':boost(50,nm('Garchomp','Togekiss')),
'Volkner':{can:(s,p)=>eCnt(s.p[p].ed,3)>0&&own(s,p,(m,c)=>nm('Electivire','Luxray')(c)).length>0,tg:(s,p)=>own(s,p,(m,c)=>nm('Electivire','Luxray')(c)),run:(s,p,t)=>{const pl=s.p[p],k=Math.min(2,eCnt(pl.ed,3));pl.ed=(pl.ed-eOne(3)*k)|0;attE(pl.m[t],3,k);}},
'Dawn':{can:(s,p)=>energies(s,p).length>0,tg:(s,p)=>energies(s,p),run:moveE},
'Mars':{can:(s,p)=>s.p[1-p].hand.length>3-s.p[1-p].pts,run:(s,p)=>{handAllToDeck(s,1-p);draw(s,1-p,3-s.p[1-p].pts);}},
'Irida':{can:(s,p)=>dam(s,p,(c,m)=>eCnt(m.e,2)>0).length>0,run:(s,p)=>{for(let i=0;i<4;i++){const m=s.p[p].m[i];if(m&&eCnt(m.e,2)) heal(s,m,40);}}},
'Celestic Town Elder':{info:1,can:(s,p)=>s.p[p].disc.some(c=>CARDS[c].P&&CARDS[c].stage===0),run:(s,p)=>fromDisc(s,p,c=>c.P&&c.stage===0,1)},
'Barry':{pre:1,can:(s,p)=>nm('Snorlax','Heracross','Staraptor')(CARDS[A(s,p).c]),run:(s,p)=>{s.p[p].cm=s.p[p].cm.concat([{f:nm('Snorlax','Heracross','Staraptor'),n:2}]);}},
'Alder':{pre:1,can:(s,p)=>nm('Bouffalant','Volcarona')(CARDS[A(s,p).c]),run:(s,p)=>{s.p[p].cm=s.p[p].cm.concat([{f:nm('Bouffalant','Volcarona'),n:2}]);}},
'Adaman':shield(20,c=>isType(c,7)),
'Iono':{info:1,can:(s,p)=>s.p[p].hand.length>0,run:(s,p)=>{const a=s.p[p].hand.length,b=s.p[1-p].hand.length;handAllToDeck(s,p);handAllToDeck(s,1-p);draw(s,p,a);draw(s,1-p,b);}},
'Pokémon Center Lady':{can:(s,p)=>own(s,p,m=>m.d>0||m.st).length>0,tg:(s,p)=>own(s,p,m=>m.d>0||m.st),run:(s,p,t)=>{const m=s.p[p].m[t];heal(s,m,30);m.st=0;}},
'Red':{pre:1,can:(s,p)=>CARDS[O(s,p).c].ex,run:(s,p)=>mod(s,p,(ca,cd)=>cd.ex?20:0)},
'Korrina':{pre:1,can:(s,p)=>CARDS[O(s,p).c].ex&&isType(CARDS[A(s,p).c],5),run:(s,p)=>mod(s,p,(ca,cd)=>cd.ex&&isType(ca,5)?30:0)},
'Nemona':{pre:1,can:(s,p)=>CARDS[O(s,p).c].ex&&nm('Pawmot')(CARDS[A(s,p).c]),run:(s,p)=>mod(s,p,(ca,cd)=>cd.ex&&nm('Pawmot')(ca)?80:0)},
'Team Rocket Grunt':{info:1,can:(s,p)=>O(s,p).e!==0,run:(s,p)=>dropRand(s,1-p,O(s,p),s.sim?1:tilTails(s,p))},
'Acerola':{can:(s,p)=>dam(s,p,nm('Palossand','Mimikyu')).length>0,tg:(s,p)=>dam(s,p,nm('Palossand','Mimikyu')),run:(s,p,t)=>{const m=s.p[p].m[t],k=Math.min(40,m.d);m.d-=k;O(s,p).d+=k;checkKO(s,null,p);}},
'Ilima':{can:(s,p)=>dam(s,p,(c,m)=>isType(c,8)).filter(i=>i>0||benchCount(s.p[p])>0).length>0,tg:(s,p)=>dam(s,p,(c,m)=>isType(c,8)).filter(i=>i>0||benchCount(s.p[p])>0),run:(s,p,t)=>{leave(s,p,t,true);if(t===0) fillActive(s,p);}},
'Parasol Lady':{can:(s,p)=>own(s,p,(m,c,i)=>isType(c,2)&&!c.ex&&m.d>0&&(i>0||benchCount(s.p[p])>0)).length>0,tg:(s,p)=>own(s,p,(m,c,i)=>isType(c,2)&&!c.ex&&m.d>0&&(i>0||benchCount(s.p[p])>0)),run:(s,p,t)=>{leave(s,p,t,true);if(t===0) fillActive(s,p);}},
'Kiawe':{ends:1,can:(s,p)=>own(s,p,(m,c)=>nm('Alolan Marowak','Turtonator')(c)).length>0,tg:(s,p)=>own(s,p,(m,c)=>nm('Alolan Marowak','Turtonator')(c)),run:(s,p,t)=>{E.zone(s,p,t,1,2);s.done=1;}},
'Guzma':{can:(s,p)=>own(s,1-p,m=>m.t>0).length>0,run:(s,p)=>{const o=s.p[1-p];for(let i=0;i<4;i++){const m=o.m[i];if(m){if(m.t) o.disc.push(m.t-1);if(m.t2) o.disc.push(m.t2-1);m.t=m.t2=0;}}checkKO(s,null,p);}},
'Lana':{can:(s,p)=>hasName(s.p[p],nid('Araquanid'))&&benchCount(s.p[1-p])>0,tg:(s,p)=>own(s,1-p,(m,c,i)=>i>0),run:(s,p,t)=>swap(s,1-p,t)},
"Blue's Provocation":{can:(s,p)=>anyMon(s.p[p],m=>nm('Venusaur','Charizard','Blastoise','Pidgeot')(CARDS[m.c]))&&benchCount(s.p[1-p])>0,tg:(s,p)=>own(s,1-p,(m,c,i)=>i>0),run:(s,p,t)=>swap(s,1-p,t)},
'Sophocles':boost(30,nm('Alolan Golem','Vikavolt','Togedemaru')),
'Hau':boost(30,nm('Decidueye ex','Incineroar ex','Primarina ex')),
'Lorelei':{pre:1,can:(s,p)=>nm('Dewgong','Cloyster','Lapras')(CARDS[A(s,p).c]),run:(s,p)=>{const f=nm('Dewgong','Cloyster','Lapras');const g=ca=>f(ca)?30:0;g.all=1;mod(s,p,g);}},
'Mallow':{can:(s,p)=>dam(s,p,nm('Shiinotic','Tsareena')).length>0,tg:(s,p)=>dam(s,p,nm('Shiinotic','Tsareena')),run:(s,p,t)=>{const m=s.p[p].m[t];if(heal(s,m,999)>0) dropRand(s,p,m,99);}},
'Lillie':healT(60,c=>c.stage===2),
'Gladion':{info:1,can:(s,p)=>inDeck(s.p[p],nm('Type: Null','Silvally')),run:(s,p)=>fetch(s,p,nm('Type: Null','Silvally'),1)},
'Looker':{can:()=>false},'Hiker':{can:()=>false},'Morty':{can:()=>false},
'Lusamine':{can:(s,p)=>s.p[1-p].pts>=1&&s.p[p].ed!==0&&own(s,p,(m,c)=>c.ub).length>0,tg:(s,p)=>own(s,p,(m,c)=>c.ub),run:(s,p,t)=>{const pl=s.p[p];for(let k=0;k<2&&pl.ed;k++){const y=E.eRandType(pl.ed);pl.ed=(pl.ed-eOne(y))|0;attE(pl.m[t],y,1);}}},
'Penny':{info:1,can:(s,p)=>s.p[1-p].deck.some(c=>c>=0&&CARDS[c].sub==='Supporter'),run:(s,p)=>{if(s.sim){s.p[p].bn+=14;return;}const L=s.p[1-p].deck.filter(c=>c>=0&&CARDS[c].sub==='Supporter'&&CARDS[c].n!==nid('Penny'));if(!L.length) return;const c=CARDS[L[ri(L.length)]];const q=c.play;if(q&&q.can(s,p)){const g=q.tg?q.tg(s,p):null;if(g&&!g.length) return;q.run(s,p,g?g[ri(g.length)]:0,c.i);}}},
'Will':{pre:1,can:(s,p)=>s.p[p].will!==s.turn&&CARDS[A(s,p).c].atks.some(a=>a.rand&&/coin/i.test(a.text)),run:(s,p)=>{s.p[p].will=s.turn;}},
'Lyra':{can:(s,p)=>A(s,p).d>0&&benchCount(s.p[p])>0,tg:(s,p)=>own(s,p,(m,c,i)=>i>0),run:(s,p,t)=>swap(s,p,t)},
'Skyla':{can:(s,p)=>CARDS[A(s,p).c].stage===1&&benchCount(s.p[p])>0,tg:(s,p)=>own(s,p,(m,c,i)=>i>0),run:(s,p,t)=>swap(s,p,t)},
'Rising Star':{can:(s,p)=>{if(!benchCount(s.p[p])) return false;const S=new Set();for(let i=0;i<4;i++){const m=s.p[p].m[i];if(m) S.add(CARDS[m.c].ty);}return S.size>=3;},tg:(s,p)=>own(s,p,(m,c,i)=>i>0),run:(s,p,t)=>swap(s,p,t)},
'Silver':{info:1,can:(s,p)=>s.p[1-p].hand.length>0,run:(s,p)=>{const o=s.p[1-p];if(s.sim){s.p[p].bn+=Math.min(12,4+o.hand.length*1.6);return;}const L=[];o.hand.forEach((c,i)=>{if(c>=0&&CARDS[c].sub==='Supporter') L.push(i);});if(L.length){let b=L[0],bv=-1;for(const i of L){const v=/Research|Copycat/.test(CARDS[o.hand[i]].name)?1:2;if(v>bv){bv=v;b=i;}}o.deck.push(o.hand[b]);o.hand.splice(b,1);}}},
'Fisher':{info:1,can:(s,p)=>s.p[p].disc.some(c=>CARDS[c].P&&isType(CARDS[c],2)),run:(s,p)=>{let h=wieder(s,p,()=>{let h=0;for(let k=0;k<3;k++) if(coin(s,p)) h++;return h;},h=>h<2);if(s.sim) h=Math.min(h,1);fromDisc(s,p,c=>c.P&&isType(c,2),h);}},
'Jasmine':shield(50,nm('Steelix','Skarmory ex')),
'Whitney':{can:(s,p)=>dam(s,p,nm('Miltank')).length>0,tg:(s,p)=>dam(s,p,nm('Miltank')),run:(s,p,t)=>{const m=s.p[p].m[t];heal(s,m,60);m.st&=~(SLP|PAR|CNF);}},
'Traveling Merchant':{info:1,can:(s,p)=>inDeck(s.p[p],c=>c.sub==='Tool'),run:(s,p)=>top4(s,p,c=>c.sub==='Tool',4)},
'Marlon':healT(70,nm('Carracosta','Jellicent')),
'Hala':{can:(s,p)=>own(s,p,(m,c)=>nm('Hariyama','Crabominable')(c)).length>0,run:(s,p)=>{prot(s,p,{f:()=>0,hala:nm('Hariyama','Crabominable')});}},
'May':{info:1,can:(s,p)=>inDeck(s.p[p],c=>c.P),run:(s,p)=>{const pl=s.p[p];const g=fetch(s,p,c=>c.P,2);if(s.sim){s.p[p].bn-=6*g;return;}for(let k=0;k<g;k++){let b=-1,bv=1e9;for(const c of pl.hand) if(c>=0&&CARDS[c].P){const v=vals(s,p,c);if(v<bv){bv=v;b=c;}}if(b>=0){E.rmHand(pl,b);pl.deck.push(b);}}}},
'Fantina':{can:(s,p)=>own(s,p,(m,c)=>nm('Drifblim','Mismagius')(c)).length>0,run:(s,p)=>{for(const i of own(s,p,(m,c)=>nm('Drifblim','Mismagius')(c))) E.zone(s,p,i,4,1,1); E.checkKO(s,null,p);}},
'Copycat':{info:1,can:(s,p)=>s.p[1-p].hand.length>0,run:(s,p)=>{const k=s.p[1-p].hand.length;handAllToDeck(s,p);draw(s,p,k);}},
'Lisia':{info:1,can:(s,p)=>inDeck(s.p[p],c=>c.P&&c.stage===0&&c.hp<=50),run:(s,p)=>fetch(s,p,c=>c.P&&c.stage===0&&c.hp<=50,2)},
'Clemont':{info:1,can:(s,p)=>inDeck(s.p[p],nm('Magneton','Heliolisk',"Clemont's Backpack")),run:(s,p)=>fetch(s,p,nm('Magneton','Heliolisk',"Clemont's Backpack"),2)},
'Serena':{info:1,can:(s,p)=>inDeck(s.p[p],c=>c.mega),run:(s,p)=>fetch(s,p,c=>c.mega,1)},
'Diantha':{can:(s,p)=>dam(s,p,(c,m)=>isType(c,4)&&eCnt(m.e,4)>=2).length>0,tg:(s,p)=>dam(s,p,(c,m)=>isType(c,4)&&eCnt(m.e,4)>=2),run:(s,p,t)=>{const m=s.p[p].m[t];if(heal(s,m,90)>0) dropE(s,p,m,4,2);}},
'Sightseer':{info:1,can:(s,p)=>inDeck(s.p[p],c=>c.P&&c.stage===1),run:(s,p)=>top4(s,p,c=>c.P&&c.stage===1,4)},
'Juggler':{can:(s,p)=>{let k=0;for(let t=0;t<8;t++) for(let i=0;i<4;i++){const m=s.p[p].m[i];if(m&&eCnt(m.e,t)){k++;break;}}return k>=3&&energies(s,p).length>0;},run:(s,p)=>{for(let i=1;i<4;i++){const m=s.p[p].m[i];if(m) for(let t=0;t<8;t++){const k=eCnt(m.e,t);if(k){m.e=(m.e-eOne(t)*k)|0;attE(A(s,p),t,k);}}}}},
'Piers':{can:(s,p)=>hasName(s.p[p],nid('Galarian Obstagoon'))&&O(s,p).e!==0,run:(s,p)=>dropRand(s,1-p,O(s,p),2)},
'Team Star Grunt':{can:(s,p)=>own(s,1-p,(m,c)=>m.e&&c.ab).length>0,run:(s,p)=>{const L=own(s,1-p,(m,c)=>m.e&&c.ab);const w=[];for(const i of L) for(let k=0;k<eSum(s.p[1-p].m[i].e);k++) w.push(i);dropRand(s,1-p,s.p[1-p].m[w[ri(w.length)]],1);}},
'Arven':{info:1,can:(s,p)=>inDeck(s.p[p],c=>c.sub==='Item'||c.sub==='Tool'),run:(s,p)=>{const h=coin(s,p);fetch(s,p,c=>c.sub===(h?'Item':'Tool'),1);}},
'Iris':{pre:1,can:(s,p)=>nm('Haxorus')(CARDS[A(s,p).c]),run:(s,p)=>{s.p[p].iris=s.turn;}},
'Calem':{info:1,can:(s,p)=>megas(s)>0&&s.p[p].deck.length>0,run:(s,p)=>draw(s,p,megas(s))},
'Cabbie':{info:1,can:(s,p)=>inDeck(s.p[p],c=>c.sub==='Stadium'),run:(s,p)=>fetch(s,p,c=>c.sub==='Stadium',1)},
'Cheren':{can:(s,p)=>own(s,p,(m,c)=>nm('Watchog','Stoutland')(c)).length>0,run:(s,p)=>{const f=nm('Watchog','Stoutland');prot(s,p,{f:(cd,ca)=>f(cd)&&ca.ex?100:0});}},
'Juliana':{info:1,can:(s,p)=>inDeck(s.p[p],c=>c.P&&c.stage===2),run:(s,p)=>fetch(s,p,c=>c.P&&c.stage===2,1)},
'Professor Sada':{can:(s,p)=>E.eKinds(s.p[p].ed)>=1&&own(s,p,(m,c)=>c.anc).length>0,run:(s,p)=>{const pl=s.p[p];let n=0;const L=[];for(let t=0;t<8;t++) if(eCnt(pl.ed,t)) L.push([eCnt(pl.ed,t),t]);L.sort((a,b)=>b[0]-a[0]);for(const [,t] of L.slice(0,3)){pl.ed=(pl.ed-eOne(t))|0;giveE(s,p,t,1,'all',c=>c.anc);n++;}}},
'Professor Turo':{can:(s,p)=>dam(s,p,c=>c.fut).filter(i=>i>0||benchCount(s.p[p])>0).length>0,tg:(s,p)=>dam(s,p,c=>c.fut).filter(i=>i>0||benchCount(s.p[p])>0),run:(s,p,t)=>{shuffleIn(s,p,t);if(t===0) fillActive(s,p);}},
'Elesa':{can:(s,p)=>own(s,1-p,m=>m.t>0).length>0,run:(s,p)=>{for(let q=0;q<2;q++) for(let i=0;i<4;i++){const m=s.p[q].m[i];if(m&&m.t){if(s.p[q].hand.length<10) s.p[q].hand.push(m.t-1);if(m.t2&&s.p[q].hand.length<10) s.p[q].hand.push(m.t2-1);m.t=m.t2=0;}}checkKO(s,null,p);}},
'Puppy-Loving Girl':{info:1,can:(s,p)=>inDeck(s.p[p],pup),run:(s,p)=>top4(s,p,pup,4)},
'Wallace':{info:1,can:(s,p)=>walT(s,p).length>0,tg:(s,p)=>walT(s,p),run:(s,p,t)=>evoFromDeck(s,p,t,c=>isType(c,2))},
'Psychic':{can:(s,p)=>CARDS[A(s,p).c].atks.some(a=>a.name==='Psychic')&&own(s,1-p,(m,c,i)=>i>0&&m.e).length>0,tg:(s,p)=>own(s,1-p,(m,c,i)=>i>0&&m.e),run:(s,p,t)=>{const m=s.p[1-p].m[t],y=E.eRandType(m.e);m.e=(m.e-eOne(y))|0;attE(O(s,p),y,1);}},
'Drayden':{pre:1,can:(s,p)=>CARDS[A(s,p).c].atks.some(a=>a.name==='Draco Meteor'),run:(s,p)=>{s.p[p].drayd=s.turn;}},
'Wally':{can:(s,p)=>own(s,p,(m,c)=>c.stage===2).length>0,tg:(s,p)=>own(s,p,(m,c)=>c.stage===2),run:(s,p,t)=>{const m=s.p[p].m[t],c=CARDS[m.c];let b=-1;for(let y=0;y<8;y++) if(!c.atks.some(a=>a.ct[y])&&!s.p[p].ez.includes(y)){b=y;break;}E.zone(s,p,t,b<0?0:b,1);}},
"Team Rocket's Researcher":{info:1,can:(s,p)=>inDeck(s.p[p],c=>c.P&&c.tr),run:(s,p)=>fetch(s,p,c=>c.P&&c.tr,s.sim?1:tilTails(s,p))},
"Team Rocket's Master Plan":{info:1,can:(s,p)=>!(O(s,p).st&CNF),run:(s,p)=>{status(s,1-p,O(s,p),CNF);if(s.sim){s.p[p].bn-=8;return;}if(!oneHead(s,p)) status(s,p,A(s,p),CNF);}},
"Team Rocket's Boss":{info:1,can:(s,p)=>freeSlot(s.p[1-p])>0&&s.p[1-p].hand.length>1,run:(s,p)=>{if(s.sim){s.p[p].bn+=2;return;}const o=s.p[1-p];const L=o.hand.filter(c=>c>=0&&CARDS[c].P&&CARDS[c].stage===0&&CARDS[c].hp<=60);if(L.length&&freeSlot(o)>0){E.rmHand(o,L[0]);putBench(s,1-p,L[0]);}}},
"Serena's Choice":{info:1,can:(s,p)=>s.p[p].deck.length>0,run:(s,p)=>{const pl=s.p[p];if(pl.hand.length>=10) return;if(s.sim){pl.hand.push(UNK);pl.bn+=9;return;}const L=pl.deck.slice(),t=[];for(let k=0;k<3&&L.length;k++){const i=ri(L.length);t.push(L[i]);L.splice(i,1);}const b=best(s,p,t);pl.deck.splice(pl.deck.indexOf(b),1);pl.hand.push(b);}},
'Rika':{can:(s,p)=>own(s,p,(m,c)=>nm('Whiscash','Paldean Clodsire')(c)).length>0,tg:(s,p)=>own(s,p,(m,c)=>nm('Whiscash','Paldean Clodsire')(c)),run:(s,p,t)=>E.zone(s,p,t,5,2)},
'Poké Mart Guy':{info:1,can:(s,p)=>inDeck(s.p[p],nm('Super Potion','Max Repel','Full Heal')),run:(s,p)=>fetch(s,p,nm('Super Potion','Max Repel','Full Heal'),2)},
'Canari':{info:1,can:(s,p)=>inDeck(s.p[p],c=>c.P&&c.stage===0&&isType(c,3)),run:(s,p)=>fetch(s,p,c=>c.P&&c.stage===0&&isType(c,3),2)},
'Grimsley':{info:1,pre:1,can:(s,p)=>nm('Liepard','Bisharp')(CARDS[A(s,p).c]),run:(s,p)=>{const f=nm('Liepard','Bisharp');if(s.sim){const w=luxDa(s,p)?75:50;mod(s,p,ca=>f(ca)?w:0);return;}if(oneHead(s,p)) mod(s,p,ca=>f(ca)?100:0);}},
'Young Expeditioner':shield(20,c=>c.stage===0),
};
/* Stadion stammt aus dem eigenen Deck (und nicht auch aus dem des Gegners) */
const eigenStad=(s,p)=>{const L=s.p[p].list,O=s.p[1-p].list;return !!(s.stad&&L&&L.cnt&&L.cnt.has(s.stad-1)&&!(O&&O.cnt&&O.cnt.has(s.stad-1)));};
const stadKopf=(s,p)=>eigenStad(s,p)?oneHead(s,p):coin(s,p);
const pup=c=>c.P&&c.atks.some(a=>a.name==='Puppy Pile');
const megas=s=>{let k=0;for(let q=0;q<2;q++) for(let i=0;i<4;i++){const m=s.p[q].m[i];if(m&&CARDS[m.c].mega) k++;}return k;};
const growT=(s,p)=>own(s,p,(m,c)=>isType(c,0)&&m.inp<s.turn&&s.p[p].deck.some(x=>x>=0&&CARDS[x].P&&CARDS[x].from===c.n&&isType(CARDS[x],0)));
const walT=(s,p)=>own(s,p,(m,c)=>isType(c,2)&&maxHP(s,p,m)<=50&&s.p[p].deck.some(x=>x>=0&&CARDS[x].P&&CARDS[x].from===c.n&&isType(CARDS[x],2)));
// ------- Stadien mit Aktion -------
/* Energietypen, die dieses Deck aus dem Ablagestapel zurückholen kann (Bitmaske) */
function recMask(L){ if(L.rec!==undefined) return L.rec; let k=0; for(const ci of new Set(L.cards)){ const r=CARDS[ci].raw||{}; const T=[r.ability?r.ability.effect||'':'',r.cab||'',r.ctext||'',r.text||''].concat((r.attacks||[]).map(x=>x.text||'')).join(' '); for(const x of T.matchAll(/[Aa]ttach ([^.]*?)Energy from your discard pile/g)){ const y=x[1].match(/\[\s*([GRWLPFDM])\s*\]/); if(y) k|=1<<'GRWLPFDM'.indexOf(y[1]); else k|=255; } } return L.rec=k; }
E.recMask=recMask;
function nutzen(s,p,t){ let b=0; for(let i=0;i<4;i++){ const m=s.p[p].m[i]; if(m) b=Math.max(b,E.eNeed(s,p,m,t)); } return b; }
function caveOK(s,p){ const pl=s.p[p]; if(!pl.list) return false; const one=pl.ez.length===1, rec=recMask(pl.list)>>pl.ec&1; if(one) return !!rec; const n1=nutzen(s,p,pl.en); if(rec) return n1>0||pl.en===pl.ec; return n1>0&&pl.en!==pl.ec&&nutzen(s,p,pl.ec)===0; }
const S={
'Mesagoza':{info:1,auto:1,can:(s,p)=>inDeck(s.p[p],c=>c.P)&&s.p[p].hand.length<10,run:(s,p)=>{if(s.sim){s.p[p].bn+=7;return;}if(stadKopf(s,p)) fetch(s,p,c=>c.P,1);}},
'Fragrant Forest':{info:1,auto:1,can:(s,p)=>inDeck(s.p[p],c=>c.P&&c.stage===0&&isType(c,0))&&s.p[p].hand.length<10,run:(s,p)=>fetch(s,p,c=>c.P&&c.stage===0&&isType(c,0),1)},
'Area Zero':{info:1,can:(s,p)=>benchCount(s.p[p])===3&&s.p[p].hand.some(c=>c>=0&&CARDS[c].P&&CARDS[c].stage===0),run:(s,p)=>{const pl=s.p[p];const c=pl.hand.find(c=>c>=0&&CARDS[c].P&&CARDS[c].stage===0);if(c===undefined) return;E.rmHand(pl,c);draw(s,p,1);pl.deck.push(c);}},
"Kid's Room":{info:1,can:(s,p)=>s.p[p].hand.length>0&&inDeck(s.p[p],c=>c.sub==='Tool'),run:(s,p)=>{const pl=s.p[p];let b=-1,bv=1e9;pl.hand.forEach((c,i)=>{const v=c<0?10:vals(s,p,c);if(v<bv){bv=v;b=i;}});if(b<0||bv>9) return;const c=pl.hand[b];pl.hand.splice(b,1);fetch(s,p,q=>q.sub==='Tool',1);if(c>=0) pl.deck.push(c);}},
/* Regenbogenhöhle: die erzeugte Energie geht in den Ablagestapel (wichtig für Dragonir, Flammenflicken, Silberfeder, Antiqua), die nächste wird erzeugt */
'Rainbow Cave':{info:1,auto:1,can:(s,p)=>s.p[p].ec>=0&&caveOK(s,p),run:(s,p)=>{const pl=s.p[p];E.addED(pl,pl.ec,1);pl.ec=pl.en;pl.en=pl.ez[ri(pl.ez.length)];}},
'Arcade':{info:1,auto:1,can:(s,p)=>s.p[p].hand.length<7,run:(s,p)=>{if(s.sim){s.p[p].bn+=5;return;}const z=()=>{let h=0;for(let k=0;k<3;k++) if(coin(s,p)) h++;return h;};if((z()===3)||(eigenStad(s,p)&&neuWurf(s,p)&&z()===3)) draw(s,p,7-s.p[p].hand.length);}},
'Abandoned Station':{info:1,auto:1,can:(s,p)=>s.p[p].deck.length>0&&s.p[p].hand.length<10,run:(s,p)=>{if(s.sim){s.p[p].bn+=6;return;}if(stadKopf(s,p)) draw(s,p,1);}},
};
// ------- Ausrüstung: für wen sinnvoll? -------
const TU={'Giant Cape':()=>1,'Rocky Helmet':(c,i)=>1,'Lum Berry':()=>0.5,'Poison Barb':()=>1,'Leaf Cape':c=>isType(c,0),'Electrical Cord':c=>isType(c,3),'Beastite':c=>c.ub,'Leftovers':()=>0.8,'Steel Apron':c=>isType(c,7),'Dark Pendant':c=>isType(c,6),
'Rescue Scarf':c=>c.pts<3,'Inflatable Boat':c=>isType(c,2)&&c.ret>0,'Memory Light':c=>c.stage>0,'Sitrus Berry':()=>1,'Heavy Helmet':c=>c.ret>=3,'Lucky Mittens':()=>0.6,'Protective Poncho':()=>0.5,'Metal Core Barrier':c=>isType(c,7),'Big Air Balloon':c=>c.stage===2&&c.ret>0,'Lucky Egg':()=>0.6,
'Ancient Booster Energy Capsule':c=>c.anc,'Future Booster Energy Capsule':c=>c.fut,'Small Balloon':c=>c.stage===0&&c.ret>0,'Elegant Cape':c=>c.stage===1,'Deceptive Needle':c=>isType(c,6),'Clear Veil':()=>0.6,'Eviolite':c=>c.stage===0,'Light Ball':c=>c.n===K['Pikachu ex'],'Giant Bomb':()=>1};
E.badEnergy=null;
E.TU={}; for(const k in TU) E.TU[nid(k)]=TU[k];
const missingT=[];
E.linkT=c=>{ if(c.sub==='Tool'){ if(!TU[c.name]) missingT.push(c.name); return; }
  if(c.sub==='Stadium'){ c.use=S[c.name]||null; return; }
  const q=T[c.name]; if(!q) missingT.push(c.name); c.play=q||{can:()=>false}; };
E.missingT=missingT; E.trainerSpecs=T;
}
if(typeof module!=='undefined'&&module.exports) module.exports=install; else root.PTrainers=install;
})(typeof globalThis!=='undefined'?globalThis:this);
