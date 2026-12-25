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
      id: 'snail', kind: 'atlas_moth',
      name: { en: 'Atlas Moth', es: 'Polilla Atlas', fr: 'Papillon Atlas' },
      fact: {
        en: 'Atlas moths are among the largest moths in the world, and their wing tips look like snake heads to scare predators.',
        es: 'La polilla Atlas está entre las polillas más grandes del mundo, y la punta de sus alas parece una cabeza de serpiente para asustar a los depredadores.',
        fr: 'Le papillon Atlas compte parmi les plus grands papillons du monde, et le bout de ses ailes imite une tête de serpent pour effrayer les prédateurs.'
      },
      art: svg('<path d="M24 22 Q10 8 4 16 Q6 28 22 30 Z" fill="#b5673a"/><path d="M24 22 Q38 8 44 16 Q42 28 26 30 Z" fill="#b5673a"/><path d="M24 28 Q12 34 8 42 Q18 42 24 34 Z" fill="#d08a55"/><path d="M24 28 Q36 34 40 42 Q30 42 24 34 Z" fill="#d08a55"/><ellipse cx="24" cy="28" rx="4" ry="8" fill="#6b3f22"/><circle cx="24" cy="19" r="4" fill="#6b3f22"/><path d="M22 16 Q18 10 15 8 M26 16 Q30 10 33 8" stroke="#6b3f22" stroke-width="1.8" fill="none" stroke-linecap="round"/><circle cx="11" cy="19" r="2.4" fill="#f4d9a8"/><circle cx="37" cy="19" r="2.4" fill="#f4d9a8"/><path d="M4 16 Q1 18 3 21 M44 16 Q47 18 45 21" stroke="#e2965f" stroke-width="2.4" fill="none" stroke-linecap="round"/><circle cx="4.6" cy="16.6" r=".8" fill="#2b1c10"/><circle cx="43.4" cy="16.6" r=".8" fill="#2b1c10"/>')
    },
    {
      id: 'spider', kind: 'antlion',
      name: { en: 'Antlion', es: 'Hormiga león', fr: 'Fourmi-lion' },
      fact: {
        en: 'Antlion larvae dig cone-shaped pits in the sand and wait at the bottom for ants to slip in.',
        es: 'Las larvas de hormiga león excavan embudos en la arena y esperan en el fondo a que las hormigas resbalen.',
        fr: 'Les larves de fourmi-lion creusent des entonnoirs dans le sable et attendent au fond que les fourmis glissent.'
      },
      art: svg('<path d="M17 24 L10 19 L6 21 M15 30 L7 31 L4 35 M16 36 L10 41 L9 45 M31 24 L38 19 L42 21 M33 30 L41 31 L44 35 M32 36 L38 41 L39 45" stroke="#b98248" stroke-width="1.9" fill="none" stroke-linecap="round" stroke-linejoin="round"/><ellipse cx="24" cy="32" rx="10.5" ry="12.5" fill="#c98a4b"/><path d="M15.5 26 Q24 29.5 32.5 26 M13.8 31.5 Q24 35 34.2 31.5 M15.4 37 Q24 40.5 32.6 37" stroke="#9a6430" stroke-width="1.4" fill="none" stroke-linecap="round"/><path d="M20.5 13.5 Q12.5 8.5 20.5 2 M27.5 13.5 Q35.5 8.5 27.5 2" stroke="#f0cf96" stroke-width="1.7" fill="none" stroke-linecap="round"/><path d="M17.2 9.4 L20 9.2 M30.8 9.4 L28 9.2" stroke="#f0cf96" stroke-width="1.2" stroke-linecap="round"/><rect x="18" y="12.5" width="12" height="7.5" rx="2.6" fill="#e0a868"/><circle cx="19.8" cy="15.2" r="1.1" fill="#2b1c10"/><circle cx="28.2" cy="15.2" r="1.1" fill="#2b1c10"/>')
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
      id: 'scorpion', kind: 'bombardier_beetle',
      name: { en: 'Bombardier Beetle', es: 'Escarabajo bombardero', fr: 'Scarabée bombardier' },
      fact: {
        en: 'A bombardier beetle blasts a boiling-hot chemical spray from its abdomen to scare off attackers.',
        es: 'El escarabajo bombardero lanza un chorro químico ardiendo desde su abdomen para ahuyentar a los atacantes.',
        fr: 'Le scarabée bombardier projette un jet chimique brûlant depuis son abdomen pour faire fuir les attaquants.'
      },
      art: svg('<path d="M15 21 L11 14 L8 12 M22 19 L22 11 L25 8 M28 20 L32 13 L36 12 M15 29 L11 36 L8 38 M22 31 L22 39 L25 42 M28 30 L32 37 L36 38" stroke="#f0a05c" stroke-width="1.9" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M6 22.5 Q3 18 1.5 14 M6 27.5 Q3 32 1.5 36" stroke="#f0a05c" stroke-width="1.5" fill="none" stroke-linecap="round"/><ellipse cx="25" cy="25" rx="10.5" ry="7.5" fill="#4f7fb8" stroke="#a9cdf2" stroke-width="1.3"/><path d="M15 25 H35.5" stroke="#a9cdf2" stroke-width="1.1"/><rect x="10.5" y="20.5" width="6" height="9" rx="2.6" fill="#e0702c"/><circle cx="8" cy="25" r="3.8" fill="#e0702c"/><circle cx="6.8" cy="23.2" r=".9" fill="#1a1410"/><circle cx="6.8" cy="26.8" r=".9" fill="#1a1410"/><path d="M36.5 25 L46 19.5 Q47.5 25 46 30.5 Z" fill="#f5c542" opacity=".55"/><circle cx="39.5" cy="25" r="1.3" fill="#fff3c0"/><circle cx="43" cy="22.6" r="1.6" fill="#f5c542"/><circle cx="43.4" cy="27.2" r="1.7" fill="#f5c542"/><circle cx="46" cy="25" r="1.3" fill="#fff3c0"/>')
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

/*
 * v19-92 seasonal layer.  This is deliberately separate from BUGS: the
 * original 24-bug collection remains byte-for-byte data and keeps its 24/24
 * counter.  Seasonal records are string IDs in profile.discovery.surprise2,
 * an additive field accepted by both the legacy and current save readers.
 */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === 'object' && module.exports) {
    module.exports = Object.assign({}, module.exports, { surprise2: api });
  } else {
    root.BOSurprise2 = api;
  }
}(typeof window !== 'undefined' ? window :
  (typeof globalThis !== 'undefined' ? globalThis : this), function (root) {
  'use strict';

  var TRANSLATIONS = {
    'en-US': {
      'surprise2.snow.label': 'Cover snow',
      'surprise2.snow.description': 'Optional animated snow on the cover. It is off outside 25 December–6 January and costs nothing with Instant animations or reduced motion.',
      'surprise2.snow.disabledOutside': 'Snow is available only from 25 December to 6 January.',
      'surprise2.snow.saved': 'Cover snow setting saved.',
      'surprise2.gift.button': '🎁 Open Christmas gift',
      'surprise2.gift.claimed': 'Christmas gift opened today',
      'surprise2.gift.title': 'Christmas gift',
      'surprise2.gift.reward': 'You found {amount} Krilli Bucks!',
      'surprise2.gift.date': 'One gift per day, 25 December–6 January.',
      'surprise2.gift.close': 'Keep playing',
      'surprise2.gift.saveFailed': 'The gift could not be saved. Export your progress, then reload.',
      'surprise2.gift.outside': 'The Christmas gift opens from 25 December to 6 January.',
      'surprise2.deck.button': 'Christmas card back (Red Deck cosmetic)',
      'surprise2.deck.description': 'A red/green snowflake back for the Red Deck. This changes only the card-back appearance.',
      'surprise2.deck.active': 'Christmas card back is on for the Red Deck.',
      'surprise2.deck.saved': 'Christmas card-back cosmetic saved.',
      'surprise2.deck.disabledOutside': 'The Christmas card back is available only from 25 December to 6 January.',
      'surprise2.pets.title': 'Festive bug showcase',
      'surprise2.pets.description': 'Four festive bugs wearing Santa hats. The Bugdex counter stays at 24/24.',
      'surprise2.pet.ladybug.name': 'Ladybug',
      'surprise2.pet.snowbee.name': 'Snow Bee',
      'surprise2.pet.stagbeetle.name': 'Stag Beetle',
      'surprise2.pet.caterpillar.name': 'Caterpillar',
      'surprise2.gift.pet': '{name} joined the festive showcase!',
      'surprise2.milestones.title': 'Christmas milestones',
      'surprise2.milestone.notice': 'Christmas milestone: {name}',
      'surprise2.milestone.earned': 'Earned',
      'surprise2.milestone.locked': 'Not yet earned',
      'surprise2.milestone.first.name': 'First gift',
      'surprise2.milestone.first.description': 'Open your first Christmas gift.',
      'surprise2.milestone.trio.name': 'Gift trio',
      'surprise2.milestone.trio.description': 'Open three Christmas gifts.',
      'surprise2.milestone.week.name': 'Gift week',
      'surprise2.milestone.week.description': 'Open gifts on seven different days.',
      'surprise2.milestone.pets.name': 'Festive friends',
      'surprise2.milestone.pets.description': 'Collect all four festive bugs.',
      'surprise2.milestone.snow.name': 'Snow on the cover',
      'surprise2.milestone.snow.description': 'Turn on optional cover snow.',
      'surprise2.milestone.back.name': 'Christmas card back',
      'surprise2.milestone.back.description': 'Enable the Christmas Red Deck cosmetic.'
    },
    es: {
      'surprise2.snow.label': 'Nieve en la portada',
      'surprise2.snow.description': 'Nieve animada opcional en la portada. Está apagada fuera del 25 de diciembre al 6 de enero y no cuesta nada con Animaciones instantáneas o movimiento reducido.',
      'surprise2.snow.disabledOutside': 'La nieve está disponible del 25 de diciembre al 6 de enero.',
      'surprise2.snow.saved': 'Opción de nieve de la portada guardada.',
      'surprise2.gift.button': '🎁 Abrir regalo navideño',
      'surprise2.gift.claimed': 'Regalo navideño de hoy abierto',
      'surprise2.gift.title': 'Regalo navideño',
      'surprise2.gift.reward': '¡Has encontrado {amount} Krilli Bucks!',
      'surprise2.gift.date': 'Un regalo al día, del 25 de diciembre al 6 de enero.',
      'surprise2.gift.close': 'Seguir jugando',
      'surprise2.gift.saveFailed': 'No se pudo guardar el regalo. Exporta tu progreso y luego recarga.',
      'surprise2.gift.outside': 'El regalo navideño está disponible del 25 de diciembre al 6 de enero.',
      'surprise2.deck.button': 'Dorso navideño (cosmético de la baraja roja)',
      'surprise2.deck.description': 'Un dorso rojo y verde con copos para la baraja roja. Solo cambia la apariencia del dorso.',
      'surprise2.deck.active': 'El dorso navideño está activado para la baraja roja.',
      'surprise2.deck.saved': 'Cosmético de dorso navideño guardado.',
      'surprise2.deck.disabledOutside': 'El dorso navideño está disponible del 25 de diciembre al 6 de enero.',
      'surprise2.pets.title': 'Vitrina de bichos navideños',
      'surprise2.pets.description': 'Cuatro bichos navideños con gorro de Papá Noel. El contador del Bugdex sigue en 24/24.',
      'surprise2.pet.ladybug.name': 'Mariquita',
      'surprise2.pet.snowbee.name': 'Abeja de nieve',
      'surprise2.pet.stagbeetle.name': 'Escarabajo ciervo',
      'surprise2.pet.caterpillar.name': 'Oruga',
      'surprise2.gift.pet': '¡{name} se unió a la vitrina navideña!',
      'surprise2.milestones.title': 'Hitos navideños',
      'surprise2.milestone.notice': 'Hito navideño: {name}',
      'surprise2.milestone.earned': 'Conseguido',
      'surprise2.milestone.locked': 'Aún no conseguido',
      'surprise2.milestone.first.name': 'Primer regalo',
      'surprise2.milestone.first.description': 'Abre tu primer regalo navideño.',
      'surprise2.milestone.trio.name': 'Trío de regalos',
      'surprise2.milestone.trio.description': 'Abre tres regalos navideños.',
      'surprise2.milestone.week.name': 'Semana de regalos',
      'surprise2.milestone.week.description': 'Abre regalos en siete días distintos.',
      'surprise2.milestone.pets.name': 'Amigos festivos',
      'surprise2.milestone.pets.description': 'Consigue los cuatro bichos festivos.',
      'surprise2.milestone.snow.name': 'Nieve en la portada',
      'surprise2.milestone.snow.description': 'Activa la nieve opcional de la portada.',
      'surprise2.milestone.back.name': 'Dorso navideño',
      'surprise2.milestone.back.description': 'Activa el cosmético de dorso de la baraja roja.'
    },
    fr: {
      'surprise2.snow.label': 'Neige sur la couverture',
      'surprise2.snow.description': 'Neige animée facultative sur la couverture. Elle est désactivée hors de la période du 25 décembre au 6 janvier et ne coûte rien avec les animations instantanées ou le mouvement réduit.',
      'surprise2.snow.disabledOutside': 'La neige est disponible du 25 décembre au 6 janvier.',
      'surprise2.snow.saved': 'Réglage de la neige sur la couverture enregistré.',
      'surprise2.gift.button': '🎁 Ouvrir le cadeau de Noël',
      'surprise2.gift.claimed': 'Cadeau de Noël d’aujourd’hui ouvert',
      'surprise2.gift.title': 'Cadeau de Noël',
      'surprise2.gift.reward': 'Vous avez trouvé {amount} Krilli Bucks !',
      'surprise2.gift.date': 'Un cadeau par jour, du 25 décembre au 6 janvier.',
      'surprise2.gift.close': 'Continuer à jouer',
      'surprise2.gift.saveFailed': 'Le cadeau n’a pas pu être enregistré. Exportez votre progression, puis rechargez.',
      'surprise2.gift.outside': 'Le cadeau de Noël est disponible du 25 décembre au 6 janvier.',
      'surprise2.deck.button': 'Dos de Noël (cosmétique du Deck rouge)',
      'surprise2.deck.description': 'Un dos rouge et vert avec des flocons pour le Deck rouge. L’apparence du dos seulement change.',
      'surprise2.deck.active': 'Le dos de Noël est activé pour le Deck rouge.',
      'surprise2.deck.saved': 'Cosmétique du dos de Noël enregistré.',
      'surprise2.deck.disabledOutside': 'Le dos de Noël est disponible du 25 décembre au 6 janvier.',
      'surprise2.pets.title': 'Vitrine d’insectes de Noël',
      'surprise2.pets.description': 'Quatre insectes de Noël avec un bonnet du Père Noël. Le compteur du Bugdex reste à 24/24.',
      'surprise2.pet.ladybug.name': 'Coccinelle',
      'surprise2.pet.snowbee.name': 'Abeille des neiges',
      'surprise2.pet.stagbeetle.name': 'Lucane cerf-volant',
      'surprise2.pet.caterpillar.name': 'Chenille',
      'surprise2.gift.pet': '{name} a rejoint la vitrine de Noël !',
      'surprise2.milestones.title': 'Jalons de Noël',
      'surprise2.milestone.notice': 'Jalon de Noël : {name}',
      'surprise2.milestone.earned': 'Obtenu',
      'surprise2.milestone.locked': 'Pas encore obtenu',
      'surprise2.milestone.first.name': 'Premier cadeau',
      'surprise2.milestone.first.description': 'Ouvrez votre premier cadeau de Noël.',
      'surprise2.milestone.trio.name': 'Trio de cadeaux',
      'surprise2.milestone.trio.description': 'Ouvrez trois cadeaux de Noël.',
      'surprise2.milestone.week.name': 'Semaine de cadeaux',
      'surprise2.milestone.week.description': 'Ouvrez des cadeaux sept jours différents.',
      'surprise2.milestone.pets.name': 'Amis festifs',
      'surprise2.milestone.pets.description': 'Collectez les quatre insectes festifs.',
      'surprise2.milestone.snow.name': 'Neige sur la couverture',
      'surprise2.milestone.snow.description': 'Activez la neige facultative sur la couverture.',
      'surprise2.milestone.back.name': 'Dos de Noël',
      'surprise2.milestone.back.description': 'Activez le cosmétique de dos du Deck rouge.'
    }
  };

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch];
    });
  }
  function dateKey(date) {
    var d = date instanceof Date ? date : new Date(date || Date.now());
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function inSeason(date) {
    var d = date instanceof Date ? date : new Date(date || Date.now());
    var month = d.getMonth(), day = d.getDate();
    return month === 11 && day >= 25 || month === 0 && day <= 6;
  }
  function ids(profile) {
    var discovery = profile && profile.discovery;
    var list = discovery && discovery.surprise2;
    if (!Array.isArray(list)) return [];
    return list.filter(function (id) { return typeof id === 'string'; });
  }
  function hasId(profile, id) { return ids(profile).indexOf(id) !== -1; }
  function withId(profile, id, enabled) {
    var list = ids(profile).filter(function (item) { return item !== id; });
    if (enabled) list.push(id);
    return list;
  }
  function setIds(profile, list) {
    if (!profile.discovery || typeof profile.discovery !== 'object' || Array.isArray(profile.discovery)) profile.discovery = {};
    profile.discovery.surprise2 = Array.isArray(list) ? list.slice() : [];
    return profile;
  }
  var PETS = [
    { id: 'pet:ladybug', name: 'Ladybug', nameKey: 'surprise2.pet.ladybug.name', art: 'ladybug' },
    { id: 'pet:snowbee', name: 'Snow Bee', nameKey: 'surprise2.pet.snowbee.name', art: 'snowbee' },
    { id: 'pet:stagbeetle', name: 'Stag Beetle', nameKey: 'surprise2.pet.stagbeetle.name', art: 'stagbeetle' },
    { id: 'pet:caterpillar', name: 'Caterpillar', nameKey: 'surprise2.pet.caterpillar.name', art: 'caterpillar' }
  ];
  function deckEnabled(profile, date) {
    return inSeason(date) && hasId(profile, 'deck:christmas');
  }
  function petForDate(date) {
    var d = date instanceof Date ? date : new Date(date || Date.now());
    var day = d.getMonth() === 11 ? d.getDate() - 25 : 7 + d.getDate();
    return PETS[((day % PETS.length) + PETS.length) % PETS.length];
  }
  function petArt(pet) {
    // Seasonal showcase art is deliberately separate from the original Bugdex
    // recipes.  Each bug keeps its own silhouette, legs, antennae and wings;
    // the Santa hat and scarf are shared only as cosmetic accessories.
    var hat = '<g transform="translate(32 9) scale(.82)"><path d="M-15 13 0-8 15 13Z" fill="#c83248" stroke="#27364a" stroke-width="2" stroke-linejoin="round"/><path d="M-17 12Q0 6 17 12L15 19Q0 13-15 19Z" fill="#fff7e8" stroke="#27364a" stroke-width="2"/><circle cx="0" cy="-8" r="4" fill="#fff7e8" stroke="#27364a" stroke-width="2"/></g>';
    var scarf = '<path d="M17 44Q32 51 47 44" fill="none" stroke="#e34b5f" stroke-width="5" stroke-linecap="round"/><path d="M43 46l9 12-7 3-5-13Z" fill="#e34b5f" stroke="#27364a" stroke-width="1.5"/>';
    var open = '<svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">';
    var close = '</svg>';
    if (pet.art === 'ladybug') return open +
      '<g fill="none" stroke="#27364a" stroke-width="2" stroke-linecap="round"><path d="M20 29 10 23M19 36 7 36M21 43 11 50M44 29 54 23M45 36 57 36M43 43 53 50"/><path d="M25 19 20 10M39 19 44 10"/></g>' +
      '<ellipse cx="32" cy="35" rx="18" ry="17" fill="#d94b55" stroke="#27364a" stroke-width="2"/><path d="M32 19v31" stroke="#27364a" stroke-width="2"/><circle cx="24" cy="31" r="4" fill="#27364a"/><circle cx="40" cy="31" r="4" fill="#27364a"/><circle cx="24" cy="43" r="3" fill="#27364a"/><circle cx="40" cy="43" r="3" fill="#27364a"/><circle cx="32" cy="22" r="9" fill="#27364a"/><circle cx="29" cy="20" r="2" fill="#fff"/><circle cx="35" cy="20" r="2" fill="#fff"/>' + hat + scarf + close;
    if (pet.art === 'snowbee') return open +
      '<g fill="#d9f5ff" fill-opacity=".8" stroke="#27364a" stroke-width="1.5"><ellipse cx="19" cy="25" rx="11" ry="7" transform="rotate(-30 19 25)"/><ellipse cx="45" cy="25" rx="11" ry="7" transform="rotate(30 45 25)"/></g>' +
      '<g fill="none" stroke="#27364a" stroke-width="2" stroke-linecap="round"><path d="M21 35 10 39M20 42 12 49M43 35 54 39M44 42 52 49M25 20 20 11M39 20 44 11"/></g>' +
      '<ellipse cx="32" cy="36" rx="17" ry="15" fill="#ffd85e" stroke="#27364a" stroke-width="2"/><path d="M20 29h24M18 37h28M21 45h22" stroke="#27364a" stroke-width="5"/><circle cx="32" cy="22" r="9" fill="#ffd85e" stroke="#27364a" stroke-width="2"/><circle cx="29" cy="21" r="2" fill="#27364a"/><circle cx="35" cy="21" r="2" fill="#27364a"/>' + hat + scarf + close;
    if (pet.art === 'stagbeetle') return open +
      '<g fill="none" stroke="#27364a" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M23 27 12 18 8 7M12 18 5 16M41 27 52 18 56 7M52 18 59 16"/><path d="M20 37 8 34M20 44 9 51M44 37 56 34M44 44 55 51"/></g>' +
      '<path d="M20 29Q32 17 44 29L42 48Q32 57 22 48Z" fill="#76513b" stroke="#27364a" stroke-width="2"/><path d="M32 22v29M23 31l7 4M41 31l-7 4" fill="none" stroke="#b9855e" stroke-width="2"/><circle cx="32" cy="23" r="10" fill="#3d302b" stroke="#27364a" stroke-width="2"/><circle cx="28" cy="22" r="2" fill="#fff"/><circle cx="36" cy="22" r="2" fill="#fff"/><path d="M25 18Q19 12 17 7M39 18Q45 12 47 7" fill="none" stroke="#27364a" stroke-width="2"/>' + hat + scarf + close;
    var caterpillarHat = hat.replace('translate(32 9) scale(.82)', 'translate(51 11) scale(.68)');
    var caterpillarScarf = '<path d="M41 34Q47 39 54 34" fill="none" stroke="#e34b5f" stroke-width="4" stroke-linecap="round"/><path d="M52 37l6 11-6 2-4-11Z" fill="#e34b5f" stroke="#27364a" stroke-width="1.3"/>';
    return open +
      '<g fill="none" stroke="#27364a" stroke-width="2" stroke-linecap="round"><path d="M8 48 5 55M17 45 14 53M26 42 23 51M35 39 33 48M47 20 45 13M54 20 57 13"/></g>' +
      '<g fill="#8ed36b" stroke="#27364a" stroke-width="2"><ellipse cx="7" cy="43" rx="4.8" ry="7" transform="rotate(-15 7 43)"/><ellipse cx="17" cy="40" rx="4.8" ry="7" fill="#76bd59" transform="rotate(-15 17 40)"/><ellipse cx="27" cy="37" rx="4.8" ry="7" transform="rotate(-15 27 37)"/><ellipse cx="37" cy="34" rx="4.8" ry="7" fill="#76bd59" transform="rotate(-15 37 34)"/></g>' +
      '<circle cx="50" cy="28" r="8.5" fill="#8ed36b" stroke="#27364a" stroke-width="2"/><circle cx="47" cy="26" r="2" fill="#27364a"/><circle cx="54" cy="26" r="2" fill="#27364a"/>' + caterpillarHat + caterpillarScarf + close;
  }
  function snowEnabled(profile, date) {
    return inSeason(date) && hasId(profile, 'snow:on');
  }
  function giftClaim(profile, date) {
    var key = dateKey(date);
    if (!inSeason(date)) return { ok: false, reason: 'outside-season' };
    var giftId = 'gift:' + key;
    var latest = '';
    ids(profile).forEach(function (id) {
      var match = /^gift:(\d{4}-\d{2}-\d{2})$/.exec(id);
      if (match && match[1] > latest) latest = match[1];
    });
    // A later receipt is also a clock-rewind fence: never pay an earlier
    // seasonal date after the device clock moves backwards.
    if (hasId(profile, giftId) || latest && key <= latest) return { ok: false, reason: 'already-claimed', giftId: giftId, latestGiftId: latest ? 'gift:' + latest : undefined };
    var pet = petForDate(date);
    var next = withId(profile, pet.id, true);
    if (next.indexOf(giftId) < 0) next.push(giftId);
    return { ok: true, giftId: giftId, dateKey: key, amount: 5, petId: pet.id, petName: pet.name, petNameKey: pet.nameKey, ids: next };
  }
  function giftCount(profile) {
    var seen = {};
    ids(profile).forEach(function (id) {
      var match = /^gift:(\d{4}-\d{2}-\d{2})$/.exec(id);
      if (match) seen[match[1]] = true;
    });
    return Object.keys(seen).length;
  }
  var MILESTONES = [
    { id: 'surprise2_first_gift', nameKey: 'surprise2.milestone.first.name', name: 'First gift', descriptionKey: 'surprise2.milestone.first.description', description: 'Open your first Christmas gift.', test: function (profile) { return giftCount(profile) >= 1; } },
    { id: 'surprise2_three_gifts', nameKey: 'surprise2.milestone.trio.name', name: 'Gift trio', descriptionKey: 'surprise2.milestone.trio.description', description: 'Open three Christmas gifts.', test: function (profile) { return giftCount(profile) >= 3; } },
    { id: 'surprise2_gift_week', nameKey: 'surprise2.milestone.week.name', name: 'Gift week', descriptionKey: 'surprise2.milestone.week.description', description: 'Open gifts on seven different days.', test: function (profile) { return giftCount(profile) >= 7; } },
    { id: 'surprise2_four_pets', nameKey: 'surprise2.milestone.pets.name', name: 'Festive friends', descriptionKey: 'surprise2.milestone.pets.description', description: 'Collect all four festive bugs.', test: function (profile) { return PETS.every(function (pet) { return hasId(profile, pet.id); }); } },
    { id: 'surprise2_snow_on', nameKey: 'surprise2.milestone.snow.name', name: 'Snow on the cover', descriptionKey: 'surprise2.milestone.snow.description', description: 'Turn on optional cover snow.', test: function (profile) { return hasId(profile, 'snow:on'); } },
    { id: 'surprise2_christmas_back', nameKey: 'surprise2.milestone.back.name', name: 'Christmas card back', descriptionKey: 'surprise2.milestone.back.description', description: 'Enable the Christmas Red Deck cosmetic.', test: function (profile) { return hasId(profile, 'deck:christmas'); } }
  ];
  function milestoneStatus(profile) {
    // Seasonal milestones are cosmetic receipts in the additive discovery
    // list. They must never enter profile.achievements: that list feeds the
    // existing Achievement XP/receipt pipeline.
    var existing = ids(profile).filter(function (id) { return id.indexOf('milestone:surprise2_') === 0; }).map(function (id) { return id.slice('milestone:'.length); });
    var earned = [], newIds = [];
    MILESTONES.forEach(function (milestone) {
      var already = existing.indexOf(milestone.id) !== -1;
      var met = !!milestone.test(profile || {});
      if (already || met) earned.push(milestone.id);
      if (met && !already) newIds.push(milestone.id);
    });
    return { earned: earned, newIds: newIds };
  }
  function milestonesHTML(profile, date, text) {
    text = text || function (key, fallback, params) { return fallbackText('en-US', key, fallback, params); };
    var earned = milestoneStatus(profile).earned;
    return '<section class="surprise2-milestones" data-surprise2-milestones data-season-date="' + esc(dateKey(date)) + '"><h3>' + esc(text('surprise2.milestones.title', 'Christmas milestones')) + '</h3><div class="surprise2-milestone-grid">' + MILESTONES.map(function (milestone) {
      var unlocked = earned.indexOf(milestone.id) !== -1;
      return '<article data-surprise2-milestone="' + esc(milestone.id) + '" data-earned="' + (unlocked ? 'true' : 'false') + '"><h4>' + esc(text(milestone.nameKey, milestone.name)) + '</h4><p>' + esc(text(milestone.descriptionKey, milestone.description)) + '</p><span class="surprise2-milestone-state">' + esc(text(unlocked ? 'surprise2.milestone.earned' : 'surprise2.milestone.locked', unlocked ? 'Earned' : 'Not yet earned')) + '</span></article>';
    }).join('') + '</div></section>';
  }
  function giftJingle(options) {
    options = options || {};
    var context = options.context, destination = options.destination || context && context.destination;
    if (!context || !destination || !context.createOscillator || !context.createGain) return false;
    var now = Number(context.currentTime) || 0;
    var frequencies = [659.25, 783.99, 987.77, 1046.50, 1318.51, 1567.98];
    var gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    frequencies.forEach(function (frequency, index) {
      var oscillator = context.createOscillator(), start = now + index * 0.11;
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(frequency, start);
      oscillator.connect(gain);
      oscillator.start(start);
      oscillator.stop(start + 0.16);
    });
    gain.connect(destination);
    gain.gain.exponentialRampToValueAtTime(0.12, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.95);
    return true;
  }
  function fallbackText(lang, key, fallback, params) {
    var value = TRANSLATIONS[lang] && TRANSLATIONS[lang][key] || fallback || key;
    Object.keys(params || {}).forEach(function (name) {
      value = String(value).split('{' + name + '}').join(String(params[name]));
    });
    return value;
  }
  function settingsHTML(profile, date, text) {
    text = text || function (key, fallback, params) { return fallbackText('en-US', key, fallback, params); };
    var season = inSeason(date), enabled = snowEnabled(profile, date), deck = deckEnabled(profile, date);
    return '<section class="surprise2-settings" data-surprise2-settings><label for="surprise2-snow"><input id="surprise2-snow" type="checkbox" data-surprise2-snow ' + (enabled ? 'checked' : '') + (season ? '' : ' disabled') + '> <span data-i18n="surprise2.snow.label">' + esc(text('surprise2.snow.label', 'Cover snow')) + '</span></label><p class="build-note" data-i18n="surprise2.snow.description">' + esc(text('surprise2.snow.description', 'Optional animated snow on the cover.')) + '</p>' + (season ? '' : '<p class="build-note" data-surprise2-snow-outside>' + esc(text('surprise2.snow.disabledOutside', 'Snow is available only from 25 December to 6 January.')) + '</p>') + '<label for="surprise2-deck"><input id="surprise2-deck" type="checkbox" data-surprise2-deck ' + (deck ? 'checked' : '') + (season ? '' : ' disabled') + '> <span data-i18n="surprise2.deck.button">' + esc(text('surprise2.deck.button', 'Christmas card back (Red Deck cosmetic)')) + '</span></label><p class="build-note" data-i18n="surprise2.deck.description">' + esc(text('surprise2.deck.description', 'A red/green snowflake back for the Red Deck. This changes only the card-back appearance.')) + '</p>' + (season ? '' : '<p class="build-note">' + esc(text('surprise2.deck.disabledOutside', 'The Christmas card back is available only from 25 December to 6 January.')) + '</p>') + '</section>';
  }
  function petsShowcaseHTML(profile, date, text) {
    text = text || function (key, fallback, params) { return fallbackText('en-US', key, fallback, params); };
    var found = ids(profile);
    return '<section class="surprise2-pets-showcase" data-surprise2-pets><div class="eyebrow" data-i18n="surprise2.pets.title">' + esc(text('surprise2.pets.title', 'Festive bug showcase')) + '</div><p class="build-note" data-i18n="surprise2.pets.description">' + esc(text('surprise2.pets.description', 'Four festive bugs wearing Santa hats.')) + '</p><div class="surprise2-pet-grid">' + PETS.map(function (pet) {
      var has = found.indexOf(pet.id) !== -1;
      return '<article class="surprise2-pet-card' + (has ? ' found' : '') + '" data-surprise2-pet="' + esc(pet.id) + '" data-found="' + (has ? '1' : '0') + '"><div class="surprise2-pet-art">' + (has ? petArt(pet) : '<span aria-hidden="true">?</span>') + '</div><h3>' + esc(has ? text(pet.nameKey, pet.name) : '???') + '</h3></article>';
    }).join('') + '</div></section>';
  }
  function giftModalHTML(result, options) {
    options = options || {};
    var text = options.text || function (key, fallback, params) { return fallbackText('en-US', key, fallback, params); };
    var animated = options.animated !== false;
    var petName = result.petName || result.petId;
    if (result.petNameKey) petName = text(result.petNameKey, petName);
    return '<section class="surprise2-gift-reward' + (animated ? ' surprise2-gift-opening' : '') + '" data-surprise2-gift-reward><div class="surprise2-gift-art" aria-hidden="true">🎁</div><p>' + esc(text('surprise2.gift.reward', 'You found {amount} Krilli Bucks!', { amount: result.amount })) + '</p>' + (result.petId ? '<p class="surprise2-gift-pet">' + esc(text('surprise2.gift.pet', '{name} joined the festive showcase!', { name: petName })) + '</p>' : '') + '<p class="build-note">' + esc(text('surprise2.gift.date', 'One gift per day, 25 December–6 January.')) + '</p><div class="sheet-actions"><button type="button" class="btn primary" data-action="close-modal">' + esc(text('surprise2.gift.close', 'Keep playing')) + '</button></div></section>';
  }
  function paint(host) {
    if (!host || !host.profile || typeof document === 'undefined') return;
    var now = host.now || new Date(), season = inSeason(now), snow = snowEnabled(host.profile, now) && !host.reduced;
    document.body.classList.toggle('surprise2-snow', snow);
    document.body.classList.toggle('surprise2-deck-christmas', deckEnabled(host.profile, now) && host.deckId === 'red');
    var oldSnow = document.getElementById('surprise2-cover-snow');
    if (oldSnow) oldSnow.remove();
    var hero = document.querySelector('#app .hero');
    if (hero && snow) {
      var layer = document.createElement('div');
      layer.id = 'surprise2-cover-snow'; layer.className = 'surprise2-cover-snow'; layer.setAttribute('aria-hidden', 'true');
      for (var i = 0; i < 14; i++) {
        var flake = document.createElement('span'); flake.className = 'surprise2-flake'; flake.textContent = '❄';
        flake.style.left = (3 + (i * 37) % 94) + '%'; flake.style.animationDelay = (-(i % 7) * 0.65) + 's'; flake.style.animationDuration = (5 + (i % 4)) + 's';
        layer.appendChild(flake);
      }
      hero.appendChild(layer);
    }
    var oldGift = document.querySelector('[data-surprise2-gift]');
    if (oldGift) oldGift.remove();
    var buttons = hero && hero.querySelector('.hero-buttons');
    if (!buttons || !season) return;
    var claimed = !giftClaim(host.profile, now).ok;
    var gift = document.createElement('button');
    gift.type = 'button'; gift.className = 'btn ghost small surprise2-gift-button'; gift.setAttribute('data-action', 'surprise2-gift'); gift.setAttribute('data-surprise2-gift', '1');
    gift.disabled = claimed;
    gift.textContent = claimed ? '✓ ' + (host.text ? host.text('surprise2.gift.claimed', 'Christmas gift opened today') : 'Christmas gift opened today') : (host.text ? host.text('surprise2.gift.button', '🎁 Open Christmas gift') : '🎁 Open Christmas gift');
    buttons.appendChild(gift);
  }
  function installStyle() {
    if (typeof document === 'undefined' || typeof document.getElementById !== 'function' || typeof document.createElement !== 'function' || document.getElementById('surprise2-styles')) return;
    var style = document.createElement('style'); style.id = 'surprise2-styles';
    style.textContent = '.surprise2-settings{margin:12px 0}.surprise2-settings label{display:flex!important;align-items:flex-start;gap:8px;width:100%;cursor:pointer}.surprise2-settings label input{width:13px;height:13px;margin:2px 0 0;padding:0;flex:0 0 auto}.surprise2-settings label span{display:inline-flex;flex:1 1 auto;line-height:1.35;cursor:pointer}.surprise2-gift-button{margin-top:8px}.surprise2-cover-snow{position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:0}.surprise2-snow .hero-copy,.surprise2-snow .hero-art{position:relative;z-index:1}.surprise2-flake{position:absolute;top:-24px;color:#eaf8ff;opacity:.75;pointer-events:none;animation:surprise2-snowfall linear infinite;text-shadow:0 0 5px #fff}.surprise2-gift-art{display:inline-block;font-size:64px;line-height:1;transform:none;opacity:1}.surprise2-gift-opening .surprise2-gift-art{animation:surprise2-gift-pop .7s ease-out both}body.instant-animations .surprise2-gift-art,body.reduced-motion .surprise2-gift-art,body.motion-off .surprise2-gift-art{animation:none!important;transform:none!important;opacity:1!important;font-size:64px!important;line-height:1!important}.surprise2-deck-christmas .playing-card.card-back{background:repeating-linear-gradient(45deg,#b82f3c 0,#b82f3c 8px,#176b45 8px,#176b45 16px)!important;border-color:#f4f0d8!important;color:#fff!important}.surprise2-deck-christmas .playing-card.card-back .card-back-glyph{display:none}.card-back-snowflakes{display:none}.surprise2-deck-christmas .playing-card.card-back .card-back-snowflakes{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;margin:auto;transform:translateY(-16px);color:#fff}.card-back-snowflakes svg{display:block;width:20px;height:20px;flex:0 0 auto;fill:none;stroke:#fff;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round;filter:drop-shadow(0 1px 0 #176b45)}@media(max-width:390px){.card-back-snowflakes svg{width:13px;height:13px}.surprise2-deck-christmas .playing-card.card-back .card-back-snowflakes{transform:translateY(-14px)}}.surprise2-pets-showcase{margin-top:20px}.surprise2-pet-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}.surprise2-pet-card{padding:10px;border:1px solid #8899aa;border-radius:10px;text-align:center}.surprise2-pet-card.found{border-color:#e5c65a;background:#ffffff12}.surprise2-pet-art{display:flex;align-items:center;justify-content:center;min-height:109px}.surprise2-pet-art svg{width:109px;height:109px}.surprise2-milestones{margin-top:26px;padding-top:18px;border-top:1px solid #ffffff18}.surprise2-milestones h3{margin:0 0 12px}.surprise2-milestone-grid{gap:10px}.surprise2-milestone-grid article{padding:12px;border:1px solid #526575;border-radius:10px;background:#102431aa}.surprise2-milestone-grid article[data-earned="false"]{border-style:dashed;border-color:#718391;background:#09182266;opacity:.72;filter:grayscale(.35)}.surprise2-milestone-state{display:inline-block;margin-top:6px;font-size:12px;font-weight:700;color:#d1dbe3}.surprise2-milestone-grid [data-earned="false"] .surprise2-milestone-state{color:#b5c1ca}.surprise2-milestone-grid [data-earned="true"]{border-color:#e5c65a;background:#e5c65a12;opacity:1;filter:none}.surprise2-milestone-grid [data-earned="true"] .surprise2-milestone-state{color:#f4d97a}.surprise2-snowball{padding:14px;border:1px solid #b9d9e8;border-radius:12px}.surprise2-ice-biome{filter:saturate(.7) hue-rotate(155deg)}@keyframes surprise2-snowfall{to{transform:translateY(110vh) rotate(180deg)}}@keyframes surprise2-gift-pop{0%{transform:scale(.3) rotate(-15deg);opacity:0}70%{transform:scale(1.15) rotate(5deg);opacity:1}100%{transform:scale(1) rotate(0);opacity:1}}@media(prefers-reduced-motion:reduce){.surprise2-flake,.surprise2-gift-opening .surprise2-gift-art{animation:none!important}}';
    (document.head || document.body).appendChild(style);
  }
  function installTranslations() {
    var catalogs = root && root.BOI18nCatalogs;
    if (!catalogs) return;
    ['en-US', 'es', 'fr'].forEach(function (lang) {
      if (!catalogs[lang]) return;
      catalogs[lang] = Object.assign({}, catalogs[lang], TRANSLATIONS[lang]);
    });
  }
  installTranslations(); installStyle();
  return Object.freeze({
    version: 'v19-92-surprise2-b4',
    translations: TRANSLATIONS,
    dateKey: dateKey,
    inSeason: inSeason,
    ids: ids,
    hasId: hasId,
    withId: withId,
    setIds: setIds,
    snowEnabled: snowEnabled,
    deckEnabled: deckEnabled,
    petsShowcaseHTML: petsShowcaseHTML,
    giftClaim: giftClaim,
    MILESTONES: MILESTONES,
    milestoneStatus: milestoneStatus,
    milestonesHTML: milestonesHTML,
    giftJingle: giftJingle,
    settingsHTML: settingsHTML,
    giftModalHTML: giftModalHTML,
    paint: paint
  });
}));
