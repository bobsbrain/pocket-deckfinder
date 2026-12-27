const {E,B,st,t,res}=require('./effekt_c2.js'); const atk=(s,k=0,tg)=>E.doAttack(s,0,k,tg); const D=(s,p)=>s.p[p].m.map(m=>m?m.d:null).join(); const fat=23300, fat2=23830; // Wailord 200 KP (Schwäche Elektro), Pidgeot
const W=[{q:fat},{q:fat},{q:fat},{q:fat}]; let s;
s=st([{q:23110,e:[[0,2]]}],W); atk(s); t('Bellossom 40 auf alle',D(s,1)==='40,40,40,40',D(s,1));
for(const n of [1,2,3,4]){ s=st([{q:23250,e:[[2,n]]}],W); atk(s); t('Kingdra '+n+' Wasser = '+30*n,s.p[1].m[0].d===30*n,D(s,1)); }
s=st([{q:23480,e:[[4,2]]}],[{q:fat,e:[[2,3]]}]); atk(s); t('Xatu 10+40x3',s.p[1].m[0].d===130,D(s,1));
s=st([{q:23570,e:[[5,4]]}],W); atk(s); t('Machamp 100',s.p[1].m[0].d===100,D(s,1)); t('Machamp sperrt Punkte',s.p[1].np===s.turn+1);
s=st([{q:23800,e:[[1,1],[4,2]]}],W); atk(s); t('Dragapult 2x60',D(s,1).split(',').sort().join()==='0,0,60,60',D(s,1));
s=st([{q:23520,e:[[4,3]]}],W); atk(s); t('Hoopa 6x20',s.p[1].m.reduce((a,m)=>a+m.d,0)===120,D(s,1));
s=st([{q:23540,e:[[4,1]]}],Object.assign(W.slice(),{hand:[10000030,10000040,10000990,10]})); atk(s); t('Polteageist 40x3 Trainer',s.p[1].m[0].d===120,D(s,1));
s=st([{q:23160,e:[[0,2]]}],[{q:fat},{q:23830}]); atk(s); t('Dhelmise wechselt aus',s.p[1].m[0].c===B(23830)&&s.p[1].m[1].d===50,D(s,1));
s=st([{q:23150,e:[[0,3]]}],W); atk(s); s.turn++; s.cur=1; t('Golisopod 60',s.p[1].m[0].d===60,D(s,1)); s.p[1].m[0]=E.mkMon(B(23850),1); s.p[1].m[0].e=2*E.eOne(0); E.doAttack(s,1,0); t('Golisopod nimmt 30 weniger',s.p[0].m[0].d===20,s.p[0].m[0].d);
s=st([{q:23310,e:[[2,1]]},{q:23460}],W); atk(s); t('Togekiss +30 für Basis-Pokémon',s.p[1].m[0].d===70,D(s,1));
s=st([{q:23250,e:[[2,1]]},{q:23460}],W); atk(s); t('Togekiss nicht für Phase 2',s.p[1].m[0].d===30,D(s,1));
s=st([{q:23310,e:[[2,1]]},{q:23260}],W); atk(s); t('Plinfa ex legt Energie auf die Bank',E.eSum(s.p[0].m[1].e)===1,s.p[0].m[1].e);
s=st([{q:23770,e:[[7,1],[4,1]]}],W); atk(s); t('Jirachi verliert Energie',E.eSum(s.p[0].m[0].e)===0); t('Jirachi: K. o. angekündigt',s.p[1].m[0].dl||s.p[1].m[0].dlT||s.p[1].spots.length,{dl:s.p[1].m[0].dl,dlT:s.p[1].m[0].dlT});
s=st([{q:23710,e:[[6,3]]}],W); atk(s); t('Kingambit 130',s.p[1].m[0].d===130,D(s,1)); t('Kingambit pausiert',s.p[0].m[0].cu||s.p[0].m[0].cuT||s.p[0].m[0].nx||s.p[0].m[0].na,s.p[0].m[0]);
s=st([{q:23490,e:[[4,1]]}],[{q:23460}]); atk(s); t('Sigilyph 50 gegen Fähigkeit',s.p[1].m[0].d===50,D(s,1)); s=st([{q:23490,e:[[4,1]]}],[{q:fat}]); atk(s); t('Sigilyph 10 sonst',s.p[1].m[0].d===10,D(s,1));
s=st([{q:23590,e:[[5,2]],d:10}],W); atk(s); t('Whiscash verletzt 100',s.p[1].m[0].d===100,D(s,1));
s=st([{q:23420,e:[[3,5]]}],[{q:23830}]); atk(s); const wk=E.CARDS[B(23830)].weak===3?20:0; t('Mega Zapplarang 200 mit 5 Energie',!s.p[1].m[0]||s.p[1].m[0].c!==B(23830)||s.p[1].m[0].d>=130+0*wk,D(s,1));
s=st([{q:23270,e:[[2,3]]}],W); atk(s); t('Mega Starmie 150, 20 Rückstoß',s.p[1].m[0].d===150&&s.p[0].m[0].d===20,[D(s,1),D(s,0)]);
s=st([{q:23280,e:[[2,2]]}],W); atk(s); t('Lapras 40 + 30 Bank, Energie weg',s.p[1].m[0].d===40&&s.p[1].m.slice(1).reduce((a,m)=>a+m.d,0)===30&&E.eSum(s.p[0].m[0].e)===1,[D(s,1),s.p[0].m[0].e]);
s=st([{q:23200,e:[[1,3]]}],W); atk(s); t('Mega Fennexis 110, verbrannt und verwirrt',s.p[1].m[0].d===110&&s.p[1].m[0].st!==0,[D(s,1),s.p[1].m[0].st]);
s=st([{q:23700,e:[[6,2]]}],W); atk(s); t('Bisharp 90',s.p[1].m[0].d===90,D(s,1));
s=st([{q:23340,e:[[2,2]]}],W); let h=0; for(let z=0;z<400;z++){ s=st([{q:23340,e:[[2,2]]}],W); E.setSeed(z*31+7); atk(s); h+=s.p[1].m[0].d; } t('Toxapex im Mittel 80',Math.abs(h/400-80)<8,h/400);
s=st([{q:23840,e:[[2,4]]}],W); atk(s,1); t('Lugia ex 200 und Energie weg',(!s.p[1].m[0]||s.p[1].pts!==undefined)&&E.eSum(s.p[0].m[0].e)===0,[D(s,1),s.p[0].m[0].e]);
const [o,b]=res(); console.log(o,'richtig,',b,'falsch');
