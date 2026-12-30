/* Wie oft schafft ein Deck einen einzelnen Angriff mit 990 Schaden? LWF=v5b.json node schaden990.js [Partien] [passiv|leicht|turnier]
   Fester Spielplan statt KI: Seedraking (30 je [W]-Energie), Milotic ex lädt sich selbst auf, Aquana (A1a) schiebt alle [W]-Energien nach vorn, „Abgegrenztes Feld“ verdoppelt gegen Pokémon mit [W]-Schwäche. Nötig sind 17 Energien mit, 33 ohne Verdopplung.
   Die Engine zählt nur 15 Energien je Typ und Pokémon. Der Übertrag läuft in das Feld für [L] und wird hier als eine Zahl gelesen (W()), deshalb darf dieses Deck keine [L]-Energie haben und die Aktionen von Aquana und der Angriff laufen über eigene Zeilen.
   Ergebnis am 30. Dezember 2026: Gegner greift nicht an 96 % (Feuer, um Zug 17) und 85 % (andere, um Zug 26); leichte Feuerdecks mit schwacher KI 60 bis 68 %; leichtes Pflanzendeck 19 %; Turnierdecks 0 bis 2 %.
   Das Skript kennt die Zugzeit im Spiel nicht: Aquana verschiebt je Tippen nur eine Energie, 17 auf einmal schafft man kaum (Rückmeldung des Nutzers). Ab 12 Energien Seedraking nach vorn und höchstens 8 Verschiebungen je Zug: 33 bis 41 % gegen leichte Feuerdecks.
   Ohne Verschieben, nur gegen Gegner, die nicht angreifen: Seedraking mit 2 Espinodon (legt direkt an das aktive Pokémon an) 99 % gegen Feuer um Zug 20, gegen leichte Feuerdecks 12 %; Miraidon ex mit Magneton und Pamomamo (holt beim Ausspielen alle Energien auf einmal, 24 nötig, Gegner mit [L]-Schwäche) 92 % gegen Wasser um Zug 18, gegen leichte Wasserdecks 7 bis 21 %. */
