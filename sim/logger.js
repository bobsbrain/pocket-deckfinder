const {E}=require('./lib.js'); const {CARDS,TY,eCnt}=E; const A=E.A; const inv=Object.fromEntries(Object.entries(A).map(([k,v])=>[v,k]));
const LS='GRWLPFDM';
const en=e=>{let r='';for(let t=0;t<8;t++) r+=LS[t].repeat(eCnt(e,t));return r;};
const mon=(s,p,m)=>m?`${CARDS[m.c].name}[${E.maxHP(s,p,m)-m.d}/${E.maxHP(s,p,m)}${m.e?' '+en(m.e):''}${m.t?' +'+CARDS[m.t-1].name:''}${m.st?' st'+m.st:''}]`:'-';
const board=(s,p)=>s.p[p].m.map(m=>mon(s,p,m)).join(' | ');
const nm=c=>c<0?'?':CARDS[c].name;
function desc(s,p,a){ const pl=s.p[p],op=s.p[1-p]; const sl=(q,i)=>i>=0&&i<4&&s.p[q].m[i]?CARDS[s.p[q].m[i].c].name+'@'+i:i; switch(a[0]){ case A.BENCH: return 'Bank '+nm(a[1])+(a[2]?' (Effekt)':''); case A.EVO: return 'Entwickelt '+sl(p,a[2])+' -> '+nm(a[1]); case A.CANDY: return 'Sonderbonbon '+sl(p,a[2])+' -> '+nm(a[1]); case A.EN: return 'Energie '+LS[pl.ec]+' an '+sl(p,a[1]); case A.TOOL: return 'Tool '+nm(a[1])+' an '+sl(p,a[2]); case A.TR: return 'Spielt '+nm(a[1])+(CARDS[a[1]].play.tg?' Ziel '+a[2]:''); case A.STAD: return 'Stadion '+nm(a[1]); case A.AB: return 'Fähigkeit '+sl(p,a[1])+' Ziel '+a[2]; case A.RET: return 'Rückzug -> '+sl(p,a[1]); case A.USE: return 'Nutzt Stadion'; case A.ATK: { const L=E.attackList(s,p,pl.m[0]); return 'ANGRIFF '+L[a[1]].name+' ('+L[a[1]].base+') Ziel '+a[2]; } default: return inv[a[0]]; } }
function show(s,p,a){ if(a===null){ console.log(`\n=== Zug ${s.turn} Spieler ${p} Punkte ${s.p[0].pts}:${s.p[1].pts} Energie ${s.p[p].ec>=0?LS[s.p[p].ec]:'-'} (nächste ${LS[s.p[p].en]})`); for(let q=0;q<2;q++) console.log(`  P${q}: ${board(s,q)}  Hand ${s.p[q].hand.length}${q===p?': '+s.p[q].hand.map(nm).join(', '):''} Deck ${s.p[q].deck.length}`); return; } console.log('   ->',desc(s,p,a)); }
module.exports={show,board,desc};
