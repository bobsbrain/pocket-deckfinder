# Hinweise für die Arbeit an diesem Projekt

Antworten, Oberfläche und Texte sind auf Deutsch. Kartennamen immer mit dem deutschen Namen aus `app/cards.json` (Feld `d`). Ziel des Projekts: neue und bewährte Decks für Pokémon-Sammelkartenspiel-Pocket finden, ehrlich bewerten und als QR-Code ausgeben.

## Regeln, auf die sich alles stützt

20 Karten, höchstens 2 gleichen Namens, 3 Punkte zum Sieg (normales Pokémon 1, ex 2, Mega ex 3), Bank mit 3 Plätzen, Starthand 5 Karten mit mindestens einem Basis-Pokémon. Wer anfängt, bekommt im ersten Zug keine Energie. In den ersten beiden Zügen keine Entwicklung. Pro Zug ein Unterstützer, ein Stadion, ein Rückzug. Schwäche +20.

## Nummern und Formate

- Energie im Simulator (`ez`, `t`): 0 Pflanze, 1 Feuer, 2 Wasser, 3 Elektro, 4 Psycho, 5 Kampf, 6 Finsternis, 7 Metall. Im Deckcode steht jeweils eins mehr (1 bis 8). Nie Drache (10) schreiben, das Spiel stürzt damit im Kampf ab.
- `app/cards.json`: eine Karte je Zeile. `q` Nummer, `n` englisch, `d` deutsch, `h` KP, `s` Entwicklungsstufe, `t` Typ (8 farblos, 9 Drache), `r` Rückzug, `f` entwickelt sich aus, `w` Schwäche, `a` Fähigkeit, `m` Attacken, `u` Trainerart, `x` Textnummer. Texte liegen in `app/texts.json` als [englisch, deutsch].
- Turnierlisten in `data/ltcg/alle.json` (C1, C2) und `alle_alt.json` (B3 bis B4b): `L` = [Set, Deck, Spieler, 20 Karten, Datum, Teilnehmer, Platz, Siege, Niederlagen, Unentschieden, Energien, Turnier], `M` = [Liste A, Liste B, Ergebnis]. Deck und Karten können `null` sein.
- `umf*.json` (Ergebnis von `sim/umfeld.js`): Schlüssel `Karten|Energie`, darin `by` = {Gegner: [Siege, Partien]} und `z` = Zählwerk (Start, Tempo).

## Simulator

- Standard-KI: Netz `data/v5d.json` mit `CFG='{"beam":14,"depth":10,"smp":2,"maxN":1000,"ds":4,"ef":7,"nch":1,"mz":3}'`. Zweite KI zur Gegenprobe: `LWF=v5b.json` mit `{"beam":8,"depth":10,"smp":2,"maxN":500,"ds":4,"ef":7,"nch":1,"mz":3}`. Endwerte immer aus beiden mitteln (`pool7.py`, `bewertung.py`).
- Umgebungsvariablen von `umfeld.js`: `CFG`, `LWF`, `SEED`, `W` (Prozessorkerne).
- Nach Änderungen an Regeln oder Karten: `npm test`. Neue Karteneffekte bekommen einen Test in `sim/effekt_neu_test.js`, geprüft gegen den deutschen Kartentext.
- `sim/engine.js`, `trainers.js` und `play.js` verweisen auf die Dateien in `app/`. Es gibt nur diese eine Fassung.

## Bewertung der Decks