const {E}=require('./lib.js'); const A=E.A, C=E.CARDS; const fs=require('fs');
const [,,N0,MODE]=process.argv; const N=+(N0||500); const W=m=>m?(m.e>>>8)&255:0, sub=(m,n)=>{ m.e=(m.e-256*n)|0; }, addW=(m,n)=>{ m.e=(m.e+256*n)|0; };
const ix=q=>E.BYQ.get(q).i; const mk=(q,ez)=>{ const c=q.map(ix); return {cards:c,ez,list:E.mkList(c)}; };
const K={dra:ix(23250),see:[700,8970,10070,23230].map(ix),mon:[710,8980,23240].map(ix),bar:[10410,18960,19150].map(ix),mil:ix(19160),evo:[2060,12660,19510,18710].map(ix),aqu:ix(2330),man:ix(3310),bf:ix(10001360),mis:ix(10000120),prof:ix(10000040),ball:ix(10000030),was:ix(10001470),leaf:ix(10000230),jul:ix(10001390),kom:ix(10000280),url:ix(10001110),ser:ix(10001740)};
const name=i=>C[i].name; const isW=m=>C[m.c].ty===2;
function meinZug(s,p,st){ const pl=s.p[p], op=s.p[1-p]; const hat=c=>pl.hand.includes(c), do_=a=>{ E.apply(s,p,a); }; const li=L=>c=>L.includes(c);
  const fam=m=>!m?-1:(K.see.includes(m.c)||K.mon.includes(m.c)||m.c===K.dra)?0:(K.bar.includes(m.c)||m.c===K.mil)?1:(K.evo.includes(m.c)||m.c===K.aqu)?2:3; const cnt=f=>pl.m.filter(m=>m&&fam(m)===f).length; const frei=()=>pl.m.findIndex((m,i)=>i&&!m);
  for(let g=0;g<30;g++){ if(s.over) return; let d=0;
    const A1=E.acts(s,p,1); const nimm=f=>{ const a=A1.find(f); if(a){ do_(a); d=1; } return !!a; };
    if(nimm(a=>a[0]===A.TR&&a[1]===K.ball)) continue;
    /* Bank: je eine Linie Seedraking und Evoli, dazu bis zu zwei Barschwa */
    if(frei()>0){ const soll=[[0,1],[2,1],[1,st.nm],[3,st.man?1:0]]; let b=-1; for(const [f,n] of soll){ if(cnt(f)>=n) continue; const c=pl.hand.find(c=>c>=0&&C[c].P&&C[c].stage===0&&fam({c})===f); if(c!==undefined){ b=c; break; } }
      if(b<0&&pl.m.filter(Boolean).length<2){ const c=pl.hand.find(c=>c>=0&&C[c].P&&C[c].stage===0); if(c!==undefined) b=c; } if(b>=0){ do_([A.BENCH,b]); continue; } }
    if(nimm(a=>a[0]===A.CANDY||a[0]===A.EVO)) continue;
    if(nimm(a=>a[0]===A.AB&&C[pl.m[a[1]].c].name.startsWith('Milotic'))) continue;
    if(nimm(a=>a[0]===A.TR&&a[1]===K.kom)) continue;
    if(pl.sup!==s.turn){ const fertig=pl.m.some(m=>m&&m.c===K.dra)&&pl.m.some(m=>m&&m.c===K.aqu); if(!fertig&&(nimm(a=>a[0]===A.TR&&a[1]===K.was)||nimm(a=>a[0]===A.TR&&a[1]===K.prof)||nimm(a=>a[0]===A.TR&&a[1]===K.jul)||nimm(a=>a[0]===A.TR&&a[1]===K.ser))) continue;
      if(hat(K.mis)&&pl.m.some(m=>m&&isW(m))){ let i=pl.m.findIndex((m,i)=>i&&m&&isW(m)); if(i<0) i=0; do_([A.TR,K.mis,i]); continue; } if(nimm(a=>a[0]===A.TR&&(a[1]===K.prof||a[1]===K.was||a[1]===K.ser))) continue; }
    if(pl.ec>=0&&s.turn>1){ let i=pl.m.findIndex((m,i)=>i&&m&&fam(m)===1); if(i<0) i=pl.m.findIndex((m,i)=>i&&m&&fam(m)===0); if(st.man&&pl.m[0].c===K.man&&!W(pl.m[0])) i=0; { const ac=pl.m[0], need=C[ac.c].ret-W(ac); if(ac.c!==K.dra&&!(st.man&&ac.c===K.man)&&need>0&&(pl.m.some(m=>m&&m.c===K.dra)||pl.m.some(m=>m&&K.mon.includes(m.c))||s.turn>=8)) i=0; } if(i<0) i=pl.m.findIndex((m,i)=>i&&m); if(i<0) i=0; do_([A.EN,i]); continue; }
    if(!d) break; }
  if(s.over) return;
  /* Angriff planen */
  const di=pl.m.findIndex(m=>m&&m.c===K.dra), aq=pl.m.some(m=>m&&m.c===K.aqu), act=pl.m[0], x=op.m[0]; const leaf=pl.sup!==s.turn&&hat(K.leaf);
  if(di>=0&&x&&!(act.st&12)){ let ko=0; if(di>0) ko=Math.max(0,C[act.c].ret-(leaf?2:0)); const da=pl.m[di]; const kannR=di===0||(ko<=W(act)+(0)); if(kannR){
      let ges=W(da); if(aq) ges=pl.m.reduce((a,m)=>a+(m&&isW(m)?W(m):0),0)-(di>0&&isW(act)?ko:0); const weak=C[x.c].weak===2; const feldOk=weak&&((s.stad&&C[s.stad-1].name===C[K.bf].name)||(hat(K.bf)&&pl.sta!==s.turn));
      let dm=30*ges; const roh=dm; dm=weak?(feldOk?dm*2:dm+20):dm; st.max=Math.max(st.max,dm); st.e=Math.max(st.e,ges);
      const kp=E.maxHP?E.maxHP(s,1-p,x)-x.d:C[x.c].hp-x.d; const pk=C[x.c].pts||1; const bank=op.m.filter(Boolean).length>1; let ziel=0;
      if(dm>=990) ziel=ges; else if(st.kampf&&roh>0&&ges>0){ const n=Math.max(1,Math.ceil(((weak?kp-20:kp))/30)); if(n<=ges&&bank&&pl.pts+pk<3) ziel=n; }
      if(ziel){ if(di>0){ if(leaf&&C[act.c].ret) E.apply(s,p,[A.TR,K.leaf]); sub(act,ko); pl.m[0]=da; pl.m[di]=act; act.st=0; pl.rt=s.turn; }
        if(dm>=990){ st.ok=s.turn; return; }
        let f=ziel-W(da); for(const m of pl.m) if(f>0&&m&&m!==da&&isW(m)){ const k=Math.min(f,W(m)); sub(m,k); addW(da,k); f-=k; }
        x.d+=weak?30*W(da)+20:30*W(da); s.done=1; E.checkKO(s,null,p); if(s.over) return; E.endTurn(s); return; } } }
  if(st.man&&act.c===K.man&&W(act)&&s.turn>1){ const B=[1,2,3].filter(i=>pl.m[i]).slice(0,2); for(const i of B) addW(pl.m[i],1); }
  E.endTurn(s); }
