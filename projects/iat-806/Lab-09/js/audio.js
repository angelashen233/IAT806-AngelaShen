// Little Traveler: music and ambience, played live with the Web Audio API (there are no sound files).
// Each place has its own mood: a slow chord pad, a little melody wandering over it, and the sounds
// of the place itself (wind in the grass and crickets, desert wind, rain, a crackling old record…).
// Sound starts on the first click or key press, since browsers don't allow it any sooner.
// The ♪ button in the header turns it off, and the choice is remembered for next time.
"use strict";

window.Sound = (() => {
  const KEY = "little-traveler-sound";
  const VOLUME = 0.6;
  let enabled = true;
  try {
    enabled = localStorage.getItem(KEY) !== "off";
  } catch {}

  let ctx = null;
  let master, reverbIn, cueBus, noise;
  let layer = null; // the mood that's playing
  let wanted = "rose"; // the mood the stage is showing

  const mtof = (m) => 440 * 2 ** ((m - 69) / 12);
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (list) => list[Math.floor(Math.random() * list.length)];

  // -------------------------------------------------------------------------
  // The moods. root: the key (a MIDI note). chords: a progression, in semitones above the root.
  // scale + mel: the notes and register of the wandering melody. voice: what plays it.
  // extras: the sounds of the place.
  // -------------------------------------------------------------------------
  const MOODS = {
    // the rose's planet: a dreamy D major, a music box, a soft breeze
    rose: {
      root: 50, wave: "triangle", cutoff: 1400, padLevel: 0.026, attack: 3, chordLen: 10, detune: 6,
      chords: [[0, 7, 16, 23], [5, 9, 12, 16], [-3, 4, 7, 12], [-5, 7, 11, 14]],
      scale: [0, 2, 4, 7, 9, 11], mel: 24, voice: "bell", noteGap: 1.4, noteLevel: 0.07, wet: 0.6,
      extras: [["wind", { freq: 900, q: 0.4, level: 0.005 }]],
    },
    // the sad one's visit: A minor, slow and sparse, under the rain
    sad: {
      root: 45, wave: "triangle", cutoff: 850, padLevel: 0.028, attack: 4, chordLen: 12, detune: 5,
      chords: [[0, 7, 15, 19], [-4, 3, 12, 19], [5, 12, 17, 20], [7, 14, 19, 22]],
      scale: [0, 3, 5, 7, 10], mel: 24, voice: "bell", noteGap: 2.8, noteLevel: 0.05, wet: 0.75,
      extras: [["rain", { level: 0.022 }]],
    },
    // the fox's field: a warm folk G major, plucked, with grass and crickets
    fox: {
      root: 43, wave: "triangle", cutoff: 1600, padLevel: 0.022, attack: 2.5, chordLen: 9, detune: 7,
      chords: [[0, 7, 16, 21], [5, 9, 12, 16], [9, 16, 19, 24], [7, 14, 19, 23]],
      scale: [0, 2, 4, 7, 9], mel: 24, voice: "pluck", noteGap: 0.9, noteLevel: 0.075, wet: 0.45,
      extras: [["wind", { freq: 2200, q: 0.7, level: 0.006, rate: 0.13 }], ["crickets", { level: 0.008 }]],
    },
    // the desert: a low drone in E, a breathy reed, and hot gusting wind
    rider: {
      root: 40, wave: "sawtooth", cutoff: 600, padLevel: 0.018, attack: 4, chordLen: 12, detune: 8,
      chords: [[0, 7, 12, 19], [1, 8, 13, 17], [0, 7, 12, 16], [-2, 5, 10, 17]],
      scale: [0, 1, 4, 5, 7, 8, 10], mel: 24, voice: "flute", noteGap: 1.7, noteLevel: 0.05, wet: 0.55,
      extras: [["wind", { freq: 480, q: 0.5, level: 0.03, gust: 0.9, rate: 0.06 }]],
    },
    // the king: stately F major, brassy, with a far-off tolling bell
    king: {
      root: 41, wave: "sawtooth", cutoff: 900, padLevel: 0.02, attack: 2, chordLen: 10, detune: 5,
      chords: [[0, 7, 12, 16], [5, 12, 17, 21], [9, 12, 16, 21], [7, 11, 14, 19]],
      scale: [0, 2, 4, 7, 9], mel: 19, voice: "horn", noteGap: 2.2, noteLevel: 0.04, wet: 0.6,
      extras: [["toll", { level: 0.05 }]],
    },
    // the mirrors: a bright, glassy E major that shimmers
    vain: {
      root: 52, wave: "sine", cutoff: 2400, padLevel: 0.032, attack: 3, chordLen: 9, detune: 9,
      chords: [[0, 7, 11, 14], [-3, 4, 7, 12], [-7, 0, 4, 9], [-5, 0, 2, 7]],
      scale: [0, 2, 4, 7, 9, 11], mel: 24, voice: "glass", noteGap: 0.8, noteLevel: 0.04, wet: 0.7,
      extras: [["shimmer", { level: 0.018 }]],
    },
    // the drinker's table: a muffled, woozy G minor on an old record
    drinker: {
      root: 43, wave: "triangle", cutoff: 650, padLevel: 0.032, attack: 3, chordLen: 10, detune: 6, wobble: 16,
      chords: [[0, 7, 10, 15], [-4, 3, 7, 12], [5, 12, 15, 20], [7, 11, 14, 17]],
      scale: [0, 3, 5, 6, 7, 10], mel: 19, voice: "rhodes", noteGap: 1.8, noteLevel: 0.06, wet: 0.4,
      extras: [["crackle", { level: 0.04 }]],
    },
  };

  // -------------------------------------------------------------------------
  // Building blocks
  // -------------------------------------------------------------------------
  function init() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.ratio.value = 3;
    comp.connect(ctx.destination);
    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(comp);

    // a long, soft hall made from decaying noise
    const reverb = ctx.createConvolver();
    const len = Math.floor(ctx.sampleRate * 4.5);
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2.8;
    }
    reverb.buffer = ir;
    reverbIn = ctx.createGain();
    reverbIn.gain.value = 0.8;
    reverbIn.connect(reverb).connect(master);

    // the one-off sounds (button presses, a falling petal) have their own bus
    cueBus = ctx.createGain();
    cueBus.connect(master);
    const cueWet = ctx.createGain();
    cueWet.gain.value = 0.6;
    cueBus.connect(cueWet).connect(reverbIn);

    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const n = noise.getChannelData(0);
    for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;
  }

  // Remembers a sound source so it can be stopped when its mood ends.
  function track(L, node) {
    L.nodes.add(node);
    node.onended = () => L.nodes.delete(node);
    return node;
  }

  function osc(L, type, freq, t, dur, dest) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = freq;
    o.connect(dest);
    o.start(t);
    o.stop(t + dur);
    return track(L, o);
  }

  function gainNode(value, dest) {
    const g = ctx.createGain();
    g.gain.value = value;
    if (dest) g.connect(dest);
    return g;
  }

  // A gain that rises quickly to `peak` and fades away over `decay` seconds.
  function envGain(dest, t, attack, peak, decay) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    g.connect(dest);
    return g;
  }

  function pan(dest, p) {
    if (!ctx.createStereoPanner) return dest;
    const node = ctx.createStereoPanner();
    node.pan.value = p;
    node.connect(dest);
    return node;
  }

  function filter(type, freq, q, dest) {
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    f.connect(dest);
    return f;
  }

  function noiseSource(L, t, dur, dest) {
    const src = ctx.createBufferSource();
    src.buffer = noise;
    src.loop = dur > 1.5;
    src.connect(dest);
    src.start(t, rnd(0, 1.5));
    src.stop(t + dur);
    return track(L, src);
  }

  // -------------------------------------------------------------------------
  // Voices for the melody: (layer, time, frequency, loudness, destination)
  // -------------------------------------------------------------------------
  const VOICES = {
    // a music box: a clear tone with a couple of soft overtones
    bell(L, t, f, v, dest) {
      const out = pan(dest, rnd(-0.5, 0.5));
      for (const [ratio, amp, decay] of [[1, 1, 2.6], [2, 0.3, 1.4], [3, 0.12, 0.8]]) {
        osc(L, "sine", f * ratio, t, decay + 0.1, envGain(out, t, 0.004, v * amp, decay));
      }
    },
    // a glass harmonica: bright, ringing, slightly unearthly overtones
    glass(L, t, f, v, dest) {
      const out = pan(dest, rnd(-0.7, 0.7));
      for (const [ratio, amp, decay] of [[1, 1, 3.6], [2.76, 0.35, 2], [5.4, 0.12, 1]]) {
        osc(L, "sine", f * ratio, t, decay + 0.1, envGain(out, t, 0.015, v * amp, decay));
      }
    },
    // a plucked string: bright at first, then mellowing
    pluck(L, t, f, v, dest) {
      const env = envGain(pan(dest, rnd(-0.4, 0.4)), t, 0.003, v, 1.3);
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(f * 8, t);
      lp.frequency.exponentialRampToValueAtTime(f * 1.5, t + 0.5);
      lp.connect(env);
      osc(L, "triangle", f, t, 1.4, lp);
      osc(L, "sine", f * 2, t, 1.4, gainNode(0.3, lp));
    },
    // a breathy desert reed, with vibrato
    flute(L, t, f, v, dest) {
      const out = pan(dest, rnd(-0.3, 0.3));
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(v, t + 0.25);
      g.gain.setValueAtTime(v, t + 0.7);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 2.2);
      g.connect(out);
      const o = osc(L, "sine", f, t, 2.3, g);
      osc(L, "sine", rnd(4.5, 5.5), t, 2.3, gainNode(14, o.detune));
      noiseSource(L, t, 1.4, filter("bandpass", f, 6, envGain(out, t, 0.2, v * 0.6, 1)));
    },
    // a soft brass call
    horn(L, t, f, v, dest) {
      const out = pan(dest, rnd(-0.3, 0.3));
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(v, t + 0.35);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 2.8);
      g.connect(out);
      const lp = filter("lowpass", f * 2.5, 0.7, g);
      osc(L, "sawtooth", f, t, 2.9, lp);
      osc(L, "sawtooth", f * 1.004, t, 2.9, lp);
    },
    // a worn electric piano with a slow tremolo
    rhodes(L, t, f, v, dest) {
      const env = envGain(pan(dest, rnd(-0.4, 0.4)), t, 0.01, v, 2.4);
      const trem = gainNode(0.75, env);
      osc(L, "sine", 4.2, t, 2.5, gainNode(0.25, trem.gain));
      osc(L, "sine", f, t, 2.5, trem);
      osc(L, "sine", f * 2, t, 2.5, gainNode(0.18, trem));
    },
  };

  // -------------------------------------------------------------------------
  // The sounds of each place. start() runs once; tick() runs on every beat of the scheduler.
  // -------------------------------------------------------------------------
  const EXTRAS = {
    // filtered noise, swelling and turning like moving air
    wind: {
      start(L, { freq, q = 0.5, level, gust = 0.6, rate = 0.08 }) {
        const t = ctx.currentTime;
        const g = gainNode(level, L.out);
        const bp = filter("bandpass", freq, q, g);
        noiseSource(L, t, 1e5, bp);
        osc(L, "sine", rate, t, 1e5, gainNode(level * gust, g.gain));
        osc(L, "sine", rate * 0.63, t, 1e5, gainNode(freq * 0.35, bp.frequency));
      },
    },
    rain: {
      start(L, { level }) {
        noiseSource(L, ctx.currentTime, 1e5, filter("highpass", 1000, 0.5, filter("lowpass", 5200, 0.5, gainNode(level, L.out))));
      },
      // and drips, here and there
      tick(L, now, ahead) {
        L.next.drip ??= now + 0.2;
        while (L.next.drip < ahead) {
          const t = L.next.drip;
          const f = rnd(1400, 3200);
          const o = osc(L, "sine", f, t, 0.12, envGain(pan(L.out, rnd(-0.9, 0.9)), t, 0.002, rnd(0.006, 0.018), 0.08));
          o.frequency.setValueAtTime(f, t);
          o.frequency.exponentialRampToValueAtTime(f * 0.6, t + 0.06);
          L.next.drip = t + rnd(0.06, 0.5);
        }
      },
    },
    crickets: {
      tick(L, now, ahead, { level }) {
        L.next.cricket ??= now + rnd(1, 3);
        if (L.next.cricket > ahead) return;
        const t = L.next.cricket;
        const f = rnd(4200, 5200);
        const out = pan(L.out, rnd(-0.8, 0.8));
        const chirps = Math.floor(rnd(2, 5));
        for (let i = 0; i < chirps; i++) {
          const at = t + i * 0.07;
          osc(L, "sine", f, at, 0.05, envGain(out, at, 0.005, level, 0.04));
        }
        L.next.cricket = t + rnd(0.8, 3.5);
      },
    },
    // an old record: a hiss and soft pops
    crackle: {
      start(L) {
        noiseSource(L, ctx.currentTime, 1e5, filter("lowpass", 3200, 0.3, gainNode(0.0035, L.out)));
      },
      tick(L, now, ahead, { level }) {
        L.next.pop ??= now;
        while (L.next.pop < ahead) {
          const t = L.next.pop;
          noiseSource(L, t, rnd(0.002, 0.006), filter("highpass", 1800, 0.7, gainNode(rnd(0.2, 1) * level, pan(L.out, rnd(-0.5, 0.5)))));
          L.next.pop = t + rnd(0.03, 0.45);
        }
      },
    },
    // a low bell, far away
    toll: {
      tick(L, now, ahead, { level }) {
        L.next.toll ??= now + rnd(3, 6);
        if (L.next.toll > ahead) return;
        const t = L.next.toll;
        const f = mtof(L.m.root + 12);
        for (const [ratio, amp, decay] of [[1, 1, 6], [2, 0.4, 4], [2.98, 0.25, 3], [4.1, 0.1, 2]]) {
          osc(L, "sine", f * ratio, t, decay + 0.1, envGain(L.out, t, 0.01, level * amp, decay));
        }
        L.next.toll = t + rnd(10, 16);
      },
    },
    // now and then, a quick glassy run up the scale, like light catching a mirror
    shimmer: {
      tick(L, now, ahead, { level }) {
        L.next.shimmer ??= now + rnd(3, 6);
        if (L.next.shimmer > ahead) return;
        const t = L.next.shimmer;
        const s = L.m.scale;
        const first = Math.floor(rnd(0, s.length));
        for (let i = 0; i < 5; i++) {
          const deg = first + i;
          const midi = L.m.root + L.m.mel + 12 + s[deg % s.length] + 12 * Math.floor(deg / s.length);
          VOICES.glass(L, t + i * 0.09, mtof(midi), level * (1 - i * 0.12), L.out);
        }
        L.next.shimmer = t + rnd(5, 10);
      },
    },
  };

  // -------------------------------------------------------------------------
  // A layer: one mood playing. Layers fade into each other when the scene changes.
  // -------------------------------------------------------------------------
  function makeLayer(mood) {
    const m = MOODS[mood];
    const now = ctx.currentTime;
    const out = ctx.createGain();
    out.gain.setValueAtTime(0, now);
    out.gain.linearRampToValueAtTime(1, now + 4);
    out.connect(master);
    out.connect(gainNode(m.wet, reverbIn));

    const L = { mood, m, out, nodes: new Set(), next: {}, chordAt: now + 0.1, chordIdx: 0, noteAt: now + rnd(1.5, 3), step: m.scale.length };
    for (const [name, opts] of m.extras) EXTRAS[name].start?.(L, opts);
    L.timer = setInterval(() => tick(L), 150);
    return L;
  }

  function stopLayer(L, fade = 3) {
    clearInterval(L.timer);
    const t = ctx.currentTime;
    L.out.gain.cancelScheduledValues(t);
    L.out.gain.setValueAtTime(L.out.gain.value, t);
    L.out.gain.linearRampToValueAtTime(0, t + fade);
    setTimeout(() => {
      for (const node of L.nodes) {
        try {
          node.stop();
        } catch {}
      }
      L.out.disconnect();
    }, fade * 1000 + 300);
  }

  function tick(L) {
    const now = ctx.currentTime;
    const ahead = now + 0.4;
    const m = L.m;
    // after a pause (a hidden tab), pick up from now instead of catching up
    if (L.noteAt < now - 1) L.noteAt = now + 0.5;
    if (L.chordAt < now - 1) L.chordAt = now;

    if (L.chordAt < ahead) {
      playChord(L, L.chordAt);
      L.chordAt += m.chordLen;
    }
    while (L.noteAt < ahead) {
      playNote(L, L.noteAt);
      L.noteAt += m.noteGap * pick([0.5, 1, 1, 1, 1.5, 2, 3]);
    }
    for (const [name, opts] of m.extras) EXTRAS[name].tick?.(L, now, ahead, opts);
  }

  // A chord held as a soft pad, slowly opening and closing, overlapping the next one.
  function playChord(L, t) {
    const m = L.m;
    const chord = m.chords[L.chordIdx++ % m.chords.length];
    const dur = m.chordLen + 3;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(m.padLevel, t + m.attack);
    g.gain.setValueAtTime(m.padLevel, t + dur - 3.5);
    g.gain.linearRampToValueAtTime(0, t + dur);
    g.connect(L.out);
    const lp = filter("lowpass", m.cutoff, 0.6, g);
    lp.frequency.setValueAtTime(m.cutoff * 0.6, t);
    lp.frequency.linearRampToValueAtTime(m.cutoff * 1.2, t + dur / 2);
    lp.frequency.linearRampToValueAtTime(m.cutoff * 0.6, t + dur);

    for (const note of chord) {
      for (const side of [-1, 1]) {
        const o = osc(L, m.wave, mtof(m.root + note), t, dur + 0.1, pan(lp, side * 0.35));
        o.detune.value = side * m.detune;
        if (m.wobble) osc(L, "sine", rnd(0.15, 0.3), t, dur + 0.1, gainNode(m.wobble, o.detune));
      }
    }
  }

  // The melody wanders up and down the scale, mostly in small steps.
  function playNote(L, t) {
    const m = L.m;
    const s = m.scale;
    const span = s.length * 2;
    const midi = (deg) => m.root + m.mel + s[deg % s.length] + 12 * Math.floor(deg / s.length);
    L.step = Math.max(0, Math.min(span - 1, L.step + pick([-2, -1, -1, 0, 1, 1, 2, 3, -3])));
    VOICES[m.voice](L, t, mtof(midi(L.step)), m.noteLevel * rnd(0.55, 1), L.out);
    if (Math.random() < 0.2) {
      VOICES[m.voice](L, t + 0.22, mtof(midi(Math.min(span - 1, L.step + 2))), m.noteLevel * 0.5, L.out);
    }
  }

  // -------------------------------------------------------------------------
  // Turning it on and off
  // -------------------------------------------------------------------------
  function fadeMaster(to, seconds) {
    const t = ctx.currentTime;
    master.gain.cancelScheduledValues(t);
    master.gain.setValueAtTime(master.gain.value, t);
    master.gain.linearRampToValueAtTime(to, t + seconds);
  }

  // The music steps back while the story is being read aloud.
  let ducked = false;
  const level = () => VOLUME * (ducked ? 0.35 : 1);
  function duck(on) {
    ducked = on;
    if (ctx && enabled) fadeMaster(level(), on ? 0.4 : 1.5);
  }

  function start() {
    if (!ctx) init();
    if (!ctx) return;
    ctx.resume();
    fadeMaster(level(), 2);
    if (!layer || layer.mood !== wanted) {
      if (layer) stopLayer(layer);
      layer = makeLayer(wanted);
    }
  }

  function stop() {
    if (!ctx) return;
    fadeMaster(0, 0.8);
    const L = layer;
    layer = null;
    setTimeout(() => {
      if (L) stopLayer(L, 0.05);
      if (!enabled) ctx.suspend();
    }, 900);
  }

  function setMood(mood) {
    wanted = MOODS[mood] ? mood : "rose";
    if (!ctx || !enabled) return;
    if (layer && layer.mood === wanted) return;
    if (layer) stopLayer(layer);
    layer = makeLayer(wanted);
  }

  // Small sounds for moments in the story, in the key of the current mood.
  const CUE = { nodes: new Set() };
  // What plays when each kind of thing on the stage is tapped.
  const POKE_VOICES = {
    sky: "bell", rose: "glass", mirror: "glass", vain: "glass", king: "horn", banner: "horn",
    rider: "flute", wreck: "flute", cactus: "flute", drinker: "rhodes", lamp: "rhodes",
  };
  function cue(name, { kind = "", height = 0.5 } = {}) {
    if (!ctx || !enabled || ctx.state !== "running") return;
    const m = MOODS[wanted];
    const s = m.scale;
    const note = (deg) => mtof(m.root + m.mel + s[((deg % s.length) + s.length) % s.length] + 12 * Math.floor(deg / s.length));
    const t = ctx.currentTime + 0.02;
    if (name === "poke") {
      // higher on the stage, higher the note
      const deg = Math.round(height * s.length * 2) - 2;
      if (kind === "volcano" || kind === "ground") {
        VOICES.pluck(CUE, t, note(deg - s.length * 2), 0.09, cueBus);
      } else if (kind === "sky") {
        VOICES.bell(CUE, t, note(deg), 0.05, cueBus);
        VOICES.bell(CUE, t + 0.12, note(deg + 2), 0.03, cueBus);
      } else {
        VOICES[POKE_VOICES[kind] || "pluck"](CUE, t, note(deg), kind in POKE_VOICES ? 0.05 : 0.07, cueBus);
      }
    } else if (name === "click") {
      VOICES.bell(CUE, t, note(Math.floor(rnd(s.length, s.length * 2))), 0.02, cueBus);
    } else if (name === "petal") {
      [s.length + 2, s.length, 2, 0].forEach((deg, i) => VOICES.bell(CUE, t + i * 0.5, note(deg), 0.05, cueBus));
    } else if (name === "shimmer") {
      for (let i = 0; i < 10; i++) VOICES.glass(CUE, t + i * 0.14, note(i), 0.035, cueBus);
    }
  }

  // The header button
  const button = document.getElementById("sound-toggle");
  function showButton() {
    if (!button) return;
    button.setAttribute("aria-pressed", String(enabled));
    button.textContent = enabled ? "♪ Sound on" : "♪ Sound off";
    button.classList.toggle("off", !enabled);
  }
  showButton();
  button?.addEventListener("click", () => {
    enabled = !enabled;
    try {
      localStorage.setItem(KEY, enabled ? "on" : "off");
    } catch {}
    showButton();
    if (enabled) start();
    else stop();
  });

  // Browsers only allow sound after the player does something, so it starts on the first click or key.
  const unlock = () => {
    window.removeEventListener("pointerdown", unlock);
    window.removeEventListener("keydown", unlock);
    if (enabled) start();
  };
  window.addEventListener("pointerdown", unlock);
  window.addEventListener("keydown", unlock);

  // Quiet while the tab is hidden.
  document.addEventListener("visibilitychange", () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend();
    else if (enabled) ctx.resume();
  });

  return { setMood, cue, duck, click: () => cue("click") };
})();
