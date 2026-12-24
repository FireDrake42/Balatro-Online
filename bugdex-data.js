/*
 * Bugdex: 24 little friends, their own art and their own facts.
 * Pure data plus deterministic helpers, shared by the browser and the QA
 * scripts. No runtime dice: every pick is a hash of a date or a run seed.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.BOBugdex = factory();
  }
}(typeof window !== 'undefined' ? window :
  (typeof globalThis !== 'undefined' ? globalThis : this), function () {
  'use strict';

  var COUNT = 24;
  var SKIN_UNLOCK = 12;
  var TRAIL_UNLOCK = 24;

  function svg(body) {
    return '<svg viewBox="0 0 48 48" width="48" height="48" aria-hidden="true" focusable="false">' + body + '</svg>';
  }

  var LEGS = '<path d="M14 26 L7 22 M14 31 L7 35 M34 26 L41 22 M34 31 L41 35" stroke="#2b1c10" stroke-width="2" stroke-linecap="round" fill="none"/>';

  var BUGS = [
    {
      id: 'ladybug', kind: 'ladybug',
      name: { en: 'Ladybug', es: 'Mariquita', fr: 'Coccinelle' },
      fact: {
        en: 'A ladybug can eat about fifty aphids in a single day. Gardeners love them for it.',
        es: 'Una mariquita puede comer unos cincuenta pulgones en un solo día. Por eso los jardineros las adoran.',
        fr: 'Une coccinelle peut manger une cinquantaine de pucerons en une seule journée. Les jardiniers l’adorent pour ça.'
      },
      art: svg(LEGS + '<ellipse cx="24" cy="27" rx="13" ry="12" fill="#e23b3b"/><path d="M24 15 V39" stroke="#1c1c22" stroke-width="2"/><circle cx="18" cy="23" r="2.2" fill="#1c1c22"/><circle cx="30" cy="23" r="2.2" fill="#1c1c22"/><circle cx="18" cy="32" r="2.2" fill="#1c1c22"/><circle cx="30" cy="32" r="2.2" fill="#1c1c22"/><circle cx="24" cy="13" r="5" fill="#1c1c22"/><path d="M21 9 L18 5 M27 9 L30 5" stroke="#1c1c22" stroke-width="2" stroke-linecap="round"/>')
    },
    {
      id: 'stag_beetle', kind: 'stag_beetle',
      name: { en: 'Stag Beetle', es: 'Escarabajo ciervo', fr: 'Lucane cerf-volant' },
      fact: {
        en: 'Stag beetle males carry huge jaws like antlers. They use them to lift rivals, not to bite.',
        es: 'Los machos del escarabajo ciervo llevan unas mandíbulas enormes como astas. Las usan para levantar rivales, no para morder.',
        fr: 'Les mâles du lucane portent d’énormes mandibules en forme de bois. Ils s’en servent pour soulever leurs rivaux, pas pour mordre.'
      },
      art: svg(LEGS.replace(/#2b1c10/g, '#2b1c10') + '<ellipse cx="24" cy="29" rx="11" ry="11" fill="#8a5a2b"/><path d="M24 19 V40" stroke="#3b2611" stroke-width="2"/><circle cx="24" cy="15" r="5" fill="#5a3a1c"/><path d="M20 12 Q14 7 13 2 M28 12 Q34 7 35 2" stroke="#5a3a1c" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M16 7 L13 5 M32 7 L35 5" stroke="#5a3a1c" stroke-width="2" stroke-linecap="round"/>')
    },
    {
      id: 'bumblebee', kind: 'bumblebee',
      name: { en: 'Bumblebee', es: 'Abejorro', fr: 'Bourdon' },
      fact: {
        en: 'Bumblebees are round and furry so they stay warm enough to fly on cold mornings.',
        es: 'Los abejorros son redondos y peludos para mantenerse calientes y poder volar en mañanas frías.',
        fr: 'Les bourdons sont ronds et poilus pour rester assez chauds afin de voler les matins froids.'
      },
      art: svg('<ellipse cx="17" cy="16" rx="9" ry="6" fill="#cfe8ff" opacity=".8" transform="rotate(-25 17 16)"/><ellipse cx="31" cy="16" rx="9" ry="6" fill="#cfe8ff" opacity=".8" transform="rotate(25 31 16)"/><ellipse cx="24" cy="27" rx="12" ry="10" fill="#f4c531"/><path d="M18 18 V36 M24 17 V37 M30 18 V36" stroke="#1c1c22" stroke-width="3"/><circle cx="24" cy="14" r="5.5" fill="#1c1c22"/><path d="M21 9 L18 4 M27 9 L30 4" stroke="#1c1c22" stroke-width="2" stroke-linecap="round"/>')
    },
    {
      id: 'honeybee', kind: 'honeybee',
      name: { en: 'Honeybee', es: 'Abeja melífera', fr: 'Abeille mellifère' },
      fact: {
        en: 'Honeybees tell their hive where flowers are by dancing in a figure eight.',
        es: 'Las abejas melíferas indican a su colmena dónde hay flores bailando en forma de ocho.',
        fr: 'Les abeilles mellifères indiquent à leur ruche où sont les fleurs en dansant en huit.'
      },
      art: svg('<ellipse cx="16" cy="17" rx="8" ry="5" fill="#e8f4ff" opacity=".75" transform="rotate(-20 16 17)"/><ellipse cx="32" cy="17" rx="8" ry="5" fill="#e8f4ff" opacity=".75" transform="rotate(20 32 17)"/><ellipse cx="24" cy="27" rx="9" ry="12" fill="#e8a020"/><path d="M16 22 H32 M15 28 H33 M17 34 H31" stroke="#2b1c10" stroke-width="2.5"/><circle cx="24" cy="12" r="5" fill="#2b1c10"/><path d="M21 8 L19 3 M27 8 L29 3" stroke="#2b1c10" stroke-width="2" stroke-linecap="round"/>')
    },
    {
      id: 'firefly', kind: 'firefly',
      name: { en: 'Firefly', es: 'Luciérnaga', fr: 'Luciole' },
      fact: {
        en: 'Fireflies glow because of a chemical reaction in their tail. The light gives almost no heat.',
        es: 'Las luciérnagas brillan por una reacción química en su cola. Esa luz apenas desprende calor.',
        fr: 'Les lucioles brillent grâce à une réaction chimique dans leur abdomen. Cette lumière ne dégage presque aucune chaleur.'
      },
      art: svg('<circle cx="24" cy="34" r="12" fill="#ffe066" opacity=".25"/><ellipse cx="24" cy="33" rx="7" ry="7" fill="#ffe066"/><ellipse cx="24" cy="20" rx="8" ry="7" fill="#3a2a1c"/><ellipse cx="13" cy="15" rx="7" ry="4" fill="#cfe8ff" opacity=".7" transform="rotate(-35 13 15)"/><ellipse cx="35" cy="15" rx="7" ry="4" fill="#cfe8ff" opacity=".7" transform="rotate(35 35 15)"/><circle cx="24" cy="13" r="4.5" fill="#2b1c10"/><path d="M21 9 L18 4 M27 9 L30 4" stroke="#2b1c10" stroke-width="2" stroke-linecap="round"/>')
    },
    {
      id: 'monarch', kind: 'monarch',
      name: { en: 'Monarch Butterfly', es: 'Mariposa monarca', fr: 'Monarque' },
      fact: {
        en: 'Monarch butterflies migrate thousands of kilometres, and no single one makes the whole trip.',
        es: 'Las mariposas monarca migran miles de kilómetros y ninguna hace sola el viaje completo.',
        fr: 'Les monarques migrent sur des milliers de kilomètres, et aucun individu ne fait tout le trajet seul.'
      },
      art: svg('<path d="M24 26 Q8 8 4 18 Q3 28 20 30 Z" fill="#f08a1c"/><path d="M24 26 Q40 8 44 18 Q45 28 28 30 Z" fill="#f08a1c"/><path d="M24 28 Q12 36 8 44 Q18 44 24 34 Z" fill="#f6b04a"/><path d="M24 28 Q36 36 40 44 Q30 44 24 34 Z" fill="#f6b04a"/><path d="M24 26 V38" stroke="#1c1c22" stroke-width="2.5"/><circle cx="24" cy="23" r="3.5" fill="#1c1c22"/><path d="M22 20 L19 15 M26 20 L29 15" stroke="#1c1c22" stroke-width="1.6" stroke-linecap="round"/><circle cx="12" cy="18" r="1.6" fill="#fff"/><circle cx="36" cy="18" r="1.6" fill="#fff"/>')
    },
    {
      id: 'dragonfly', kind: 'dragonfly',
      name: { en: 'Dragonfly', es: 'Libélula', fr: 'Libellule' },
      fact: {
        en: 'Dragonflies can hover, fly backwards and spot prey with eyes that see almost all around.',
        es: 'Las libélulas pueden quedarse quietas en el aire, volar hacia atrás y ver casi todo a su alrededor.',
        fr: 'Les libellules peuvent faire du surplace, voler en arrière et repérer leurs proies grâce à des yeux qui voient presque tout autour.'
      },
      art: svg('<path d="M24 14 L4 8 L6 20 L22 20 Z" fill="#bfe9ff" opacity=".7"/><path d="M24 14 L44 8 L42 20 L26 20 Z" fill="#bfe9ff" opacity=".7"/><path d="M22 22 L4 26 L7 34 L22 26 Z" fill="#bfe9ff" opacity=".55"/><path d="M26 22 L44 26 L41 34 L26 26 Z" fill="#bfe9ff" opacity=".55"/><circle cx="24" cy="14" r="4.5" fill="#1d7a8c"/><rect x="22.5" y="18" width="3" height="26" rx="1.5" fill="#1d7a8c"/><path d="M24 24 H18 M24 30 H18 M24 36 H19" stroke="#1d7a8c" stroke-width="2" stroke-linecap="round"/>')
    },
    {
      id: 'mantis', kind: 'mantis',
      name: { en: 'Praying Mantis', es: 'Mantis religiosa', fr: 'Mante religieuse' },
      fact: {
        en: 'A praying mantis can turn its head almost all the way around to watch for prey.',
        es: 'La mantis religiosa puede girar la cabeza casi por completo para vigilar a sus presas.',
        fr: 'La mante religieuse peut tourner la tête presque complètement pour guetter ses proies.'
      },
      art: svg('<path d="M24 6 L28 14 L20 14 Z" fill="#5fae3a"/><ellipse cx="24" cy="12" rx="6" ry="5" fill="#5fae3a"/><circle cx="21" cy="11" r="1.3" fill="#fff"/><circle cx="27" cy="11" r="1.3" fill="#fff"/><path d="M22 18 Q16 24 14 32 Q18 30 22 24 M26 18 Q32 24 34 32 Q30 30 26 24" stroke="#3f8a26" stroke-width="3" fill="none" stroke-linecap="round"/><ellipse cx="24" cy="34" rx="5" ry="10" fill="#5fae3a"/><path d="M24 22 V44" stroke="#3f8a26" stroke-width="2"/><path d="M20 42 L15 46 M28 42 L33 46" stroke="#3f8a26" stroke-width="2" stroke-linecap="round"/>')
    },
    {
      id: 'ant', kind: 'ant',
      name: { en: 'Ant', es: 'Hormiga', fr: 'Fourmi' },
      fact: {
        en: 'Ants leave invisible scent trails so their whole colony can find the same food again.',
        es: 'Las hormigas dejan rastros de olor invisibles para que toda la colonia vuelva a encontrar la misma comida.',
        fr: 'Les fourmis laissent des pistes odorantes invisibles pour que toute la colonie retrouve la même nourriture.'
      },
      art: svg('<path d="M12 26 L6 22 M12 30 L6 34 M36 26 L42 22 M36 30 L42 34 M24 30 L18 36 M24 30 L30 36" stroke="#3a1f10" stroke-width="2" stroke-linecap="round"/><circle cx="24" cy="14" r="5" fill="#4a2a14"/><ellipse cx="24" cy="22" rx="5" ry="4" fill="#4a2a14"/><ellipse cx="24" cy="32" rx="8" ry="7" fill="#4a2a14"/><path d="M22 10 L18 4 M26 10 L30 4" stroke="#4a2a14" stroke-width="1.6" stroke-linecap="round"/>')
    },
    {
      id: 'cricket', kind: 'cricket',
      name: { en: 'Cricket', es: 'Grillo', fr: 'Grillon' },
      fact: {
        en: 'Crickets chirp by rubbing their wings together. The warmer it is, the faster they sing.',
        es: 'Los grillos cantan frotando las alas. Cuanto más calor hace, más rápido cantan.',
        fr: 'Les grillons chantent en frottant leurs ailes. Plus il fait chaud, plus vite ils chantent.'
      },
      art: svg('<path d="M14 22 L6 12 L10 24 Z M34 22 L42 12 L38 24 Z" stroke="#4a6b1c" stroke-width="2.5" fill="#7aa832"/><ellipse cx="24" cy="28" rx="8" ry="12" fill="#7aa832"/><circle cx="24" cy="14" r="5.5" fill="#5a8a22"/><path d="M22 9 L12 4 M26 9 L36 4" stroke="#5a8a22" stroke-width="2" stroke-linecap="round"/><path d="M24 18 V40" stroke="#4a6b1c" stroke-width="2"/>')
    },
    {
      id: 'snail', kind: 'snail',
      name: { en: 'Snail', es: 'Caracol', fr: 'Escargot' },
      fact: {
        en: 'A snail’s shell grows with it for life, and it can sleep inside for months when it is dry.',
        es: 'La concha del caracol crece con él toda su vida y puede dormir dentro durante meses si hay sequía.',
        fr: 'La coquille de l’escargot grandit avec lui toute sa vie, et il peut y dormir des mois quand il fait sec.'
      },
      art: svg('<path d="M8 36 H40 Q40 40 36 40 H12 Q8 40 8 36 Z" fill="#d9b38c"/><path d="M10 36 Q6 26 12 22 L16 28" fill="#d9b38c"/><circle cx="26" cy="24" r="13" fill="#b97a4a"/><path d="M26 24 m0 -8 a8 8 0 1 1 -7 4" stroke="#7a4a22" stroke-width="2.5" fill="none" stroke-linecap="round"/><path d="M10 22 L7 14 M13 22 L15 13" stroke="#d9b38c" stroke-width="2" stroke-linecap="round"/><circle cx="7" cy="13" r="1.8" fill="#2b1c10"/><circle cx="15" cy="12" r="1.8" fill="#2b1c10"/>')
    },
    {
      id: 'spider', kind: 'spider',
      name: { en: 'Jumping Spider', es: 'Araña saltadora', fr: 'Araignée sauteuse' },
      fact: {
        en: 'Jumping spiders have four big front eyes and can pounce several times their own body length.',
        es: 'Las arañas saltadoras tienen cuatro ojos grandes delante y pueden saltar varias veces su propio tamaño.',
        fr: 'Les araignées sauteuses ont quatre grands yeux à l’avant et peuvent bondir sur plusieurs fois leur taille.'
      },
      art: svg('<path d="M16 24 L6 18 M16 28 L5 28 M17 32 L7 38 M32 24 L42 18 M32 28 L43 28 M31 32 L41 38" stroke="#2a2340" stroke-width="2.5" stroke-linecap="round"/><circle cx="24" cy="30" r="11" fill="#4a3d7a"/><circle cx="24" cy="17" r="6" fill="#2a2340"/><circle cx="21" cy="15" r="2" fill="#fff"/><circle cx="27" cy="15" r="2" fill="#fff"/><circle cx="21" cy="15" r="1" fill="#111"/><circle cx="27" cy="15" r="1" fill="#111"/><circle cx="21" cy="10" r="1.4" fill="#fff"/><circle cx="27" cy="10" r="1.4" fill="#fff"/>')
    },
    {
      id: 'luna_moth', kind: 'luna_moth',
      name: { en: 'Luna Moth', es: 'Polilla luna', fr: 'Papillon lune' },
      fact: {
        en: 'Adult luna moths have no mouth: they live about a week and only fly to find a mate.',
        es: 'Las polillas luna adultas no tienen boca: viven una semana y solo vuelan para encontrar pareja.',
        fr: 'Les papillons lune adultes n’ont pas de bouche : ils vivent environ une semaine et volent seulement pour trouver un partenaire.'
      },
      art: svg('<path d="M24 24 Q6 6 3 20 Q3 30 22 28 Z" fill="#b8e6c0"/><path d="M24 24 Q42 6 45 20 Q45 30 26 28 Z" fill="#b8e6c0"/><path d="M23 30 Q10 40 14 46 Q20 42 24 32 Z" fill="#d4f2d8"/><path d="M25 30 Q38 40 34 46 Q28 42 24 32 Z" fill="#d4f2d8"/><path d="M24 22 V36" stroke="#6fae7c" stroke-width="2.5"/><circle cx="24" cy="20" r="3.5" fill="#6fae7c"/><path d="M22 17 Q14 10 12 12 M26 17 Q34 10 36 12" stroke="#6fae7c" stroke-width="1.8" fill="none" stroke-linecap="round"/>')
    },
    {
      id: 'cicada', kind: 'cicada',
      name: { en: 'Cicada', es: 'Cigarra', fr: 'Cigale' },
      fact: {
        en: 'Some cicadas spend seventeen years underground as nymphs before coming out to sing.',
        es: 'Algunas cigarras pasan diecisiete años bajo tierra como ninfas antes de salir a cantar.',
        fr: 'Certaines cigales passent dix-sept ans sous terre à l’état de nymphe avant de sortir pour chanter.'
      },
      art: svg('<path d="M22 20 L5 14 L4 34 L21 30 Z" fill="#cfe9d8" opacity=".7"/><path d="M26 20 L43 14 L44 34 L27 30 Z" fill="#cfe9d8" opacity=".7"/><ellipse cx="24" cy="28" rx="7" ry="12" fill="#2f3a2f"/><path d="M20 24 H28 M20 30 H28 M20 36 H28" stroke="#7aa08a" stroke-width="2"/><circle cx="24" cy="14" r="6" fill="#2f3a2f"/><circle cx="17" cy="13" r="2.2" fill="#111"/><circle cx="31" cy="13" r="2.2" fill="#111"/>')
    },
    {
      id: 'rhino_beetle', kind: 'rhino_beetle',
      name: { en: 'Rhino Beetle', es: 'Escarabajo rinoceronte', fr: 'Scarabée rhinocéros' },
      fact: {
        en: 'Rhino beetles are among the strongest animals for their size and can lift hundreds of times their weight.',
        es: 'Los escarabajos rinoceronte están entre los animales más fuertes para su tamaño y pueden levantar cientos de veces su peso.',
        fr: 'Les scarabées rhinocéros sont parmi les animaux les plus forts pour leur taille et peuvent soulever des centaines de fois leur poids.'
      },
      art: svg('<path d="M14 26 L7 22 M14 31 L7 35 M34 26 L41 22 M34 31 L41 35" stroke="#1f2a14" stroke-width="2" stroke-linecap="round"/><ellipse cx="24" cy="29" rx="11" ry="12" fill="#3f5a2a"/><path d="M24 18 V41" stroke="#26381a" stroke-width="2"/><circle cx="24" cy="17" r="5.5" fill="#26381a"/><path d="M24 14 Q22 6 26 2 Q27 8 26 14 Z" fill="#6a7a4a"/><path d="M19 14 Q16 9 15 6" stroke="#26381a" stroke-width="2" fill="none" stroke-linecap="round"/>')
    },
    {
      id: 'jewel_beetle', kind: 'jewel_beetle',
      name: { en: 'Jewel Beetle', es: 'Escarabajo joya', fr: 'Bupreste bijou' },
      fact: {
        en: 'Jewel beetle shells sparkle with metallic colours that do not fade, even in old museum collections.',
        es: 'El caparazón del escarabajo joya brilla con colores metálicos que no se apagan, ni siquiera en colecciones antiguas.',
        fr: 'La carapace du bupreste bijou brille de couleurs métalliques qui ne s’effacent pas, même dans les vieilles collections.'
      },
      art: svg('<path d="M14 26 L7 22 M14 31 L7 35 M34 26 L41 22 M34 31 L41 35" stroke="#122a2a" stroke-width="2" stroke-linecap="round"/><ellipse cx="24" cy="29" rx="11" ry="12" fill="#1e9a8a"/><path d="M17 22 Q24 18 31 22 Q34 32 24 40 Q14 32 17 22 Z" fill="#2fd0b8" opacity=".55"/><path d="M24 18 V41" stroke="#0e6a60" stroke-width="2"/><circle cx="24" cy="16" r="5" fill="#0e6a60"/><path d="M21 12 L18 7 M27 12 L30 7" stroke="#0e6a60" stroke-width="2" stroke-linecap="round"/>')
    },
    {
      id: 'stick_insect', kind: 'stick_insect',
      name: { en: 'Stick Insect', es: 'Insecto palo', fr: 'Phasme' },
      fact: {
        en: 'Stick insects look exactly like twigs, and some can regrow a lost leg after moulting.',
        es: 'Los insectos palo parecen ramitas exactas y algunos pueden regenerar una pata perdida al mudar.',
        fr: 'Les phasmes ressemblent à de vraies brindilles, et certains peuvent reconstruire une patte perdue après la mue.'
      },
      art: svg('<path d="M24 10 V40" stroke="#7a8a3a" stroke-width="4" stroke-linecap="round"/><circle cx="24" cy="9" r="4" fill="#7a8a3a"/><path d="M22 6 L16 2 M26 6 L32 2" stroke="#7a8a3a" stroke-width="1.8" stroke-linecap="round"/><path d="M24 18 L14 14 M24 22 L34 18 M24 30 L14 34 M24 34 L34 38" stroke="#5f6e2a" stroke-width="2" stroke-linecap="round"/><path d="M24 40 L20 46 M24 40 L28 46" stroke="#5f6e2a" stroke-width="2" stroke-linecap="round"/>')
    },
    {
      id: 'weevil', kind: 'weevil',
      name: { en: 'Weevil', es: 'Gorgojo', fr: 'Charançon' },
      fact: {
        en: 'Weevils have a long snout and are famous for nibbling holes in stored grain and biscuits.',
        es: 'Los gorgojos tienen un hocico largo y son famosos por hacer agujeros en el grano guardado y las galletas.',
        fr: 'Les charançons ont un long museau et sont célèbres pour grignoter des trous dans les grains et les biscuits.'
      },
      art: svg('<path d="M14 28 L7 24 M14 33 L7 37 M34 28 L41 24 M34 33 L41 37" stroke="#3a2a1a" stroke-width="2" stroke-linecap="round"/><ellipse cx="24" cy="30" rx="10" ry="10" fill="#7a5a3a"/><path d="M17 26 Q24 22 31 26" stroke="#4a3520" stroke-width="2" fill="none"/><circle cx="24" cy="20" r="5" fill="#4a3520"/><path d="M24 17 Q30 12 36 13" stroke="#4a3520" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M22 16 L16 10 M26 16 L32 10" stroke="#4a3520" stroke-width="1.6" stroke-linecap="round"/>')
    },
    {
      id: 'lanternfly', kind: 'lanternfly',
      name: { en: 'Lanternfly', es: 'Mosca linterna', fr: 'Fulgoride' },
      fact: {
        en: 'Lanternflies cannot actually make light, even though their bright wing colours make them look like tiny lamps.',
        es: 'Las moscas linterna no producen luz de verdad, aunque sus alas de colores brillantes parecen farolillos.',
        fr: 'Les fulgorides ne produisent pas vraiment de lumière, même si leurs ailes colorées les font ressembler à de petites lanternes.'
      },
      art: svg('<path d="M24 24 Q6 10 4 22 Q6 32 22 30 Z" fill="#b9a88a"/><path d="M24 24 Q42 10 44 22 Q42 32 26 30 Z" fill="#b9a88a"/><circle cx="12" cy="22" r="1.6" fill="#2b1c10"/><circle cx="18" cy="26" r="1.6" fill="#2b1c10"/><circle cx="36" cy="22" r="1.6" fill="#2b1c10"/><circle cx="30" cy="26" r="1.6" fill="#2b1c10"/><path d="M23 30 Q16 38 18 44 Q22 40 24 32 Z" fill="#d83a2a"/><path d="M25 30 Q32 38 30 44 Q26 40 24 32 Z" fill="#d83a2a"/><circle cx="24" cy="24" r="3.5" fill="#2b1c10"/><path d="M24 22 V38" stroke="#2b1c10" stroke-width="2.5"/><path d="M22 19 L19 14 M26 19 L29 14" stroke="#2b1c10" stroke-width="1.6" stroke-linecap="round"/>')
    },
    {
      id: 'caterpillar', kind: 'caterpillar',
      name: { en: 'Caterpillar', es: 'Oruga', fr: 'Chenille' },
      fact: {
        en: 'A caterpillar can have thousands of tiny muscles and will one day rebuild itself inside a chrysalis.',
        es: 'Una oruga puede tener miles de músculos diminutos y algún día se reconstruye entera dentro de su crisálida.',
        fr: 'Une chenille peut avoir des milliers de petits muscles et se reconstruira entièrement dans sa chrysalide.'
      },
      art: svg('<circle cx="10" cy="32" r="6" fill="#8fd14f"/><circle cx="17" cy="28" r="6.5" fill="#7ac13f"/><circle cx="25" cy="29" r="6.5" fill="#8fd14f"/><circle cx="32" cy="27" r="6.5" fill="#7ac13f"/><circle cx="38" cy="22" r="6.5" fill="#8fd14f"/><circle cx="37" cy="21" r="1.5" fill="#111"/><circle cx="41" cy="22" r="1.5" fill="#111"/><path d="M37 16 Q35 10 38 7 M41 17 Q43 11 40 7" stroke="#5a9a2a" stroke-width="1.6" fill="none" stroke-linecap="round"/><path d="M12 38 V42 M20 35 V39 M28 35 V39 M35 33 V37" stroke="#4a7a22" stroke-width="2" stroke-linecap="round"/>')
    },
    {
      id: 'earwig', kind: 'earwig',
      name: { en: 'Earwig', es: 'Tijereta', fr: 'Perce-oreille' },
      fact: {
        en: 'Earwigs use the pincers on their tail to fold their wings and to scare off other bugs.',
        es: 'Las tijeretas usan las pinzas de su cola para plegar las alas y asustar a otros bichos.',
        fr: 'Les perce-oreilles utilisent les pinces de leur abdomen pour replier leurs ailes et effrayer d’autres insectes.'
      },
      art: svg('<path d="M14 24 L7 20 M14 29 L7 33 M34 24 L41 20 M34 29 L41 33" stroke="#4a2a14" stroke-width="2" stroke-linecap="round"/><ellipse cx="22" cy="28" rx="12" ry="7" fill="#8a5a2b"/><path d="M14 23 V33 M22 21 V35 M30 22 V34" stroke="#5a3a1c" stroke-width="1.6"/><circle cx="34" cy="26" r="5" fill="#5a3a1c"/><path d="M37 22 Q43 17 44 23 Q42 27 38 26 M37 30 Q43 35 44 29 Q42 25 38 26" stroke="#5a3a1c" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M32 22 L30 16 M35 21 L35 15" stroke="#5a3a1c" stroke-width="1.6" stroke-linecap="round"/>')
    },
    {
      id: 'termite', kind: 'termite',
      name: { en: 'Termite', es: 'Termita', fr: 'Termite' },
      fact: {
        en: 'Termite colonies build towers with tunnels and air shafts that keep the nest cool.',
        es: 'Las colonias de termitas construyen torres con túneles y conductos que mantienen fresco el nido.',
        fr: 'Les colonies de termites construisent des tours avec des galeries et des conduits qui gardent le nid au frais.'
      },
      art: svg('<path d="M13 24 L6 20 M13 29 L6 33 M35 24 L42 20 M35 29 L42 33" stroke="#8a7a5a" stroke-width="2" stroke-linecap="round"/><ellipse cx="24" cy="28" rx="9" ry="11" fill="#e0d2b0"/><path d="M17 24 H31 M17 30 H31" stroke="#b8a682" stroke-width="2"/><circle cx="24" cy="15" r="5.5" fill="#c9b78f"/><path d="M21 11 L17 6 M27 11 L31 6" stroke="#8a7a5a" stroke-width="2.2" stroke-linecap="round"/>')
    },
    {
      id: 'scorpion', kind: 'scorpion',
      name: { en: 'Scorpion', es: 'Escorpión', fr: 'Scorpion' },
      fact: {
        en: 'Scorpions glow under ultraviolet light, so researchers can find them at night with a torch.',
        es: 'Los escorpiones brillan bajo luz ultravioleta, así que se pueden encontrar de noche con una linterna especial.',
        fr: 'Les scorpions brillent sous la lumière ultraviolette, ce qui permet de les repérer la nuit avec une lampe spéciale.'
      },
      art: svg('<path d="M16 26 L8 22 M16 30 L8 34 M32 26 L40 22 M32 30 L40 34" stroke="#8a5a1c" stroke-width="2" stroke-linecap="round"/><path d="M14 26 Q6 24 6 18 Q6 14 10 14 M34 26 Q42 24 42 18 Q42 14 38 14" stroke="#c98a2a" stroke-width="3" fill="none" stroke-linecap="round"/><ellipse cx="24" cy="28" rx="9" ry="8" fill="#c98a2a"/><circle cx="24" cy="20" r="5" fill="#8a5a1c"/><path d="M24 36 Q34 40 34 44 Q30 46 28 42 Q26 38 26 36" stroke="#8a5a1c" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M22 38 L20 44 L24 44 L24 38 M26 38 L28 44 L24 44" fill="#8a5a1c"/>')
    },
    {
      id: 'water_strider', kind: 'water_strider',
      name: { en: 'Pond Skater', es: 'Zapatero de agua', fr: 'Punaises des étangs' },
      fact: {
        en: 'Pond skaters walk on water using hairs that trap air, so they never break the surface.',
        es: 'Los zapateros caminan sobre el agua gracias a pelos que atrapan aire y no rompen la superficie.',
        fr: 'Les patineurs d’eau marchent sur l’eau grâce à des poils qui retiennent l’air et ne percent jamais la surface.'
      },
      art: svg('<path d="M18 26 L4 22 M18 28 L4 30 M30 26 L44 22 M30 28 L44 30 M22 30 L14 42 M26 30 L34 42" stroke="#2a3a4a" stroke-width="2" stroke-linecap="round"/><ellipse cx="24" cy="26" rx="4" ry="9" fill="#3a4a5a"/><circle cx="24" cy="16" r="4.5" fill="#2a3a4a"/><path d="M22 12 L19 7 M26 12 L29 7" stroke="#2a3a4a" stroke-width="1.6" stroke-linecap="round"/><path d="M8 38 Q16 34 24 38 Q32 42 40 38" stroke="#7ac0e8" stroke-width="2" fill="none" stroke-linecap="round" opacity=".7"/>')
    }
  ];

  var BY_ID = {};
  for (var i = 0; i < BUGS.length; i += 1) BY_ID[BUGS[i].id] = BUGS[i];

  function hash(key) {
    var h = 2166136261 >>> 0;
    var text = String(key == null ? '' : key);
    for (var k = 0; k < text.length; k += 1) { h ^= text.charCodeAt(k); h = Math.imul(h, 16777619) >>> 0; }
    return h >>> 0;
  }

  function bugById(id) { return BY_ID[id] || null; }

  function empty() {
    return { version: 1, found: [], last: '', dayBug: '', dayDate: '', petStreak: 0, petDays: 0, pets: 0, golden: 0, luckyBuys: 0, heatMax: 0 };
  }

  function intAtLeast(value, min) {
    var n = Math.floor(Number(value));
    return Number.isFinite(n) && n >= min ? n : min;
  }

  function dateKey(value) {
    var s = String(value == null ? '' : value);
    return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : '';
  }

  function normalize(raw) {
    var out = empty();
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    var seen = {};
    if (Array.isArray(raw.found)) {
      for (var i = 0; i < raw.found.length; i += 1) {
        var id = String(raw.found[i] || '');
        if (BY_ID[id] && !seen[id]) { seen[id] = true; out.found.push(id); }
      }
    }
    out.last = BY_ID[raw.last] && seen[raw.last] ? raw.last : (out.found.length ? out.found[out.found.length - 1] : '');
    out.dayBug = BY_ID[raw.dayBug] ? raw.dayBug : '';
    out.dayDate = dateKey(raw.dayDate);
    out.petStreak = intAtLeast(raw.petStreak, 0);
    out.petDays = intAtLeast(raw.petDays, 0);
    out.pets = intAtLeast(raw.pets, 0);
    out.golden = intAtLeast(raw.golden, 0);
    out.luckyBuys = intAtLeast(raw.luckyBuys, 0);
    out.heatMax = Math.min(10, intAtLeast(raw.heatMax, 0));
    return out;
  }

  function validate(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
    var keys = Object.keys(raw);
    for (var i = 0; i < keys.length; i += 1) if (!Object.prototype.hasOwnProperty.call(empty(), keys[i])) return false;
    if (!Array.isArray(raw.found) || raw.found.length > COUNT) return false;
    var seen = {};
    for (var k = 0; k < raw.found.length; k += 1) {
      var id = raw.found[k];
      if (typeof id !== 'string' || !BY_ID[id] || seen[id]) return false;
      seen[id] = true;
    }
    if (typeof raw.last !== 'string' || (raw.last !== '' && !BY_ID[raw.last])) return false;
    if (raw.last !== '' && !seen[raw.last]) return false;
    if (typeof raw.dayBug !== 'string' || (raw.dayBug !== '' && !BY_ID[raw.dayBug])) return false;
    if (typeof raw.dayDate !== 'string' || (raw.dayDate !== '' && !/^\d{4}-\d{2}-\d{2}$/.test(raw.dayDate))) return false;
    var counters = ['petStreak', 'petDays', 'pets', 'golden', 'luckyBuys', 'heatMax'];
    for (var c = 0; c < counters.length; c += 1) {
      var n = raw[counters[c]];
      if (!Number.isInteger(n) || n < 0) return false;
    }
    if (raw.heatMax > 10) return false;
    return true;
  }

  function count(raw) { return normalize(raw).found.length; }

  /* The bug of the day: same date, same bug, everywhere. */
  function bugOfDay(dateStr) {
    return BUGS[hash(String(dateStr || '') + '|bug-of-day') % BUGS.length].id;
  }

  function yesterdayOf(dateStr) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || ''));
    if (!m) return '';
    var t = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) - 86400000;
    var d = new Date(t);
    return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0');
  }

  /* Winning a blind finds a new bug. After the full dex, repeats pay a buck. */
  function discover(raw, seed) {
    var dex = normalize(raw);
    var left = [];
    for (var i = 0; i < BUGS.length; i += 1) if (dex.found.indexOf(BUGS[i].id) < 0) left.push(BUGS[i].id);
    if (!left.length) {
      var again = dex.last || BUGS[hash(String(seed || '') + '|bug-repeat') % BUGS.length].id;
      return { bugdex: dex, bug: BY_ID[again], repeat: true, count: dex.found.length };
    }
    var pick = left[hash(String(seed || '') + '|bug-find') % left.length];
    dex.found.push(pick);
    dex.last = pick;
    return { bugdex: dex, bug: BY_ID[pick], repeat: false, count: dex.found.length };
  }

  /* Petting the bug of the day: once per day pays 2 Krilli Bucks and keeps the streak. */
  function petBugOfDay(raw, today) {
    var dex = normalize(raw);
    var day = dateKey(today);
    if (!day) return { bugdex: dex, bug: BY_ID[bugOfDay('')], awarded: false, streak: dex.petStreak, days: dex.petDays };
    var bug = BY_ID[bugOfDay(day)];
    if (dex.dayDate === day) {
      return { bugdex: dex, bug: bug, awarded: false, streak: dex.petStreak, days: dex.petDays };
    }
    dex.petStreak = dex.dayDate && dex.dayDate === yesterdayOf(day) ? dex.petStreak + 1 : 1;
    dex.petDays += 1;
    dex.dayDate = day;
    dex.dayBug = bug.id;
    return { bugdex: dex, bug: bug, awarded: true, streak: dex.petStreak, days: dex.petDays };
  }

  function bump(raw, field, delta) {
    var dex = normalize(raw);
    var add = Math.floor(Number(delta));
    if (!Number.isFinite(add) || add <= 0) return dex;
    if (field === 'pets') dex.pets += add;
    else if (field === 'golden') dex.golden += add;
    else if (field === 'luckyBuys') dex.luckyBuys += add;
    else if (field === 'heatMax') dex.heatMax = Math.min(10, Math.max(dex.heatMax, add));
    return dex;
  }

  return Object.freeze({
    COUNT: COUNT,
    SKIN_UNLOCK: SKIN_UNLOCK,
    TRAIL_UNLOCK: TRAIL_UNLOCK,
    BUGS: Object.freeze(BUGS.map(function (b) { return Object.freeze(b); })),
    empty: empty,
    normalize: normalize,
    validate: validate,
    count: count,
    bugById: bugById,
    hash: hash,
    bugOfDay: bugOfDay,
    yesterdayOf: yesterdayOf,
    discover: discover,
    petBugOfDay: petBugOfDay,
    bump: bump
  });
}));
