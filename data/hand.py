"""Von Hand gewählte Kombinationen mit klarem Zusammenspiel -> hand.json ({m:[ids], ez:[..]}). Name:ID wählt eine bestimmte Fassung, sonst die meistgespielte. Energie nach @ (Index 0 Pflanze 1 Feuer 2 Wasser 3 Elektro 4 Psycho 5 Kampf 6 Finsternis 7 Metall)"""
import os; WURZEL=os.path.abspath(__file__).rsplit('/',2)[0]+'/'
import json
from collections import Counter
D=WURZEL+'data/'; C=json.load(open(WURZEL+'app/cards.json')); Q={c['q']:c for c in C}; cnt=Counter(q for f in ('alle.json','alle_alt.json') for l in json.load(open(D+'ltcg/'+f))['L'] if l[3] for q in set(l[3]))
nz=lambda s:s.replace('’',"'"); BN={}
for c in C:
    if 'u' in c: continue
    b=BN.get(nz(c['n']))
    if b is None or cnt[c['q']]>cnt[b]: BN[nz(c['n'])]=c['q']
X="""Kingdra:23250 + Baxcalibur @2
Kingdra:23250 + Mantyke:10420 @2
Kingdra:23250 + Mantyke:10420 + Suicune ex @2
Kingdra:23250 + Mantyke:10420 + Baxcalibur @2
Kingdra:23250 + Mantyke:10420 + Greninja:890 @2
Kingdra:23250 + Mantyke:10420 + Piplup ex @2
Kingdra:23250 + Suicune ex @2
Kingdra:23250 + Suicune ex + Baxcalibur @2
Kingdra:23250 + Suicune ex + Piplup ex @2
Kingdra:23250 + Piplup ex @2
Kingdra:23250 + Greninja:890 @2
Kingdra:23250 + Manaphy:3310 @2
Kingdra:23250 + Milotic ex + Suicune ex @2
Mega Starmie ex + Mantyke:10420 + Greninja:890 @2
Mega Starmie ex + Mantyke:10420 + Suicune ex @2
Mega Starmie ex + Baxcalibur @2
Mega Starmie ex + Baxcalibur + Suicune ex @2
Mega Starmie ex + Mantyke:10420 + Chien-Pao ex @2
Mega Starmie ex + Mantyke:10420 + Wishiwashi:23320 @2
Mega Starmie ex + Milotic ex @2
Lugia ex:23840 + Mantyke:10420 + Baxcalibur @2
Lugia ex:23840 + Milotic ex + Mantyke:10420 @2
Lugia ex:23840 + Milotic ex + Suicune ex @2
Lugia ex:23840 + Mantyke:10420 + Greninja:890 @2
Team Rocket's Articuno ex + Mantyke:10420 @2
Team Rocket's Articuno ex + Baxcalibur + Suicune ex @2
Team Rocket's Articuno ex + Mantyke:10420 + Greninja:890 @2
Toxapex:23340 + Mantyke:10420 @2
Toxapex:23340 + Suicune ex @2
Lapras:23280 + Mantyke:10420 + Greninja:890 @2
Bellossom:23110 + Venomoth:23000 @0
Bellossom:23110 + Venomoth:23000 + Leafeon ex @0
Bellossom:23110 + Leafeon ex @0
Bellossom:23110 + Greninja:890 @0
Bellossom:23110 + Teal Mask Ogerpon ex @0
Bellossom:23110 + Vespiquen ex @0
Bellossom:23110 + Mega Sceptile ex @0
Bellossom:23110 + Pheromosa @0
Bellossom:23110 + Celebi @0
Bellossom:23110 + Igglybuff:10740 @0
Bellossom:23110 + Venomoth:23000 + Igglybuff:10740 @0
Venomoth:23000 + Heliolisk @3
Venomoth:23000 + Heliolisk + Mega Manectric ex @3
Venomoth:23000 + Hoopa ex @6
Venomoth:23000 + Hoopa ex + Mega Sableye ex @6
Venomoth:23000 + Hoopa:23520 + Carbink:19290 @4
Venomoth:23000 + Greninja:890 + Mega Sceptile ex @0
Venomoth:23000 + Chien-Pao ex + Mantyke:10420 @2
Hoopa:23520 + Carbink:19290 @4
Hoopa:23520 + Carbink:19290 + Mega Diancie ex @4
Hoopa:23520 + Carbink:19290 + Greninja:890 @4
Hoopa:23520 + Giratina ex:5520 @4
Hoopa:23520 + Giratina ex:5520 + Greninja:890 @4
Hoopa:23520 + Gardevoir:1320 @4
Hoopa:23520 + Carbink:19290 + Mega Mewtwo X ex @4
Hoopa:23520 + Mega Gardevoir ex @4
Dedenne ex + Ambipom:8510 @3
Dedenne ex + Ambipom:8510 + Oricorio:6470 @3
Dedenne ex + Ambipom:8510 + Indeedee ex:12030 @3
Dedenne ex + Revavroom:20760 @3
Dedenne ex + Revavroom:20760 + Oricorio:6470 @3
Dedenne ex + Ambipom:8510 + Teal Mask Ogerpon ex @3
Heliolisk:13030 + Pichu:9220 @3
Heliolisk:13030 + Pichu:9220 + Oricorio:6470 @3
Heliolisk:13030 + Zeraora:7410 @3
Heliolisk:13030 + Pichu:9220 + Zeraora:22240 @3
Heliolisk:13030 + Pawmot:22270 @3
Lanturn:23380 + Mantyke:10420 @3
Lanturn:23380 + Mantyke:10420 + Oricorio:6470 @3
Lanturn:23380 + Mantyke:10420 + Pichu:9220 @3
Lanturn:23380 + Mantyke:10420 + Greninja:890 @3
Lanturn:23380 + Mantyke:10420 + Dedenne ex @3
Lanturn:23380 + Mantyke:10420 + Miraidon ex @3
Alolan Raichu:23360 + Alolan Raichu ex @3
Alolan Raichu:23360 + Miraidon ex @3
Alolan Raichu:23360 + Pichu:9220 @3
Alolan Raichu:23360 + Miraidon ex + Oricorio:6470 @3
Mega Eelektross ex + Pawmot:22270 @3
Mega Eelektross ex + Pichu:9220 @3
Mega Eelektross ex + Miraidon ex @3
Mega Eelektross ex + Pichu:9220 + Oricorio:6470 @3
Pikachu ex:22200 + Pichu:9220 + Oricorio:6470 @3
Raikou ex + Pawmot:22270 + Zeraora:7410 @3
Machamp:23570 + Lucario:3730 @5
Machamp:23570 + Mega Lucario ex + Lucario:3730 @5
Machamp:23570 + Mantyke:10420 @5
Machamp:23570 + Hitmonlee @5
Machamp:23570 + Mega Tyranitar ex @5
Machamp:23570 + Bonsly:17430 @5
Machamp:23570 + Oricorio:6470 @5
Machamp:23570 + Mega Lucario ex @5
Machamp:23570 + Teal Mask Ogerpon ex @5
Whiscash:23590 + Lucario:3730 @5
Whiscash:23590 + Lucario:3730 + Mega Lucario ex @5
Whiscash:23590 + Paldean Clodsire:22510 @5
Whiscash:23590 + Rampardos:3700 @5
Whiscash:23590 + Hitmonlee @5
Whiscash:23590 + Zygarde ex @5
Whiscash:23590 + Hoopa ex @5
Palossand:23640 + Mantyke:10420 @5
Palossand:23640 + Mantyke:10420 + Lucario:3730 @5
Mega Tyranitar ex + Mantyke:10420 @5
Mega Tyranitar ex + Mantyke:10420 + Morpeko @6
Liepard:23680 + Hoopa ex @6
Liepard:23680 + Darkrai ex:3910 @6
Liepard:23680 + Mega Absol ex @6
Liepard:23680 + Kingambit:23710 @6
Liepard:23680 + Hoopa ex + Mega Absol ex @6
Liepard:23680 + Hydreigon @6
Liepard:23680 + Mega Sableye ex @6
Bisharp:23700 + Hoopa ex @6
Bisharp:23700 + Mantyke:10420 @6
Bisharp:23700 + Liepard:23680 @6
Bisharp:23700 + Mega Absol ex @6
Kingambit:23710 + Mantyke:10420 @6
Kingambit:23710 + Mantyke:10420 + Hoopa ex @6
Kingambit:23710 + Hoopa ex @6
Kingambit:23710 + Mega Absol ex @6
Kingambit:23710 + Darkrai ex:3910 @6
Hydreigon + Mantyke:10420 @6
Hydreigon + Greninja:890 @6
Hydreigon + Hoopa ex @6
Hydreigon + Hoopa ex + Mega Absol ex @6
Galarian Perrserker ex + Mantyke:10420 @7
Galarian Perrserker ex + Melmetal @7
Galarian Perrserker ex + Mega Skarmory ex @7
Galarian Perrserker ex + Mega Scizor ex @7
Galarian Perrserker ex + Greninja:890 @7
Galarian Perrserker ex + Giratina ex:5520 @7
Galarian Perrserker ex + Corviknight ex @7
Mega Scizor ex + Mantyke:10420 @7
Mega Skarmory ex + Mantyke:10420 + Greninja:890 @7
Volcarona:23180 + Entei ex @1
Volcarona:23180 + Magby:8880 @1
Volcarona:23180 + Charizard:21950 @1
Volcarona:23180 + Gengar @4
Centiskorch:23220 + Entei ex @1
Centiskorch:23220 + Magby:8880 + Entei ex @1
Centiskorch:23220 + Charizard:21950 @1
Mega Delphox ex + Entei ex @1
Mega Delphox ex + Charizard:21950 @1
Mega Blaziken ex + Magby:8880 + Entei ex @1
Infernape ex + Entei ex @1
Infernape ex + Greninja:890 @1
Reshiram:13850 + Magby:8880 + Entei ex @1
Pyroar:11280 + Magby:8880 + Entei ex @1
Xatu:23480 + Giratina ex:5520 @4
Xatu:23480 + Greninja:890 @4
Xatu:23480 + Carbink:19290 @4
Cofagrigus:11930 + Meloetta:14360 @4
Cofagrigus:11930 + Giratina ex:5520 @4
Cofagrigus:11930 + Carbink:19290 @4
Lunala:22430 + Giratina ex:5520 @4
Lunala:22430 + Mega Gardevoir ex @4
Lunala:22430 + Mega Mewtwo X ex @4
Lunala:22430 + Mega Diancie ex + Carbink:19290 @4
Mega Gardevoir ex + Mega Mewtwo X ex @4
Mega Gardevoir ex + Mega Diancie ex @4
Mega Gardevoir ex + Hoopa:23520 + Meloetta:14360 @4
Mega Gardevoir ex + Mega Altaria ex @4
Mega Mewtwo X ex + Giratina ex:5520 @4
Mega Mewtwo X ex + Mantyke:10420 + Hoopa:23520 @4
Mega Mewtwo X ex + Mega Diancie ex + Greninja:890 @4
Mega Mewtwo X ex + Togekiss:23460 @4
Mega Mewtwo X ex + Mantyke:10420 + Mega Diancie ex @4
Mega Mewtwo X ex + Aegislash:12540 @4
Mega Diancie ex + Carbink:19290 + Indeedee ex:12030 @4
Mega Diancie ex + Carbink:19290 + Greninja:890 @4
Togekiss:23460 + Suicune ex @2
Togekiss:23460 + Entei ex @1
Togekiss:23460 + Hoopa ex + Mega Absol ex @6
Togekiss:23460 + Mega Absol ex @6
Togekiss:23460 + Mega Sableye ex + Hoopa ex @6
Togekiss:23460 + Dedenne ex @3
Dragapult:23800 + Mantyke:10420 @1,4
Dragapult:23800 + Dragonair:20780 @1,4
Dragapult:23800 + Greninja:890 @1,4
Dragapult:23800 + Venomoth:23000 @1,4
Swanna ex + Mantyke:10420 @2
Swanna ex + Mantyke:10420 + Greninja:890 @2
Swanna ex + Suicune ex + Mantyke:10420 @2
Slaking:15020 + Mantyke:10420 @2
Bewear ex + Mantyke:10420 @2
Hoopa ex + Giratina ex:5520 @6
Hoopa ex + Mew ex @6
Hoopa ex + Zeraora:7410 + Mega Absol ex @6
Hoopa ex + Mega Sableye ex + Igglybuff:10740 @6
Hoopa ex + Roaring Moon + Mega Absol ex @6
Hoopa ex + Mega Sharpedo ex @6
Hoopa ex + Umbreon + Mega Absol ex @6
Hoopa ex + Umbreon + Mega Sableye ex @6
Hoopa ex + Umbreon + Darkrai ex:3910 @6
Umbreon + Darkrai ex:3910 + Mega Absol ex @6
Mega Charizard Y ex + Entei ex + Teal Mask Ogerpon ex @1
Charizard:21950 + Entei ex + Teal Mask Ogerpon ex @1
Charizard:21950 + Entei ex + Mega Charizard Y ex @1
Charizard:21950 + Magby:8880 + Entei ex @1
Chien-Pao ex + Mega Sharpedo ex + Cramorant @2
Chien-Pao ex + Baxcalibur + Mantyke:10420 @2
Chien-Pao ex + Baxcalibur + Suicune ex @2
Greninja:890 + Mega Altaria ex + Giratina ex:5520 @4
Greninja:890 + Mega Altaria ex + Hoopa:23520 @4
Greninja:890 + Mega Diancie ex + Carbink:19290 @4
Greninja:890 + Hoopa ex + Mega Absol ex @6
Greninja:890 + Hoopa ex + Mega Sableye ex @6"""
O=[]; bad=[]
for z in X.split('\n'):
    k,e=z.rsplit('@',1); m=[]
    for n in k.split(' + '):
        n=n.strip()
        if ':' in n: a,b=n.split(':'); b=int(b); assert nz(Q[b]['n'])==a,(a,Q[b]['n']); m.append(b)
        elif n in BN: m.append(BN[n])
        else: bad.append(n)
    O.append(dict(m=m,ez=[int(x) for x in e.split(',')]))
print(len(O),'Kombinationen','unbekannt',set(bad)); json.dump(O,open(D+'hand.json','w')); print({n:BN[n] for n in ('Heliolisk','Hitmonlee','Celebi','Gengar','Umbreon','Mew ex','Miraidon ex','Morpeko','Cramorant','Zygarde ex','Mega Diancie ex','Baxcalibur','Vespiquen ex','Pheromosa','Hydreigon')})
