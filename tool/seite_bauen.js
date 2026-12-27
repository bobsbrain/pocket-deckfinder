/* Baut aus app/ die öffentliche Seite für GitHub Pages: eigene Schriften und eigener QR-Leser statt fremder Server, Symbol und Offline-Betrieb fürs Handy, Hinweis für Suchmaschinen.
   node seite_bauen.js <Zielordner>   (der Zielordner wird bis auf .git geleert) */
const fs=require('fs'), path=require('path'), krypto=require('crypto'); const WURZEL=path.resolve(__dirname,'..')+'/', APP=WURZEL+'app/', B=__dirname+'/seite/', Z=path.resolve(process.argv[2]||'')+'/';
if(!process.argv[2]||Z===WURZEL||Z===APP) throw new Error('Zielordner fehlt'); fs.mkdirSync(Z,{recursive:true}); if(fs.readdirSync(Z).length&&!fs.existsSync(Z+'.git')&&!fs.existsSync(Z+'manifest.webmanifest')) throw new Error('Der Zielordner enthält fremde Dateien: '+Z);
for(const f of fs.readdirSync(Z)) if(f!=='.git') fs.rmSync(Z+f,{recursive:true});
const ADRESSE='https://bobsbrain.github.io/pocket-deckfinder/', QUELLE='https://github.com/bobsbrain/pocket-deckfinder';
const ersetze=(t,a,b)=>{ const n=t.split(a).length-1; if(n!==1) throw new Error(n+'-mal statt einmal gefunden: '+String(a).slice(0,80)); return t.replace(a,()=>b); };
for(const f of fs.readdirSync(APP)) fs.copyFileSync(APP+f,Z+f);
fs.cpSync(B,Z,{recursive:true});
/* Startseite: Zeilen nur fürs Claude-Artifact raus, Schriften lokal, Angaben für Handy und Suchmaschinen */
let h=fs.readFileSync(APP+'index.html','utf8');
h=ersetze(h,/<link rel="artifact-thumbnail"[^>]*>\n/.exec(h)[0],''); h=ersetze(h,/<meta name="claude:search"[^>]*>\n/.exec(h)[0],'');
h=ersetze(h,/<link rel="preconnect" href="https:\/\/fonts\.googleapis\.com">.*\n<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com[^>]*>\n/.exec(h)[0],'<link rel="stylesheet" href="schrift/schrift.css">\n');
h=ersetze(h,'<title>Pocket Deckfinder</title>\n',`<title>Pocket Deckfinder</title>
<meta name="description" content="Starke Decks für Pokémon-Sammelkartenspiel-Pocket finden, testen und als QR-Code ins Spiel holen.">
<meta name="robots" content="noindex">
<meta property="og:title" content="Pocket Deckfinder"><meta property="og:type" content="website"><meta property="og:url" content="${ADRESSE}">
<meta property="og:description" content="Starke Decks für Pokémon-Sammelkartenspiel-Pocket finden, testen und als QR-Code ins Spiel holen.">
<meta property="og:image" content="${ADRESSE}thumb.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="theme-color" media="(prefers-color-scheme:light)" content="#ffffff"><meta name="theme-color" media="(prefers-color-scheme:dark)" content="#151417">
<link rel="manifest" href="manifest.webmanifest"><link rel="icon" href="symbol-192.png" type="image/png"><link rel="apple-touch-icon" href="symbol-192.png">
`);
h=ersetze(h,'GAME FREAK und DeNA.</small>',`GAME FREAK und DeNA. <a href="${QUELLE}">Quelltext und Lizenzen</a></small>`);
h=ersetze(h,'</body>',`<script>if('serviceWorker' in navigator) addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));</script>\n</body>`); fs.writeFileSync(Z+'index.html',h);
/* QR-Leser vom eigenen Server */
let a=fs.readFileSync(APP+'app.js','utf8'); a=ersetze(a,/const JSQR=\[[^\]]*\];/.exec(a)[0],"const JSQR=['jsQR.js'];"); fs.writeFileSync(Z+'app.js',a);
/* Offline-Betrieb: alle Dateien ablegen; Name enthält eine Prüfsumme, damit neue Fassungen die alte Ablage ersetzen */
const alle=[]; const geh=d=>{ for(const f of fs.readdirSync(Z+d,{withFileTypes:true})){ if(f.name==='.git') continue; const p=d+f.name; if(f.isDirectory()) geh(p+'/'); else if(!/^(sw\.js|thumb\.png|\.nojekyll|README\.md|LIZENZEN\.md)$/.test(p)&&!/\.txt$/.test(p)) alle.push(p); } }; geh('');
alle.sort(); const p=krypto.createHash('sha256'); for(const f of alle){ p.update(f); p.update(fs.readFileSync(Z+f)); } const v=p.digest('hex').slice(0,12);
fs.writeFileSync(Z+'sw.js',ersetze(ersetze(fs.readFileSync(B+'sw.js','utf8'),'__FASSUNG__',v),'__DATEIEN__',JSON.stringify(['./',...alle.filter(f=>f!=='index.html')])));
fs.writeFileSync(Z+'.nojekyll',''); fs.copyFileSync(WURZEL+'LIZENZEN.md',Z+'LIZENZEN.md');
console.log(alle.length,'Dateien,',(alle.reduce((s,f)=>s+fs.statSync(Z+f).size,0)/1e6).toFixed(1),'MB, Fassung',v); const fremd=[...new Set((h+a+fs.readFileSync(Z+'style.css','utf8')).match(/https:\/\/(?:fonts|cdn)[^"' )]*/g)||[])]; if(fremd.length) throw new Error('lädt noch von fremden Servern: '+fremd);
