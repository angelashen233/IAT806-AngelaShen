// Little Traveler: the story read out loud, with the browser's own speech voices (the Web Speech API).
// A narrator reads the narration, and each character speaks in a voice of their own: a different
// voice where the browser has several, and always their own pitch and pace. What the player says
// and thinks isn't read; those are their words.
// Lines are read one after another. Narration waits for its reading to finish before the story
// goes on, like an audiobook; clicking the story text skips the line being read.
// The 🗣 button in the header turns it off, and the choice is remembered for next time.
"use strict";

window.Voice = (() => {
  const KEY = "little-traveler-voice";
  const synth = window.speechSynthesis;
  const supported = Boolean(synth && window.SpeechSynthesisUtterance);
  let enabled = supported;
  try {
    if (localStorage.getItem(KEY) === "off") enabled = false;
  } catch {}

  // Each part: which kind of voice to look for, which one of those (so characters differ), pitch and pace.
  const CAST = {
    narrator: { kind: "f", slot: 0, pitch: 1, rate: 0.95 },
    wanderer: { kind: "f", slot: 1, pitch: 1.05, rate: 0.92 },
    fox: { kind: "f", slot: 2, pitch: 1.25, rate: 0.95 },
    king: { kind: "m", slot: 0, pitch: 0.7, rate: 0.85 },
    sad: { kind: "m", slot: 1, pitch: 0.85, rate: 0.78 },
    busy: { kind: "m", slot: 2, pitch: 1.15, rate: 1.2 },
    rider: { kind: "m", slot: 3, pitch: 0.95, rate: 1.08 },
    vain: { kind: "m", slot: 4, pitch: 1.3, rate: 1.02 },
    rose: { kind: "f", slot: 3, pitch: 1.2, rate: 0.95 },
    traveler: { kind: "f", slot: 4, pitch: 1.4, rate: 0.98 },
    drinker: { kind: "m", slot: 5, pitch: 0.8, rate: 0.82 },
  };

  // Voice names hint at what they sound like. ("female" is checked first, since it contains "male".)
  const HIGHER = /female|aria|jenny|zira|samantha|susan|hazel|libby|sonia|emma|michelle|ana\b|karen|moira|tessa|fiona|victoria|serena|natasha|clara|ava|allison|catherine|heera/i;
  const LOWER = /\bmale|guy|davis|david|mark|daniel|george|ryan|thomas|alex|fred|tom\b|christopher|eric|roger|steffan|brian|andrew|william|liam|oliver|james|rishi|aaron/i;
  // Better-sounding voices first: the neural "Natural"/"Online" voices (Edge), then Google's, then the rest.
  const quality = (v) => (/natural|online/i.test(v.name) ? 3 : /google|premium|enhanced/i.test(v.name) ? 2 : v.localService ? 1 : 0);

  let pools = { f: [], m: [], all: [] };
  function loadVoices() {
    const english = synth
      .getVoices()
      .filter((v) => /^en(-|_|$)/i.test(v.lang))
      .sort((a, b) => quality(b) - quality(a) || Number(/en-(US|GB)/i.test(b.lang)) - Number(/en-(US|GB)/i.test(a.lang)));
    pools = {
      f: english.filter((v) => HIGHER.test(v.name)),
      m: english.filter((v) => !HIGHER.test(v.name) && LOWER.test(v.name)),
      all: english,
    };
  }
  function voiceFor(part) {
    const pool = pools[part.kind].length ? pools[part.kind] : pools.all;
    return pool.length ? pool[part.slot % pool.length] : null;
  }
  if (supported) {
    loadVoices();
    synth.addEventListener?.("voiceschanged", loadVoices);
  }

  // -------------------------------------------------------------------------
  // The reading queue
  // -------------------------------------------------------------------------
  const queue = [];
  let current = null;

  function finish(item) {
    if (!item || item.done) return;
    item.done = true;
    clearTimeout(item.timer);
    item.el?.classList.remove("reading");
    item.resolve();
    if (current === item) {
      current = null;
      window.Sound?.duck(false);
      next();
    }
  }

  function next() {
    if (current || !queue.length) return;
    const item = queue.shift();
    if (!enabled) return finish(item);
    current = item;
    const part = CAST[item.who] || CAST.narrator;
    const u = new SpeechSynthesisUtterance(item.text);
    const voice = voiceFor(part);
    if (voice) {
      u.voice = voice;
      u.lang = voice.lang;
    }
    u.pitch = part.pitch;
    u.rate = part.rate;
    u.onend = u.onerror = () => finish(item);
    // some browsers forget to say when they've finished, so there's a generous time limit too
    item.timer = setTimeout(() => finish(item), 4000 + item.text.length * 110);
    item.el?.classList.add("reading");
    window.Sound?.duck(true);
    synth.speak(u);
  }

  // Reads a line. Resolves when it has been read (at once if reading is off).
  // Browsers only speak after the player has clicked or typed something, so earlier lines aren't read.
  function say(text, who = "narrator", el = null) {
    const active = navigator.userActivation ? navigator.userActivation.hasBeenActive : true;
    if (!enabled || !active || !text) return Promise.resolve();
    return new Promise((resolve) => {
      queue.push({ text: text.replace(/…/g, "..."), who, el, resolve });
      next();
    });
  }

  // Stops reading and lets anything waiting go on.
  function stop() {
    if (!supported) return;
    const waiting = queue.splice(0);
    const item = current;
    synth.cancel();
    waiting.forEach((w) => finish(w));
    finish(item);
  }

  // Skips just the line being read.
  function skip() {
    if (!current) return;
    const item = current;
    synth.cancel();
    finish(item);
  }

  // The header button
  const button = document.getElementById("voice-toggle");
  function showButton() {
    if (!button) return;
    button.hidden = !supported;
    button.setAttribute("aria-pressed", String(enabled));
    button.textContent = enabled ? "🗣 Voice on" : "🗣 Voice off";
    button.classList.toggle("off", !enabled);
  }
  showButton();
  button?.addEventListener("click", () => {
    enabled = !enabled;
    try {
      localStorage.setItem(KEY, enabled ? "on" : "off");
    } catch {}
    showButton();
    if (!enabled) stop();
  });

  // Quiet while the tab is hidden; the line is skipped rather than left hanging.
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop();
  });

  return { say, stop, skip, isOn: () => enabled };
})();
