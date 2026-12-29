#!/usr/bin/env node
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const APP = path.resolve(__dirname, '../app');
const J = f => JSON.parse(fs.readFileSync(path.join(APP, f), 'utf8'));

const PLive = require(path.join(APP, 'live.js'));
const cards = J('cards.json');
const texts = J('texts.json');
const weights = J('weights.json');
const gegner = J('gegner.json');
const decks = J('decks.json');

PLive.init({ cards, texts, weights, gegner, decks });

// 1. German OCR fuzzy matching
{
  const m1 = PLive.matchGermanCard('G1urak ex');
  assert(m1.length > 0 && m1[0].de === 'Glurak ex', `Erwartet Glurak ex, bekam ${JSON.stringify(m1[0])}`);

  const m2 = PLive.matchGermanCard('Forschung d Professors');
  assert(m2.length > 0 && m2[0].de === 'Forschung des Professors', `Erwartet Forschung des Professors, bekam ${JSON.stringify(m2[0])}`);

  const m3 = PLive.matchGermanCard('Trikepha1o');
  assert(m3.length > 0 && m3[0].de === 'Trikephalo', `Erwartet Trikephalo, bekam ${JSON.stringify(m3[0])}`);

  // Deck-constrained + HP tie-break
  const enteiDeck = decks.find(d => d.id === 'entei-charizard') || decks[0];
  const hand = PLive.extractCardsFromOcrLines(
    ['Entei ex', '60 KP', 'Glumanda', 'Pokeball', 'Forschung des Professors', 'Zug 3'],
    { deckQs: enteiDeck.q }
  );
  assert(hand.some(c => c.de === 'Entei ex'), 'Entei ex nicht in Hand erkannt');
  assert(hand.some(c => c.de === 'Glumanda'), 'Glumanda nicht in Hand erkannt');
  assert(hand.some(c => c.de === 'Pokéball'), 'Pokéball nicht in Hand erkannt');

  // Fanned hand prefix OCR (real Pixel 9 Pro screenshot: Nachahm, Flamme, Entei, Blaus Prov, Forschung des Professors)
  const fanned1 = PLive.extractHandFromOcr(
    ['Unterstützer', 'Nachahm', 'Item', 'Flamme', 'Entei', 'Unterstützer', 'Blaus', 'Prov', 'Unterstützer', 'TRAINER', 'Forschung', 'des', 'Professors'],
    enteiDeck.q
  );
  const fannedNames1 = fanned1.map(c => c.de);
  assert(fannedNames1.includes('Nachahmerin'), `Nachahmerin fehlt: ${fannedNames1}`);
  assert(fannedNames1.includes('Flammenpflaster'), `Flammenpflaster fehlt: ${fannedNames1}`);
  assert(fannedNames1.includes('Entei ex'), `Entei ex fehlt: ${fannedNames1}`);
  assert(fannedNames1.includes('Blaus Provokation'), `Blaus Provokation fehlt: ${fannedNames1}`);
  assert(fannedNames1.includes('Forschung des Professors'), `Forschung des Professors fehlt: ${fannedNames1}`);

  const fanned2 = PLive.extractHandFromOcr(
    ['Nachahm Flamme Entei Blaus Prov Forschung des Professors'],
    enteiDeck.q
  );
  assert(fanned2.length === 5, `Erwartete 5 erkannte Handkarten aus zusammengeführter Zeile, bekam ${fanned2.length}: ${fanned2.map(c => c.de)}`);

  // Real cpu_battle.png 5-card hand: Blaus Pr, Glum, Glura, Glute, Pokéball
  const cpuHand = PLive.extractHandFromOcr(
    ['Blaus', 'Pr', 'Glum', 'Glura', 'Glute', 'Pokéball'],
    enteiDeck.q
  ).map(c => c.de);
  for (const expected of ['Blaus Provokation', 'Glumanda', 'Glurak', 'Glutexo', 'Pokéball']) {
    assert(cpuHand.includes(expected), `${expected} fehlt in cpu_battle Hand: ${cpuHand}`);
  }

  // Real OCR glitch from log: Flan -> Flammenpflaster, Blau -> Blaus Provokation
  const glitchHand = PLive.extractHandFromOcr(['Flan', 'Blau', 'Pokéball'], enteiDeck.q).map(c => c.de);
  assert(glitchHand.includes('Flammenpflaster'), `Flammenpflaster fehlt bei Flan: ${glitchHand}`);
  assert(glitchHand.includes('Blaus Provokation'), `Blaus Provokation fehlt bei Blau: ${glitchHand}`);
  assert(glitchHand.includes('Pokéball'), `Pokéball fehlt: ${glitchHand}`);
  console.log('ok OCR-Erkennung (inkl. Tippfehler, Deck-Filter & gefächerte Hand)');
}