- `modell6.py` eicht den Simulator an rund 130.000 echten Partien (`eichung6.json`). `vorhersage6.py` rechnet Simulatorwerte in Siegquoten gegen das heutige Feld um.
- Neue Decks: `bewertung.py` zieht einen Punkt ab (gemessen an 491 seltenen Turnierdecks, die nicht in der Eichung stecken) und schrumpft Ausreißer. Unsicherheit etwa ±1,6 Punkte. Mittelwert und Streuung der Grundgesamtheit misst `mutau.py` an allen feinabgestimmten Listen (`mutau.json`), es läuft in `bewerten.sh` mit.
- Seltene Turnierdecks zeigen je Pokémon, wo der Simulator zu gut oder zu schlecht liegt (`seltenpkm.py` -> `wn` und `wt` in `eichung6.json`). Diese Werte gelten nur für Decks außerhalb der Eichung. `wt` nennt die Energietypen, in denen ein Pokémon in echten Listen vorkam; ein positiver Wert zählt nur dort.
- Den Turnierwert eines bekannten Decks (`META.own`) bekommt eine Liste nur, wenn auch ihre übrigen Pokémon dort üblich sind (`zusatz.py`, mindestens 10 Prozent der Listen). Listen mit ungewöhnlichen Zusätzen schnitten in echten Turnieren im Schnitt 3,7 ±0,4 Punkte schlechter ab. Sie zählen deshalb als unbekanntes Deck (`bekannt` in `app.js`).
- Vorwärtsprobe für viele Stichtage (`rollend.py`, etwa 5 Minuten): Die Eichung sieht nur ältere Partien und sagt die nächsten vier Tage vorher. Damit sind die Einstellungen in `modell6.py` (`SDS`, `SKILLSD` 0,28) gewählt. Stand 28. Dezember 2026: 51 Stichtage, rund 99.000 Partien, Steigung je Deck 0,93 ±0,05, Duelle 0,98, Können 0,97. `rollfehler.py` trennt davon den Zufall: Die Vorhersage für ein bekanntes Deck liegt im Schnitt 2,0 Punkte daneben. Die angezeigte Unsicherheit (`se`) muss dazu passen. Mit den alten Einstellungen zählte der eigene Turnierwert eines Decks etwa dreimal zu stark. Eine stärkere Gewichtung der jüngsten Tage bringt nichts.
- `vorwaerts.py` (läuft in `erneuern.sh` mit) prüft nur die jüngsten Tage. Ein einzelner Zeitraum schwankt stark: vom 24. bis 27. Dezember lag die Vorhersage 3,6 Punkte daneben bei 2,4 durch Zufall, einen Tag früher begonnen (noch mit den alten Einstellungen) 2,5 bei 2,3. Erst wenn `rollend.py` schlechter wird, stimmt etwas mit der Eichung nicht.
- Auswahlglück prüfen: Die Besten einer Suche immer mit neuem `SEED` nachspielen, bevor sie ins Tool kommen.
- Gruppen im Tool, `build_v2.js` zählt sie selbst aus: **nie** (Bereich „Neue Decks“, alle End-Pokémon zusammen in keiner Turnierliste seit Oktober 2025), **selten** (ebenda, in höchstens 100 Listen), **tipp** (Comeback, früher öfter gespielt, steht unter „Decks“). „Nie gespielt“ nie ohne diese Zählung behaupten. Gegenprobe: `haeufig.py` (nur seit B3).
- „Unangenehmstes Drittel“ (Beständigkeit) hängt von der Zahl der Partien ab. Nur Decks mit ähnlich vielen Partien vergleichen, neue Decks mit mindestens 180 je Gegner.
- Der Simulator kann kleine Änderungen an bekannten Meta-Listen nicht bewerten (`innen.py`, zuletzt Steigung −0,29 ±0,30). Solche Aussagen nie machen. Bei aufgefrischten Comebacks zählt der Vorsprung der neuen Liste im Simulator deshalb nur halb (`SIMT` in `bewertung.py`).
- Comebacks mit ihren bekannten Geschwistern vergleichen: `python3 geschwister.py`. Ein Deck, das in denselben Sets deutlich schwächer war als eine bekannte Fassung mit fast gleichen Pokémon, kommt nicht ins Tool. So fiel Mega Altaria mit Darkrai und Fluffeluff ohne Psiana heraus (2,7 ±1,6 Punkte schwächer als mit Psiana).

## Schon geprüft und verworfen

