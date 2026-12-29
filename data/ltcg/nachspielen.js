/* Neue Decks im Gegnerfeld: spielt in vorhandenen Ergebnisdateien von umfeld.js nur die Gegner nach, die dort fehlen, und trägt sie ein. Alles andere bleibt, wie es ist.
   node nachspielen.js zahl <Dateien…>     nur zählen, was fehlt
   node nachspielen.js los <Dateien…>      spielen (W = Prozesse, MAX = höchstens so viele Partien je Gegner, SEED)
   Partien je neuem Gegner = Schnitt der anderen Gegner dieser Liste. KI nach Dateiname: …_b.json ist v5b, alles andere v5d. */
const fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process'); process.chdir(__dirname);
const { FILES } = require('./set_cfg.js');
const [, , was, ...dateien] = process.argv, MAX = +(process.env.MAX || 96), F = JSON.parse(fs.readFileSync(FILES.feld)), KI = { d: ['v5d.json', '{"beam":14,"depth":10,"smp":2,"maxN":1000,"ds":4,"ef":7,"nch":1,"mz":3}'], b: ['v5b.json', '{"beam":8,"depth":10,"smp":2,"maxN":500,"ds":4,"ef":7,"nch":1,"mz":3}'] };
if (!['zahl', 'los'].includes(was) || !dateien.length) { console.log('node nachspielen.js zahl|los <Dateien…>'); process.exit(1); }
const STUFEN = [8, 16, 24, 32, 48, 64, 80, 96, 128, 180], J = new Map(); let summe = 0; const Z = {};
for (const f of dateien) {
  const R = JSON.parse(fs.readFileSync(f)), ki = /_b\.json$/.test(f) ? 'b' : 'd'; let n = 0;
  for (const [key, r] of Object.entries(R)) {
    const alt = Object.values(r.by).map(x => x[1]); if (!alt.length) continue; const soll = Math.min(MAX, alt.sort((a, b) => a - b)[alt.length >> 1]), per = STUFEN.filter(s => s <= soll).pop() || 8, neu = F.filter(g => (r.by[g.k] || [0, 0])[1] < Math.min(per, 8)); if (!neu.length) continue;
    const [c, e] = key.split('|'), id = [f, ki, per, neu.map(g => g.k).join('+')].join('\t'); if (!J.has(id)) J.set(id, { f, ki, per, neu, K: [] }); J.get(id).K.push({ k: r.k, q: c.split(',').map(Number), ez: e.split(',').map(Number) }); n += per * neu.length;
  }
  Z[f] = n; summe += n;
}
console.log(Object.entries(Z).map(([f, n]) => `${f} ${n}`).join(' | ')); console.log(summe, 'Partien in', J.size, 'Läufen'); if (was === 'zahl') process.exit(0);
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'nachspielen-')), t0 = Date.now(); let fertig = 0, i = 0;
for (const { f, ki, per, neu, K } of J.values()) {
  const [a, b, c] = ['kand', 'feld', 'aus'].map(x => path.join(T, `${x}${i}.json`)); fs.writeFileSync(a, JSON.stringify(K)); fs.writeFileSync(b, JSON.stringify(neu)); const [lw, cfg] = KI[ki];
  const r = spawnSync(process.execPath, ['../../sim/umfeld.js', a, b, c, String(per)], { env: { ...process.env, LWF: lw, CFG: cfg, SCHON: '', SEED: String(+(process.env.SEED || 7100) + i) }, encoding: 'utf8' }); if (r.status !== 0) { console.log('Abbruch', f, (r.stderr || r.stdout).slice(-400)); process.exit(1); }
  const N = JSON.parse(fs.readFileSync(c)), R = JSON.parse(fs.readFileSync(f)); let m = 0;
  for (const [key, v] of Object.entries(N)) { const o = R[key]; if (!o) { console.log('Abbruch: Schlüssel fehlt', f, key); process.exit(1); } for (const [g, x] of Object.entries(v.by)) { o.by[g] = [(o.by[g]?.[0] || 0) + x[0], (o.by[g]?.[1] || 0) + x[1]]; m += x[1]; } for (const [z, x] of Object.entries(v.z)) o.z[z] = (o.z[z] || 0) + x; }
  fs.writeFileSync(f + '.tmp', JSON.stringify(R)); fs.renameSync(f + '.tmp', f); fertig += m; i++; console.log(`${f} ${K.length} Listen, ${neu.length} Gegner, je ${per}: ${m} Partien; zusammen ${fertig} von ${summe} in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
}
fs.rmSync(T, { recursive: true }); console.log('NACHSPIELEN FERTIG');