// 2. Opponent inference
{
  const inf1 = PLive.inferOpponent([19390]); // Mega Sableye ex / Hoopa
  assert(inf1.decks.length > 0, 'Kein Gegner-Deck erkannt');
  const inf2 = PLive.inferOpponent([20640, 19390]); // Hoopa ex + Mega Sableye ex
  assert(inf2.decks.length > 0 && inf2.decks[0].prob > 0.3, `Erwartete hohe Deck-Wahrscheinlichkeit, bekam ${JSON.stringify(inf2.decks)}`);
  assert(inf2.threats.length > 0, 'Keine erwarteten Gefahren erkannt');
  console.log(`ok Gegner-Erkennung (${inf2.decks[0].name}: ${Math.round(inf2.decks[0].prob * 100)}%, ${inf2.threats.length} Gefahren)`);

  // 2b. Auto own-deck inference (Water deck: Suicune ex, Frospino, Baojian ex)
  const myAuto = PLive.inferMyDeck([10400, 15430, 15460]);
  assert(myAuto && myAuto.id === 'suicune-baxcalibur' && myAuto.q.length === 20, `Erwartete suicune-baxcalibur, bekam ${JSON.stringify(myAuto)}`);
  console.log(`ok Auto-Deck-Erkennung (${myAuto.name}, Energie ${myAuto.ez})`);
}

