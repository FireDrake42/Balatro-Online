/* Poker Table music catalog. Twelve newly authored sixteen-bar instrumentals.
 * Pure, frozen score data: no audio context, I/O, clocks, game state or random stream.
 * Beats are quarter notes in 4/4; every piece has its own harmony, hook and groove.
 * These are original compositions, not transcriptions of Balatro's soundtrack.
 */
(function (root, factory) {
  'use strict';
  const data = factory(typeof module === 'object' && module.exports ? require('./late-music-data') : root.BOLateMusicData,
    typeof module === 'object' && module.exports ? require('./audio-additions-r174') : root.BOAudioAdditions);
  if (typeof module === 'object' && module.exports) module.exports = data;
  else root.BOMusicData = data;
})(typeof window !== 'undefined' ? window : globalThis, function (lateMusic, additions) {
  'use strict';
  function freeze(value) {
    if (value && typeof value === 'object' && !Object.isFrozen(value)) {
      Object.keys(value).forEach(key => freeze(value[key])); Object.freeze(value);
    }
    return value;
  }
  const tracks = [
    { id: 'poker_lounge', name: 'Midnight Felt', bpm: 92, bars: 16,
      description: 'Original relaxed poker-lounge instrumental.' },
    { id: 'casino_lounge', name: 'Velvet Casino', bpm: 112, bars: 16,
      description: 'Original upbeat casino lounge: warm electric piano, a bright jazz hook and plucked bass.' },
    { id: 'starlight_felt', name: 'Starlight Felt', bpm: 84, bars: 16, unlockLevel: 27,
      description: 'Original spacious E-minor bell waltz-feel over a four-beat brush pulse.' },
    { id: 'copper_groove', name: 'Copper Groove', bpm: 124, bars: 16, unlockLevel: 27,
      description: 'Original B-flat major syncopated electric-piano and walking-bass groove.' }
  ];
  const scores = {};
  // A literal bar is [bass-root MIDI, chord MIDI[]]. Literal hooks are sixteen
  // independently authored bars of [beat, MIDI, optional quarter-note length].
  function piece(id, name, bpm, genre, description, harmony, hook, palette, groove, unlockPlayerLevel) {
    const events = [];
    const add = (bar, beat, type, data) => events.push({ beat: bar * 4 + beat, bar, type, ...data });
    for (let bar = 0; bar < 16; bar++) {
      const [root, notes] = harmony[bar], next = harmony[(bar + 1) % 16][0];
      groove.chords.forEach(([beat, length, weight]) => add(bar, beat, 'chord', {
        notes, length, velocity: weight * (bar % 4 === 0 ? 1 : 0.91) }));
      groove.bass.forEach(([beat, interval, length, weight]) => add(bar, beat, 'bass', {
        note: interval === 'approach' ? next + (next >= root ? -1 : 1) : root + interval,
        length, velocity: weight }));
      hook[bar].forEach(([beat, note, length], i) => add(bar, beat, 'melody', {
        note, length: length === undefined ? groove.noteLength : length,
        velocity: i === 0 ? 0.76 : 0.64 }));
      groove.drums.forEach(([type, beats, velocity]) => beats.forEach((beat, i) =>
        add(bar, beat, type, { velocity: velocity * (i % 2 ? 0.78 : 1) })));
      // Each section closes with an authored drum pickup, not a random fill.
      if (bar === 7 || bar === 15) groove.fill.forEach(([beat, type, velocity]) =>
        add(bar, beat, type, { velocity }));
    }
    events.sort((a, b) => a.beat - b.beat);
    tracks.push({ id, name, bpm, bars: 16, genre, original: true, unlockMusicLevel: 2,
      ...(unlockPlayerLevel ? {unlockPlayerLevel,unlockLevel:unlockPlayerLevel} : {}),
      description, palette: [palette.chord, palette.lead, palette.bass] });
    scores[id] = { bpm, bars: 16, loopBeats: 64, harmony, hook, palette, groove, events };
  }

  piece('arcade_circuit', 'Pixel Circuit', 132, 'arcade',
    'C-minor/Dorian cabinet groove: pulse lead, square comping and a sequenced triangle bass.',
    [[36,[60,63,67,70]],[43,[59,62,67,69]],[44,[60,63,67,70]],[41,[60,65,68,72]],
     [36,[58,63,67,72]],[39,[58,62,67,70]],[41,[60,63,65,69]],[43,[59,62,65,68]],
     [44,[60,63,67,72]],[46,[62,65,68,72]],[39,[58,62,65,70]],[43,[59,62,65,69]],
     [36,[60,63,67,74]],[41,[60,65,69,72]],[44,[60,63,67,70]],[43,[59,62,65,68]]],
    [[[0,72],[.5,75],[1.25,79],[2,77],[2.75,75],[3.5,70]],
     [[0,74],[.75,79],[1.5,81],[2.25,79],[3.25,74]],
     [[.25,75],[1,72],[1.5,79],[2.75,82],[3.5,79]],
     [[0,77],[.5,80],[1.5,84],[2.25,80],[3,77],[3.5,75]],
     [[0,79],[.5,75],[1.25,72],[2,70],[3,72]],
     [[.25,74],[1,77],[1.75,79],[2.5,82],[3.5,77]],
     [[0,81],[.75,77],[1.5,75],[2.5,72],[3.25,69]],
     [[0,71],[.5,74],[1,77],[2,80],[2.75,77],[3.5,71]],
     [[.25,84],[1,82],[1.75,79],[2.5,75],[3.25,79]],
     [[0,86],[.75,84],[1.5,80],[2.25,77],[3.5,74]],
     [[0,82],[.5,79],[1.25,77],[2,74],[2.75,70]],
     [[.25,81],[1,77],[1.75,74],[2.5,71],[3.5,69]],
     [[0,72],[.5,79],[1.25,84],[2,82],[2.75,79],[3.5,75]],
     [[0,77],[.75,81],[1.5,84],[2.25,81],[3,77]],
     [[.25,79],[1,75],[1.75,72],[2.5,70],[3.25,67]],
     [[0,71],[.5,74],[1.25,77],[2,80],[3,74],[3.5,71]]],
    { chord:'chip_comp', lead:'pulse', bass:'sequence' },
    { chords:[[0,.32,.44],[1.75,.25,.32],[2.5,.42,.38]],
      bass:[[0,0,.35,.75],[.75,12,.24,.56],[1.5,7,.3,.61],[2,0,.35,.72],[2.75,10,.24,.51],[3.5,'approach',.25,.53]],
      noteLength:.28, drums:[['kick',[0,1.5,2,3.25],.38],['snare',[1,3],.31],['hat',[0,.25,.75,1,1.5,1.75,2,2.5,2.75,3,3.5],.18]],
      fill:[[3.25,'tick',.28],[3.75,'snare',.24]] });

  piece('arcade_afterburn', 'Vector Afterburn', 148, 'arcade',
    'E-Phrygian breakbeat chase: FM shards, filtered saw chords and a restless octave bass.',
    [[40,[59,64,67,71]],[41,[60,64,69,72]],[40,[59,64,67,74]],[38,[57,62,65,69]],
     [36,[55,60,64,71]],[43,[59,62,67,72]],[41,[57,60,64,69]],[47,[57,63,66,69]],
     [45,[60,64,67,71]],[41,[60,64,69,71]],[38,[57,62,65,72]],[47,[57,63,66,72]],
     [40,[59,64,67,71]],[43,[59,62,67,74]],[41,[60,64,69,72]],[47,[57,63,66,69]]],
    [[[0,76],[.25,83],[1,79],[1.75,77],[2.5,76],[3,71],[3.5,74]],
     [[0,77],[.5,81],[1.25,84],[2,83],[2.75,81],[3.5,76]],
     [[.25,79],[.75,83],[1.5,88],[2.25,86],[3,83]],
     [[0,77],[.75,74],[1.5,69],[2,72],[2.75,77],[3.75,74]],
     [[0,76],[.5,79],[1.25,83],[2,84],[2.5,83],[3.25,79]],
     [[.25,86],[1,83],[1.75,79],[2.5,74],[3.25,72]],
     [[0,81],[.5,77],[1,76],[2,72],[2.75,69],[3.5,71]],
     [[0,75],[.25,78],[1,81],[1.75,84],[2.5,81],[3.25,78]],
     [[.25,88],[1,83],[1.5,84],[2.25,88],[3,91]],
     [[0,89],[.75,88],[1.5,84],[2,81],[2.75,83],[3.5,81]],
     [[0,86],[.5,84],[1.25,81],[2,77],[3,74]],
     [[.25,87],[.75,84],[1.5,81],[2.5,78],[3.25,75]],
     [[0,76],[.25,83],[1,88],[1.75,86],[2.5,83],[3.25,79]],
     [[0,79],[.5,83],[1.25,86],[2,91],[2.75,86],[3.5,83]],
     [[.25,84],[1,81],[1.5,77],[2.25,76],[3,72]],
     [[0,75],[.5,78],[1.25,81],[2,78],[2.75,75],[3.5,71]]],
    { chord:'saw_pad', lead:'fm', bass:'synth' },
    { chords:[[.25,1.15,.33],[2.25,.95,.29]],
      bass:[[0,0,.38,.74],[1,12,.2,.55],[1.75,0,.25,.7],[2.5,7,.3,.58],[3.25,'approach',.23,.56]],
      noteLength:.22, drums:[['kick',[0,.75,2,2.75],.4],['snare',[1,2.5,3],.3],['hat',[.25,.5,1.25,1.75,2.25,3.25,3.5,3.75],.16]],
      fill:[[2.75,'tom',.31],[3.5,'snare',.32],[3.75,'tick',.22]] });

  piece('roulette_noir', 'Scarlet Wheel', 100, 'roulette',
    'D-harmonic-minor roulette nocturne: glass bells, soft piano and an asymmetric 3+3+2 pulse.',
    [[38,[57,60,64,65]],[33,[55,58,61,64]],[38,[57,60,64,69]],[36,[55,58,62,67]],
     [34,[53,57,60,65]],[31,[53,57,58,62]],[40,[55,58,62,65]],[33,[55,58,61,67]],
     [41,[56,60,64,67]],[37,[55,58,61,64]],[38,[57,60,65,69]],[43,[53,58,62,65]],
     [34,[53,57,60,64]],[40,[55,58,62,67]],[33,[55,58,61,64]],[38,[57,60,64,65]]],
    [[[.25,77,.65],[1,76],[2,74,.7],[3.25,69]],
     [[.5,73],[1.25,76,.55],[2.75,70],[3.5,67]],
     [[0,69],[.75,74],[1.5,77,.8],[3,76]],
     [[.25,74],[1.25,70],[2,67],[3.25,62,.55]],
     [[0,65,.7],[1,69],[2.25,72],[3,77]],
     [[.5,74],[1.25,70,.7],[2.5,69],[3.5,65]],
     [[.25,67],[1,70],[1.75,74],[3,77,.6]],
     [[0,76],[.75,73],[1.5,70],[2.75,67],[3.5,64]],
     [[.25,80,.7],[1.25,79],[2,76],[3,72]],
     [[.5,79],[1.5,76],[2.25,73,.65],[3.5,70]],
     [[0,77],[.75,81],[1.5,77],[2.75,74,.6]],
     [[.25,79],[1,77],[2,74],[3.25,70]],
     [[0,77,.7],[1,72],[2.25,69],[3,65]],
     [[.5,74],[1.25,70],[2.5,67],[3.25,65]],
     [[.25,73],[1,76],[1.75,70],[3,67]],
     [[0,69],[.75,65],[1.5,64],[2.75,62,.8]]],
    { chord:'soft_piano', lead:'glass', bass:'upright' },
    { chords:[[0,2.15,.4],[2.75,.85,.28]],
      bass:[[0,0,.95,.68],[1.5,7,.7,.5],[3,'approach',.52,.46]],
      noteLength:.47, drums:[['kick',[0,1.5,3],.28],['rim',[.75,2.25,3.5],.26],['shaker',[0,.75,1.5,2.25,3,3.5],.17]],
      fill:[[3.25,'tom',.25],[3.75,'tick',.21]] });

  piece('roulette_orbit', 'Ivory Orbit', 116, 'roulette',
    'B-minor clockwork wheel: vibraphone, celesta and descending diminished turnarounds in triplet motion.',
    [[35,[54,57,61,66]],[34,[53,56,59,62]],[33,[52,55,59,64]],[32,[51,54,57,60]],
     [31,[50,54,57,62]],[36,[52,55,58,62]],[42,[52,57,58,63]],[35,[54,57,61,66]],
     [38,[54,57,61,64]],[37,[52,55,58,61]],[36,[52,55,59,62]],[42,[52,57,58,64]],
     [35,[54,57,61,66]],[31,[54,57,59,62]],[40,[55,59,62,66]],[42,[52,57,58,63]]],
    [[[0,78],[.667,73],[1.333,69],[2.333,66],[3.333,73]],
     [[.333,77],[1,74],[1.667,71],[2.667,68],[3.333,65]],
     [[0,76],[.667,71],[1.667,67],[2.333,64],[3.333,71]],
     [[.333,75],[1,72],[1.667,69],[2.667,66],[3.667,63]],
     [[0,74],[1,69],[1.667,66],[2.333,62],[3.333,66]],
     [[.333,76],[1,74],[1.667,70],[2.667,67],[3.333,64]],
     [[0,75],[.667,70],[1.333,69],[2.333,64],[3.667,63]],
     [[.333,73],[1,78],[1.667,81],[2.667,78],[3.333,73]],
     [[0,81],[.667,78],[1.667,76],[2.333,73],[3.333,69]],
     [[.333,79],[1,76],[1.667,73],[2.667,70],[3.333,67]],
     [[0,79],[.667,74],[1.333,71],[2.333,67],[3.333,64]],
     [[.333,82],[1,81],[1.667,76],[2.667,70],[3.667,69]],
     [[0,78],[.667,81],[1.333,85],[2.333,81],[3.333,78]],
     [[.333,74],[1,78],[1.667,81],[2.667,78],[3.333,74]],
     [[0,79],[1,78],[1.667,74],[2.333,71],[3.333,67]],
     [[.333,75],[1,73],[1.667,70],[2.667,69],[3.667,66]]],
    { chord:'celesta', lead:'vibes', bass:'round' },
    { chords:[[0,1.6,.36],[2.333,1.05,.32]],
      bass:[[0,0,.6,.7],[1.333,7,.48,.49],[2.667,12,.42,.55],[3.667,'approach',.24,.45]],
      noteLength:.38, drums:[['kick',[0,2.333],.3],['tick',[.333,1,1.667,2.333,3,3.667],.2],['brush',[1.333,3.333],.19]],
      fill:[[3,'tom',.25],[3.333,'tom',.19],[3.667,'tick',.25]] });

  piece('casino_neon', 'Neon Atrium', 120, 'casino',
    'A-flat neo-soul casino floor: electric piano, warm brass replies and a syncopated funk bass.',
    [[44,[60,63,67,70]],[41,[60,63,67,68]],[34,[56,60,63,65]],[39,[55,61,65,70]],
     [44,[60,63,65,70]],[48,[58,63,67,70]],[41,[57,60,63,67]],[46,[56,60,63,65]],
     [37,[56,60,63,65]],[38,[56,59,62,65]],[43,[59,62,65,69]],[36,[58,62,64,69]],
     [41,[60,63,67,68]],[34,[56,60,63,65]],[39,[55,61,65,70]],[44,[60,63,67,70]]],
    [[[.5,75],[1.25,79],[2,82],[2.75,79],[3.5,77]],
     [[.25,79],[1,75],[2.25,72],[3,68]],
     [[.5,72],[1.25,75],[2,77],[2.75,80],[3.5,77]],
     [[.25,79],[1,77],[1.75,75],[2.5,73],[3.5,70]],
     [[.5,75],[1.25,77],[2,82],[2.75,84],[3.5,82]],
     [[.25,79],[1,82],[2.25,87],[3,82]],
     [[.5,81],[1.25,79],[2,75],[2.75,72],[3.5,69]],
     [[.25,77],[1,80],[1.75,84],[2.5,80],[3.5,75]],
     [[.5,77],[1.25,80],[2,84],[2.75,87],[3.5,84]],
     [[.25,83],[1,80],[2.25,77],[3,74]],
     [[.5,81],[1.25,77],[2,74],[2.75,71],[3.5,69]],
     [[.25,76],[1,81],[1.75,79],[2.5,76],[3.5,74]],
     [[.5,79],[1.25,80],[2,84],[2.75,79],[3.5,75]],
     [[.25,77],[1,75],[2.25,72],[3,68]],
     [[.5,79],[1.25,77],[2,73],[2.75,70],[3.5,67]],
     [[.25,75],[1,79],[1.75,82],[2.5,79],[3.5,72]]],
    { chord:'ep', lead:'brass', bass:'funk' },
    { chords:[[.5,.65,.49],[1.75,.48,.38],[3,.75,.43]],
      bass:[[0,0,.43,.76],[.75,12,.24,.54],[1.5,7,.27,.6],[2.25,0,.38,.7],[3,'approach',.3,.55]],
      noteLength:.4, drums:[['kick',[0,1.75,2.5],.36],['clap',[1,3],.28],['hat',[0,.5,1,1.5,2,2.5,3,3.5],.2]],
      fill:[[3.25,'rim',.25],[3.75,'openhat',.16]] });

  piece('casino_rooftop', 'Rooftop Chips', 106, 'casino',
    'E-flat rooftop bossa: dry clavinet, mellow vibraphone, a tumbao bass and a two-bar clave.',
    [[39,[55,58,62,65]],[36,[55,58,62,67]],[41,[56,60,63,67]],[34,[56,60,62,67]],
     [43,[53,58,62,65]],[36,[55,58,62,65]],[32,[55,58,60,63]],[34,[56,60,62,68]],
     [44,[55,60,63,67]],[45,[55,58,61,64]],[46,[56,60,63,67]],[35,[57,60,63,66]],
     [36,[55,58,62,67]],[41,[56,60,63,67]],[34,[56,60,62,67]],[39,[55,58,62,65]]],
    [[[0,70,.65],[1.5,74],[2.25,77],[3.5,74]],
     [[.5,79],[1.25,77],[2.75,74],[3.5,70]],
     [[0,72],[.75,75],[2,79,.7],[3.25,75]],
     [[.5,74],[1.5,72],[2.25,68],[3.5,67]],
     [[0,70,.6],[1.25,74],[2.5,77],[3.25,79]],
     [[.5,79],[1.5,74],[2.25,70],[3.5,67]],
     [[0,72],[.75,75],[2,79],[3.25,82,.55]],
     [[.5,80],[1.25,77],[2.75,74],[3.5,68]],
     [[0,79,.65],[1.5,75],[2.25,72],[3.5,67]],
     [[.5,76],[1.25,73],[2.75,70],[3.5,67]],
     [[0,75],[.75,79],[2,82,.7],[3.25,79]],
     [[.5,78],[1.5,75],[2.25,72],[3.5,69]],
     [[0,79],[1.25,77],[2.5,74],[3.25,70]],
     [[.5,75],[1.5,72],[2.25,68],[3.5,67]],
     [[0,74,.6],[.75,77],[2,80],[3.25,77]],
     [[.5,74],[1.25,70],[2.75,67],[3.5,65]]],
    { chord:'clav', lead:'vibes', bass:'upright' },
    { chords:[[0,.52,.4],[1.5,.48,.36],[2.5,.6,.34]],
      bass:[[0,0,.72,.65],[1.75,7,.5,.52],[2.5,12,.55,.55],[3.5,'approach',.3,.43]],
      noteLength:.5, drums:[['kick',[0,2.5],.27],['rim',[0,1.5,2.5,3.25],.23],['shaker',[.25,.75,1.25,1.75,2.25,2.75,3.25,3.75],.16]],
      fill:[[3.5,'tom',.22],[3.75,'rim',.22]] });

  piece('poker_rain', 'Rain on the River', 78, 'poker',
    'A-minor late-night poker: spacious Rhodes ninths, a breathy sine lead and brushed half-time drums.',
    [[33,[55,59,60,64]],[38,[53,57,60,64]],[43,[53,57,59,64]],[36,[52,55,59,62]],
     [41,[52,57,60,64]],[35,[53,57,62,65]],[40,[56,59,62,67]],[33,[55,59,60,64]],
     [36,[52,55,59,64]],[31,[53,57,59,62]],[34,[53,57,60,64]],[40,[56,59,62,65]],
     [33,[55,59,60,64]],[38,[53,57,60,67]],[40,[56,59,62,65]],[33,[55,59,60,64]]],
    [[[.75,71,1.1],[2.5,72,.9]],[[.5,69,.8],[2,65,.65],[3.25,64]],
     [[1,67,.9],[2.75,71,.75]],[[.5,74,.7],[2,71,.85],[3.5,67]],
     [[.75,69,1],[2.5,64,.8]],[[.5,65,.7],[2,69,.6],[3.25,74]],
     [[1,68,.85],[2.75,67,.8]],[[.5,64,.7],[2,60,.9],[3.5,59]],
     [[.75,67,.9],[2.5,71,.8]],[[.5,74,.65],[2,71,.8],[3.25,69]],
     [[1,72,.9],[2.75,69,.75]],[[.5,68,.7],[2,65,.85],[3.5,62]],
     [[.75,71,1],[2.5,76,.9]],[[.5,77,.7],[2,76,.7],[3.25,72]],
     [[1,71,.8],[2.75,68,.7]],[[.5,64,.7],[2,60,.8],[3.25,59,.65]]],
    { chord:'rhodes', lead:'breath', bass:'round' },
    { chords:[[0,2.8,.4],[3,.8,.25]],
      bass:[[0,0,1.65,.6],[2.58,7,.9,.45]],
      noteLength:.65, drums:[['kick',[0,2.58],.24],['brush',[1,3],.26],['hat',[.58,1.58,2.58,3.58],.12]],
      fill:[[3.25,'brush',.15],[3.75,'rim',.16]] });

  piece('poker_smoke', 'Velvet Bluff', 90, 'poker',
    'C-minor blues bluff: muted-brass hook, picked guitar chords and a lazy shuffled walking bass.',
    [[36,[58,63,67,70]],[41,[56,60,63,67]],[36,[58,63,67,72]],[43,[59,62,65,70]],
     [41,[57,60,63,67]],[42,[57,60,63,66]],[36,[58,63,67,70]],[39,[55,58,61,65]],
     [44,[55,60,63,67]],[43,[53,59,62,65]],[36,[58,63,67,72]],[33,[55,58,61,64]],
     [38,[53,56,60,65]],[43,[53,59,62,68]],[36,[58,63,67,70]],[43,[59,62,65,68]]],
    [[[.58,67],[1.58,70],[2.58,72,.6],[3.25,75]],
     [[.25,75],[1.58,72],[2.58,68],[3.58,67]],
     [[.58,70],[1.25,72],[2.58,75],[3.58,78]],
     [[.25,77],[1.58,74],[2.58,70,.6]],
     [[.58,69],[1.58,72],[2.58,75],[3.25,79]],
     [[.25,78],[1.58,75],[2.58,72],[3.58,69]],
     [[.58,75],[1.25,72],[2.58,70],[3.58,67]],
     [[.25,73],[1.58,70],[2.58,67,.6]],
     [[.58,72],[1.58,75],[2.58,79],[3.25,82]],
     [[.25,81],[1.58,77],[2.58,74],[3.58,71]],
     [[.58,79],[1.25,75],[2.58,72],[3.58,70]],
     [[.25,73],[1.58,70],[2.58,67,.6]],
     [[.58,68],[1.58,72],[2.58,77],[3.25,75]],
     [[.25,74],[1.58,71],[2.58,68],[3.58,65]],
     [[.58,67],[1.25,70],[2.58,72,.65]],
     [[.25,71],[1.58,68],[2.58,65],[3.58,62]]],
    { chord:'guitar', lead:'muted_brass', bass:'upright' },
    { chords:[[.58,.72,.37],[2.58,.85,.34]],
      bass:[[0,0,.65,.67],[1,3,.55,.48],[2,7,.62,.58],[3,'approach',.48,.49]],
      noteLength:.44, drums:[['kick',[0,2],.27],['rim',[1.015,3.015],.28],['hat',[0,.67,1,1.67,2,2.67,3,3.67],.13]],
      fill:[[3.33,'brush',.2],[3.67,'rim',.2]] });

  piece('blackjack_double', 'Double Down', 126, 'blackjack',
    'F-sharp-minor spy-rock blackjack: twang guitar, organ stabs and a driving anticipation bass.',
    [[42,[57,61,64,68]],[38,[57,61,64,66]],[40,[56,59,62,66]],[37,[55,59,61,65]],
     [42,[57,61,64,68]],[45,[56,61,64,68]],[47,[57,62,66,69]],[37,[55,59,61,67]],
     [38,[54,57,61,66]],[43,[55,59,62,66]],[36,[55,58,61,64]],[37,[55,59,61,65]],
     [42,[57,61,64,68]],[47,[57,62,66,69]],[38,[57,61,64,66]],[37,[55,59,61,65]]],
    [[[0,66],[.5,69],[1.5,73],[2,76],[2.5,73],[3.5,69]],
     [[.25,74],[1,73],[1.75,69],[2.5,66],[3.25,64]],
     [[0,68],[.5,71],[1.5,74],[2,76],[3,74],[3.5,71]],
     [[.25,73],[1,71],[1.75,67],[2.5,65],[3.25,61]],
     [[0,78],[.5,76],[1.5,73],[2,69],[2.5,68],[3.5,66]],
     [[.25,68],[1,73],[1.75,76],[2.5,80],[3.25,76]],
     [[0,78],[.5,81],[1.5,78],[2,74],[3,73],[3.5,69]],
     [[.25,79],[1,77],[1.75,73],[2.5,71],[3.25,67]],
     [[0,78],[.5,73],[1.5,69],[2,66],[3,64]],
     [[.25,79],[1,78],[1.75,74],[2.5,71],[3.25,67]],
     [[0,76],[.5,73],[1.5,70],[2,67],[3,64],[3.5,61]],
     [[.25,77],[1,73],[1.75,71],[2.5,67],[3.25,65]],
     [[0,66],[.5,73],[1.5,78],[2,80],[2.5,78],[3.5,76]],
     [[.25,78],[1,74],[1.75,73],[2.5,69],[3.25,66]],
     [[0,74],[.5,73],[1.5,69],[2,66],[3,64],[3.5,61]],
     [[.25,65],[1,67],[1.75,71],[2.5,73],[3.25,65]]],
    { chord:'organ', lead:'twang', bass:'picked' },
    { chords:[[0,.75,.39],[2,.5,.34],[3.5,.32,.28]],
      bass:[[0,0,.45,.73],[.5,0,.3,.52],[1.5,7,.35,.58],[2.5,12,.35,.59],[3.5,'approach',.3,.55]],
      noteLength:.35, drums:[['kick',[0,.5,2,2.5],.37],['snare',[1,3],.31],['hat',[0,.5,1,1.5,2,2.5,3,3.5],.18]],
      fill:[[3.25,'tom',.28],[3.75,'snare',.3]] });

  piece('blackjack_midnight', 'Soft Seventeen', 104, 'blackjack',
    'D-minor detective shuffle: low organ, celesta answers and a five-plus-three bass ostinato.',
    [[38,[53,57,60,64]],[37,[52,56,59,62]],[36,[52,55,58,62]],[35,[50,53,57,62]],
     [34,[53,57,60,64]],[40,[55,58,62,65]],[33,[55,58,61,64]],[38,[53,57,60,64]],
     [43,[53,58,62,65]],[44,[54,58,61,64]],[45,[55,58,61,65]],[33,[55,58,61,67]],
     [38,[53,57,60,64]],[34,[53,57,60,65]],[40,[55,58,62,65]],[33,[55,58,61,64]]],
    [[[.25,69],[1.5,72],[2.75,76],[3.5,74]],
     [[.5,74],[1.25,71],[2.5,68],[3.25,64]],
     [[.25,70],[1.5,74],[2.75,76],[3.5,74]],
     [[.5,74],[1.25,69],[2.5,65],[3.25,62]],
     [[.25,69],[1.5,72],[2.75,76],[3.5,77]],
     [[.5,77],[1.25,74],[2.5,70],[3.25,67]],
     [[.25,76],[1.5,73],[2.75,70],[3.5,67]],
     [[.5,69],[1.25,65],[2.5,64],[3.25,62]],
     [[.25,74],[1.5,77],[2.75,79],[3.5,77]],
     [[.5,76],[1.25,73],[2.5,70],[3.25,66]],
     [[.25,77],[1.5,79],[2.75,82],[3.5,79]],
     [[.5,79],[1.25,76],[2.5,73],[3.25,70]],
     [[.25,77],[1.5,76],[2.75,72],[3.5,69]],
     [[.5,72],[1.25,69],[2.5,65],[3.25,64]],
     [[.25,70],[1.5,74],[2.75,77],[3.5,74]],
     [[.5,73],[1.25,70],[2.5,67],[3.25,64]]],
    { chord:'organ', lead:'celesta', bass:'synth' },
    { chords:[[.25,1.3,.34],[2.75,.9,.31]],
      bass:[[0,0,.45,.7],[.625,7,.3,.47],[1.25,12,.32,.51],[1.875,7,.34,.5],[2.5,0,.45,.63],[3.25,'approach',.42,.5]],
      noteLength:.5, drums:[['kick',[0,1.875,2.5],.29],['brush',[1.25,3.25],.22],['tick',[.625,1.875,3.25,3.75],.19]],
      fill:[[3.5,'tom',.25],[3.75,'rim',.22]] });

  piece('baccarat_moon', 'Moonlit Baccarat', 86, 'baccarat',
    'F-minor moonlit downtempo: felt electric piano, inharmonic glass and a deep broken-triplet bass.',
    [[41,[56,60,63,67]],[37,[56,60,63,65]],[44,[55,60,63,67]],[39,[55,58,61,65]],
     [34,[56,60,63,67]],[36,[58,61,64,67]],[41,[56,60,63,68]],[40,[55,59,62,65]],
     [37,[56,60,63,67]],[33,[55,58,61,64]],[34,[56,60,63,65]],[36,[58,61,64,69]],
     [41,[56,60,63,67]],[44,[55,60,63,67]],[36,[58,61,64,67]],[41,[56,60,63,67]]],
    [[[.667,79,.8],[2.333,75,.85]],[[.333,77],[1.667,75,.7],[3.333,72]],
     [[.667,79,.8],[2.333,72,.85]],[[.333,77],[1.667,73,.7],[3.333,70]],
     [[.667,75,.8],[2.333,79,.85]],[[.333,76],[1.667,73,.7],[3.333,70]],
     [[.667,80,.8],[2.333,79,.85]],[[.333,77],[1.667,74,.7],[3.333,71]],
     [[.667,84,.8],[2.333,79,.85]],[[.333,82],[1.667,79,.7],[3.333,76]],
     [[.667,80,.8],[2.333,77,.85]],[[.333,81],[1.667,79,.7],[3.333,76]],
     [[.667,79,.8],[2.333,75,.85]],[[.333,79],[1.667,75,.7],[3.333,72]],
     [[.667,76,.8],[2.333,73,.85]],[[.333,72],[1.667,68,.7],[3.333,67]]],
    { chord:'rhodes', lead:'glass', bass:'subtle_sub' },
    { chords:[[0,2.4,.37],[3.333,.55,.24]],
      bass:[[0,0,1.2,.64],[1.667,7,.65,.46],[2.667,12,.75,.48]],
      noteLength:.65, drums:[['kick',[0,2.667],.27],['snare',[2],.21],['shaker',[.333,1,1.667,2.333,3,3.667],.14]],
      fill:[[3.333,'brush',.16],[3.667,'tom',.19]] });

  piece('slots_sunrise', 'Sunrise Reels', 138, 'slots',
    'G-major sunrise synth-disco: bright FM bells, chiptune chords and buoyant octave bass with a minor bridge.',
    [[43,[59,62,66,69]],[40,[55,59,62,66]],[36,[55,59,62,64]],[38,[54,60,64,69]],
     [43,[59,62,64,69]],[47,[57,62,66,69]],[45,[55,60,64,67]],[38,[54,60,64,67]],
     [39,[55,58,62,65]],[34,[53,58,62,65]],[41,[56,60,63,67]],[38,[54,60,63,66]],
     [43,[59,62,66,69]],[36,[55,59,62,64]],[45,[55,60,64,67]],[38,[54,60,64,69]]],
    [[[0,79],[.75,81],[1.5,83],[2.25,86],[3,83],[3.5,81]],
     [[.25,78],[1,79],[1.75,83],[2.5,86],[3.25,83]],
     [[0,76],[.75,79],[1.5,83],[2.25,84],[3,83],[3.5,79]],
     [[.25,81],[1,78],[1.75,76],[2.5,74],[3.25,72]],
     [[0,79],[.75,83],[1.5,86],[2.25,88],[3,86],[3.5,83]],
     [[.25,81],[1,86],[1.75,90],[2.5,86],[3.25,83]],
     [[0,84],[.75,88],[1.5,91],[2.25,88],[3,84],[3.5,79]],
     [[.25,81],[1,79],[1.75,78],[2.5,76],[3.25,72]],
     [[0,82],[.75,79],[1.5,77],[2.25,74],[3,70],[3.5,74]],
     [[.25,77],[1,74],[1.75,70],[2.5,65],[3.25,70]],
     [[0,79],[.75,80],[1.5,84],[2.25,87],[3,84],[3.5,80]],
     [[.25,78],[1,75],[1.75,72],[2.5,69],[3.25,66]],
     [[0,79],[.75,86],[1.5,91],[2.25,90],[3,86],[3.5,83]],
     [[.25,84],[1,83],[1.75,79],[2.5,76],[3.25,74]],
     [[0,79],[.75,84],[1.5,88],[2.25,84],[3,79],[3.5,76]],
     [[.25,78],[1,81],[1.75,84],[2.5,81],[3.25,74]]],
    { chord:'chip_comp', lead:'fm_bell', bass:'disco' },
    { chords:[[.5,.5,.38],[1.5,.42,.32],[2.5,.5,.35],[3.5,.3,.28]],
      bass:[[0,0,.36,.7],[.5,12,.26,.54],[1,0,.35,.64],[1.75,7,.24,.52],[2.5,12,.32,.58],[3.25,'approach',.33,.5]],
      noteLength:.3, drums:[['kick',[0,1,2,3],.33],['clap',[1,3],.25],['openhat',[.5,1.5,2.5,3.5],.15],['tick',[.25,1.25,2.25,3.25],.13]],
      fill:[[3.25,'snare',.22],[3.75,'tom',.24]] });

  if (lateMusic?.version === 1) for (const d of lateMusic.pieces) {
    piece(d.id,d.name,d.bpm,d.genre,d.description,d.harmony,d.hook,d.palette,d.groove,58);
  }

  // Recording and CC-BY-4.0 verified against the composer's official catalog.
  // The bundled asset digest identifies the actual recording, not a synth cover.
  const licensed = {
    id: 'deadly_roulette', name: 'Deadly Roulette', src: 'deadly-roulette.mp3',
    verified: true, bpm: 104, bars: 16, genre: 'roulette', unlockMusicLevel: 2,
    isrc: 'USUAN1600033', sha256: 'ef6aae97cd50a21b36e2a3694619ae2263c5630e40c68d3a43490425ccd2bf11', integrity: 'sha256-72qul81Qohs24qNpRhmuImPFYw5Axo06Q0kEJczSvxE=', onlineRecording: true,
    duration: 159.294719, bytes: 5099663,
    composer: 'Kevin MacLeod', attribution: 'Kevin MacLeod (incompetech.com)',
    license: 'CC BY 4.0', licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
    sourceUrl: 'https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1600033', fallback: 'roulette_noir',
    modification: 'Boss arrangements pitch the recording down and add an original tension score.'
  };
  // These four original scores remain intact for earlier levels and safe old-ID fallbacks.
  const retiredAt36 = new Set(['casino_rooftop', 'poker_rain', 'poker_smoke', 'baccarat_moon']);
  tracks.forEach(track => { if (retiredAt36.has(track.id)) track.retirePlayerLevel = 36; });
  const licensedTracks = [licensed, {
    id: 'george_street_shuffle', name: 'George Street Shuffle', src: 'george-street-shuffle.mp3',
    verified: true, bpm: 153, bars: 16, genre: 'jazz', unlockMusicLevel: 2, unlockPlayerLevel: 36,
    isrc: 'USUAN1300035', sha256: '15ee9995e01ffe91678db6ba072ec13cf0bf258f17c01677c5367009932b9c07', integrity: 'sha256-Fe6ZleAf/pFnjba6By7BPPC/JY8XwBZ3xTZwCZMrnAc=', onlineRecording: true,
    duration: 268.303675, bytes: 10734389,
    composer: 'Kevin MacLeod', attribution: 'Kevin MacLeod (incompetech.com)',
    license: 'CC BY 4.0', licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
    sourceUrl: 'https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1300035', fallback: 'casino_neon',
    modification: 'Boss and Last Chance arrangements process playback and add original game backing.'
  }, {
    id: 'mining_by_moonlight', name: 'Mining by Moonlight', src: 'mining-by-moonlight.mp3',
    verified: true, bpm: 160, bars: 16, genre: 'jazz', unlockMusicLevel: 2, unlockPlayerLevel: 36,
    isrc: 'USUAN1200089', sha256: '683e5638ab2b3017a89d9c9a2ab7a3b516956f9dc5651740fed3508eddd35997', integrity: 'sha256-aD5WOKsrMBeonZyaKrejtRaVb53FZRdA/tNQjt3TWZc=', onlineRecording: true,
    duration: 203.664, bytes: 8148691,
    composer: 'Kevin MacLeod', attribution: 'Kevin MacLeod (incompetech.com)',
    license: 'CC BY 4.0', licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
    sourceUrl: 'https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1200089', fallback: 'roulette_orbit',
    modification: 'Boss and Last Chance arrangements process playback and add original game backing.'
  }];
  licensedTracks.filter(track => track.verified).forEach(track => tracks.push({ ...track,
    description: 'Online recording; offline, an original arrangement plays instead. Boss and Last Chance scenes include disclosed game modifications.' }));
  // One user-supplied recording, separate from the licensed catalog. BPM is the
  // fallback score's transport grid, not a claim about the recording's tempo.
  const userRecording = {
    id: 'your_recording', name: 'Your Recording', src: 'your-recording-r156.m4a',
    verified: true, unlockMusicLevel: 2, bpm: scores.roulette_noir.bpm, fallback: 'roulette_noir',
    duration: 87.786667, bytes: 2124151,
    integrity: 'sha256-U5t6EFj7pOYU4kdHHw6JSK5yL6iW0MqCO563Yt1PiDw='
  };
  tracks.push(userRecording);
  // Hide only picker entries. Their scores and internal fallback IDs are unchanged.
  const hiddenFromPicker = new Set(['arcade_afterburn','roulette_noir','roulette_orbit','casino_neon',
    'casino_rooftop','poker_rain','poker_smoke','blackjack_double','blackjack_midnight','baccarat_moon']);
  const addedSoundtracks = additions?.version===1 ? additions.backgrounds : [];
  const catalog = [...tracks.filter(track => !hiddenFromPicker.has(track.id)), ...addedSoundtracks];
  const before36 = freeze(catalog.filter(track => !track.unlockPlayerLevel));
  const from36 = freeze(catalog.filter(track => !track.retirePlayerLevel && (track.unlockPlayerLevel || 1) <= 36));
  const from58 = freeze(catalog.filter(track => !track.retirePlayerLevel));
  const playerLevel = actual => Number.isInteger(actual) && actual >= 1 && actual <= 100 ? actual : 1;
  function tracksForPlayerLevel(actual) { const level=playerLevel(actual);return level>=58?from58:level>=36?from36:before36; }
  return freeze({ version: 1, scenes: ['table', 'boss', 'final_boss'], tracks, scores, licensed,
    licensedTracks, userRecording, addedSoundtracks, tracksForPlayerLevel });
});
