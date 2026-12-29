/* Poker Table audio: original scores plus bounded, verified local-only recordings.
 * Original synthesis never touches engine RNG or saves. Local recordings decode lazily.
 * Call unlock() directly inside a trusted pointer/key event (not after an await).
 * chip/mult pitch is a scoring-step index: its pentatonic rise deliberately plateaus.
 */
(function (root) {
  'use strict';
  if (root.BOAudio) return;
  const gameSpeed=()=>{const x=root.BOGameSpeedPresentation?.multiplier?.();return x===5||x===1.5||x===1.6?x:1;};
  let musicGameSpeed=1;

  const LEGACY_TRACKS = Object.freeze([Object.freeze({
    id: 'poker_lounge', name: 'Midnight Felt', bpm: 92, bars: 16,
    description: 'Original relaxed poker-lounge instrumental.'
  }), Object.freeze({
    id: 'casino_lounge', name: 'Velvet Casino', bpm: 112, bars: 16,
    description: 'Original upbeat casino lounge: warm electric piano, a bright jazz hook and plucked bass.'
  }), Object.freeze({id:'starlight_felt',name:'Starlight Felt',bpm:84,bars:16,unlockLevel:27,description:'Original spacious E-minor bell waltz-feel over a four-beat brush pulse.'}), Object.freeze({id:'copper_groove',name:'Copper Groove',bpm:124,bars:16,unlockLevel:27,description:'Original B-flat major syncopated electric-piano and walking-bass groove.'})]);
  const MUSIC_DATA = root.BOMusicData && root.BOMusicData.version === 1 ? root.BOMusicData : null;
  const AUDIO_ADDITIONS = root.BOAudioAdditions?.version===1 ? root.BOAudioAdditions : null;
  const ADDED_TRACKS = MUSIC_DATA?.addedSoundtracks || [];
  /* Boss music: one verified MP3 that replaces the selected track only while a boss
     scene plays at player level 50 or above. It is not a picker entry, so the user's
     own selection is untouched; the level only rises, so this never flips back. */
  const BOSS_MUSIC = AUDIO_ADDITIONS?.boss?.[0] || null;
  const BOSS_MUSIC_ID = BOSS_MUSIC ? BOSS_MUSIC.id : null;
  const BOSS_MUSIC_LEVEL = 50;
  const ADDED_IDS = new Set([...ADDED_TRACKS, ...(BOSS_MUSIC ? [BOSS_MUSIC] : [])].map(track=>track.id));
  const TRACKS = MUSIC_DATA ? MUSIC_DATA.tracks : LEGACY_TRACKS;
  // Original 8-bar lead phrases, bass roots and pulse grids. These are
  // synthesized into the existing bounded WebAudio transport, not recordings.
  const CHIP_SONGS=[
    ['pixel_parade','Pixel Parade',136,60,[0,4,7,9,7,-1,4,2],[0,5,7,0,9,5,7,0],[0,1.5,2,3.5],'square'],
    ['chip_circuit','Chip Circuit',152,57,[0,3,-1,6,7,10,7,6],[0,0,3,7,0,10,5,7],[0,.75,2,2.75,3.5],'square'],
    ['neon_cassette','Neon Cassette',102,61,[7,11,14,-1,9,7,4,-1],[0,4,9,5,0,4,7,0],[0,1,2.5,3.5],'triangle'],
    ['pocket_comet','Pocket Comet',122,65,[12,-1,7,4,9,-1,2,0],[0,7,5,0,2,9,5,7],[0,1.5,3],'square'],
    ['bit_bazaar','Bit Bazaar',116,62,[0,1,4,7,-1,8,7,4],[0,1,5,7,0,8,1,0],[0,.75,1.5,2.5,3.25],'sawtooth']
  ];
  const CHIP_TRACKS=Object.freeze(CHIP_SONGS.map(([id,name,bpm])=>Object.freeze({id,name,bpm,bars:8,genre:'Music Joker chiptune'})));
  const CHIP_IDS=new Set(CHIP_TRACKS.map(t=>t.id));
  const TRACK_METADATA = [...TRACKS,...ADDED_TRACKS,...CHIP_TRACKS,...(BOSS_MUSIC?[BOSS_MUSIC]:[])];
  const SCENE_RECORDINGS = MUSIC_DATA && Array.isArray(MUSIC_DATA.sceneRecordings) ? MUSIC_DATA.sceneRecordings : [];
  const RECORDING_TRACKS = MUSIC_DATA ? [...(MUSIC_DATA.licensedTracks || [MUSIC_DATA.licensed]), MUSIC_DATA.userRecording, ...SCENE_RECORDINGS].filter(track => track && track.verified) : [];
  const RECORDING_BY_ID = new Map([...RECORDING_TRACKS,...ADDED_TRACKS,...(BOSS_MUSIC?[BOSS_MUSIC]:[])].map(track => [track.id, track]));
  const recordingFor = id => RECORDING_BY_ID.get(id);
  const actualPlayerLevel = value => Number.isInteger(value) && value >= 1 && value <= 100 ? value : 1;
  const tracksForPlayerLevel = actual => MUSIC_DATA && MUSIC_DATA.tracksForPlayerLevel ?
    MUSIC_DATA.tracksForPlayerLevel(actual) : TRACKS;
  const SCENES = Object.freeze(['table', 'boss', 'final_boss', 'last_chance', 'frenzy', 'blackjack', 'baccarat', 'high-low', 'poker', 'celestial_pack', 'arcana_pack', 'spectral_pack', 'bug_pack', 'standard_pack']);
  const sceneId = value => SCENES.includes(value) ? value : 'table';
  const chillTableScene = value => value === 'baccarat' || value === 'high-low' || value === 'poker';
  const CHILL_TABLE_TRACKS = Object.freeze({
    baccarat: Object.freeze({ id: 'baccarat_moon', name: 'Moonlit Baccarat' }),
    'high-low': Object.freeze({ id: 'high_low_ambient', name: 'Stillwater Predictions' }),
    poker: Object.freeze({ id: 'poker_quiet_reels', name: 'Quiet Reels' })
  });
  const RECORDED_PACK_SCENES = Object.freeze(['celestial_pack', 'arcana_pack', 'spectral_pack', 'bug_pack']);
  const PACK_SCENES = Object.freeze([...RECORDED_PACK_SCENES, 'standard_pack']);
  const SCENE_RECORDING_SCENES = Object.freeze(['frenzy', ...RECORDED_PACK_SCENES]);
  const PACK_EMPHASIS = Object.freeze({normal: Object.freeze({playbackRate: 1, gain: 0.36, highShelfDb: 0}), mega: Object.freeze({playbackRate: 1.10, gain: 0.46, highShelfDb: 6})});
  const SAD_TRACK_ID = 'fading_light';
  const SAD_SCENES = Object.freeze(['table', 'boss', 'final_boss', 'last_chance']);
  const recordingScene = value => value !== 'blackjack' && !chillTableScene(value) && value !== 'standard_pack';
  const recordingIdFor = value => value === 'frenzy' ? 'frenzy_recording' : RECORDED_PACK_SCENES.includes(value) ? value : prefs.track;
  const BLACKJACK_ID = 'blackjack_playlist', BLACKJACK_NAME = 'Original Blackjack Playlist — After Hours';
  const DEFAULTS = Object.freeze({ sound: true, music: true, sfxVolume: 0.62,
    musicVolume: 0.44, muted: false, track: 'poker_lounge', bossDrama: false, playerLevel: 1 });
  /* Runtime-only depth attenuation for the Ocean dive; never stored in prefs. */
  let musicDepthScale = 1;
  // A runtime arrangement, not a selectable track or a saved unlock.
  const ABANDONED_CASINO = Object.freeze({id:'abandoned_casino', name:'Abandoned Casino', seconds:48, rate:16000});
  const BPM = 92, BEAT = 60 / BPM, LOOP_BEATS = 64;
  const LOOKAHEAD = 0.15, TICK_MS = 50, FX_LIMIT = 16, MUSIC_LIMIT = 36;
  const PENTATONIC = [0, 2, 4, 7, 9, 12, 14];
  const GAME_AUDIO = root.BOGameAudioData;
  const EDITION_SFX = ['edition_foil', 'edition_holo', 'edition_poly', 'negative'];
  const SFX_NAMES = new Set([...EDITION_SFX, 'select', 'deselect', 'deal', 'discard', 'play', 'chip',
    'mult', 'xmult', 'joker', 'coin', 'purchase', 'perk', 'pack', 'win', 'lose', 'error', 'click', 'xp', 'money_gain', 'money_loss',
    'poker_select', 'poker_unselect', 'poker_level_up', 'crit', 'super_crit', 'interest_critical', 'interest_super_critical', 'interest_oceanic', 'interest_decay', 'slots_lock_left', 'slots_lock_middle', 'slots_lock_right',
    'faucet_tick', 'faucet_ready', 'material_stone', 'material_gem', 'negative', 'pet_quirk', ...Object.keys(GAME_AUDIO?.sounds || {})]);
  const COALESCE = { deal: 0.018, chip: 0.027, mult: 0.035, xmult: 0.075,
    joker: 0.05, win: 0.25, lose: 0.25, pack: 0.12, purchase: 0.08, perk: 0.06, xp: 0.4, money_gain: 0.1, money_loss: 0.1,
    poker_select: 0.045, poker_unselect: 0.045, poker_level_up: 0.55, crit: 0.12, super_crit: 0.22, interest_critical: 0.16, interest_super_critical: 0.24, interest_oceanic: 0.18,
    slots_lock_left: 0.028, slots_lock_middle: 0.028, slots_lock_right: 0.028, negative: 0.5, pet_quirk: 0.28 };
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const number = (n, fallback) => {
    try { const v = Number(n); return Number.isFinite(v) ? v : fallback; }
    catch (_) { return fallback; }
  };
  const unit = (n, fallback) => clamp(number(n, fallback), 0, 1);
  const hz = midi => 440 * Math.pow(2, (midi - 69) / 12);
  function xpSemitones(options) {
    // Omitted amount is the exact legacy C–E–A chime. Explicit false awards
    // are silent; never coerce strings/objects or derive XP from a save/total.
    if (!options || !Object.prototype.hasOwnProperty.call(options, 'amount')) return 0;
    const amount = options.amount;
    if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0) return null;
    const logarithm = Math.log1p(amount) / Math.LN10;
    // Strictly rising, gently compressed to less than one octave, even at MAX_VALUE.
    return 12 * logarithm / (3 + logarithm);
  }
  const audioConstructor = () => root.AudioContext || root.webkitAudioContext;
  const hidden = () => !!(root.document && root.document.hidden);

  // A private seeded generator: synthesis must never consume the game's random stream.
  function random(seed) {
    let state = seed >>> 0;
    return function () {
      state ^= state << 13; state ^= state >>> 17; state ^= state << 5;
      return (state >>> 0) / 4294967296;
    };
  }
  function disconnect(node) { try { node.disconnect(); } catch (_) {} }
  function stop(source, at) { try { source.stop(at); } catch (_) {} }
  function ramp(param, value, now, seconds) {
    value = unit(value, 0);
    try {
      if (typeof param.cancelAndHoldAtTime === 'function') param.cancelAndHoldAtTime(now);
      else { const held = param.value; param.cancelScheduledValues(now); param.setValueAtTime(held, now); }
      param.linearRampToValueAtTime(value, now + seconds);
    } catch (_) { try { param.value = value; } catch (_) {} }
  }
  function noiseBuffer(ctx) {
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 1.13), ctx.sampleRate);
    const data = buffer.getChannelData(0), rng = random(0x5f3759df);
    for (let i = 0; i < data.length; i++) data[i] = rng() * 2 - 1;
    return buffer;
  }
  function roomImpulse(ctx, seconds, seed) {
    const length = Math.ceil(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(2, length, ctx.sampleRate), rng = random(seed);
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch); let colour = 0;
      for (let i = 0; i < length; i++) {
        colour = colour * 0.63 + (rng() * 2 - 1) * 0.37;
        const t = i / ctx.sampleRate;
        data[i] = colour * Math.exp(-6.6 * t / seconds) * Math.min(1, t / 0.009);
      }
      for (const [time, level] of [[0.019, 0.3], [0.037, 0.19], [0.061, 0.11]]) {
        const i = Math.floor((time + ch * 0.003) * ctx.sampleRate);
        if (i < length) data[i] += level;
      }
    }
    return buffer;
  }

  // Pure graph factory shared by realtime playback and independent offline previews.
  // Original 12 slow bars at a 60 BPM feel. Ringing felt-piano strings and
  // reflections decay into the empty room; there is no percussion or pulse.
  // The drone uses whole cycles per loop, and the room-air seam tapers to it.
  function abandonedCasinoBuffer(ctx) {
    const {seconds, rate}=ABANDONED_CASINO, size=seconds*rate;
    const buffer=ctx.createBuffer(1,size,rate), pcm=buffer.getChannelData(0), rng=random(0x51525f31);
    const tau=2*Math.PI, phase=hz=>tau*Math.round(hz*seconds)/size;
    const drone=phase(73.416), fifth=phase(110)-drone, pipe=phase(146.82)-drone;
    const d=Math.sin(drone),dc=Math.cos(drone),f=Math.sin(fifth),fc=Math.cos(fifth),v=Math.sin(pipe),vc=Math.cos(pipe);
    let x=0,xd=1,y=0,yd=1,z=0,zd=1,air=0,dcAir=0;
    for(let i=0;i<size;i++){
      air+=.059*(2*rng()-1-air);dcAir+=.018*(air-dcAir);
      const rim=Math.min(1,i/(.8*rate),(size-i)/(.8*rate));
      const drift=.85+.15*Math.cos(tau*i/size);
      const vent=Math.max(0,1-Math.abs(i/rate-43.9)/1.8)**2;
      pcm[i]=.019*x*drift+.005*(x*yd+xd*y)+(.0024+.004*vent)*(x*zd+xd*z)+(.013+.006*vent)*(air-dcAir)*rim;
      [x,xd]=[x*dc+xd*d,xd*dc-x*d];[y,yd]=[y*fc+yd*f,yd*fc-y*f];[z,zd]=[z*vc+zd*v,zd*vc-z*v];
    }
    function key(at,midi,length,level,box=false) {
      const first=Math.round(at*rate), count=Math.round(length*rate), attack=(box?.030:.021)*rate;
      const harmonics=box?[[1,.68,1.8],[2.011,.26,3],[3.02,.08,4.8]]:[[1,.56,1.2],[1.0028,.44,1.43],[2.003,.24,2.1],[3.014,.08,3.8],[4.028,.027,6]];
      const echoes=[.19,.47,.86,1.23].map(t=>Math.round(t*rate));
      for(const [ratio,mix,decay] of harmonics){
        const step=tau*hz(midi)*ratio/rate,a=Math.sin(step),b=Math.cos(step),loss=Math.exp(-decay/rate);
        let u=0,c=1,gain=level*mix;
        for(let i=0;i<count;i++){
          const paint=u*gain*Math.min(1,i/attack,(count-i)/(.52*rate)), sample=first+i;
          pcm[sample]+=paint;
          pcm[sample+echoes[0]]+=paint*.16;pcm[sample+echoes[1]]+=paint*.085;
          pcm[sample+echoes[2]]+=paint*.045;pcm[sample+echoes[3]]+=paint*.025;
          [u,c]=[u*b+c*a,c*b-u*a];gain*=loss;
        }
      }
    }
    // D–A–F, slowly returning to D. Two soft high reflections at 24 s are
    // a distant cabinet, not an alarm. The last eight seconds are room only.
    for(const cue of [[2.98,62,3.6,.074],[7.94,57,3.7,.059],[12.15,65,3.3,.064],
      [19.08,64,3.75,.058],[24.06,81,1.42,.013,true],[24.62,77,1.9,.011,true],
      [28.07,50,4,.058],[32.10,57,3.5,.052],[37.94,62,4.1,.063]])key(...cue);
    return buffer;
  }
  function abandonedCasinoVoice(target,buffer,at,offset,endAt) {
    const v=voice(target,'music',at,0,0), source=target.ctx.createBufferSource();
    v.abandonedCasino=true;source.buffer=buffer;source.loop=true;source.loopEnd=buffer.duration;
    v.output.gain.setValueAtTime(0,at);v.output.gain.linearRampToValueAtTime(1,at+.24);
    source.connect(v.output);v.source(source,at,endAt,offset);
    return v;
  }
  function makeGraph(ctx, prefs, offline) {
    const graph = { ctx, offline: !!offline, nodes: [], fx: new Set(), music: new Set(),
      fxAll: new Set(), musicAll: new Set(), noise: noiseBuffer(ctx), noiseOffset: 0, disposed: false };
    const own = node => { graph.nodes.push(node); return node; };
    graph.fxBus = own(ctx.createGain()); graph.musicBus = own(ctx.createGain());
    graph.master = own(ctx.createGain());
    graph.fxBus.gain.value = prefs.sound && !prefs.muted ? prefs.sfxVolume : 0;
    graph.musicBus.gain.value = prefs.music && !prefs.muted ? prefs.musicVolume * musicDepthScale : 0;
    graph.master.gain.value = 0.9;
    const highpass = own(ctx.createBiquadFilter());
    highpass.type = 'highpass'; highpass.frequency.value = 28; highpass.Q.value = 0.5;
    const compressor = own(ctx.createDynamicsCompressor());
    compressor.threshold.value = -13; compressor.knee.value = 18; compressor.ratio.value = 3;
    compressor.attack.value = 0.006; compressor.release.value = 0.19;
    const limiter = own(ctx.createWaveShaper()), curve = new Float32Array(2049);
    for (let i = 0; i < curve.length; i++) curve[i] = 0.89 * Math.tanh((i / 1024 - 1) * 1.14);
    limiter.curve = curve; limiter.oversample = '2x';
    graph.fxBus.connect(highpass); graph.musicBus.connect(highpass);
    highpass.connect(compressor); compressor.connect(limiter);
    limiter.connect(graph.master); graph.master.connect(ctx.destination);
    function room(seconds, seed, destination, level) {
      const input = own(ctx.createGain()), verb = own(ctx.createConvolver());
      const lowpass = own(ctx.createBiquadFilter()), wet = own(ctx.createGain());
      verb.buffer = roomImpulse(ctx, seconds, seed);
      lowpass.type = 'lowpass'; lowpass.frequency.value = 3200; lowpass.Q.value = 0.5;
      wet.gain.value = level;
      input.connect(verb); verb.connect(lowpass); lowpass.connect(wet); wet.connect(destination);
      // Entry into an original-only table flushes old music (including licensed
      // backing sent to this room). Reuse its bus/input/impulse; never touch SFX.
      if (destination === graph.musicBus) {
        let currentVerb = verb, currentFilter = lowpass;
        graph.resetMusicRoom = () => {
          const nextVerb = ctx.createConvolver(), nextFilter = ctx.createBiquadFilter();
          nextVerb.buffer = currentVerb.buffer;
          nextFilter.type = 'lowpass'; nextFilter.frequency.value = 3200; nextFilter.Q.value = 0.5;
          disconnect(input); disconnect(currentVerb); disconnect(currentFilter);
          graph.nodes[graph.nodes.indexOf(currentVerb)] = nextVerb;
          graph.nodes[graph.nodes.indexOf(currentFilter)] = nextFilter;
          input.connect(nextVerb); nextVerb.connect(nextFilter); nextFilter.connect(wet);
          currentVerb = nextVerb; currentFilter = nextFilter;
        };
      }
      return input;
    }
    graph.fxRoom = room(0.31, 0x12d04ad, graph.fxBus, 0.17);
    graph.musicRoom = room(0.94, 0x484f5553, graph.musicBus, 0.26);
    const real = new Float32Array([0, 0, 0, 0, 0, 0]);
    graph.pianoWave = ctx.createPeriodicWave(real, new Float32Array([0, 1, 0.23, 0.085, 0.025, 0.012]));
    return graph;
  }

  function voice(graph, kind, at, pan, wet) {
    const ctx = graph.ctx, registry = kind === 'fx' ? graph.fx : graph.music;
    const all = kind === 'fx' ? graph.fxAll : graph.musicAll;
    const limit = kind === 'fx' ? FX_LIMIT : MUSIC_LIMIT;
    if (!graph.offline && registry.size >= limit) registry.values().next().value.cancel(false);
    // Include fading voices in a separate hard bound, even if the context gets suspended.
    if (!graph.offline && all.size >= limit + 4) all.values().next().value.cancel(true);
    const output = ctx.createGain(), nodes = [output], sources = [];
    output.gain.value = 1;
    let destination = output, liveSources = 0, cleaned = false, cancelled = false;
    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner(); panner.pan.value = clamp(pan || 0, -0.7, 0.7);
      output.connect(panner); destination = panner; nodes.push(panner);
    }
    destination.connect(kind === 'fx' ? graph.fxBus : graph.musicBus);
    if (wet > 0) {
      const send = ctx.createGain(); send.gain.value = unit(wet, 0);
      destination.connect(send); send.connect(kind === 'fx' ? graph.fxRoom : graph.musicRoom);
      nodes.push(send);
    }
    function cleanup() {
      if (cleaned) return;
      cleaned = true; registry.delete(v); all.delete(v);
      for (const source of sources) source.onended = null;
      for (const node of nodes) disconnect(node);
      sources.length = 0; nodes.length = 0;
    }
    const v = {
      at, output,
      own(node) { nodes.push(node); return node; },
      source(source, startAt, endAt, offset) {
        sources.push(source); nodes.push(source); liveSources++;
        source.onended = () => { if (--liveSources === 0) cleanup(); };
        try {
          if (offset === undefined) source.start(startAt); else source.start(startAt, offset);
          if (endAt !== undefined) source.stop(endAt);
        }
        catch (_) { if (--liveSources === 0) cleanup(); }
      },
      cancel(immediate, release = 0.018) {
        if (cleaned || (cancelled && !immediate)) return;
        cancelled = true; registry.delete(v);
        const now = ctx.currentTime;
        if (!immediate) ramp(output.gain, 0, now, release);
        for (const source of sources) stop(source, now + (immediate ? 0 : release + 0.004));
        if (immediate) cleanup();
      }
    };
    registry.add(v); all.add(v);
    return v;
  }
  function envelope(ctx, v, at, duration, level, attack, sustain, tail) {
    const gain = v.own(ctx.createGain()), param = gain.gain;
    const end = at + duration, a = Math.min(attack || 0.006, duration * 0.22);
    level = unit(level, 0);
    param.setValueAtTime(0, at);
    param.linearRampToValueAtTime(level, at + a);
    if (sustain !== undefined) {
      param.exponentialRampToValueAtTime(Math.max(0.00001, level * sustain), at + Math.min(duration * 0.4, 0.18));
    }
    if (tail !== undefined && duration > 0.28) {
      param.exponentialRampToValueAtTime(Math.max(0.00001, level * tail), end - 0.12);
      param.exponentialRampToValueAtTime(0.00001, end - 0.008);
    } else param.exponentialRampToValueAtTime(0.00001, Math.max(at + a + 0.001, end - 0.012));
    param.linearRampToValueAtTime(0, end);
    gain.connect(v.output);
    return gain;
  }
  function tone(graph, v, at, midi, length, level, shape, cutoff, attack, sustain) {
    length/=gameSpeed();if(attack)attack/=gameSpeed();
    const ctx = graph.ctx, osc = ctx.createOscillator();
    osc.frequency.setValueAtTime(hz(midi), at);
    if (shape === 'piano') osc.setPeriodicWave(graph.pianoWave);
    else osc.type = shape || 'sine';
    const gain = envelope(ctx, v, at, length, level, attack, sustain, shape === 'piano' ? 0.08 : undefined);
    if (cutoff) {
      const filter = v.own(ctx.createBiquadFilter());
      filter.type = 'lowpass'; filter.Q.value = 0.55;
      filter.frequency.setValueAtTime(cutoff, at);
      filter.frequency.exponentialRampToValueAtTime(Math.max(320, cutoff * 0.38), at + length);
      osc.connect(filter); filter.connect(gain);
    } else osc.connect(gain);
    v.source(osc, at, at + length + 0.012);
    return osc;
  }
  function noise(graph, v, at, duration, level, centre, q, highpass) {
    duration/=gameSpeed();
    const ctx = graph.ctx, source = ctx.createBufferSource(), filter = v.own(ctx.createBiquadFilter());
    source.buffer = graph.noise; source.loop = true;
    filter.type = highpass ? 'highpass' : 'bandpass';
    filter.frequency.value = centre; filter.Q.value = q || 0.65;
    const lowpass = v.own(ctx.createBiquadFilter());
    lowpass.type = 'lowpass'; lowpass.frequency.value = highpass ? 9500 : 4200; lowpass.Q.value = 0.5;
    source.connect(filter); filter.connect(lowpass);
    lowpass.connect(envelope(ctx, v, at, duration, level, Math.min(0.009, duration * 0.15)));
    graph.noiseOffset = (graph.noiseOffset + 0.137) % 0.8;
    // Offsets keep successive brushes/paper sounds from being identical samples.
    v.source(source, at, at + duration + 0.01, graph.noiseOffset);
  }
  function mallet(graph, v, at, midi, level, duration) {
    tone(graph, v, at, midi, duration, level, 'sine', 2800, 0.005, 0.36);
    tone(graph, v, at, midi + 12.02, duration * 0.45, level * 0.16, 'sine', 3600, 0.003);
  }
  function piano(graph, v, at, notes, velocity, length) {
    for (let i = 0; i < notes.length; i++) {
      const t = at + i * 0.007;
      tone(graph, v, t, notes[i], length, 0.42 * velocity, 'piano', 2900, 0.008, 0.48);
      tone(graph, v, t, notes[i] + 19.01, Math.min(length, 0.27), 0.022 * velocity, 'sine', 2800, 0.005);
    }
  }
  function bass(graph, v, at, midi, velocity, length) {
    const main = tone(graph, v, at, midi, length, 0.36 * velocity, 'triangle', 780, 0.007, 0.4);
    main.detune.setValueAtTime(9, at); main.detune.exponentialRampToValueAtTime(0.1, at + 0.07);
    tone(graph, v, at, midi, length * 0.96, 0.28 * velocity, 'sine', 0, 0.009, 0.5);
    noise(graph, v, at, 0.035, 0.018 * velocity, 800, 0.5, false);
  }
  function drum(graph, v, at, kind, velocity) {
    if (kind === 'hat') noise(graph, v, at, 0.075, 0.108 * velocity, 5100, 0.5, true);
    else if (kind === 'brush') noise(graph, v, at, 0.15, 0.102 * velocity, 2700, 0.55, false);
    else if (kind === 'stick') {
      tone(graph, v, at, 83, 0.055, 0.132 * velocity, 'sine', 1900, 0.003);
      tone(graph, v, at, 72.3, 0.04, 0.037 * velocity, 'triangle', 1400, 0.002);
      noise(graph, v, at, 0.038, 0.06 * velocity, 1400, 0.9, false);
    } else {
      const osc = tone(graph, v, at, 35, 0.19, 0.288 * velocity, 'sine', 0, 0.006);
      osc.frequency.setValueAtTime(72, at); osc.frequency.exponentialRampToValueAtTime(43, at + 0.12);
    }
  }

  // Original sixteen-bar composition. Rootless 7/9/13 voicings leave space for bass.
  const HARMONY = [
    [38, [53, 60, 64, 69]], [43, [53, 59, 64, 69]],
    [36, [52, 59, 62, 67]], [33, [55, 61, 64, 70]],
    [38, [53, 57, 60, 64]], [31, [53, 58, 62, 69]],
    [36, [52, 58, 62, 69]], [41, [52, 57, 60, 67]],
    [35, [53, 57, 62, 65]], [40, [50, 56, 59, 65]],
    [33, [55, 60, 64, 71]], [33, [55, 61, 64, 69]],
    [38, [53, 60, 64, 69]], [43, [53, 59, 64, 69]],
    [36, [52, 57, 62, 67]], [33, [55, 61, 64, 70]]
  ];
  const MELODY = [
    [[0.58, 69], [2, 72], [2.58, 69]], [[1.58, 71], [2.58, 69], [3.58, 67]],
    [[0.58, 64], [2, 67], [3.58, 69]], [[1.58, 70], [2.58, 69], [3, 67]],
    [[0.58, 65], [1.58, 64], [3, 62]], [[1, 65], [2.58, 69], [3.58, 67]],
    [[0.58, 64], [2, 67], [3.58, 69]], [[1.58, 72], [2.58, 69]],
    [[1.58, 65], [2.58, 69], [3.58, 71]], [[0.58, 68], [2, 64], [3.58, 65]],
    [[1, 64], [2.58, 67], [3.58, 71]], [[0.58, 69], [1.58, 67], [3, 64]],
    [[1.58, 65], [2.58, 69], [3.58, 72]], [[0.58, 71], [2, 69], [3.58, 67]],
    [[1.58, 64], [2.58, 62], [3.58, 64]], [[1.58, 67], [2.58, 65], [3.58, 61]]
  ];
  function buildScore() {
    const score = [];
    const add = (bar, beat, type, data) => score.push({ beat: bar * 4 + beat, type, bar, ...data });
    for (let bar = 0; bar < 16; bar++) {
      const [rootNote, notes] = HARMONY[bar], next = HARMONY[(bar + 1) % 16][0];
      add(bar, 0, 'chord', { notes, velocity: bar % 4 === 0 ? 0.55 : 0.49, length: 2.45 });
      add(bar, bar % 2 ? 2.58 : 2.75, 'chord', { notes, velocity: 0.34, length: 1.16 });
      add(bar, 0.01, 'bass', { note: rootNote, velocity: 0.82, length: 0.88 });
      add(bar, 1.58, 'bass', { note: rootNote + 7, velocity: 0.57, length: 0.46 });
      add(bar, 2.02, 'bass', { note: rootNote + (bar % 4 === 2 ? 12 : 0), velocity: 0.68, length: 0.75 });
      let approach = next - 1;
      while (approach < 31) approach += 12;
      add(bar, 3.58, 'bass', { note: approach, velocity: 0.48, length: 0.29 });
      for (let beat = 0; beat < 4; beat++) {
        add(bar, beat, 'hat', { velocity: beat % 2 ? 0.35 : 0.43 });
        add(bar, beat + 0.58, 'hat', { velocity: 0.24 + (bar % 3) * 0.025 });
      }
      add(bar, 1.015, 'stick', { velocity: 0.51 });
      add(bar, 3.015, 'stick', { velocity: bar % 4 === 3 ? 0.42 : 0.57 });
      add(bar, 1.58, 'brush', { velocity: 0.23 });
      add(bar, 0, 'kick', { velocity: 0.43 });
      if (bar % 2 === 0) add(bar, 2.58, 'kick', { velocity: 0.29 });
      MELODY[bar].forEach(([beat, note], i) => add(bar, beat + 0.018, 'melody', {
        note, velocity: i === 0 ? 0.65 : 0.54, length: i === 2 ? 0.7 : 0.92
      }));
    }
    return score.sort((a, b) => a.beat - b.beat);
  }
  const SCORE = buildScore();
  function musicEvent(graph, event, at, cycle) {
    // The second pass leaves an occasional melodic rest and slightly changes comping weight.
    if (event.type === 'melody' && cycle % 2 && event.bar % 4 === 1 && event.note === 69) return;
    const pan = event.type === 'chord' ? -0.19 : event.type === 'melody' ? 0.22 : event.type === 'hat' ? 0.29 : -0.025;
    const wet = event.type === 'chord' ? 0.32 : event.type === 'melody' ? 0.38 : event.type === 'stick' ? 0.1 : 0;
    const v = voice(graph, 'music', at, pan, wet);
    if (event.type === 'chord') {
      piano(graph, v, at, event.notes, event.velocity * (cycle % 2 ? 0.96 : 1), event.length * BEAT);
    } else if (event.type === 'bass') {
      bass(graph, v, at, event.note, event.velocity, event.length * BEAT);
    } else if (event.type === 'melody') {
      mallet(graph, v, at, event.note, 0.29 * event.velocity, event.length * BEAT + 0.22);
    } else drum(graph, v, at, event.type, event.velocity);
  }

  // A separate, original F-major composition, not a renamed/retimed Midnight Felt.
  // Its syncopated 112-BPM EP groove has an A/B hook, a chromatic bridge and a
  // C13 turnaround into the next F6/9 downbeat. All pitches/rhythms are authored here.
  const CASINO_BEAT = 60 / 112;
  const CASINO_HARMONY = [
    [41, [57, 60, 62, 67]], [38, [53, 57, 60, 64]],
    [43, [53, 57, 58, 62]], [36, [52, 58, 62, 69]],
    [41, [57, 60, 62, 67]], [38, [53, 57, 60, 64]],
    [43, [53, 57, 58, 62]], [36, [52, 58, 62, 69]],
    [34, [53, 57, 60, 62]], [35, [53, 56, 59, 62]],
    [33, [55, 59, 60, 64]], [38, [54, 60, 64, 71]],
    [43, [53, 57, 58, 62]], [36, [52, 58, 62, 69]],
    [41, [57, 60, 62, 67]], [36, [52, 58, 62, 69]]
  ];
  const CASINO_MELODY = [
    [[0.5, 69], [1, 72], [1.75, 74], [2.5, 72], [3.5, 67]],
    [[0.5, 69], [1.5, 65], [2.25, 64], [3.25, 60]],
    [[0.5, 62], [1, 65], [1.75, 69], [2.5, 70], [3.5, 69]],
    [[0.5, 67], [1.5, 64], [2.5, 62], [3, 64], [3.5, 67]],
    [[0.5, 69], [1, 72], [1.75, 74], [2.5, 77], [3.5, 76]],
    [[0.5, 72], [1.5, 69], [2.25, 65], [3.25, 64]],
    [[0.5, 65], [1.25, 69], [2, 70], [2.75, 74]],
    [[0.5, 72], [1.5, 70], [2.5, 69], [3.5, 67]],
    [[0.5, 65], [1, 69], [1.75, 72], [2.5, 74], [3.5, 72]],
    [[0.5, 71], [1.5, 68], [2.25, 65], [3.25, 62]],
    [[0.5, 64], [1, 67], [1.75, 71], [2.5, 72], [3.5, 71]],
    [[0.5, 69], [1.5, 66], [2.5, 64], [3.25, 60]],
    [[0.5, 62], [1, 65], [1.75, 69], [2.5, 70], [3.5, 74]],
    [[0.5, 72], [1.5, 69], [2.25, 67], [3.25, 64]],
    [[0.5, 69], [1, 72], [1.75, 74], [2.5, 72], [3.5, 69]],
    [[0.5, 67], [1.25, 64], [2, 62], [2.75, 58], [3.5, 64]]
  ];
  function electricPiano(graph, v, at, notes, velocity, length) {
    for (let i = 0; i < notes.length; i++) {
      const t = at + i * 0.004, note = notes[i];
      tone(graph, v, t, note, length, 0.27 * velocity, 'sine', 2600, 0.006, 0.58);
      tone(graph, v, t, note + 12.01, length * 0.82, 0.10 * velocity, 'sine', 3200, 0.005, 0.32);
      tone(graph, v, t, note + 28.02, Math.min(length * 0.4, 0.19), 0.024 * velocity, 'sine', 3800, 0.003);
    }
  }
  function buildCasinoScore() {
    const score = [];
    const add = (bar, beat, type, data) => score.push({ beat: bar * 4 + beat, type, bar, ...data });
    for (let bar = 0; bar < CASINO_HARMONY.length; bar++) {
      const [rootNote, notes] = CASINO_HARMONY[bar], next = CASINO_HARMONY[(bar + 1) % 16][0];
      add(bar, 0, 'chord', { notes, velocity: 0.63, length: 1.22 });
      add(bar, 1.5, 'chord', { notes, velocity: 0.42, length: 0.66 });
      add(bar, 2.75, 'chord', { notes, velocity: 0.50, length: 1.18 });
      add(bar, 0.01, 'bass', { note: rootNote, velocity: 0.79, length: 0.79 });
      add(bar, 1.5, 'bass', { note: rootNote + 7, velocity: 0.55, length: 0.38 });
      add(bar, 2, 'bass', { note: rootNote + 12, velocity: 0.62, length: 0.62 });
      add(bar, 3.5, 'bass', { note: next + (next < rootNote ? 1 : -1), velocity: 0.52, length: 0.43 });
      for (let beat = 0; beat < 4; beat++) {
        add(bar, beat, 'hat', { velocity: beat % 2 ? 0.29 : 0.36 });
        add(bar, beat + 0.54, 'hat', { velocity: 0.19 + (bar % 2) * 0.025 });
      }
      add(bar, 1.01, 'stick', { velocity: 0.44 });
      add(bar, 3.01, 'stick', { velocity: 0.48 });
      add(bar, 3.54, 'brush', { velocity: 0.19 });
      add(bar, 0, 'kick', { velocity: 0.40 });
      add(bar, bar % 2 ? 2.5 : 2, 'kick', { velocity: 0.26 });
      CASINO_MELODY[bar].forEach(([beat, note], i) => add(bar, beat + 0.012, 'melody', {
        note, velocity: i === 0 ? 0.92 : 0.80, length: i === 4 ? 0.49 : 0.63
      }));
    }
    return score.sort((a, b) => a.beat - b.beat);
  }
  function casinoEvent(graph, event, at) {
    const pan = event.type === 'chord' ? -0.24 : event.type === 'melody' ? 0.19 : event.type === 'hat' ? 0.31 : -0.025;
    const wet = event.type === 'chord' ? 0.25 : event.type === 'melody' ? 0.31 : event.type === 'stick' ? 0.08 : 0;
    const v = voice(graph, 'music', at, pan, wet);
    if (event.type === 'chord') electricPiano(graph, v, at, event.notes, event.velocity, event.length * CASINO_BEAT);
    else if (event.type === 'bass') bass(graph, v, at, event.note, event.velocity, event.length * CASINO_BEAT);
    else if (event.type === 'melody') {
      electricPiano(graph, v, at, [event.note], event.velocity, event.length * CASINO_BEAT + 0.13);
    } else drum(graph, v, at, event.type, event.velocity);
  }
  // Two newly authored pieces: independent harmony, hook and rhythmic form.
  // Private deterministic score construction; no network/assets/game RNG.
  const STAR_HARMONY=[[40,[55,59,62,66]],[45,[55,60,64,67]],[38,[54,57,60,64]],[43,[54,59,62,66]],[36,[55,59,62,64]],[42,[57,60,64,69]],[47,[57,63,66,69]],[40,[55,59,62,66]]];
  const STAR_HOOK=[[71,74,78],[76,72,67],[69,66,64],[66,71,74],[76,79,74],[73,76,81],[78,75,71],[74,71,67]];
  const COPPER_HARMONY=[[34,[53,57,60,62]],[41,[55,57,60,65]],[43,[53,58,62,65]],[36,[52,58,62,67]],[39,[55,58,62,65]],[38,[53,57,60,64]],[43,[53,58,62,65]],[41,[51,57,60,67]]];
  const COPPER_HOOK=[[74,77,72,69,65],[67,69,72,77,76],[74,70,65,62,65],[64,67,70,74,79],[77,74,70,67,70],[69,72,76,74,72],[70,74,77,81,77],[75,72,69,67,63]];
  function buildNewScore(star){
    const score=[],harmony=star?STAR_HARMONY:COPPER_HARMONY,hook=star?STAR_HOOK:COPPER_HOOK,add=(bar,beat,type,data)=>score.push({beat:bar*4+beat,bar,type,...data});
    for(let bar=0;bar<16;bar++){
      const [rootNote,notes]=harmony[bar%8];
      (star?[0,2.5]:[.5,1.75,3.25]).forEach((beat,i)=>add(bar,beat,'chord',{notes,velocity:star?.36:.43,length:star?1.8:i===2?.6:.8}));
      (star?[0,2]:[0,.75,2,3.5]).forEach((beat,i)=>add(bar,beat,'bass',{note:rootNote+(i%2?7:0),velocity:star?.48:.59,length:star?1.4:.46}));
      (star?[.25,1.5,2.75]:[0,.75,1.5,2.5,3.25]).forEach((beat,i)=>add(bar,beat,'melody',{note:hook[bar%8][i]+(bar>=8&&bar%3===0?12:0),velocity:star?.53:.66,length:star?1:.38}));
      (star?[.5,1.5,2.5,3.5]:[0,.5,1,1.5,2,2.5,3,3.5]).forEach((beat,i)=>add(bar,beat,'hat',{velocity:star?.13:i%2?.14:.24}));
      add(bar,0,'kick',{velocity:star?.22:.34});add(bar,star?3:1,'stick',{velocity:star?.16:.33});if(!star){add(bar,3,'stick',{velocity:.36});add(bar,2.75,'kick',{velocity:.23});}
    }return score.sort((a,b)=>a.beat-b.beat);
  }
  function newMusicEvent(star){const beat=60/(star?84:124);return function(graph,event,at){
    const v=voice(graph,'music',at,event.type==='melody'?.23:event.type==='chord'?-.2:0,event.type==='melody'?(star?.4:.19):.12);
    if(event.type==='chord')electricPiano(graph,v,at,event.notes,event.velocity,event.length*beat);
    else if(event.type==='bass')bass(graph,v,at,event.note,event.velocity,event.length*beat);
    else if(event.type==='melody'){if(star)mallet(graph,v,at,event.note,.26*event.velocity,event.length*beat+.2);else electricPiano(graph,v,at,[event.note],event.velocity,event.length*beat+.08);}
    else drum(graph,v,at,event.type,event.velocity);
  };}
  const COMPOSITIONS = Object.freeze({
    poker_lounge: { score: SCORE, beat: BEAT, loopBeats: LOOP_BEATS, play: musicEvent },
    casino_lounge: { score: buildCasinoScore(), beat: CASINO_BEAT, loopBeats: 64, play: casinoEvent },
    starlight_felt:{score:buildNewScore(true),beat:60/84,loopBeats:64,play:newMusicEvent(true)},
    copper_groove:{score:buildNewScore(false),beat:60/124,loopBeats:64,play:newMusicEvent(false)}
  });
  const CHIP_COMPOSITIONS=Object.fromEntries(CHIP_SONGS.map(([id,name,bpm,key,phrase,harmony,pulse,wave],variant)=>{
    const beat=60/bpm,score=[],basis=[0,2,4,5,7,9,11];
    for(let bar=0;bar<8;bar++){
      const shift=harmony[bar];
      for(let i=0;i<8;i++){
        const step=phrase[(i+(bar%4===2?2:0))%8];
        if(step>=0)score.push({beat:bar*4+i*.5,length:i%4===0?.41:.25,note:key+step+shift,kind:'lead'});
        if(i%2===1&&i!==7)score.push({beat:bar*4+i*.5+.22,length:.16,note:key-12+basis[(i+bar+variant)%basis.length]+shift,kind:'echo'});
      }
      for(const [i,t] of pulse.entries())score.push({beat:bar*4+t,length:.24,note:key-24+shift+(i%2===1?7:0),kind:'bass'});
      for(const t of [0,1,2,3])score.push({beat:bar*4+t,length:.075,note:35,kind:t%2?'hat':'kick'});
    }
    score.sort((a,b)=>a.beat-b.beat);
    return [id,{score,beat,loopBeats:32,play(graph,event,at){
      const e=event.kind,lead=e==='lead',bass=e==='bass',v=voice(graph,'music',at,lead?.16:e==='echo'?-.36:0,.022);
      if(e==='hat')noise(graph,v,at,.031,.026,3850,.65,true);
      else tone(graph,v,at,event.note,event.length*beat,lead?.073:bass?.095:e==='echo'?.029:.11,lead?wave:e==='echo'?'square':'triangle',lead?2400:e==='echo'?1300:960,.004,.33);
    }}];
  }));
  const trackId = (id, level, chip=false) => chip===true&&CHIP_IDS.has(id)?id:tracksForPlayerLevel(actualPlayerLevel(level)).some(track => track.id === id &&
    ((track !== MUSIC_DATA?.userRecording && !ADDED_IDS.has(track.id)) || level >= track.unlockMusicLevel)) ? id : DEFAULTS.track;

  function faucetTickSound(graph,at,options){
    const intensity=unit(options&&options.intensity,1),pitch=clamp(number(options?.pitch,0),0,7),v=voice(graph,'fx',at,0,0.05);
    tone(graph,v,at,84+pitch,0.055,0.05*intensity,'sine',2400+pitch*130,0.004,0.22);
    tone(graph,v,at+0.004,96+pitch,0.035,0.009*intensity,'sine',3000+pitch*135,0.003,0.2);
    return v;
  }

  // Filtered mallets, soft attacks, and one bounded FX voice per pickup/cue.
  function pickupSound(graph,name,at,options){
    const intensity=unit(options?.intensity,1),stone=name==='material_stone',gem=name==='material_gem';
    const v=voice(graph,'fx',at,0,stone ? .04 : gem ? .12 : .14);
    const note=(delay,midi,length,level,shape='sine',cutoff=3000)=>tone(graph,v,at+delay,midi,length,level*intensity,shape,cutoff,.006,.30);
    if(stone){
      // Rounded knock, grain, then a short ceramic overtone.
      note(0,53,.13,.132,'triangle',1400);
      noise(graph,v,at,.035,.038*intensity,1150,.75,false);
      note(.021,74,.101,.072,'sine',2400);note(.057,81,.081,.026,'sine',3000);
    }else if(gem){
      // Two glass taps with a small off-centre harmonic on each.
      note(0,77,.151,.118);note(.006,89.07,.084,.027,'sine',4000);
      note(.052,84,.205,.090);note(.059,96.06,.105,.021,'sine',4100);
    }else{
      // The ready signal resolves downward, apart from the rising pickup glints.
      note(0,86,.138,.074);note(.068,81,.190,.094);note(.132,74,.32,.103);
      note(.137,66,.31,.053,'triangle',1500);note(.146,78,.28,.039);
    }
    return v;
  }

  // Three original motifs on the existing FX bus. No assets, fetch or extra context.
  function editionSound(graph, name, at, options) {
    const intensity = unit(options?.intensity, 1);
    const foil = name === 'edition_foil', holo = name === 'edition_holo';
    const v = voice(graph, 'fx', at, 0, foil ? .06 : holo ? .16 : .25);
    const note = (offset, midi, duration, level, shape, cutoff) =>
      tone(graph, v, at + offset, midi, duration, level * intensity, shape, cutoff, .004, .31);
    if (foil) {
      // A single metallic strike with a fast, inharmonic glint.
      note(0, 79, .126, .18, 'triangle', 3700);
      note(0, 98.32, .058, .047, 'sine', 5400);
    } else if (holo) {
      // Three glass taps; a soft doubled octave leaves a shimmer behind them.
      [76, 83, 88].forEach((m, i) => {
        note(i * .056, m, .19 + i * .025, .142 - i * .014, 'sine', 3400);
        note(i * .056 + .009, m + 11.92, .112, .027, 'sine', 5600);
      });
    } else {
      // A fuller rise, resolving into a warm chord and a brief sparkle.
      [64, 69, 73, 76].forEach((m, i) => note(i * .055, m, .22, .118, 'triangle', 3500));
      [57, 73, 78, 81].forEach((m, i) => note(.234 + i * .009, m, .43, i ? .081 : .094, 'sine', 3150));
      note(.30, 93, .235, .048, 'sine', 5200);
      note(.37, 97, .175, .026, 'sine', 5600);
    }
    return v;
  }

  // Original Negative-edition cue: a dark reverse swell into a deep sub drop and
  // a sparkling minor arpeggio tail. Not a plain beep and unlike any other SFX.
  function negativeSound(graph,at,options){
    const intensity=unit(options&&options.intensity,1),v=voice(graph,'fx',at,0,0.42),ctx=graph.ctx;
    const src=ctx.createBufferSource(),filt=ctx.createBiquadFilter(),swell=ctx.createGain();
    src.buffer=graph.noise;src.loop=true;filt.type='bandpass';filt.Q.value=0.72;
    filt.frequency.setValueAtTime(420,at);filt.frequency.exponentialRampToValueAtTime(2800,at+0.33);
    swell.gain.setValueAtTime(0.0001,at);swell.gain.exponentialRampToValueAtTime(0.12*intensity,at+0.30);swell.gain.exponentialRampToValueAtTime(0.0001,at+0.46);
    src.connect(filt);filt.connect(swell);swell.connect(v.output);v.source(src,at,at+0.47,0.21);
    const sub=ctx.createOscillator(),subGain=ctx.createGain();sub.type='sine';
    sub.frequency.setValueAtTime(118,at+0.28);sub.frequency.exponentialRampToValueAtTime(34,at+0.88);
    subGain.gain.setValueAtTime(0.0001,at+0.26);subGain.gain.exponentialRampToValueAtTime(0.42*intensity,at+0.36);subGain.gain.exponentialRampToValueAtTime(0.0001,at+1.04);
    sub.connect(subGain);subGain.connect(v.output);v.source(sub,at+0.26,at+1.06);
    [69,72,76,79,84].forEach((m,i)=>mallet(graph,v,at+0.44+i*0.055,m,0.17*intensity*(1-i*0.08),0.34));
    [88,91].forEach((m,i)=>tone(graph,v,at+0.72+i*0.05,m,0.38,0.04*intensity,'sine',5200,0.01,0.3));
    return v;
  }
  function effect(graph, name, at, options) {
  function petQuirkSound(graph, at, options) {
    const v = voice(graph, 'fx', at, 0, 0.05);
    const intensity = unit(options && options.intensity, 0.5);
    const raw = options && options.variant;
    const seed = typeof raw === 'number' ? Math.abs(Math.floor(raw)) : typeof raw === 'string' ? Array.from(raw).reduce((a, c) => a + c.charCodeAt(0), 0) : 0;
    const note = (offset, midi, duration, level, shape, cutoff) => tone(graph, v, at + offset, midi, duration, level * intensity, shape || 'sine', cutoff || 2300, 0.006, 0.25);
    const variant = seed % 6;
    if (variant === 0) { note(0, 76, 0.075, 0.075, 'triangle', 2000); note(0.055, 83, 0.11, 0.065, 'triangle', 2200); }
    else if (variant === 1) { note(0, 69, 0.055, 0.06, 'sine'); note(0.045, 72, 0.055, 0.055, 'sine'); note(0.09, 74, 0.09, 0.05, 'sine'); }
    else if (variant === 2) { mallet(graph, v, at, 79, 0.085 * intensity, 0.32); note(0.07, 86, 0.16, 0.035, 'sine', 2800); }
    else if (variant === 3) { noise(graph, v, at, 0.16, 0.055 * intensity, 720, 0.7, false); note(0, 52, 0.14, 0.055, 'sine', 1400); }
    else if (variant === 4) { note(0, 72, 0.06, 0.055, 'triangle'); note(0.05, 76, 0.06, 0.052, 'triangle'); note(0.1, 79, 0.1, 0.05, 'triangle'); }
    else { note(0, 81, 0.06, 0.06, 'sine', 2600); note(0.06, 74, 0.13, 0.05, 'sine', 1900); }
    return v;
  }
    if(name==='pet_quirk')return petQuirkSound(graph,at,options);
    if(name==='negative')return negativeSound(graph,at,options);
    if(EDITION_SFX.includes(name))return editionSound(graph,name,at,options);
    if(GAME_AUDIO?.sounds[name])return gameSound(graph,GAME_AUDIO.sounds[name],at,options);
    if(name==='poker_select'||name==='poker_unselect'||name==='poker_level_up')return pokerSound(graph,name,at,options);
    if(name==='crit')return critSound(graph,at,options);
    if(name==='super_crit')return superCritSound(graph,at,options);
    if(name==='interest_decay')return interestDecaySound(graph,at,options);
    if(name==='interest_critical')return interestCriticalSound(graph,at,options);
    if(name==='interest_super_critical')return interestSuperCriticalSound(graph,at,options);
    if(name==='interest_oceanic')return interestOceanicSound(graph,at,options);
    if(name==='money_gain')return moneyGainSound(graph,at,options);
    if(name==='money_loss')return moneyLossSound(graph,at,options);
    if(name==='slots_lock_left'||name==='slots_lock_middle'||name==='slots_lock_right')return slotsLockSound(graph,name,at,options);
    if(name==='faucet_tick')return faucetTickSound(graph,at,options);
    if(name==='faucet_ready'||name==='material_stone'||name==='material_gem')return pickupSound(graph,name,at,options);
    const intensity = unit(options && options.intensity, 1);
    const rawPitch = number(options && options.pitch, 0);
    const step = PENTATONIC[clamp(Math.floor(rawPitch), 0, PENTATONIC.length - 1)];
    const bend = clamp(rawPitch, -6, 6), n = name;
    const xpShift = n === 'xp' ? xpSemitones(options) : 0;
    if (xpShift === null) return null;
    const v = voice(graph, 'fx', at, 0, ['chip', 'mult', 'xmult', 'joker', 'coin', 'win', 'pack', 'xp'].includes(n) ? 0.28 : 0.05);
    const note = (offset, midi, duration, level, shape, cutoff) => tone(graph, v, at + offset,
      midi, duration, level * intensity, shape || 'sine', cutoff || 2100, 0.004, 0.3);
    const tap = (offset, midi, level, duration) => note(offset, midi, duration || 0.07, level, 'triangle', 1700);
    const bell = (offset, midi, level, duration) => mallet(graph, v, at + offset, midi,
      level * intensity, duration || 0.29);
    const paper = (offset, length, level, centre) => noise(graph, v, at + offset, length,
      level * intensity, centre, 0.6, false);
    if (n === 'select') { tap(0, 72, 0.19, 0.075); note(0, 51, 0.055, 0.09); }
    else if (n === 'deselect') { tap(0, 65, 0.16, 0.065); note(0, 47, 0.05, 0.07); }
    else if (n === 'click') tap(0, 67, 0.16, 0.048);
    else if (n === 'xp') {
      // The same tiny glass rise, levels, envelopes and octave shimmer; only
      // transpose the entire motif by genuinely awarded XP, never a tick count.
      const oscillators = [];
      for (const [offset, midi, level, duration] of [[0, 72, 0.15, 0.14], [0.055, 76, 0.13, 0.16], [0.115, 81, 0.11, 0.20]]) {
        const start = at + offset, note = midi + xpShift;
        oscillators.push(tone(graph, v, start, note, duration, level * intensity, 'sine', 2800, 0.005, 0.36));
        oscillators.push(tone(graph, v, start, note + 12.02, duration * 0.45, level * intensity * 0.16, 'sine', 3600, 0.003));
      }
      v.xpSemitones = xpShift;
      v.raiseXp = (next, now) => {
        const cents = (next - xpShift) * 100;
        for (const osc of oscillators) {
          const param = osc.detune;
          // One shared glide timeline, including not-yet-started notes: the
          // motif/shimmer intervals stay exact even through an imminent attack.
          if (typeof param.cancelAndHoldAtTime === 'function') param.cancelAndHoldAtTime(now);
          else { const held = param.value; param.cancelScheduledValues(now); param.setValueAtTime(held, now); }
          param.linearRampToValueAtTime(cents, now + 0.008);
        }
        v.xpSemitones = next;
      };
    }
    else if (n === 'deal') { paper(0, 0.105, 0.20, 1550 + bend * 60); tap(0.019, 48 + bend, 0.11, 0.055); }
    else if (n === 'discard') { paper(0, 0.17, 0.22, 1000); paper(0.035, 0.11, 0.10, 2100); tap(0.045, 45, 0.09); }
    else if (n === 'play') { paper(0, 0.09, 0.15, 1300); tap(0.025, 48, 0.18, 0.11); bell(0.035, 60, 0.09, 0.18); }
    else if (n === 'chip') bell(0, 60 + step, 0.23, 0.24);
    else if (n === 'mult') { bell(0, 57 + step, 0.23, 0.29); bell(0.018, 64 + Math.min(step, 9), 0.10, 0.21); }
    else if (n === 'xmult') {
      [57, 60, 64, 67].forEach((m, i) => bell(i * 0.013, m, 0.125, 0.49));
      note(0, 45, 0.28, 0.12);
    } else if (n === 'joker') {
      [62, 65, 69].forEach((m, i) => bell(i * 0.035, m, 0.15, 0.38));
    } else if (n === 'coin') { bell(0, 67, 0.18, 0.24); bell(0.037, 71, 0.13, 0.3); }
    else if (n === 'purchase') { tap(0, 55, 0.15); [64, 67, 72].forEach((m, i) => bell(0.035 + i * 0.045, m, 0.14, 0.32)); }
    else if (n === 'perk') {
      // Dedicated perk-level cue: the pentatonic pitch step lifts the whole
      // figure so level 1, 2 and 3 are clearly rising steps.
      const base = 64 + step;
      tap(0, 52 + step, 0.15, 0.16);
      [0, 3, 7, 12].forEach((semi, i) => bell(0.03 + i * 0.038, base + semi, 0.14, 0.36));
    }
    else if (n === 'pack') {
      paper(0, 0.23, 0.24, 1750); paper(0.07, 0.17, 0.15, 900);
      [60, 64, 69, 72].forEach((m, i) => bell(0.11 + i * 0.048, m, 0.13, 0.55));
    } else if (n === 'win') {
      [60, 64, 67, 71, 74].forEach((m, i) => bell(i * 0.036, m, 0.14, 1.05));
      note(0, 48, 0.65, 0.14); note(0.09, 55, 0.65, 0.07);
    } else if (n === 'lose') {
      [53, 57, 60, 64].forEach((m, i) => note(i * 0.025, m, 0.72, 0.095, 'piano', 1400));
      note(0, 41, 0.45, 0.11);
    } else if (n === 'error') { tap(0, 54, 0.15, 0.065); tap(0.085, 52, 0.12, 0.08); }
    return v;
  }
  // Legacy table-mode builders and their DSP above remain byte-for-byte intact.
  // New instruments are additive, so neither the four original tracks nor SFX
  // inherit a different timbre, envelope, gain, noise seed or coalescing rule.
  function instrument(graph, v, at, notes, velocity, length, palette) {
    for (let i = 0; i < notes.length; i++) {
      const note = notes[i], t = at + i * 0.003, level = velocity / Math.sqrt(notes.length);
      if (palette === 'ep' || palette === 'rhodes') {
        electricPiano(graph, v, t, [note], level * (palette === 'rhodes' ? 0.82 : 0.94), length);
      } else if (palette === 'vibes' || palette === 'celesta' || palette === 'glass' || palette === 'fm_bell') {
        tone(graph, v, t, note, length + 0.14, level * 0.19, 'sine', 4200, 0.004, 0.3);
        const partial = palette === 'glass' ? 19.08 : palette === 'fm_bell' ? 27.94 : 12.02;
        tone(graph, v, t, note + partial, length * 0.52, level * 0.055, 'sine', 5200, 0.003);
      } else if (palette === 'chip_comp' || palette === 'pulse') {
        tone(graph, v, t, note, length, level * 0.095, 'square', palette === 'pulse' ? 2400 : 1300, 0.005, 0.32);
        if (palette === 'pulse') tone(graph, v, t, note - 12, length * 0.65, level * 0.045, 'triangle', 1600, 0.005);
      } else if (palette === 'fm') {
        tone(graph, v, t, note, length, level * 0.2, 'sine', 3600, 0.003, 0.28);
        tone(graph, v, t, note + 19.12, length * 0.4, level * 0.075, 'sine', 4800, 0.002);
        tone(graph, v, t, note + 12, length * 0.75, level * 0.05, 'triangle', 2500, 0.004);
      } else if (palette === 'organ') {
        tone(graph, v, t, note, length, level * 0.14, 'sine', 1700, 0.012, 0.75);
        tone(graph, v, t, note + 12, length, level * 0.055, 'sine', 2100, 0.012, 0.7);
        tone(graph, v, t, note + 19, length * 0.8, level * 0.035, 'sine', 2500, 0.01);
      } else if (palette === 'brass' || palette === 'muted_brass' || palette === 'saw_pad') {
        const muted = palette === 'muted_brass', pad = palette === 'saw_pad';
        tone(graph, v, t, note, length, level * (pad ? 0.075 : 0.10), 'sawtooth', muted ? 1100 : pad ? 1400 : 2200, pad ? 0.035 : 0.019, 0.58);
        tone(graph, v, t, note + 0.04, length * 0.95, level * 0.055, 'triangle', 1800, 0.014, 0.45);
      } else if (palette === 'guitar' || palette === 'twang' || palette === 'clav') {
        tone(graph, v, t, note, length, level * 0.19, 'piano', palette === 'clav' ? 1700 : 2700, 0.003, 0.3);
        const pick = tone(graph, v, t, note + 12.04, Math.min(length, 0.19), level * 0.05, 'triangle', 3100, 0.002);
        if (palette === 'twang') { pick.detune.setValueAtTime(18, t); pick.detune.linearRampToValueAtTime(0, t + 0.07); }
      } else if (palette === 'breath') {
        tone(graph, v, t, note, length, level * 0.2, 'sine', 1900, 0.035, 0.65);
        tone(graph, v, t, note + 12.01, length * 0.8, level * 0.025, 'sine', 2200, 0.03);
      } else piano(graph, v, t, [note], level * 0.58, length);
    }
  }
  function expandedBass(graph, v, at, note, velocity, length, palette) {
    if (palette === 'upright') { bass(graph, v, at, note, velocity * 0.8, length); return; }
    const sub = palette === 'subtle_sub', bright = ['sequence', 'picked', 'funk', 'disco'].includes(palette);
    tone(graph, v, at, note, length, velocity * (sub ? 0.36 : 0.28), 'sine', 0, 0.009, 0.5);
    tone(graph, v, at, note, length * 0.8, velocity * (bright ? 0.15 : 0.08), bright ? 'triangle' : 'sine', bright ? 930 : 460, 0.004, 0.36);
    if (palette === 'picked' || palette === 'funk') noise(graph, v, at, 0.025, 0.018 * velocity, 1250, 0.6, false);
  }
  function expandedDrum(graph, v, at, kind, velocity) {
    if (kind === 'snare' || kind === 'clap') {
      noise(graph, v, at, kind === 'clap' ? 0.13 : 0.17, 0.18 * velocity, kind === 'clap' ? 2100 : 1650, 0.65, false);
      if (kind === 'snare') tone(graph, v, at, 49, 0.10, 0.12 * velocity, 'triangle', 900, 0.003);
      else noise(graph, v, at + 0.012, 0.08, 0.06 * velocity, 2800, 0.8, false);
    } else if (kind === 'rim' || kind === 'tick') drum(graph, v, at, 'stick', velocity * (kind === 'tick' ? 0.56 : 0.82));
    else if (kind === 'shaker' || kind === 'openhat') noise(graph, v, at, kind === 'openhat' ? 0.19 : 0.055, 0.12 * velocity, 5700, 0.5, true);
    else if (kind === 'tom') {
      const osc = tone(graph, v, at, 43, 0.26, velocity * 0.29, 'sine', 780, 0.005);
      osc.frequency.exponentialRampToValueAtTime(hz(36), at + 0.18);
    } else drum(graph, v, at, kind, velocity);
  }
  function expandedPlay(definition) {
    const beat = 60 / definition.bpm, palette = definition.palette;
    return function (graph, event, at) {
      const pan = event.type === 'chord' ? -0.22 : event.type === 'melody' ? 0.22 : event.type === 'hat' ? 0.27 : 0;
      const wet = event.type === 'melody' ? 0.28 : event.type === 'chord' ? 0.21 : 0.02;
      const v = voice(graph, 'music', at, pan, wet);
      if (event.type === 'chord' || event.type === 'melody') instrument(graph, v, at,
        event.notes || [event.note], event.velocity, event.length * beat,
        event.type === 'chord' ? palette.chord : palette.lead);
      else if (event.type === 'bass') expandedBass(graph, v, at, event.note, event.velocity, event.length * beat, palette.bass);
      else expandedDrum(graph, v, at, event.type, event.velocity);
    };
  }
  const tableCompositions = { ...COMPOSITIONS };
  if (MUSIC_DATA) for (const [id, definition] of Object.entries(MUSIC_DATA.scores)) {
    tableCompositions[id] = { score: definition.events, beat: 60 / definition.bpm,
      loopBeats: definition.loopBeats, play: expandedPlay(definition) };
  }

  // Boss music is a new orchestration/score, not a volume knob or a retimed table
  // melody: minor low-register voicings, sub pedals, chromatic eighth-note cells,
  // asymmetric drum patterns and pitched timpani. Final bosses add contrary-motion
  // counterlines, altered dominants, double-time tension and a four-bar climax.
  function bossComposition(metadata, harmony, final, identity) {
    const tempo = isRecording(metadata.id) ? recordingRate(final ? 'final_boss' : 'boss') : (final ? 0.93 : 0.86);
    const beat = 60 / (metadata.bpm * tempo), score = [];
    const add = (bar, b, type, data) => score.push({ beat: bar * 4 + b, bar, type, ...data });
    const cells = [[0,7,3,7,1,7,3,10],[0,3,7,10,8,7,3,1],[0,7,10,7,6,3,1,7],[0,1,7,3,10,8,7,3]];
    const cell = cells[identity % cells.length];
    for (let bar = 0; bar < 16; bar++) {
      const entry = harmony[bar % harmony.length], rootNote = 24 + ((entry[0] % 12 + 12) % 12);
      const next = harmony[(bar + 1) % harmony.length][0], altered = bar % 4 === 3;
      const notes = [rootNote + 12, rootNote + 15, rootNote + (altered ? 18 : 19), rootNote + (altered ? 22 : 26)];
      add(bar, 0, 'dark_chord', { notes, length: final ? 2.45 : 3.4, velocity: .48 });
      if (final) add(bar, 2.75, 'dark_chord', { notes:[rootNote+13,rootNote+16,rootNote+19,rootNote+22], length:.95, velocity:.33 });
      add(bar, .01, 'sub', { note:rootNote, length:final?1.65:2.2, velocity:.82 });
      add(bar, final?2:2.5, 'sub', { note:rootNote+(bar%2?7:0), length:final?1.35:1.15, velocity:.62 });
      for (let step = 0; step < 8; step++) {
        if (!final && step === (bar + identity) % 8) continue;
        const chromatic = final && bar >= 12 && step % 3 === 2;
        add(bar, step*.5 + .025, 'ostinato', { note:rootNote+12+cell[(step+bar%2*2)%8]+(chromatic?1:0), length:.31, velocity:step%2?.36:.47 });
      }
      add(bar, 0, 'timpani', { note:rootNote+12, velocity:.67 });
      add(bar, final?1.5:2.75, 'timpani', { note:rootNote+7, velocity:.46 });
      if (bar%2 || final) add(bar,3.5,'timpani',{note:24+next%12+12,velocity:.38});
      (final?[1,2.5,3]:[1.5,3.25]).forEach(b=>add(bar,b,'war_snare',{velocity:final?.48:.38}));
      (final?[.25,.75,1.25,1.75,2.25,2.75,3.25,3.75]:[.75,1.75,2.25,3.75]).forEach(b=>add(bar,b,'dark_hat',{velocity:.25}));
      const note = entry[1][(bar + identity) % entry[1].length];
      add(bar, final?.75:1, 'warning', { note:rootNote+24+(note%12-rootNote%12+12)%12, length:final?.7:1.3, velocity:.38 });
      if (final) {
        add(bar,2.25,'warning',{note:rootNote+24+((bar%2)?11:8),length:.58,velocity:.35});
        if (bar>=12) [3,3.5,3.75].forEach((b,i)=>add(bar,b,'climax',{note:rootNote+36+11-i,length:.2,velocity:.32}));
      }
    }
    score.sort((a,b)=>a.beat-b.beat);
    return { beat, loopBeats:64, score, play(graph,event,at) {
      const v = voice(graph,'music',at,event.type==='ostinato'?-.16:event.type==='warning'?.2:0,
        event.type==='dark_chord'?.18:event.type==='warning'?.25:.03);
      const length=(event.length||.4)*beat, vel=event.velocity;
      if (event.type==='dark_chord') {
        for(const note of event.notes) {
          tone(graph,v,at,note,length,vel*.11,'triangle',610,.045,.66);
          tone(graph,v,at,note-.04,length*.92,vel*.055,'sine',720,.04,.6);
        }
      } else if(event.type==='sub') {
        tone(graph,v,at,event.note,length,vel*.47,'sine',0,.012,.72);
        tone(graph,v,at,event.note+12,length*.84,vel*.09,'triangle',430,.008,.45);
      } else if(event.type==='timpani') {
        const osc=tone(graph,v,at,event.note,.55,vel*.39,'sine',650,.009,.25);
        osc.frequency.setValueAtTime(hz(event.note+3),at);osc.frequency.exponentialRampToValueAtTime(hz(event.note),at+.11);
        noise(graph,v,at,.1,vel*.045,340,.7,false);
      } else if(event.type==='ostinato') {
        tone(graph,v,at,event.note,length,vel*.21,'triangle',820,.004,.35);
        tone(graph,v,at,event.note+12.03,length*.5,vel*.025,'sine',1100,.003);
      } else if(event.type==='war_snare') {
        noise(graph,v,at,.2,vel*.14,920,.65,false);
        tone(graph,v,at,38,.16,vel*.13,'triangle',540,.004);
      } else if(event.type==='dark_hat') noise(graph,v,at,.065,vel*.09,2800,.6,false);
      else instrument(graph,v,at,[event.note],vel*.8,length,event.type==='climax'?'fm':'muted_brass');
    } };
  }
  const bossCompositions={}, finalCompositions={};
  const oldHarmony={poker_lounge:HARMONY,casino_lounge:CASINO_HARMONY,starlight_felt:STAR_HARMONY,copper_groove:COPPER_HARMONY};
  TRACKS.filter(track=>!isRecording(track.id)).forEach((metadata,index)=>{
    const harmony=oldHarmony[metadata.id] || MUSIC_DATA.scores[metadata.id].harmony;
    bossCompositions[metadata.id]=bossComposition(metadata,harmony,false,index);
    finalCompositions[metadata.id]=bossComposition(metadata,harmony,true,index);
  });
  RECORDING_TRACKS.forEach((metadata,index)=>{
    tableCompositions[metadata.id]={score:[],beat:60/metadata.bpm,loopBeats:64,play() {}};
    const fallbackScore=MUSIC_DATA.scores[metadata.fallback]||MUSIC_DATA.scores.starlight_felt||Object.values(MUSIC_DATA.scores)[0];
    const harmony=fallbackScore.harmony;
    bossCompositions[metadata.id]=bossComposition(metadata,harmony,false,17+index);
    finalCompositions[metadata.id]=bossComposition(metadata,harmony,true,17+index);
  });
  // Last Chance is transient, never a catalog selection or saved preference.
  // Revoice the selected piece's root journey as a slow minor/add9/sus lament:
  // open piano, a falling two-note sigh, breathy bowed swells and a soft heartbeat.
  // This deliberately shares none of the boss ostinato, snare or climax score.
  function lastChanceStrings(graph, v, at, notes, velocity, length) {
    const ctx=graph.ctx, gain=v.own(ctx.createGain()), filter=v.own(ctx.createBiquadFilter());
    const level=velocity*.075/Math.sqrt(notes.length), end=at+length;
    gain.gain.setValueAtTime(0,at);
    gain.gain.linearRampToValueAtTime(level,at+Math.min(.65,length*.28));
    gain.gain.linearRampToValueAtTime(level*.78,at+length*.66);
    gain.gain.exponentialRampToValueAtTime(.00001,end-.08);gain.gain.linearRampToValueAtTime(0,end);
    filter.type='lowpass';filter.frequency.value=1450;filter.Q.value=.45;
    filter.connect(gain);gain.connect(v.output);
    for(const note of notes) for(const [shape,cents]of [['triangle',-5],['sawtooth',5]]) {
      const osc=ctx.createOscillator();osc.type=shape;osc.frequency.setValueAtTime(hz(note),at);
      osc.detune.setValueAtTime(cents,at);osc.connect(filter);v.source(osc,at,end+.012);
    }
    const breath=ctx.createBufferSource(), band=v.own(ctx.createBiquadFilter()), air=v.own(ctx.createGain());
    breath.buffer=graph.noise;breath.loop=true;band.type='bandpass';band.frequency.value=1050;band.Q.value=.6;
    air.gain.value=.22;breath.connect(band);band.connect(air);air.connect(filter);v.source(breath,at,end+.012,.23);
  }
  function lastChanceComposition(metadata, harmony, identity) {
    const beat=60/clamp(metadata.bpm*.56,56,74),score=[];
    const add=(bar,b,type,data)=>score.push({beat:bar*4+b,bar,type,...data});
    const sighs=[[7,3,2,0],[10,7,5,3],[12,10,7,2],[7,5,3,2]],cell=sighs[identity%4];
    for(let bar=0;bar<16;bar++) {
      const rootNote=36+((harmony[bar%harmony.length][0]%12+12)%12),sus=bar%4===1||bar===15;
      const notes=[rootNote+12,rootNote+(sus?17:15),rootNote+19,rootNote+26];
      const lift=bar>=8&&bar<12?1.1:bar>=12?.88:1;
      add(bar,0,'felt_piano',{notes,length:3.35,velocity:.55*lift});
      add(bar,.12,'bowed_breath',{notes:[rootNote+12,rootNote+19,rootNote+(sus?29:27)],length:3.75,velocity:.56*lift});
      add(bar,.025,'quiet_sub',{note:rootNote-12,length:3.65,velocity:.34});
      add(bar,.78,'sigh',{note:rootNote+24+cell[(bar+identity)%4],length:1.65,velocity:.61*lift});
      add(bar,2.55,'sigh',{note:rootNote+24+cell[(bar+identity+1)%4],length:1.35,velocity:.47*lift});
      if(sus) add(bar,2.75,'felt_piano',{notes:[rootNote+15,rootNote+26],length:1.12,velocity:.31});
      // A double heartbeat, not a dance kick: two rounded low pulses every half bar.
      for(const b of [0,2]) {
        add(bar,b,'heartbeat',{velocity:.43});add(bar,b+.27,'heartbeat',{velocity:.25});
      }
    }
    score.sort((a,b)=>a.beat-b.beat);
    return {beat,loopBeats:64,score,play(graph,event,at) {
      const v=voice(graph,'music',at,event.type==='felt_piano'?-.2:event.type==='sigh'?.21:event.type==='bowed_breath'?.08:0,
        event.type==='felt_piano'||event.type==='sigh'?.43:event.type==='bowed_breath'?.32:.02);
      const length=(event.length||.3)*beat,vel=event.velocity;
      if(event.type==='felt_piano'||event.type==='sigh') {
        const notes=event.notes||[event.note],level=vel/Math.sqrt(notes.length);
        for(let i=0;i<notes.length;i++) {
          const t=at+i*.016;
          tone(graph,v,t,notes[i],length,level*.28,'piano',1750,.014,.5);
          tone(graph,v,t,notes[i]+12.01,length*.7,level*.018,'sine',1900,.012,.32);
        }
      } else if(event.type==='bowed_breath') lastChanceStrings(graph,v,at,event.notes,vel,length);
      else if(event.type==='quiet_sub') tone(graph,v,at,event.note,length,vel*.27,'sine',0,.04,.65);
      else {
        const osc=tone(graph,v,at,33,.24,vel*.19,'sine',180,.016,.32);
        osc.frequency.setValueAtTime(61,at);osc.frequency.exponentialRampToValueAtTime(43,at+.15);
      }
    }};
  }
  // Emerald Frenzy fallback: original 288-BPM, eight-bar neon sprint; the game effect lasts fifteen seconds.
  // Once the Dani-supplied Chipcore Frenzy recording is ready it replaces this synthesized fallback.
  // Separate deterministic score; never uses game RNG, external music or storage.
  function frenzyComposition() {
    const beat=60/288,score=[],roots=[40,43,45,47,40,43,38,47],hook=[0,7,12,15,14,12,7,10];
    const add=(bar,b,type,data)=>score.push({beat:bar*4+b,bar,type,...data});
    for(let bar=0;bar<8;bar++) {
      const note=roots[bar];
      for(let n=0;n<8;n++) {
        add(bar,n*.5,'lead',{note:note+24+hook[(n+bar*2)%8],length:.32,velocity:.18});
        add(bar,n*.5+.25,'bass',{note:note+(n%3===2?12:0),length:.21,velocity:.28});
        add(bar,n*.5,'hat',{velocity:n%2?.095:.13});
      }
      for(const b of [0,1,2,3])add(bar,b,'kick',{velocity:.48});
      for(const b of [1,3])add(bar,b,'stick',{velocity:.32});
      add(bar,0,'chord',{notes:[note+12,note+15,note+19],length:1.35,velocity:.20});
      add(bar,2.5,'chord',{notes:[note+19,note+24,note+27],length:.55,velocity:.17});
    }
    score.sort((a,b)=>a.beat-b.beat);
    return {beat,loopBeats:32,score,play(graph,event,at) {
      const v=voice(graph,'music',at,event.type==='lead'?.22:event.type==='chord'?-.24:0,event.type==='lead'?.18:.07);
      if(event.type==='lead')tone(graph,v,at,event.note,event.length*beat,event.velocity,'square',2600,.007,.22);
      else if(event.type==='bass')tone(graph,v,at,event.note,event.length*beat,event.velocity,'sawtooth',820,.008,.15);
      else if(event.type==='chord')electricPiano(graph,v,at,event.notes,event.velocity,event.length*beat);
      else drum(graph,v,at,event.type,event.velocity);
    }};
  }
  const frenzyPiece=frenzyComposition(),frenzyCompositions=Object.freeze(Object.fromEntries(TRACKS.map(t=>[t.id,frenzyPiece])));
  // Original 16-bar Standard Pack loop: bright C-major pack-opening swing with
  // glass lead, electric-piano chords, picked bass and a light brushed backbeat.
  function standardPackComposition(mega) {
    const rate=mega?PACK_EMPHASIS.mega.playbackRate:1, boost=mega?PACK_EMPHASIS.mega.gain/PACK_EMPHASIS.normal.gain:1;
    const bpm=118*rate, beat=60/bpm, score=[], palette={chord:'rhodes', lead:'glass', bass:'picked'};
    const harmony=[[48,[60,64,67,71]],[45,[57,60,64,67]],[41,[57,60,64,69]],[43,[55,59,62,67]],
      [48,[60,64,67,72]],[45,[57,60,64,69]],[41,[57,60,64,69]],[43,[55,59,62,67]],
      [48,[60,64,67,71]],[45,[57,60,64,67]],[41,[57,60,64,69]],[43,[55,59,62,67]],
      [48,[60,64,67,72]],[45,[57,60,64,69]],[41,[57,60,64,69]],[43,[55,59,62,67]]];
    const hook=[[72,76,79,76],[74,72,69,72],[76,79,81,79],[74,71,67,71],
      [72,76,79,84],[81,79,76,72],[77,76,72,69],[74,79,76,74],
      [72,76,79,76],[74,72,69,72],[76,79,81,79],[74,71,67,71],
      [76,79,84,81],[79,76,72,69],[77,74,72,69],[74,71,67,72]];
    const add=(bar,b,type,data)=>score.push({beat:bar*4+b,bar,type,...data});
    for(let bar=0;bar<16;bar++){
      const [root,notes]=harmony[bar];
      add(bar,0,'chord',{notes,length:1.45,velocity:(bar%4===0?.42:.36)*boost});
      add(bar,1.5,'chord',{notes:notes.slice(1),length:.8,velocity:.24*boost});
      add(bar,0.02,'bass',{note:root,length:.72,velocity:.55*boost});
      add(bar,1.5,'bass',{note:root+7,length:.48,velocity:.42*boost});
      add(bar,2.5,'bass',{note:root+(bar%2?12:0),length:.72,velocity:.48*boost});
      hook[bar].forEach((note,i)=>add(bar,[0,.75,1.5,2.75][i],'melody',{note,length:i===2?.7:.45,velocity:(i===0?.52:.42)*boost}));
      [.5,1.5,2.5,3.5].forEach((b,i)=>add(bar,b,'hat',{velocity:(i%2?.22:.28)*boost}));
      if(bar%2===1)add(bar,3,'snare',{velocity:.36*boost});
      if(bar%4===0)add(bar,0,'kick',{velocity:.52*boost});
      add(bar,2,'kick',{velocity:.38*boost});
    }
    score.sort((a,b)=>a.beat-b.beat);
    return {beat,loopBeats:64,score,play:expandedPlay({bpm,palette})};
  }
  const standardPackPiece=standardPackComposition(false),standardPackMegaPiece=standardPackComposition(true);
  const standardPackCompositions=Object.freeze(Object.fromEntries(TRACKS.map(t=>[t.id,standardPackPiece])));
  const silentComposition=Object.freeze({beat:0.5,loopBeats:64,score:Object.freeze([]),play(){}});
  const lastChanceCompositions={};
  TRACKS.forEach((metadata,index)=>{
    const harmony=oldHarmony[metadata.id]||MUSIC_DATA.scores[isRecording(metadata.id)?recordingFor(metadata.id).fallback:metadata.id].harmony;
    lastChanceCompositions[metadata.id]=lastChanceComposition(metadata,harmony,index);
  });
  // After Hours: three newly authored sixteen-bar movements, sequential at 88 BPM.
  // I. Midnight Count: D-minor ninths, swung brushes, low felt piano and upright bass.
  // II. Glass on Green: G-minor/E-flat half-time, bowed suspensions and spacious replies.
  // III. The Quiet Tell: restrained D-minor pulse, rising counterline, A7(b9) -> Dm9.
  // Literal harmony/hooks are original, not catalog-track variations or song transcriptions.
  // The 192-beat suite lives only in this transient scene, never in the saved catalog.
  function blackjackStrings(graph, v, at, notes, velocity, length) {
    const ctx=graph.ctx, gain=v.own(ctx.createGain()), filter=v.own(ctx.createBiquadFilter());
    const end=at+length, level=.095*velocity/Math.sqrt(notes.length);
    gain.gain.setValueAtTime(0,at);gain.gain.linearRampToValueAtTime(level,at+Math.min(.42,length*.2));
    gain.gain.linearRampToValueAtTime(level*.82,at+length*.82);
    gain.gain.exponentialRampToValueAtTime(.00001,end-.045);gain.gain.linearRampToValueAtTime(0,end);
    filter.type='lowpass';filter.frequency.value=1250;filter.Q.value=.45;filter.connect(gain);gain.connect(v.output);
    for(const note of notes)for(const [shape,cents,weight]of [['triangle',-3,.78],['sawtooth',3,.22]]) {
      const osc=ctx.createOscillator(),mix=v.own(ctx.createGain());mix.gain.value=weight;
      osc.type=shape;osc.frequency.setValueAtTime(hz(note),at);osc.detune.setValueAtTime(cents,at);
      osc.connect(mix);mix.connect(filter);v.source(osc,at,end+.012);
    }
  }
  function blackjackComposition() {
    const beat=60/88,score=[];
    const harmony=[
      [[38,[53,57,60,64]],[31,[46,53,57,62]],[36,[52,58,62,69]],[41,[45,52,55,60]],
       [34,[48,53,57,62]],[40,[43,46,50,57]],[33,[49,55,58,64]],[38,[53,57,60,64]],
       [31,[46,53,57,62]],[36,[52,58,62,67]],[41,[45,52,55,60]],[34,[48,53,57,62]],
       [40,[46,50,55,57]],[33,[49,55,58,64]],[38,[53,57,60,64]],[38,[54,60,63,69]]],
      [[31,[46,53,57,62]],[39,[46,53,55,62]],[34,[45,53,60,62]],[38,[48,54,57,63]],
       [31,[46,53,57,62]],[36,[51,55,58,62]],[41,[45,51,55,62]],[34,[45,53,57,60]],
       [39,[46,53,55,62]],[40,[46,50,55,58]],[33,[49,55,58,64]],[38,[53,57,60,64]],
       [31,[46,53,57,62]],[39,[46,53,55,62]],[40,[46,50,55,57]],[33,[49,55,58,64]]],
      [[38,[53,57,60,64]],[38,[52,57,60,65]],[34,[48,53,57,62]],[33,[49,55,58,64]],
       [31,[46,53,57,62]],[36,[52,58,62,69]],[41,[45,52,55,60]],[33,[49,55,58,64]],
       [38,[53,57,60,64]],[34,[48,53,57,62]],[31,[46,53,57,62]],[40,[46,50,55,57]],
       [38,[53,57,60,64]],[34,[48,53,57,62]],[40,[46,50,55,57]],[33,[49,55,58,64]]]
    ];
    // Each tuple is [quarter-note offset, MIDI pitch, quarter-note duration].
    const hooks=[
      [[[.625,69,1.1],[2.5,64,.9]],[[1.25,65,.6],[2.625,62,.9]],[[.625,64,.7],[2,69,.8],[3.25,67,.5]],[[1,67,1.1],[2.625,64,.8]],
       [[.625,65,.75],[2.5,62,1]],[[1.25,62,.65],[2.625,58,.8]],[[.625,61,.8],[2,64,.6],[3.25,67,.5]],[[1.25,65,.8],[2.625,64,.8]],
       [[.625,69,.8],[2.5,65,1]],[[1.25,64,.65],[2.625,62,.8]],[[.625,60,.8],[2,64,.6],[3.25,67,.5]],[[1.25,65,.8],[2.625,69,.8]],
       [[.625,67,.8],[2.5,62,1]],[[1.25,61,.65],[2.625,58,.8]],[[.625,64,1],[2.5,69,.9]],[[1.25,66,.65],[2.625,63,.8]]],
      [[[1.25,70,1.6]],[[.75,67,1.4],[2.75,65,.85]],[[1.25,65,1.5]],[[.75,66,1.2],[2.75,63,.8]],
       [[1.25,62,1.6]],[[.75,63,1.4],[2.75,67,.85]],[[1.25,69,1.5]],[[.75,65,1.2],[2.75,62,.8]],
       [[1.25,67,1.6]],[[.75,70,1.4],[2.75,67,.85]],[[1.25,64,1.5]],[[.75,65,1.2],[2.75,69,.8]],
       [[1.25,70,1.6]],[[.75,67,1.4],[2.75,65,.85]],[[1.25,62,1.5]],[[.75,61,1.2],[2.75,64,.8]]],
      [[[.25,62,.8],[1.75,65,.7],[3,69,.65]],[[.5,64,.65],[2,65,.9],[3.25,69,.5]],[[.25,65,.8],[1.75,69,.7],[3,72,.65]],[[.5,70,.65],[2,67,.9],[3.25,64,.5]],
       [[.25,69,.8],[1.75,70,.7],[3,74,.65]],[[.5,76,.65],[2,74,.9],[3.25,69,.5]],[[.25,72,.8],[1.75,67,.7],[3,64,.65]],[[.5,67,.65],[2,64,.9],[3.25,61,.5]],
       [[.25,74,.8],[1.75,77,.7],[3,76,.65]],[[.5,74,.65],[2,72,.9],[3.25,69,.5]],[[.25,70,.8],[1.75,69,.7],[3,65,.65]],[[.5,67,.65],[2,62,.9],[3.25,58,.5]],
       [[.25,65,.8],[1.75,69,.7],[3,74,.65]],[[.5,72,.65],[2,69,.9],[3.25,65,.5]],[[.25,67,.8],[1.75,62,.7],[3,58,.65]],[[.5,64,.75],[2,58,.65],[3,61,.7]]]
    ];
    const add=(bar,b,type,data)=>score.push({beat:bar*4+b,bar,type,...data});
    for(let movement=0;movement<3;movement++)for(let local=0;local<16;local++) {
      const bar=movement*16+local,[rootNote,notes]=harmony[movement][local];
      const next=local===15?harmony[(movement+1)%3][0][0]:harmony[movement][local+1][0];
      add(bar,movement===1?.12:0,'piano',{notes,length:movement===1?2.8:movement===2?1.45:1.9,velocity:movement===1?.47:.53});
      if(movement!==1)add(bar,movement===0?2.625:2.5,'piano',{notes:notes.slice(1),length:1.05,velocity:movement===0?.32:.36});
      add(bar,.012,'bass',{note:rootNote,length:movement===1?3.55:.92,velocity:movement===1?.48:.63,soft:movement===1});
      if(movement!==1) {
        add(bar,movement===0?1.625:1.5,'bass',{note:rootNote+7,length:.52,velocity:.4});
        add(bar,2,'bass',{note:rootNote+(local%4===2?12:0),length:.8,velocity:.51});
        add(bar,3.5,'bass',{note:next+(next>=rootNote?-1:1),length:bar===47?.9:.36,velocity:bar===47?.48:.35});
      }
      hooks[movement][local].forEach(([b,n,length],i)=>add(bar,b,'melody',{note:n,length,velocity:(movement===1?.56:.66)*(i?.86:1)}));
      const brushes=movement===0?[.125,1,1.625,2.125,3,3.625]:movement===1?[1.5,3.5]:[.5,1.5,2.5,3.5];
      brushes.forEach((b,i)=>add(bar,b,'brush',{velocity:movement===1?.22:i%3===1?.42:.27}));
      if(movement===1||movement===2&&local>=8)add(bar,.06,'strings',{
        // Carry common A/C/E tones into the Dm9 restart, rather than a silent gap.
        notes:bar===47?[57,60,64]:movement===1?[notes[1],notes[2],notes[3]]:[notes[0]+12,notes[2],notes[3]],
        length:bar===47?4.8:3.7,velocity:movement===1?.54:.34});
      if(movement===2) {
        // 3+3+2 accents in a quiet, low-register eighth-note figure, not a dance lead.
        const cell=[notes[0],notes[2],notes[1],notes[3],notes[2],notes[1],notes[3],notes[1]];
        for(let i=0;i<8;i++)add(bar,i*.5+.025,'pulse',{note:cell[(i+local%2*2)%8]-12,length:.32,velocity:[0,3,6].includes(i)?.3:.19});
      }
    }
    score.sort((a,b)=>a.beat-b.beat);
    return {beat,loopBeats:192,score,play(graph,event,at) {
      const type=event.type,vel=event.velocity,length=(event.length||.2)*beat;
      const v=voice(graph,'music',at,type==='piano'?-.19:type==='melody'?.2:type==='strings'?-.07:type==='pulse'?.12:0,
        type==='piano'?.26:type==='melody'?.32:type==='strings'?.23:.025);
      if(type==='piano'||type==='melody') {
        const notes=event.notes||[event.note],level=vel/Math.sqrt(notes.length);
        for(let i=0;i<notes.length;i++) {
          const t=at+i*.009;
          tone(graph,v,t,notes[i],length,level*.29,'piano',type==='piano'?1450:1850,.012,.46);
          tone(graph,v,t,notes[i]+12.01,length*.6,level*.016,'sine',2100,.01,.3);
        }
      } else if(type==='bass') {
        if(event.soft)expandedBass(graph,v,at,event.note,vel,length,'subtle_sub');
        else bass(graph,v,at,event.note,vel*.78,length);
      } else if(type==='strings')blackjackStrings(graph,v,at,event.notes,vel,length);
      else if(type==='pulse') {
        tone(graph,v,at,event.note,length,vel*.16,'triangle',850,.012,.38);
        tone(graph,v,at,event.note+12.02,length*.65,vel*.026,'sine',1100,.01,.25);
      } else noise(graph,v,at,.18,vel*.105,1900,.55,false);
    }};
  }
  const blackjackPiece=blackjackComposition(),blackjackCompositions=Object.freeze(Object.fromEntries(TRACKS.map(t=>[t.id,blackjackPiece])));
  const ARRANGEMENTS=Object.freeze({table:Object.freeze(tableCompositions),boss:Object.freeze(bossCompositions),
    final_boss:Object.freeze(finalCompositions),last_chance:Object.freeze(lastChanceCompositions),frenzy:frenzyCompositions,blackjack:blackjackCompositions,
    celestial_pack:standardPackCompositions,arcana_pack:standardPackCompositions,spectral_pack:standardPackCompositions,bug_pack:standardPackCompositions,standard_pack:standardPackCompositions});
  // Transient Emerald tables override the selected music, never its preference.
  // Baccarat reuses the complete authored Moonlit Baccarat program, including at
  // levels where its catalog selection retires. Standalone audio has a soft
  // original F-minor lounge fallback; neither path depends on the poker scene.
  function baccaratComposition() {
    if (tableCompositions.baccarat_moon) return tableCompositions.baccarat_moon;
    const beat=60/86,score=[];
    const harmony=[[41,[56,60,63,67]],[37,[56,60,63,65]],[44,[55,60,63,67]],[39,[55,58,61,65]],
      [34,[56,60,63,67]],[36,[58,61,64,67]],[41,[56,60,63,68]],[40,[55,59,62,65]]];
    const hook=[[72,75],[77,72],[79,75],[73,70],[75,79],[76,73],[80,75],[74,71]];
    const add=(bar,b,type,data)=>score.push({beat:bar*4+b,bar,type,...data});
    for(let bar=0;bar<16;bar++) {
      const [rootNote,notes]=harmony[bar%8];
      add(bar,0,'chord',{notes,length:2.9,velocity:.36});
      add(bar,3,'chord',{notes:notes.slice(1),length:.8,velocity:.23});
      add(bar,.02,'bass',{note:rootNote,length:2.7,velocity:.52});
      [1,2.667].forEach((b,i)=>add(bar,b,'melody',{note:hook[bar%8][i]+(bar>=8&&bar%4===0?12:0),length:1.1,velocity:.48}));
      add(bar,2,'brush',{velocity:.18});
      [.667,2.667].forEach(b=>add(bar,b,'shaker',{velocity:.09}));
    }
    score.sort((a,b)=>a.beat-b.beat);
    return {beat,loopBeats:64,score,play(graph,event,at) {
      const v=voice(graph,'music',at,event.type==='chord'?-.18:event.type==='melody'?.2:0,.25);
      if(event.type==='chord'||event.type==='melody')instrument(graph,v,at,event.notes||[event.note],
        event.velocity,event.length*beat,event.type==='chord'?'rhodes':'glass');
      else if(event.type==='bass')expandedBass(graph,v,at,event.note,event.velocity,event.length*beat,'subtle_sub');
      else expandedDrum(graph,v,at,event.type,event.velocity);
    }};
  }
  // Stillwater Predictions: one original 16-bar D-major/add9 ambient loop for
  // both participants. Slow overlapping pads, rounded roots and sparse replies;
  // no drum grid, competitive layers, random events, turn cues or Frenzy variation.
  function ambientPad(graph, v, at, notes, velocity, length) {
    const ctx=graph.ctx,gain=v.own(ctx.createGain()),filter=v.own(ctx.createBiquadFilter());
    const end=at+length,level=.065*velocity/Math.sqrt(notes.length);
    gain.gain.setValueAtTime(0,at);gain.gain.linearRampToValueAtTime(level,at+Math.min(.9,length*.24));
    gain.gain.linearRampToValueAtTime(level*.85,at+length*.68);gain.gain.linearRampToValueAtTime(0,end);
    filter.type='lowpass';filter.frequency.value=1250;filter.Q.value=.45;filter.connect(gain);gain.connect(v.output);
    for(const note of notes)for(const [shape,cents,weight]of [['sine',-2,.82],['triangle',2,.18]]) {
      const osc=ctx.createOscillator(),mix=v.own(ctx.createGain());mix.gain.value=weight;
      osc.type=shape;osc.frequency.setValueAtTime(hz(note),at);osc.detune.setValueAtTime(cents,at);
      osc.connect(mix);mix.connect(filter);v.source(osc,at,end+.012);
    }
  }
  function highLowComposition() {
    const beat=60/60,score=[];
    const harmony=[
      [38,[54,57,61,64]],[33,[55,59,62,66]],[35,[54,57,61,62]],[31,[54,57,59,62]],
      [30,[54,57,61,64]],[40,[55,59,62,66]],[31,[57,59,62,64]],[33,[52,59,62,64]],
      [36,[55,59,62,64]],[35,[55,57,62,66]],[40,[55,59,62,67]],[33,[55,59,62,66]],
      [38,[54,57,61,64]],[31,[54,57,59,62]],[40,[55,59,62,66]],[33,[57,59,62,64]]
    ];
    const hook=[[69,73],[71],[66,69],[67],[69,76],[71],[74,76],[71],
      [72,76],[74],[71,67],[69],[73,76],[74],[71,69],[64]];
    const add=(bar,b,type,data)=>score.push({beat:bar*4+b,bar,type,...data});
    for(let bar=0;bar<16;bar++) {
      const [rootNote,notes]=harmony[bar];
      // The last sus/add9 pad shares A/E with the restart and crosses the seam.
      add(bar,0,'ambient_pad',{notes,length:4.8,velocity:.56});
      add(bar,.04,'ambient_root',{note:rootNote,length:3.9,velocity:.44});
      hook[bar].forEach((note,i)=>add(bar,i?2.85:1.15,'ambient_note',{note,length:2.1,velocity:i?.38:.46}));
    }
    score.sort((a,b)=>a.beat-b.beat);
    return {beat,loopBeats:64,score,play(graph,event,at) {
      const type=event.type,length=event.length*beat,vel=event.velocity;
      const v=voice(graph,'music',at,type==='ambient_note'?.16:type==='ambient_pad'?-.12:0,type==='ambient_pad'?.48:.28);
      if(type==='ambient_pad'||type==='ambient_root')ambientPad(graph,v,at,event.notes||[event.note],vel,length);
      else {
        tone(graph,v,at,event.note,length,vel*.09,'sine',1600,.12,.7);
        tone(graph,v,at,event.note+12.01,length*.72,vel*.012,'sine',1900,.08,.5);
      }
    }};
  }
  const CHILL_TABLE_COMPOSITIONS=Object.freeze({baccarat:baccaratComposition(),'high-low':highLowComposition(),poker:pokerComposition()});

  // Quiet Reels: original A-major/F-sharp-minor 16-bar, 72-BPM felt-lounge score.
  // Tiny reel/detent clusters occur once per four bars, not on a casino-effects
  // timer. They live on the music bus and inherit its scheduler, mute and pause.
  function pokerComposition() {
    const beat=60/72,score=[];
    const harmony=[
      [45,[52,56,59,61]],[42,[52,57,61,64]],[38,[54,57,61,64]],[40,[56,59,62,66]],
      [45,[52,56,61,64]],[37,[52,56,59,64]],[38,[54,57,59,64]],[40,[54,57,59,64]],
      [42,[52,57,61,64]],[35,[54,57,61,64]],[38,[54,57,61,66]],[40,[56,59,62,66]],
      [45,[52,56,59,64]],[38,[54,57,61,64]],[40,[54,57,59,64]],[40,[56,59,61,64]]
    ];
    const hook=[[64,68],[69],[66,64],[62],[61,64],[68],[66,69],[64],
      [69,73],[71],[69,66],[68],[64,68],[66],[64,62],[61]];
    const add=(bar,b,type,data)=>score.push({beat:bar*4+b,bar,type,...data});
    for(let bar=0;bar<16;bar++) {
      const [rootNote,notes]=harmony[bar];
      add(bar,.04,'felt_chord',{notes,length:3.25,velocity:bar%4===0?.38:.32});
      add(bar,.02,'felt_bass',{note:rootNote,length:2.9,velocity:.36});
      if(bar%2===0)add(bar,2.65,'felt_bass',{note:rootNote+7,length:1.05,velocity:.22});
      hook[bar].forEach((note,i)=>add(bar,i?2.75:1.25,'felt_note',{note,length:i?1.05:1.5,velocity:i?.32:.4}));
      if(bar%2===0)add(bar,0,'felt_pad',{notes:notes.slice(1),length:8.3,velocity:.3});
      add(bar,2.05,'felt_brush',{velocity:.085});
      if(bar%4===2)add(bar,2.5,'reel',{velocity:.13});
    }
    score.sort((a,b)=>a.beat-b.beat);
    return {beat,loopBeats:64,score,play(graph,event,at) {
      const type=event.type,vel=event.velocity,length=(event.length||.2)*beat;
      const v=voice(graph,'music',at,type==='felt_chord'?-.18:type==='felt_note'?.19:type==='reel'?-.25:0,
        type==='felt_note'?.3:type==='felt_pad'?.38:type==='reel'?.025:.14);
      if(type==='felt_chord') {
        const level=vel/Math.sqrt(event.notes.length);
        event.notes.forEach((note,i)=>tone(graph,v,at+i*.012,note,length,level*.18,'piano',1450,.02,.42));
      } else if(type==='felt_note') {
        tone(graph,v,at,event.note,length,vel*.11,'sine',1800,.024,.5);
        tone(graph,v,at,event.note+12.01,length*.55,vel*.012,'sine',2400,.015,.3);
      } else if(type==='felt_bass')expandedBass(graph,v,at,event.note,vel*.65,length,'subtle_sub');
      else if(type==='felt_pad')ambientPad(graph,v,at,event.notes,vel,length);
      else if(type==='reel') {
        // A soft wooden pawl, two filtered detents and a rounded tine; no jackpot,
        // continuous spinning loop, crowd recording or reward/selection callback.
        for(const [i,offset]of [0,.12,.27].entries()) {
          const level=vel*(i===2?.7:1);
          noise(graph,v,at+offset,.045,level*.052,1050+i*170,.7,false);
          tone(graph,v,at+offset,57+i*7,.055,level*.042,'triangle',1350,.006,.25);
        }
        tone(graph,v,at+.31,76,.22,vel*.025,'sine',1700,.012,.3);
      } else noise(graph,v,at,.18,vel*.075,1750,.55,false);
    }};
  }

  // Actual Level 37 is decided by the caller, never by audio reading a profile.
  // This strict, transient option selects an independent score. The original
  // arrangements/DSP above remain exact for false, and for every nonboss scene.
  const bossScene = value => value === 'boss' || value === 'final_boss';
  // One scene override, decided per call: a boss blind at player level 50+ plays the
  // verified boss MP3 instead of the user's selection. Every other scene and every
  // level below 50 keeps the exact previous id, so the swap is a no-op there.
  function bossMusicFor(value, level) {
    return !!(BOSS_MUSIC_ID && bossScene(value) && actualPlayerLevel(level) >= BOSS_MUSIC_LEVEL);
  }
  function musicTrackId() { if(scene==='frenzy') return 'frenzy_recording'; if(RECORDED_PACK_SCENES.includes(scene)) return scene; if(sadHands && SAD_SCENES.includes(scene)) return SAD_TRACK_ID; return bossMusicFor(scene, prefs.playerLevel) ? BOSS_MUSIC_ID : prefs.track; }
  function dramaStrings(graph, v, at, notes, velocity, length, bright) {
    const ctx=graph.ctx, gain=v.own(ctx.createGain()), filter=v.own(ctx.createBiquadFilter());
    const end=at+length, level=.115*velocity/Math.sqrt(notes.length);
    gain.gain.setValueAtTime(0,at);
    gain.gain.linearRampToValueAtTime(level,at+Math.min(.3,length*.2));
    gain.gain.linearRampToValueAtTime(level*.86,at+length*.7);
    gain.gain.exponentialRampToValueAtTime(.00001,end-.04);gain.gain.linearRampToValueAtTime(0,end);
    filter.type='lowpass';filter.Q.value=.45;
    filter.frequency.setValueAtTime(bright?1050:520,at);
    filter.frequency.linearRampToValueAtTime(bright?2300:1200,at+length*.62);
    filter.frequency.linearRampToValueAtTime(650,end);
    filter.connect(gain);gain.connect(v.output);
    for(const note of notes)for(const [shape,cents,mix]of [['triangle',-4,.72],['sawtooth',4,.28]]) {
      const osc=ctx.createOscillator(),weight=v.own(ctx.createGain());weight.gain.value=mix;
      osc.type=shape;osc.frequency.setValueAtTime(hz(note),at);osc.detune.setValueAtTime(cents,at);
      osc.connect(weight);weight.connect(filter);v.source(osc,at,end+.012);
    }
  }
  function dramaticBossComposition(metadata, harmony, final, identity, palette) {
    // Keep the exact old tempo, including the licensed recording's pitch/rate.
    // Four authored acts: threat (pedal/chromatic descent), pursuit (the chosen
    // piece's root journey), suspended bridge, then minor/dominant reckoning.
    // The final version answers the descending calls with a rising high line,
    // a V-to-i arrival and a timpani roll, not a global speed/volume increase.
    const tempo=isRecording(metadata.id)?recordingRate(final?'final_boss':'boss'):(final?.93:.86);
    const beat=60/(metadata.bpm*tempo),score=[],key=((harmony[0][0]%12)+12)%12;
    const roots=[key,key-1,key+8,key+7,...[4,5,6,7].map(i=>harmony[i%harmony.length][0]),
      key+5,key+6,key+8,key+7,key,key+8,key+5,key+7];
    const cells=[[0,7,12,3,7,14,12,7],[0,3,7,12,10,7,3,2],
      [0,7,10,12,7,3,2,7],[0,5,7,12,14,12,7,2]];
    const calls=[[7,10,14,12,7,3],[12,7,3,2,7,10],[3,7,14,12,10,7],[14,12,7,5,3,2]];
    const cell=cells[identity%4],call=calls[identity%4];
    const add=(bar,b,type,data)=>score.push({beat:bar*4+b,bar,type,...data});
    for(let bar=0;bar<16;bar++) {
      const act=bar>>2,rootNote=24+((roots[bar]%12+12)%12),dominant=bar%4===3;
      const colour=dominant?[0,4,7,10]:bar===9?[0,3,6,9]:bar%4===1?[0,5,7,14]:[0,3,7,14];
      const notes=colour.map(n=>rootNote+24+n),lift=[.48,.56,.36,.62][act];
      add(bar,0,'drama_strings',{notes,length:bar===15&&final?2.9:3.85,velocity:lift,bright:act===3});
      // Long strings and short bow strokes have independent phrasing/envelopes.
      const steps=act===2?(bar===8?[0,3]:[0,1.5,2.5,3.5]):[0,.5,1,1.5,2,2.5,3,3.5];
      steps.forEach((b,i)=>{
        const index=(i+(bar%2)*2+identity%3)%8,interval=cell[index];
        const pitch=dominant&&interval===3?4:dominant&&interval===14?13:interval;
        add(bar,b+.025,'drama_ostinato',{note:rootNote+12+pitch+(act===3&&i%3===2?12:0),
          length:act===2?.48:.29,velocity:lift*([0,3,6].includes(i)?.9:.62),bright:act>=1});
      });
      add(bar,.01,'drama_bass',{note:rootNote,length:act===2?2.7:1.7,velocity:act===2?.48:.67});
      if(bar!==8)add(bar,act===0?2.5:2,'drama_bass',{note:rootNote+(bar%2?7:0),length:1.25,velocity:.48});
      // A phrase-ending semitone pickup leads into the next bass root.
      if(dominant)add(bar,3.5,'drama_bass',{note:24+((roots[(bar+1)%16]+11)%12+12)%12,length:.36,velocity:.38});
      const callBeats=act===0?[.75,2.25]:act===1?[.5,1.75,3]:act===2?[1,2.75]:[.25,1.5,2.75];
      callBeats.forEach((b,i)=>add(bar,b,'drama_call',{
        note:rootNote+24+call[(bar*2+i+identity)%call.length],length:act===2?.9:.62,
        velocity:act===0?.38:act===3?.55:.46,palette:act===0?'muted_brass':act===2?'glass':i%2?palette:'brass'}));
      if(act===1||act===3)add(bar,2.25,'drama_answer',{
        notes:[rootNote+19,rootNote+(dominant?28:27)],length:.85,velocity:act===3?.42:.32});
      // The bridge deliberately removes the dance pulse before its rebuild.
      const hits=bar===8?[0]:act===2?[0,2.75]:act===0?[0,2.5]:[0,1.5,2.75];
      hits.forEach((b,i)=>add(bar,b,'drama_taiko',{note:rootNote+12-(i%2?5:0),velocity:i?.45:.6}));
      if(bar!==8)for(const b of act===0?[3]:act===2?[3.25]:[1,3])add(bar,b,'drama_snare',{velocity:act===3?.44:.3});
      if(act!==2)for(const b of act===0?[.75,2.25,3.5]:[.5,1.5,2.5,3.5])add(bar,b,'drama_tick',{velocity:.18});
      if([0,4,12].includes(bar))add(bar,0,'drama_surge',{note:rootNote+24,velocity:bar===12?.5:.32});
      if(dominant) {
        const fill=final&&bar===15?[2.5,2.75,3,3.1667,3.3333,3.5,3.6667,3.8333]:[3,3.25,3.5,3.75];
        fill.forEach((b,i)=>add(bar,b,'drama_fill',{
          note:rootNote+24-[0,5,7,12][i%4],length:.2,velocity:.28+i/fill.length*.22,snare:i%3===2}));
      }
      if(final&&bar>=12) {
        const rise=[[0,3,7,12],[2,7,10,14],[3,7,12,15],[11,14,19,12]][bar-12];
        [.5,1.5,2.5,3.5].forEach((b,i)=>add(bar,b,'drama_climax',{
          note:bar===15&&i===3?key+72:rootNote+36+rise[i],length:.7,velocity:.43+i*.025}));
        if(bar===15) {
          add(bar,3,'drama_strings',{notes:[key+48,key+51,key+55,key+62],length:.94,velocity:.58,bright:true});
          add(bar,3,'drama_bass',{note:key+24,length:.94,velocity:.63});
          add(bar,3,'drama_surge',{note:key+60,velocity:.38});
        }
      }
    }
    score.sort((a,b)=>a.beat-b.beat);
    return {beat,loopBeats:64,score,play(graph,event,at) {
      const type=event.type,vel=event.velocity,length=(event.length||.3)*beat;
      const pan=type==='drama_strings'?-.15:type==='drama_ostinato'?-.27:type==='drama_call'?.23:type==='drama_climax'?.3:type==='drama_answer'?-.3:0;
      const wet=type==='drama_strings'?.26:type==='drama_call'||type==='drama_climax'?.27:type==='drama_answer'?.18:.035;
      const v=voice(graph,'music',at,pan,wet);
      if(type==='drama_strings')dramaStrings(graph,v,at,event.notes,vel,length,event.bright);
      else if(type==='drama_ostinato') {
        tone(graph,v,at,event.note,length,vel*.19,'triangle',event.bright?1750:950,.009,.32);
        tone(graph,v,at,event.note+12.02,length*.65,vel*.038,'sawtooth',1900,.008,.22);
      } else if(type==='drama_bass') {
        tone(graph,v,at,event.note,length,vel*.33,'sine',0,.018,.7);
        tone(graph,v,at,event.note+12,length*.8,vel*.075,'triangle',700,.012,.45);
      } else if(type==='drama_call')instrument(graph,v,at,[event.note],vel*.8,length,event.palette);
      else if(type==='drama_answer')instrument(graph,v,at,event.notes,vel,length,'muted_brass');
      else if(type==='drama_climax') {
        tone(graph,v,at,event.note,length,vel*.11,'triangle',2600,.045,.72);
        tone(graph,v,at,event.note-.045,length,vel*.045,'sawtooth',1950,.04,.6);
        tone(graph,v,at,event.note-12,length*.8,vel*.055,'sine',2100,.03,.6);
      } else if(type==='drama_taiko'||type==='drama_fill') {
        const duration=type==='drama_fill'?.25:.5;
        const osc=tone(graph,v,at,event.note,duration,vel*.26,'sine',1100,.008,.26);
        osc.frequency.setValueAtTime(hz(event.note+4),at);
        osc.frequency.exponentialRampToValueAtTime(hz(event.note),at+.095);
        noise(graph,v,at,.075,vel*.04,550,.65,false);
        if(event.snare)noise(graph,v,at,.14,vel*.12,1800,.65,false);
      } else if(type==='drama_snare') {
        noise(graph,v,at,.17,vel*.15,1500,.6,false);
        tone(graph,v,at,48,.12,vel*.1,'triangle',1100,.004);
      } else if(type==='drama_tick')noise(graph,v,at,.07,vel*.1,4400,.5,true);
      else if(type==='drama_surge') {
        noise(graph,v,at,.85,vel*.12,3600,.55,true);
        tone(graph,v,at,event.note,.8,vel*.07,'sine',2400,.012,.25);
      }
    }};
  }
  const dramaticBossCompositions={},dramaticFinalCompositions={};
  // Function declarations are hoisted; the recording test here has no I/O.
  TRACKS.forEach((metadata,index)=>{
    const id=isRecording(metadata.id)?recordingFor(metadata.id).fallback:metadata.id;
    const harmony=oldHarmony[id]||MUSIC_DATA.scores[id].harmony;
    const definition=MUSIC_DATA&&MUSIC_DATA.scores[id];
    const palette=definition?definition.palette.lead:
      ({poker_lounge:'soft_piano',casino_lounge:'rhodes',starlight_felt:'glass',copper_groove:'clav'})[id];
    dramaticBossCompositions[metadata.id]=dramaticBossComposition(metadata,harmony,false,index,palette);
    dramaticFinalCompositions[metadata.id]=dramaticBossComposition(metadata,harmony,true,index,palette);
  });
  const DRAMATIC_ARRANGEMENTS=Object.freeze({boss:Object.freeze(dramaticBossCompositions),final_boss:Object.freeze(dramaticFinalCompositions)});
  function isRecording(id) { return RECORDING_BY_ID.has(id); }
  function effectiveId(id, ready) { return isRecording(id) && !ready ? recordingFor(id).fallback : id; }
  // No new arrangement synthesized from a filename; use the existing beat grid for transport only.
  const ADDED_COMPOSITION = Object.freeze({score:[],beat:BEAT,loopBeats:64,play(){}});
  function compositionFor(id, scene, ready, bossDrama) {
    if (sadHands && SAD_SCENES.includes(scene)) return tableCompositions[SAD_TRACK_ID];
    if (scene === 'standard_pack') return packMega ? standardPackMegaPiece : standardPackPiece;
    if (RECORDED_PACK_SCENES.includes(scene)) return ready ? silentComposition : standardPackPiece;
    if (scene === 'frenzy') return ready ? silentComposition : frenzyPiece;
    if (ADDED_IDS.has(id)) {
      if (scene==='frenzy' || scene==='blackjack') id=DEFAULTS.track;
      else if (ready && recordingScene(scene)) return ADDED_COMPOSITION;
    }
    if (chillTableScene(scene)) return CHILL_TABLE_COMPOSITIONS[scene];
    if(CHIP_IDS.has(id)&&recordingScene(scene))return CHIP_COMPOSITIONS[id];
    if(CHIP_IDS.has(id))id=DEFAULTS.track;
    const arrangements=bossDrama===true&&bossScene(scene)?DRAMATIC_ARRANGEMENTS:ARRANGEMENTS;
    return arrangements[scene][effectiveId(id,ready)];
  }

  const MAX_ASSET_BYTES=12*1024*1024, MAX_DATA_URL=18*1024*1024;
  const MAX_DECODE_SECONDS=420, MAX_DECODE_SAMPLES=45000000;
  // One native fetch/decode lease across realtime and explicit offline previews.
  // A timeout cannot cancel native decodeAudioData: keep the lease until it really
  // settles, so rapid selections/timeouts cannot allocate parallel full-song buffers.
  let activeDecode = null;
  function localAssetUrl(metadata) {
    const catalog=root.BOMusicAssets, embedded=!metadata.integrity && catalog && catalog[metadata.id];
    const value=typeof embedded==='string'?embedded:metadata.src;
    if(typeof value!=='string' || value.length>MAX_DATA_URL) throw new Error('asset_size_limit');
    if(/^data:audio\/(mpeg|mp3|wav|wave|x-wav);base64,/i.test(value)) return value;
    if(value!==metadata.src || !root.document || !root.location) throw new Error('local_asset_only');
    const url=new URL(value,root.document.baseURI);
    if(!['http:','https:'].includes(url.protocol) || url.origin!==root.location.origin) throw new Error('file_asset_requires_embedded_data');
    return url.href;
  }
  async function boundedAssetBytes(response) {
    const declared=Number(response.headers && response.headers.get('content-length'));
    if(declared>MAX_ASSET_BYTES) {
      if(response.body) try { await response.body.cancel(); } catch (_) {}
      throw new Error('asset_size_limit');
    }
    if(response.body && typeof response.body.getReader==='function') {
      const reader=response.body.getReader(), chunks=[];let total=0;
      try {
        for(;;) {
          const part=await reader.read();if(part.done)break;
          total+=part.value.byteLength;
          if(total>MAX_ASSET_BYTES) { await reader.cancel();throw new Error('asset_size_limit'); }
          chunks.push(part.value);
        }
      } finally { reader.releaseLock(); }
      const bytes=new Uint8Array(total);let offset=0;
      for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
      return bytes.buffer;
    }
    return response.arrayBuffer();
  }
  function decodeRecording(ctx, metadata, hooks) {
    if(activeDecode) return Promise.reject(new Error('asset_decode_busy'));
    const observe=hooks || {}, controller=typeof root.AbortController==='function'?new root.AbortController():null;
    const job={id:metadata.id,expired:false,controller};activeDecode=job;
    let resolveResult,rejectResult;
    const result=new Promise((resolve,reject)=>{resolveResult=resolve;rejectResult=reject;});
    const fail=error=>{if(observe.failure)observe.failure(error);rejectResult(error);};
    job.timeout=root.setTimeout(()=>{
      job.expired=true;if(controller)controller.abort();fail(new Error('asset_timeout'));
    },20000);
    const work=(async()=>{
      // AudioContext resamples to its own rate. Reject known oversized target PCM
      // before native allocation (e.g. a high-rate 96-kHz context for George).
      if(Number.isFinite(ctx.sampleRate) && metadata.duration*ctx.sampleRate*2>MAX_DECODE_SAMPLES)
        throw new Error('asset_decode_limit');
      const url=localAssetUrl(metadata);
      if(typeof root.fetch!=='function') throw new Error('asset_fetch_unavailable');
      const response=await root.fetch(url,{credentials:'omit',redirect:'error',...(metadata.onlineRecording?{cache:'no-store'}:{}),...(metadata.integrity?{integrity:metadata.integrity}:{}),...(controller?{signal:controller.signal}:{})});
      if(job.expired)throw new Error('asset_timeout');
      if(!response.ok) throw new Error('asset_read_failed');
      const bytes=await boundedAssetBytes(response);
      if(job.expired)throw new Error('asset_timeout');
      if(!bytes.byteLength || bytes.byteLength>MAX_ASSET_BYTES) throw new Error('asset_size_limit');
      if(observe.decoding)observe.decoding();
      const buffer=await ctx.decodeAudioData(bytes);
      if(!buffer || !Number.isFinite(buffer.duration) || !Number.isInteger(buffer.numberOfChannels) ||
        buffer.numberOfChannels<1 || buffer.numberOfChannels>2 || buffer.duration>MAX_DECODE_SECONDS ||
        buffer.duration<1 || !Number.isFinite(buffer.length) || buffer.length<1 ||
        buffer.length*buffer.numberOfChannels>MAX_DECODE_SAMPLES) throw new Error('asset_decode_limit');
      return buffer;
    })();
    const finish=()=>{
      root.clearTimeout(job.timeout);if(activeDecode===job)activeDecode=null;
      pumpRecording();notifyStatus();
    };
    work.then(buffer=>{
      if(!job.expired){if(observe.success)observe.success(buffer);resolveResult(buffer);}
    },error=>{if(!job.expired)fail(error);}).then(finish,finish);
    return result;
  }
  // New MP3 path only. The protected M4A and earlier embedded/recorded loaders are unchanged.
  function addedAssetURL(metadata) {
    if (!/^audio\/r174\/[a-z0-9-]+\.mp3$/.test(metadata.src) || !root.document || !root.location) throw new Error('local_asset_only');
    const url = new URL(metadata.src,root.document.baseURI);
    if (!/^https?:$/.test(url.protocol) || url.origin!==root.location.origin || url.search || url.hash || url.username || url.password) {
      throw new Error('local_asset_only');
    }
    return url.href;
  }
  async function loadAddedMP3(ctx, metadata, signal, valid, decoding) {
    const short = metadata.role!=='background'&&metadata.role!=='boss', maxDuration = short ? 2 : MAX_DECODE_SECONDS;
    const maxSamples = short ? 384000 : MAX_DECODE_SAMPLES;
    if (!Number.isFinite(ctx.sampleRate) || metadata.duration > maxDuration ||
        (metadata.duration+.05)*ctx.sampleRate*metadata.channels > maxSamples) throw new Error('asset_decode_limit');
    if (typeof root.fetch!=='function') throw new Error('asset_fetch_unavailable');
    const url = addedAssetURL(metadata);
    // The browser's ordinary HTTP cache may answer. The SHA-256 check is the same for
    // every answer; a stored copy that fails it is replaced by one fresh download.
    const read = async cache => AUDIO_ADDITIONS.readVerifiedMP3(await root.fetch(url,{method:'GET',cache,credentials:'omit',redirect:'error',signal}),url,metadata,signal);
    let bytes;
    try { bytes = await read('default'); }
    catch (error) {
      if (signal.aborted || !/^asset_(?:integrity_mismatch|size_limit|read_failed)$/.test(error?.message)) throw error;
      bytes = await read('reload');
    }
    if (signal.aborted || !valid()) throw new Error('asset_cancelled');
    decoding?.();
    const buffer = await ctx.decodeAudioData(bytes);
    if (signal.aborted || !valid()) throw new Error('asset_cancelled');
    if (!buffer || buffer.numberOfChannels!==metadata.channels || !Number.isSafeInteger(buffer.length) || buffer.length<1 ||
        buffer.length*buffer.numberOfChannels>maxSamples || !Number.isFinite(buffer.duration) ||
        buffer.duration < (short?.05:1) || buffer.duration>maxDuration) throw new Error('asset_decode_limit');
    return buffer;
  }
  function decodeAddedRecording(ctx, metadata, hooks) {
    if (activeDecode) return Promise.reject(new Error('asset_decode_busy'));
    const controller = new root.AbortController();
    const job = {id:metadata.id,addedRealtime:!!hooks};
    activeDecode = job;
    let resolve,reject;
    const result = new Promise((yes,no)=>{resolve=yes;reject=no;});
    function fail(error) { hooks?.failure(error); reject(error); }
    job.cancel = reason => {
      if (controller.signal.aborted) return;
      controller.abort(); fail(new Error(reason));
    };
    const timeout = root.setTimeout(()=>job.cancel('asset_timeout'),20000);
    function finish() {
      root.clearTimeout(timeout);
      activeDecode = null;
      pumpRecording(); notifyStatus();
    }
    loadAddedMP3(ctx,metadata,controller.signal,hooks?.valid || (()=>true),hooks?.decoding).then(buffer=>{
      if (!controller.signal.aborted) { hooks?.success(buffer); resolve(buffer); }
    },error=>{if (!controller.signal.aborted) fail(error);}).then(finish,finish);
    // Timeout/transport change may reject the caller promptly, not free the native decode lease.
    return result;
  }
  function decodeChosenRecording(ctx, metadata, hooks) {
    if (!ADDED_IDS.has(metadata.id)) return decodeRecording(ctx,metadata,hooks);
    if (typeof root.AbortController!=='function') {
      const error = new Error('asset_fetch_unavailable');
      hooks?.failure(error); return Promise.reject(error);
    }
    return decodeAddedRecording(ctx,metadata,hooks);
  }
  // The boss MP3 already is boss music: no transposition, but the game speed still
  // applies exactly as it does to every other recording.
  function recordingRate(scene, id) {
    if (id === BOSS_MUSIC_ID) return gameSpeed();
    const pack=PACK_SCENES.includes(scene)&&packMega?PACK_EMPHASIS.mega.playbackRate:1;
    return pack*(scene==='last_chance'?Math.pow(2,-5/12):scene==='final_boss'?Math.pow(2,-3/12):scene==='boss'?Math.pow(2,-2/12):1)*gameSpeed();
  }
  /* The boss MP3 ships without a gapless header, so the decoded buffer carries real
     silence at the head and padding at the tail. Looping the raw buffer would insert
     that silence at every wrap, so the loop window is measured once per buffer: the
     first and last samples above -60 dBFS (41.1407 s of audible music inside a
     41.2212 s file). The seam then joins two adjacent samples of the recording. */
  const BOSS_LOOP_FLOOR = 1e-3, bossLoops = new WeakMap();
  function bossLoopRegion(buffer) {
    const cached = bossLoops.get(buffer);
    if (cached) return cached;
    let region = { start: 0, end: buffer.duration, span: buffer.duration };
    try {
      const data = buffer.getChannelData(0), frames = data.length;
      let first = 0, last = frames - 1;
      while (first < frames && Math.abs(data[first]) <= BOSS_LOOP_FLOOR) first++;
      while (last > first && Math.abs(data[last]) <= BOSS_LOOP_FLOOR) last--;
      const start = first / buffer.sampleRate, end = (last + 1) / buffer.sampleRate;
      if (end - start >= 1) region = { start, end, span: end - start };
    } catch (_) {}
    bossLoops.set(buffer, region);
    return region;
  }
  function recordingVoice(target, buffer, at, position, scene, beat, endAt, id) {
    if(!recordingScene(scene)) return null;
    if(scene==='last_chance') { const v=lastChanceRecording(target,buffer,at,position,beat,endAt);v.recordingPCM=true;return v; }
    const rate=recordingRate(scene,id), boss=id===BOSS_MUSIC_ID, region=boss?bossLoopRegion(buffer):null;
    const pack=PACK_SCENES.includes(scene), emphasis=pack&&packMega?PACK_EMPHASIS.mega:PACK_EMPHASIS.normal;
    const v=voice(target,'music',at,0,0), source=target.ctx.createBufferSource();
    source.buffer=buffer;source.loop=true;source.playbackRate.setValueAtTime(rate,at);
    if(region){source.loopStart=region.start;source.loopEnd=region.end;}
    v.recordingPCM=true;
    // The boss track is the whole score, not a bed under the dramatic arrangement.
    const level=boss?.54:scene==='table'?.54:pack?emphasis.gain:.30;
    v.output.gain.setValueAtTime(0,at);v.output.gain.linearRampToValueAtTime(level,at+.06);
    if(pack && emphasis.highShelfDb>0){
      const shelf=v.own(target.ctx.createBiquadFilter());shelf.type='highshelf';shelf.frequency.value=2200;shelf.gain.value=emphasis.highShelfDb;
      source.connect(shelf);shelf.connect(v.output);
    } else source.connect(v.output);
    v.source(source,at,endAt,region?region.start+(Math.max(0,position)*beat*rate)%region.span:(Math.max(0,position)*beat*rate)%buffer.duration);
    return v;
  }

  function lastChanceRecording(target, buffer, at, position, beat, endAt) {
    // Keep the verified local recording audible underneath the new orchestration,
    // with a five-semitone slowdown and subdued, low-passed backing.
    const rate=recordingRate('last_chance'),v=voice(target,'music',at,0,.12);
    const source=target.ctx.createBufferSource(),filter=v.own(target.ctx.createBiquadFilter());
    source.buffer=buffer;source.loop=true;source.playbackRate.setValueAtTime(rate,at);
    filter.type='lowpass';filter.frequency.value=900;filter.Q.value=.5;
    v.output.gain.setValueAtTime(0,at);v.output.gain.linearRampToValueAtTime(.13,at+.18);
    source.connect(filter);filter.connect(v.output);
    v.source(source,at,endAt,(Math.max(0,position)*beat*rate)%buffer.duration);
    return v;
  }

  function cancelKind(graph, kind, immediate) {
    if (!graph) return;
    for (const v of [...graph[kind]]) v.cancel(!!immediate);
  }
  function disposeGraph(graph) {
    if (!graph || graph.disposed) return;
    graph.disposed = true;
    for (const v of [...graph.fxAll, ...graph.musicAll]) v.cancel(true);
    for (const node of graph.nodes) disconnect(node);
    graph.nodes.length = 0; graph.noise = null; graph.pianoWave = null;
  }

  let prefs = { ...DEFAULTS }, context = null, graph = null, unlocked = false;
  let scene = 'table', activeComposition = null, activeTrackId = DEFAULTS.track, transportGeneration = 0, packMega = false, sadHands = false;
  // Runtime only, received from the same exact GO/purse witness as the economy.
  let kartTempo = null, musicKartSpeed = 1, nativeMusicBeat = 0;
  const synthKartTempo = () => !abandonedCasino && !isRecording(musicTrackId()) ? (kartTempo ?? 1) : 1;
  // At most ONE retained decoded recording. Queued/failed descriptors contain no PCM.
  let assetBuffer = null, assetBufferId = null, assetVoice = null, recordingDemand = null, offlinePreviewActive = false, addedOfflinePreview = false;
  const assetStates = new Map([...RECORDING_BY_ID.keys()].map(id=>[id,{status:'idle',error:null}]));
  function cutDecodedVoices() {
    if (graph) for (const v of graph.musicAll) if (v.recordingPCM) v.cancel(true);
  }
  const bufferFor = id => assetBufferId===id ? assetBuffer : null;
  function evictRecording() {
    if(assetBufferId && assetStates.get(assetBufferId).status==='ready')assetStates.get(assetBufferId).status='idle';
    assetBuffer=null;assetBufferId=null;
  }
  let lastStatusSignature = '';
  // Runtime-only ownership: never changes saved music IDs, volumes, mute or unlocks.
  let externalMusicActive = false, abandonedCasino = false, abandonedPaused = false;
  let abandonedBuffer = null, abandonedVoice = null, abandonedPosition = 0, musicNotBefore = 0;
  function cutAbandonedVoices() {
    if (graph) for (const v of graph.musicAll) if (v.abandonedCasino) v.cancel(true);
    musicNotBefore = 0;
  }
  let playingMusic = false, timer = null, lastContextState = 'uninitialized';
  let musicPosition = 0, baseBeat = 0, baseTime = 0, scoreIndex = 0, cycle = 0;
  let lastSfx = null, eventsTriggered = 0, resumeAttempt = null, listening = false, xpVoice = null;
  const lastCalls = new Map();
  const fxEnabled = () => prefs.sound && !prefs.muted && prefs.sfxVolume > 0;
  const musicEnabled = () => prefs.music && !prefs.muted && prefs.musicVolume > 0;
  const musicAllowed = () => !!(!externalMusicActive && !(pageAway && (abandonedCasino || ADDED_IDS.has(musicTrackId()))) &&
    !(abandonedCasino && abandonedPaused) && context && graph && unlocked && musicEnabled() && !hidden() && context.state === 'running');

  // Only one short fetch/codec lease and at most three small PCM buffers.
  // A completed warm never schedules playback. Missing/cold clips are silent at commit time.
  const samples = new Map(), unavailableSamples = new Set();
  let sampleContext = null, warmingSample = null, samplesWanted = false, pageAway = false;
  const allowPokerFX = () => !!(unlocked && graph && context?.state==='running' && fxEnabled() && !hidden() && !pageAway);
  function quietPokerSamples(drop=false) {
    samplesWanted = false;
    warmingSample?.controller.abort();
    if (graph) for (const v of graph.fxAll) if (v.pokerSample) v.cancel(true);
    if (drop) { samples.clear(); unavailableSamples.clear(); sampleContext = null; }
  }
  function warmPokerSamples() {
    if (!allowPokerFX() || !AUDIO_ADDITIONS || typeof root.AbortController!=='function') return;
    if (sampleContext!==context) {
      quietPokerSamples(true); sampleContext = context;
    }
    samplesWanted = true;
    if (warmingSample) return; // Includes an aborted decode that hasn't actually settled.
    const metadata = AUDIO_ADDITIONS.effects.find(row=>!samples.has(row.id) && !unavailableSamples.has(row.id));
    if (!metadata) return;
    const current = context, controller = new root.AbortController(), job = {controller};
    warmingSample = job;
    const valid = () => current===sampleContext && current===context && allowPokerFX() && samplesWanted;
    let timedOut = false;
    const timer = root.setTimeout(()=>{timedOut=true;controller.abort();},8000);
    loadAddedMP3(current,metadata,controller.signal,valid).then(buffer=>{
      if (valid() && !controller.signal.aborted) samples.set(metadata.id,buffer);
    },()=>{
      if (valid() && (timedOut || !controller.signal.aborted)) unavailableSamples.add(metadata.id);
    }).finally(()=>{
      root.clearTimeout(timer);
      warmingSample = null;
      if (samplesWanted) warmPokerSamples();
    });
  }
  function pokerSample(id) {
    if (!allowPokerFX() || sampleContext!==context) return false;
    const buffer = samples.get(id);
    if (!buffer) return false;
    let v;
    try {
      const at = context.currentTime+.001, source = context.createBufferSource();
      v = voice(graph,'fx',at,0,0); v.pokerSample = true;
      source.buffer = buffer; source.loop = false;
      v.output.gain.value = .64;
      source.connect(v.output); v.source(source,at,at+buffer.duration);
      if (!graph.fx.has(v)) return false;
      lastSfx = id; eventsTriggered++;
      return true;
    } catch (_) { v?.cancel(true); return false; }
  }
  function onSamplePageHide() {
    pageAway = true; quietPokerSamples();
    if (abandonedCasino || musicNotBefore) {pauseMusic();cutAbandonedVoices();notifyStatus();}
    else if (ADDED_IDS.has(musicTrackId())) { pauseMusic(); notifyStatus(); }
  }
  function onSamplePageShow() {
    pageAway = false;
    if (abandonedCasino || ADDED_IDS.has(musicTrackId())) sync(); else warmPokerSamples();
  }

  function notifyStatus() {
    if (!root.dispatchEvent || typeof root.CustomEvent !== 'function') return;
    const value = status(), signature = JSON.stringify([value.track,value.scene,value.effectiveTrack,
      value.assetStatus,value.assetError,value.playingMusic,value.licensedPlaying,value.recordingPlaying,value.contextState,value.muted,value.unlocked,
      value.fxEnabled,value.musicEnabled,value.bossDrama,value.bossDramaActive,value.playerLevel,value.externalMusicActive,value.musicVolume,value.musicDepthScale,value.abandonedCasino,value.abandonedPlaying,value.packMega,value.packEmphasisActive,value.sceneRecordingId,value.sceneAssetStatus]);
    if (signature === lastStatusSignature) return;
    lastStatusSignature = signature;
    try { root.dispatchEvent(new root.CustomEvent('bo-audio-status', { detail:value })); } catch (_) {}
  }
  function pauseMusic(abandonedRelease = .018) {
    transportGeneration++;recordingDemand=null;
    if (activeDecode?.addedRealtime) activeDecode.cancel('asset_cancelled');
    if (ADDED_IDS.has(assetBufferId)) cutDecodedVoices();
    for(const state of assetStates.values())if(state.status==='queued')state.status='idle';
    if (timer !== null) { root.clearTimeout(timer); timer = null; }
    if (playingMusic && context && activeComposition) musicPosition = Math.max(baseBeat,
      baseBeat + (context.currentTime - baseTime) / activeComposition.beat);
    if (abandonedVoice && context) {
      abandonedPosition=(abandonedPosition+Math.max(0,context.currentTime-abandonedVoice.at))%ABANDONED_CASINO.seconds;
      abandonedVoice.cancel(false,abandonedRelease);abandonedVoice=null;
    }
    playingMusic = false; assetVoice = null;
    cancelKind(graph, 'music', false);
  }
  function prepareRecording(token, current, selectedScene) {
    if(!recordingScene(selectedScene)) return;
    recordingDemand={token,current,scene:selectedScene,id:musicTrackId()};pumpRecording();
  }
  function pumpRecording() {
    const demand=recordingDemand;
    // Only a current, explicitly authorized transport demand may start/restart.
    // Cache completion by itself never creates a context, resumes or autoplays.
    if(abandonedCasino || !demand || demand.token!==transportGeneration || demand.current!==context || demand.id!==musicTrackId() ||
      demand.scene!==scene || !recordingScene(scene) || !isRecording(demand.id) || !musicAllowed())return;
    const id=demand.id,state=assetStates.get(id);
    if(bufferFor(id)) {
      if(kartTempo!==null && demand.ready && playingMusic && activeTrackId===effectiveId(id,false)) {
        // Same selected recording, newly ready. Keep the running fallback's
        // beat (including the pickup lead), and join it at native PCM rate.
        const at=Math.max(baseTime,context.currentTime+.035),track=compositionFor(id,scene,true,prefs.bossDrama);
        recordingDemand=null;musicGameSpeed=gameSpeed();musicKartSpeed=1;nativeMusicBeat=track.beat/musicGameSpeed;
        reanchorMusic(at,{...track,beat:nativeMusicBeat});activeTrackId=id;
        assetVoice=recordingVoice(graph,bufferFor(id),at,baseBeat,scene,nativeMusicBeat,at+86400);
      } else {pauseMusic();musicPosition=0;startMusic();}
      notifyStatus();return;
    }
    const added = ADDED_IDS.has(id);
    if(activeDecode || (offlinePreviewActive && (added || addedOfflinePreview))) {
      if(['idle','queued'].includes(state.status)){state.status='queued';state.error=null;}
      return;
    }
    if(!['idle','queued'].includes(state.status))return;
    if (added || ADDED_IDS.has(assetBufferId)) cutDecodedVoices();
    const valid = () => recordingDemand===demand && demand.token===transportGeneration &&
      demand.current===context && demand.id===musicTrackId() && demand.scene===scene && musicAllowed();
    evictRecording();state.status='loading';state.error=null;notifyStatus();
    decodeChosenRecording(demand.current,recordingFor(id),{
      valid,
      decoding(){state.status='decoding';notifyStatus();},
      success(buffer){
        if(musicTrackId()===id && context===demand.current && (!added || valid())) {
          evictRecording();assetBuffer=buffer;assetBufferId=id;state.status='ready';state.error=null;
          if(valid())demand.ready=true;
        } else {state.status='idle';state.error=null;}
      },
      failure(error){
        if (added && !valid()) { state.status='idle';state.error=null;return; }
        state.status='failed';const reason=error && error.message;
        state.error=['asset_size_limit','asset_decode_limit','asset_timeout','asset_read_failed','asset_decode_busy',
          'asset_fetch_unavailable','file_asset_requires_embedded_data','local_asset_only','asset_integrity_mismatch'].includes(reason)?reason:'asset_decode_failed';
        notifyStatus();
      }
    }).catch(()=>{});
  }
  function tick() {
    timer = null;
    if (!musicAllowed()) { pauseMusic(); notifyStatus(); return; }
    // Re-anchor only this music transport, preserving its musical position.
    if(gameSpeed()!==musicGameSpeed){pauseMusic();startMusic();return;}
    const now = context.currentTime, horizon = now + LOOKAHEAD;
    try {
      const speed=synthKartTempo();
      if(speed!==musicKartSpeed){
        reanchorMusic(Math.max(baseTime,now),{...activeComposition,beat:nativeMusicBeat/speed});
        musicKartSpeed=speed;
      }
      const track=activeComposition;
      if (track.score.length) {
        let count = 0;
        while (count++ < 96) {
          const event = track.score[scoreIndex], absoluteBeat = cycle * track.loopBeats + event.beat;
          const when = baseTime + (absoluteBeat - baseBeat) * track.beat;
          if (when > horizon) break;
          // Never dump a delayed tab's backlog into one loud burst.
          if (when >= now - 0.025) track.play(graph, event, Math.max(now + 0.001, when), cycle);
          if (++scoreIndex === track.score.length) { scoreIndex = 0; cycle++; }
        }
        // A throttled foreground tab can jump many bars. Re-anchor to its next event.
        const nextBeat = cycle * track.loopBeats + track.score[scoreIndex].beat;
        if (baseTime + (nextBeat - baseBeat) * track.beat < now - 0.1) locate(baseBeat + (now - baseTime) / track.beat);
      }
      const soundingId = musicTrackId();
      if (recordingScene(scene) && isRecording(soundingId) && activeTrackId === soundingId && bufferFor(soundingId) && (!assetVoice || !graph.music.has(assetVoice))) {
        assetVoice = recordingVoice(graph,bufferFor(soundingId),now+.035,baseBeat+(now-baseTime)/track.beat,
          scene,track.beat,now+86400,soundingId);
      }
      timer = root.setTimeout(tick, TICK_MS);
      if (assetVoice) notifyStatus(); // Deduped; records when its scheduled downbeat really starts.
    } catch (_) { pauseMusic(); notifyStatus(); }
  }
  function locate(position, slop = .000001) {
    const track = activeComposition;
    cycle = Math.floor(position / track.loopBeats);
    const localBeat = position - cycle * track.loopBeats;
    scoreIndex = track.score.findIndex(event => event.beat >= localBeat - slop);
    if (scoreIndex < 0) { scoreIndex = 0; cycle++; }
  }
  function reanchorMusic(at,track) {
    baseBeat+=(at-baseTime)/activeComposition.beat;baseTime=at;
    // Replan unplayed look-ahead only. Sounding notes retain their tails;
    // SFX, buses, context, the one scheduler and the song cursor stay put.
    for (const v of [...graph.music]) if(v.at>=at)v.cancel(true);
    activeComposition=track;locate(baseBeat,0);
  }
  function startMusic() {
    if (playingMusic || !musicAllowed()) return;
    if(abandonedCasino){
      cutAbandonedVoices();
      if(!abandonedBuffer)abandonedBuffer=abandonedCasinoBuffer(context);
      const v=abandonedCasinoVoice(graph,abandonedBuffer,context.currentTime+.035,abandonedPosition);
      if(!graph.music.has(v))return;
      abandonedVoice=v;activeComposition=null;activeTrackId=ABANDONED_CASINO.id;
      musicGameSpeed=1;musicKartSpeed=1;playingMusic=true;return;
    }
    // A decode completed while hidden/muted may replace an unheard fallback.
    // Start that first real recording at its beginning, but preserve subsequent
    // pauses of an already-playing recording exactly like the original tracks.
    const soundingId = musicTrackId();
    const recording=scene==='blackjack'||chillTableScene(scene)||scene==='standard_pack'?null:bufferFor(soundingId);
    if (isRecording(soundingId) && recording && activeTrackId !== soundingId) musicPosition = 0;
    activeTrackId = chillTableScene(scene)?CHILL_TABLE_TRACKS[scene].id:scene==='blackjack'?BLACKJACK_ID:scene==='standard_pack'?'standard_pack':effectiveId(soundingId,!!recording);
    musicGameSpeed=gameSpeed();musicKartSpeed=synthKartTempo();
    const originalComposition=compositionFor(soundingId,scene,!!recording,prefs.bossDrama);
    nativeMusicBeat=originalComposition.beat/musicGameSpeed;
    activeComposition={...originalComposition,beat:nativeMusicBeat/musicKartSpeed};
    baseBeat = musicPosition; baseTime = Math.max(context.currentTime + .035,musicNotBefore);
    locate(baseBeat); playingMusic = true;
    if (recordingScene(scene) && isRecording(soundingId) && recording) assetVoice = recordingVoice(graph,recording,baseTime,baseBeat,scene,activeComposition.beat,baseTime+86400,soundingId);
    tick();
    if (recordingScene(scene) && isRecording(soundingId) && !recording && assetStates.get(soundingId).status !== 'failed') prepareRecording(transportGeneration,context,scene);
  }
  function sync() {
    if (!context || !graph) return;
    ramp(graph.fxBus.gain, fxEnabled() ? prefs.sfxVolume : 0, context.currentTime, 0.025);
    ramp(graph.musicBus.gain, musicAllowed() ? prefs.musicVolume * musicDepthScale : 0, context.currentTime, 0.04);
    if (allowPokerFX()) warmPokerSamples(); else quietPokerSamples(context.state==='closed');
    if (!fxEnabled()) cancelKind(graph, 'fx', false);
    if (musicAllowed()) startMusic(); else pauseMusic();
    notifyStatus();
  }
  function onStateChange() {
    if (!context) return;
    lastContextState = context.state;
    if (context.state !== 'running') pauseMusic();
    if (context.state==='closed' && ADDED_IDS.has(assetBufferId)) evictRecording();
    sync();
  }
  function onVisibility() {
    if (hidden()) { pauseMusic(); cutAbandonedVoices(); cancelKind(graph, 'fx', false); sync(); }
    else if (unlocked && context) {
      if (context.state === 'running') sync();
      else resumeCurrent(); // Previously permitted only; a blocked Safari resume is caught.
    }
  }
  function listen() {
    if (!listening && root.document && root.document.addEventListener) {
      root.document.addEventListener('visibilitychange', onVisibility); listening = true;
      root.addEventListener?.('pagehide',onSamplePageHide);
      root.addEventListener?.('pageshow',onSamplePageShow);
    }
    if (context && context.addEventListener) context.addEventListener('statechange', onStateChange);
  }
  function setExternalMusicActive(active) {
    const next = active === true;
    if (next === externalMusicActive) return status();
    pauseMusic(); cutAbandonedVoices(); externalMusicActive = next;
    try { sync(); } catch (_) { pauseMusic(); }
    notifyStatus(); return status();
  }
  function configure(next) {
    if (!next || typeof next !== 'object') return status();
    if (Object.prototype.hasOwnProperty.call(next,'kartTempo')) {
      try {kartTempo=next.kartTempo==null?null:root.BOMarioKart?.speed(next.kartTempo)??null;}
      catch (_) {kartTempo=null;}
      // A purse-only update needs the existing synth tick, not native sync:
      // don't touch SFX, buses, permissions or recording demand.
      if (Object.keys(next).length===1) return status();
    }
    const level = Object.prototype.hasOwnProperty.call(next,'playerLevel') ? actualPlayerLevel(next.playerLevel) : prefs.playerLevel;
    const musicJoker = typeof next.musicJoker==='boolean'?next.musicJoker:prefs.musicJoker===true;
    const selected = trackId(next.track === undefined ? prefs.track : next.track,level,musicJoker);
    const selectedScene = next.scene === undefined ? scene : sceneId(next.scene);
    const selectedDrama = typeof next.bossDrama === 'boolean' ? next.bossDrama : prefs.bossDrama;
    const selectedMega = typeof next.packMega === 'boolean' ? next.packMega : packMega;
    const selectedSad = typeof next.sadHands === 'boolean' ? next.sadHands : sadHands;
    const intro = level===1 && !musicJoker && (typeof next.abandonedCasino==='boolean'?next.abandonedCasino:abandonedCasino);
    if(typeof next.abandonedPaused==='boolean')abandonedPaused=next.abandonedPaused;
    if (intro !== abandonedCasino || (!intro&&(selected !== prefs.track || selectedScene !== scene ||
        bossMusicFor(selectedScene, level) !== bossMusicFor(scene, prefs.playerLevel) ||
        (selectedDrama !== prefs.bossDrama && bossScene(selectedScene)) ||
        (selectedMega !== packMega && PACK_SCENES.includes(selectedScene)) ||
        (selectedSad !== sadHands && SAD_SCENES.includes(selectedScene))))) {
      // Stop the one scheduler and fade/stop its old voices before changing tempo.
      // startMusic's 35-ms lead clears the 22-ms voice fade; begin at bar one,
      // never reinterpret the old beat position in the new composition.
      const release=abandonedVoice && level>=2 && next.music===true && next.muted!==true && !abandonedPaused && !hidden() ? .68 : .018;
      if (abandonedVoice && !intro) musicNotBefore=context.currentTime+release+.012;
      pauseMusic(release); musicPosition = 0; scoreIndex = 0; cycle = 0;
      if (intro !== abandonedCasino) {abandonedBuffer=null;abandonedPosition=0;}
      if (graph && (intro || (selectedScene === 'blackjack' && scene !== 'blackjack') ||
          (chillTableScene(selectedScene) && selectedScene !== scene))) {
        // No poker/Frenzy/recording fade or room tail may enter these original-only
        // tables. Keep the same context, graph, music volume, buses and SFX.
        for (const v of [...graph.musicAll]) v.cancel(true);
        graph.resetMusicRoom();
      }
    }
    for (const key of ['sound', 'music', 'muted', 'bossDrama']) if (typeof next[key] === 'boolean') prefs[key] = next[key];
    for (const key of ['sfxVolume', 'musicVolume']) if (next[key] !== undefined) prefs[key] = unit(next[key], prefs[key]);
    prefs.track = selected; prefs.playerLevel = level; prefs.musicJoker = musicJoker; scene = selectedScene; abandonedCasino = intro; packMega = selectedMega; sadHands = selectedSad;
    try { sync(); } catch (_) { pauseMusic(); }
    notifyStatus();
    return status();
  }
  function settleAttempt(attempt, success) {
    if (!attempt || attempt !== resumeAttempt) return;
    root.clearTimeout(attempt.timer); resumeAttempt = null;
    const ok = !!(success && context === attempt.context && context.state === 'running' && graph);
    if (ok) { unlocked = true; try { sync(); } catch (_) { pauseMusic(); } }
    attempt.resolve(ok);
  }
  function resumeCurrent() {
    if (!context) return Promise.resolve(false);
    const current = context;
    let result;
    // Keep this call synchronous in the caller's gesture stack, including Safari.
    try { result = current.resume(); }
    catch (_) { return Promise.resolve(false); }
    try { if (!graph) graph = makeGraph(current, prefs, false); }
    catch (_) {
      Promise.resolve(result).catch(() => {});
      return close().then(() => false);
    }
    if (current.state === 'running') {
      Promise.resolve(result).catch(() => {});
      unlocked = true; sync();
      if (resumeAttempt) settleAttempt(resumeAttempt, true);
      return Promise.resolve(true);
    }
    if (!resumeAttempt) {
      let resolve;
      const promise = new Promise(done => { resolve = done; });
      const attempt = { context: current, resolve, promise, timer: null };
      attempt.timer = root.setTimeout(() => settleAttempt(attempt, false), 1800);
      resumeAttempt = attempt;
    }
    const attempt = resumeAttempt;
    Promise.resolve(result).then(() => settleAttempt(attempt, true), () => settleAttempt(attempt, false));
    return attempt.promise;
  }
  function unlock() {
    try {
      const Constructor = audioConstructor();
      if (typeof Constructor !== 'function') return Promise.resolve(false);
      // Where exposed, refuse programmatic first unlocks outside a real user activation.
      const activation = root.navigator && root.navigator.userActivation;
      if (!unlocked && activation && activation.isActive === false) return Promise.resolve(false);
      if (!context || context.state === 'closed') {
        if (context && AUDIO_ADDITIONS) {
          quietPokerSamples(true); pauseMusic();
          context.removeEventListener?.('statechange',onStateChange);
          disposeGraph(graph);graph=null;unlocked=false;abandonedBuffer=null;musicNotBefore=0;
          if (ADDED_IDS.has(assetBufferId)) evictRecording();
        }
        context = new Constructor({ latencyHint: 'interactive' });
        lastContextState = context.state; listen();
      }
      return resumeCurrent();
    } catch (_) { return Promise.resolve(false); }
  }
  function sfx(name, options) {
    if (!SFX_NAMES.has(name) || !unlocked || !graph || !context || context.state !== 'running' || !fxEnabled() || hidden()) return false;
    if (unit(options && options.intensity, 1) <= 0) return false;
    try {
      const shift = name === 'xp' ? xpSemitones(options) : 0;
      if (shift === null) return false;
      // Each edition call represents a distinct acquisition, including same-name copies.
      const edition = EDITION_SFX.includes(name);
      const now = context.currentTime, previous = edition ? undefined : lastCalls.get(name);
      if (previous !== undefined && now - previous < (COALESCE[name] || 0.028)) {
        if (name !== 'xp' || !xpVoice || shift <= xpVoice.xpSemitones) return false;
        // A higher award must not disappear behind a tiny passive tick. Before
        // the final attack, raise the SAME six oscillators (no voices/timers).
        if (now < xpVoice.at + 0.115) {
          if (!graph.fx.has(xpVoice)) return false;
          xpVoice.raiseXp(shift, now); lastSfx = name; eventsTriggered++;
          return true;
        }
        // Late higher awards get a fresh audible attack, fading the old one.
        // Starts are >=117ms apart: <=4 allocations/400ms, <=2 live voices
        // including the 22ms fade. Same/lower calls keep the full 400ms gate.
        if (graph.fx.has(xpVoice)) xpVoice.cancel(false);
      }
      const delay = edition ? clamp(number(options?.delay, 0), 0, .24) : 0;
      const played = effect(graph, name, now + 0.002 + delay, options || {});
      if (!played) return false;
      if (name === 'xp') xpVoice = played;
      if (!edition) lastCalls.set(name, now);
      lastSfx = name; eventsTriggered++;
      return true;
    } catch (_) { return false; }
  }
  function giftJingle() {
    if (!unlocked || !graph || !context || context.state !== 'running' || !fxEnabled() || hidden()) return false;
    try {
      return !!root.BOSurprise2?.giftJingle?.({ context, destination: graph.fxBus });
    } catch (_) { return false; }
  }
  function cancelEffects() {
    quietPokerSamples();
    cancelKind(graph, 'fx', false);
    lastCalls.clear(); xpVoice = null;
  }
  // New, isolated original chime. Existing coin/chip/XP voices and options above
  // are untouched. The caller confirms an actual positive award, not this layer.
  const bankrollMoneyTier=tier=>Number.isInteger(tier)&&tier>=2&&tier<=5;
  function bankrollMoneySound(target,at,options,rising,shift=0){
    // One existing bounded FX voice per change. A short filtered strike leads
    // an ascending open chime or a descending soft clack, never extra volume.
    const tier=options.bankrollTier,v=voice(target,'fx',at,0,.10),intensity=unit(options.intensity,1);
    const notes=rising?
      [[0,69,.073,.086,'triangle',3200],[.029,76,.092,.058,'sine',3100],[.058,81,.135,.035,'sine',3800],[.082,85,.110,.024,'triangle',4300],[.112,88,.096,.017,'sine',4600],[.124,93,.072,.012,'sine',4800]]:
      [[0,62,.063,.082,'triangle',2100],[.027,57,.080,.054,'triangle',1650],[.049,50,.119,.041,'sine',1300],[.072,45,.097,.021,'triangle',1200],[.094,43,.102,.015,'sine',1000],[.113,38,.090,.010,'sine',860]];
    for(const [delay,midi,length,level,shape,cutoff] of notes.slice(0,tier+1))
      tone(target,v,at+delay,midi+shift*.55,length,level*intensity,shape,cutoff,.0025,.22);
    return v;
  }
  function moneyGainSound(target, at, options) {
    const bank=options && options.bank;
    if(!Number.isFinite(bank))return null;
    const logarithm=Math.log1p(Math.max(0,bank)),shift=18*logarithm/(logarithm+20);
    if(bankrollMoneyTier(options.bankrollTier))return bankrollMoneySound(target,at,options,true,shift);
    const v=voice(target,'fx',at,0,.12),intensity=unit(options.intensity,1);
    for(const [offset,midi,length,level,shape]of [[0,67,.12,.13,'sine'],[.035,74,.14,.075,'triangle'],[.07,79,.16,.04,'sine']])
      tone(target,v,at+offset,midi+shift,length,level*intensity,shape,2200,.003,.4);
    return v;
  }
  function moneyGain(bank,tier=1) { return sfx('money_gain',bankrollMoneyTier(tier)?{bank,bankrollTier:tier}:{bank}); }
  function moneyLossSound(target,at,options) {
    if(bankrollMoneyTier(options?.bankrollTier))return bankrollMoneySound(target,at,options,false);
    const v=voice(target,'fx',at,0,.12),intensity=unit(options&&options.intensity,1);
    tone(target,v,at,64,.11,.11*intensity,'triangle',1400,.005,.3);
    tone(target,v,at+.052,57,.16,.073*intensity,'sine',1000,.005,.4);
    return v;
  }
  function moneyLoss() { return sfx('money_loss'); }
  function bankrollMoneyLoss(tier=1) { return bankrollMoneyTier(tier)?sfx('money_loss',{bankrollTier:tier}):moneyLoss(); }
  // Original positive critical-CI motif: bright rising G/B/D/E, not the XP chime.
  // Ordinary SFX bus keeps trusted gesture/mute/hidden/volume/resource guards.
  function interestDecaySound(target,at,options){const v=voice(target,'fx',at,0,.1),intensity=unit(options?.intensity,1);tone(target,v,at,82,.055,.022*intensity,'sine',1250,.005,.28);tone(target,v,at+.039,79,.075,.016*intensity,'sine',1100,.004,.32);return v;}
  function critSound(target,at,options){const v=voice(target,'fx',at,0,.12),intensity=unit(options&&options.intensity,1);tone(target,v,at,84,.13,.085*intensity,'square',3600,.004,.18);tone(target,v,at+.045,91,.16,.06*intensity,'triangle',4600,.004,.2);return v;}
  function superCritSound(target,at,options){const v=voice(target,'fx',at,0,.22),intensity=unit(options&&options.intensity,1);for(const [i,midi]of [76,83,88,91,96].entries()){tone(target,v,at+i*.038,midi,.24,.075*intensity,'sawtooth',4800,.004,.22);tone(target,v,at+i*.038+.01,midi+12,.14,.035*intensity,'triangle',5600,.003,.18);}noise(target,v,at+.02,.22,.04*intensity,1800,.7,true);return v;}
  function interestCriticalSound(target,at,options){const v=voice(target,'fx',at,0,.14),intensity=unit(options&&options.intensity,1);for(const [i,midi]of [79,83,86,88].entries()){tone(target,v,at+i*.055,midi,.20,.075*intensity,'triangle',3700,.003,.25);tone(target,v,at+i*.055,midi-12,.16,.025*intensity,'sine',2300,.004,.2);}return v;}
  function interestSuperCriticalSound(target,at,options){
    const v=voice(target,'fx',at,0,.19),intensity=unit(options&&options.intensity,1);
    const note=(delay,midi,duration,gain,shape)=>tone(target,v,at+delay,midi,duration,gain*intensity,shape,4800,.004,.24);
    note(0,55,.20,.10,'sine');note(0,67,.12,.08,'triangle');
    note(.078,74,.15,.082,'triangle');note(.158,86,.18,.076,'triangle');
    for(const midi of [67,79,83,91])note(.246,midi,.32,midi===91?.08:.047,'sine');
    note(.346,95,.20,.038,'sine');return v;
  }
  // Oceanic CI motif: slow water swell with rising bubbles, distinct from crit/supercrit.
  function interestOceanicSound(target,at,options){const v=voice(target,'fx',at,0,.18),intensity=unit(options&&options.intensity,1);for(const [i,midi]of [60,64,67,72].entries()){tone(target,v,at+i*.06,midi,.26,.072*intensity,'sine',2800,.008,.34);tone(target,v,at+i*.06+.012,midi+12,.15,.03*intensity,'triangle',4600,.004,.2);}noise(target,v,at+.02,.30,.032*intensity,880,.5,false);return v;}
  // Isolated original charging ping: the ordinary SFX bus supplies gesture,
  // mute/volume/hidden guards. No track selection or music scheduling changes.
  // Original three-stop mechanical clunk. Ordinary SFX guards/bus/envelopes own
  // activation, volume and resource limits; this voice never schedules a timer.
  function slotsLockSound(target,name,at,options){const column=name==='slots_lock_left'?0:name==='slots_lock_middle'?1:2,v=voice(target,'fx',at,(column-1)*.28,.025),intensity=unit(options&&options.intensity,1),midi=48+column*3;tone(target,v,at,midi,.040,.075*intensity,'triangle',1500,.002,.15);tone(target,v,at,midi+24,.018,.022*intensity,'sine',2200,.002,.1);noise(target,v,at,.013,.014*intensity,1800+column*180,.6,false);return v;}
  // Poker actions are explicit, original motifs on the ordinary guarded SFX bus.
  // Callers own durable action/level-up checks; audio never reads state or saves.
  /* A level-up cue that grows with the hand level it reports. Level 1 is the
     original five-note figure, unchanged: rising levels add semitones (one
     every two levels, capped at level 20), a quieter octave layer at 6 and a
     second one at 12, and a slightly longer tail. Layers are paid for by
     scaling the base notes down, so the summed peak stays inside the original
     ceiling instead of stacking on top of it. Pure numbers, no state. */
  /* Poker level-up cue. Levels 1-29 are the original twenty-step ramp and stay
     bit-identical: same notes, same layers, same gains. From level 30 the cue
     climbs a five-rung ladder inside the same A-major figure (30/50/70/90/100),
     each rung adding a texture layer instead of volume, and above 100 the whole
     figure is transposed by 2^((level-100)/48) semitones, capped at +24. */
  const POKER_LEVEL_UP_NOTES=[[0,57,.38,.055],[.095,64,.38,.05],[.19,69,.42,.05],[.285,73,.43,.043],[.38,76,.58,.04]];
  const POKER_LEVEL_UP_TIERS=Object.freeze([
    {at:30,semitones:10,layers:3,tail:1.4,lift:false},
    {at:50,semitones:12,layers:3,tail:1.5,lift:false},
    {at:70,semitones:14,layers:4,tail:1.55,lift:true},
    {at:90,semitones:16,layers:4,tail:1.6,lift:true},
    {at:100,semitones:18,layers:4,tail:1.6,lift:true}
  ]);
  const POKER_LEVEL_UP_CAP=24, POKER_LEVEL_UP_SPREAD=48;
  function pokerLevelUpProfile(level) {
    const raw=Math.max(1,Math.floor(Number(level)||1));
    if(raw<=29){
      const lvl=Math.max(1,Math.min(20,raw));
      const layers=lvl>=12?2:lvl>=6?1:0;
      return {level:lvl,semitones:Math.floor((lvl-1)/2),layers,tail:1+(lvl-1)*.02,
        scale:layers===0?1:layers===1?.78:.62,harmonicGain:layers?1:.0,legacy:true};
    }
    let tier=POKER_LEVEL_UP_TIERS[0];
    for(const rung of POKER_LEVEL_UP_TIERS)if(raw>=rung.at)tier=rung;
    const climb=raw>100?Math.min(POKER_LEVEL_UP_CAP,12*(raw-100)/POKER_LEVEL_UP_SPREAD):0;
    const layers=tier.layers;
    /* One peak, more voices: the base gain is divided by the layer sum so the
       loudest sample never rises above the twenty-step ramp's. */
    const voices=1+.34*(layers>=1?1:0)+.022*(layers>=2?1:0)+.16*(layers>=3?1:0)+.12*(layers>=4?1:0);
    return {level:raw,semitones:tier.semitones+climb,layers,tail:tier.tail,lift:tier.lift===true,
      scale:.62*1.34/voices,harmonicGain:1,legacy:false};
  }
  /* The exact scheduled voices for one level, so QA can render the shipped cue
     offline instead of trusting a description of it. */
  function pokerLevelUpPlan(level) {
    const up=pokerLevelUpProfile(level),out=[],semis=up.semitones,stretch=up.tail,scale=up.scale;
    /* Levels 1-29 keep the fixed 2100 Hz filter. Higher rungs open it with the
       pitch, otherwise the +24 semitone cap would sit above the filter and the
       lead note would vanish instead of rising. */
    const open=up.legacy?2100:Math.max(2100,Math.round(440*Math.pow(2,(57+semis-69)/12)*2.6));
    for(const[offset,note,length,gain]of POKER_LEVEL_UP_NOTES)
      out.push({start:offset,midi:note+semis,dur:length*stretch,gain:gain*scale,shape:'sine',cutoff:open,attack:.009,sustain:.4});
    if(up.layers>=1)
      for(const[offset,note,length,gain]of POKER_LEVEL_UP_NOTES)
        out.push({start:offset,midi:note+semis-12,dur:length*stretch,gain:gain*.34*scale,shape:'sine',cutoff:1400,attack:.012,sustain:.45});
    if(up.layers>=2)
      for(const[offset,note,length]of POKER_LEVEL_UP_NOTES)
        out.push({start:offset,midi:note+semis+12,dur:length*.8,gain:.022*scale,shape:'triangle',cutoff:3200,attack:.008,sustain:.35});
    if(up.layers>=3)
      for(const[offset,note,length,gain]of POKER_LEVEL_UP_NOTES)
        out.push({start:offset,midi:note+semis+7,dur:length*stretch*.9,gain:gain*.16*scale,shape:'sine',cutoff:2600,attack:.01,sustain:.4});
    /* Rungs from 70 end on a short lift so the phrase, not just the pitch,
       tells the player they crossed into a higher band. */
    if(up.lift)
      out.push({start:.475,midi:81+semis,dur:.5*stretch,gain:.036*scale,shape:'sine',cutoff:3000,attack:.008,sustain:.35});
    if(up.layers>=4)
      for(const[offset,note,length,gain]of POKER_LEVEL_UP_NOTES)
        out.push({start:offset,midi:note+semis+19,dur:length*.7,gain:gain*.12*scale,shape:'triangle',cutoff:4200,attack:.007,sustain:.3});
    return out;
  }
  function pokerSound(target,name,at,options) {
    const v=voice(target,'fx',at,0,.1),intensity=unit(options&&options.intensity,1);
    const notes=name==='poker_select'?[[0,73,.095,.06],[.035,76,.12,.035]]:
      name==='poker_unselect'?[[0,71,.085,.05],[.04,69,.13,.035]]:
      [[0,57,.38,.055],[.095,64,.38,.05],[.19,69,.42,.05],[.285,73,.43,.043],[.38,76,.58,.04]];
    if(name==='poker_level_up'){
      /* One source of truth: the shipped cue is the plan, so an offline render
         of the plan is an offline render of what the player hears. */
      for(const voice of pokerLevelUpPlan(options&&options.level))
        tone(target,v,at+voice.start,voice.midi,voice.dur,voice.gain*intensity,voice.shape,voice.cutoff,voice.attack,voice.sustain);
      return v;
    }
    for(const [offset,note,length,gain]of notes)
      tone(target,v,at+offset,note,length,gain*intensity,'sine',2100,.009,.4);
    return v;
  }
  // Data-authored original per-game voices share every ordinary SFX bus guard:
  // trusted unlock, mute/volume, hidden document, bounded voices and coalescing.
  function gameSound(target,definition,at,options){
    const v=voice(target,'fx',at,definition.pan,definition.wet),intensity=unit(options&&options.intensity,1);
    for(const[offset,midi,length,level,shape,cutoff]of definition.tones)
      tone(target,v,at+offset,midi,length,level*intensity,shape,cutoff,.003,.25);
    for(const[offset,length,level,centre,q,highpass]of definition.noise)
      noise(target,v,at+offset,length,level*intensity,centre,q,highpass);
    return v;
  }
  function gameEffect(game,action,options){const id=GAME_AUDIO?.idFor(game,action);return id?sfx(id,options):false;}
  function setScene(nextScene){return configure({scene:nextScene});}
  /* Runtime-only music attenuation used by the Ocean dive.  The caller passes
     1 on leaving the dive; preferences, saved volume and unlocks are untouched. */
  function setMusicDepthGain(scale, seconds) {
    const value = Number(scale);
    musicDepthScale = Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 1;
    const fade = Number.isFinite(Number(seconds)) ? Math.max(0, Math.min(2, Number(seconds))) : 0.5;
    if (context && graph) {
      try { ramp(graph.musicBus.gain, musicAllowed() ? prefs.musicVolume * musicDepthScale : 0, context.currentTime, fade); } catch (_) {}
    }
    notifyStatus();
    return status();
  }
  function pokerSelect(){return sfx('poker_select');}
  function pokerUnselect(){return sfx('poker_unselect');}
  function pokerLevelUp(level){return sfx('poker_level_up',{level:Number(level)||1});}
  /* Measured loop window of the decoded boss track, for the QA that proves the wrap
     carries no silence and no jump. Null until that buffer is the one decoded. */
  function bossLoopInfo() {
    if (!BOSS_MUSIC_ID) return null;
    const buffer = assetBufferId === BOSS_MUSIC_ID ? assetBuffer : null;
    if (!buffer) return { start: null, end: null, span: null };
    const region = bossLoopRegion(buffer);
    return { start: region.start, end: region.end, span: region.span, duration: buffer.duration,
      frames: buffer.length, sampleRate: buffer.sampleRate, channels: buffer.numberOfChannels };
  }
  /* Kept out of status(): its exact shape is a contract other suites deep-compare. */
  function bossMusicStatus() {
    return { id: BOSS_MUSIC_ID, active: bossMusicFor(scene, prefs.playerLevel),
      playing: assetBufferId === BOSS_MUSIC_ID && !!assetVoice && !!graph && graph.music.has(assetVoice),
      rate: BOSS_MUSIC_ID ? recordingRate(scene, BOSS_MUSIC_ID) : 1, gameSpeed: gameSpeed(),
      layerEvents: activeComposition && activeComposition.score ? activeComposition.score.length : 0,
      loop: bossLoopInfo() };
  }
  function status() {
    const tableTrack = chillTableScene(scene) ? CHILL_TABLE_TRACKS[scene] : null;
    const sceneRecId = SCENE_RECORDING_SCENES.includes(scene) ? recordingIdFor(scene) : null;
    const sceneRecMeta = sceneRecId ? RECORDING_BY_ID.get(sceneRecId) || null : null;
    const sceneRecReady = !!(sceneRecId && bufferFor(sceneRecId));
    const sadScene = SAD_SCENES.includes(scene) && sadHands;
    const sadTrackName = sadScene ? TRACK_METADATA.find(track => track.id === SAD_TRACK_ID).name : null;
    const effectiveTrack = sadScene?SAD_TRACK_ID:abandonedCasino?ABANDONED_CASINO.id:tableTrack?tableTrack.id:scene==='blackjack'?BLACKJACK_ID:scene==='standard_pack'?'standard_pack':scene==='frenzy'?(sceneRecReady?'frenzy_recording':(sceneRecMeta?sceneRecMeta.fallback:prefs.track)):RECORDED_PACK_SCENES.includes(scene)?(sceneRecReady?sceneRecId:(sceneRecMeta?sceneRecMeta.fallback:prefs.track)):playingMusic ? activeTrackId : effectiveId(prefs.track,!!bufferFor(prefs.track));
    const assetState = assetStates.get(musicTrackId());
    const sceneAssetState = scene==='standard_pack'?{status:'synth',error:null}:sceneRecId?assetStates.get(sceneRecId):null;
    const packEmphasis = packMega ? PACK_EMPHASIS.mega : PACK_EMPHASIS.normal;
    const recordingPlaying = !!(!abandonedCasino && recordingScene(scene) && playingMusic && isRecording(musicTrackId()) && assetVoice && graph &&
      graph.music.has(assetVoice) && context && context.currentTime >= assetVoice.at);
    return { available: typeof audioConstructor() === 'function', unlocked,
      contextState: context ? context.state : lastContextState, playingMusic, presentationSpeed:playingMusic?musicGameSpeed*musicKartSpeed:gameSpeed()*synthKartTempo(),
      fxEnabled: fxEnabled(), musicEnabled: musicEnabled(), muted: prefs.muted,
      externalMusicActive, abandonedCasino, abandonedPlaying: !!abandonedVoice, musicVolume: prefs.musicVolume, sfxVolume: prefs.sfxVolume,
      musicDepthScale, musicBusGain: graph ? graph.musicBus.gain.value : null,
      scheduledVoices: graph ? graph.fx.size + graph.music.size : 0,
      lastSfx, eventsTriggered, track: prefs.track,
      bossDrama: prefs.bossDrama, bossDramaActive: prefs.bossDrama === true && bossScene(scene),
      trackName: TRACK_METADATA.find(track => track.id === prefs.track).name,
      scene, effectiveArrangement:scene, arrangementName:tableTrack?tableTrack.name:scene==='blackjack'?BLACKJACK_NAME:scene==='standard_pack'?'Standard Pack':scene==='frenzy'?(sceneRecReady&&sceneRecMeta?sceneRecMeta.name:'Emerald Frenzy'):RECORDED_PACK_SCENES.includes(scene)?(sceneRecMeta?sceneRecMeta.name:'Standard Pack'):scene==='last_chance'?'Last Chance':scene==='final_boss'?'Final Boss':scene==='boss'?'Boss Blind':'Table',
      effectiveTrack, effectiveTrackName:sadTrackName||(abandonedCasino?ABANDONED_CASINO.name:tableTrack?tableTrack.name:scene==='blackjack'?BLACKJACK_NAME:scene==='standard_pack'?'Standard Pack':scene==='frenzy'?(sceneRecReady&&sceneRecMeta?sceneRecMeta.name:'Emerald Frenzy'):RECORDED_PACK_SCENES.includes(scene)?(sceneRecReady&&sceneRecMeta?sceneRecMeta.name:TRACK_METADATA.find(track=>track.id===effectiveTrack).name):TRACK_METADATA.find(track=>track.id===effectiveTrack).name),
      assetStatus:assetState?assetState.status:'idle', assetError:assetState?assetState.error:null,
      assetTrackId:assetState?musicTrackId():null, assetCacheTrackId:assetBufferId,
      assetCacheBytes:assetBuffer?assetBuffer.length*assetBuffer.numberOfChannels*4:0,
      assetLoadTrackId:activeDecode?activeDecode.id:null,
      assetStates:Object.fromEntries([...assetStates].map(([id,state])=>[id,{...state}])),playerLevel:prefs.playerLevel,
      uploadedSelection: ADDED_IDS.has(prefs.track),
      licensedPlaying: recordingPlaying && !ADDED_IDS.has(musicTrackId()) && musicTrackId() !== MUSIC_DATA?.userRecording?.id,
      recordingPlaying, modified:recordingPlaying&&scene!=='table'&&recordingScene(scene),
      sadHands:sadScene, sadTrack:sadScene?SAD_TRACK_ID:null, sadTrackName,
      sceneRecordingId:sceneRecId, sceneRecordingName:sceneRecMeta?sceneRecMeta.name:null,
      packMega:PACK_SCENES.includes(scene)?packMega:false,
      packEmphasis:PACK_SCENES.includes(scene)?{active:true,mega:packMega,playbackRate:packEmphasis.playbackRate,gain:packEmphasis.gain,highShelfDb:packEmphasis.highShelfDb}:{active:false,mega:false,playbackRate:1,gain:0,highShelfDb:0},
      packEmphasisActive:PACK_SCENES.includes(scene)&&packMega,
      sceneAssetStatus:sceneAssetState?sceneAssetState.status:'idle', sceneAssetTrackId:scene==='standard_pack'?'standard_pack':sceneRecId };
  }
  function close() {
    quietPokerSamples(true);pageAway=false;
    root.removeEventListener?.('pagehide',onSamplePageHide);
    root.removeEventListener?.('pageshow',onSamplePageShow);
    pauseMusic();evictRecording();abandonedBuffer=null;abandonedPosition=0;musicNotBefore=0;
    if (resumeAttempt) settleAttempt(resumeAttempt, false);
    const previous = context;
    if (listening && root.document) root.document.removeEventListener('visibilitychange', onVisibility);
    if (previous && previous.removeEventListener) previous.removeEventListener('statechange', onStateChange);
    listening = false; unlocked = false; context = null;
    disposeGraph(graph); graph = null;
    musicPosition = 0; lastCalls.clear(); lastSfx = null; eventsTriggered = 0; xpVoice = null;
    musicDepthScale = 1;
    lastContextState = 'closed'; activeComposition = null;
    notifyStatus();
    try {
      const result = previous && previous.state !== 'closed' ? (previous.close ? previous.close() : previous.suspend()) : null;
      return Promise.resolve(result).then(() => true, () => false);
    } catch (_) { return Promise.resolve(false); }
  }

  function renderOffline(offlineContext, duration, overrides) {
    // Explicit previews own their decode; never read/write the realtime asset cache.
    if (!offlineContext || typeof offlineContext.startRendering !== 'function') {
      return Promise.reject(new TypeError('renderOffline needs an OfflineAudioContext.'));
    }
    const options=overrides && typeof overrides==='object'?overrides:{};
    // Match the graph's clamped window and 45-ms pickup before requesting a large
    // recording. Empty/short previews have no source to play and need no decode.
    const available=offlineContext.length/offlineContext.sampleRate;
    const seconds=clamp(number(duration,available),0,available);
    const selected=trackId(options.track,options.playerLevel,options.musicJoker===true), wantsRecording=recordingScene(sceneId(options.scene)) && isRecording(selected) && seconds>.045 && options.music!==false &&
      options.muted!==true && unit(options.musicVolume,DEFAULTS.musicVolume)>0;
    // One explicit recording preview at a time; it owns its buffer until rendering
    // finishes and never inserts it into the realtime cache or changes preferences.
    if(wantsRecording && !(options.abandonedCasino===true && actualPlayerLevel(options.playerLevel)===1 && options.musicJoker!==true)) {
      const added = ADDED_IDS.has(selected);
      const livePCM = assetBuffer || (graph && [...graph.musicAll].some(v=>v.recordingPCM));
      if(offlinePreviewActive || activeDecode || (added && livePCM) || ADDED_IDS.has(assetBufferId))return Promise.reject(new Error('asset_decode_busy'));
      offlinePreviewActive=true;addedOfflinePreview=added;
      return decodeChosenRecording(offlineContext,recordingFor(selected)).then(buffer=>renderOfflineGraph(offlineContext,seconds,overrides,buffer))
        .finally(()=>{offlinePreviewActive=false;addedOfflinePreview=false;if(added||ADDED_IDS.has(prefs.track))pumpRecording();});
    }
    return renderOfflineGraph(offlineContext,seconds,overrides,null);
  }
  function renderOfflineGraph(offlineContext, duration, overrides, recording) {
    // No access to the singleton's context, preferences, counters or transport here.
    if (!offlineContext || typeof offlineContext.startRendering !== 'function') {
      return Promise.reject(new TypeError('renderOffline needs an OfflineAudioContext.'));
    }
    let offlineGraph;
    try {
      const available = offlineContext.length / offlineContext.sampleRate;
      const seconds = clamp(number(duration, available), 0, available);
      const offlinePrefs = { ...DEFAULTS };
      if (overrides && typeof overrides === 'object') {
        for (const key of ['sound', 'music', 'muted', 'bossDrama']) if (typeof overrides[key] === 'boolean') offlinePrefs[key] = overrides[key];
        for (const key of ['sfxVolume', 'musicVolume']) if (overrides[key] !== undefined) offlinePrefs[key] = unit(overrides[key], offlinePrefs[key]);
        offlinePrefs.playerLevel=actualPlayerLevel(overrides.playerLevel);
        if (overrides.track !== undefined) offlinePrefs.track = trackId(overrides.track,offlinePrefs.playerLevel,overrides.musicJoker===true);
      }
      const intro=overrides?.abandonedCasino===true && offlinePrefs.playerLevel===1 && overrides.musicJoker!==true;
       const offlineScene=sceneId(overrides && overrides.scene);
      const track = compositionFor(offlinePrefs.track,offlineScene,!!recording,offlinePrefs.bossDrama);
      offlineGraph = makeGraph(offlineContext, offlinePrefs, true);
      const fade = offlineGraph.master.gain;
      fade.setValueAtTime(0, 0); fade.linearRampToValueAtTime(0.9, Math.min(0.03, seconds * 0.25));
      fade.setValueAtTime(0.9, Math.max(seconds * 0.5, seconds - 0.15));
      fade.linearRampToValueAtTime(0, seconds);
      const start = 0.045;
      if(intro && offlinePrefs.music && !offlinePrefs.muted && seconds>start)abandonedCasinoVoice(offlineGraph,abandonedCasinoBuffer(offlineContext),start,0,seconds);
       if(!intro && recording && recordingScene(offlineScene) && offlinePrefs.music && !offlinePrefs.muted && seconds>start) {
        recordingVoice(offlineGraph,recording,start,0,offlineScene,track.beat,seconds);
      }
      for (let c = 0; !intro && offlinePrefs.music && !offlinePrefs.muted && c * track.loopBeats * track.beat < seconds; c++) {
        for (const event of track.score) {
          const at = start + (c * track.loopBeats + event.beat) * track.beat;
          if (at >= seconds - 0.07) break;
          track.play(offlineGraph, event, at, c);
        }
      }
      // Optional explicit SFX preview; the existing demo and music API stay unchanged.
      const demo = overrides && Array.isArray(overrides.effects) ? overrides.effects : [
        [0.32, 'select'], [0.63, 'deselect'], [0.92, 'deal'], [1.05, 'deal'], [1.18, 'deal'],
        [1.64, 'play'], [2.08, 'chip', 0], [2.27, 'chip', 1], [2.46, 'chip', 2],
        [2.65, 'chip', 3], [2.84, 'chip', 4], [3.03, 'chip', 99],
        [3.46, 'mult', 2], [3.91, 'xmult'], [4.65, 'joker'], [5.3, 'coin'],
        [5.82, 'purchase'], [6.5, 'discard'], [7.05, 'pack'], [8.1, 'win'],
        [10.2, 'click'], [10.65, 'error'], [11.2, 'lose']
      ];
      // Tuples stay [time, name, numericPitch], or accept explicit options in
      // the third slot: [time, 'xp', {amount: awardedXp}]. Never mutate them.
      for (const [at, name, pitch] of demo) if (offlinePrefs.sound && !offlinePrefs.muted &&
        Number.isFinite(at) && at >= 0 && SFX_NAMES.has(name) && at < seconds - 0.1) {
        const options = pitch && typeof pitch === 'object' ? {
          pitch: pitch.pitch, intensity: unit(pitch.intensity, 0.82),
          ...(Object.prototype.hasOwnProperty.call(pitch, 'amount') ? { amount: pitch.amount } : {}),
          ...(Object.prototype.hasOwnProperty.call(pitch, 'bank') ? { bank: pitch.bank } : {})
        } : { pitch: pitch || 0, intensity: 0.82 };
        if (options.intensity > 0) effect(offlineGraph, name, at, options);
      }
      return Promise.resolve(offlineContext.startRendering()).then(buffer => {
        disposeGraph(offlineGraph); return buffer;
      }, error => { disposeGraph(offlineGraph); throw error; });
    } catch (error) { disposeGraph(offlineGraph); return Promise.reject(error); }
  }

  root.BOAudio = Object.freeze({chiptuneTracks:CHIP_TRACKS, configure, unlock, sfx, giftJingle, gameEffect, pokerSample, moneyGain, moneyLoss:bankrollMoneyLoss, setScene, setMusicDepthGain, pokerSelect, pokerUnselect, pokerLevelUp, pokerLevelUpProfile, pokerLevelUpPlan, pokerLevelUpTiers:POKER_LEVEL_UP_TIERS, cancelEffects, status, bossMusicStatus, close, setExternalMusicActive,
    tracks: TRACKS, tracksForPlayerLevel, renderOffline });
})(typeof window !== 'undefined' ? window : globalThis);