// 3. Live advise() tests
{
  const enteiDeck = decks.find(d => d.id === 'entei-charizard') || decks[0];
  const byName = name => cards.find(c => c.n === name || c.d === name);
  const entei = byName('Entei ex');
  const charmander = byName('Glumanda');
  const oak = byName('Forschung des Professors');
  const megaAbsol = byName('Mega Absol ex');

  // 3a. Missing active Pokémon -> graceful non-ready result
  const notReady = PLive.advise({
    myDeck: enteiDeck,
    myBoard: [null, null, null, null],
    oppBoard: [{ q: megaAbsol.q, hp: 170 }],
  });
  assert(notReady.ready === false && notReady.reason, 'Fehlendes Aktiv sollte ready=false liefern');

  // 3b. Mid-game turn with Professor's Research + Energy + Attack
  const res1 = PLive.advise({
    myDeck: enteiDeck,
    turn: 4,
    energyAvailable: true,
    currentEnergy: 1,
    myBoard: [
      { q: entei.q, hp: 140, energy: [1] },
      { q: charmander.q, hp: 60, energy: [] },
      null,
      null,
    ],
    myHand: [oak.q, charmander.q],
    oppBoard: [{ q: megaAbsol.q, hp: 170, energy: [6] }, null, null, null],
    oppSeen: [megaAbsol.q],
    oppHandCount: 4,
  });
  assert(res1.ready === true, 'advise() sollte ready=true liefern');
  assert(res1.winChance > 0 && res1.winChance < 1, `Ungültige Siegchance: ${res1.winChance}`);
  assert(res1.bestAction && res1.bestAction.label.length > 3, 'Keine beste Aktion geliefert');
  assert(res1.ms < 3000, `advise() zu langsam: ${res1.ms}ms`);
  console.log(`ok Zugvorschlag 1 (${res1.ms}ms, ${Math.round(res1.winChance * 100)}%): ${res1.steps.map(s => s.label).join(' → ')}`);

  // 3c. Lethal attack available immediately
  const res2 = PLive.advise({
    myDeck: enteiDeck,
    turn: 6,
    energyAvailable: false,
    myBoard: [{ q: entei.q, hp: 140, energy: [1, 1, 1, 1] }, null, null, null],
    myHand: [],
    oppBoard: [{ q: megaAbsol.q, hp: 60, energy: [6, 6] }, null, null, null],
    oppSeen: [megaAbsol.q],
    oppHandCount: 3,
  });
  assert(res2.ready === true && res2.bestAction.type === 'attack', `Erwartete Angriff bei Lethal, bekam ${JSON.stringify(res2.bestAction)}`);
  console.log(`ok Zugvorschlag 2 (Lethal, ${res2.ms}ms, ${Math.round(res2.winChance * 100)}%): ${res2.bestAction.label}`);

  // 3d. Turn 2 rule: NO evolution on turns 1-2
  const charmeleon = byName('Glutexo');
  const charizard = byName('Glurak');
  const resTurn2 = PLive.advise({
    myDeck: enteiDeck,
    turn: 2,
    energyAvailable: false,
    myBoard: [{ q: entei.q, hp: 140, energy: [1] }, { q: charmander.q, hp: 60, energy: [] }, null, null],
    myHand: [charmeleon.q],
    oppBoard: [{ q: megaAbsol.q, hp: 170, energy: [] }, null, null, null],
    oppSeen: [megaAbsol.q],
  });
  assert(resTurn2.steps.every(s => s.type !== 'evo' && s.type !== 'candy'), `Keine Entwicklung in Zug 2 erlaubt: ${JSON.stringify(resTurn2.steps)}`);

  // 3e. Same-turn justPlayed rule: NO evolution on a Pokémon played/evolved this turn
  const resJustPlayed = PLive.advise({
    myDeck: enteiDeck,
    turn: 4,
    energyAvailable: false,
    myBoard: [{ q: entei.q, hp: 140, energy: [1] }, { q: charmeleon.q, hp: 90, energy: [], justPlayed: true }, null, null],
    myHand: [charizard.q],
    oppBoard: [{ q: megaAbsol.q, hp: 170, energy: [6] }, null, null, null],
    oppSeen: [megaAbsol.q],
  });
  assert(resJustPlayed.steps.every(s => s.type !== 'evo' && s.type !== 'candy'), `Keine Entwicklung am selben Zug erlaubt: ${JSON.stringify(resJustPlayed.steps)}`);

  // 3f. Supporter & Energy used rule: NO supporter or energy when used
  const resUsed = PLive.advise({
    myDeck: enteiDeck,
    turn: 4,
    energyAvailable: false,
    supporterUsed: true,
    myBoard: [{ q: entei.q, hp: 140, energy: [1] }, null, null, null],
    myHand: [oak.q],
    oppBoard: [{ q: megaAbsol.q, hp: 170, energy: [6] }, null, null, null],
    oppSeen: [megaAbsol.q],
  });
  assert(resUsed.steps.every(s => s.type !== 'trainer' && s.type !== 'energy'), `Keine U-Karte/Energie erlaubt wenn verbraucht: ${JSON.stringify(resUsed.steps)}`);
  console.log('ok Regelprüfungen (Zug 1/2, selbiger Zug, U-Karte/Energie verbraucht)');
}

