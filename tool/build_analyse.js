/* Baut app/analyse.json: Top-5-Kerne nach unterschiedlichem Kern, jeweils Champion + Top 3 Alternativen (2.000 Spiele cfgHi auf 8 Kernen),
   dazu kausale Starter-Daten, Starthand-Boost, Typ-Champions und Limitiertes Neujahrs-Event. */
'use strict';
const { Worker } = require('worker_threads');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..') + '/';
const D = ROOT + 'app/';
const SCRATCH = '/home/philip/.gemini/antigravity/brain/64cfcd10-78ea-4e60-954e-c6c7248577d9/scratch/';

const C = JSON.parse(fs.readFileSync(D + 'cards.json', 'utf8'));
const T = JSON.parse(fs.readFileSync(D + 'texts.json', 'utf8'));
const DK = JSON.parse(fs.readFileSync(D + 'decks.json', 'utf8'));
const PQR = require(D + 'qr.js');
const E = require(D + 'engine.js');
require(D + 'trainers.js')(E);
require(D + 'play.js')(E);
const PC = require(D + 'cards.js');
E.loadCards(PC.toEngine(C, T));

const byQ = new Map(C.map(c => [c.q, c]));
const byN = new Map();
for (const c of C) if (!byN.has(c.n)) byN.set(c.n, c);
const sub = q => (byQ.get(q) && byQ.get(q).u) || null;
const cname = q => (byQ.get(q) && (byQ.get(q).d || byQ.get(q).n)) || String(q);
const findQ = enName => {
  const c = C.find(x => x.n === enName && E.BYQ.get(x.q));
  if (!c) throw new Error('Karte nicht gefunden: ' + enName);
  return c.q;
};

