const fs=require('fs'),path=require('path');
const E=require('./engine.js');require('./trainers.js')(E);require('./play.js')(E);
E.loadCards(JSON.parse(fs.readFileSync(path.join(__dirname,'../data/db.json'))));
function parse(b){ const u=Buffer.from(b,'base64'); let i=0; const T=[],P=[],En=[]; const nT=u[i++]; for(let k=0;k<nT;k++){T.push(u.readUIntBE(i,3));i+=3;} const nP=u[i++]; for(let k=0;k<nP;k++){P.push(u.readUIntBE(i,3));i+=3;} const nE=u[i++]; for(let k=0;k<nE;k++) En.push(u[i++]); if(i!==u.length) throw new Error('Rest'); return {t:T,p:P,e:En}; }
const DECKS={
 'Mega Absol/Hydreigon':['DZiWnpiWnpiWqJiXKpiXwJiYYJiYYJiaXpiaXpibdpiccJiccJidTAcAMCoAMFIAMFIAMGYAMGYARYgAS74A',[6]],
 'Mega Manectric/Heliolisk':['DZiWnpiWnpiWqJiWqJiXKpiXwJiaXpiacpiacpiahpiahpia9JicIAcANBIANBIAPooAP8AAP8AATvwATvwA',[3]],
 'Mega Sharpedo/Gyarados':['CZiWqJiWqJiaXpiaaJiaaJia9JibgJicPpicPgsACQYACQYAIzIAIzIAKLQAKLQAPGQATe4ATe4ATfgATfgA',[2]],
 'Mega Delphox/Greninja':['DJiWnpiWnpiYYJiYYJiaDpiWqJiWqJiXwJiaXpiaXpidTJibdggAWhQAWhQAWpYAWqAAA2YAA3oAK/wAQfoBAg==',null],
 'Mega Lucario':['DZiWnpiWnpiapJibgJicFpiWqJiWqJiXwJiYLpiaXpiblJidTJibxgcARCAARCAADpIARDQARDQABgQARBYBBg==',null],
 'Entei/Charizard':['C5iWnpiWnpiaDpiaDpiWqJiWqJiaXpidQpidQpidTJictgkAJ+IAJ+IAPwIAPwIAPwwAPwwAVb4AVb4AM4YBAg==',null],
 'Dedenne ex':['DpiWnpiWnpiY4piauJiauJicFpicFpidJJidJJiWqJiaXpiaXpidTJia/gYASxQASxQAGUYAGUYANgYALv4BBA==',null],
 'Hoopa/Darkrai/Mega Absol':['EJiWlJiWnpiWnpiY4piapJiapJibgJiccJiccJiWqJiWqJiXwJiXwJiX8piYLpiaXgQAD0YAUKAAUKAAMCoBBw==',null],
 'Suicune/Baxcalibur':['DZiWnpiWnpiYYJiYYJiZtJidJJidJJiWqJiWqJiX8piYLpidTJicrAcAPGQAPEYAPEYAPFoAPFoAKKAAKKABAw==',null]};
const EB={1:0,2:1,3:2,4:3,5:4,6:5,7:6,8:7};
function deckOf(name){ const [b,ez]=DECKS[name]; const q=parse(b); return E.deck(q.t.concat(q.p),ez||q.e.map(x=>EB[x])); }
{ const f=path.join(__dirname,'../data/'+(process.env.LWF||'weights.json')); if(fs.existsSync(f)) E.LW=JSON.parse(fs.readFileSync(f)); }
module.exports={E,parse,DECKS,deckOf,EB};