const F=JSON.parse(fs.readFileSync(__dirname+'/../data/ltcg/feld_c2.json')); const schwach={beam:1,depth:2,smp:1,maxN:8,ef:7,nch:1}, stark={beam:4,depth:8,smp:1,maxN:120,ef:7,nch:1,mz:3};
const START=[{"k":"leichtes Feuerdeck A","q":[390,390,400,400,420,420,430,430,440,440,370,370,10000040,10000040,10000030,10000030,10000010,10000010,10000020,10000020],"ez":[1]},{"k":"leichtes Feuerdeck B","q":[330,330,340,340,350,350,370,370,380,380,440,440,10000040,10000040,10000030,10000030,10000010,10000010,10000020,10000020],"ez":[1]},{"k":"leichtes Pflanzendeck","q":[10,10,20,20,30,30,260,260,240,240,250,250,10000040,10000040,10000030,10000030,10000010,10000010,10000020,10000020],"ez":[0]}]; const GEG=MODE==='passiv'?[{k:'greift nicht an, Feuer',q:START[0].q,ez:[1],cfg:null},{k:'greift nicht an, andere',q:F[0].q,ez:F[0].ez,cfg:null}]:MODE==='leicht'?START.map(x=>({...x,cfg:schwach})):F.filter(f=>['Charizard + Entei ex','Entei ex + Mega Charizard Y ex','Magnezone + Miraidon ex','Hydreigon + Mega Absol ex','Blastoise + Suicune ex'].includes(f.k)).map(f=>({...f,cfg:stark}));
for(const v of [{"k":"Seedraking 990","q":[8970,8970,23250,23250,19150,19150,19160,19160,19510,2330,10001470,10001470,10000480,10000480,10000040,10000040,10000030,10000030,10000230,10001360]}]){ if(v.q.length!==20) throw new Error(v.k+' '+v.q.length); const D=mk(v.q,[2]); const out=[]; for(const g of GEG){ const G=mk(g.q,g.ez); E.setSeed(4711); let ok=0,win=0,t=0,mx=[]; for(let i=0;i<N;i++){ const s=E.newGame(D,G,i&1,stark,g.cfg||stark); const st={max:0,e:0,ok:0,nm:v.nm||2,man:v.man||0,kampf:g.cfg?1:0}; let z=0; while(!s.over&&!st.ok&&z++<40){ if(s.cur===0) meinZug(s,0,st); else if(g.cfg) E.playTurn(s,1,g.cfg); else E.endTurn(s); } if(st.ok){ ok++; t+=st.ok; } mx.push(st.max); } mx.sort((a,b)=>a-b); out.push(`${g.k}: ${(100*ok/N).toFixed(0)} % (Zug ${ok?(t/ok).toFixed(0):'-'}, Median max. ${mx[N>>1]})`); } console.log(v.k,'\n   '+out.join('\n   ')); }