Mehr gute Trainer als üblich helfen nicht. Kein Deck belohnt gutes Spiel messbar stärker als ein anderes. Decks mit vielen verschiedenen Pokémon werden nicht überschätzt. Neue Decks je Energie, Stand 27. Dezember 2026: Finsternis bis 55, Elektro bis 54, Psycho bis 54 (ohne Mega Altaria 51), Wasser bis 53, Kampf bis 51, Pflanze bis 49, Feuer und Metall nur um 45. Kapoera mit Mega Lucario verliert ohne Schlaf zu viele Duelle hoch. In echten Turnieren schwach waren Omot mit Hoopa und Mega Zobiris, Suicune mit Rattikarl, Palkia mit Ho-Oh, Baojian mit Plinfa. Seltene Turnierdecks mit guter Bilanz (`seltenreal.py`, 31 Kerne in `kand15.json`) halten im Simulator nicht mit: Nur Darkrai mit Fluffeluff und Milotic ex kam auf 51,6, alle anderen auf höchstens 50. Auch Turtok mit Lugia ex und Mauzi, am 27. Dezember Zweiter unter 171 Leuten, landet nur bei 48,8.

## Daten im Tool erneuern

**Alles in einem Lauf:** `tool/update_tournaments.sh` lädt neue Turniere, packt das Archiv neu und führt alle Schritte unten samt Prüfungen aus (`--skip-fetch`, `--fetch-only`, `--build-site <Ordner>`, `W=4`, `FORCE=1`). Der Workflow `update-tournaments.yml` macht das täglich um 04:15 UTC, schreibt nach `main` und erneuert die Seite. Vor eigenen Änderungen also immer erst `git fetch`. Welches Set gerade gilt und wie die Dateien heißen, steht zentral in `data/set_config.json` (gelesen über `data/ltcg/set_cfg.js` und `.py`).
**Rohdaten immer mit einchecken:** Wer `tournaments.json` ändert, muss auch `roh/rohdaten_c1_c2.tar.xz` neu packen. Sonst gelten Turniere als bekannt, deren Listen fehlen (so am 28. Dezember 2026 mit fünf Turnieren geschehen). `hol_neu.py` schließt solche Lücken jetzt selbst: laufendes Set ab 8 Spielern, das davor ab 32, wie in `hol.py`. Die kleinen älteren Turniere bleiben absichtlich draußen, darunter sind viele mit Sonderregeln.

1. In `data/ltcg`: `python3 hol_neu.py` (neue Turniere laden), `./erneuern.sh` (Eichung, Feld, Rangliste, Wochenprognose), `./bewerten.sh` (neue Decks und Comebacks). Kommt ein Deck neu ins Feld, meldet `feld.js` das: Dann vor `bewerten.sh` erst `./neue_gegner.sh` laufen lassen, es spielt in allen Ergebnisdateien nur die fehlenden Gegner nach (`nachspielen.js`, etwa 100 Partien je Sekunde). Ohne das bricht `bewertung.py` ab und `gem.json` bleibt leer.
2. Auswahl der neuen Decks steht in `data/ltcg/wahl7.json` (`Kern#Liste`), `endauswahl.py` schreibt daraus `neu2.json` und `tipp_modern.json`. Keine zwei Decks aufnehmen, die sich nur in einem Pokémon unterscheiden und gleich gespielt werden, sonst wird die Liste eintönig. Welche Comebacks erscheinen, steht in `WAHL` in `tool/texte_neu.js`.
3. Decktexte: `tool/texte2.js` (Meta), `texte_tipp.js` und `tipp_neu.js` (Comebacks und seltene Decks), `texte_neu.js` und `texte_vier.js` (neue Decks), Seite „Wissen“: `info2.js`. Zahlen nicht von Hand eintragen, sondern mit Platzhaltern, die `build_v2.js` füllt: `{S:Hoopa ex+Mega Absol ex}` (Turniersiege eines Paars), `{t.n}` und `{t.sp}` (Listen und Leute eines Comebacks), `{NK}` und `{P}` (geprüfte Kombinationen, Partien je neues Deck). Welche Energien wie weit kamen, rechnet `build_v2.js` selbst aus (`typ` in `meta.json`). Gesamtzahlen und Anteile für „Wissen“ kommen aus `zahlen8.py`.
4. In `tool`: `node build_v2.js`, `node ../sim/start.js "$PWD/start.json" 4000` (Startvergleich, rechnet nur neue oder geänderte Listen, etwa 40 Sekunden je Deck), `node wirkung.js "$PWD/wirkung.json" 6`, noch einmal `node build_v2.js`, dann `python3 werte_check.py`, `python3 textpruef.py` und `npm run test:ui`. Meldet der Bau „kein Startvergleich“ oder „keine Wirkung“, fehlt einer der beiden Läufe. Zum Schluss `node thumb.js` für das Vorschaubild (braucht `npm start`).

