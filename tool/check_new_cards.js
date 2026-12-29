#!/usr/bin/env node
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const APP = path.join(ROOT, 'app');

const E = require(path.join(APP, 'engine.js'));
require(path.join(APP, 'trainers.js'))(E);
const PC = require(path.join(APP, 'cards.js'));
const { WIRKUNG } = require(path.join(ROOT, 'tool', 'gegner.js'));

const cards = JSON.parse(fs.readFileSync(path.join(APP, 'cards.json'), 'utf8'));
const texts = JSON.parse(fs.readFileSync(path.join(APP, 'texts.json'), 'utf8'));
E.loadCards(PC.toEngine(cards, texts));

function parseArgs() {
  const args = process.argv.slice(2);
  let report = null;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--report' && args[i + 1]) report = args[++i];
  }
  return { report };
}

function getNewQsFromGit() {
  try {
    const oldRaw = execFileSync('git', ['-C', ROOT, 'show', 'HEAD:data/db.json'], { encoding: 'utf8', maxBuffer: 20 * 1024 * 1024 });
    const oldQs = new Set(JSON.parse(oldRaw).map(c => c.q));
    const curDb = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'db.json'), 'utf8'));
    return new Set(curDb.filter(c => !oldQs.has(c.q)).map(c => c.q));
  } catch {
    return new Set();
  }
}

const { report } = parseArgs();
const newQs = getNewQsFromGit();
const byName = new Map();
for (const c of E.CARDS) {
  if (!byName.has(c.name)) byName.set(c.name, []);
  byName.get(c.name).push(c);
}

const isNewName = n => (byName.get(n) || []).some(c => newQs.has(c.q));

const missingTrainers = [...new Set(E.missingT)];
const missingWirkung = E.CARDS.filter(c => c.sub && newQs.has(c.q) && !WIRKUNG[c.name]).map(c => c.raw.de || c.name);
const unsupAb = [...E.unsupported.ab.entries()];
const unsupAtk = [...E.unsupported.atk.entries()];

const newTrainers = missingTrainers.filter(isNewName);
const newAb = unsupAb.filter(([, names]) => names.some(isNewName));
const newAtk = unsupAtk.filter(([, names]) => names.some(isNewName));

console.log(`Simulator-Prüfung: ${missingTrainers.length} Trainer ohne Effekt (${newTrainers.length} neu), ${unsupAb.length} Fähigkeiten (${newAb.length} neu), ${unsupAtk.length} Attacken (${newAtk.length} neu)`);

if (report) {
  const lines = [
    '',
    '## Simulator-Prüfung (offene Karteneffekte)',
    '',
    `- **Trainer ohne Effekt in \`app/trainers.js\`:** ${missingTrainers.length} gesamt (${newTrainers.length} neu)`,
    `- **Fähigkeiten ohne Regel in \`app/engine.js\`:** ${unsupAb.length} gesamt (${newAb.length} neu)`,
    `- **Attackentexte ohne Regel in \`app/engine.js\`:** ${unsupAtk.length} gesamt (${newAtk.length} neu)`,
    '',
  ];
  if (newTrainers.length) {
    lines.push('### Neue Trainerkarten ohne Effekt (`app/trainers.js`)');
    for (const n of newTrainers) lines.push(`- [ ] \`${n}\``);
    lines.push('');
  }
  if (missingWirkung.length) {
    lines.push('### Neue Trainerkarten für „Gegner erkennen“ prüfen (`tool/gegner.js` -> `WIRKUNG`)');
    for (const n of [...new Set(missingWirkung)]) lines.push(`- [ ] ${n} (eintragen, falls Gegner-relevant oder defensiv)`);
    lines.push('');
  }
  if (newAb.length) {
    lines.push('### Neue Fähigkeiten ohne Regel (`app/engine.js`)');
    for (const [txt, names] of newAb) lines.push(`- [ ] **${[...new Set(names)].join(', ')}**: \`${txt}\``);
    lines.push('');
  }
  if (newAtk.length) {
    lines.push('### Neue Attackeneffekte ohne Regel (`app/engine.js`)');
    for (const [txt, names] of newAtk) lines.push(`- [ ] **${[...new Set(names)].join(', ')}**: \`${txt}\``);
    lines.push('');
  }
  fs.appendFileSync(report, lines.join('\n') + '\n', 'utf8');
}
