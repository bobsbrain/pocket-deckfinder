/* Texte und Auswahl für die Seite „Limitierter Kampf“ (limit.js). Schlüssel wie in data/ltcg/lim/wert.json: 'Kern#Nummer'. Jeder Spieltipp ist gegen den Kartentext geprüft (python3 data/karten.py q <Nummer>). */
const NAMEN={'Azumarill + Lopunny + Raboot':'Azumarill, Schlapor und Kickerlo','Eiscue + Lugia ex + Piplup ex':'Leihdeck Lugia ex','Fuecoco ex + Mega Delphox ex + Torkoal':'Leihdeck Mega Fennexis ex','Bisharp + Gholdengo + Liepard':'Leihdeck Astor'};
/* {se} füllt limit.js: üblicher Fehler der ausgewählten Decks */
const TXT='Zu den neuen Karten gibt es in diesem Format noch keine echten Ergebnisse. Die Werte stammen aus dem Simulator, geeicht an rund 1.000 Spielen eines großen Turniers, das im November nur mit „Duale Fusion“ gespielt wurde. Rechne mit etwa ±{se} Punkten.';
const FELD='Das ist eine Schätzung, denn in diesem Format hat noch niemand gespielt. 40 von 100 Gegnern spielen darin ein Deck, das schon im November beliebt war, 50 eins mit den neuen Karten und 10 eins der drei Leihdecks. Die neuen Decks stammen aus Ratgebern und aus der eigenen Suche.';
/* Geprüft gegen pool.json (28 Trainerkarten) und c1.json: Siegquoten der Listen mit der Karte gegen Listen ohne sie: Honig 42,7, Trank 43,4, X-Initiative 52,5, Evolith 52,7 */
const ANDERS=['Sonderbonbon fehlt. Ein Phase-2-Pokémon braucht seine Zwischenstufe und kommt frühestens in deinem dritten Zug ins Spiel.',
 'Sabrina und Zyrus fehlen. Von den Trainerkarten holt nur Blaus Provokation ein Pokémon von der gegnerischen Bank, und auch nur, wenn du Bisaflor, Glurak, Turtok oder Tauboss im Spiel hast. Verletzte Pokémon sind auf der Bank deshalb recht sicher.',
 'Karten nachziehen kannst du mit Trainerkarten nur über Forschung des Professors und Serenas Wahl. Beide gehören doppelt ins Deck.',
 'Listen mit Honig oder Trank gewannen im November nur rund 43 von 100 Spielen gegen die übrigen, Listen mit X-Initiative oder Evolith rund 53. Zum Teil liegt das an den Decks, in denen die Karten steckten.'];
const TH='So lief das Turnier im November', TT=[
 'Am 14. November spielten 303 Leute ein Turnier, in dem nur „Duale Fusion“ und dieselben sieben älteren Trainerkarten erlaubt waren.',
 'Das Siegerdeck, Azumarill mit Schlapor und Kickerlo, gewann alle 13 Begegnungen. Dasselbe Deck kam auch auf die Plätze 2, 3 und 6. Es spielt kein einziges Pokémon-ex, der Gegner braucht also drei K.o.',
 '274 der 303 Listen hatten je zwei Forschung des Professors, Pokéball und Serenas Wahl. Danach kamen am häufigsten X-Initiative, Rote Karte und Verlassene Raststätte vor.',
 'Die Tabelle zählt einzelne Spiele. Partien zwischen zwei gleichen Decks sind nicht dabei.'];
const WAHL=[], DECKS={};
module.exports={NAMEN,TXT,FELD,ANDERS,TH,TT,WAHL,DECKS};