## Startvergleich, Gegnererkennung, Auswertung

- `sim/start.js` spielt dieselbe Starthand mit jedem möglichen Basis-Pokémon als aktivem Pokémon durch. `build_v2.js` macht daraus `sa` in `decks.json` (Tabelle „Womit anfangen?“, Tipp beim Selbstspielen). `textpruef.py` meldet Spieltipps, die ein deutlich schlechteres Startpokémon empfehlen.
- `en` in `decks.json` (Wohin mit den ersten drei Energien) zählt `wirkung.js` mit.
- `app/gegner.json` für die Seite `#gegner` baut `tool/gegner.js`, `build_v2.js` ruft es mit auf. Neue Trainerkarten, die den Gegner treffen oder einen K.o. verhindern, dort in `WIRKUNG` eintragen, geprüft gegen den Kartentext. `node gegner.js` nennt Trainerkarten ohne Eintrag. Die angezeigte Sicherheit ist Treffer durch (Listen + 1), das stimmt mit der echten Trefferquote überein.
- Auswertung nach dem Selbstspielen: `auswerten` in `app/film.js`. Verluste werden mit drei Vierteln angezeigt, weil Nachspielen im Schnitt so viel ergab (`tool/auswtest.js`, dort werden die unbekannten Karten des Gegners jedes Mal neu verteilt).

## Rangliste „Aufstieg“ und Ranked-Season

Die Rangliste „Aufstieg“ (`S.env.mode==='rang'` in `app.js`) rechnet aus Siegquote, Serienbonus (+3, +6, +9, +12) und Spieldauer aus, wie viele Partien und Stunden ein Deck bis zum Meisterball braucht und was es im Meisterball je Partie bringt. Die Regeln stehen in `punkte()`, der Zeitraum der Season in der Konstante `SEASON`. Beides vor jeder neuen Season prüfen: Beginn und Ende, Punktgrenze des Meisterballs (C2: 930), Punktabzug bei Niederlagen. `tool/uiaufstieg.js` spielt den Aufstieg nach und vergleicht.

## Limitierter Kampf (eingeschränkter Kartenpool)

