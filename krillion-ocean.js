/* Krillion World · The Ocean -- "In the Ocean" dive.
   Pure data and rules: no DOM, no timers, no storage.  The UI lives in
   world-map-r1.js and the guarded write lives in table-app-r172.js, so this
   file can be driven from node in qa/fp-81-ocean-dive.cjs.

   The rules Dani asked for (addenda 7c-7h, 17-12-2026):
     * seven prompts a day, picked from the date so every device sees the same
       seven without a network;
     * 25 seconds a prompt in the rewarded dive (the UI owns the clock);
     * a prompt's rarity is how deep it sits, and a deeper dive pays more;
     * an answer carries its OWN rarity -- Common, Uncommon, Rare, Legendary
       and the one-in-a-sea Krillion -- and that is what sets the XP;
     * Ocean Gems come from the depth you reached, and buy krill skins;
     * Unlimited mode is endless practice with no clock and it pays nothing.
   Nothing here reads or writes a save; `answer` only reports what a write
   would do, and the caller decides. */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.BOKrillionOcean = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const DAY_PROMPTS = 7;
  const TIMER_MS = 25000;
  const VERSION = 1;

  /* Depth in metres and the XP each rarity of ANSWER pays.  Generous on
     purpose: Dani asked for "more XP" (7h). */
  const RARITIES = Object.freeze({
    common:    Object.freeze({ m: 200,  xp: 40,  order: 1 }),
    uncommon:  Object.freeze({ m: 800,  xp: 90,  order: 2 }),
    rare:      Object.freeze({ m: 2000, xp: 180, order: 3 }),
    legendary: Object.freeze({ m: 5000, xp: 400, order: 4 }),
    krillion:  Object.freeze({ m: 8000, xp: 900, order: 5 })
  });
  const RARITY_KEYS = Object.freeze(Object.keys(RARITIES));
  /* The end-of-dive bonus: one XP per ten metres of the deepest prompt you
     answered correctly, so the deep end of the sea is worth the swim. */
  const DEPTH_BONUS_PER_METRE = 0.1;
  /* One gem per hundred metres of that same best depth. */
  const GEM_PER_METRE = 0.01;

  /* ---------------------------------------------------------------- keys -- */
  /* Same spirit as the French study bank: no case, no accents, no fuss about
     the article you lead with, and a plural answers for its singular. */
  const ARTICLES = ['the', 'a', 'an', 'el', 'la', 'los', 'las', 'un', 'una', 'unos', 'unas', 'le', 'les', 'l', 'des', 'du', 'de', 'del', 'lo'];
  const foldNumber = (s) => s
    .replace(/\bzero\b/g, '0').replace(/\bone\b/g, '1').replace(/\btwo\b/g, '2')
    .replace(/\bthree\b/g, '3').replace(/\bfour\b/g, '4').replace(/\bfive\b/g, '5')
    .replace(/\bsix\b/g, '6').replace(/\bseven\b/g, '7').replace(/\beight\b/g, '8')
    .replace(/\bnine\b/g, '9').replace(/\bten\b/g, '10')
    .replace(/\bzero\b|\bnull\b/g, '0');
  const wordKey = (text) => {
    let s = String(text == null ? '' : text).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    /* Letters with no accent to lose but a shape of their own: a player who
       types coelacanth means cœlacanthe. */
    s = s.replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/ø/g, 'o').replace(/ß/g, 'ss').replace(/ł/g, 'l');
    s = s.replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim();
    /* Elision is a space in all three tongues: l'oeil is oeil, d'algue algue. */
    s = s.replace(/([a-z])'([a-z])/g, '$1 $2').replace(/'/g, '');
    s = foldNumber(s).trim();
    const words = s.split(' ').filter(Boolean);
    while (words.length > 1 && ARTICLES.includes(words[0])) words.shift();
    return words.join(' ');
  };
  /* One word, its plausible stems.  -es only loses its 'es' after s/x/ch/sh/z
     (dishes -> dish, boxes -> box), Spanish plurals in -z get their z back
     (peces -> pez), and everything else just loses the s. */
  const stemForms = (word) => {
    const out = [word];
    const push = (w) => { if (w && w.length > 2 && !out.includes(w)) out.push(w); };
    if (word.length > 4 && /ies$/.test(word)) push(word.slice(0, -3) + 'y');
    if (/^(.*(s|x|ch|sh|z))es$/.test(word)) push(word.slice(0, -2));
    if (/es$/.test(word) && word.length > 3) { push(word.slice(0, -1)); push(word.slice(0, -2) + 'z'); }
    else if (word.length > 3 && /s$/.test(word) && !/ss$/.test(word)) push(word.slice(0, -1));
    return out;
  };
  /* Two shapes per answer: the loose key, and the same key with the spaces
     removed so "sea lion", "sea-lion" and "sealion" are one answer.  A phrase
     is also tried with each word in turn brought back to its stem, because
     "estrellas de mar" is as correct as "estrella de mar". */
  const keyForms = (text) => {
    const k = wordKey(text);
    if (!k) return [];
    const words = k.split(' ');
    const out = [];
    const add = (list) => {
      const loose = list.join(' '), tight = list.join('');
      if (!out.includes(loose)) out.push(loose);
      if (!out.includes(tight)) out.push(tight);
    };
    add(words);
    for (let i = 0; i < words.length; i += 1) {
      for (const stem of stemForms(words[i])) {
        if (stem === words[i]) continue;
        add(words.slice(0, i).concat([stem], words.slice(i + 1)));
      }
    }
    return out;
  };
  const diveKey = (text) => wordKey(text);

  /* --------------------------------------------------------------- pools -- */
  /* Each pool is a set of accepted answers, split by how rare the ANSWER is.
     Semicolons separate answers; a space inside an answer is part of it.
     Every pool carries 15..40 accepted answers in each of the three tongues. */
  const P = (en, es, fr) => ({ en: en, es: es, fr: fr });
  const RAW_POOLS = {
    seaAnimal: P(
      'common:whale;dolphin;shark;fish;crab;lobster;starfish;turtle;seal||uncommon:octopus;jellyfish;seahorse;ray;manta;squid;urchin;anemone;walrus;otter;penguin||rare:narwhal;manatee;cuttlefish;barracuda;moray;nautilus; nudibranch;stingray;goosefish||legendary:giant squid;blue whale;orca;leopard seal;oarfish;sunfish||krillion:anglerfish;megalodon;colossal squid;vampire squid;ghost shark',
      'common:ballena;delfin;tiburon;pez;cangrejo;bogavante;estrella de mar;tortuga;foca||uncommon:pulpo;medusa;kaballito de mar;raya;manta;calamar;erizo;anemona;morsa;nutria||rare:narval;manati;sepia;baracuda;morena;nautilo;nudibranquio;mantarraya;caracol gigante;pez sapo||legendary:calamar gigante;ballena azul;orca;foca leopardo;pez remo;pez luna||krillion:pez rape;megalodon;calamar colosal;calamar vampiro;quimera',
      'common:baleine;dauphin;requin;poisson;crabe;homard;etoile de mer;tortue;phoque;anemone||rare:narval;lamantin;seiche;barracuda;murene;nautile;nudibranque;poisson hachette||uncommon:poulpe;meduse;hippocampe;raie;raie manta;calamar;oursin;morse;loutre;manchot||legendary:calmar geant;baleine bleue;orque;leopard de mer;poisson lune;poisson soleil||krillion:baudroie;megalodon;calmar colossal;calmar vampire;chimere'),
    fishName: P(
      'common:tuna;salmon;cod;trout;sardine;anchovy;herring;perch;sole;flounder||uncommon:swordfish;marlin;halibut;snapper;mackerel;anchovy;turbot;pollock;bass;gilthead||rare:coelacanth;moonfish;goatfish;dragonfish;scorpionfish;lionfish;mandarinfish;tilefish;remora;angelfish||legendary:sailfish;atlantic bluefin;great white;opah;dorado||krillion:oarfish;frilled shark;gharial;coelacanth',
      'common:atun;salmon;bacalao;trucha;sardina;anchoa;arenque;perca; lenguado;corvina||uncommon:pez espada;pez vela;fletan;pargo;caballa;rodaballo;abadejo;lubina;dorada;merluza||rare:celacanto;pez luna;pez cabra;escorfa;pez escororpion;pez leon;pez mandarín;relor;remora;pez angel||legendary:marlin azul;atun rojo;gran tiburón blanco;jeteador;pez espada negro||krillion:pez remo;tiburón erizado;coho;celacanto',
      'common:thon;saumon;cabillaud;truite;sardine;anchois;hareng;perche;sole;carrelet||uncommon:espadon;marlin;flétan; vivaneau;maquereau;turbot;lieu;bar;daurade;merlu||rare:coelacanthe;poisson lune;rouget;poisson perroquet;poisson scorpion;poisson lion;poisson mandarín;chevalier;remora;poisson ange||legendary:marlin bleu;thon rouge;grand requin blanc;lampris;mahe-mahe||krillion:poisson lune oarfish;requin fraise;poisson scie;cœlacanthe'),
    oceanFind: P(
      'common:sand;shell;rock;water;weed;seaweed;bottle;pebble;salt;foam||uncommon:pearl;coral;amber;driftwood;anchor;net;bubble;current;reef;tide||rare:shipwreck;bioluminescence;trench;hydrothermal vent;pearl oyster;manganese nodule;sea glass;glacier;atoll;abyss||legendary:lost city;atlantis;golden fleece;black pearl;king crab pot||krillion:living fossil;deep scatters;brine pool;whale fall',
      'common:arena;concha;piedra;agua;alga;botella;guijarro;sal;espuma;roca||uncommon:perla;coral;ambar;madera a la deriva;ancla;red;burbuja;corriente;arrecife;marea||rare:naufragio;bioluminiscencia;fosa;concha perlera;nodulo de manganeso;cristal de mar;glaciar;atolon;abiso||legendary:ciudad perdida;atlantida;vellocino;perla negra;trampa de centollos||krillion:fosil viviente;salmuera profunda;pozo de salmuera;ballena caida',
      'common:sable;coquillage;pierre;eau;algue;bouteille;galet;sel;ecume;roche||uncommon:perle;corail;ambre;bois flotté;ancre;filet;bulle;courant;recif;maree||rare:naufrage;bioluminescence;fosse;bet nacre;concretion de manganese;verre de mer;glacier;atoll;abyss||legendary:cite perdue;atlantide;tison dor;perle noire;casier a crabes||krillion:fossile vivant;saumure profonde;source de saumure;chute de baleine'),
    colour: P(
      'common:red;blue;green;yellow;black;white;orange;purple;brown;grey;gray;pink||uncommon:teal;turquoise;indigo;crimson;cyan;magenta;gold;silver;beige;olive||rare:azure;scarlet;emerald;amber;viridian;cerulean;ochre;vermilion;ultramarine;chartreuse||legendary:viridian deep;abyssal blue;bioluminescent green||krillion:krillion pink',
      'common:rojo;azul;verde;amarillo;negro;blanco;naranja;morado;marron;gris;rosa||uncommon:azul verdoso;turquesa;indigo;carmesi;cián;magenta;dorado;plateado;beige;oliva||rare:azure;escarlata;esmeralda;ambar;viridian;ceruleo;ocre;bermellon;ultramar;verde lima||legendary:azul abisal;verde bioluminiscente;azul profundo||krillion:rosa krillion',
      'common:rouge;bleu;vert;jaune;noir;blanc;orange;violet;marron;gris;rose||uncommon:canard;turquoise;indigo;cramoisi;cyan;magenta;or;argent;beige;olive||rare:azure;ecarlate;emeraude;ambre;viridien;ceruleen;ocre;vermillon;outremer;chartreuse||legendary:bleu abyssal;vert bioluminescent;bleu profond||krillion:rose krillion'),
    number: P(
      'common:1;2;3;4;5;6;7;8;9;10||uncommon:11;12;13;14;15;16;17;18;19;20||rare:seven;twelve;nineteen||legendary:twenty||krillion:zero',
      'common:1;2;3;4;5;6;7;8;9;10||uncommon:11;12;13;14;15;16;17;18;19;20||rare:siete;doce;diecinueve||legendary:veinte||krillion:cero',
      'common:1;2;3;4;5;6;7;8;9;10||uncommon:11;12;13;14;15;16;17;18;19;20||rare:sept;douze;dix-neuf||legendary:vingt||krillion:zero'),
    boatName: P(
      'common:boat;ship;ship;canoe;kayak;raft;dinghy;barge;ferry;yacht||uncommon:sailboat;schooner;galleon;cruiser;submarine;catamaran;trawler;skiff;coracle;longboat||rare:galleass;trimaran;caravel;clipper;hydrofoil;icebreaker;submersible;hovercraft;tugboat;lifeboat||legendary:titanic;nautilus;ark;golden hind;beagle||krillion:ghost ship;flying dutchman',
      'common:barco;barca;canoa;kayak;balsa;piragua;barcaza;ferry;velero;yate||uncommon:vela;goleta;galen;crucero;submarino;catamaran;palangrero;lancha;coracle;chalupa||rare:carabela;cliper;trimaran;rompehielos;sumergible;deslizador;remolcador;salvavidas;bergantin;nao||legendary:titanic;nautilo;arca;golden hind;beagle||krillion:barco fantasma;holandes errante',
      'common:bateau;navire;canoe;kayak;radeau;doris;barge;ferry;yacht||uncommon:voilier;goelette;galion;croiseur;sous-marin;catamaran;chalutier;canot;coracle;pirogue||rare:caravelle;clipper;trimaran;brise-glace;submersible;hydroglisseur;remorqueur;bateau de sauvetage;brick;nao||legendary:titanic;nautilus;arche;golden hind;beagle||krillion:vaisseau fantome;vaisseau pirate'),
    seaPlant: P(
      'common:seaweed;kelp;algae;moss;coral;mangrove||uncommon:seagrass;sea lettuce;dulse;spirulina;phytoplankton;sea palm;zostera;urchin weed||rare:wakame;kombu;hijiki;agar;sea fennel;salicornia;blade kelp;gulfweed;maerl;sea oak||legendary:giant kelp;posidonia;sea grass meadow||krillion:deep sea coral;black coral',
      'common:alga;kelp;alga verde;musgo;coral;manglar||uncommon:fanerogama;lechuga de mar;dulce;espirulina;fitoplancton;palma de mar;zostera;hierba marina||rare:wakame;kombu;hijiki;agar;hinojo de mar;salicornia;laminaria;sargazo;maerl;roble de mar||legendary:kelp gigante;posidonia;pradera marina||krillion:coral de profundidad;coral negro',
      'common:algue;kelp;algue verte;mousse;coral;mangrove||uncommon:herbier;laitue de mer;dulse;spiruline;phytoplancton;palmier de mer;zostere;herbe marine||rare:wakame;kombu;hijiki;agar;fenouil de mer;slicorne;lamaire;sargasse;maerl;chene de mer||legendary:kelp geant;posidonie;prairie marine||krillion:coral de profondeur;coral noir'),
    weather: P(
      'common:storm;wind;rain;cloud;fog;sun;breeze;wave;calm; Mist||uncommon:squall;monsoon;typhoon;hurricane;cyclone;drizzle;gale;tempest;shower;overcast||rare:maelstrom;williwaw;petrel wind;sea smoke;whitecap;rip current;storm surge;waterspout;lee shore;swell||legendary:perfect calm;hundred year storm;rogue wave||krillion:typhoon eye',
      'common:tormenta;viento;lluvia;nube;niebla;sol;brisa;ola;calma;calina||uncommon:chubasco;monzon;tifon;huracan;ciclon;llovizna;vendaval;tempestad;aguacero;nublado||rare:maelstrom;williwaw;humo de mar;crestas blancas;corriente de resaca;marejada;tromba marina;barlovento;olaso;mar de fondo||legendary:calma total;tormenta del siglo;ola gigante||krillion:ojo del tifon',
      'common:tempete;vent;pluie;nuage;brouillard;soleil;brise;vague;calme;brume||uncommon:grain;monsoun;typhon;ouragan;cyclone;bruine;averse;nuageux;coup de vent;bourrasque||rare:maelstrom;williwaw;fumee de mer;lames blanches;courant de retournement;submersion;tornade;vent arriere;houle;ressac||legendary:calme plat;tempete du siecle;vague scelerate||krillion:oeil du typhon'),
    feeling: P(
      'common:happy;calm;scared;cold;wet;salty;free;tired;curious;hungry||uncommon:peaceful;amazed;nervous;weightless;lonely;excited;breathless;small;quiet; brave||rare:sublime;serene;overwhelmed;hypoxic;euphoric;disoriented;awed;solitude;deep joy;patient||legendary:transcendent;profoundly calm||krillion:krillion bliss',
      'common:feliz;calmado;asustado;frio;mojado;salado;libre;cansado;curioso;hambriento||uncommon:en paz;asombrado;nervioso;ingravido;solo;emocionado;sin aliento;pequeno;tranquilo;valiente||rare:sublime;sereno;abrumado;hipoxico;euforico;desorientado;embelesado;soledad;alegria profunda;paciente||legendary:trascendente;profundamente en paz||krillion:felicidad krillion',
      'common:heureux;calme;peur;froid;mouille;sale;libre;fatigue;curieux;faim||uncommon:serein;stupefait;nerveux;apaisant;seul;excite;essouffle;petit;silencieux;courageux||rare:sublime;serene;submerge;hypoxique;euphorique;desoriente;admiration;solitude;joie profonde;patient||legendary:transcendant;profondement calme||krillion:bonheur krillion'),
    swimwear: P(
      'common:goggles;fins;mask;snorkel;swimsuit;trunks;towel;shirt;hat;sandals||uncommon:wetsuit;dry suit;booties;webbed gloves;buoy;flippers;earplugs;reef shoes;surf leash;rash guard||rare:dive computer;regulator;BCD;scooter;trimix;rebreather;slate;torch;line;spool||legendary:experimental dive suit||krillion:krillion shell armour',
      'common:gafas;aletas;mascara;snorkel;baador;short;toalla;camiseta;gorra;sandalias||uncommon:neopreno;traje seco;escarpines;guantes de pala;boya;aletas de buceo;taponess;zapatos de arreciate;coleadora;camiseta termica||rare:ordenador de buceo;regulador;chaleco;DPV;trimix;rebreatidor;pizarra;lintern;carrete;linea||legendary:traje de buceo experimental||krillion:armadura de krillion',
      'common:masque;palmes;lunettes;tuba;maillot;short;serviette;combinaison;sandales;pieds palmes||uncommon:combinaison;combinaison seche;chaussons;gants palmes;bouee;pingouins;bouchons;chaussons de recif;leash;rash guard||rare:ordinateur de plongee;detecteur;gilet;propulseur;trimix;rebreatheur;ardoise;lampe; moulinet;ligne||legendary:combinaison experimentale||krillion:armure krillion'),
    pokemon: P(
      'common:squirtle;wartortle;blastoise;psyduck;goldeen;magikarp;gyarados;staryu;starmie;seel||uncommon:tentacool;tentacruel;krabby;kingler;horsea;seadra;shellder;cloyster;chinchou;lanturn||rare:qwilfish;corsola;remoraid;mantine;barboach;whiscash;corphish;crawdaunt;wailmer;wailord||legendary:suicune;lapras;slowking;raikou;entei||krillion:kyogre;manaphine',
      'common:squirtle;wartortle;blastoise;psyduck;goldeen;magikarp;gyarados;staryu;starmie;seel||uncommon:tentacool;tentacruel;krabby;kingler;horsea;seadra;shellder;cloyster;chinchou;lanturn||rare:qwilfish;corsola;remoraid;mantine;barboach;whiscash;corphish;crawdaunt;wailmer;wailord||legendary:suicune;lapras;slowking;raikou;entei||krillion:kyogre;manaphine',
      'common:carapuce;carabaffe;tortank;psykokwak;polisson;magicarpe;leviator;stari;staross;lamantine||uncommon:tentacool;tentacruel;krabby;lockwin;hypotrempe;hypocean;potikha;coxyclaude;locookie;lanturn||rare:qwilfish;corayon;remora;demanta;barbicha;barbiche;ecrevisse;colhomard;wailmer;wailord||legendary:suicune;laggron;roigada;raikou;entei||krillion:kyogre;manaphy'),
    bug: P(
      'common:dragonfly;mayfly;mosquito;beetle;bug;fly;ant;bee;moth;spinner||uncommon:caddisfly;water strider;dobsonfly;fishfly;alderfly;stonefly;hellgramite;damselfly;midge;boat bug||rare:whirligig;backswimmer;water scorpion;toe biter;predaceous diving beetle;rat-tailed maggot;mosquito fish;water boatman;great diving beetle;gyrinus||legendary:giant water bug;royal water strider||krillion:krillion shrimp louse',
      'common:libelula;efemera;mosquito;escarabajo;bicho;mosca;hormiga;abeja;polilla;mosca||uncommon:triquetra;patinador de agua;sialis;crisopa;falcatula;plecoptero;hellgramite;libelula damisela;quironomido;nepo||rare:girino;heteroptera;nepa;chinche;escarabajo buceador;larva de cola de rata;pecille;barco de agua;ditisco;gyrinus||legendary:chinche gigante de agua;patinador real||krillion:piojo de krillion',
      'common:libellule;ephemere;moustique;colleoptere;insecte;mouche;fourmi;abeille;papillon de nuit;mouche||uncommon:trichoptere;patineur;cordule;perle;aphrodile;phrygane;hellgramite;agrion;chironome;nephe||rare:gyrin;notonecte;nepce;scorpion d eau;dytique;asticot;pou d eau;bug deau;grand dytique;gyrinus||legendary:bigarrade geante;patineur royal||krillion:pou de krillion'),
    treasure: P(
      'common:gold;coin;gem;ruby;emerald;silver;pearl;ring;crown;cup||uncommon:doubloon;chest;amulet;chalice;idol;map;scepter;tiara;statue;lantern||rare:astrolabe;pearl necklace;byzantine coin;golden amphora;coral cameo;ivory chessman;sextant;signet;basin;chandelier||legendary:fountain of youth;golden fleeces;amber room;king ransom||krillion:krillion heart;krillion pearl',
      'common:oro;moneda;gema;rub;esmeralda;plata;perla;anillo;corona;taza||uncommon:doblón;cofre;amuleto;caliz;idolo;mapa;ceptro;tiara;estatua;linterna||rare:astrolabio;collar de perlas;moneda bizantina;amfora dorada;cameo de coral;peón de marfil;sextante;sello;cuenco;candelabro||legendary:fuente de la juventud;vellocino;camara ambar;rescate del rey||krillion:corazon krillion;perla krillion',
      'common:or;piece;gemme;rubis;emeraude;argent;perle;bague;couronne;coupe||uncommon:doubloon;coffre;amulette;calice;idole;carte;sceptre;tiare;statue;lanteme||rare:astrolabe;collier de perles;piece byzantine;amphore dor;camee de corail;piion d ivoire;sexant;cachet;cuve;chandelier||legendary;fontaine de jouvence;tison d or;chambre d ambre;rancon du roi||krillion:coeur krillion;perle krillion'),
    seaSound: P(
      'common:splash;crash;roar;wave;hiss;pop;bubble;snap;hum;whoosh||uncommon:squawk;groan;shriek;gull cry;slap;gurgle;clang;moan;rumble;chime||rare:whale song;dolphin click;snapping shrimp crack;hydrophone ping;abyssal drone;bubble curtain;trench groan;ice calving;storm roar;reef crackle||legendary:the deep song;leviathan call||krillion:krillion chorus',
      'common:salpicadura;golpe;rugido;onda;siseo;pop;burbuja;chasquido;zumbido;silbido||uncommon:grito;quejido;chillido;grito de gaviota;azote;glu glu;clangor;gemido;retumbar;cascabel||rare:canto de ballena;clic de delfín;chasquido de alfeia;pido de hidfono;zumbido abisal;cortina de burbujas;quejido de la fosa;desprendimiento;rugido de tormenta;crujido de arrecife||legendary:el canto profundo;llamada del leviatan||krillion:coro krillion',
      'common:eclaboussure;clash;rugissement;vague;sifflement;pop;bulle;clic;bourdonnement;whoosh||uncommon:cri;grognement;hurlement;cris de goeland;claquement;glouglou;clang;gemitissement;grondement;carillon||rare:chant de baleine;clic de dauphin;claquement d alfee;ping d hydrophone;drone abyssal;rideau de bulles;grognement de fosse;velage de glace;rugissement de tempete;craquement de recif||legendary:le chant profond;appel du levithan||krillion:choeur krillion'),
    deepWord: P(
      'common:dark;cold;deep;quiet;blue;heavy;wide;salt;pressure;night||uncommon:midnight;abyssal;crushing;freezing;silent;endless;black;strange;alien;hollow||rare:hadal;pelagic;aphotic;bioluminescent;brine;snellius;chemosynthesis;subduction;seep;vent field||legendary:the hadal zone;the midnight zone||krillion:krillion trench',
      'common:oscuro;frio;hondo;silencioso;azul;pesado;amplio;sal;presion;noche||uncommon:medianoche;abisal;aplastante;helado;silencioso;infinito;negro;extrano;ajeno;hueco||rare:hadal;pelagico;afotico;bioluminiscente;salmuera;snellius;quimiosintesis;subduccion;manantial;campo de hidrotermal||legendary:la zona hadal;la zona de medianoche||krillion:fosa krillion',
      'common:sombre;froid;profond;silencieux;bleu;lourd;large;sel;pression;nuit||uncommon:minuit;abyssal;ecrasant;glacial;silencieux;sans fin;noir;etrange;alien;creux||rare:hadal;petagique;aphotique;bioluminescent;saumure;snellius;chimiosynthese;subduction;suintement;champ hydrothermal||legendary:la zone hadale;la zone de minuit||krillion:fosse krillion'),
    islandWord: P(
      'common:island;beach;sand;palm;sun;rock;hill;cave;reef;coast||uncommon:atoll;lagoon;archipelago;peninsula;cove;isthmus;shoreline;headland;dune;harbour||rare:fjord;seamount;seiche;seastack;tidal flat;spit;bar;caldera;islet;bayou||legendary:atlantis;avalon;thule;ys;hy tere||krillion:krillion isle',
      'common:isla;playa;arena;palma;sol;roca;colina;cueva;arrecife;costa||uncommon:atolon;laguna;archipielago;peninsula;calita;istmo;linea de costa;cabo;duna;puerto||rare:fordo;monte submarino;seiche;farallon;llanura de marea;flecha;barra;caldera;isleta;bayou||legendary:atlantida;avalon;tule;ys;hy tere||krillion:isla krillion',
      'common:ile;plage;sable;palmier;soleil;roche;colline;grotte;recif;cote||uncommon:atoll;lagon;archipel;peninsule;crique;isthme;littoral;cap;dune;port||rare:fjord;seamount;seiche;aiguille de mer;vasiere;fleche;sabliere;caldera;ilot;bayou||legendary:atlantide;avalon;thule;ys;hy tere||krillion:ile krillion'),
    food: P(
      'common:fish;tuna;salmon;shrimp;crab;cod;rice;bread;lemon;salt||uncommon:lobster;squid;mussel;oyster;calamari;sardine;haddock;roe;seaweed;prawn||rare:sea urchin roe;geoduck;abalone;langoustine;turbott;cuttlefish ink;surimi;kelp noodle;fish sauce;octopus salad||legendary:blue fin toro;king crab;perlina||krillion:krillion roe',
      'common:pescado;atun;salmon;gamba;cangrejo;bacalao;arroz;pan;limon;sal||uncommon:bogavante;calamar;mejillon;ostra;calamares;sardina;abadejo;huevas;alga;cigala||rare:erizo de mar;geoduck;abalon;cigala;rodaballo;tinta de sepia;surimi;fideos de alga;salsa de pescado;ensalada de pulpo||legendary:toro de atun rojo;centollo;perla||krillion:huevas krillion',
      'common:poisson;thon;saumon;crevette;crabe;cabillaud;riz;pain;citron;sel||uncommon:homard;calamar;moule;huitre;calamars;sardine;eglefin;oeufs;algue;gambas||rare:oursin geoduc;ormeau;langoustine;turbot;seiche;surimi;ramen d algue;sauce poisson;salade de poulpe||legendary:toro de thon rouge;tourteau;perle||krillion:oeufs de krillion'),
    action: P(
      'common:swim;dive;float;splash;kick;reach;look;hold;turn;rest||uncommon:glide;tumble;drift;hover;hunt;hide;breathe;surf;tangle;surge||rare:echolocate;migrate;bioluminesce;regenerate;filter feed;camouflage;venomize;brood;burrow;molt||legendary:synchronise a pod;whale fall;deep scattering||krillion:krillion swarm',
      'common:nadar;sumergirse;flotar;salpicar;patear;alcanzar;mirar;aguantar;girar;descansar||uncommon:deslizar;voltear;derivar;flotar;cazar;esconder;respirar;surcar;enredarse;embestir||rare:ecolocalizar;migrar;bioluminiscencia;regenerar;filtrar;camuflarse;envenenar;incubar;enterrarse;mudar||legendary:sincronizar una manada;ballena caida;dispersion profunda||krillion:enjambre krillion',
      'common:nager;plonger;flotter;eclabousser;donner un coup;atteindre;regarder;tenir;tourner;reposer||uncommon:glisser;basculer;deriver;plane;chasser;cacher;respirer;surfer;embreler;subir||rare:echolocaliser;migrer;bioluminescence;regenerer;filtrer;camoufler;empoisonner;couver;creuser;muer||legendary:synchroniser une baleine;chute de baleine;diffusion profonde||krillion:nuage krillion'),
    shape: P(
      'common:round;long;flat;spiral;oval;cone;fan;star;tube;ball||uncommon:crescent;hexagon;ribbon;branch;bell;arrow;heart;shell;zigzag;wave||rare:torus;dodecahedron;fractal;helix;paraboloid;crescent moon;sphere;discoid;lens;amoeba||legendary:infinite spiral;perfect sphere||krillion:krillion spiral',
      'common:redondo;largo;plano;espiral;oval;cono;abanico;estrella;tubo;bola||uncommon:creciente;hexagono;cinta;rama;campana;flecha;corazon;concha;zigzag;onda||rare:toroide;dodecaedro;fractal;helice;paraboloide;media luna;esfera;discoide;lente;ameba||legendary:espiral infinita;esfera perfecta||krillion:espiral krillion',
      'common:rond;long;plat;spirale;ovale;cone;eventail;etoile;tube;boule||uncommon:croissant;hexagone;ruban;branche;cloche;fleche;coeur;coquillage;zigzag;vague||rare: tore;sphere;dodecaedre;fractale;helice;paraboloid;croissant de lune;sphere;discoide;lentille;amibe||legendary:spirale infinie;sphere parfaite||krillion:spirale krillion'),
    size: P(
      'common:tiny;small;big;huge;large;long;tall;short;wide;thick||uncommon:enormous;gigantic;microscopic;massive;slender;lofty;vast;broad;slim;stout||rare:colossal;immense;minute;towering;boundless;lilliputian;herculean;capacious;threadlike;bulky||legendary:leviathan sized;planet wide||krillion:krillion scale',
      'common:minusculo;pequeno;grande;enorme;large;largo;alto;corto;ancho;grueso||uncommon:descomunal;gigantesco;microscopico;masivo;esbelto;elevado;vasto;amplio;fino;robusto||rare:colosal;inmenso;diminuto;impressionante;ilimitado;liliputiense;herculeo;capaz;filiforme;voluminoso||legendary:tamano leviatan;ancho del planeta||krillion:escala krillion',
      'common:minuscule;petit;grand;enorme;large;long;haut;court;large;epais||uncommon:monumental;gigantesque;microscopique;massif;mince;haut;vaste;large;fine; trapu||rare:colossal;immense;menu;imposant;illimite;lilliputien;heruleen;capace;filamenteux;volumineux||legendary:taille levithan;largeur de la planete||krillion:echelle krillion')
  };

  /* A few answers carry a written accent the matching does not care about but
     a player's eye does.  Keyed by the normalised form, applied at parse. */
  const PRETTY = {
    en: {},
    es: { atun: 'atún', libelula: 'libélula', minusculo: 'minúsculo' },
    fr: { tempete: 'tempête', eclaboussure: 'éclaboussure', ile: 'île' }
  };
  /* Pools are parsed once, at load, into {rarity: [answer, ...]} with every
     accepted spelling already keyed.  A malformed tier reads as empty rather
     than throwing, because a bad line must never break the table. */
  const parsePool = (blob, locale) => {
    const out = {};
    const pretty = PRETTY[locale] || {};
    for (const token of RARITY_KEYS) out[token] = [];
    for (const tier of String(blob || '').split('||')) {
      const at = tier.indexOf(':');
      if (at < 0) continue;
      const rarity = tier.slice(0, at).trim();
      if (!Object.prototype.hasOwnProperty.call(out, rarity)) continue;
      const words = tier.slice(at + 1).split(';').map((w) => w.trim()).filter(Boolean);
      for (const raw of words) {
        const key = wordKey(raw);
        if (!key) continue;
        if (out[rarity].some((entry) => entry.key === key)) continue;
        out[rarity].push({ key: key, raw: pretty[key] || raw, keys: keyForms(raw).concat(keyForms(key)) });
      }
    }
    /* One answer, one shelf.  If a word was authored in two tiers it lives in
       the rarest of them, so the grading and the listing never disagree. */
    const seen = [];
    for (const rarity of RARITY_KEYS.slice().reverse()) {
      out[rarity] = out[rarity].filter((entry) => {
        if (seen.includes(entry.key)) return false;
        seen.push(entry.key);
        return true;
      });
    }
    return out;
  };
  /* Parsed once per pool and tongue; the shape is { rarity: [answer] }. */
  const POOLS = {};
  for (const id of Object.keys(RAW_POOLS)) {
    POOLS[id] = {};
    for (const locale of ['en', 'es', 'fr']) POOLS[id][locale] = parsePool(RAW_POOLS[id][locale], locale);
  }
  const poolSize = (poolId, locale) => {
    const p = POOLS[poolId] && POOLS[poolId][LOCALES.includes(locale) ? locale : 'en'];
    if (!p) return 0;
    return RARITY_KEYS.reduce((total, r) => total + p[r].length, 0);
  };
  const answerRarity = (poolId, locale, text) => {
    const pool = POOLS[poolId];
    if (!pool) return null;
    const forms = keyForms(text);
    if (!forms.length) return null;
    /* His own tongue first, then the other two: a Spanish answer at an English
       prompt still proves he knows the animal, and the shelf is the same sea. */
    const order = [LOCALES.includes(locale) ? locale : 'en'].concat(LOCALES.filter((l) => l !== (LOCALES.includes(locale) ? locale : 'en')));
    for (const lang of order) {
      for (const rarity of RARITY_KEYS.slice().reverse()) {
        for (const entry of pool[lang][rarity]) {
          for (const f of forms) if (entry.keys.includes(f)) return rarity;
        }
      }
    }
    return null;
  };
  /* A wrong answer shows one thing that would have counted: the shallowest
     accepted answer of the pool, in the tongue being played. */
  const reveal = (promptId, locale) => {
    const prompt = PROMPT_BY_ID[promptId];
    if (!prompt) return null;
    const pool = POOLS[prompt.pool];
    if (!pool) return null;
    const lang = POOLS[prompt.pool][LOCALES.includes(locale) ? locale : 'en'];
    for (const rarity of RARITY_KEYS) if (lang[rarity].length) return { text: lang[rarity][0].raw, rarity: rarity };
    return null;
  };

  /* ------------------------------------------------------------- prompts -- */
  /* A prompt is a question plus the pool that grades it.  Its rarity is where
     it sits on the dive profile, so the deep questions are the valuable ones. */
  const Q = (id, pool, rarity, en, es, fr) => ({ id: id, pool: pool, rarity: rarity, en: en, es: es, fr: fr });
  const PROMPTS = Object.freeze([
    Q('ocean-animal', 'seaAnimal', 'common', 'Name an animal that lives in the ocean', 'Nombra un animal que vive en el oceano', 'Nombra un animal qui vit dans l ocean'),
    Q('ocean-animal-deep', 'seaAnimal', 'uncommon', 'Name an ocean animal most people never see', 'Nombra un animal marino que casi nadie ve', 'Nombra un animal marin que presque personne ne voit'),
    Q('ocean-animal-rare', 'seaAnimal', 'rare', 'Name a strange animal that really lives in the sea', 'Nombra un animal raro que vive de verdad en el mar', 'Nombra un animal bizarre qui vit vraiment dans la mer'),
    Q('ocean-animal-legend', 'seaAnimal', 'legendary', 'Name an ocean animal that feels like a legend', 'Nombra un animal marino que parece una leyenda', 'Nombra un animal marin qui semble une legende'),
    Q('ocean-animal-krillion', 'seaAnimal', 'krillion', 'Name the rarest thing you know that swims the deep', 'Nombra lo mas raro que conoces que nada en lo profundo', 'Nombra la chose la plus rare que tu connais et qui nage dans les profondeurs'),
    Q('big-fish', 'fishName', 'common', 'Name a fish you could eat', 'Nombra un pescado que te podrias comer', 'Nombra un poisson que tu pourrais manger'),
    Q('fast-fish', 'fishName', 'uncommon', 'Name a fish famous for being fast', 'Nombra un pez famoso por ser rapido', 'Nombra un poisson connu pour etre rapide'),
    Q('weird-fish', 'fishName', 'rare', 'Name a fish that looks like an alien', 'Nombra un pez con aspecto de extraterrestre', 'Nombra un poisson qui ressemble a un extraterrestre'),
    Q('famous-fish', 'fishName', 'legendary', 'Name a fish from a story or a real legend', 'Nombra un pez de una historia o una leyenda real', 'Nombra un poisson d une histoire ou d une legende'),
    Q('lost-fish', 'fishName', 'krillion', 'Name a fish that was a fossil before anyone saw one alive', 'Nombra un pez que era fosil antes de que nadie viera uno vivo', 'Nombra un poisson qui etait un fossile avant qu on en voie un vivant'),
    Q('beach-find', 'oceanFind', 'common', 'Name something you can pick up on a beach', 'Nombra algo que puedes recoger en una playa', 'Nombra quelque chose que tu peux ramasser sur une plage'),
    Q('floating-find', 'oceanFind', 'uncommon', 'Name something the sea carries for a long way', 'Nombra algo que el mar lleva muy lejos', 'Nombra quelque chose que la mer porte tres loin'),
    Q('deep-find', 'oceanFind', 'rare', 'Name something found only deep under water', 'Nombra algo que solo se encuentra muy bajo el agua', 'Nombra quelque chose trouve seulement tres sous l eau'),
    Q('lost-find', 'oceanFind', 'legendary', 'Name a treasure people still look for at sea', 'Nombra un tesoro que todavia se busca en el mar', 'Nombra un tresor cherche encore en mer'),
    Q('impossible-find', 'oceanFind', 'krillion', 'Name something impossible you would love to find down there', 'Nombra algo imposible que te encantaria encontrar alli abajo', 'Nombra quelque chose d impossible que tu adorerais trouver la-dessous'),
    Q('sea-colour', 'colour', 'common', 'Say a colour you see at the sea', 'Di un color que ves en el mar', 'Dis une couleur que tu vois dans la mer'),
    Q('reef-colour', 'colour', 'uncommon', 'Say a colour of a coral reef', 'Di un color de un arrecife de coral', 'Dis une couleur d un recif corallien'),
    Q('deep-colour', 'colour', 'rare', 'Say a colour you only see deep down', 'Di un color que solo se ve en la profundidad', 'Dis une couleur que tu vois seulement en profondeur'),
    Q('glow-colour', 'colour', 'legendary', 'Say the colour of living light in the sea', 'Di el color de la luz viva del mar', 'Dis la couleur de la lumiere vivante de la mer'),
    Q('one-number', 'number', 'common', 'Say a number from 1 to 10', 'Di un numero del 1 al 10', 'Dis un nombre de 1 a 10'),
    Q('teen-number', 'number', 'uncommon', 'Say a number from 11 to 20', 'Di un numero del 11 al 20', 'Dis un nombre de 11 a 20'),
    Q('lucky-number', 'number', 'rare', 'Say the luckiest number you can think of', 'Di el numero mas afortunado que se te ocurra', 'Dis le nombre le plus chanceux qui te vient'),
    Q('count-number', 'number', 'legendary', 'Say how many prompts you have answered today, as a number', 'Di cuantas preguntas has respondido hoy, como numero', 'Dis combien de questions tu as repondu aujourd hui, en chiffre'),
    Q('boat-name', 'boatName', 'common', 'Name something that floats and carries people', 'Nombra algo que flota y lleva gente', 'Nombra quelque chose qui flotte et porte des gens'),
    Q('old-boat', 'boatName', 'uncommon', 'Name a ship from the age of sail', 'Nombra un barco de la epoca de la vela', 'Nombra un navire de l age de la voile'),
    Q('deep-boat', 'boatName', 'rare', 'Name a vessel that goes under the water', 'Nombra una nave que se mete bajo el agua', 'Nombra un navire qui passe sous l eau'),
    Q('famous-boat', 'boatName', 'legendary', 'Name a ship from a famous story', 'Nombra un barco de una historia famosa', 'Nombra un navire d une histoire celebre'),
    Q('ghost-boat', 'boatName', 'krillion', 'Name a ship nobody should ever sail again', 'Nombra un barco que nadie deberia volver a navegar', 'Nombra un navire que personne ne devrait revoir naviguer'),
    Q('sea-plant', 'seaPlant', 'common', 'Name something green that grows in the sea', 'Nombra algo verde que crece en el mar', 'Nombra quelque chose de vert qui pousse dans la mer'),
    Q('reef-plant', 'seaPlant', 'uncommon', 'Name something that builds a reef', 'Nombra algo que construye un arrecife', 'Nombra quelque chose qui construit un recif'),
    Q('kelp-plant', 'seaPlant', 'rare', 'Name a seaweed a diver could hide behind', 'Nombra un alga detras de la que un buceador podria esconderse', 'Nombra une algue derriere laquelle un plongeur pourrait se cacher'),
    Q('ancient-plant', 'seaPlant', 'legendary', 'Name a plant that has been in the sea for ages', 'Nombra una planta que lleva edades en el mar', 'Nombra une plante qui est dans la mer depuis des ages'),
    Q('sea-weather', 'weather', 'common', 'Name the weather at sea today', 'Nombra el tiempo en el mar hoy', 'Nombra le temps en mer aujourd hui'),
    Q('bad-weather', 'weather', 'uncommon', 'Name a storm with a famous name shape', 'Nombra una tormenta con nombre de tormenta de verdad', 'Nombra une tempete avec un vrai nom de tempete'),
    Q('wild-weather', 'weather', 'rare', 'Name a sea danger that has swallowed ships', 'Nombra un peligro del mar que se ha tragado barcos', 'Nombra un danger marin qui a avale des navires'),
    Q('calm-weather', 'weather', 'legendary', 'Name the calmest thing the sea can do', 'Nombra lo mas tranquilo que puede hacer el mar', 'Nombra la chose la plus calme que la mer puisse faire'),
    Q('feel-swim', 'feeling', 'common', 'Say how it feels to swim in the sea', 'Di como se siente nadar en el mar', 'Dis comment ca fait de nager dans la mer'),
    Q('feel-deep', 'feeling', 'uncommon', 'Say how a diver feels in the dark water', 'Di como se siente un buceador en el agua oscura', 'Dis comment un plongeur se sent dans l eau sombre'),
    Q('feel-abyss', 'feeling', 'rare', 'Say how you would feel alone in the abyss', 'Di como te sentirias solo en el abiso', 'Dis comment tu te sentirais seul dans l abysse'),
    Q('feel-whale', 'feeling', 'legendary', 'Say how the sea makes you feel, in one deep word', 'Di como te hace sentir el mar, en una palabra profunda', 'Dis ce que la mer te fait ressentir, en un mot profond'),
    Q('swim-gear', 'swimwear', 'common', 'Name something you wear to swim', 'Nombra algo que llevas para nadar', 'Nombra quelque chose que tu portes pour nager'),
    Q('diver-gear', 'swimwear', 'uncommon', 'Name something a scuba diver wears', 'Nombra algo que lleva un buceador', 'Nombra quelque chose qu un plongeur porte'),
    Q('pro-gear', 'swimwear', 'rare', 'Name a tool a deep-sea pro carries', 'Nombra una herramienta que lleva un profesional de profundidad', 'Nombra un outil qu un pro de la plongee profonde emporte'),
    Q('one-treasure', 'treasure', 'common', 'Name something a pirate would grab first', 'Nombra lo primero que agarraria un pirata', 'Nombra ce qu un pirate attraperait en premier'),
    Q('chest-treasure', 'treasure', 'uncommon', 'Name something you would find in a sunken chest', 'Nombra algo que encontrarias en un cofre hundido', 'Nombra quelque chose trouve dans un coffre coule'),
    Q('rich-treasure', 'treasure', 'rare', 'Name a treasure only a museum could hold', 'Nombra un tesoro que solo un museo podria guardar', 'Nombra un tresor qu un musee seul pourrait garder'),
    Q('true-treasure', 'treasure', 'legendary', 'Name the greatest treasure of all the seas', 'Nombra el mayor tesoro de todos los mares', 'Nombra le plus grand tresor de toutes les mers'),
    Q('sea-noise', 'seaSound', 'common', 'Name a sound the sea makes', 'Nombra un sonido que hace el mar', 'Nombra un bruit que la mer fait'),
    Q('reef-noise', 'seaSound', 'uncommon', 'Name a noise you hear on a reef', 'Nombra un ruido que oyes en un arrecife', 'Nombra un bruit que tu entends sur un recif'),
    Q('whale-song', 'seaSound', 'rare', 'Name a sound only the deep makes', 'Nombra un sonido que solo hace la profundidad', 'Nombra un son que seule la profondeur produit'),
    Q('deep-word', 'deepWord', 'common', 'Say one word for what the sea is like', 'Di una palabra de como es el mar', 'Dis un mot pour decrire la mer'),
    Q('deeper-word', 'deepWord', 'uncommon', 'Say a word for the water far below you', 'Di una palabra para el agua muy bajo tus pies', 'Dis un mot pour l eau tres loin sous toi'),
    Q('science-word', 'deepWord', 'rare', 'Say a science word for the deep sea', 'Di una palabra cientifica del mar profundo', 'Dis un mot scientifique pour la mer profonde'),
    Q('zone-word', 'deepWord', 'legendary', 'Name a layer of the sea by its real name', 'Nombra una capa del mar por su nombre real', 'Nombra une couche de la mer par son vrai nom'),
    Q('island-thing', 'islandWord', 'common', 'Name something that makes an island an island', 'Nombra algo que hace que una isla sea una isla', 'Nombra quelque chose qui fait une ile une ile'),
    Q('island-shape', 'islandWord', 'uncommon', 'Name a shape of coast or land in the sea', 'Nombra una forma de costa o tierra en el mar', 'Nombra une forme de cote ou de terre dans la mer'),
    Q('lost-island', 'islandWord', 'legendary', 'Name an island that probably never existed', 'Nombra una isla que probablemente nunca existio', 'Nombra une ile qui n a probablement jamais existe'),
    Q('sea-food', 'food', 'common', 'Name a food that came from the sea', 'Nombra una comida que vino del mar', 'Nombra un aliment qui vient de la mer'),
    Q('fancy-sea-food', 'food', 'uncommon', 'Name a sea food a chef would serve cold', 'Nombra un marisco que un chef serviria frio', 'Nombra un fruit de mer qu un chef servirait froid'),
    Q('brave-sea-food', 'food', 'rare', 'Name a sea food you need courage to try', 'Nombra un marisco para el que hace falta valor', 'Nombra un fruit de mer qu il faut du courage pour gouter'),
    Q('sea-action', 'action', 'common', 'Name something you do in the water', 'Nombra algo que haces en el agua', 'Nombra quelque chose que tu fais dans l eau'),
    Q('animal-action', 'action', 'uncommon', 'Name something an ocean animal does all day', 'Nombra algo que un animal marino hace todo el dia', 'Nombra quelque chose qu un animal marin fait toute la journee'),
    Q('deep-action', 'action', 'rare', 'Name something only deep-sea life can do', 'Nombra algo que solo puede hacer la vida abisal', 'Nombra quelque chose que seule la vie abyssale peut faire'),
    Q('small-big', 'size', 'common', 'Say one word for how big the ocean is', 'Di una palabra de lo grande que es el oceano', 'Dis un mot pour dire a quel point l ocean est grand'),
    Q('shape-word', 'shape', 'common', 'Name a shape you can see in a shell', 'Nombra una forma que puedes ver en una concha', 'Nombra une forme que tu peux voir dans un coquillage'),
    Q('bug-near-water', 'bug', 'uncommon', 'Name a bug that lives near water', 'Nombra un bicho que vive cerca del agua', 'Nombra un insecte qui vit pres de l eau'),
    Q('pokemon-water', 'pokemon', 'rare', 'Name a water Pokemon', 'Nombra un Pokemon de agua', 'Nombra un Pokemon eau'),
    Q('krillion-word', 'treasure', 'krillion', 'Name the rarest treasure a krill could guard', 'Nombra el tesoro mas raro que un krill podria guardar', 'Nombra le tresor le plus rare qu un krill pourrait garder')
  ]);
  const PROMPT_BY_ID = {};
  for (const p of PROMPTS) PROMPT_BY_ID[p.id] = p;

  const LOCALES = ['en', 'es', 'fr'];
  const label = (row, locale) => row[LOCALES.includes(locale) ? locale : 'en'] || row.en;

  /* ------------------------------------------------------------- the day -- */
  /* A tiny deterministic shuffle: the same date always gives the same seven,
     on any device, with no network. */
  const hashDate = (key) => {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < key.length; i += 1) { h ^= key.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h >>> 0;
  };
  const lcg = (seed) => { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };
  const dayKey = (now) => {
    const d = now instanceof Date ? now : new Date(Number(now) || Date.now());
    const m = String(d.getMonth() + 1).padStart(2, '0'), day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  };
  const promptsForDay = (key, count) => {
    const want = Number.isFinite(count) ? Math.max(1, Math.min(PROMPTS.length, Math.floor(count))) : DAY_PROMPTS;
    const rand = lcg(hashDate('krillion-ocean|' + String(key || dayKey(Date.now()))));
    const bag = PROMPTS.slice();
    for (let i = bag.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rand() * (i + 1));
      const keep = bag[i]; bag[i] = bag[j]; bag[j] = keep;
    }
    /* Never seven shallow prompts: keep the deepest that the shuffle brought,
       then fill with the rest of the draw. */
    const picked = bag.slice(0, want);
    if (!picked.some((p) => RARITIES[p.rarity].order >= 4)) {
      const deep = bag.filter((p) => RARITIES[p.rarity].order >= 4);
      if (deep.length) picked[picked.length - 1] = deep[0];
    }
    return picked;
  };
  /* Unlimited mode walks the whole shelf, always in the same order, so a long
     practice session never repeats until it has seen everything. */
  const unlimitedOrder = () => PROMPTS.slice();

  /* ------------------------------------------------------------ the state -- */
  const EMPTY = () => ({ version: VERSION, date: '', answered: {}, xp: 0, gems: 0, depth: 0, answers: 0, correct: 0, krillion: 0, skins: { owned: ['krill'], equipped: 'krill' }, lifetime: { xp: 0, gems: 0, earned: 0, dives: 0, best: 0 } });
  const count = (v) => Number.isSafeInteger(v) && v >= 0;
  /* Anything that cannot be read reads as a fresh dive, never as a free one. */
  const normalize = (raw) => {
    const base = EMPTY();
    if (!raw || typeof raw !== 'object' || Array.isArray(raw) || raw.version !== VERSION) return base;
    const out = base;
    if (typeof raw.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.date)) out.date = raw.date;
    /* A day with no date is not a day: answers only count under a date. */
    if (out.date && raw.answered && typeof raw.answered === 'object' && !Array.isArray(raw.answered)) {
      for (const id of Object.keys(raw.answered)) {
        if (!PROMPT_BY_ID[id]) continue;
        const rec = raw.answered[id];
        if (!rec || typeof rec !== 'object') continue;
        if (rec.correct !== true && rec.correct !== false) continue;
        if (!count(rec.xp) || !count(rec.depth) || !RARITIES[rec.rarity]) continue;
        out.answered[id] = { correct: rec.correct === true, xp: rec.xp, depth: rec.depth, rarity: rec.rarity };
      }
    }
    /* Today's counters are derived from the ledger and never read, so a save
       cannot claim an XP total it did not earn answer by answer. */
    for (const id of Object.keys(out.answered).sort()) {
      const rec = out.answered[id];
      out.answers += 1;
      out.xp += rec.xp;
      if (rec.correct !== true) continue;
      out.correct += 1;
      if (rec.rarity === 'krillion') out.krillion += 1;
      if (rec.depth > out.depth) out.depth = rec.depth;
    }
    /* Gems are a wallet, so they are read -- but only as a whole number. */
    if (count(raw.gems)) out.gems = raw.gems;
    const skins = raw.skins;
    if (skins && typeof skins === 'object' && !Array.isArray(skins)) {
      if (Array.isArray(skins.owned)) {
        const owned = ['krill'];
        for (const id of skins.owned) if (typeof id === 'string' && SKIN_BY_ID[id] && !owned.includes(id)) owned.push(id);
        out.skins.owned = owned;
      }
      if (typeof skins.equipped === 'string' && out.skins.owned.includes(skins.equipped) && SKIN_BY_ID[skins.equipped]) out.skins.equipped = skins.equipped;
    }
    const life = raw.lifetime;
    if (life && typeof life === 'object' && !Array.isArray(life)) {
      for (const k of ['xp', 'gems', 'earned', 'dives', 'best']) if (count(life[k])) out.lifetime[k] = life[k];
    }
    return out;
  };
  const validate = (raw) => {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw) || raw.version !== VERSION) return false;
    if (raw.date !== '' && !/^\d{4}-\d{2}-\d{2}$/.test(String(raw.date))) return false;
    if (!raw.skins || typeof raw.skins !== 'object' || !Array.isArray(raw.skins.owned) || !raw.skins.owned.includes('krill')) return false;
    if (typeof raw.skins.equipped !== 'string' || !SKIN_BY_ID[raw.skins.equipped]) return false;
    if (!count(raw.gems)) return false;
    const clean = normalize(raw);
    return JSON.stringify(clean) === JSON.stringify(raw);
  };

  /* --------------------------------------------------------------- skins -- */
  /* One pixel krill, painted from a character map so a skin is only a palette
     and a flag, never a new drawing.  Nothing vector about it. */
  const SPRITE_ROWS = [
    '......................',
    '..............6..6....',
    '...............66.....',
    '............711111111.',
    '.....77771111111111444',
    '....711111111111111454',
    '...771112222222222211.',
    '....7111111111111111..',
    '.......3..3..3..3.....',
    '......................'
  ];
  const CROWN_ROWS = ['.8.8.8.', '8888888'];
  const SPRITE = Object.freeze({
    width: SPRITE_ROWS.reduce((w, r) => Math.max(w, r.length), 0),
    height: SPRITE_ROWS.length,
    rows: SPRITE_ROWS.slice(),
    crown: CROWN_ROWS.slice(),
    crownAt: [13, 0]
  });

  const SKINS = Object.freeze([
    { id: 'krill', rarity: 'common', price: 0, crown: false, name: { en: 'Reef Krill', es: 'Krill del Arrecife', fr: 'Krill du Recif' }, colors: { '1': '#ff7a52', '2': '#b8431f', '3': '#6d2a12', '4': '#fffdf7', '5': '#1d1410', '6': '#ffd6a8', '7': '#ffc09a', '8': '#ffb066' } },
    { id: 'tidepool', rarity: 'common', price: 40, crown: false, name: { en: 'Tidepool', es: 'Charca', fr: 'Flaque' }, colors: { '1': '#4fd0c2', '2': '#1d8c86', '3': '#10554f', '4': '#fffdf7', '5': '#10241f', '6': '#b7fff2', '7': '#a6f2e4', '8': '#5fe8d8' } },
    { id: 'sunfish', rarity: 'common', price: 40, crown: false, name: { en: 'Sun Midge', es: 'Mosca del Sol', fr: 'Mouche du soleil' }, colors: { '1': '#ffd45c', '2': '#c98a12', '3': '#7a5307', '4': '#fffdf7', '5': '#2a1f04', '6': '#fff0b8', '7': '#ffe59a', '8': '#ffcc4a' } },
    { id: 'coralbell', rarity: 'common', price: 60, crown: false, name: { en: 'Coral Bell', es: 'Campana de Coral', fr: 'Cloche de corail' }, colors: { '1': '#ff8fb8', '2': '#c2446f', '3': '#7a1f40', '4': '#fffdf7', '5': '#22101a', '6': '#ffd0e2', '7': '#ffbdd6', '8': '#ff6fae' } },
    { id: 'abyss', rarity: 'uncommon', price: 110, crown: false, name: { en: 'Abyss Watcher', es: 'Vigia Abisal', fr: 'Veilleur abyssal' }, colors: { '1': '#2f4b7a', '2': '#16264d', '3': '#0b1430', '4': '#dff4ff', '5': '#04080f', '6': '#7fb6ff', '7': '#5b86c9', '8': '#43e0ff' } },
    { id: 'glow', rarity: 'uncommon', price: 140, crown: false, name: { en: 'Glow Plankton', es: 'Plancton Luminiscente', fr: 'Plancton luminescent' }, colors: { '1': '#8effa8', '2': '#2fae5f', '3': '#146033', '4': '#f4fff5', '5': '#06210f', '6': '#d6ffdf', '7': '#bcffcc', '8': '#3dffa0' } },
    { id: 'storm', rarity: 'rare', price: 240, crown: true, name: { en: 'Storm Rider', es: 'Jinete de Tormenta', fr: 'Cavalier d orage' }, colors: { '1': '#b9a7ff', '2': '#6a4fd0', '3': '#362470', '4': '#fffdf7', '5': '#150e2e', '6': '#e2d8ff', '7': '#cfc0ff', '8': '#ffe066' } },
    { id: 'pearl', rarity: 'rare', price: 280, crown: true, name: { en: 'Pearl Diver', es: 'Buceador de Perlas', fr: 'Plongeur de nacre' }, colors: { '1': '#f6f2e8', '2': '#b8ad9a', '3': '#6f6558', '4': '#ffffff', '5': '#231d16', '6': '#fffaf0', '7': '#fff6e6', '8': '#ffe9a8' } },
    { id: 'magma', rarity: 'legendary', price: 460, crown: true, name: { en: 'Vent Magma', es: 'Magma de Hidrotermal', fr: 'Magma hydrothermal' }, colors: { '1': '#ff5a2b', '2': '#8f1b06', '3': '#4a0d02', '4': '#fff4d0', '5': '#180700', '6': '#ffb14d', '7': '#ff8a4c', '8': '#ffdd33' } },
    { id: 'krillion', rarity: 'krillion', price: 900, crown: true, name: { en: 'Krillion Prime', es: 'Krillion Prime', fr: 'Krillion Prime' }, colors: { '1': '#ffe14d', '2': '#c98b00', '3': '#5e3d00', '4': '#fffdf7', '5': '#241600', '6': '#fff3b0', '7': '#ffee9c', '8': '#ff4fd8' } }
  ]);
  const SKIN_BY_ID = {};
  for (const s of SKINS) SKIN_BY_ID[s.id] = s;

  const paletteFor = (skinId) => {
    const skin = SKIN_BY_ID[skinId] || SKIN_BY_ID.krill;
    return Object.freeze({ id: skin.id, crown: skin.crown === true, colors: Object.freeze(Object.assign({}, skin.colors)) });
  };

  /* ------------------------------------------------------------- the dive -- */
  /* Rules in one place so the browser and the engine test agree:
     * a prompt can only be answered once per day, and only for today;
     * a correct answer pays the XP of the ANSWER's rarity;
     * the deepest correct prompt is what sets gems and the end bonus;
     * an unlimited dive never writes and never pays. */
  const payFor = (answerRarityKey) => (RARITIES[answerRarityKey] ? RARITIES[answerRarityKey].xp : 0);
  const status = (rawState, now, opts) => {
    const options = opts || {};
    const state = normalize(rawState);
    const today = dayKey(now);
    const fresh = state.date !== today;
    const answered = fresh ? {} : state.answered;
    const done = Object.keys(answered).filter((id) => answered[id].correct === true).length;
    const day = promptsForDay(today, options.count);
    const remaining = fresh ? DAY_PROMPTS : Math.max(0, DAY_PROMPTS - Object.keys(answered).length);
    const depth = fresh ? 0 : state.depth;
    return Object.freeze({
      version: VERSION, today: today, fresh: fresh === true, prompts: day,
      answered: Object.keys(answered).length, correct: fresh ? 0 : state.correct,
      answeredToday: done, remaining: remaining, left: Math.max(0, DAY_PROMPTS - done),
      xp: fresh ? 0 : state.xp, gems: state.gems, depth: depth,
      krillion: fresh ? 0 : state.krillion,
      lifetime: Object.assign({}, state.lifetime),
      skins: Object.freeze({ owned: state.skins.owned.slice(), equipped: state.skins.equipped }),
      timerMs: TIMER_MS, dayPrompts: DAY_PROMPTS
    });
  };
  /* Decide one answer.  Nothing is written here: the caller applies the patch
     through the app's own guarded save. */
  const answer = (rawState, promptId, text, now, opts) => {
    const options = opts || {};
    const unlimited = options.unlimited === true;
    const state = normalize(rawState);
    const today = dayKey(now);
    const prompt = PROMPT_BY_ID[promptId];
    if (!prompt) return { ok: false, reason: 'unknown prompt' };
    const typed = String(text == null ? '' : text).trim();
    /* The clock passing is an answer too: it spends the slot and pays nothing.
       A wrong answer never sets the depth, because only right ones go deeper. */
    if (!typed && options.timeout !== true) return { ok: false, reason: 'write an answer first' };
    if (unlimited) {
      const found = answerRarity(prompt.pool, options.locale, typed);
      return {
        ok: true, unlimited: true, correct: found !== null, rarity: found || prompt.rarity,
        answerRarity: found, promptRarity: prompt.rarity, timedOut: options.timeout === true,
        depth: found === null ? 0 : RARITIES[found].m, xp: 0, gems: 0, bonus: 0, answer: typed,
        promptId: promptId, reason: found === null ? 'not in the sea' : null, state: state
      };
    }
    const staleDay = state.date !== today;
    if (staleDay) {
      /* A save from another day: today's dive starts clean, the shelf carries. */
      state.answered = {}; state.date = today;
      state.xp = 0; state.correct = 0; state.krillion = 0; state.depth = 0; state.answers = 0;
    }
    /* Only today's seven are today's dive: a prompt left over from before
       midnight must not spend a slot of the new day's sea. */
    if (!promptsForDay(today).some((p) => p.id === promptId)) return { ok: false, staleDay: staleDay, reason: "that prompt is not on today's shelf" };
    if (state.answered[promptId]) return { ok: false, reason: 'you already dived this one today' };
    if (Object.keys(state.answered).length >= DAY_PROMPTS) return { ok: false, reason: 'seven prompts a day is the dive' };
    const found = answerRarity(prompt.pool, options.locale, typed);
    /* The depth is what the player actually named, not what the prompt asked
       for: a wrong answer stays on the surface and banks no metres. */
    const depth = found === null ? 0 : RARITIES[found].m;
    const xp = found === null ? 0 : payFor(found);
    const next = normalize(Object.assign({}, state, { answered: Object.assign({}, state.answered), date: today }));
    next.answered[promptId] = { correct: found !== null, xp: xp, depth: depth, rarity: found || prompt.rarity };
    let totalXp = 0, correct = 0, krillion = 0, best = 0, answers = 0;
    for (const id of Object.keys(next.answered)) {
      const rec = next.answered[id];
      answers += 1;
      totalXp += rec.xp;
      if (rec.correct !== true) continue;
      correct += 1;
      if (rec.rarity === 'krillion') krillion += 1;
      if (rec.depth > best) best = rec.depth;
    }
    const bonus = Math.round(best * DEPTH_BONUS_PER_METRE);
    const gems = Math.floor(best * GEM_PER_METRE) + krillion;
    next.answers = answers; next.correct = correct; next.krillion = krillion;
    next.xp = totalXp; next.depth = best; next.gems = state.gems;
    /* The dive closes the moment its seventh slot fills.  The ledger is the
       answered map under today's date, so replaying the same save answers the
       same seven and closes once: the reward cannot be taken twice. */
    const finished = Object.keys(next.answered).length >= DAY_PROMPTS && Object.keys(state.answered).length < DAY_PROMPTS;
    const patch = Object.assign({}, next, {
      answered: Object.assign({}, next.answered),
      skins: { owned: state.skins.owned.slice(), equipped: state.skins.equipped },
      lifetime: Object.assign({}, state.lifetime)
    });
    if (finished) {
      patch.lifetime.xp = state.lifetime.xp + totalXp + bonus;
      patch.lifetime.earned = state.lifetime.earned + gems;
      patch.lifetime.gems = state.gems + gems;
      patch.lifetime.dives = state.lifetime.dives + 1;
      patch.lifetime.best = Math.max(state.lifetime.best, best);
      patch.gems = patch.lifetime.gems;
    }
    return {
      ok: true, correct: found !== null, timedOut: options.timeout === true,
      rarity: found || prompt.rarity, answerRarity: found,
      promptRarity: prompt.rarity, depth: depth, bestDepth: best, xp: xp,
      gems: finished ? gems : 0, gemsToday: gems, bonus: finished ? bonus : 0,
      totalXp: totalXp + (finished ? bonus : 0), finished: finished, dayPrompts: DAY_PROMPTS,
      promptId: promptId, answer: typed, patch: patch, state: next
    };
  };
  /* The clock ran out on a prompt: the slot is spent, nothing pays, and the
     dive can still close on whatever else the player got right. */
  const fail = (rawState, promptId, now) => answer(rawState, promptId, '', now, { timeout: true });
  const buy = (rawState, skinId) => {
    const state = normalize(rawState);
    const skin = SKIN_BY_ID[skinId];
    if (!skin) return { ok: false, reason: 'no such skin' };
    if (state.skins.owned.includes(skinId)) return { ok: false, reason: 'you already own that krill' };
    if (state.gems < skin.price) return { ok: false, reason: 'not enough Ocean Gems' };
    const balance = state.gems - skin.price;
    const patch = Object.assign({}, state, {
      gems: balance,
      skins: { owned: state.skins.owned.concat([skinId]), equipped: skinId },
      lifetime: Object.assign({}, state.lifetime, { gems: balance })
    });
    return { ok: true, skinId: skinId, gems: balance, patch: patch };
  };
  const equip = (rawState, skinId) => {
    const state = normalize(rawState);
    if (!SKIN_BY_ID[skinId]) return { ok: false, reason: 'no such skin' };
    if (!state.skins.owned.includes(skinId)) return { ok: false, reason: 'you have not bought that krill yet' };
    if (state.skins.equipped === skinId) return { ok: true, skinId: skinId, patch: Object.assign({}, state) };
    return { ok: true, skinId: skinId, patch: Object.assign({}, state, { skins: { owned: state.skins.owned.slice(), equipped: skinId } }) };
  };

  return Object.freeze({
    version: VERSION, DAY_PROMPTS: DAY_PROMPTS, TIMER_MS: TIMER_MS,
    RARITIES: RARITIES, RARITY_KEYS: RARITY_KEYS, PROMPTS: PROMPTS, POOLS: POOLS, SKINS: SKINS, SPRITE: SPRITE,
    DEPTH_BONUS_PER_METRE: DEPTH_BONUS_PER_METRE, GEM_PER_METRE: GEM_PER_METRE,
    diveKey: diveKey, keyForms: keyForms, wordKey: wordKey, dayKey: dayKey,
    promptsForDay: promptsForDay, unlimitedOrder: unlimitedOrder, payFor: payFor,
    poolSize: poolSize, answerRarity: answerRarity, reveal: reveal, PROMPT_BY_ID: PROMPT_BY_ID, VERSION: VERSION, promptById: (id) => PROMPT_BY_ID[id] || null,
    skinById: (id) => SKIN_BY_ID[id] || null, paletteFor: paletteFor,
    normalize: normalize, validate: validate, status: status, answer: answer, fail: fail, buy: buy, equip: equip,
    empty: EMPTY, label: label, LOCALES: LOCALES
  });
});
