/* Live-Kampfberater für das Handy-Overlay (läuft im Browser/WebView und in Node.js):
   - matchGermanCard / extractCardsFromOcrLines: unscharfe deutsche Kartenerkennung aus OCR
   - inferOpponent: Gegner-Deck und erwartete Gefahren aus gegner.json ableiten
   - advise: aus dem aktuellen Spielstand + deinem Deck die beste nächste Karte/Zugfolge berechnen */
(function (root) {
  'use strict';

  const TDE = ['Pflanze', 'Feuer', 'Wasser', 'Elektro', 'Psycho', 'Kampf', 'Finsternis', 'Metall', 'Farblos', 'Drache'];
  const NOISE = new Set(['kp', 'hp', 'zug', 'angriff', 'schwaeche', 'schwache', 'rueckzug', 'ruckzug', 'faehigkeit', 'fahigkeit', 'basis', 'phase', 'entwickelt', 'aus', 'item', 'unterstuetzer', 'unterstutzer', 'ausruestung', 'ausrustung', 'stadion', 'punkte', 'bank', 'aktiv', 'trainer']);

  let E = null;
  let PC = null;
  let RAW_CARDS = [];
  let BYQ = new Map();
  let BY_NAME = new Map();
  let IDX_CARDS = [];
  let GEG = null;
  let DECKS = [];

  function normOcr(s) {
    if (!s) return '';
    return String(s)
      .toLowerCase()
      .replace(/[’`´']/g, "'")
      .replace(/ä/g, 'ae')
      .replace(/ö/g, 'oe')
      .replace(/ü/g, 'ue')
      .replace(/ß/g, 'ss')
      .replace(/[|¡]/g, 'l')
      .replace(/0/g, 'o')
      .replace(/1/g, 'l')
      .replace(/[^a-z0-9 ]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function normPlain(s) {
    if (!s) return '';
    return String(s)
      .toLowerCase()
      .replace(/[’`´']/g, "'")
      .replace(/ä/g, 'a')
      .replace(/ö/g, 'o')
      .replace(/ü/g, 'u')
      .replace(/ß/g, 'ss')
      .replace(/[^a-z0-9 ]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function lev(a, b) {
    const m = a.length, n = b.length;
    if (!m) return n;
    if (!n) return m;
    if (Math.abs(m - n) > Math.max(m, n) * 0.6 + 3) return Math.max(m, n);
    let prev = new Array(n + 1);
    let cur = new Array(n + 1);
    for (let j = 0; j <= n; j++) prev[j] = j;
    for (let i = 1; i <= m; i++) {
      cur[0] = i;
      const ai = a.charCodeAt(i - 1);
      for (let j = 1; j <= n; j++) {
        const cost = ai === b.charCodeAt(j - 1) ? 0 : 1;
        cur[j] = Math.min(cur[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
      }
      const tmp = prev; prev = cur; cur = tmp;
    }
    return prev[n];
  }

  function init(opts) {
    const path = typeof require !== 'undefined' ? require('path') : null;
    E = opts.engine || root.PEngine || (path ? require(path.join(__dirname, 'engine.js')) : null);
    const trainers = opts.trainers || root.PTrainers || (path ? require(path.join(__dirname, 'trainers.js')) : null);
    const play = opts.play || root.PPlay || (path ? require(path.join(__dirname, 'play.js')) : null);
    PC = opts.cardsMod || root.PCards || (path ? require(path.join(__dirname, 'cards.js')) : null);

    if (!E || !PC) throw new Error('Engine oder Cards-Modul fehlt');
    if (trainers && !E.trainerSpecs) trainers(E);
    if (play && !E.plan) play(E);

    RAW_CARDS = opts.cards || [];
    E.loadCards(PC.toEngine(RAW_CARDS, opts.texts || []));
    if (opts.weights) E.LW = E.entpacken(opts.weights);

    GEG = opts.gegner || null;
    DECKS = opts.decks || [];

    BYQ = new Map();
    BY_NAME = new Map();
    IDX_CARDS = [];

    for (const c of RAW_CARDS) {
      BYQ.set(c.q, c);
      if (!BY_NAME.has(c.n)) BY_NAME.set(c.n, []);
      BY_NAME.get(c.n).push(c);

      const de = c.d || c.n;
      const deOcr = normOcr(de);
      const dePlain = normPlain(de);
      const enOcr = normOcr(c.n);
      const stripped = deOcr.replace(/\b(mega|ex)\b/g, '').replace(/\s+/g, ' ').trim();
      IDX_CARDS.push({
        c,
        q: c.q,
        de,
        n: c.n,
        isTrainer: !!c.u,
        hp: c.h || 0,
        stage: c.s || 0,
        t: c.t != null ? c.t : 8,
        deOcr,
        dePlain,
        enOcr,
        stripped,
        tokens: new Set(deOcr.split(' ').filter(Boolean)),
      });
    }
    return true;
  }

  function scoreEntry(qOcr, qPlain, qTokens, entry, hp, inDeck) {
    let best = 0;
    const minRatio = inDeck ? 0.35 : 0.55;
    const candidates = [[entry.deOcr, qOcr], [entry.dePlain, qPlain], [entry.enOcr, qOcr]];
    for (const [target, query] of candidates) {
      if (!target || !query) continue;
      if (query === target) {
        best = Math.max(best, 1.0);
      } else if (target.startsWith(query) || query.startsWith(target)) {
        const ratio = Math.min(query.length, target.length) / Math.max(query.length, target.length);
        if (ratio >= minRatio || (inDeck && query.length >= 4 && target.startsWith(query))) {
          best = Math.max(best, 0.86 + 0.1 * ratio);
        }
      } else if (query.length >= 4 && (target.includes(query) || query.includes(target))) {
        const ratio = Math.min(query.length, target.length) / Math.max(query.length, target.length);
        if (ratio >= minRatio) best = Math.max(best, 0.80 + 0.1 * ratio);
      }

      const maxLen = Math.max(query.length, target.length);
      if (maxLen > 0) {
        const d = lev(query, target);
        const sim = 1 - d / maxLen;
        if (sim > best) best = sim;
      }
    }

    if (qTokens.length && entry.tokens.size) {
      let inter = 0;
      for (const tok of qTokens) {
        if (entry.tokens.has(tok)) inter++;
      }
      if (inter > 0) {
        const jacc = inter / (qTokens.length + entry.tokens.size - inter);
        best = Math.max(best, 0.55 + 0.35 * jacc);
      }
    }

    if (hp > 0 && entry.hp > 0 && best >= 0.45) {
      if (entry.hp === hp) {
        best = Math.min(1.18, best + 0.16);
      } else if (entry.hp + 20 === hp) {
        best = Math.min(1.12, best + 0.08);
      } else if (hp > entry.hp + 20) {
        best = Math.max(0, best - 0.16);
      }
    }
    return best;
  }

  function matchGermanCard(ocrText, opts) {
    const o = opts || {};
    const qOcr = normOcr(ocrText);
    const qPlain = normPlain(ocrText);
    if (!qOcr || qOcr.length < 2 || /^\d+$/.test(qOcr) || NOISE.has(qOcr)) return [];
    const qTokens = qOcr.split(' ').filter(t => t.length >= 2 && !NOISE.has(t));

    const deckSet = o.deckQs && o.deckQs.length ? new Set(o.deckQs) : null;
    const minScore = o.minScore != null ? o.minScore : (deckSet ? 0.50 : 0.58);
    const limit = o.limit || 5;
    const onlyPok = !!(o.onlyPokemon || o.filter === 'pokemon');
    const onlyTrn = !!(o.onlyTrainer || o.onlyTrainers || o.filter === 'trainer');
    const onlyStadium = o.filter === 'stadium';
    const preferMeta = !!o.preferMeta && !!GEG;
    const out = [];

    for (const entry of IDX_CARDS) {
      if (deckSet && !deckSet.has(entry.q)) continue;
      if (onlyPok && entry.isTrainer) continue;
      if (onlyTrn && !entry.isTrainer) continue;
      if (onlyStadium && !(entry.isTrainer && entry.c && entry.c.u === 'Stadium')) continue;
      const sc = scoreEntry(qOcr, qPlain, qTokens, entry, o.hp, !!deckSet);
      if (sc < minScore) continue;
      const inMeta = preferMeta ? toGegIndex(entry.q) >= 0 : false;
      if (preferMeta && !inMeta && sc < Math.max(minScore, 0.84)) continue;
      const sortScore = sc + (inMeta ? 0.06 : 0);
      out.push({
        q: entry.q,
        de: entry.de,
        n: entry.n,
        score: +Math.min(1, sc).toFixed(3),
        _sort: sortScore,
        isTrainer: entry.isTrainer,
        hp: entry.hp,
        stage: entry.stage,
        t: entry.t,
      });
    }

    out.sort((a, b) => b._sort - a._sort || (b.hp === o.hp ? 1 : 0) - (a.hp === o.hp ? 1 : 0));
    return out.slice(0, limit).map(({ _sort, ...rest }) => rest);
  }

  function extractCardsFromOcrLines(lines, opts) {
    const o = opts || {};
    const res = [];
    const nameCount = new Map();
    const maxPerName = o.maxPerName || 2;
    const deckCount = new Map();
    if (o.deckQs) for (const q of o.deckQs) deckCount.set(q, (deckCount.get(q) || 0) + 1);

    for (const raw of lines || []) {
      const line = String(raw || '').trim();
      if (!line || line.length < 3) continue;
      const cleaned = line
        .replace(/\b\d{2,3}\s*(?:KP|HP)\b/gi, '')
        .replace(/\b(?:PHASE\s*[12]|BASIS|TRAINER|UNTERSTÜTZER|UNTERSTUTZER|ITEM|STADION)\b/gi, '')
        .replace(/\s+/g, ' ')
        .trim();
      if (!cleaned || NOISE.has(normOcr(cleaned))) continue;
      const m = matchGermanCard(cleaned, o);
      if (!m.length) continue;
      const hit = m[0];
      const maxAllowed = deckCount.has(hit.q) ? deckCount.get(hit.q) : maxPerName;
      const cur = nameCount.get(hit.n) || 0;
      if (cur >= maxAllowed) continue;
      nameCount.set(hit.n, cur + 1);
      res.push(hit);
    }
    return res;
  }

  function extractHandFromOcr(tokens, deckQs) {
    if (!deckQs || !deckQs.length) return [];
    const deckSet = new Set(deckQs);
    const deckCount = new Map();
    for (const q of deckQs) deckCount.set(q, (deckCount.get(q) || 0) + 1);
    const deckEntries = IDX_CARDS.filter(e => deckSet.has(e.q));

    const words = [];
    for (const raw of tokens || []) {
      const cleaned = String(raw || '').replace(/\b\d{2,3}\s*(?:KP|HP)\b/gi, ' ').trim();
      for (const w of cleaned.split(/\s+/)) {
        const nw = normOcr(w);
        if (!nw || nw.length < 2 || /^\d+$/.test(nw) || NOISE.has(nw)) continue;
        words.push(w);
      }
    }

    const scoreDeckPhrase = phraseRaw => {
      const phrase = normOcr(phraseRaw);
      const phrasePlain = normPlain(phraseRaw);
      if (phrase.length < 4) return null;
      let best = null;
      for (const entry of deckEntries) {
        let sc = 0;
        if (entry.deOcr === phrase || entry.dePlain === phrasePlain) {
          sc = 1.0;
        } else if (entry.deOcr.startsWith(phrase) || entry.dePlain.startsWith(phrasePlain)) {
          sc = 0.94 + 0.04 * (phrase.length / entry.deOcr.length);
        } else if (phrase.length >= 4 && entry.deOcr.length >= phrase.length && lev(phrase, entry.deOcr.slice(0, phrase.length)) <= 1) {
          sc = 0.85;
        } else {
          const maxLen = Math.max(phrase.length, entry.deOcr.length);
          const sim = 1 - lev(phrase, entry.deOcr) / maxLen;
          if (sim >= 0.72) sc = sim;
        }
        if (sc > 0 && (!best || sc > best.score)) {
          best = { entry, score: sc };
        }
      }
      return best;
    };

    const res = [];
    const nameCount = new Map();
    let i = 0;
    while (i < words.length) {
      let chosen = null;
      let chosenLen = 1;
      const single = scoreDeckPhrase(words[i]);

      for (let len = Math.min(3, words.length - i); len >= 2; len--) {
        const multi = scoreDeckPhrase(words.slice(i, i + len).join(' '));
        if (!multi) continue;
        // Multi-word window only wins if single word didn't already uniquely match a different single-word card
        // or if the multi-word phrase matches a multi-word card name at >= 0.86
        const sameAsSingle = single && single.entry.q === multi.entry.q;
        const multiWordCard = multi.entry.deOcr.includes(' ');
        if (multi.score >= 0.86 && (sameAsSingle || !single || (multiWordCard && multi.score >= single.score))) {
          chosen = multi;
          chosenLen = len;
          break;
        }
      }

      if (!chosen && single && single.score >= 0.72) {
        chosen = single;
        chosenLen = 1;
      }

      // Fallback against all cards if user swapped a card in a preset deck (strict threshold)
      if (!chosen) {
        const w1 = normOcr(words[i]);
        if (w1.length >= 6) {
          let bestAll = null;
          for (const entry of IDX_CARDS) {
            if (entry.deOcr === w1 || entry.dePlain === normPlain(words[i])) {
              bestAll = { entry, score: 1.0 };
              break;
            }
            if (entry.deOcr.startsWith(w1) && (!bestAll || w1.length / entry.deOcr.length > bestAll.ratio)) {
              bestAll = { entry, score: 0.90, ratio: w1.length / entry.deOcr.length };
            }
          }
          if (bestAll) {
            chosen = { entry: bestAll.entry, score: bestAll.score };
            chosenLen = 1;
          }
        }
      }

      if (chosen) {
        const e = chosen.entry;
        const maxAllowed = deckCount.get(e.q) || 2;
        const cur = nameCount.get(e.n) || 0;
        if (cur < maxAllowed) {
          nameCount.set(e.n, cur + 1);
          res.push({
            q: e.q,
            de: e.de,
            n: e.n,
            score: +Math.min(1, chosen.score).toFixed(3),
            isTrainer: e.isTrainer,
            hp: e.hp,
            stage: e.stage,
            t: e.t,
          });
        }
        i += chosenLen;
      } else {
        i += 1;
      }
    }
    return res;
  }

  function toGegIndex(q) {
    if (!GEG) return -1;
    let idx = GEG.k.indexOf(q);
    if (idx >= 0) return idx;
    const card = BYQ.get(q);
    if (!card) return -1;
    for (let i = 0; i < GEG.k.length; i++) {
      const kCard = BYQ.get(GEG.k[i]);
      if (kCard && kCard.n === card.n) return i;
    }
    return -1;
  }

  function inferOpponent(seenQs) {
    if (!GEG) {
      const fallback = DECKS[0] || { q: [], ez: [0], name: 'Unbekannt' };
      return { totalLists: 0, decks: [], threats: [], likelyPokemon: [], bestList: { q: fallback.q, ez: fallback.ez } };
    }
    const g = [];
    for (const q of seenQs || []) {
      const idx = toGegIndex(q);
      if (idx >= 0 && !g.includes(idx)) g.push(idx);
    }

    const hat = (l, i) => l.includes(2 * i, 2) || l.includes(2 * i + 1, 2);
    const passt = l => g.reduce((a, i) => a + (hat(l, i) ? 1 : 0), 0);

    let M = g.length ? GEG.l.filter(l => g.every(i => hat(l, i))) : GEG.l;
    let exact = true;
    if (!M.length && g.length) {
      exact = false;
      const maxP = Math.max(...GEG.l.map(passt));
      M = maxP > 0 ? GEG.l.filter(l => passt(l) === maxP) : GEG.l;
    }

    const n = M.reduce((a, l) => a + l[0], 0) || 1;
    const Z = new Map();
    const dk = new Map();
    let bestL = M[0] || GEG.l[0];
    for (const l of M) {
      if (l[0] > bestL[0]) bestL = l;
      dk.set(l[1], (dk.get(l[1]) || 0) + l[0]);
      for (let j = 2; j < l.length; j++) {
        const i = l[j] >> 1;
        const z = Z.get(i) || [0, 0];
        z[0] += l[0];
        if (l[j] & 1) z[1] += l[0];
        Z.set(i, z);
      }
    }

    const decks = [...dk.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .filter((x, j) => !j || x[1] / n >= 0.05)
      .map(([idx, count]) => {
        const [name, id, energy] = GEG.d[idx];
        return { name, id: id || '', energy, count, prob: +(count / (n + 1)).toFixed(3) };
      });

    const threats = GEG.w
      .map(([i, group, effect]) => {
        const z = Z.get(i) || [0, 0];
        const q = GEG.k[i];
        const c = BYQ.get(q);
        return {
          q,
          de: c ? (c.d || c.n) : String(q),
          group,
          effect,
          count: z[0],
          prob: +(z[0] / n).toFixed(3),
          usuallyTwo: z[1] > z[0] / 2,
        };
      })
      .filter(x => x.prob >= 0.12 && !g.includes(GEG.k.indexOf(x.q)))
      .sort((a, b) => b.prob - a.prob)
      .slice(0, 8);

    const likelyPokemon = [...Z.entries()]
      .filter(([i]) => {
        const c = BYQ.get(GEG.k[i]);
        return c && !c.u && !g.includes(i);
      })
      .sort((a, b) => b[1][0] - a[1][0])
      .filter(([, z]) => z[0] / n >= 0.08)
      .slice(0, 10)
      .map(([i, z]) => {
        const q = GEG.k[i];
        const c = BYQ.get(q);
        return { q, de: c.d || c.n, t: c.t, prob: +(z[0] / n).toFixed(3) };
      });

    const bestQs = [];
    if (bestL) {
      for (let j = 2; j < bestL.length; j++) {
        const x = bestL[j];
        const q = GEG.k[x >> 1];
        bestQs.push(q);
        if (x & 1) bestQs.push(q);
      }
    }
    const topDeck = bestL ? GEG.d[bestL[1]] : null;
    const matchedToolDeck = topDeck && topDeck[1] ? DECKS.find(d => d.id === topDeck[1]) : null;
    const bestEz = matchedToolDeck ? matchedToolDeck.ez : (topDeck ? [topDeck[2]] : [0]);

    return {
      totalLists: n,
      exact,
      decks,
      threats,
      likelyPokemon,
      bestList: { q: bestQs.length === 20 ? bestQs : (DECKS[0]?.q || bestQs), ez: bestEz },
    };
  }

  function inferMyDeck(seenQs) {
    const qs = (seenQs || []).filter(Boolean);
    if (!qs.length) return null;
    const inf = inferOpponent(qs);
    if (inf.decks.length > 0 && inf.exact !== false) {
      const top = inf.decks[0];
      const preset = top.id ? DECKS.find(d => d.id === top.id) : null;
      if (preset) {
        return { id: preset.id, name: preset.name, group: preset.group || 'auto', q: preset.q, ez: preset.ez, prob: top.prob };
      }
      return { id: top.id || 'auto', name: top.name, group: 'auto', q: inf.bestList.q, ez: inf.bestList.ez, prob: top.prob };
    }
    // Fallback: match DECKS by card-name overlap
    const seenNames = new Set(qs.map(q => BYQ.get(q)?.n).filter(Boolean));
    let bestDeck = null;
    let bestHits = 0;
    for (const d of DECKS) {
      let hits = 0;
      const dNames = new Set((d.q || []).map(q => BYQ.get(q)?.n).filter(Boolean));
      for (const nm of seenNames) if (dNames.has(nm)) hits++;
      if (hits > bestHits) {
        bestHits = hits;
        bestDeck = d;
      }
    }
    if (bestDeck && bestHits > 0) {
      return { id: bestDeck.id, name: bestDeck.name, group: bestDeck.group || 'auto', q: bestDeck.q, ez: bestDeck.ez, prob: +(bestHits / seenNames.size).toFixed(3) };
    }
    return inf.decks.length > 0 ? { id: inf.decks[0].id || 'auto', name: inf.decks[0].name, group: 'auto', q: inf.bestList.q, ez: inf.bestList.ez, prob: inf.decks[0].prob } : null;
  }

  function subtractMultiset(fullList, usedList) {
    const rem = fullList.slice();
    for (const x of usedList) {
      const idx = rem.indexOf(x);
      if (idx >= 0) rem.splice(idx, 1);
    }
    return rem;
  }

  function shuffle(arr, seedRef) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      seedRef.v = (seedRef.v * 1664525 + 1013904223) >>> 0;
      const j = seedRef.v % (i + 1);
      const t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function cardDeName(q) {
    const c = BYQ.get(q);
    return c ? (c.d || c.n) : String(q);
  }

  function formatAction(a, s) {
    const A = E.A;
    const CARDS = E.CARDS;
    const pl = s.p[0];
    const op = s.p[1];
    const Q = i => CARDS[i].q;
    const slotName = (player, idx) => player.m[idx] ? cardDeName(Q(player.m[idx].c)) : 'Pokémon';

    if (!a || a[0] === A.END) {
      return { type: 'end', q: 0, name: 'Zug beenden', label: 'Zug beenden' };
    }
    switch (a[0]) {
      case A.BENCH: {
        const q = Q(a[1]);
        const nm = cardDeName(q);
        return { type: 'bench', q, name: nm, label: `${nm} auf die Bank legen` };
      }
      case A.EVO: {
        const q = Q(a[1]);
        const nm = cardDeName(q);
        const tq = pl.m[a[2]] ? Q(pl.m[a[2]].c) : 0;
        const tn = slotName(pl, a[2]);
        return { type: 'evo', q, name: nm, targetQ: tq, targetName: tn, label: `${nm} auf ${tn} entwickeln` };
      }
      case A.CANDY: {
        const q = Q(a[1]);
        const nm = cardDeName(q);
        const tq = pl.m[a[2]] ? Q(pl.m[a[2]].c) : 0;
        const tn = slotName(pl, a[2]);
        return { type: 'candy', q, name: nm, targetQ: tq, targetName: tn, label: `Sonderbonbon → ${nm} auf ${tn}` };
      }
      case A.EN: {
        const t = pl.ec >= 0 ? pl.ec : 0;
        const tq = pl.m[a[1]] ? Q(pl.m[a[1]].c) : 0;
        const tn = slotName(pl, a[1]);
        return { type: 'energy', q: 0, name: `${TDE[t]}-Energie`, targetQ: tq, targetName: tn, label: `${TDE[t]}-Energie an ${tn} anlegen` };
      }
      case A.TOOL: {
        const q = Q(a[1]);
        const nm = cardDeName(q);
        const tq = pl.m[a[2]] ? Q(pl.m[a[2]].c) : 0;
        const tn = slotName(pl, a[2]);
        return { type: 'tool', q, name: nm, targetQ: tq, targetName: tn, label: `${nm} an ${tn} anlegen` };
      }
      case A.TR: {
        const q = Q(a[1]);
        const nm = cardDeName(q);
        return { type: 'trainer', q, name: nm, label: `${nm} ausspielen` };
      }
      case A.STAD: {
        const q = Q(a[1]);
        const nm = cardDeName(q);
        return { type: 'stadium', q, name: nm, label: `Stadion ${nm} ausspielen` };
      }
      case A.AB: {
        const tq = pl.m[a[1]] ? Q(pl.m[a[1]].c) : 0;
        const tn = slotName(pl, a[1]);
        const c = tq ? BYQ.get(tq) : null;
        const abName = c && c.a ? (c.a[1] || c.a[0]) : 'Fähigkeit';
        return { type: 'ability', q: tq, name: abName, label: `Fähigkeit ${abName} (${tn})` };
      }
      case A.RET: {
        const tq = pl.m[a[1]] ? Q(pl.m[a[1]].c) : 0;
        const tn = slotName(pl, a[1]);
        return { type: 'retreat', q: tq, name: tn, label: `Rückzug → ${tn}` };
      }
      case A.USE: {
        const sq = s.stad ? Q(s.stad - 1) : 0;
        const nm = sq ? cardDeName(sq) : 'Stadion';
        return { type: 'stadium_use', q: sq, name: nm, label: `Stadion ${nm} nutzen` };
      }
      case A.ATK: {
        const tq = pl.m[0] ? Q(pl.m[0].c) : 0;
        const tn = slotName(pl, 0);
        const list = pl.m[0] ? E.attackList(s, 0, pl.m[0]) : [];
        const atk = list[a[1]];
        const rawC = tq ? BYQ.get(tq) : null;
        const deAtk = rawC && rawC.m && rawC.m[a[1]] ? (rawC.m[a[1]][2] || rawC.m[a[1]][1]) : (atk ? atk.name : 'Angriff');
        const targetNm = a[2] >= 0 && op.m[a[2]] ? ` → ${slotName(op, a[2])}` : '';
        return { type: 'attack', q: tq, name: deAtk, label: `Angreifen: ${deAtk} (${tn})${targetNm}` };
      }
      default:
        return { type: 'other', q: 0, name: 'Aktion', label: 'Aktion' };
    }
  }

  function advise(snapshot) {
    if (!E) throw new Error('PLive.init() wurde noch nicht aufgerufen');
    const t0 = Date.now();
    const snap = snapshot || {};
    const myDeck = snap.myDeck || DECKS[0] || { q: [], ez: [0] };

    // Collect all opponent seen cards (board + tools + explicit oppSeen)
    const oppBoard = snap.oppBoard || [];
    const myBoard = snap.myBoard || [];
    const allOppSeen = (snap.oppSeen || []).slice();
    for (const sl of oppBoard) {
      if (!sl || !sl.q) continue;
      allOppSeen.push(sl.q);
      if (sl.tools) for (const tq of sl.tools) allOppSeen.push(tq);
    }

    const oppInfo = inferOpponent(allOppSeen);

    if (!myBoard[0] || !myBoard[0].q || !oppBoard[0] || !oppBoard[0].q) {
      return {
        ready: false,
        reason: !myBoard[0]?.q ? 'Dein aktives Pokémon fehlt' : 'Gegnerisches aktives Pokémon fehlt',
        opponent: {
          decks: oppInfo.decks,
          threats: oppInfo.threats,
          likelyPokemon: oppInfo.likelyPokemon,
          totalLists: oppInfo.totalLists,
        },
        ms: Date.now() - t0,
      };
    }

    const turn = Math.max(1, snap.turn || 4);
    const toCi = q => {
      const c = E.BYQ.get(q);
      return c ? c.i : -1;
    };

    const buildBoardPlayer = (deckObj, boardArr, handQs, discardQs, pts, isMe) => {
      const ez = (deckObj.ez && deckObj.ez.length) ? deckObj.ez.slice() : [0];
      const deckCis = (deckObj.q || []).map(toCi).filter(i => i >= 0);
      const usedQs = [];
      for (const sl of boardArr) {
        if (!sl || !sl.q) continue;
        usedQs.push(sl.q);
        if (sl.tools) for (const tq of sl.tools) usedQs.push(tq);
      }
      for (const q of handQs || []) usedQs.push(q);
      for (const q of discardQs || []) usedQs.push(q);

      const remQs = subtractMultiset(deckObj.q || [], usedQs);
      const pl = E.mkPlayer(remQs.map(toCi).filter(i => i >= 0), ez);
      pl.pts = Math.max(0, Math.min(2, pts || 0));
      pl.hand = (handQs || []).map(toCi).filter(i => i >= 0);
      pl.disc = (discardQs || []).map(toCi).filter(i => i >= 0);
      pl.list = E.mkList(deckCis);

      if (isMe) {
        pl.ec = snap.energyAvailable === false ? -1 : (snap.currentEnergy != null && snap.currentEnergy >= 0 ? snap.currentEnergy : ez[0]);
        pl.en = ez[0];
        pl.sup = snap.supporterUsed ? turn : 0;
        pl.rt = snap.retreated ? turn : 0;
        if (snap.myDiscardEnergy) {
          for (const t of snap.myDiscardEnergy) {
            if (t >= 0 && t < 8) pl.ed = (pl.ed + E.eOne(t)) | 0;
          }
        }
      } else {
        pl.ec = -1;
        pl.en = ez[0];
      }

      return { pl, remCis: remQs.map(toCi).filter(i => i >= 0) };
    };

    const fillMons = (s, pIdx, boardArr) => {
      const pl = s.p[pIdx];
      for (let i = 0; i < 4; i++) {
        const sl = boardArr[i];
        if (!sl || !sl.q) continue;
        const ci = toCi(sl.q);
        if (ci < 0) continue;
        const m = E.mkMon(ci, sl.justPlayed ? turn : Math.max(1, turn - 2));
        if (sl.energy) {
          for (const t of sl.energy) {
            if (t >= 0 && t < 8) m.e = (m.e + E.eOne(t)) | 0;
          }
        }
        if (sl.tools && sl.tools.length) {
          const t1 = toCi(sl.tools[0]);
          if (t1 >= 0) m.t = t1 + 1;
          if (sl.tools.length > 1) {
            const t2 = toCi(sl.tools[1]);
            if (t2 >= 0) m.t2 = t2 + 1;
          }
        }
        m.st = sl.status || 0;
        pl.m[i] = m;
      }
      for (let i = 0; i < 4; i++) {
        const sl = boardArr[i];
        const m = pl.m[i];
        if (m && sl && sl.hp != null) {
          const mx = E.maxHP(s, pIdx, m);
          m.d = Math.max(0, mx - sl.hp);
        }
      }
    };

    const me = buildBoardPlayer(myDeck, myBoard, snap.myHand || [], snap.myDiscard || [], snap.myPoints || 0, true);
    const opp = buildBoardPlayer(oppInfo.bestList, oppBoard, [], snap.oppSeen || [], snap.oppPoints || 0, false);

    const base = {
      p: [me.pl, opp.pl],
      turn,
      cur: 0,
      over: false,
      win: -1,
      stad: snap.stadium ? Math.max(0, toCi(snap.stadium) + 1) : 0,
      sim: 1,
      done: false,
      muk: 0,
      eggs: 0,
    };
    fillMons(base, 0, myBoard);
    fillMons(base, 1, oppBoard);
    E.upMuk(base);

    const playableHandQs = [];
    for (const a of E.acts(base, 0, 1)) {
      if (a[0] === E.A.BENCH || a[0] === E.A.EVO || a[0] === E.A.CANDY || a[0] === E.A.TOOL || a[0] === E.A.TR || a[0] === E.A.STAD) {
        const q = E.CARDS[a[1]].q;
        if (!playableHandQs.includes(q)) playableHandQs.push(q);
      }
    }

    const cfg = { beam: 10, depth: 8, smp: 2, maxN: 450, ds: 3, ef: 7, nch: 1, mz: 3, lw: E.LW };
    const samples = 3;
    const oppHandCount = Math.max(0, Math.min(10, snap.oppHandCount != null ? snap.oppHandCount : 4));
    const seedRef = { v: 1337 + turn * 97 };
    const wk = v => (v > 50000 ? 1 : v < -50000 ? 0 : 1 / (1 + Math.exp(-v / 100)));

    let sumV = 0;
    const plans = [];

    for (let k = 0; k < samples; k++) {
      E.setSeed(seedRef.v + k * 7919);
      const s = E.clone(base);
      const shuffledOpp = shuffle(opp.remCis, seedRef);
      s.p[1].hand = shuffledOpp.slice(0, oppHandCount);
      s.p[1].deck = shuffledOpp.slice(oppHandCount);

      const x = E.clone(s);
      const steps = [];
      let hidden = false;
      class Halt {}

      E.mitschnitt(x, (y, p, a) => {
        if (hidden) throw new Halt();
        if (!a) throw new Halt();
        if (a[0] === E.A.END) return;
        steps.push(formatAction(a, y));
        if (E.verdeckt(y, a)) hidden = true;
      });

      let v = 0;
      try {
        v = E.plan(E.clone(s), 0, cfg).v;
        E.playTurn(x, 0, cfg);
      } catch (e) {
        if (!(e instanceof Halt)) throw e;
      } finally {
        E.mitschnitt(null, null);
      }

      if (!steps.length) steps.push(formatAction([E.A.END], s));
      sumV += wk(v);
      plans.push({ v: wk(v), steps, hidden });
    }

    // Pick most common first action (tie-break by win probability)
    const votes = new Map();
    for (const p of plans) {
      const key = p.steps[0].label;
      if (!votes.has(key)) votes.set(key, { count: 0, vSum: 0, plan: p });
      const e = votes.get(key);
      e.count++;
      e.vSum += p.v;
    }
    const chosen = [...votes.values()].sort((a, b) => b.count - a.count || b.vSum - a.vSum)[0].plan;

    return {
      ready: true,
      winChance: +(sumV / samples).toFixed(3),
      bestAction: chosen.steps[0],
      steps: chosen.steps,
      hasHiddenInfo: chosen.hidden,
      opponent: {
        decks: oppInfo.decks,
        threats: oppInfo.threats,
        likelyPokemon: oppInfo.likelyPokemon,
        totalLists: oppInfo.totalLists,
      },
      playableHandQs,
      ms: Date.now() - t0,
    };
  }

  const GROUP_NAMES = ['Tauscht vorn aus', 'Mehr Schaden', 'Stört dich', 'Hält mehr aus / Heilt'];

  function copiesInList(l, idx) {
    if (l.includes(2 * idx + 1, 2)) return 2;
    if (l.includes(2 * idx, 2)) return 1;
    return 0;
  }

  function handChance(remCopies, U, H) {
    if (remCopies <= 0 || U <= 0) return 0;
    if (remCopies === 1) return Math.min(1, H / U);
    if (H >= U) return 1;
    return Math.min(1, 1 - ((U - H) / U) * ((U - H - 1) / Math.max(1, U - 1)));
  }

  function analyzeOpponent(playedItems, oppEnergy = -1, oppHandCount = 4) {
    const energyFilter = Number.isInteger(oppEnergy) && oppEnergy >= 0 && oppEnergy <= 7 ? oppEnergy : -1;
    if (!GEG) {
      return {
        totalLists: 0,
        exact: true,
        energy: energyFilter,
        totalPlayed: 0,
        estDeckLeft: 16,
        metaDate: '',
        decks: [],
        played: [],
        threats: [],
        remainingPokemon: [],
        remainingTrainers: [],
        exhausted: [],
        quickAdd: [],
      };
    }

    // Aggregate played counts by canonical GEG index and keep non-GEG played cards too
    const playedByIdx = new Map();
    const extraPlayed = new Map();
    for (const item of playedItems || []) {
      const q = typeof item === 'number' ? item : (item && item.q ? Number(item.q) : 0);
      const cnt = typeof item === 'number' ? 1 : Math.max(1, Number(item && item.count) || 1);
      if (!q) continue;
      const idx = toGegIndex(q);
      if (idx >= 0) {
        playedByIdx.set(idx, (playedByIdx.get(idx) || 0) + cnt);
      } else {
        extraPlayed.set(q, (extraPlayed.get(q) || 0) + cnt);
      }
    }

    const matchesEnergy = l => {
      if (energyFilter < 0) return true;
      const e = GEG.d[l[1]] ? GEG.d[l[1]][2] : 8;
      return e === energyFilter || e === 8;
    };
    const poolByEnergy = energyFilter >= 0 ? GEG.l.filter(matchesEnergy) : GEG.l;
    const pool = poolByEnergy.length ? poolByEnergy : GEG.l;

    const obs = [...playedByIdx.entries()];
    const hasExactCounts = l => obs.every(([idx, cnt]) => copiesInList(l, idx) >= cnt);
    const hasAnyCounts = l => obs.every(([idx]) => copiesInList(l, idx) >= 1);

    let M = obs.length ? pool.filter(hasExactCounts) : pool;
    let exact = true;
    if (!M.length && obs.length) {
      exact = false;
      M = pool.filter(hasAnyCounts);
    }
    if (!M.length && obs.length && energyFilter >= 0) {
      exact = true;
      M = GEG.l.filter(hasExactCounts);
      if (!M.length) {
        exact = false;
        M = GEG.l.filter(hasAnyCounts);
      }
    }
    if (!M.length && obs.length) {
      exact = false;
      const overlap = l => obs.reduce((a, [idx]) => a + (copiesInList(l, idx) > 0 ? 1 : 0), 0);
      const maxP = Math.max(...pool.map(overlap));
      M = maxP > 0 ? pool.filter(l => overlap(l) === maxP) : pool;
    }

    const totalPlayed = [...playedByIdx.values()].reduce((a, b) => a + b, 0) +
      [...extraPlayed.values()].reduce((a, b) => a + b, 0);
    const unknownCards = Math.max(4, 20 - totalPlayed);
    const estHand = Math.min(unknownCards, Math.max(1, oppHandCount || 4));
    const estDeckLeft = Math.max(0, unknownCards - estHand);

    const n = M.reduce((a, l) => a + l[0], 0) || 1;
    const dk = new Map();
    const stats = new Map(); // idx -> { totalLists, sumTotal, remLists, sumRem, sumHandProb, twoLists }

    for (const l of M) {
      const w = l[0];
      dk.set(l[1], (dk.get(l[1]) || 0) + w);
      for (let j = 2; j < l.length; j++) {
        const idx = l[j] >> 1;
        const cIn = (l[j] & 1) ? 2 : 1;
        const playedCnt = playedByIdx.get(idx) || 0;
        const rem = Math.max(0, cIn - playedCnt);
        let st = stats.get(idx);
        if (!st) {
          st = { totalLists: 0, sumTotal: 0, remLists: 0, sumRem: 0, sumHandProb: 0, twoLists: 0 };
          stats.set(idx, st);
        }
        st.totalLists += w;
        st.sumTotal += w * cIn;
        if (cIn === 2) st.twoLists += w;
        if (rem > 0) {
          st.remLists += w;
          st.sumRem += w * rem;
          st.sumHandProb += w * handChance(rem, unknownCards, estHand);
        }
      }
    }

    const decks = [...dk.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .filter((x, j) => !j || x[1] / n >= 0.02)
      .map(([idx, count]) => {
        const [name, id, energy] = GEG.d[idx];
        return { name, id: id || '', energy, count, prob: +(count / n).toFixed(3) };
      });

    const wMap = new Map();
    for (const [idx, group, effect] of GEG.w) wMap.set(idx, { group, effect });

    const played = [];
    const threats = [];
    const remainingPokemon = [];
    const remainingTrainers = [];
    const exhausted = [];
    const quickAdd = [];

    for (const [idx, st] of stats.entries()) {
      const q = GEG.k[idx];
      const c = BYQ.get(q);
      const de = c ? (c.d || c.n) : String(q);
      const isTrainer = !(c && c.h > 0);
      const trainerSub = c && c.u ? c.u : '';
      const playedCnt = playedByIdx.get(idx) || 0;
      const avgTotal = +(st.sumTotal / n).toFixed(2);
      const probRemaining = +(st.remLists / n).toFixed(3);
      const expRemaining = +(st.sumRem / n).toFixed(2);
      const maxCopies = st.twoLists > 0 ? 2 : 1;
      const wInfo = wMap.get(idx) || null;

      if (playedCnt > 0) {
        const entry = {
          q,
          gegIdx: idx,
          de,
          playedCount: playedCnt,
          avgTotal,
          maxCopies,
          probRemaining,
          expRemaining,
          exhausted: probRemaining < 0.05,
          isTrainer,
          trainerSub,
          group: wInfo ? wInfo.group : -1,
          effect: wInfo ? wInfo.effect : '',
        };
        played.push(entry);
        if (entry.exhausted) exhausted.push(entry);
      }

      if (probRemaining >= 0.05) {
        if (playedCnt < 2) {
          quickAdd.push({
            q,
            de,
            isTrainer,
            trainerSub,
            probRemaining,
            expRemaining,
            playedCount: playedCnt,
          });
        }
        if (wInfo) {
          threats.push({
            q,
            de,
            group: wInfo.group,
            groupName: GROUP_NAMES[wInfo.group] || 'Sonstiges',
            effect: wInfo.effect,
            playedCount: playedCnt,
            avgTotal,
            probRemaining,
            expRemaining,
            probInHand: +(st.sumHandProb / n).toFixed(3),
            usuallyTwo: st.twoLists > st.totalLists / 2,
          });
        } else if (!isTrainer && probRemaining >= 0.08) {
          remainingPokemon.push({
            q,
            de,
            hp: c ? c.h : 0,
            stage: c ? c.s : 0,
            playedCount: playedCnt,
            avgTotal,
            probRemaining,
            expRemaining,
          });
        } else if (isTrainer && probRemaining >= 0.08) {
          remainingTrainers.push({
            q,
            de,
            trainerSub,
            playedCount: playedCnt,
            avgTotal,
            probRemaining,
            expRemaining,
          });
        }
      }
    }

    // Add played cards that were not in any matching list or not in GEG.k
    for (const [idx, cnt] of playedByIdx.entries()) {
      if (stats.has(idx)) continue;
      const q = GEG.k[idx];
      const c = BYQ.get(q);
      const de = c ? (c.d || c.n) : String(q);
      const isTrainer = !(c && c.h > 0);
      const wInfo = wMap.get(idx) || null;
      const entry = {
        q,
        gegIdx: idx,
        de,
        playedCount: cnt,
        avgTotal: 0,
        maxCopies: 2,
        probRemaining: 0,
        expRemaining: 0,
        exhausted: true,
        isTrainer,
        trainerSub: c && c.u ? c.u : '',
        group: wInfo ? wInfo.group : -1,
        effect: wInfo ? wInfo.effect : '',
      };
      played.push(entry);
      exhausted.push(entry);
    }
    for (const [q, cnt] of extraPlayed.entries()) {
      const c = BYQ.get(q);
      const de = c ? (c.d || c.n) : String(q);
      played.push({
        q,
        gegIdx: -1,
        de,
        playedCount: cnt,
        avgTotal: 0,
        maxCopies: 2,
        probRemaining: 0,
        expRemaining: 0,
        exhausted: false,
        isTrainer: !(c && c.h > 0),
        trainerSub: c && c.u ? c.u : '',
        group: -1,
        effect: '',
      });
    }

    const byProbDesc = (a, b) => b.probRemaining - a.probRemaining || b.expRemaining - a.expRemaining || a.de.localeCompare(b.de);
    played.sort((a, b) => b.playedCount - a.playedCount || a.de.localeCompare(b.de));
    threats.sort((a, b) => a.group - b.group || byProbDesc(a, b));
    remainingPokemon.sort(byProbDesc);
    remainingTrainers.sort(byProbDesc);
    exhausted.sort((a, b) => a.de.localeCompare(b.de));
    quickAdd.sort(byProbDesc);

    return {
      totalLists: M.reduce((a, l) => a + l[0], 0),
      exact,
      energy: energyFilter,
      totalPlayed,
      estDeckLeft,
      metaDate: (GEG && GEG.bis) ? String(GEG.bis) : '',
      decks,
      played,
      threats,
      remainingPokemon: remainingPokemon.slice(0, 16),
      remainingTrainers: remainingTrainers.slice(0, 16),
      exhausted,
      quickAdd: quickAdd.slice(0, 14),
    };
  }

  function searchGegnerCards(query, limit = 20) {
    const qNorm = normOcr(query || '');
    const qPlain = normPlain(query || '');
    if (!qNorm) return [];
    const results = [];
    const seenNames = new Set();

    // Prioritize GEG.k meta cards first
    if (GEG) {
      for (const q of GEG.k) {
        const c = BYQ.get(q);
        if (!c) continue;
        const de = c.d || c.n || '';
        const deOcr = normOcr(de);
        const dePl = normPlain(de);
        if (deOcr.includes(qNorm) || dePl.includes(qPlain)) {
          const key = c.n || de;
          if (seenNames.has(key)) continue;
          seenNames.add(key);
          results.push({
            q,
            de,
            isTrainer: !(c.h > 0),
            trainerSub: c.u || '',
            hp: c.h || 0,
            stage: c.s || 0,
            inMeta: true,
            starts: deOcr.startsWith(qNorm) ? 1 : 0,
          });
        }
      }
    }

    if (results.length < limit) {
      for (const ic of IDX_CARDS) {
        if (ic.deOcr.includes(qNorm) || ic.dePlain.includes(qPlain) || ic.enOcr.includes(qNorm)) {
          const key = ic.c.n || ic.de;
          if (seenNames.has(key)) continue;
          seenNames.add(key);
          results.push({
            q: ic.q,
            de: ic.de,
            isTrainer: ic.isTrainer,
            trainerSub: ic.c.u || '',
            hp: ic.hp || 0,
            stage: ic.stage || 0,
            inMeta: false,
            starts: ic.deOcr.startsWith(qNorm) ? 1 : 0,
          });
          if (results.length >= limit * 2) break;
        }
      }
    }

    results.sort((a, b) => (b.inMeta - a.inMeta) || (b.starts - a.starts) || a.de.localeCompare(b.de));
    return results.slice(0, limit);
  }

  const API = {
    init,
    normOcr,
    matchGermanCard,
    extractCardsFromOcrLines,
    extractHandFromOcr,
    inferOpponent,
    inferMyDeck,
    analyzeOpponent,
    searchGegnerCards,
    advise,
    getCard: q => BYQ.get(q) || null,
    getCards: () => RAW_CARDS,
    getDecks: () => DECKS,
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.PLive = API;
})(typeof globalThis !== 'undefined' ? globalThis : this);