- Seite `#limit` und Hinweis auf „Decks“ erscheinen nur, wenn es `app/limit.json` gibt, und nur bis zum Ende des Zeitraums darin. Bauen: `tool/limit.js` aus `data/ltcg/lim/` und `tool/texte_limit.js`.
- `data/ltcg/lim/pool.json`: erlaubte Karten. `c1.json`: 303 echte Listen und 1.526 Einzelspiele vom Turnier „Dual Fusion only“ (14. November 2026), der einzigen großen Quelle für dieses Format. `vorwissen.json`: Einsatz der Trainerkarten dort.
- `F.setPool(Liste)` in `app/finder.js` beschränkt Finder und Optimierer auf einen Kartenpool, `setPool(null)` hebt es auf.
- Schalter „Format“ in Finder, Deckbauer und Sammlung (`S.lim`, `limMod()` in `app.js`), nur sichtbar bis zum Ende des Events: nur erlaubte Karten, Gegner `LIM.f`, eigene Eichung `limEich`, eigene Arbeiter `sim(1)`. Nicht erlaubte Karten zählen wie fehlende (`habF`). Die Daten dafür stehen auch in `limit.json`: `e` Eichung, `k` Vorschläge, `pr` übliche Trainerkarten, `net` eigenes Netz, je Gegner `a` und `o`. `build_v2.js` schreibt `lim` in `meta.json`, nur dann lädt die Seite `limit.json`.
- Ablauf: `sim/limsuche.js` sucht Kombinationen im Pool und nennt am Ende, wie viele verschiedene es wirklich gespielt hat (nur diese Zahl darf als „geprüft“ ins Tool, `KEYS=<Datei>` schreibt sie auf, um mehrere Läufe zu vereinigen), `lim/finderkerne.py` macht daraus die Vorschläge im Finder, `sim/limlisten.js` stimmt Listen ab. `lim/feldbau.py neue.json` baut das Feld der Gegner: 40 Prozent echte Decks vom November aus `c1_kerne.json`, 50 Prozent Decks mit neuen Karten, 10 Prozent die drei Leihdecks aus `leih.json`. Diese Anteile sind geschätzt. Leihdecks enthalten Karten außerhalb des Pools (Kennzeichen `leih`). Offiziell gelten sie in allen Kampfarten, für den Limitierten Kampf selbst ist das nicht ausdrücklich bestätigt. `sim/umfeld.js` (Kandidaten) und `sim/simpaare.js` (Gegner untereinander) spielen mit neuem `SEED`, `lim/wert.py` rechnet das mit `eichung.json` in Siegquoten um. Danach `tool/limit.js`, `LIMIT=1 node ../sim/start.js …/lim/start.json 4000`, `LIMIT=1 node wirkung.js …/lim/wirkung.json 6`, noch einmal `limit.js`, dann `build_v2.js`.
- `lim/eichung.py <Kerne> <Partien aus simpaare.js>` eicht den Simulator an den echten Einzelspielen und nennt den Gewinn gegenüber einer Rechnung ohne Simulator. Daran neue Netze messen, nicht nur am direkten Vergleich der KIs.
- `sim/limlernen.sh` trainiert die KI auf den Pool nach (Übungsdecks: `lim/uebungsdecks.py`). Alle Karteneffekte des Pools prüft `sim/effekt_lim_test.js`. Browsertests: `tool/uilimit.js` (Seite) und `tool/uilimfind.js` (Finder und Deckbauer).
- Eigene KI für diesen Pool: `data/v5m.json` (Feld `fx` 24 schaltet zwei Korrekturen in `app/play.js` ein: schlafende oder geschützte aktive Pokémon entwickeln sich nicht mehr automatisch, Ausrüstungen gehen auch an Pokémon, bei denen nur zählt, dass eine angelegt ist). Im direkten Duell 51,5 ±1,2 Prozent gegen `v5l.json`. `eichung.json` gehört zum Mittel aus beiden Netzen (`c1_sim_v5l.json` und `c1_sim_v5m.json`, Decks `c1_feld26.json`, Paarungen `c1_paare26.json`), darum Endwerte immer mit beiden Netzen spielen. Gewinn gegenüber einer Rechnung ohne Simulator: 28,9, mit nur einem Netz 26,6 bis 26,8.
- `sim/ordnung.js` misst, wie gut ein Netz die Züge desselben Moments sortiert, `sim/ausspiel.js` erzeugt Übungsstellungen durch Ausspielen, `ply2` und `t2` in `play.js` schauen zwei und drei Züge weit.
- Bekannte Schwäche: Decks mit Mimigma und Knuddeluff gewinnen im Simulator rund 27 bis 38 Prozent, im echten Turnier waren es 57,8 (64 Spiele). Mehr Vorausschau hilft nur, wenn eine Seite sie allein hat. Die Eichung gleicht das je Pokémon teilweise aus.

