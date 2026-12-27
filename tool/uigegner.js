/* Prüft „Gegner erkennen“ im Browser: node uigegner.js [Listen je Breite] ; braucht den Webserver auf 8123.
   Für zufällige echte Listen werden nacheinander Pokémon angetippt. Das richtige Deck muss am Ende oben oder unter den ersten drei stehen, alle Prozentwerte müssen zu den Listen passen. */
const { chromium } = require('playwright'), fs = require('fs'), APP = require('path').resolve(__dirname, '..') + '/app/';
const G = JSON.parse(fs.readFileSync(APP + 'gegner.json')), C = new Map(JSON.parse(fs.readFileSync(APP + 'cards.json')).map(c => [c.q, c])), DECKS = JSON.parse(fs.readFileSync(APP + 'decks.json')), N = +process.argv[2] || 12;
(async () => {
  const b = await chromium.launch(), er = []; let gut = 0, unter3 = 0, ges = 0, z = 11; const r = n => { z = (Math.imul(z, 1103515245) + 12345) & 0x7fffffff; return (z >> 8) % n; };
  for (const [w, farbe] of [[360, 'light'], [1280, 'dark']]) {
    const k = await b.newContext({ viewport: { width: w, height: 800 }, colorScheme: farbe }), p = await k.newPage(), wo = t => er.push(w + ' px: ' + t);
    p.on('pageerror', e => wo('Fehler ' + e)); p.on('console', m => { if (m.type() === 'error' && !/font|ERR_/i.test(m.text())) wo(m.text()); });
    await p.goto('http://localhost:8123/#meta'); await p.waitForSelector('a[href="#gegner"]'); await p.click('a[href="#gegner"]'); await p.waitForSelector('[data-act=gg]');
    if (await p.locator('nav a[aria-current=page]').innerText() !== 'Meta') wo('Meta ist oben nicht markiert');
    if (await p.locator('#gwahl .chip').count() !== 18) wo('am Anfang nicht 18 Pokémon');
    const lies = () => p.evaluate(() => ({ d: [...document.querySelectorAll('#gwahl .row')].filter(e => !e.closest('#gres')).map(e => [e.querySelector('strong').innerText, parseInt(e.querySelector('.pc').innerText)]), t: [...document.querySelectorAll('#gaus .row')].map(e => [+e.dataset.q, parseInt(e.querySelector('.pc').innerText)]), a: document.querySelector('#main').innerText, br: document.documentElement.scrollWidth, hoch: Math.min(...[...document.querySelectorAll('#gwahl .chip')].map(e => e.getBoundingClientRect().height)) }));
    const tipp = async q => { const e = p.locator(`#gwahl .chips [data-act=gg][data-q="${q}"]`); if (await e.count()) await e.first().click(); else { await p.fill('#gq', C.get(q).d || C.get(q).n); const x = p.locator(`#gres [data-q="${q}"]`); if (!(await x.count())) return wo('Suche findet nicht ' + C.get(q).d); await x.click(); } await p.waitForTimeout(30); };
    for (let i = 0; i < N; i++) {
      let s = r(G.n), l; for (l of G.l) if ((s -= l[0]) < 0) break; const mon = l.slice(2).map(x => G.k[x >> 1]).filter(q => !C.get(q).u).sort((a, c) => C.get(a).s - C.get(c).s), seh = []; if (await p.locator('[data-act=ggweg]').count()) await p.click('[data-act=ggweg]');
      while (mon.length && seh.length < 3) { const q = mon.splice(r(Math.min(mon.length, 3)), 1)[0]; seh.push(q); await tipp(q);
        const x = await lies(), M = G.l.filter(y => seh.every(q => y.slice(2).some(c => G.k[c >> 1] === q))), n = M.reduce((a, y) => a + y[0], 0), was = seh.map(q => C.get(q).d).join(', ');
        if (/undefined|NaN|\bnull\b|\[object|Infinity/.test(x.a)) wo(was + ': kaputter Text'); if (x.br > w) wo(was + ': Seite breiter als der Bildschirm'); if (x.hoch < 43.5) wo(was + ': Chip zu niedrig');
        const zd = new Map(); M.forEach(y => zd.set(y[1], (zd.get(y[1]) || 0) + y[0])); const soll = Math.max(...zd.values()); if (!x.d.length || x.d[0][1] !== Math.round(100 * soll / (n + 1))) wo(`${was}: erstes Deck ${x.d[0]}, erwartet ${Math.round(100 * soll / (n + 1))}`);
        for (const [q, a] of x.t) { const y = Math.round(100 * M.reduce((s, y) => s + (y.slice(2).some(c => G.k[c >> 1] === q) ? y[0] : 0), 0) / n); if (Math.abs(y - a) > 1) wo(`${was}: ${C.get(q).d} ${a} statt ${y}`); }
        if (seh.length === 3 || !mon.length) { ges++; gut += x.d[0][0] === G.d[l[1]][0]; unter3 += x.d.some(d => d[0] === G.d[l[1]][0]); } } }
    /* eigenes Deck, Neuladen, Karte öffnen, Deck öffnen und zurück */
    const f = G.d.find(d => d[1]), deck = G.d.indexOf(f), l = G.l.find(l => l[1] === deck), q = l.slice(2).map(x => G.k[x >> 1]).filter(q => !C.get(q).u)[0]; await p.click('[data-act=ggweg]'); await tipp(q); await p.selectOption('#gd', DECKS[3].id); if (!/Siegchance: \d+/.test(await p.innerText('#gwahl'))) wo('keine Siegchance fürs eigene Deck');
    await p.reload(); await p.waitForSelector('#ges'); if (await p.locator('#ges [data-act=gg]').getAttribute('data-q') !== String(q)) wo('Auswahl nach dem Neuladen weg'); if (await p.inputValue('#gd') !== DECKS[3].id) wo('eigenes Deck nach dem Neuladen weg');
    await p.locator('#gaus .row').first().click(); if (!(await p.locator('#dlg[open]').count())) wo('Karte öffnet sich nicht'); await p.keyboard.press('Escape');
    const ziel = await p.locator('#gwahl .row[data-id]').first().getAttribute('data-id'); await p.locator('#gwahl .row[data-id]').first().click(); await p.waitForTimeout(100); if (!p.url().endsWith('/' + ziel)) wo('Deck öffnet sich nicht'); await p.goBack(); await p.waitForSelector('#ges');
    await p.goto('http://localhost:8123/#decks/' + DECKS[7].id); await p.waitForSelector(`.hero[data-id="${DECKS[7].id}"]`); await p.click('[data-act=geg]'); await p.waitForSelector('#gd'); if (await p.inputValue('#gd') !== DECKS[7].id || !p.url().endsWith('#gegner')) wo('Knopf auf der Deckseite wählt das Deck nicht');
    await p.fill('#gq', 'zzzz'); if (!/In keiner aktuellen/.test(await p.innerText('#gres'))) wo('leere Suche ohne Hinweis'); await p.screenshot({ path: __dirname + `/shots/gegner_${w}.png`, fullPage: true }); await k.close();
  }
  await b.close(); console.log(`${ges} Listen geprüft, richtiges Deck nach bis zu drei Pokémon in ${gut} Fällen vorn, in ${unter3} unter den ersten drei`); if (gut < ges * 0.6) er.push('zu selten richtig'); console.log(er.length ? er.slice(0, 15).join('\n') : 'ohne Fehler'); process.exit(er.length ? 1 : 0);
})();
