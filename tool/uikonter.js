// Konter-Liste: für jedes Deck des Feldes vier Einträge, absteigend, Werte wie in decks.json; Tipp auf Gegner und Konter öffnet das Deck
const WURZEL=require('path').resolve(__dirname,'..')+'/';
const {chromium}=require('playwright');const fs=require('fs');const D=JSON.parse(fs.readFileSync(WURZEL+'app/decks.json')),F=D.filter(d=>d.w!==undefined);
(async()=>{ const b=await chromium.launch(); const p=await (await b.newContext({viewport:{width:390,height:844}})).newPage(); const er=[]; p.on('pageerror',e=>er.push('FEHLER '+e.message));
 await p.goto('http://localhost:8123/index.html#decks'); await p.waitForSelector('[data-act=pick]'); let ok=0, min=9; const out=[];
 for(const d of D){ await p.evaluate(i=>document.querySelector(`.row[data-id="${i}"]`).click(),d.id); await p.waitForTimeout(20);
  const r=await p.evaluate(()=>{ const h=[...document.querySelectorAll('h2')].find(x=>x.textContent==='Die besten Konter'); return h?[...h.parentElement.querySelectorAll('.row')].map(x=>[x.dataset.id,x.querySelector('.pc').textContent]):null; });
  const i=F.indexOf(d); if(i<0){ if(r) er.push('Konter bei Deck außerhalb des Feldes '+d.id); else ok++; continue; }
  const e=D.filter(x=>x!==d&&x.group!=='liste'&&x.pe>=0.5&&x.by&&x.by[i]>0.5).sort((x,y)=>y.by[i]-x.by[i]).slice(0,4).map(x=>[x.id,Math.round(100*x.by[i])+'\u00a0%']);
  if(JSON.stringify(e)!==JSON.stringify(r||[])) er.push(d.id+' '+JSON.stringify(r)+' statt '+JSON.stringify(e)); else ok++; min=Math.min(min,e.length); if(d.group==='top') out.push(d.name+': '+e.map(x=>D.find(y=>y.id===x[0]).name+' '+x[1]).join(', ')); }
 await p.evaluate(i=>document.querySelector(`.row[data-id="${i}"]`).click(),F[0].id); await p.waitForTimeout(50); const z=await p.evaluate(()=>{ const m=document.querySelector('button.mu'); const n=m.querySelector('span').textContent; m.click(); return [n,document.querySelector('h1').textContent]; }); if(z[0]!==z[1]) er.push('Gegner öffnet falsches Deck '+z);
 console.log(out.join('\n')); console.log(ok+'/'+D.length+' Decks richtig, mindestens '+min+' Konter je Meta-Deck'+(er.length?' | '+er.join(' | '):'')); await b.close(); process.exit(er.length?1:0); })();