### Stand vom 28. Dezember 2026: noch nicht fertig

Der Limitierte Kampf ist gebaut, aber nicht freigeschaltet: `app/limit.json` fehlt, darum zeigt die Seite nichts davon. Das Event läuft vom 1. Januar 2027, 7 Uhr, bis 15. Januar, 6:59 Uhr (deutsche Zeit). Offen in dieser Reihenfolge:

1. `sim/limkette.sh` (etwa 50 Minuten): Listen der neuen Gegner, Feld, Suche. Kurze Probe mit `KURZ=1` lief durch, der volle Lauf noch nie.
2. Beste Kombinationen mit `sim/limlisten.js` abstimmen, dann mit neuem `SEED` und beiden Netzen gegen das Feld spielen (`sim/umfeld.js`, `sim/simpaare.js`), `lim/wert.py`, `lim/finderkerne.py` (Zahl der Kombinationen aus `keys.json`).
3. `WAHL` und `DECKS` in `tool/texte_limit.js` schreiben (noch leer), `node tool/netzpack.js data/v5m.json app/weights_lim.json`, Seite bauen wie oben.
4. Alle Browsertests (`tool/alle_tests.sh`), denn seit den Änderungen an `app.js`, `engine.js` und `play.js` lief nur `npm test`. Erst danach Seite und Artifact aktualisieren.

Erlaubte Trainerkarten: Offiziell heißt es nur „bestimmte Trainerkarten“. Die sieben in `pool.json` stammen vom Vorgänger-Event (C1) und sollten zum Start geprüft werden.

## Booster, Teilen, Sammlung

- `app/sets.json` nennt bei Sets mit mehreren Boostern als fünften Eintrag, welche Karte in welchem steckt. `python3 -I data/booster.py <cards.json von flibustier>` schreibt ihn; neue Boosternamen dort in `NAME` übersetzen. Die Deluxepacks (A4b, B4b) und SP1 gelten als zeitlich begrenzt und zählen in `app.js` (`KURZ`) nicht als Quelle.
- „Teilen“ verschickt das QR-Bild und einen Link `#bauen/<Deckcode>/<Name>` auf die öffentliche Seite. Der Link öffnet das Deck im Deckbauer, der alte Entwurf bleibt über „Rückgängig“ erreichbar.
- `S.hab` (gespeichert als `pdf.hab`) hält nur Karten fest, von denen weniger als zwei da sind; alles andere gilt als vorhanden. Seite `#sammlung`, Kartenfenster, Rangliste, Finder und Boosterübersicht benutzen dieselben Angaben.

## Neue Decks suchen

1. `sim/sweep9.js` prüft Zweier, Dreier und Vierer aus den stärksten Pokémon-Linien je Energie (`TOPT` legt fest, wie viele je Energie weiterkommen, `MENGE=<Datei>` schreibt nur die Kombinationen auf). Ergebnisse: `data/sweep*.json`. Zahl der verschiedenen Kombinationen von Hand in `data/ltcg/nk.json`.
2. `data/kerne9.py kerne` wählt die besten Kerne, `sim/opt4.js` stimmt je Kern vier Listen ab (`data/opt11.json`), `python3 kerne9.py finder` erneuert die Vorschläge im Finder.
3. `sim/umfeld.js` lässt die besten Listen mit neuem `SEED` und beiden KIs gegen das Feld spielen, `bewertung.py` rechnet daraus die Vorhersage. Für das Tool zählt nur ein letzter Lauf, der nicht für die Auswahl benutzt wurde (zuletzt `kand12.json`, `best12.json`, für die beiden Hoopa-Decks mit Darkrai ex `kand14.json`, `best14.json`).
4. `gross/` enthält Decks, die früher in über 420 Listen standen. `kernsim.py` überspringt solche, darum sind sie eigens geprüft.

### Eine einzelne Liste verbessern

