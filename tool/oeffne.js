/* Für die Browsertests: öffnet die Seite eines Decks über seine Adresse und wartet, bis sie steht. Neue Decks landen dabei von selbst im Bereich „Neue Decks“ */
module.exports=async(p,id)=>{ await p.evaluate(id=>{ location.hash='decks/'+id; },id); await p.waitForSelector(`.hero[data-id="${id}"]`,{timeout:8000}); };
