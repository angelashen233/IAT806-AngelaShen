// The music, played live with the Web Audio API: there are no sound files. It's built the same way as
// Lab-09's Little Traveler (js/audio.js): a slow chord pad, a melody wandering over it, and the sounds of
// the place, all through a soft hall.
//
// What's different is how it shifts. In Lab-09 each place had its own mood (its own key, chords and
// instrument), and moving to a new place cross-faded from one mood to the next. Here nothing jumps. The
// music follows the person on the bench a little at a time, the way the colour comes into the view:
//
//  - The key stays D, but the mode brightens one note at a time as they get their energy back:
//      Aeolian (D minor)  Dm  Gm  Dm  Am
//      Dorian             Dm  G   Dm  Am    B♭ becomes B: the second chord turns major
//      Mixolydian         D   G   D   Am    F becomes F♯: now the home chord is major
//      Ionian (D major)   D   G   D   A     C becomes C♯: everything is major
//    The chords are always built on the same steps of the scale, so the tune doesn't change, only its colour.
//  - The filter opens with the light: muffled at first, clearer with every answer.
//  - The melody starts as a few low notes, far apart, and gets higher and more frequent as they sit up.
//  - The pad swells with their breath (4 seconds in, 6 out), and follows it closely during "Breathe with them",
//    while the melody rests.
//  - The wind is always there. Birds sing when the birds in the picture come.
//  - A butterfly landing rings two notes in the current mode: its colour chooses which. Sand trickles while
//    it pours. When they stand up a phrase rises, and when they've gone, the music settles on D major.
//  - While the page is offering help, the music steps back.
//
// Sound starts on the first click or key press, since browsers don't allow it any sooner. The ♪ button
// turns it off, and the choice is remembered.
"use strict";

