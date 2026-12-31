/* Prüft die neue Seite #analyse (alle Kerne x Champion + Top 3 Alternativen, alle QR-Codes per jsQR),
   QR-Zoom, Theme-Toggle, Deck-Filter auf #decks sowie 360px/390px/1280px ohne Überstand. */
const path = require('path');
const fs = require('fs');
const { chromium } = require('playwright');
const WURZEL = path.resolve(__dirname, '..') + '/';
const A = require('../sim/lib.js');
const ANA = JSON.parse(fs.readFileSync(WURZEL + 'app/analyse.json', 'utf8'));

(async () => {
  const b = await chromium.launch();
  const er = [];
  let ok = 0;

  // 1) 390x844 Mobile-Check + alle Analyse-Decks & QR-Codes
  const c = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p = await c.newPage();
  p.on('pageerror', e => er.push('FEHLER ' + e.message));
  p.on('console', m => { if (m.type() === 'error') er.push('konsole ' + m.text()); });

  await p.goto('http://localhost:8123/index.html#analyse');
  await p.waitForSelector('.kcard');
  await p.addScriptTag({ content: fs.readFileSync(WURZEL + 'node_modules/jsqr/dist/jsQR.js', 'utf8') });

  for (let ki = 0; ki < ANA.kerne.length; ki++) {
    await p.click(`.kcard[data-v="${ki}"]`);
    await p.waitForTimeout(100);
    const k = ANA.kerne[ki];
    for (let vi = 0; vi < k.listen.length; vi++) {
      await p.click(`.vtb[data-v="${vi}"]`);
      const v = k.listen[vi];
      await p.waitForFunction(n => document.querySelector('.hero h1')?.textContent === n, v.name, { timeout: 5000 });
      const r = await p.evaluate(async () => {
        const im = document.querySelector('.hero .qr img');
        await im.decode();
        const cv = document.createElement('canvas');
        cv.width = im.naturalWidth; cv.height = im.naturalHeight;
        const x = cv.getContext('2d');
        x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height);
        x.drawImage(im, 0, 0);
        const q = jsQR(x.getImageData(0, 0, cv.width, cv.height).data, cv.width, cv.height);
        return {
          t: q && q.data,
          over: document.documentElement.scrollWidth - innerWidth,
          hasSta: !!document.querySelector('.sta tbody tr'),
          hasMeta: !!document.querySelector('.dmeta'),
          hasDiff: !!document.querySelector('.diffbar')
        };
      });
      if (!r.t) throw new Error(`${v.name}: QR nicht lesbar`);
      const z = A.parse(r.t);
      const got = z.t.concat(z.p).sort((a, b) => a - b).join();
      const want = v.q.slice().sort((a, b) => a - b).join();
      if (got !== want) throw new Error(`${v.name}: Karten weichen ab`);
      if (z.e.map(x => A.EB[x]).join() !== v.ez.join()) throw new Error(`${v.name}: Energie weicht ab`);
      if (r.over > 0) throw new Error(`${v.name}: Überstand ${r.over}px`);
      if ((k.starters.length && !r.hasSta) || !r.hasMeta) throw new Error(`${v.name}: Starter-Tabelle oder Meta-Leiste fehlt`);
      if (vi > 0 && !r.hasDiff) throw new Error(`${v.name}: Diff-Balken fehlt bei Alternative`);
      ok++;
    }
  }

  // 2) QR-Zoom Dialog testen
  await p.click('.hero .qr img');
  await p.waitForSelector('#dlg[open] .qrz img');
  await p.click('#dlg [data-act=close]');
  await p.waitForTimeout(100);

  // 3) Theme-Toggle testen (auto -> dark -> light -> auto)
  await p.click('[data-act=theme]');
  if (await p.evaluate(() => document.documentElement.dataset.theme) !== 'dark') throw new Error('Theme dark fehlt');
  await p.click('[data-act=theme]');
  if (await p.evaluate(() => document.documentElement.dataset.theme) !== 'light') throw new Error('Theme light fehlt');
  await p.click('[data-act=theme]');
  if (await p.evaluate(() => 'theme' in document.documentElement.dataset)) throw new Error('Theme auto fehlt');

  // 4) #decks Filter & 360px Mobile-Breite prüfen
  await p.goto('http://localhost:8123/index.html#decks');
  await p.waitForSelector('#dq');
  await p.fill('#dq', 'Suicune');
  await p.waitForTimeout(100);
  const fcnt = await p.locator('#dlist .row').count();
  if (fcnt < 1) throw new Error('#decks Suche liefert keine Treffer');
  await p.click('[data-act=dclr]');

  await p.setViewportSize({ width: 360, height: 800 });
  for (const h of ['decks', 'analyse']) {
    await p.goto('http://localhost:8123/index.html#' + h);
    await p.waitForTimeout(250);
    const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (over > 0) throw new Error(`360px Überstand auf #${h}: ${over}px`);
  }

  // 5) 1280x900 Desktop Dark-Check
  const dc = await b.newContext({ viewport: { width: 1280, height: 900 }, colorScheme: 'dark' });
  const dp = await dc.newPage();
  dp.on('pageerror', e => er.push('FEHLER ' + e.message));
  await dp.goto('http://localhost:8123/index.html#analyse');
  await dp.waitForSelector('.kcard');
  const dOver = await dp.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  if (dOver > 0) throw new Error(`Desktop Überstand: ${dOver}px`);

  console.log(`${ok} von ${ANA.kerne.reduce((s,k)=>s+k.listen.length,0)} Analyse-Decks in Ordnung`);
  console.log(er.join(' | ') || 'ohne Fehler');
  if (er.length) process.exitCode = 1;
  await b.close();
})().catch(e => { console.log('Abbruch:', e.message); process.exit(1); });
