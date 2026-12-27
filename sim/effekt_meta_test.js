/* Wirkungstest für die Meta-Karten (Felddecks C2): Stellungen von Hand, Ergebnis gegen den Kartentext */
const {E,B,st,t,res}=require('./effekt_c2.js'); const A=E.A; const atk=(s,k=0,tg)=>E.doAttack(s,0,k,tg); const D=(s,p)=>s.p[p].m.map(m=>m?m.d:null).join(); const fat=23300; const W=[{q:fat},{q:fat},{q:fat},{q:fat}]; let s; const en=m=>{ let n=0; for(let k=0;k<8;k++) n+=(m.e>>>(4*k))&15; return n; }; const enT=(m,ty)=>(m.e>>>(4*ty))&15; const ab=(s,i,tg)=>E.apply(s,0,[A.AB,i,tg]); const SL=E.SLP||2;
const G=0,R=1,Wa=2,L=3,P=4,F=5,Da=6,M=7;
for(const [n,x] of [[2,60],[3,60],[4,120],[5,120]]){ s=st([{q:10210,e:[[R,n]]}],W); atk(s); t('Entei '+n+' Feuer',s.p[1].m[0].d===x,D(s,1)); }
s=st([{q:21950},{q:10210}],W); s.p[0].ec=R; E.apply(s,0,[A.EN,0]); t('Glurak Anlegen 30',s.p[1].m[0].d===30,D(s,1));
s=st([{q:10210},{q:21950}],W); s.p[0].ec=R; E.apply(s,0,[A.EN,1]); t('Glurak auf der Bank Anlegen 30',s.p[1].m[0].d===30,D(s,1));
s=st([{q:10210},{q:16120}],W); { const c=E.BYQ.get(16140); s.p[0].m[1]=E.mkMon(B(c.from!==undefined?[...E.BYQ.values()].find(x=>x.n===c.from).q:0),1); s.p[0].hand=[c.i]; E.apply(s,0,[A.EVO,c.i,1]); t('Glutexo gibt aktivem Feuer-Pokémon 1 Feuer',enT(s.p[0].m[0],R)===1,en(s.p[0].m[0])); }
s=st([{q:21950},{q:16120}],W); { const c=E.BYQ.get(16140); s.p[0].m[1]=E.mkMon(B([...E.BYQ.values()].find(x=>x.n===c.from).q),1); s.p[0].hand=[c.i]; E.apply(s,0,[A.EVO,c.i,1]); t('Glutexo auf aktives Glurak: 30 Schaden dazu',s.p[1].m[0].d===30,D(s,1)); }
s=st([{q:980}],W); ab(s,0); t('Magneton +1 Elektro',enT(s.p[0].m[0],L)===1);
s=st([{q:18340,e:[[L,3]]}],W); atk(s); t('Miraidon 20+20x3 (+20 Schwäche)',s.p[1].m[0].d===100,D(s,1));
s=st([{q:980,e:[[L,2]]},{q:7410,e:[[L,1]]}],W); s.p[0].hand=[B(18340)]; E.apply(s,0,[A.BENCH,B(18340),1]); t('Miraidon wechselt ein und nimmt alle Energie',s.p[0].m[0].c===B(18340)&&enT(s.p[0].m[0],L)===3,[s.p[0].m.map(m=>m&&[E.CARDS[m.c].name,en(m)])]);
s=st([{q:13310,e:[[L,3]]}],W); atk(s); t('Magnezone 90 (+20 Schwäche)',s.p[1].m[0].d===110);
s=st([{q:12330,e:[[Da,2]]}],Object.assign([{q:fat}],{hand:[10000040,10000030]})); atk(s); t('Mega Absol wirft Unterstützer ab',s.p[1].hand.length===1&&s.p[1].m[0].d===80,s.p[1].hand.length);
s=st([{q:12390}],W); ab(s,0); t('Trikephalo +2 Finsternis, 30 Schaden',enT(s.p[0].m[0],Da)===2&&s.p[0].m[0].d===30);
s=st([{q:12390,e:[[Da,3]]}],W); atk(s); t('Trikephalo 130, wirft alles ab',s.p[1].m[0].d===130&&en(s.p[0].m[0])===0);
s=st([{q:19290,e:[[P,1]]},{q:19300},{q:19300},{q:23520}],W); atk(s); { const n=s.p[0].m.slice(1).map(en); t('Rocara 2 auf der Bank je 1 Psycho',n.reduce((a,b)=>a+b,0)===2&&Math.max(...n)===1,n); }
s=st([{q:19300,e:[[P,3]]},{q:23520,e:[[P,2]]}],W); atk(s); t('Mega Diancie 40+20x5',s.p[1].m[0].d===140,D(s,1));
for(const n of [0,1,3]){ s=st([{q:11840,e:[[P,2]]},...Array(n).fill({q:12780})],W); atk(s); t('Mega Altaria Bank '+n,s.p[1].m[0].d===40+30*n,D(s,1)); }
s=st([{q:10400,e:[[Wa,2]]},{q:fat},{q:fat}],[{q:fat},{q:fat}]); atk(s); t('Suicune 20x3',s.p[1].m[0].d===60,D(s,1));
s=st([{q:22330,e:[[P,3]]}],W); atk(s); t('Mega Mewtu X 100',s.p[1].m[0].d===100); s=st([{q:22330,e:[[P,3]]}],W); s.stad=B(10001140)+1; atk(s); t('Mega Mewtu X mit Stadion 140',s.p[1].m[0].d===140,D(s,1));
s=st([{q:890}],W); ab(s,0,2); t('Quajutsu 20 auf Bank',s.p[1].m.reduce((a,m)=>a+m.d,0)===20,D(s,1));
s=st([{q:23840,e:[[Wa,4]]}],[{q:22190},{q:fat}]); atk(s,1); t('Lugia ex 200 besiegt Mega Quajutsu, 3 Punkte',s.over===1||s.p[0].pts===3||s.win===0,[s.p[0].pts,s.over,s.win]); t('Lugia wirft alles ab',en(s.p[0].m[0])===0);
s=st([{q:13190,e:[[R,3],[Wa,1]]}],W); atk(s); t('Mega Glurak Y nimmt 50',s.p[0].m[0].d===50,D(s,0));
s=st([{q:11910}],W); atk(s); s.turn++; s.cur=1; t('Klingplim sperrt Items',s.p[1].ni===s.turn,[s.p[1].ni,s.turn]);
s=st([{q:10210,e:[[R,2]]}],[{q:6470}]); atk(s); t('Choreogel gegen ex geschützt',s.p[1].m[0].d===0,D(s,1)); s=st([{q:12390,e:[[Da,3]]}],[{q:6470},{q:fat}]); atk(s); t('Choreogel gegen Nicht-ex besiegt',s.p[0].pts===1,s.p[0].pts);
s=st([{q:20640,e:[[Da,3]]}],W); atk(s,0,2); t('Hoopa ex 30 und 20 auf die Bank',s.p[1].m[0].d===30&&s.p[1].m.slice(1).reduce((a,m)=>a+m.d,0)===20,D(s,1)); s=st([{q:20640,e:[[Da,3]]}],W); atk(s,1); t('Hoopa ex 100, selbst 20',s.p[1].m[0].d===100&&s.p[0].m[0].d===20);
s=st([{q:10210},{q:3910}],W); s.p[0].ec=Da; E.apply(s,0,[A.EN,1]); t('Darkrai ex Anlegen 20',s.p[1].m[0].d===20,D(s,1));
s=st([{q:19390,e:[[Da,2]]}],[{q:10210,e:[[R,2]]}]); atk(s); t('Mega Zobiris 80',s.p[1].m[0].d===80); s.turn++; s.cur=1; E.doAttack(s,1,0); t('Mega Zobiris 40 zurück',s.p[1].m[0].d===120&&s.p[0].m[0].d===60,[D(s,0),D(s,1)]); s.turn+=2; E.doAttack(s,1,0); t('Mega Zobiris später kein Rückschlag',s.p[1].m[0].d===120,[D(s,0),D(s,1)]);
s=st([{q:19330,e:[[P,2]]}],W); atk(s); t('Flatterhaar ohne Wechsel 0',s.p[1].m[0].d===0,D(s,1)); s=st([{q:19330,e:[[P,2]]}],W); s.p[0].m[0].mv=s.turn; atk(s); t('Flatterhaar nach Wechsel 90',s.p[1].m[0].d===90,D(s,1));
s=st([{q:12030,e:[[P,2]],d:40}],[{q:fat,e:[[Wa,3]]}]); ab(s,0); t('Servol heilt 20',s.p[0].m[0].d===20); atk(s); t('Servol 30+30x3',s.p[1].m[0].d===120,D(s,1));
s=st([{q:19220,e:[[L,2]]},{q:12030}],W); s.p[0].m[0].t=B(10000930)+1; s.p[0].m[1].t=B(10000930)+1; atk(s); t('Dedenne ex 40x2 Ausrüstungen',s.p[1].m[0].d===80||s.p[1].m[0].d===100,D(s,1));
s=st([{q:10740}],W); atk(s); t('Fluffeluff 10 und Schlaf',s.p[1].m[0].d===10&&s.p[1].m[0].st!==0,[D(s,1),s.p[1].m[0].st]);
s=st([{q:16440,e:[[Da,3]]}],[{q:22190},{q:fat}]); atk(s); t('Darkrai 40 und Schlaf',s.p[1].m[0].d===40&&s.p[1].m[0].st!==0); E.endTurn(s); t('Darkrai Zugende 20 bei Schlaf',s.p[1].m[0].d===60,D(s,1));
s=st([{q:20510,e:[[L,1]]}],[{q:10210}]); atk(s); t('Meteno +40 bei Fähigkeit',s.p[1].m[0].d===50,D(s,1)); s=st([{q:20510,e:[[L,1]]}],[{q:22190}]); atk(s); t('Meteno 10 ohne Fähigkeit',s.p[1].m[0].d===10,D(s,1));
s=st([{q:3700,e:[[F,1]]}],[{q:890},{q:fat}]); atk(s); t('Rameidon K. o. kostet 50',s.p[0].m[0].d===50&&s.p[0].pts===1,[D(s,0),s.p[0].pts]); s=st([{q:3700,e:[[F,1]]}],[{q:22190}]); atk(s); t('Rameidon ohne K. o. kein Schaden',s.p[0].m[0].d===0&&s.p[1].m[0].d===130);
s=st([{q:1540,e:[[F,1]]}],W); atk(s,0,2); t('Kicklee 30 auf die Bank',s.p[1].m[0].d===0&&s.p[1].m.slice(1).reduce((a,m)=>a+m.d,0)===30,D(s,1));
s=st([{q:17460,e:[[F,2]]},{q:3730}],W); atk(s); t('Mega Lucario 90+20',s.p[1].m[0].d===110,D(s,1)); s=st([{q:17460,e:[[F,3]]},{q:3730},{q:3730}],W); atk(s); t('Mega Lucario 140+40 mit zwei Lucario',s.p[1].m[0].d===180,D(s,1));
s=st([{q:17430}],[{q:10210,e:[[R,2]]}]); atk(s); s.turn++; s.cur=1; E.doAttack(s,1,0); t('Mobai −30',s.p[0].m[0]===null||s.p[1].pts===1||s.p[0].m[0].d===30,[D(s,0),s.p[1].pts]);
s=st([{q:17440,e:[[F,1]]}],[{q:23840}]); atk(s); t('Riolu 40 gegen ex',s.p[1].m[0].d===40,D(s,1));
s=st([{q:10420},{q:10400}],W); atk(s); t('Mantirps gibt 1 Wasser an Basis auf der Bank',enT(s.p[0].m[1],Wa)===1);
s=st([{q:7490,e:[[G,1]]}],W); atk(s,0,1); t('Schabelle 20 und 20',s.p[1].m[0].d===20&&s.p[1].m.reduce((a,m)=>a+m.d,0)===40,D(s,1));
s=st([{q:16710,e:[[G,2]]}],W); atk(s,0,1); t('Reptain 50 auf die Bank',s.p[1].m.slice(1).reduce((a,m)=>a+m.d,0)===50,D(s,1));
s=st([{q:16730,e:[[G,2]]}],W); atk(s); t('Mega Gewaldro 130, Gift',s.p[1].m[0].d===130&&s.p[1].m[0].st!==0,[D(s,1),s.p[1].m[0].st,en(s.p[0].m[0])]); console.log('Mega Gewaldro behält',en(s.p[0].m[0]),'Energie');
s=st([{q:17190,e:[[L,3]]}],W); atk(s); t('Magnezone ex 130 (+20 Schwäche), −1',s.p[1].m[0].d===150&&en(s.p[0].m[0])===2); s=st([{q:22200,e:[[L,3]]}],W); atk(s,1); t('Pikachu ex 130, −2 (Wasser schwach +20?)',s.p[1].m[0].d>=130&&en(s.p[0].m[0])===1,[D(s,1),en(s.p[0].m[0])]);
s=st([{q:22200},{q:22270}],W); ab(s,1); t('Pamomamo gibt aktivem Elektro 1',enT(s.p[0].m[0],L)===1); s=st([{q:23310,e:[[Wa,1]]},{q:23840}],W); atk(s); t('Plinfa ex 40 und 1 Wasser',s.p[1].m[0].d===40&&enT(s.p[0].m[1],Wa)===1,[D(s,1),en(s.p[0].m[1])]);
s=st([{q:20810,e:[[R,2],[L,2]]}],W); atk(s); t('Mega Rayquaza 50x4',s.p[0].pts===1||s.p[1].m[0].d===200,[D(s,1),s.p[0].pts]); s=st([{q:10400},{q:15450}],W); ab(s,1); t('Espinodon gibt aktivem Wasser 1',enT(s.p[0].m[0],Wa)===1);
s=st([{q:15460,e:[[Wa,3]]}],W); atk(s,1,2); t('Baojian 130 auf ein beliebiges',s.p[1].m.reduce((a,m)=>a+m.d,0)===130&&en(s.p[0].m[0])===0,D(s,1));
s=st([{q:22600,e:[[Da,1]]}],W); atk(s); { const x=s.p[1].m[0].st; t('Gengar 50, Gift und Schlaf',s.p[1].m[0].d===50&&(x&(x-1))!==0,x); }
s=st([{q:14930,e:[[L,3]]}],W); atk(s); t('Mega Kangama 80+40',s.p[1].m[0].d===120,D(s,1)); s=st([{q:14930,e:[[L,3]]}],[{q:19290},{q:fat}]); atk(s); t('Mega Kangama nach K. o. 40 auf das nächste',s.p[0].pts===1&&s.p[1].m[0]&&s.p[1].m[0].d===40,[s.p[0].pts,D(s,1)]);
s=st([{q:17710,e:[[Da,1]]},{q:12330},{q:17790},{q:fat}],W); atk(s); t('Zoroark ex 30x2 Finsternis-Bank',s.p[1].m[0].d===60,D(s,1)); s=st([{q:17790,e:[[Da,2]]}],W); atk(s); t('Zarude 40',s.p[1].m[0].d===40,D(s,1));
s=st([{q:11260,e:[[R,1]]}],W); atk(s,0,1); t('Furnifraß 30 Bank',s.p[1].m.slice(1).reduce((a,m)=>a+m.d,0)===30); s=st([{q:23190,e:[[R,2]]}],[{q:22190},{q:23840}]); atk(s,0,1); t('Rutena holt von der Bank und trifft 40',s.p[1].m[0].c===B(23840)&&s.p[1].m[0].d===40,D(s,1));
s=st([{q:22190,e:[[Wa,2]]}],W); atk(s); t('Mega Quajutsu 100, Rückzug gesperrt',s.p[1].m[0].d===100&&s.p[1].m[0].nr===s.turn+1,[D(s,1),s.p[1].m[0].nr,s.turn]);
s=st([{q:7490,e:[[G,1]]}],[{q:8770},{q:fat}]); atk(s,0,1); t('Pottrott ex −20',s.p[1].m[0].d===0,D(s,1)); s=st([{q:13830,e:[[G,2]]}],[{q:22190,e:[[Wa,3]]}]); atk(s); t('Ogerpon 60+60 bei 5 Energien (+20 Schwäche möglich)',s.p[1].m[0].d>=120,D(s,1)); s=st([{q:13830,e:[[G,2]]}],[{q:22190,e:[[Wa,2]]}]); atk(s); t('Ogerpon 60 bei 4 Energien',s.p[1].m[0].d<=80,D(s,1));
s=st([{q:19720,e:[[G,2]]},{q:19710}],[{q:22620}]); atk(s); console.log('Honweisel mit Wadribie auf der Bank:',D(s,1),'Bank danach',s.p[0].m.filter(Boolean).length-1);
s=st([{q:18690,e:[[R,2],[L,1]]}],W); atk(s); t('Keilflamme 100, −2 Energien',s.p[1].m[0].d===100&&en(s.p[0].m[0])===1,[D(s,1),en(s.p[0].m[0])]);
s=st([{q:23200,e:[[R,3]]}],W); atk(s); t('Mega Fennexis 110, zwei Zustände',s.p[1].m[0].d===110&&(s.p[1].m[0].st&(s.p[1].m[0].st-1))!==0,[D(s,1),s.p[1].m[0].st]);
s=st([{q:22680,e:[[M,2],[L,1]]}],W); { let n=0; const y0=st([{q:22680,e:[[M,2],[L,1]]}],[{q:22620}]); E.setSeed(99); for(let z=0;z<20000;z++){ const y=E.clone(y0); E.doAttack(y,0,0); const d=y.p[1].m[0]?y.p[1].m[0].d:240; n+=d===90?1:0; } t('Mega Panzaeron: Hälfte genau 90',Math.abs(n/20000-0.5)<0.015,n/20000); }
s=st([{q:22620,e:[[Da,4]]}],W); { const h=s.p[0].deck.length; atk(s); t('Mega Despotar 180, 2 Karten vom Deck',s.p[1].m[0].d===180&&s.p[0].deck.length===h-2,[D(s,1),h,s.p[0].deck.length]); }
// Energie aus der Energiezone durch Effekte
s=st([{q:13190},{q:21950},{q:21950}],[{q:22620}]); { const y0=st([{q:470,e:[[R,1]]},{q:21950},{q:21950}],[{q:22620}]); E.setSeed(5); const h={}; for(let z=0;z<4000;z++){ const y=E.clone(y0); E.doAttack(y,0,0); const e=en(y.p[0].m[1])+en(y.p[0].m[2]); const d=y.p[1].m[0].d; h[e+'/'+d]=(h[e+'/'+d]||0)+1; } t('Lavados ex + Glurak: 30 je Energie',Object.keys(h).every(k=>{const [e,d]=k.split('/').map(Number);return d===30*e;}),h); }
s=st([{q:980}],[{q:11630},{q:fat}]); ab(s,0); t('Magneton gegen Blitza ex: 20 Schaden',s.p[0].m[0].d===20&&enT(s.p[0].m[0],L)===1,D(s,0));
s=st([{q:12390}],[{q:11630},{q:fat}]); ab(s,0); t('Trikephalo gegen Blitza ex: 30+40',s.p[0].m[0].d===70,D(s,0));
s=st([{q:12390}],[{q:fat},{q:11630}]); ab(s,0); t('Blitza ex auf der Bank wirkt nicht',s.p[0].m[0].d===30,D(s,0));
s=st([{q:19290,e:[[P,1]]},{q:19300},{q:19300}],[{q:11630},{q:fat}]); atk(s); t('Rocara gegen Blitza ex: je 20',D(s,0)==='0,20,20,',D(s,0));
s=st([{q:10400},{q:15450}],[{q:11630},{q:fat}]); ab(s,1); t('Espinodon gegen Blitza ex: aktives nimmt 20',s.p[0].m[0].d===20,D(s,0));
s=st([{q:10400},{q:15450}],[{q:11630},{q:fat}]); s.p[0].ec=Wa; E.apply(s,0,[A.EN,1]); t('Normales Anlegen gegen Blitza ex: 20',s.p[0].m[1].d===20&&enT(s.p[0].m[1],Wa)===1,D(s,0));
s=st([{q:980,d:70}],[{q:11630},{q:fat}]); s.p[0].m[1]=E.mkMon(B(fat),1); ab(s,0); t('Magneton mit 10 KP geht durch Blitza ex k. o.',s.p[1].pts===1,[s.p[1].pts,D(s,0)]);
s=st([{q:4960,d:60},{q:1320}],W); ab(s,1); t('Guardevoir legt an, Cresselia ex heilt 20',s.p[0].m[0].d===40&&enT(s.p[0].m[0],P)===1,[D(s,0)]);
s=st([{q:20790},{q:20780}],[{q:11630},{q:fat}]); s.p[0].ed=E.eOne(Wa); ab(s,1); t('Dragonir aus dem Ablagestapel löst Blitza ex nicht aus',s.p[0].m[0].d===0&&en(s.p[0].m[0])===1,D(s,0));
s=st([{q:7220}],W); s.p[0].ec=G; E.apply(s,0,[A.EN,0]); t('Koalelu schläft beim Anlegen ein',(s.p[0].m[0].st&E.SLP)!==0);
console.log('richtig',res()[0],'falsch',res()[1]);