function validDeck(qs, ez) {
  if (!Array.isArray(qs) || qs.length !== 20) return false;
  if (!Array.isArray(ez) || !ez.length || ez.some(t => t < 0 || t > 7)) return false;
  const cnt = new Map();
  let basics = 0;
  for (const q of qs) {
    const c = byQ.get(q), ec = E.BYQ.get(q);
    if (!c || !ec) return false;
    const n = (cnt.get(c.n) || 0) + 1;
    if (n > 2) return false;
    cnt.set(c.n, n);
    if (ec.P && ec.stage === 0) basics++;
  }
  if (basics < 1) return false;
  const hasCandy = (cnt.get('Rare Candy') || 0) > 0;
  for (const q of qs) {
    const c = byQ.get(q);
    if (!c.u && c.s > 0 && c.f) {
      const hasPre = cnt.has(c.f) || cnt.has(c.f.replace(/'/g, '’'));
      if (!hasPre) {
        if (c.s === 2 && hasCandy) {
          const pre = byN.get(c.f) || byN.get(c.f.replace(/'/g, '’'));
          if (pre && pre.f && (cnt.has(pre.f) || cnt.has(pre.f.replace(/'/g, '’')))) continue;
        }
        return false;
      }
    }
  }
  const code = PQR.encodeDeck(qs, ez.map(t => t + 1), sub);
  const dec = PQR.decodeDeck(code);
  const got = dec.pokemon.concat(dec.trainers).sort((a, b) => a - b).join(',');
  const want = qs.slice().sort((a, b) => a - b).join(',');
  if (got !== want) return false;
  if (dec.energy.map(x => x - 1).join(',') !== ez.join(',')) return false;
  return true;
}

const keyOf = qs => [...qs].sort((a, b) => a - b).join(',');

function swapCards(base, swaps) {
  const out = base.slice();
  for (const [fromQ, toQ] of swaps) {
    const i = out.indexOf(fromQ);
    if (i < 0) return null;
    out[i] = toQ;
  }
  return out;
}

function diffStr(qs, base) {
  const c1 = new Map(), c2 = new Map();
  for (const q of base) c1.set(q, (c1.get(q) || 0) + 1);
  for (const q of qs) c2.set(q, (c2.get(q) || 0) + 1);
  const rem = [], add = [];
  for (const [q, n] of c1) if ((c2.get(q) || 0) < n) for (let i = 0; i < n - (c2.get(q) || 0); i++) rem.push('−' + cname(q));
  for (const [q, n] of c2) if ((c1.get(q) || 0) < n) for (let i = 0; i < n - (c1.get(q) || 0); i++) add.push('+' + cname(q));
  return [...rem, ...add].join(' · ');
}

const WORKER_CODE = `
const { parentPort } = require('worker_threads');
const fs = require('fs');
const D = ${JSON.stringify(D)};
const E = require(D + 'engine.js');
require(D + 'trainers.js')(E);
require(D + 'play.js')(E);
const PC = require(D + 'cards.js');
const C = JSON.parse(fs.readFileSync(D + 'cards.json', 'utf8'));
const T = JSON.parse(fs.readFileSync(D + 'texts.json', 'utf8'));
const DK = JSON.parse(fs.readFileSync(D + 'decks.json', 'utf8'));
E.loadCards(PC.toEngine(C, T));
E.LW = E.entpacken(JSON.parse(fs.readFileSync(D + 'weights.json', 'utf8')));
const mk = (qs, ez) => { const c = qs.map(q => E.BYQ.get(q).i); return { cards: c, ez, list: E.mkList(c) }; };
const oppMap = new Map(DK.map(d => [d.id, mk(d.q, d.ez)]));
parentPort.on('message', msg => {
  const { jobId, qs, ez, sched, cfg } = msg;
  const d0 = mk(qs, ez);
  let w = 0, l = 0, t = 0, wF = 0, nF = 0, wS = 0, nS = 0;
  for (const it of sched) {
    E.setSeed(it.seed);
    const s = E.game(d0, oppMap.get(it.oppId), it.first, cfg, cfg);
    const sc = s.win === 0 ? 1 : (s.win === 1 ? 0 : 0.5);
    if (s.win === 0) w++; else if (s.win === 1) l++; else t++;
    if (it.first === 0) { nF++; wF += sc; } else { nS++; wS += sc; }
  }
  parentPort.postMessage({ jobId, w, l, t, wF, nF, wS, nS });
});
`;
const workers = Array.from({ length: 8 }, () => new Worker(WORKER_CODE, { eval: true }));

function evalDeck(qs, ez, sched, cfg) {
  return new Promise(res => {
    const ch = Math.ceil(sched.length / 8);
    let done = 0, W = 0, L = 0, T = 0, WF = 0, NF = 0, WS = 0, NS = 0, act = 0;
    for (let i = 0; i < 8; i++) {
      const sl = sched.slice(i * ch, (i + 1) * ch);
      if (!sl.length) continue;
      act++;
      const w = workers[i];
      const onM = m => {
        if (m.jobId !== i) return;
        w.off('message', onM);
        W += m.w; L += m.l; T += m.t; WF += m.wF; NF += m.nF; WS += m.wS; NS += m.nS;
        if (++done === act) {
          const n = W + L + T;
          const wr = (W + 0.5 * T) / n;
          const se = Math.sqrt(wr * (1 - wr) / n);
          res({
            n,
            wr: +(wr * 100).toFixed(2),
            ci: +(1.96 * se * 100).toFixed(2),
            first: +(WF / NF * 100).toFixed(1),
            sec: +(WS / NS * 100).toFixed(1)
          });
        }
      };
      w.on('message', onM);
      w.postMessage({ jobId: i, qs, ez, sched: sl, cfg });
    }
  });
}

const top20 = [...DK].sort((a, b) => (b.w || 0) - (a.w || 0)).slice(0, 20);
const sumW = top20.reduce((s, d) => s + (d.w || 0), 0);
function buildSchedule(n, seedBase) {
  const sched = [];
  let s = seedBase;
  for (const d of top20) {
    const g = Math.max(2, Math.round((d.w / sumW) * n / 2) * 2);
    for (let i = 0; i < g; i++) { sched.push({ oppId: d.id, first: i & 1, seed: s }); s += 7919; }
  }
  return sched;
}

(async () => {
  const t0 = Date.now();
  const WC = JSON.parse(fs.readFileSync(SCRATCH + 'overnight_worldcup.json', 'utf8'));
  const S1 = JSON.parse(fs.readFileSync(SCRATCH + 'overnight_all_types.json', 'utf8'));
  const S4 = JSON.parse(fs.readFileSync(SCRATCH + 'overnight_limited.json', 'utf8'));
  const DEF = JSON.parse(fs.readFileSync(SCRATCH + 'definitive_top5.json', 'utf8'));
  const FSR = JSON.parse(fs.readFileSync(SCRATCH + 'first_second_results.json', 'utf8'));

  const getDK = id => {
    const d = DK.find(x => x.id === id);
    if (!d) throw new Error('DK missing: ' + id);
    return d.q;
  };
  const getDef = id => {
    const d = DEF.all.find(x => x.id === id);
    if (!d) throw new Error('DEF missing: ' + id);
    return d.qs;
  };

  const Q = {
    sabrina: 10000170, zyrus: 10000320, mars: 10000370, rotekarte: 10000070,
    schutz: 10000610, nachahmerin: 10000990, glueckseis: 10001060,
    feldgeblaese: 10001280, evolith: 10001700, serena: 10001740,
    beulenhelm: 10000300, center: 10000430, kueste: 10001580,
    ballon: 10001430, training: 10001140, misty: 10000120,
    perla: 10000380, silber: 10000780, rainbow: findQ('Rainbow Cave')
  };

  const d5 = id => WC.deep5k.find(x => x.id === id);
  const cSuicune = d5('wasser-tohaido');
  const cHoopa = d5('finsternis-hoopa');
  const cAbsol = d5('finsternis-absol');
  const cMilotic = d5('wasser-milotic');
  const cEntei = d5('feuer-glurak');
  const cVoltenso = d5('elektro-best');
  const elezardOpt = S1.extraVerified.find(x => x.name.includes('Elezard'));

  const SPECS = [
    {
      id: 'suicune-tohaido', rang: 1, name: 'Suicune & Mega Tohaido', ez: [2],
      rolle: '#1 Allrounder & WM-Sieger',
      kurz: 'Hoher Kartenfluss über Suicune ex, Tempo-Beschleunigung mit Mega Tohaido ex und punktgenaue Bank-K.-o. durch Baojian ex.',
      champ: cSuicune,
      cands: [
        { name: 'Suicune & Mega Tohaido (Anti-Tool · Feldgebläse)', fokus: 'Anti-Tool · Feldgebläse', qs: swapCards(cSuicune.qs, [[Q.sabrina, Q.feldgeblaese]]) },
        { name: 'Suicune & Mega Tohaido (Silber + Nachahmerin)', fokus: 'Go-First · Hand-Kontrolle', qs: FSR.goFirstRunnerUp.qs },
        { name: 'Suicune & Mega Tohaido (Glücks-Eis)', fokus: 'Konstanz · Extra-Draw', qs: swapCards(cSuicune.qs, [[Q.zyrus, Q.glueckseis]]) },
        { name: 'Suicune, Baojian, Servol & Mega Tohaido (Pass 1)', fokus: 'Ohne Misty · Mehr Konstanz', qs: getDef('suicune-tohaido-pass1') },
        { name: 'Suicune & Mega Tohaido (Doppel-Misty)', fokus: 'Highroll-Turbo · 2× Misty', qs: swapCards(cSuicune.qs, [[Q.kueste, Q.misty]]) }
      ]
    },
    {
      id: 'hoopa-finsternis', rang: 2, name: 'Hoopa-ex Finsternis', ez: [6],
      rolle: '#1 Going 2nd (69,6 %)',
      kurz: 'Nur Basis-Pokémon für konstante Starts: Hoopa ex teilt vorn und hinten aus, Mega Zobiris ex bzw. Mega Absol ex übernehmen den Finish.',
      champ: cHoopa,
      cands: [
        { name: 'Hoopa, Mega Absol & Servol (Dein QR-Deck)', fokus: 'Anti-Elektro · Hand-Rip', qs: cAbsol.qs, pre: cAbsol },
        { name: '2× Hoopa, Mega Zobiris & 2× Servol', fokus: 'Doppel-Heilung (2× Servol)', qs: getDef('hoopa-zobiris-2servol') },
        { name: '2× Hoopa, Mega Zobiris & Servol (+Evolith)', fokus: 'Tank-Fokus · 2× Evolith', qs: swapCards(cHoopa.qs, [[Q.center, Q.evolith]]) },
        { name: 'Unsterblich-Thorns (Mars + Rote Karte + 2× Nadel)', fokus: 'Max-Tilt · Hand-Störung', qs: getDef('unsterblich-thorns') },
        { name: '2× Hoopa, Mega Zobiris & Servol (+Mars)', fokus: 'Späte Hand-Kontrolle', qs: swapCards(cHoopa.qs, [[Q.schutz, Q.mars]]) }
      ]
    },
    {
      id: 'milotic-lugia', rang: 3, name: 'Milotic, Suicune & Lugia', ez: [2],
      rolle: 'WM-Liga #2 (57,8 %)',
      kurz: 'Stabiler Wasser-Aufbau mit Heilung durch Milotic ex und Silberflügel-Energie-Rückführung für wiederholte 200er-Treffer von Lugia ex.',
      champ: cMilotic,
      cands: [
        { name: 'Milotic, Suicune & Lugia (Turnier-Stock)', fokus: 'Turnier-Basisliste', qs: getDK('milotic-suicune-lugia') },
        { name: 'Milotic, Suicune & Lugia (+Perla)', fokus: 'Extra-Heilung (+40 KP)', qs: swapCards(cMilotic.qs, [[Q.schutz, Q.perla]]) },
        { name: 'Milotic, Suicune & Lugia (+Misty)', fokus: 'Wasser-Ramp-Turbo', qs: swapCards(cMilotic.qs, [[Q.nachahmerin, Q.misty]]) },
        { name: 'Milotic, Suicune & Lugia (+Zyrus)', fokus: 'Bank-Jagd mit Zyrus', qs: swapCards(cMilotic.qs, [[Q.sabrina, Q.zyrus]]) },
        { name: 'Milotic, Suicune & Lugia (+Mars)', fokus: 'Hand-Störung (+Mars)', qs: swapCards(cMilotic.qs, [[Q.kueste, Q.mars]]) }
      ]
    },
    {
      id: 'entei-glurak', rang: 4, name: 'Entei & Glurak', ez: [1],
      rolle: '#1 Going 1st (64,6 %)',
      kurz: 'Entei ex zieht vorn Karten und kauft Zeit, während Glurak über Glutexo-Ramp und Feuer-Anlegen 30 Bonus-Schaden pro Energie erzeugt.',
      champ: cEntei,
      cands: [
        { name: 'Entei & Glurak (2× Evolith + Serenas Wahl)', fokus: 'Such-Konstanz · Serenas Wahl', qs: swapCards(cEntei.qs, [[Q.nachahmerin, Q.serena]]) },
        { name: 'Entei & Glurak (Regenbogenhöhle-Stock)', fokus: 'Turnier-Stock · Regenbogenhöhle', qs: getDK('entei-charizard') },
        { name: 'Entei & Glurak (Regenbogenhöhle + Schutz)', fokus: 'Hybrid · Höhle + Schutz', qs: swapCards(cEntei.qs, [[Q.nachahmerin, Q.rainbow]]) },
        { name: 'Entei & Glurak (+Sabrina)', fokus: 'Früher Bank-Druck', qs: swapCards(cEntei.qs, [[Q.schutz, Q.sabrina]]) },
        { name: 'Mega Glurak Y & Entei (Turnier-Liste)', fokus: '250-Schaden Mega-Finisher', qs: getDK('mega-charizard-y-entei') }
      ]
    },
    {
      id: 'mega-voltenso', rang: 5, name: 'Mega Voltenso Elektro', ez: [3],
      rolle: 'Suicune-Konter (60,8 % H2H)',
      kurz: 'Fluffeluff schläfert ohne Energie ein und kauft den Aufbau für Mega Voltenso ex; Darkrai setzt passiven Schlaf-Druck pro Zugende.',
      champ: cVoltenso,
      cands: [
        { name: 'Mega Voltenso, Darkrai & Fluffeluff (+Beulenhelm)', fokus: 'Gegenschaden · Beulenhelm', qs: swapCards(cVoltenso.qs, [[Q.training, Q.beulenhelm]]) },
        { name: 'Mega Voltenso & Elezard (Top-Riser Opt)', fokus: '61 % Going 1st · Elezard-Citro', qs: elezardOpt.qs, pre: elezardOpt },
        { name: 'Mega Voltenso, Darkrai & Fluffeluff (Feldgebläse+Eis)', fokus: 'Anti-Tool & Extra-Draw', qs: swapCards(cVoltenso.qs, [[Q.nachahmerin, Q.feldgeblaese], [Q.ballon, Q.glueckseis]]) },
        { name: 'Mega Voltenso, Zeraora, Darkrai & Fluffeluff', fokus: 'Zeraora-Energie-Tempo', qs: getDK('mega-voltenso-zeraora-darkrai-fluffeluff') },
        { name: 'Mega Voltenso, Darkrai & Fluffeluff (+Center-Dame)', fokus: 'Extra-Heilung & Status-Clear', qs: swapCards(cVoltenso.qs, [[Q.schutz, Q.center]]) }
      ]
    }
  ];

  const cfgHi = { beam: 6, depth: 9, smp: 2, maxN: 260, ef: 7, nch: 1, mz: 3, ds: 4 };
  const sched2k = buildSchedule(2000, 20261230);
  const kerne = [];

  for (const sp of SPECS) {
    if (!validDeck(sp.champ.qs, sp.ez)) throw new Error('Ungültiger Champion: ' + sp.id);
    const champKey = keyOf(sp.champ.qs);
    const seen = new Set([champKey]);
    const evaled = [];

    console.log(`\n=== KERN #${sp.rang}: ${sp.name} (Champ ${sp.champ.wr}%) ===`);
    for (const c of sp.cands) {
      if (!c.qs || !validDeck(c.qs, sp.ez)) {
        console.log('  [SKIP ungültig]', c.name);
        continue;
      }
      const k = keyOf(c.qs);
      if (seen.has(k)) continue;
      seen.add(k);

      let stats;
      if (c.pre && c.pre.n >= 4000) {
        stats = { n: c.pre.n, wr: c.pre.wr, ci: c.pre.ci95, first: +c.pre.first.toFixed(1), sec: +c.pre.sec.toFixed(1) };
      } else {
        stats = await evalDeck(c.qs, sp.ez, sched2k, cfgHi);
      }
      const diff = diffStr(c.qs, sp.champ.qs);
      console.log(`  ${stats.wr}% (1st ${stats.first}% / 2nd ${stats.sec}%) [${stats.n} Sp.] | ${c.name} | ${diff}`);
      evaled.push({ name: c.name, fokus: c.fokus, diff, q: c.qs, ez: sp.ez, ...stats });
    }

    evaled.sort((a, b) => b.wr - a.wr);
    if (evaled.length < 3) throw new Error('Weniger als 3 Alternativen für ' + sp.id);

    const listen = [
      {
        id: `ana-${sp.id}-0`,
        typ: 'Champion',
        name: sp.champ.name,
        fokus: 'Beste Gesamtliste (5.000 Spiele)',
        diff: '',
        q: sp.champ.qs,
        ez: sp.ez,
        wr: sp.champ.wr,
        ci: sp.champ.ci95,
        first: +sp.champ.first.toFixed(1),
        sec: +sp.champ.sec.toFixed(1),
        n: sp.champ.n
      },
      ...evaled.slice(0, 3).map((x, idx) => ({
        id: `ana-${sp.id}-${idx + 1}`,
        typ: `Alternative ${idx + 1}`,
        ...x
      }))
    ];

    kerne.push({
      id: sp.id,
      rang: sp.rang,
      name: sp.name,
      ez: sp.ez,
      rolle: sp.rolle,
      kurz: sp.kurz,
      starters: (sp.champ.starters || []).map(s => [s.q, s.pct, s.choiceWrFirst ?? s.wrFirst, s.choiceWrSec ?? s.wrSec, s.wr]),
      hand: (sp.champ.handImpact || []).slice(0, 6).map(h => [h.q, h.deltaPct, h.wrWith]),
      listen
    });
  }

  const out = {
    stand: '30. Dezember 2026',
    spiele: 90000,
    duo: {
      a: WC.bestDuo.a,
      b: WC.bestDuo.b,
      wr: WC.bestDuo.wr,
      text: 'Suicune + Mega Tohaido dominiert das Feld; der einzige echte Konter (Mega Voltenso + Darkrai, 60,8 %) wird wiederum von Hoopa + Zobiris/Absol (65,8–69,2 %) geschlagen.'
    },
    kerne,
    typen: S1.champions.map(t => ({
      cat: t.cat, name: t.name, ez: t.ez, q: t.qs,
      wr: t.wr, first: t.first, sec: t.sec, diff: t.diff
    })),
    event: [...S4.top3, ...(S4.extra || [])].map(e => {
      const qs = [];
      // Reconstruct 20-card q array from S4 if qs missing, or decode from QR code!
      const dec = PQR.decodeDeck(e.code);
      qs.push(...dec.pokemon, ...dec.trainers);
      return { name: e.name, ez: e.ez, q: qs, wr: e.wr, first: e.first, sec: e.sec, diff: e.diff };
    })
  };

  // Validate typen & event decks too
  for (const x of [...out.typen, ...out.event]) {
    if (!validDeck(x.q, x.ez)) throw new Error('Ungültiges Bonus-Deck: ' + x.name);
  }

  fs.writeFileSync(D + 'analyse.json', JSON.stringify(out));
  console.log(`\napp/analyse.json geschrieben (${fs.statSync(D + 'analyse.json').size} Bytes) in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  for (const w of workers) w.terminate();
})();