`data/ltcg/listentest.py` (Anleitung im Kopf der Datei) tauscht in 1.500 Nachbarlisten zufällig 1 bis 3 Karten, `sim/listentest.js` spielt sie gegen das Feld, und eine Regression liest ab, was jede Karte bringt. `echt` stellt dieselbe Frage an echte Turnierlisten. Danach die besten Fassungen mit neuem `SEED` und beiden KIs direkt vergleichen (`direkt`).

Ergebnis für Entei ex mit Glurak (28. Dezember 2026): Von 43 Karten verbessert nur Schutz statt Regenbogenhöhle die Liste, und das hängt vom Gegner ab. Schutz ist stark gegen Suicune mit Turtok, im Spiegel und gegen Hoopa, schwach gegen Mega Altaria (wirkt nur auf Basis-Pokémon). Die Höhle ist stark gegen Mega Diancie und Mega Altaria, im Spiegel nutzt sie auch dem Gegner. Echte Partien reichen nicht, um das zu bestätigen. Der Simulator sagt echte Unterschiede zwischen Listen dieses Decks nur schwach voraus (Steigung 0,1 bis 0,3).

Sonderbonbon: Die KI setzte es immer sofort ein (`EVOFIX` 2), auch wenn Glutexo beim Entwickeln eine Energie brächte. Schalter 32 (`evoWahl` in `app/play.js`, also `ef` 39 statt 7) überlässt das der Suche. Er ist getestet, aber noch nicht Standard. Kein Deck im Tool oder im Feld ist betroffen, nur Listen mit Sonderbonbon und Glutexo, Phlegleon oder Amphizel.

Fünf Analyse-Kerne und Hoopa mit Darkrai und Mega Absol (31. Dezember 2026, rund 490.000 Partien): Suicune mit Mega Tohaido, Milotic mit Lugia, Entei mit Glurak und Hoopa mit Servol sind ausgereizt, kein Tausch hielt in frischen Partien. Gehalten haben nur zwei: Schutz statt X-Initiative bei Hoopa (+2 bis +4 im Simulator) und bei Mega Altaria mit Psiana Serena und ein zweiter Kleiner Ballon statt Wablu und Feldgebläse (+2). Weniger Pokébälle schaden immer; die schwache KI (beam 4) unterschätzt das, darum Vorschläge aus der Regression immer mit beam 8 nachspielen.

### Gibt es Decks mit 60 %? (31. Dezember 2026)

Nein. In acht Sets (B3 bis C2, rund 138.000 Partien) lag das beste Deck je Set nach Abzug der Spielstärke bei 52,8 bis 55,2 % gegen sein Feld, die höchste rohe Quote ab 300 Partien bei 58 %. 1.402 Listen (alle früheren Suchen, dazu 650 Zusammenstellungen aus echten Turnieren seit B4) gegen das heutige Feld gespielt, die besten 170 noch einmal, die besten sieben im Finale mit beiden KIs: höchstens 54,1 % erwartet (Suicune, Baojian, Servol, Giratina), gleichauf mit dem Favoriten der Analyse-Seite (53,9). 60 % erreichen Menschen, nicht Decks: 44 von 302 Leuten mit mindestens 100 Partien in C1 und C2.

### Seite „Analyse“ gegen echte Turniere prüfen

`tool/build_analyse.js` schreibt `app/analyse.json` aus Simulatorläufen, die nur auf dem Rechner des Nutzers liegen (hier nicht ausführbar). `wr` ist dort der rohe Simulatorwert und keine Prognose. `data/ltcg/analyse_echt.py` spielt jede Liste mit beiden KIs gegen das heutige Feld, rechnet die geeichte Turnierquote `tw` aus und zählt echte Turnierlisten mit genau denselben Pokémon (`real`, bereinigt `rw`). Läuft im Turnier-Update mit; `--nur` wertet ohne neue Partien aus. Nach einem neuen Lauf von `build_analyse.js` muss es noch einmal laufen, sonst zeigt die Seite nur Simulatorwerte. Der Kern `hoopa-absol` (`rang` 0, ★) kommt nicht aus `build_analyse.js`, sondern aus der Listensuche vom 31. Dezember; auch die Mega-Altaria-Liste unter `typen` ist von dort. Nach einem neuen Lauf von `build_analyse.js` beide wieder eintragen. Die fünf Event-Decks bekommen keine Turnierquote, weil sie zum Limitierten Kampf gehören.

