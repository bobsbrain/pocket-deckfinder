/* „Gegner erkennen“: packt alle Turnierlisten des aktuellen Sets kompakt nach app/gegner.json. Aufruf aus build_v2.js oder allein: node gegner.js
   {n: Listen, von, bis, t: [wie oft die erste Vermutung nach einem und nach zwei gesehenen Pokémon stimmt], d: [[Deckname, Kennung im Tool oder 0, Energie], …], k: [Kartennummer, …], w: [[Stelle in k, Gruppe, Wirkung], …], l: [[wie oft, Stelle in d, Karten …], …]}
   Eine Karte in l ist 2 × Stelle in k, plus 1, wenn sie zweimal im Deck steckt. Gleiche Listen sind zusammengefasst. */
const WURZEL=require('path').resolve(__dirname,'..')+'/', fs=require('fs'); const J=f=>JSON.parse(fs.readFileSync(WURZEL+f));
/* Trainerkarten, die den Gegner direkt treffen oder einen K.o. verhindern: [Gruppe, Wirkung]. Geprüft gegen den deutschen Kartentext, aus Sicht dessen, der dagegen spielt.
   Gruppen: 0 tauscht vorn aus, 1 mehr Schaden, 2 stört dich, 3 hält mehr aus */
const WIRKUNG={
'Cyrus':[0,'holt ein beschädigtes Pokémon von deiner Bank nach vorn'],
'Sabrina':[0,'schickt dein aktives Pokémon auf die Bank, du wählst das neue'],
'Blue’s Provocation':[0,'holt ein beliebiges Pokémon von deiner Bank nach vorn, braucht Bisaflor, Glurak, Turtok oder Tauboss im Spiel'],
'Repel':[0,'schickt dein aktives Basis-Pokémon auf die Bank, du wählst das neue'],
'Red':[1,'+20 gegen dein aktives Pokémon-ex'],
'Giovanni':[1,'+10 gegen dein aktives Pokémon'],
'Korrina':[1,'+30 von Kampf-Pokémon gegen dein aktives Pokémon-ex'],
'Arena of Antiquity':[1,'+20 von Kampf-Pokémon gegen aktive Pokémon-ex, gilt für beide'],
'Training Area':[1,'+10 von Phase-1-Pokémon gegen das aktive Pokémon, gilt für beide'],
'Deceptive Needle':[1,'10 am Ende seines Zuges, wenn vorn ein Finsternis-Pokémon damit steht'],
'Rocky Helmet':[1,'20 für dein Pokémon, wenn es den Träger angreift'],
'Poison Barb':[1,'vergiftet dein Pokémon, wenn es den Träger angreift'],
'Giant Bomb':[1,'80 für dein Pokémon, wenn es dem Träger im nächsten Zug 120 oder mehr zufügt'],
'Light Ball':[1,'+30 von Pikachu ex'],
'Clemont’s Backpack':[1,'+20 von Magneton und Elezard, auch auf der Bank'],
'Lorelei':[1,'+30 von Jugong, Austos und Lapras'],
'Cynthia':[1,'+50 von Knakrack und Togekiss'],
'Nemona':[1,'+80 von Pamomamo gegen dein aktives Pokémon-ex'],
'Grimsley':[1,'bei Kopf +100 von Kleoparda und Caesurio'],
'Future Booster Energy Capsule':[1,'+20 von einem Zukunfts-Pokémon'],
'Mars':[2,'du mischst deine Hand ins Deck und ziehst nur eine Karte je Punkt, der dir zum Sieg fehlt'],
'Red Card':[2,'du mischst deine Hand ins Deck und ziehst 3 Karten'],
'Field Blower':[2,'entfernt eine Ausrüstung oder das Stadion'],
'Guzma':[2,'entfernt alle deine Ausrüstungen'],
'Team Rocket’s Goo-zooka':[2,'Rückzug kostet dich im nächsten Zug eine Energie mehr'],
'Team Rocket’s Thieving Machine':[2,'nimmt sich eine Itemkarte aus deinem Ablagestapel'],
'Eviolite':[3,'Basis-Pokémon nimmt 20 weniger'],
'Giant Cape':[3,'+20 KP'],
'Elegant Cape':[3,'+30 KP für ein Phase-1-Pokémon'],
'Leaf Cape':[3,'+30 KP für ein Pflanzen-Pokémon'],
'Heavy Helmet':[3,'20 weniger bei Rückzugskosten ab 3'],
'Steel Apron':[3,'Metall-Pokémon nimmt 10 weniger und bleibt frei von Zuständen'],
'Metal Core Barrier':[3,'Metall-Pokémon nimmt im nächsten Zug 50 weniger'],
'Ancient Booster Energy Capsule':[3,'+40 KP für ein Urzeit-Pokémon'],
'Protective Poncho':[3,'der Träger nimmt auf der Bank keinen Schaden'],
'Clear Veil':[3,'Zusatzeffekte deiner Attacken wirken nicht auf den Träger'],
'Rescue Scarf':[3,'der Träger kommt nach einem K.o. auf die Hand zurück'],
'Lucky Egg':[3,'nach einem K.o. des Trägers zieht er, bis er 5 Karten auf der Hand hat'],
'Electrical Cord':[3,'nach einem K.o. wandern zwei Elektro-Energien auf die Bank'],
'Lucky Ice Pop':[3,'heilt 20 vorn, bei Kopf kommt es auf die Hand zurück'],
'Pokémon Center Lady':[3,'heilt 30 und alle Zustände'],
'Soothing Shore':[3,'heilt jeden Zug 20 bei Pokémon mit Wasser-Energie, gilt für beide'],
'Lillie':[3,'heilt 60 bei einem Phase-2-Pokémon'],
'Irida':[3,'heilt 40 bei jedem Pokémon mit Wasser-Energie'],
'Erika':[3,'heilt 50 bei einem Pflanzen-Pokémon'],
'Super Potion':[3,'heilt 40, dafür geht eine Energie verloren'],
'Potion':[3,'heilt 20'],
'Big Malasada':[3,'heilt 10 vorn und einen Zustand'],
'Sweet Honey':[3,'heilt 20 je Kopf'],
'Starting Plains':[3,'+20 KP für alle Basis-Pokémon, gilt für beide'],
'Sunken Temple':[3,'kein Schaden auf der Bank durch Attacken und Fähigkeiten, gilt für beide'],
'Young Expeditioner':[3,'Basis-Pokémon nehmen im nächsten Zug 20 weniger'],
'Ilima':[3,'holt ein beschädigtes farbloses Pokémon auf die Hand zurück'],
'Professor Turo':[3,'mischt ein Zukunfts-Pokémon ins Deck, bevor du es besiegst'],
};
const {SET}=require('../data/ltcg/set_cfg.js');
function bauen(D){ const C=J('app/cards.json'), KC=new Map(C.map(c=>[c.q,c])), DE=new Map(C.map(c=>[c.n,c.d||c.n])), TY=new Map(C.filter(c=>!c.u).map(c=>[c.n,c.t])); const T=require('./texte2.js');
  const L=J('data/ltcg/alle.json').L.filter(l=>l[0]===SET&&l[1]&&l[3]&&l[3].length===20&&l[3].every(q=>KC.has(q)));
  const zq=new Map(), za=new Map(); for(const l of L) for(const q of l[3]){ const n=KC.get(q).n; zq.set(q,(zq.get(q)||0)+1); za.set(n,(za.get(n)||0)+1); }
  const N=[...za.keys()].sort((a,b)=>za.get(b)-za.get(a)), ix=new Map(N.map((n,i)=>[n,i])), k=N.map(n=>[...zq.keys()].filter(q=>KC.get(q).n===n).sort((a,b)=>zq.get(b)-zq.get(a))[0]);
  const zd=new Map(); for(const l of L) zd.set(l[1],(zd.get(l[1])||0)+1); const A=[...zd.keys()].sort((a,b)=>zd.get(b)-zd.get(a));
  const d=A.map(a=>{ const t=T[a], x=t&&D.find(y=>y.id===t.id); if(x) return [x.name,x.id,x.ez[0]]; const ez={}; for(const l of L) if(l[1]===a&&l[10]) for(const e of l[10]) ez[e]=(ez[e]||0)+1; const e=Object.keys(ez).sort((p,q)=>ez[q]-ez[p])[0], n=a.split(' + '); const kurz=n.map(m=>(DE.get(m)||m).replace(/ ex$/,'')); return [(new Set(kurz).size===n.length?kurz:n.map(m=>DE.get(m)||m)).join(' und '),0,e!==undefined?+e:Math.min(8,TY.get(n[0])??8)]; });
  const u=new Map(); for(const l of L){ const z=new Map(); for(const q of l[3]){ const i=ix.get(KC.get(q).n); z.set(i,(z.get(i)||0)+1); } const r=[A.indexOf(l[1]),...[...z].map(([i,m])=>2*i+(m>1?1:0)).sort((a,b)=>a-b)], s=r.join(); const o=u.get(s); if(o) o[0]++; else u.set(s,[1,...r]); }
  const w=Object.entries(WIRKUNG).filter(([n])=>ix.has(n)).map(([n,[g,t]])=>[ix.get(n),g,t]), tage=L.map(l=>l[4]).sort(); const l=[...u.values()].sort((a,b)=>b[0]-a[0]);
  /* Trefferquote: Für jede Liste ein, dann zwei ihrer Pokémon aufdecken (Basis-Pokémon zuerst, zufällig nach Stückzahl) und aus den Listen aller anderen Spieler raten */
  const mon=L.map(l=>new Set(l[3].filter(q=>!KC.get(q).u).map(q=>KC.get(q).n))), wo=new Map(); mon.forEach((m,i)=>m.forEach(n=>{ let x=wo.get(n); if(!x) wo.set(n,x=[]); x.push(i); })); let sd=7; const r=n=>{ sd=(Math.imul(sd,1103515245)+12345)&0x7fffffff; return (sd>>8)%n; }, tr=[0,0];
  L.forEach((l,i)=>{ const b=l[3].filter(q=>{ const c=KC.get(q); return !c.u&&c.s===0; }).map(q=>KC.get(q).n), o=[]; while(b.length){ const n=b.splice(r(b.length),1)[0]; if(!o.includes(n)) o.push(n); } const x=[...mon[i]].filter(n=>!o.includes(n)); while(x.length) o.push(x.splice(r(x.length),1)[0]); for(let k=0;k<2;k++){ const z=new Map(); for(const j of wo.get(o[0])) if(L[j][2]!==l[2]&&(!k||!o[1]||mon[j].has(o[1]))) z.set(L[j][1],(z.get(L[j][1])||0)+1); let a=null; for(const [d,n] of z) if(!a||n>z.get(a)) a=d; tr[k]+=+(a===l[1]); } });
  const o={n:L.length,von:tage[0],bis:tage[tage.length-1],t:tr.map(x=>+(x/L.length).toFixed(2)),d,k,w}; fs.writeFileSync(WURZEL+'app/gegner.json',JSON.stringify(o).slice(0,-1)+',"l":[\n'+l.map(x=>JSON.stringify(x)).join(',\n')+'\n]}\n');
  const fehlt=N.filter(n=>{ const c=C.find(x=>x.n===n); return c.u&&!WIRKUNG[n]&&za.get(n)>=10; }); console.log('Gegner erkennen:',L.length,'Listen,',l.length,'verschiedene,',d.length,'Decks,',k.length,'Karten, erste Vermutung richtig nach einem und zwei Pokémon:',o.t.join(' und ')); return {fehlt:fehlt.map(n=>DE.get(n))}; }
module.exports={bauen,WIRKUNG};
if(require.main===module) console.log('Trainerkarten ohne Eintrag:',bauen(J('app/decks.json')).fehlt.join(', '));
