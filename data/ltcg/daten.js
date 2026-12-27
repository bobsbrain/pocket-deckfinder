// Liest alle geladenen Turniere: Listen mit Bilanz und einzelne Partien
const WURZEL=require('path').resolve(__dirname,'../..')+'/';
const fs=require('fs'); const D=__dirname+'/'; const C=JSON.parse(fs.readFileSync(WURZEL+'app/cards.json'));
const ID=new Map(); for(const c of C) for(const p of c.p){ const m=p.match(/^(.*)-(\d+)-\w+$/); if(m) ID.set(m[1].replace('PROMO-','P-')+'|'+(+m[2]),c.q); } const BY=new Map(C.map(c=>[c.q,c]));
const ALT=[['B4b','2026-09-30'],['B4a','2026-08-27'],['B4','2026-07-30'],['B3b','2026-06-30'],['B3a','2026-05-28'],['B3','2026-04-28']];
const per=d=>d>='2026-12-16'?'C2':d>='2026-10-29'?'C1':(ALT.find(x=>d.slice(0,10)>=x[1])||['alt'])[0];
function lade(){ const T=JSON.parse(fs.readFileSync(D+'tournaments.json')); const L=[],M=[],miss=new Map(); let nt=0;
 for(const t of T){ const pr=process.env.ALT?'_alt/'+per(t.date)+'_':'/'; const f=D+'st'+pr+t.id+'.json', g=D+'pa'+pr+t.id+'.json'; const hg=fs.existsSync(g); if(!fs.existsSync(f)||(!hg&&!process.env.ALT)) continue; nt++; const st=JSON.parse(fs.readFileSync(f)), ix=new Map();
  for(const p of st){ let q=null; if(p.decklist&&p.decklist.pokemon){ q=[]; for(const c of [...p.decklist.pokemon,...(p.decklist.trainer||[])]){ const k=c.set+'|'+(+c.number), x=ID.get(k); if(x===undefined){ miss.set(k+' '+c.name,(miss.get(k+' '+c.name)||0)+1); q=null; break; } for(let i=0;i<c.count;i++) q.push(x); } }
   const r=p.record||{}; ix.set(p.player,L.length); L.push({t:t.id,s:per(t.date),d:t.date.slice(0,10),np:t.players,pl:p.placing,name:p.player,w:r.wins||0,l:r.losses||0,e:r.ties||0,deck:p.deck?.id||null,dn:p.deck?.name||null,q:q&&q.length===20?q.sort((a,b)=>a-b):null,en:p.decklist?.energy||null}); }
  for(const m of hg?JSON.parse(fs.readFileSync(g)):[]){ if(!m.player1||!m.player2) continue; const a=ix.get(m.player1), b=ix.get(m.player2); if(a===undefined||b===undefined) continue; const w=m.winner; if(w===m.player1) M.push([a,b,1]); else if(w===m.player2) M.push([a,b,0]); else if(w===0||w==='0') M.push([a,b,0.5]); } }
 return {L,M,nt,miss}; }
module.exports={lade,BY,ID,C,per};
if(require.main===module){ const {L,M,nt,miss}=lade(); console.log(nt,'Turniere',L.length,'Listen, davon mit Karten',L.filter(x=>x.q).length,'Partien',M.length,'unbekannte Karten',[...miss].slice(0,10));
 const s=process.argv[2]||'C2'; const A=new Map(); for(const x of L) if(x.s===s&&x.deck){ let a=A.get(x.deck); if(!a) A.set(x.deck,a={n:x.dn,k:0,w:0,l:0,e:0,top:0}); a.k++; a.w+=x.w; a.l+=x.l; a.e+=x.e; if(x.pl<=8) a.top++; } const tot=[...A.values()].reduce((a,b)=>a+b.k,0);
 for(const [k,a] of [...A].sort((x,y)=>y[1].k-x[1].k).slice(0,+process.argv[3]||45)){ const g=a.w+a.l+a.e; console.log(String(a.k).padStart(4),(100*a.k/tot).toFixed(1).padStart(5)+'%',(100*a.w/g).toFixed(1).padStart(5),`${a.w}-${a.l}-${a.e}`.padEnd(12),'Top8',a.top,a.n,'  ['+k+']'); } }