// 4. Opponent Tracker analyzeOpponent() & searchGegnerCards()
{
  const byName = name => cards.find(c => c.n === name || c.d === name);
  const hoopa = byName('Hoopa ex') || byName('Hoopa-ex');
  const zobiris = byName('Mega Zobiris ex') || byName('Mega-Zobiris ex');
  const zyrus = byName('Zyrus');
  assert(hoopa && zobiris && zyrus, 'Testkarten für Gegner-Tracker fehlen');

  const a0 = PLive.analyzeOpponent([{ q: hoopa.q, count: 1 }, { q: zobiris.q, count: 1 }]);
  assert(a0.totalLists > 0, 'analyzeOpponent() sollte Listen für Hoopa ex + Mega-Zobiris ex finden');
  assert(a0.decks.length > 0, `Erwartete Deck-Vorhersage, bekam ${JSON.stringify(a0.decks)}`);
  const zyrus0 = a0.threats.find(t => t.de.includes('Zyrus'));
  assert(zyrus0 && zyrus0.probRemaining > 0.5, `Erwartete wahrscheinlichen Zyrus, bekam ${JSON.stringify(zyrus0)}`);
  assert(zyrus0.probInHand > 0 && zyrus0.probInHand <= zyrus0.probRemaining, `Ungültige Hand-Chance: ${JSON.stringify(zyrus0)}`);
  assert(a0.totalPlayed === 2 && typeof a0.metaDate === 'string', `totalPlayed/metaDate fehlt: ${JSON.stringify(a0)}`);

  const a1 = PLive.analyzeOpponent([{ q: hoopa.q, count: 1 }, { q: zobiris.q, count: 1 }, { q: zyrus.q, count: 1 }]);
  const zyrus1 = a1.threats.find(t => t.de.includes('Zyrus'));
  assert(!zyrus1 || zyrus1.expRemaining <= zyrus0.expRemaining, 'Nach 1× Zyrus muss erwartete Restmenge sinken');

  const a2 = PLive.analyzeOpponent([{ q: hoopa.q, count: 1 }, { q: zobiris.q, count: 1 }, { q: zyrus.q, count: 2 }]);
  const zyrus2 = a2.threats.find(t => t.de.includes('Zyrus'));
  assert(!zyrus2, `Nach 2× Zyrus darf kein Zyrus mehr als Rest-Bedrohung erscheinen: ${JSON.stringify(zyrus2)}`);
  assert(a2.exhausted.some(e => e.de.includes('Zyrus')), 'Nach 2× Zyrus muss Zyrus in exhausted erscheinen');

  const searchRes = PLive.searchGegnerCards('zyr');
  assert(searchRes.some(r => r.de.includes('Zyrus')), `searchGegnerCards('zyr') sollte Zyrus finden: ${JSON.stringify(searchRes)}`);

  // 4b. Filter, HP-aware ex disambiguation & Meta preference
  assert(PLive.extractCardsFromOcrLines(['Froxy'], { filter: 'trainer' }).length === 0, 'filter=trainer darf kein Pokémon liefern');
  assert(PLive.extractCardsFromOcrLines(['Forschung des Professors'], { filter: 'pokemon' }).length === 0, 'filter=pokemon darf keinen Trainer liefern');
  const q170 = PLive.extractCardsFromOcrLines(['Quajutsu'], { filter: 'pokemon', hp: 170 });
  assert(q170.length > 0 && q170[0].hp === 170 && q170[0].de.includes('ex'), `Erwartete Quajutsu ex (170 KP), bekam ${JSON.stringify(q170)}`);
  const perla = PLive.extractCardsFromOcrLines(['Perla'], { preferMeta: true });
  assert(perla.length > 0 && perla[0].de === 'Perla' && perla[0].isTrainer, `Erwartete Trainer Perla statt Paras, bekam ${JSON.stringify(perla)}`);

  // 4c. Energy filter eliminates impossible decks (Froxy + Darkness != Mega Altaria Psychic)
  const froxy = byName('Froxy');
  assert(froxy, 'Froxy fehlt');
  const froxyDark = PLive.analyzeOpponent([{ q: froxy.q, count: 1 }], 6);
  assert(froxyDark.decks.length > 0, 'Erwartete Decks für Froxy + Finsternis');
  assert(!froxyDark.decks.some(d => d.name.includes('Altaria')), `Altaria darf bei Finsternis-Energie nicht erscheinen: ${JSON.stringify(froxyDark.decks)}`);
  assert(froxyDark.decks[0].energy === 6, `Top-Deck muss Finsternis (6) sein, bekam ${JSON.stringify(froxyDark.decks[0])}`);

  // 4d. Damaged ex Pokémon (current HP < max HP) & Stadium filter
  const dmgMimigma = PLive.extractCardsFromOcrLines(['Mimigma ex'], { filter: 'pokemon', hp: 60 });
  assert(dmgMimigma.length > 0 && dmgMimigma[0].de === 'Mimigma ex', `Beschädigtes Mimigma ex muss Mimigma ex bleiben, bekam ${JSON.stringify(dmgMimigma)}`);
  const stadOk = PLive.extractCardsFromOcrLines(['Geheimnisvoller Platz'], { filter: 'stadium' });
  assert(stadOk.length > 0 && stadOk[0].de === 'Geheimnisvoller Platz', `Erwartete Stadion Geheimnisvoller Platz, bekam ${JSON.stringify(stadOk)}`);
  assert(PLive.extractCardsFromOcrLines(['Zyrus'], { filter: 'stadium' }).length === 0, 'filter=stadium darf keinen Unterstützer liefern');

  console.log(`ok Gegner-Tracker: ${a0.decks[0].name} (${Math.round(a0.decks[0].prob * 100)}%, ${a0.totalLists} Listen)`);
}

console.log('Alle Live-Tests bestanden.');