window.Music = (() => {
  const KEY = "final2-sound";
  const VOLUME = 0.55;
  const ROOT = 50; // D, below middle C
  const MODES = [
    [0, 2, 3, 5, 7, 8, 10], // Aeolian
    [0, 2, 3, 5, 7, 9, 10], // Dorian
    [0, 2, 4, 5, 7, 9, 10], // Mixolydian
    [0, 2, 4, 5, 7, 9, 11], // Ionian
  ];
  const STEPS = [0, 3, 0, 4]; // the chords: built on the 1st, 4th, 1st and 5th steps of the scale

  let enabled = true;
  try {
    enabled = localStorage.getItem(KEY) !== "off";
  } catch {}

  // what the sketch says is happening, every frame (update())
  let now = { light: 0, energy: 0, breath: 0, breathing: false, doing: "resting", pouring: false };
  let before = "resting";

  let ctx = null;
  let master, padBus, reverbIn, noise, timer;
  let chordAt = 0;
  let chordNumber = 0;
  let noteAt = 0;
  let step = 3; // where the melody is, in steps of the scale
  let birdAt = 0;
  let grainAt = 0;
  let ducked = false;

  const mtof = (m) => 440 * 2 ** ((m - 69) / 12);
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const mix = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t));

  // the mode for how much energy they have: brighter as they fill
  const mode = () => MODES[now.doing === "resting" ? Math.min(3, Math.floor(now.energy * 4)) : 3];
  // a step of the scale as semitones above D. Steps past 7 go up an octave.
  const degree = (scale, n) => scale[((n % 7) + 7) % 7] + 12 * Math.floor(n / 7);

  // -------------------------------------------------------------------------
  // Building blocks (as in Lab-09)
  // -------------------------------------------------------------------------
  function init() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.ratio.value = 3;
    comp.connect(ctx.destination);
    master = gainNode(0, comp);

    // a long, soft hall made from decaying noise
    const reverb = ctx.createConvolver();
    const len = Math.floor(ctx.sampleRate * 4.5);
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2.8;
    }
    reverb.buffer = ir;
    reverbIn = gainNode(0.7, null);
    reverbIn.connect(reverb).connect(master);

    // the pad has its own bus, so it can breathe
    padBus = gainNode(0.8, master);
    padBus.connect(gainNode(0.6, reverbIn));

    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const n = noise.getChannelData(0);
    for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;

    // the wind, always: filtered noise, swelling and turning like moving air
    const t = ctx.currentTime;
    const air = gainNode(0.0045, master);
    const bp = filter("bandpass", 800, 0.45, air);
    noiseSource(t, 1e6, bp);
    osc("sine", 0.07, t, 1e6, gainNode(0.003, air.gain));
    osc("sine", 0.044, t, 1e6, gainNode(300, bp.frequency));

    chordAt = noteAt = t + 0.2;
    birdAt = grainAt = t + 1;
  }

  function osc(type, freq, t, dur, dest) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = freq;
    o.connect(dest);
    o.start(t);
    o.stop(t + dur);
    return o;
  }

  function gainNode(value, dest) {
    const g = ctx.createGain();
    g.gain.value = value;
    if (dest) g.connect(dest);
    return g;
  }

  // a gain that rises quickly to peak and fades away over decay seconds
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

  function noiseSource(t, dur, dest) {
    const src = ctx.createBufferSource();
    src.buffer = noise;
    src.loop = dur > 1.5;
    src.connect(dest);
    src.start(t, rnd(0, 1.5));
    src.stop(t + dur);
    return src;
  }

  // the melody's voices, sent dry and into the hall
  function out(level) {
    const g = gainNode(1, master);
    g.connect(gainNode(level, reverbIn));
    return g;
  }

  const VOICES = {
    // a music box: a clear tone with a couple of soft overtones
    bell(t, f, v, wet = 0.7) {
      const dest = pan(out(wet), rnd(-0.5, 0.5));
      for (const [ratio, amp, decay] of [[1, 1, 2.6], [2, 0.3, 1.4], [3, 0.12, 0.8]]) {
        osc("sine", f * ratio, t, decay + 0.1, envGain(dest, t, 0.004, v * amp, decay));
      }
    },
    // a plucked string: bright at first, then mellowing
    pluck(t, f, v, wet = 0.5) {
      const env = envGain(pan(out(wet), rnd(-0.4, 0.4)), t, 0.003, v, 1.3);
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(f * 8, t);
      lp.frequency.exponentialRampToValueAtTime(f * 1.5, t + 0.5);
      lp.connect(env);
      osc("triangle", f, t, 1.4, lp);
      osc("sine", f * 2, t, 1.4, gainNode(0.3, lp));
    },
    // glass: bright, ringing, a little unearthly
    glass(t, f, v, wet = 0.8) {
      const dest = pan(out(wet), rnd(-0.7, 0.7));
      for (const [ratio, amp, decay] of [[1, 1, 3.6], [2.76, 0.35, 2], [5.4, 0.12, 1]]) {
        osc("sine", f * ratio, t, decay + 0.1, envGain(dest, t, 0.015, v * amp, decay));
      }
    },
  };

  // -------------------------------------------------------------------------
  // The music, scheduled a little ahead, every 150 ms
  // -------------------------------------------------------------------------
  function tick() {
    const t = ctx.currentTime;
    const ahead = t + 0.4;
    // after a pause (a hidden tab), pick up from now instead of catching up
    if (chordAt < t - 1) chordAt = t;
    if (noteAt < t - 1) noteAt = t + 0.5;

    // the pad breathes with them
    const b = now.breath;
    padBus.gain.setTargetAtTime(now.breathing ? 0.35 + 0.65 * b : 0.72 + 0.28 * b, t, 0.3);

    if (chordAt < ahead) {
      const len = mix(12, 8, now.energy); // the chords come a little sooner as they wake up
      playChord(chordAt, len);
      chordAt += len;
    }
    while (noteAt < ahead) {
      if (!now.breathing) playNote(noteAt);
      noteAt += mix(3.4, 1.1, now.energy) * pick([0.5, 1, 1, 1, 1.5, 2]);
    }

    // birds, when the picture has them: two quick rising whistles
    if (now.light > 0.3 && birdAt < ahead) {
      const at = Math.max(birdAt, t);
      const f = rnd(2600, 3800);
      const dest = pan(out(0.4), rnd(-0.9, 0.9));
      for (let i = 0; i < Math.floor(rnd(2, 4)); i++) {
        const o = osc("sine", f, at + i * 0.13, 0.12, envGain(dest, at + i * 0.13, 0.01, 0.006 * now.light, 0.09));
        o.frequency.setValueAtTime(f, at + i * 0.13);
        o.frequency.exponentialRampToValueAtTime(f * 1.25, at + i * 0.13 + 0.08);
      }
      birdAt = at + rnd(2, 9) / now.light;
    }

    // sand, trickling while it pours
    if (now.pouring) {
      grainAt = Math.max(grainAt, t);
      while (grainAt < ahead) {
        noiseSource(grainAt, rnd(0.004, 0.012), filter("highpass", rnd(3000, 6000), 0.8, gainNode(rnd(0.01, 0.03), pan(master, rnd(-0.2, 0.2)))));
        grainAt += rnd(0.02, 0.08);
      }
    }
  }

  // A chord held as a soft pad, slowly opening and closing, overlapping the next one.
  // Its brightness (how open the filter is) comes from the light in the view.
  function playChord(t, len) {
    const scale = mode();
    const root = STEPS[chordNumber++ % STEPS.length];
    // a low root, the root, the fifth, and the third an octave up
    const notes = [degree(scale, root) - 12, degree(scale, root), degree(scale, root + 4), degree(scale, root + 2) + 12];
    const dur = len + 3;
    const level = 0.024;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(level, t + 3);
    g.gain.setValueAtTime(level, t + dur - 3.5);
    g.gain.linearRampToValueAtTime(0, t + dur);
    g.connect(padBus);
    const cutoff = mix(520, 2200, now.light);
    const lp = filter("lowpass", cutoff, 0.6, g);
    lp.frequency.setValueAtTime(cutoff * 0.6, t);
    lp.frequency.linearRampToValueAtTime(cutoff * 1.2, t + dur / 2);
    lp.frequency.linearRampToValueAtTime(cutoff * 0.6, t + dur);
    for (const note of notes) {
      for (const side of [-1, 1]) {
        const o = osc("triangle", mtof(ROOT + note), t, dur + 0.1, pan(lp, side * 0.35));
        o.detune.value = side * 6;
      }
    }
  }

  // The melody wanders up and down the scale, mostly in small steps. The more energy, the higher it may go.
  function playNote(t) {
    const top = 5 + Math.round(now.energy * 8);
    step = Math.max(0, Math.min(top, step + pick([-2, -1, -1, 0, 1, 1, 2])));
    const f = mtof(ROOT + 12 + degree(mode(), step));
    const v = mix(0.035, 0.06, now.energy) * rnd(0.6, 1);
    const voice = now.energy > 0.6 && Math.random() < 0.35 ? "pluck" : "bell";
    VOICES[voice](t, f, v);
    if (Math.random() < 0.1 + now.energy * 0.2) VOICES[voice](t + 0.22, mtof(ROOT + 12 + degree(mode(), step + 2)), v * 0.5);
  }

  // -------------------------------------------------------------------------
  // What the sketch tells it
  // -------------------------------------------------------------------------
  // every frame: { light, energy, breath, breathing, doing, pouring }
  function update(state) {
    now = state;
    if (before === "resting" && now.doing === "leaving") cue("stand");
    if (before === "leaving" && now.doing === "gone") cue("gone");
    before = now.doing;
  }

  // small sounds for moments, in the current mode
  function cue(name, hue = 0) {
    if (!ctx || !enabled || ctx.state !== "running") return;
    const scale = mode();
    const note = (n) => mtof(ROOT + 12 + degree(scale, n));
    const t = ctx.currentTime + 0.03;
    if (name === "send") {
      // a butterfly sets off: a quick flutter down from above
      [11, 9, 7].forEach((n, i) => VOICES.glass(t + i * 0.09, note(n), 0.02));
    } else if (name === "land") {
      // its colour chooses the note
      const n = 7 + Math.floor((hue / 360) * 7);
      VOICES.bell(t, note(n), 0.06);
      VOICES.bell(t + 0.2, note(n + 2), 0.04);
    } else if (name === "stand") {
      // they get up: a phrase that rises
      [0, 2, 4, 7, 9, 11].forEach((n, i) => VOICES.pluck(t + i * 0.32, note(n), 0.05));
    } else if (name === "gone") {
      // and the music settles on D major
      [0, 4, 7, 14].forEach((n, i) => VOICES.glass(t + i * 0.4, mtof(ROOT + 12 + degree(MODES[3], n)), 0.03));
    }
  }

  // steps back while the page is offering help
  const level = () => VOLUME * (ducked ? 0.25 : 1);
  function fadeMaster(to, seconds) {
    const t = ctx.currentTime;
    master.gain.cancelScheduledValues(t);
    master.gain.setValueAtTime(master.gain.value, t);
    master.gain.linearRampToValueAtTime(to, t + seconds);
  }
  function duck(on) {
    ducked = on;
    if (ctx && enabled) fadeMaster(level(), on ? 0.6 : 2);
  }

  // -------------------------------------------------------------------------
  // Turning it on and off
  // -------------------------------------------------------------------------
  function start() {
    if (!ctx) init();
    if (!ctx) return;
    ctx.resume();
    fadeMaster(level(), 3);
    clearInterval(timer);
    timer = setInterval(tick, 150);
  }

  function stop() {
    if (!ctx) return;
    fadeMaster(0, 0.8);
    clearInterval(timer);
    setTimeout(() => {
      if (!enabled) ctx.suspend();
    }, 900);
  }

  const button = document.getElementById("sound");
  function showButton() {
    if (!button) return;
    button.setAttribute("aria-pressed", String(enabled));
    button.textContent = enabled ? "♪ Sound on" : "♪ Sound off";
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

  // Browsers only allow sound after someone does something, so it starts on the first click or key.
  const unlock = () => {
    window.removeEventListener("pointerdown", unlock);
    window.removeEventListener("keydown", unlock);
    if (enabled) start();
  };
  window.addEventListener("pointerdown", unlock);
  window.addEventListener("keydown", unlock);

  // quiet while the tab is hidden
  document.addEventListener("visibilitychange", () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend();
    else if (enabled) ctx.resume();
  });

  return { update, cue, duck };
})();