### 990 Schaden in einem Angriff

`sim/schaden990.js`: Deck um Seedraking für die Statistik, nicht zum Gewinnen. Ergebnis und Erklärung stehen im Kopf der Datei.

### Welches Deck ist das beste? (Stand 28. Dezember 2026)

- Vorn liegen praktisch gleichauf Entei ex mit Glurak und Hoopa ex mit Mega Zobiris ex. Glurak hat kaum schlechte Paarungen und ist auch bei anderem Gegnerfeld gut. Hoopa ist stärker gegen Trikephalo, Mega Altaria und Entei, aber schwach gegen Dedenne mit Servol, Lucario und Rocara. Die Chance, dass ein bestimmtes Deck wirklich das beste ist, liegt für keines über etwa 15 Prozent.
- Beste gefundene Hoopa-Fassung: 2 Hoopa ex, je 1 Mega Zobiris ex, Darkrai ex und Servol ex, dazu Sabrina statt X-Initiative und Pokémon-Center-Dame (`#bauen/D5iWnpiWnpiWqJiWqJiXKpiXwJiXwJiX8piY4piaXpiapJiapJibgJiccJiccAUAD0YALv4AS74AUKAAUKABBw`). Diese Pokémon standen zusammen nur in 4 von 69.014 Turnierlisten.
- Unterschiede zwischen Listen desselben Decks sind in echten Partien klein (Streuung höchstens 1 bis 2 Punkte). Der Simulator sagt sie nur schwach voraus: Steigung 0,19 ±0,09 aus 2.792 Listen und 12.084 Partien (`listentest.py steigung`). Drei Punkte Vorsprung im Simulator sind also echt etwa ein halber.
- `echtrang.py` ordnet Pokémon-Zusammenstellungen nur nach echten Partien.
- `arch.js` lässt Energien weg, die kein Pokémon der Liste braucht. Vorher hatte Honweisel mit Pottrott durch den Eintrag eines Spielers fälschlich Metall dabei.

Der Finder bietet Trainerkarten eines Energietyps nur an, wenn das Deck ihn wirklich spielt (`trainerPool` in `app/finder.js`, Test `tool/pooltest.js`).

## Texte

Kurze, vollständige Sätze ohne Fachjargon und ohne Übertreibung. Jeden Spieltipp gegen den Kartentext prüfen (`python3 data/karten.py q <Nummer>`) und nur Karten nennen, die in der Liste stehen (`tool/textpruef.py`). Unsicherheit und Grenzen offen nennen.

## Veröffentlichte Fassungen

Öffentliche Seite: https://bobsbrain.github.io/pocket-deckfinder/. `tool/seite_hochladen.sh "Was neu ist"` baut sie aus `app/` und `tool/seite/`, prüft sie mit `uiseite.js` und legt sie auf den Zweig `gh-pages`. Dort nie von Hand ändern. Die Seite lädt nichts von fremden Servern, läuft ohne Internet und ist mit `noindex` für Suchmaschinen gesperrt.

Daneben läuft das Tool als privates Claude-Artifact „Pocket Deckfinder“: https://claude.ai/artifact/4b35wGXMMAYSWvPHYKCgFf (Kennung `1d0bfd38-bb01-4eb1-a970-17c565a48b06`). Hochgeladen werden genau die Dateien aus `app/`. Die Zeile `claude:search` in `index.html` muss bleiben. Freigegebene Fähigkeiten: Downloads und eine Datenbank `partien` für das Spieltagebuch, die nur der Besitzer lesen und schreiben darf.
