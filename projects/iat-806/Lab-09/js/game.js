// Little Traveler: the story engine.
// The scenes follow docs/story-outline.md: choose what you're called, then be the rose (visitors come to you)
// or the traveler (you visit them, then become the rose). Each character's replies come from a language
// model through chat() (openrouter.js, ollama.js or webllm.js), with a prompt built in prompt.js.
// The model also says how the character feels, and that mood changes their face, the colours of the
// scene and how some scenes end. Without a model, the characters fall back to the written lines below.
"use strict";

const $ = (selector) => document.querySelector(selector);
const logEl = $("#log");
const controls = $("#controls");
const stage = $("#stage");
const statusEl = $("#ai-status");
const supportEl = $("#support");

// ---------------------------------------------------------------------------
// The characters' display names. Their personalities for the AI live in characters/<id>.md.
// The written lines used when the AI is offline sit in each scene below, one for each moment,
// so they always fit what just happened.
// ---------------------------------------------------------------------------
const CHARS = {
  wanderer: { name: "The Other Traveler" },
  king: { name: "The King" },
  sad: { name: "The Sad One" },
  busy: { name: "The Busy Man" },
  fox: { name: "The Fox" },
  rider: { name: "The Plane Rider" },
  vain: { name: "The Vain One" },
  drinker: { name: "The Drinker" },
  // these two only talk in the picture, when they aren't the player (picture-chat.js)
  rose: { name: "The Rose" },
  traveler: { name: "The Little Traveler" },
};

// ---------------------------------------------------------------------------
// The story state
// ---------------------------------------------------------------------------
const S = {};

function resetState() {
  Object.assign(S, {
    name: "little traveler", // what the player is called
    calledThe: "the little traveler", // the same, ready for a sentence ("You are the little traveler.")
    role: "traveler", // "rose" or "traveler"
    chosen: false, // true once the player has chosen which of the two they are
    visited: [], // the planets the traveler has been to, in order
    takenBy: null, // the visitor the rose went away with, if they did
    hasTraveled: false, // true once the traveler has become the rose
    petals: 5,
    thoughts: [], // everything the player wondered, for the ending
    story: [], // everything said and chosen, in order: [number, who, words] (keepsake.js)
    notMine: new Set(), // the numbers of lines in the story that were written for the player, not by them
    play: PlayData.begin(), // how much they listen, skip and answer, as numbers (play-data.js)
    moods: {}, // how each character felt when the player left them, from the model's MOOD answers
    path: "traveler", // the path chosen at the start, saved with their answers
    saving: false, // whether they agreed to have their answers saved
    // a new random id for each playthrough, so answers can be grouped (only exists when served over http)
    playerId: crypto.randomUUID ? crypto.randomUUID() : "",
  });
}

// ---------------------------------------------------------------------------
// Saving answers to the records database, only if the player agreed. The database needs the
// small server in server/server.js (`npm start`); on GitHub Pages there's no server, so nothing is saved
// and the game doesn't offer to save.
// ---------------------------------------------------------------------------
const recordsServer = location.protocol.startsWith("http")
  ? fetch("/api/health").then((res) => res.ok, () => false)
  : Promise.resolve(false);

function record(character, kind, text, told = false) {
  if (!S.saving || !text) return;
  fetch("/api/record", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ playerId: S.playerId, called: S.name, path: S.path, character, kind, told, text }),
  }).catch(() => {}); // a failed save shouldn't interrupt the story
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);

// ---------------------------------------------------------------------------
// Writing to the page
// ---------------------------------------------------------------------------
// Remembers something for the keepsake at the end.
function keep(who, text) {
  S.story.push([S.story.length, who, text]);
}

function addLine(kind, text, who) {
  if (kind === "speech" || kind === "you") keep(who, text);
  if (kind === "thought") keep("You thought", text);
  const p = document.createElement("p");
  p.className = kind;
  if (who) {
    const label = document.createElement("span");
    label.className = "who";
    label.textContent = who;
    p.append(label);
  }
  p.append(document.createTextNode(text));
  logEl.append(p);
  logEl.scrollTop = logEl.scrollHeight;
  return p;
}

// Narration is read aloud (voice.js) and the story waits for each line to be read.
// Clicking the words goes straight to the next line, and "Skip ahead" goes to the next choice.
let skipping = false; // true from "Skip ahead" until the player has something to do
let nextLine = () => {};
let hurries = 0; // how many times they've clicked to go faster

// Was a line heard to the end, or did they click past it while it was being told?
function countLine(before) {
  if (hurries === before) S.play.listened += 1;
  else if (skipping) S.play.skipped += 1;
  else S.play.next += 1;
}
const savePlay = (finished = false) =>
  PlayData.save(S.play, { finished, path: S.chosen ? S.path : "", voice: window.Voice?.isOn() ? "on" : "off", model: aiState === "online" ? window.CHAT_INFO.model : "written lines", petals: S.petals });
const hurryEl = $("#hurry");

async function narrate(...texts) {
  hurryEl.classList.add("on");
  for (const text of texts) {
    const line = addLine("narration", text);
    if (skipping) {
      S.play.skipped += 1;
      continue;
    }
    const before = hurries;
    await Promise.race([
      Promise.all([sleep(500), window.Voice?.say(text, "narrator", line)]),
      new Promise((resolve) => (nextLine = resolve)),
    ]);
    countLine(before);
  }
  hurryEl.classList.remove("on");
}

// When the buttons or the text box take up room, the newest words stay in view.
let follow = true; // not at the ending, where the page opens at the results
new ResizeObserver(() => {
  if (follow) logEl.scrollTop = logEl.scrollHeight;
}).observe(logEl);

function hurry() {
  hurries += 1;
  window.Voice?.stop();
  nextLine();
}
logEl.addEventListener("click", hurry);
$("#skip").addEventListener("click", () => {
  // with a choice already on screen there's nothing to skip to: this only stops the reading
  skipping = !controls.childElementCount;
  hurry();
});

// Called when the player has something to choose or type: the skipping is over.
function yourTurn() {
  if (skipping) window.Voice?.stop();
  skipping = false;
}

function clearControls() {
  controls.replaceChildren();
}

function makeButton(label, primary, onClick) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = label;
  if (primary) button.className = "primary";
  button.addEventListener("click", () => {
    window.Sound?.click();
    onClick();
  });
  return button;
}

// A row of buttons. Resolves with the value of the one clicked.
function choose(options) {
  return new Promise((resolve) => {
    yourTurn();
    clearControls();
    const row = document.createElement("div");
    row.className = "choices";
    options.forEach((option, i) => {
      row.append(
        makeButton(option.label, i === 0, () => {
          if (!/^Begin/.test(option.label)) keep("You chose", option.label);
          clearControls();
          resolve(option.value);
        }),
      );
      row.lastChild.dataset.value = option.value;
    });
    controls.append(row);
    if (!window.PictureChat?.isOpen()) row.querySelector("button").focus(); // don't interrupt typing in the picture
  });
}

// Like choose(), but the player can also click the choice in the picture: anyone (or any planet) there
// whose name is the value of a button. The buttons stay, for keyboards and screen readers.
function chooseInPicture(options) {
  window.PictureChat?.close();
  const chosen = choose(options);
  for (const { value } of options) stage.querySelector(`.poke[data-poke="${value}"]`)?.classList.add("pickable");
  return chosen.finally(() => stage.querySelectorAll(".pickable").forEach((el) => el.classList.remove("pickable")));
}

// Clicks the button for something picked in the picture. False if it isn't a choice right now.
function pickInPicture(target) {
  if (!target.classList.contains("pickable") || controls.inert) return false;
  bounce(target);
  controls.querySelector(`[data-value="${target.dataset.poke}"]`)?.click();
  return true;
}

// A text box with buttons. Buttons marked needsText won't go until something is typed.
// Enter presses the first button; Shift+Enter makes a new line.
// `suggestions` are things the player might say (written-lines.js): tapping one puts it in the box to send or change.
function ask({ placeholder, buttons, suggestions = [] }) {
  return new Promise((resolve) => {
    yourTurn();
    clearControls();
    const box = document.createElement("textarea");
    box.rows = 2;
    box.maxLength = 500;
    box.placeholder = placeholder;
    const row = document.createElement("div");
    row.className = "choices";

    if (suggestions.length) {
      const ideas = document.createElement("div");
      ideas.className = "suggestions";
      ideas.setAttribute("aria-label", "Ideas for what to say");
      for (const idea of suggestions) {
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = "chip";
        chip.textContent = idea;
        chip.addEventListener("click", () => {
          box.value = idea;
          box.classList.remove("needed");
          box.focus();
        });
        ideas.append(chip);
      }
      controls.append(ideas);
    }

    const press = (option) => {
      const text = box.value.trim();
      if (option.needsText && !text) {
        box.classList.add("needed");
        box.focus();
        return;
      }
      if (option.value !== "name") {
        const answered = text && option.value !== "leave";
        S.play.lengths.push(answered ? text.length : 0);
        if (answered) S.play.words.push(text.split(/\s+/).length);
        savePlay();
      }
      if (/^(leave|keep)$/.test(option.value)) keep("You chose", option.label); // "Move on", "Keep it to yourself"…
      clearControls();
      resolve({ value: option.value, text });
    };
    buttons.forEach((option, i) => row.append(makeButton(option.label, i === 0, () => press(option))));
    box.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        press(buttons[0]);
      }
    });

    controls.append(box, row);
    if (!window.PictureChat?.isOpen()) box.focus();
  });
}

// ---------------------------------------------------------------------------
// Care: if the player's own words sound like real distress, show where to find help.
// ---------------------------------------------------------------------------
const DISTRESS = /\b(kill myself|killing myself|suicid\w*|end my life|want to die|wanna die|hurt myself|self[- ]?harm|no reason to live|don'?t want to (be here|live))\b/i;

function showSupport() {
  supportEl.hidden = false;
}
$("#support-close").addEventListener("click", () => {
  supportEl.hidden = true;
});

// ---------------------------------------------------------------------------
// Talking to a character's agent
// ---------------------------------------------------------------------------
// A conversation keeps the history the agent sees: the whole scene so far goes into every prompt,
// because the model forgets everything between calls. It starts with a [scene] line of narration.
let activeConv = null; // the conversation in the scene now, shared with the picture's chat bubble

function meet(id, scene) {
  showMood(null); // a new character: nobody's mood yet
  activeConv = { id, history: [{ role: "user", content: `[${scene}]` }] };
  return activeConv;
}

// ---------------------------------------------------------------------------
// Moods: what the model's MOOD answer changes
// ---------------------------------------------------------------------------
const moodEl = $("#mood");
const MOOD_FACE = { happy: "smile", calm: "calm", curious: "curious", surprised: "surprised", worried: "worried", sad: "sad", angry: "angry" };

// Shows how a character feels: their face on the stage, the colours of the scene (style.css,
// #stage[data-feeling]) and a line under the picture. The last mood is remembered for the ending.
function showMood(id, mood) {
  if (!id || !mood) {
    delete stage.dataset.feeling;
    moodEl.textContent = "";
    return;
  }
  if (id !== "rose" && id !== "traveler") S.moods[id] = mood; // the ending counts the people you met
  setFace(id, MOOD_FACE[mood]);
  stage.dataset.feeling = mood; // not data-mood: that's the place's weather, set by draw()
  moodEl.textContent = `${Prompt.MOODS[mood]} ${CHARS[id].name} seems ${mood}.`;
  moodEl.classList.remove("changed");
  void moodEl.offsetWidth; // restarts the little pop animation
  moodEl.classList.add("changed");
}

// Did the player leave this character feeling better ("lighter") or worse ("heavier")?
// null when the model never said, for example without a model: the scene then ends the usual way.
function leftFeeling(id) {
  const mood = S.moods[id];
  if (!mood) return null;
  return ["happy", "calm", "curious", "surprised"].includes(mood) ? "lighter" : "heavier";
}

// A scripted line from the character (from the story outline), shown and remembered.
function says(conv, text) {
  conv.history.push({ role: "assistant", content: text });
  const line = addLine("speech", text, CHARS[conv.id].name);
  // read in their own voice, after whatever is being read now
  if (skipping) S.play.skipped += 1;
  else if (window.Voice?.isOn()) {
    const before = hurries;
    Voice.say(text, conv.id, line).then(() => countLine(before));
  }
  pokeFigure(conv.id, false); // they move a little as they speak
}

// Something the player says out loud to the character. Lines the story writes for them
// (scripted) aren't saved as their answers.
// `own` is for their own words when those have already been saved as a thought.
function playerSays(conv, text, { scripted = false, own = !scripted } = {}) {
  conv.history.push({ role: "user", content: text });
  addLine("you", text, "You");
  if (!own) S.notMine.add(S.story.length - 1);
  // the traveler's face follows what they say
  if (S.role === "traveler" && window.Script) setFace("traveler", Script.faceFor(text));
  if (scripted) return;
  record(conv.id, "said", text);
  if (DISTRESS.test(text)) showSupport();
}

// Something that happens, shown to the player and told to the agent as narration.
async function happens(conv, text) {
  conv.history.push({ role: "user", content: `[${text}]` });
  await narrate(text);
}

let aiState = "unknown";
let agentBusy = false; // true while the model is writing an answer
let offlineNoted = false;

let offlineReason = "";

function setStatus(state, reason = "") {
  aiState = state;
  if (reason) offlineReason = reason.replace(/[.\s]+$/, ""); // the note adds its own full stop
  statusEl.className = `status ${state}`;
  const info = window.CHAT_INFO;
  statusEl.textContent =
    state === "online" ? `Characters: AI (${info.way}, ${info.model})` : state === "offline" ? "Characters: written lines" : "";
}

// Asks the character's agent for its next line, through chat(). With `say`, the agent delivers that
// scripted line in its own words. The answer's MOOD changes the scene (showMood).
// Returns null if there's no model, it failed, or its answer couldn't be used: the caller then
// uses a written line instead.
async function askAgent(conv, say) {
  if (typeof window.chat !== "function") {
    setStatus("offline", "no chat() script is loaded in index.html");
    return null;
  }
  if (!(await Prompt.ready)) {
    setStatus("offline", "the character files couldn't be loaded: open the game with Live Server");
    return null;
  }
  // Models on this computer only write replies: they're slow, so the story's own lines keep their
  // written versions. And when the player's words sound like real distress, a small model isn't
  // asked: the written caring reply is used instead.
  const small = Boolean(window.CHAT_INFO?.small);
  if (say && window.CHAT_INFO?.local) return null;
  if (small && DISTRESS.test(lastSaid(conv))) return null;
  const name = CHARS[conv.id].name;
  const prompt = Prompt.build({
    small,
    id: conv.id,
    history: conv.history,
    name,
    player: { name: S.name, role: S.chosen ? S.role : "visitor", hasTraveled: S.hasTraveled, visited: S.visited },
    say,
  });
  try {
    agentBusy = true;
    const raw = await window.chat(prompt).finally(() => (agentBusy = false));
    const said = conv.history.filter((turn) => turn.role === "assistant").map((turn) => turn.content);
    const answer = Prompt.parse(raw, name, said);
    setStatus("online");
    // a model that stops to mention a crisis line may have noticed something the distress check missed
    if (Prompt.isRefusal(raw) && /helpline|hotline|lifeline|crisis|suicide/i.test(raw)) showSupport();
    if (!answer) return null; // the model didn't follow the format this time
    showMood(conv.id, answer.mood);
    return answer.line;
  } catch (error) {
    console.warn("chat() failed:", error);
    setStatus("offline", error.message);
    return null;
  }
}

function noteOffline() {
  if (aiState === "offline" && !offlineNoted) {
    offlineNoted = true;
    addLine(
      "narration care",
      `(The AI isn't answering${offlineReason ? `: ${offlineReason}` : ""}. The characters will speak from their written lines.)`,
    );
  }
}

// The last thing the player said out loud in this conversation.
const lastSaid = (conv) => [...conv.history].reverse().find((turn) => turn.role === "user" && !turn.content.startsWith("["))?.content || "";

// The character's reply to the conversation so far.
// `fallback` is the written line for this exact moment (or a list of ways to say it), used when the AI
// isn't available; it's led by a reaction to what the player just said (written-lines.js), when one fits.
async function talk(conv, fallback) {
  const waiting = addLine("speech typing", "…", CHARS[conv.id].name);
  let text = await askAgent(conv);
  waiting.remove();
  if (!text) {
    const written = Array.isArray(fallback) ? fallback[Math.floor(Math.random() * fallback.length)] : fallback;
    const reaction = window.Script?.react(conv.id, lastSaid(conv)) || "";
    text = reaction ? `${reaction} ${written}` : written;
    noteOffline();
  }
  says(conv, text);
  return text;
}

// A scripted line (from the story outline), different each time: the agent says it in its own words,
// or without the AI, one of the written versions in written-lines.js. `key` names the line there.
async function speak(conv, key) {
  const written = window.Script?.opener(key) || key;
  const waiting = addLine("speech typing", "…", CHARS[conv.id].name);
  const text = await askAgent(conv, written);
  waiting.remove();
  if (!text) noteOffline();
  says(conv, text || written);
}

// Free conversation: the player can say a few things, or move on at any point.
// `lines` are the written replies, in order; there's one turn for each.
// `ideas` names the suggestions to offer (written-lines.js), by default the character's own.
async function converse(conv, { lines, placeholder = "Say something…", leave = "Move on", ideas = conv.id }) {
  for (const line of lines) {
    const { value, text } = await ask({
      placeholder,
      suggestions: window.Script?.suggestions(ideas) || [],
      buttons: [
        { label: "Say it", value: "say", needsText: true },
        { label: leave, value: "leave" },
      ],
    });
    if (value === "leave") return;
    playerSays(conv, text);
    await talk(conv, line);
  }
}

// "You wonder…": the player types what they think, then chooses whether to tell the character.
// `reply` is the written line for when they tell.
async function wonder(conv, { tell, reply }) {
  await narrate("You wonder…");
  const { value, text } = await ask({
    placeholder: "Type what you think…",
    buttons: [
      { label: tell, value: "tell", needsText: true },
      { label: "Keep it to yourself", value: "keep" },
    ],
  });
  if (text) {
    S.thoughts.push({ who: CHARS[conv.id].name, text, told: value === "tell" });
    record(conv.id, "thought", text, value === "tell");
    if (DISTRESS.test(text)) showSupport();
  }
  if (value === "tell") {
    playerSays(conv, text, { scripted: true, own: true }); // already saved above, as a thought they told
    await talk(conv, reply);
    return true;
  }
  if (text) addLine("thought", text);
  return false;
}

// A private "you wonder" with nobody to tell. `id` is who it's about, for the records.
async function wonderAlone(about, id) {
  const { text } = await ask({
    placeholder: "Type what you think, or leave it blank…",
    buttons: [{ label: "Continue", value: "ok" }],
  });
  if (text) {
    S.thoughts.push({ who: about, text, told: false });
    record(id, "thought", text);
    if (DISTRESS.test(text)) showSupport();
    addLine("thought", text);
  }
  return text;
}

// ---------------------------------------------------------------------------
// The rose's petals. One always falls after the king touches the rose. Another falls each time the
// player shows they're sad that a visitor has left: with the king's, that makes five, all of them.
// ---------------------------------------------------------------------------
// Is the player sad that this visitor left? The model decides; without it, the words do.
async function sadTheyLeft(conv, feeling) {
  const said = conv.history
    .filter((turn) => turn.role === "user" && !turn.content.startsWith("["))
    .map((turn) => turn.content)
    .join(" ");
  // real distress is never part of the score: the help note has been shown instead
  if (DISTRESS.test(said) || DISTRESS.test(feeling)) return false;
  if (!said && !feeling) return false;
  if (typeof window.chat === "function" && aiState !== "offline") {
    try {
      agentBusy = true;
      const raw = await window.chat(Prompt.buildGoodbye({ name: CHARS[conv.id].name, said, feeling }));
      const answer = Prompt.parseGoodbye(raw);
      if (answer !== null) return answer;
    } catch (error) {
      console.warn("chat() failed:", error);
    } finally {
      agentBusy = false;
    }
  }
  return Script.sadGoodbye(said, feeling);
}

// After a visitor has gone: how does the rose feel? `feeling` is given if the story has already asked.
async function goodbye(conv, feeling) {
  if (feeling === undefined) {
    const { text } = await ask({
      placeholder: "They've gone. How do you feel? (You can leave it blank.)",
      suggestions: ["I miss them already.", "I'm glad they came.", "I like the quiet."],
      buttons: [{ label: "Continue", value: "ok" }],
    });
    feeling = text;
    if (text) {
      S.thoughts.push({ who: `${CHARS[conv.id].name}, leaving`, text, told: false });
      record(conv.id, "thought", text);
      if (DISTRESS.test(text)) showSupport();
      addLine("thought", text);
    }
  }
  if (!(await sadTheyLeft(conv, feeling))) return;
  S.petals -= 1;
  drawRose(null, true);
  window.Sound?.cue("petal");
  await narrate("You're sad to see them go. A petal lets go too, and drifts down beside your roots.");
}

// ---------------------------------------------------------------------------
// Drawing the stage: the night sky, a small planet with its own scenery, and whoever is on it.
// Everything is SVG drawn in code. The animations (twinkling, breathing, a fluttering scarf…)
// are CSS classes in style.css, and they switch off for players who prefer reduced motion.
// ---------------------------------------------------------------------------

// The planet is a big circle whose top curves up from the bottom of the stage.
const PLANET = { cx: 200, cy: 420, r: 240 };
const groundY = (x) => PLANET.cy - Math.sqrt(PLANET.r ** 2 - (x - PLANET.cx) ** 2);

// Textures, painted once on a canvas when the page loads (there are no image files):
// - grain: fine film grain with a few fibres, mid-grey, laid over the whole stage with an "overlay" blend
// - paper: off-white with specks, fibres and soft blotches, multiplied into the text panel
// - mottle: soft blotches and speckles, multiplied into each planet's surface so it looks painted
const TEXTURES = (() => {
  const make = (size, paint) => {
    const c = document.createElement("canvas");
    c.width = c.height = size;
    const g = c.getContext("2d");
    paint(g, size);
    return c.toDataURL("image/png");
  };
  const fibres = (g, size, count, color, width) => {
    g.strokeStyle = color;
    g.lineWidth = width;
    for (let i = 0; i < count; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const a = Math.random() * Math.PI * 2;
      const len = 6 + Math.random() * 22;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + Math.cos(a + 0.6) * len * 0.5, y + Math.sin(a + 0.6) * len * 0.5, x + Math.cos(a) * len, y + Math.sin(a) * len);
      g.stroke();
    }
  };
  const blotches = (g, size, count, rgb, alpha, rMin, rMax) => {
    for (let i = 0; i < count; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const r = rMin + Math.random() * (rMax - rMin);
      // draw each blotch at its wrapped positions too, so the tile repeats without seams
      for (const dx of [-size, 0, size]) {
        for (const dy of [-size, 0, size]) {
          const grad = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
          grad.addColorStop(0, `rgba(${rgb},${alpha})`);
          grad.addColorStop(1, `rgba(${rgb},0)`);
          g.fillStyle = grad;
          g.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
        }
      }
    }
  };
  const noise = (g, size, pixel) => {
    const img = g.getImageData(0, 0, size, size);
    for (let i = 0; i < img.data.length; i += 4) {
      const [r, gg, b] = pixel(img.data[i], img.data[i + 1], img.data[i + 2]);
      img.data[i] = r;
      img.data[i + 1] = gg;
      img.data[i + 2] = b;
      img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  };

  return {
    grain: make(256, (g, s) => {
      g.fillStyle = "#808080";
      g.fillRect(0, 0, s, s);
      noise(g, s, (v) => {
        const n = v + (Math.random() - 0.5) * 70;
        return [n, n, n];
      });
      fibres(g, s, 40, "rgba(255,255,255,.18)", 0.6);
      fibres(g, s, 30, "rgba(0,0,0,.14)", 0.5);
    }),
    paper: make(300, (g, s) => {
      g.fillStyle = "#fff";
      g.fillRect(0, 0, s, s);
      blotches(g, s, 18, "150,120,70", 0.05, 30, 90);
      noise(g, s, (r, gg, b) => {
        const d = Math.random() ** 3 * 24;
        return [r - d, gg - d, b - d * 1.2];
      });
      fibres(g, s, 70, "rgba(140,110,60,.12)", 0.7);
      fibres(g, s, 25, "rgba(255,255,255,.5)", 0.8);
    }),
    mottle: make(256, (g, s) => {
      g.fillStyle = "#fff";
      g.fillRect(0, 0, s, s);
      blotches(g, s, 26, "40,30,60", 0.16, 12, 46);
      blotches(g, s, 30, "255,255,255", 0.35, 6, 20);
      noise(g, s, (r, gg, b) => {
        const d = Math.random() < 0.06 ? Math.random() * 60 : Math.random() * 14;
        return [r - d, gg - d, b - d];
      });
    }),
  };
})();
// the page's paper and grain use the same textures (see style.css)
document.documentElement.style.setProperty("--paper-texture", `url(${TEXTURES.paper})`);
document.documentElement.style.setProperty("--grain-texture", `url(${TEXTURES.grain})`);

// Shared colours and glows, defined once per drawing.
const DEFS = `<defs>
  <pattern id="grain" patternUnits="userSpaceOnUse" width="110" height="110"><image href="${TEXTURES.grain}" width="110" height="110"/></pattern>
  <pattern id="mottle" patternUnits="userSpaceOnUse" width="150" height="150"><image href="${TEXTURES.mottle}" width="150" height="150"/></pattern>
  <radialGradient id="vignette" cx=".5" cy=".45" r=".75">
    <stop offset=".55" stop-color="#05030f" stop-opacity="0"/><stop offset="1" stop-color="#05030f" stop-opacity=".45"/>
  </radialGradient>
  <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#090d29"/><stop offset=".6" stop-color="#1b2156"/><stop offset="1" stop-color="#4b3b72"/>
  </linearGradient>
  <radialGradient id="glow"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
  <radialGradient id="warm"><stop offset="0" stop-color="#ffd27a" stop-opacity=".6"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/></radialGradient>
  <linearGradient id="glass" x1="0" x2="1">
    <stop offset="0" stop-color="#dff1ff" stop-opacity=".38"/><stop offset=".45" stop-color="#dff1ff" stop-opacity=".05"/><stop offset="1" stop-color="#dff1ff" stop-opacity=".24"/>
  </linearGradient>
  <radialGradient id="petal" cx=".4" cy=".3" r=".8"><stop offset="0" stop-color="#f28a96"/><stop offset="1" stop-color="#a52f3d"/></radialGradient>
  <linearGradient id="leaf" x1="0" x2="1"><stop offset="0" stop-color="#5aa865"/><stop offset="1" stop-color="#2f6b37"/></linearGradient>
  <linearGradient id="mirror" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#f4fbff"/><stop offset=".5" stop-color="#b9dbe8"/><stop offset="1" stop-color="#e8f6fb"/>
  </linearGradient>
  <radialGradient id="neb-rose"><stop offset="0" stop-color="#d873b4" stop-opacity=".3"/><stop offset="1" stop-color="#d873b4" stop-opacity="0"/></radialGradient>
  <radialGradient id="neb-teal"><stop offset="0" stop-color="#4fb7c9" stop-opacity=".22"/><stop offset="1" stop-color="#4fb7c9" stop-opacity="0"/></radialGradient>
  <radialGradient id="neb-violet"><stop offset="0" stop-color="#7b6ee0" stop-opacity=".3"/><stop offset="1" stop-color="#7b6ee0" stop-opacity="0"/></radialGradient>
  <radialGradient id="band">
    <stop offset="0" stop-color="#ece8ff" stop-opacity=".22"/><stop offset=".5" stop-color="#c9c3ff" stop-opacity=".08"/><stop offset="1" stop-color="#c9c3ff" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="mote"><stop offset="0" stop-color="#fff8e0"/><stop offset=".3" stop-color="#ffe7a6" stop-opacity=".7"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/></radialGradient>
  <radialGradient id="ffly"><stop offset="0" stop-color="#f6ffc2"/><stop offset=".25" stop-color="#dcff7d" stop-opacity=".8"/><stop offset="1" stop-color="#b8f05a" stop-opacity="0"/></radialGradient>
  <linearGradient id="beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <linearGradient id="goldbeam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe08a" stop-opacity=".5"/><stop offset="1" stop-color="#ffe08a" stop-opacity="0"/></linearGradient>
  <radialGradient id="haze"><stop offset="0" stop-color="#d9b07e" stop-opacity=".24"/><stop offset="1" stop-color="#d9b07e" stop-opacity="0"/></radialGradient>
  <radialGradient id="sun"><stop offset="0" stop-color="#fff3c4"/><stop offset=".6" stop-color="#ffc37a"/><stop offset="1" stop-color="#ff8f6b"/></radialGradient>
  <radialGradient id="sunglow"><stop offset="0" stop-color="#ffb37a" stop-opacity=".55"/><stop offset="1" stop-color="#ff7a6b" stop-opacity="0"/></radialGradient>
  <linearGradient id="shade" x1="0" x2="1"><stop offset=".4" stop-color="#0a0820" stop-opacity="0"/><stop offset="1" stop-color="#0a0820" stop-opacity=".5"/></linearGradient>
  <linearGradient id="aur" x1="0" x2="1">
    <stop offset="0" stop-color="#7ef0c0" stop-opacity="0"/><stop offset=".3" stop-color="#7ef0c0" stop-opacity=".55"/>
    <stop offset=".7" stop-color="#6ccff6" stop-opacity=".45"/><stop offset="1" stop-color="#6ccff6" stop-opacity="0"/>
  </linearGradient>
  <clipPath id="pclip"><circle cx="200" cy="420" r="240"/></clipPath>
  <radialGradient id="contact"><stop offset="0" stop-color="#05040f" stop-opacity=".55"/><stop offset=".55" stop-color="#05040f" stop-opacity=".32"/><stop offset="1" stop-color="#05040f" stop-opacity="0"/></radialGradient>
</defs>`;

// Players who prefer reduced motion get a still picture.
const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
const R = (a, b) => a + Math.random() * (b - a);
const many = (n, make) => Array.from({ length: n }, (_, i) => make(i)).join("");

// The sky is built once and stays put between scenes, so its slow motions never jump:
// nebulae, the Milky Way, stars that turn slowly overhead, far-off planets drifting,
// and shooting stars. The sky goes all the way round the planet, so turning (lookAround) always finds
// more of it. Light comes from the left, where the sun is in the places that show one.
const SKY = (() => {
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const tints = ["#fff", "#fff", "#fff", "#d6e4ff", "#ffe9c7"];
  const dot = (x, y, r, o, twinkle) =>
    `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(2)}" fill="${tints[Math.floor(rand() * tints.length)]}" opacity="${o.toFixed(2)}"${
      twinkle ? ` class="twinkle" style="animation-delay:${(rand() * 4).toFixed(2)}s;animation-duration:${(2.4 + rand() * 3).toFixed(2)}s"` : ""
    }/>`;
  // spread wider than the stage, since the whole sky turns a little
  const stars = many(150, () => dot(rand() * 480 - 40, rand() * 245 - 10, rand() * 1.1 + 0.25, rand() * 0.5 + 0.4, rand() < 0.4));
  // the Milky Way: a faint band, dusted with tiny stars along its length
  const band = many(110, () => {
    const u = rand();
    const off = (rand() + rand() + rand() - 1.5) * 22;
    return dot(-40 + u * 480, 150 - u * 135 + off, rand() * 0.5 + 0.2, rand() * 0.4 + 0.25, rand() < 0.15);
  });
  const sparkle = (x, y, s, delay = 0) =>
    `<g transform="translate(${x},${y}) scale(${s})"><circle r="5" fill="url(#glow)" opacity=".5"/>
      <path class="twinkle" style="animation-delay:${delay}s" d="M0 -5 L1 -1 L5 0 L1 1 L0 5 L-1 1 L-5 0 L-1 -1Z" fill="#fff8dc"/></g>`;
  // the rest of the sky, out of sight until you turn: stars in a wide ring round the planet
  const farStars = [0.6, 1.2, 1.9].map((size, s) => {
    let d = "";
    for (let i = 0; i < [725, 400, 104][s]; i++) {
      const a = rand() * Math.PI * 2;
      const r = Math.sqrt(230 ** 2 + rand() * (600 ** 2 - 230 ** 2));
      const x = PLANET.cx + Math.cos(a) * r;
      const y = PLANET.cy + Math.sin(a) * r;
      if (x > -40 && x < 440 && y > -10 && y < 235) continue; // the part above already has its stars
      d += `M${x.toFixed(1)} ${y.toFixed(1)}h.01`;
    }
    return `<path d="${d}" stroke="${["#fff", "#e4ebff", "#fff0cf"][s]}" stroke-width="${size}" stroke-linecap="round" opacity="${[0.6, 0.7, 0.85][s]}"/>`;
  }).join("");
  // and things to find there. deg is how far round the sky from the top, r how far out.
  const there = (deg, r, markup) => `<g transform="rotate(${deg} ${PLANET.cx} ${PLANET.cy}) translate(${PLANET.cx},${PLANET.cy - r})">${markup}</g>`;
  const globe = (r, light, dark) => `<circle r="${r}" fill="${light}"/><path d="M0 -${r} A${r} ${r} 0 0 1 0 ${r} A${r * 1.45} ${r * 1.45} 0 0 0 0 -${r}Z" fill="${dark}"/>`;
  const beyond = [
    there(52, 350, `<g transform="rotate(-24)"><ellipse rx="34" ry="12" fill="url(#neb-violet)"/><ellipse rx="9" ry="4.5" fill="url(#glow)"/>
      <path d="M0 0 Q12 -9 24 -2 M0 0 Q-12 9 -24 2 M3 3 Q15 5 27 -5 M-3 -3 Q-15 -5 -27 5" stroke="#d9d0ff" stroke-width="1.6" fill="none" opacity=".55" stroke-linecap="round"/></g>`),
    there(84, 345, `${globe(13, "#86c7b4", "#4e8c80")}<g transform="translate(26,-16)">${globe(6, "#f0c987", "#b98d4d")}</g>`),
    there(116, 355, `<path d="M0 0 L54 -20 L50 -8Z" fill="#cfe6ff" opacity=".35"/><circle r="9" fill="url(#glow)" opacity=".7"/><circle r="3.2" fill="#f2f8ff"/>`),
    // a constellation shaped like a rose
    there(150, 345, `<path d="M0 36 L-2 8 L-14 -4 L-9 -18 L0 -10 L9 -18 L14 -4 L-2 8 M-1 22 L14 14" stroke="#cdd8ff" stroke-width=".7" fill="none" opacity=".6"/>
      ${[[0, 36], [-2, 8], [-14, -4], [-9, -18], [0, -10], [9, -18], [14, -4], [14, 14], [-1, 22]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.7" fill="#fff8dc"/>`).join("")}`),
    there(186, 350, `${globe(19, "#a987d6", "#6a4b99")}<ellipse rx="33" ry="7" fill="none" stroke="#dcc8f5" stroke-width="2.2" transform="rotate(14)"/>`),
    there(222, 345, [[-24, 3, 4], [-11, -8, 6], [2, 4, 5], [15, -6, 3], [24, 6, 5]].map(([x, y, r]) => `<path d="M${x - r} ${y} L${x - r * 0.4} ${y - r} L${x + r * 0.7} ${y - r * 0.7} L${x + r} ${y + r * 0.3} L${x} ${y + r}Z" fill="#8d8496"/>`).join("")),
    there(258, 350, `${globe(11, "#e98f8f", "#a95560")}`),
    there(296, 345, `<circle r="26" fill="url(#neb-teal)"/><circle r="15" fill="none" stroke="#8fe3ea" stroke-width="3" opacity=".35"/><circle r="2" fill="#fff"/>`),
    // higher up, seen in the taller picture of the book layout
    there(-14, 505, `<g transform="rotate(18) scale(1.15)"><ellipse rx="36" ry="13" fill="url(#neb-rose)"/><ellipse rx="10" ry="4.5" fill="url(#glow)"/>
      <path d="M0 0 Q13 -10 26 -2 M0 0 Q-13 10 -26 2 M3 3 Q16 6 29 -5 M-3 -3 Q-16 -6 -29 5" stroke="#ffe0ea" stroke-width="1.6" fill="none" opacity=".5" stroke-linecap="round"/></g>`),
    there(13, 475, `${globe(10, "#7fb0d9", "#4a789f")}<ellipse rx="17" ry="3.6" fill="none" stroke="#cfe4f5" stroke-width="1.4" transform="rotate(-12)"/>`),
    ...[-20, -8, -3, 5, 9, 19, 60, 100, 140, 180, 220, 260, 300].map((deg, i) => there(deg, 445 + ((i * 47) % 95), sparkle(0, 0, 0.55 + (i % 3) * 0.2, i * 0.4))),
    there(75, 500, globe(12, "#d9b36c", "#95743a")),
    there(165, 505, `${globe(15, "#8fb58a", "#56794f")}`),
    there(250, 495, `${globe(9, "#c98bb9", "#86527a")}<ellipse rx="16" ry="3.4" fill="none" stroke="#eccbe2" stroke-width="1.3" transform="rotate(20)"/>`),
  ].join("");
  return `<rect x="-20" y="-160" width="440" height="410" fill="url(#sky)"/>
    <ellipse class="nebula" cx="90" cy="60" rx="130" ry="62" fill="url(#neb-violet)"/>
    <ellipse class="nebula" style="animation-delay:-7s" cx="305" cy="118" rx="150" ry="58" fill="url(#neb-rose)"/>
    <ellipse class="nebula" style="animation-delay:-14s" cx="215" cy="28" rx="115" ry="40" fill="url(#neb-teal)"/>
    <g class="turn-sky">
    <g class="sky-turn">
      ${farStars}
      <ellipse cx="200" cy="82" rx="300" ry="34" fill="url(#band)" transform="rotate(-15.7 200 82)"/>
      ${band}${stars}
      ${sparkle(48, 34, 1)}${sparkle(212, 22, 0.8, 1.2)}${sparkle(368, 96, 0.9, 0.6)}${sparkle(120, 120, 0.6, 2)}${sparkle(262, 70, 0.5, 2.6)}
    </g>
    <g transform="translate(330,44)"><g class="drift">
      <circle r="11" fill="#c98e6e"/><path d="M0 -11 A11 11 0 0 1 0 11 A16 16 0 0 0 0 -11Z" fill="#a76c52"/>
      <path d="M-9 -4 Q0 -6 9 -3" stroke="#e0a988" stroke-width="1.2" fill="none" opacity=".6"/>
      <ellipse rx="20" ry="4.5" fill="none" stroke="#e9c9a7" stroke-width="1.6" transform="rotate(-18)"/>
    </g></g>
    <g transform="translate(160,46)"><g class="drift slow">
      <circle r="10" fill="url(#glow)" opacity=".18"/><circle r="4" fill="#6fa3d8"/><circle cx="-1.2" cy="-1.2" r="1.6" fill="#a9d0f2" opacity=".8"/>
    </g></g>
    ${beyond}
    </g>
    <g transform="translate(300,18)"><g class="shoot"><path d="M0 0 L26 -10" stroke="url(#glow)" stroke-width="1.6" stroke-linecap="round"/><circle r="1.6" fill="#fff"/></g></g>
    <g transform="translate(150,30)"><g class="shoot" style="animation-delay:5s;animation-duration:13s"><path d="M0 0 L20 -8" stroke="url(#glow)" stroke-width="1.2" stroke-linecap="round"/><circle r="1.2" fill="#fff"/></g></g>`;
})();

// Each place's sky has its own light: a glow on the horizon and something of its own,
// drawn behind the planet. The rose's planet has a sunset every minute or so.
const horizon = (color, opacity) =>
  `<linearGradient id="hz" x1="0" y1="0" x2="0" y2="1"><stop offset=".3" stop-color="${color}" stop-opacity="0"/><stop offset="1" stop-color="${color}" stop-opacity="${opacity}"/></linearGradient>
   <rect x="-20" y="-160" width="440" height="410" fill="url(#hz)"/>`;

const SKY_MOODS = {
  rose: () => `${horizon("#f29a9a", 0.28)}
    <linearGradient id="dusk" x1="0" y1="0" x2="0" y2="1"><stop offset=".15" stop-color="#ff9f7a" stop-opacity="0"/><stop offset="1" stop-color="#ffb070" stop-opacity=".6"/></linearGradient>
    <rect class="dusk" x="-20" y="-160" width="440" height="410" fill="url(#dusk)"/>
    <g class="turn-float"><g transform="translate(64,128)"><g class="sun"><circle r="44" fill="url(#sunglow)"/><circle r="12" fill="url(#sun)"/></g></g></g>`,

  sad: () => {
    const cloud = (x, y, s, t) =>
      `<g transform="translate(${x},${y}) scale(${s})"><g class="cloud" style="animation-duration:${t}s">
        <ellipse rx="34" ry="9" fill="#3e4563"/><circle cx="-14" cy="-6" r="11" fill="#444b6a"/><circle cx="6" cy="-9" r="14" fill="#4a5172"/><circle cx="22" cy="-3" r="9" fill="#444b6a"/>
      </g></g>`;
    return `${horizon("#7d8fb3", 0.3)}<rect x="-20" y="-160" width="440" height="410" fill="#070a1c" opacity=".4"/>
      ${cloud(70, 34, 1.3, 40)}${cloud(230, 22, 1.6, 55)}${cloud(350, 54, 1.1, 46)}${cloud(150, 72, 0.9, 60)}`;
  },

  fox: () => `${horizon("#4fae93", 0.32)}
    <g class="aurora"><path d="M-20 92 C 60 52, 120 104, 200 70 S 340 44, 420 82" stroke="url(#aur)" stroke-width="20" fill="none" opacity=".35"/></g>
    <g class="aurora" style="animation-delay:-6s;animation-duration:17s"><path d="M-20 64 C 80 40, 150 82, 230 52 S 360 34, 420 58" stroke="url(#aur)" stroke-width="12" fill="none" opacity=".25"/></g>`,

  rider: () => `${horizon("#f0a057", 0.48)}
    <g transform="translate(64,214)"><circle class="pulse" r="70" fill="url(#sunglow)"/><circle r="20" fill="url(#sun)" opacity=".8"/></g>`,

  king: () => `${horizon("#b45f9e", 0.3)}
    <g class="rays">${many(9, (i) => {
      const a = ((i - 4) * 10 * Math.PI) / 180;
      const x = 200 + Math.tan(a) * 260;
      return `<path d="M200 -30 L${(x - 9).toFixed(1)} 230 L${(x + 9).toFixed(1)} 230Z" fill="url(#goldbeam)" opacity=".13"/>`;
    })}</g>`,

  vain: () => `${horizon("#8fdcec", 0.3)}
    ${many(7, () => {
      const s = R(2, 4);
      return particle(R(20, 380), R(20, 140), `<path d="M0 -${s * 1.8} L${s} 0 L0 ${s * 1.8} L-${s} 0Z" fill="#e4f6fb" opacity=".55"/>`, {
        t: R(14, 22), x1: R(-8, 8), y1: R(-10, -4), x2: R(-12, 12), y2: R(-16, -8), o: 0.7,
      });
    })}`,

  drinker: () => `${horizon("#b0773a", 0.3)}<rect x="-20" y="-160" width="440" height="410" fill="#0a0610" opacity=".32"/>`,
};

// One drifting particle: it fades in, wanders through (x1, y1) to (x2, y2), fades out, and loops.
// Each starts partway through its loop, so a new scene opens already alive.
function particle(x, y, shape, { cls = "float", t, x1 = 0, y1 = 0, x2 = 0, y2 = 0, o = 0.8, spin = 0 }) {
  const style = `--x1:${x1.toFixed(1)}px;--y1:${y1.toFixed(1)}px;--x2:${x2.toFixed(1)}px;--y2:${y2.toFixed(1)}px;--o:${o.toFixed(2)};--r:${spin.toFixed(0)}deg;animation-duration:${t.toFixed(2)}s;animation-delay:-${R(0, t).toFixed(2)}s`;
  return `<g transform="translate(${x.toFixed(1)},${y.toFixed(1)})"><g class="${cls}" style="${style}">${shape}</g></g>`;
}

// What moves in the air in front of each place.
const AMBIENT = {
  // pollen and dust, rising in the low sun
  rose: () =>
    many(16, () => {
      const x = R(15, 385);
      return particle(x, groundY(x) - R(2, 50), `<circle r="2.4" fill="url(#mote)"/>`, {
        t: R(9, 16), x1: R(-10, 10), y1: R(-25, -15), x2: R(-15, 15), y2: R(-55, -35), o: R(0.5, 0.9),
      });
    }),

  // rain, slanting across everything
  sad: () =>
    many(60, () =>
      particle(R(-10, 460), R(-30, 0), `<path d="M0 0 l-2 9" stroke="#a9b8d4" stroke-width=".9" stroke-linecap="round"/>`, {
        cls: "streak", t: R(0.7, 1.1), x2: -52, y2: 250, o: R(0.3, 0.65),
      }),
    ),

  // fireflies over the grass, and a few drifting seeds
  fox: () =>
    many(14, () => {
      const x = R(20, 380);
      return particle(x, groundY(x) - R(6, 60), `<g class="blink" style="animation-delay:-${R(0, 3).toFixed(1)}s"><circle r="5" fill="url(#ffly)"/><circle r=".9" fill="#fbffe0"/></g>`, {
        t: R(10, 18), x1: R(-25, 25), y1: R(-20, 10), x2: R(-30, 30), y2: R(-25, 5), o: 1,
      });
    }) +
    many(5, () =>
      particle(R(-20, 200), R(120, 200), `<circle r="1" fill="#fff"/><path d="M0 0 l-2 -2 M0 0 l0 -3 M0 0 l2 -2" stroke="#fff" stroke-width=".4" opacity=".8"/>`, {
        t: R(14, 22), x1: R(100, 140), y1: R(-30, -10), x2: R(220, 280), y2: R(-60, -30), o: 0.8,
      }),
    ),

  // gusts of sand, blowing past
  rider: () =>
    many(14, () =>
      particle(R(60, 460), R(110, 225), `<path d="M0 0 h${R(10, 26).toFixed(0)}" stroke="#f3d79b" stroke-width=".8" stroke-linecap="round"/>`, {
        cls: "streak", t: R(1.8, 3.2), x2: -R(150, 220), y2: R(-6, 6), o: R(0.25, 0.5),
      }),
    ) +
    many(26, () =>
      particle(R(60, 460), R(140, 228), `<circle r="${R(0.6, 1.1).toFixed(2)}" fill="#e9c98b"/>`, {
        cls: "streak", t: R(2.2, 4), x2: -R(180, 260), y2: R(-15, 10), o: R(0.4, 0.8),
      }),
    ),

  // flakes of gold drifting down, turning as they fall
  king: () =>
    many(22, () =>
      particle(R(20, 380), R(-10, 110), `<rect x="-1.4" y="-.7" width="2.8" height="1.4" fill="${["#f2c94c", "#ffe28a", "#e8b04b"][Math.floor(R(0, 3))]}"/>`, {
        cls: "tumble", t: R(7, 12), x2: R(-30, 30), y2: R(90, 140), o: R(0.6, 1), spin: R(240, 720),
      }),
    ),

  // light from the mirrors, swaying, and glints in the air
  vain: () =>
    many(3, (i) => {
      const x = 30 + i * 115 + R(-10, 10);
      return `<path class="beam" style="animation-delay:-${R(0, 6).toFixed(1)}s" d="M${x} -10 L${x + 26} -10 L${x + 96} 240 L${x + 40} 240Z" fill="url(#beam)"/>`;
    }) +
    many(18, () => {
      const x = R(20, 380);
      return particle(x, groundY(x) - R(10, 90), `<path class="twinkle" style="animation-delay:-${R(0, 3).toFixed(1)}s" d="M0 -3 L.6 -.6 L3 0 L.6 .6 L0 3 L-.6 .6 L-3 0 L-.6 -.6Z" fill="#fff"/>`, {
        t: R(8, 14), x1: R(-8, 8), y1: R(-12, -4), x2: R(-10, 10), y2: R(-25, -12), o: 0.9,
      });
    }),

  // warm haze drifting low, and a moth circling the lamp
  drinker: () => {
    const bulb = onGround(322, -6, -45); // the lamp leans with the planet
    const orbit = REDUCED ? "" : `<animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="4.5s" repeatCount="indefinite"/>`;
    return (
      many(5, () =>
        particle(R(0, 400), R(150, 215), `<ellipse rx="${R(50, 90).toFixed(0)}" ry="${R(12, 20).toFixed(0)}" fill="url(#haze)"/>`, {
          t: R(30, 50), x1: R(20, 40), y1: R(-6, 0), x2: R(40, 70), y2: R(-10, -2), o: 0.9,
        }),
      ) +
      `<g transform="translate(${bulb.x.toFixed(1)},${bulb.y.toFixed(1)})"><g>${orbit}<g transform="translate(12,3)">
        <path class="wing" d="M0 0 L-2.6 -1.8 L-1.8 .7Z M0 0 L2.6 -1.8 L1.8 .7Z" fill="#e8dcc4"/></g></g></g>`
    );
  },
};

// One planet per place: a light, mid and dark shade for the sphere, and its own scenery.
const PLANETS = {
  rose: { light: "#9b84bd", base: "#6d5a8c", dark: "#3d2f57", decor: roseDecor },
  fox: { light: "#8fbf5e", base: "#5d7d3a", dark: "#30461d", decor: foxDecor },
  rider: { light: "#f0cf8a", base: "#c9a25a", dark: "#8a6530", decor: riderDecor },
  king: { light: "#8c78b8", base: "#5a4a7a", dark: "#2f2548", decor: kingDecor },
  vain: { light: "#b8dbe6", base: "#7fa7b5", dark: "#456a78", decor: vainDecor },
  drinker: { light: "#8f6a57", base: "#6b4a3a", dark: "#3a261c", decor: drinkerDecor },
};

function planet(name) {
  const p = PLANETS[name];
  const { cx, cy, r } = PLANET;
  // soft light and dark patches all round the planet, which slowly turns them past
  const patches = many(16, (i) => {
    const a = (i / 16) * Math.PI * 2 + R(0, 0.3);
    const d = r - R(8, 42);
    const x = cx + Math.cos(a) * d;
    const y = cy + Math.sin(a) * d;
    return `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${R(14, 36).toFixed(1)}" ry="${R(3.5, 8).toFixed(1)}" fill="${i % 2 ? p.light : p.dark}"
      opacity=".18" transform="rotate(${((a * 180) / Math.PI + 90).toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})"/>`;
  });
  const turn = REDUCED ? "" : `<animateTransform attributeName="transform" type="rotate" from="0 ${cx} ${cy}" to="360 ${cx} ${cy}" dur="480s" repeatCount="indefinite"/>`;
  return `<radialGradient id="ground" cx=".38" cy=".08" r=".75">
      <stop offset="0" stop-color="${p.light}"/><stop offset=".45" stop-color="${p.base}"/><stop offset="1" stop-color="${p.dark}"/>
    </radialGradient>
    <radialGradient id="atmo"><stop offset="${(r / (r + 20)).toFixed(3)}" stop-color="${p.light}" stop-opacity=".42"/><stop offset="1" stop-color="${p.light}" stop-opacity="0"/></radialGradient>
    <circle class="atmo" cx="${cx}" cy="${cy}" r="${r + 20}" fill="url(#atmo)"/>
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#ground)"/>
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#mottle)" style="mix-blend-mode:multiply" opacity=".55"/>
    <g clip-path="url(#pclip)"><g class="turn-world"><g>${turn}${patches}</g></g><circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#shade)"/></g>
    <circle cx="${cx}" cy="${cy}" r="${r - 0.6}" fill="none" stroke="${p.light}" stroke-opacity=".6" stroke-width="1.2"/>`;
}

// The scenery goes all the way round the planet: the same kind of things again, a third of the way each time.
const scenery = (name) =>
  [0, 120, 240].map((deg) => `<g transform="rotate(${deg} ${PLANET.cx} ${PLANET.cy})">${PLANETS[name].decor()}</g>`).join("");

// Places something on the ground at x: the group's origin is the spot where it touches the planet.
// Scenery leans with the curve of the planet, standing out from its centre, and sits a little
// into the ground so nothing floats where the surface falls away. People and the rose stand upright.
const slope = (x) => (Math.asin(Math.max(-1, Math.min(1, (x - PLANET.cx) / PLANET.r))) * 180) / Math.PI;
const at = (x, inner, extra = "", upright = false) =>
  `<g transform="translate(${x},${(groundY(x) + (upright ? 0 : 1.5)).toFixed(1)})${upright ? "" : ` rotate(${slope(x).toFixed(1)})`}${extra}">${inner}</g>`;
// Where a point in an upright-placed piece of scenery ends up after leaning (for the lamp's moth).
function onGround(x, dx, dy) {
  const a = (slope(x) * Math.PI) / 180;
  return { x: x + dx * Math.cos(a) - dy * Math.sin(a), y: groundY(x) + 1.5 + dx * Math.sin(a) + dy * Math.cos(a) };
}

const tuft = (x, color) =>
  at(x, `<path d="M-4 1 Q-5 -5 -7 -8 M-1 1 Q-1 -7 0 -10 M2 1 Q3 -6 6 -8" stroke="${color}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`);
const crater = (x, dy, w, color) => at(x, `<ellipse cy="${dy}" rx="${w}" ry="${w / 3.2}" fill="${color}" opacity=".45"/>`);

// Something the player can tap. The outer group carries the kind; the inner one is what bounces.
const poke = (kind, inner) => `<g class="poke" data-poke="${kind}"><g class="pokebody">${inner}</g></g>`;

function roseDecor() {
  const volcano = (x, h, active) =>
    poke("volcano", at(x, `<path d="M-15 2 Q-8 -${h * 0.6} -5 -${h} L5 -${h} Q8 -${h * 0.6} 15 2Z" fill="#54406e"/>
      <path d="M-15 2 Q-8 -${h * 0.6} -5 -${h} L-1 -${h} Q-4 -${h * 0.5} -9 2Z" fill="#6a548a"/>
      <ellipse cy="-${h}" rx="5" ry="1.6" fill="#2a1f3b"/>
      ${active ? `<circle class="smoke" cy="-${h + 4}" r="3.5" fill="#cfc6dc"/><circle class="smoke" style="animation-delay:1.3s" cx="2" cy="-${h + 4}" r="3" fill="#cfc6dc"/><circle class="smoke" style="animation-delay:2.6s" cx="-1" cy="-${h + 4}" r="2.6" fill="#cfc6dc"/>` : ""}`));
  return `${crater(118, 10, 9, "#3d2f57")}${crater(292, 14, 12, "#3d2f57")}
    ${volcano(86, 14, true)}${volcano(316, 11, false)}${volcano(338, 8, false)}
    ${tuft(122, "#7fbf72")}${tuft(212, "#7fbf72")}${tuft(286, "#7fbf72")}`;
}

function foxDecor() {
  const grass = (x, h) =>
    at(x, `<path class="sway" d="M-5 1 Q-6 -${h * 0.6} -9 -${h} M-1 1 Q0 -${h * 0.7} 1 -${h + 3} M3 1 Q4 -${h * 0.6} 8 -${h - 2}" stroke="#a9d36d" stroke-width="1.8" fill="none" stroke-linecap="round"/>`);
  const flower = (x, color) =>
    poke("flower", at(x, `<path d="M0 1 Q1 -6 0 -11" stroke="#4f7a2c" stroke-width="1.2" fill="none"/>
      <g transform="translate(0,-12)"><circle cx="-2" r="2" fill="${color}"/><circle cx="2" r="2" fill="${color}"/><circle cy="-2" r="2" fill="${color}"/><circle cy="2" r="2" fill="${color}"/><circle r="1.4" fill="#f6c945"/></g>`));
  return `${grass(84, 14)}${grass(108, 18)}${flower(122, "#fff")}${grass(200, 12)}${flower(212, "#f7d6e0")}
    ${grass(300, 16)}${flower(316, "#fff")}${grass(330, 13)}${grass(344, 10)}`;
}

function riderDecor() {
  const dune = (x, y) =>
    at(x, `<path d="M-22 ${y} Q-8 ${y - 5} 0 ${y - 1} Q10 ${y + 3} 22 ${y - 2}" stroke="#a88247" stroke-width="1.2" fill="none" opacity=".7"/>`);
  const cactus = (x) =>
    poke("cactus", at(x, `<path d="M0 1 V-20 M0 -12 Q-6 -12 -6 -17 M0 -15 Q5 -15 5 -21" stroke="#4f8a4a" stroke-width="4" fill="none" stroke-linecap="round"/>`));
  // the rest of the plane: a broken fuselage nose-down in the sand, and a smoking engine
  const wreck = poke("wreck", at(
    334,
    `<g transform="rotate(16)"><path d="M-22 -4 Q-24 -16 -12 -18 L18 -14 Q24 -10 20 -4Z" fill="#d6d2c8"/>
      <path d="M-22 -4 Q-24 -16 -12 -18 L-6 -17 Q-10 -10 -10 -4Z" fill="#b5afa3"/>
      <rect x="-4" y="-15" width="8" height="5" rx="1.5" fill="#6fa8d6" opacity=".8"/>
      <path d="M18 -14 L26 -20 L28 -12Z" fill="#c0392b"/></g>
    <circle class="smoke" cx="-18" cy="-18" r="4" fill="#8d8a84"/><circle class="smoke" style="animation-delay:1.6s" cx="-16" cy="-18" r="3.5" fill="#8d8a84"/>`,
  ));
  return `${dune(100, -2)}${dune(205, 6)}${dune(300, 2)}${cactus(88)}${wreck}${tuft(118, "#c7a35e")}`;
}

function kingDecor() {
  const banner = (x, color) =>
    poke("banner", at(x, `<path d="M0 1 V-46" stroke="#d4a63a" stroke-width="2"/><circle cy="-47" r="2" fill="#f2c94c"/>
      <path class="pennant" d="M1 -44 L20 -40 L1 -35Z" fill="${color}"/>`));
  // a red carpet laid over the top of the planet, leading to the throne
  const carpet = `<path d="M150 ${groundY(150).toFixed(1)} Q200 ${(PLANET.cy - PLANET.r - 2).toFixed(1)} 290 ${groundY(290).toFixed(1)}
      L292 ${(groundY(292) + 9).toFixed(1)} Q200 ${(PLANET.cy - PLANET.r + 6).toFixed(1)} 148 ${(groundY(148) + 9).toFixed(1)}Z" fill="#a8324a"/>`;
  return `${carpet}${banner(92, "#a8324a")}${banner(330, "#d4a63a")}${crater(120, 12, 10, "#2f2548")}`;
}

function vainDecor() {
  const mirror = (x, h, tilt) =>
    poke("mirror", at(x, `<g transform="rotate(${tilt})"><path d="M-3 1 L0 -6 L3 1Z" fill="#b8902a"/>
      <ellipse cy="-${h / 2 + 6}" rx="${h / 3.4}" ry="${h / 2}" fill="url(#mirror)" stroke="#d4a63a" stroke-width="2.2"/>
      <path d="M-${h / 8} -${h * 0.8} Q-${h / 6} -${h / 2} -${h / 9} -${h * 0.3}" stroke="#fff" stroke-width="1.5" fill="none" opacity=".8"/></g>`));
  const shard = (x, s) => at(x, `<path d="M0 0 L${s} -${s * 2.2} L${s * 1.6} -${s * 0.4}Z" fill="#e4f4fa" opacity=".8"/>`);
  return `${mirror(95, 38, -6)}${mirror(316, 44, 5)}${mirror(340, 28, 10)}${shard(122, 3)}${shard(296, 4)}
    <g transform="translate(118,150) scale(.7)"><path class="twinkle" d="M0 -5 L1 -1 L5 0 L1 1 L0 5 L-1 1 L-5 0 L-1 -1Z" fill="#fff"/></g>
    <g transform="translate(300,140) scale(.8)"><path class="twinkle" style="animation-delay:1s" d="M0 -5 L1 -1 L5 0 L1 1 L0 5 L-1 1 L-5 0 L-1 -1Z" fill="#fff"/></g>`;
}

function drinkerDecor() {
  const lamp = poke("lamp", at(
    322,
    `<g class="flicker"><circle cy="-46" r="40" fill="url(#warm)" opacity=".7"/><path d="M-9 -46 L-26 1 L14 1 L-3 -46Z" fill="url(#goldbeam)" opacity=".55"/></g>
     <path d="M0 1 V-46 Q0 -52 -6 -52" stroke="#2b2b2b" stroke-width="2.2" fill="none"/>
     <path d="M-11 -52 L-1 -52 L-3 -46 L-9 -46Z" fill="#2b2b2b"/><g class="flicker"><circle cx="-6" cy="-45" r="2.6" fill="#ffd27a"/></g>`,
  ));
  const bottle = (x, tilt, color) =>
    poke("bottle", at(x, `<g transform="rotate(${tilt})"><path d="M-2.5 0 V-8 Q-2.5 -10 -1 -11 V-14 H1 V-11 Q2.5 -10 2.5 -8 V0Z" fill="${color}"/></g>`));
  return `${lamp}${bottle(96, 80, "#3e7a4f")}${bottle(110, -8, "#8c5a2b")}${bottle(298, 70, "#3e7a4f")}
    ${crater(120, 12, 10, "#3a261c")}${crater(286, 10, 7, "#3a261c")}`;
}

// ---------------------------------------------------------------------------
// People. Every person is built from the same parts, origin at their feet:
// a robe with a shaded side, arms, a neck and a head with a face.
// ---------------------------------------------------------------------------
const SKIN = "#f6d9bd";

// Faces are built from parts, so expressions can change mid-scene (setFace) and eyes can blink.
// eyes(dx, dy, rx, ry): two eyes looking toward (dx, dy), each with a little shine.
const INK = "#2b2a33";
const LIP = "#9a4a3c";
const eyes = (dx = 0, dy = 0, rx = 1.3, ry = 1.7, shine = true) =>
  `<g class="eyes" style="animation-delay:-${R(0, 5).toFixed(1)}s;animation-duration:${R(4, 7).toFixed(1)}s">
    <ellipse cx="${-3.5 + dx}" cy="${-51 + dy}" rx="${rx}" ry="${ry}" fill="${INK}"/><ellipse cx="${3.5 + dx}" cy="${-51 + dy}" rx="${rx}" ry="${ry}" fill="${INK}"/>
    ${shine ? `<circle cx="${-3.1 + dx}" cy="${-51.6 + dy}" r=".45" fill="#fff"/><circle cx="${3.9 + dx}" cy="${-51.6 + dy}" r=".45" fill="#fff"/>` : ""}
  </g>`;
const line = (d, color = LIP, w = 1) => `<path d="${d}" stroke="${color}" stroke-width="${w}" fill="none" stroke-linecap="round"/>`;
const brows = (d, w = 0.9) => line(d, INK, w);

const FACES = {
  smile: () => eyes() + line("M-2.5 -46.5 Q0 -44.5 2.5 -46.5"),
  // the traveler's resting face: quiet, a little thoughtful, not quite smiling
  calm: () => eyes(0.3, 0.1, 1.25, 1.6) + brows("M-5.6 -54.6 Q-3.6 -55.4 -1.8 -54.8 M1.8 -54.8 Q3.6 -55.4 5.6 -54.6", 0.6) + line("M-1.6 -46.2 Q0 -45.5 1.6 -46.2", LIP, 0.9),
  curious: () => eyes(0.5, -0.2, 1.4, 1.9) + brows("M-5.8 -55.8 Q-3.6 -57.4 -1.6 -56 M1.6 -55 Q3.6 -55.3 5.8 -54.8", 0.7) + `<ellipse cx=".6" cy="-46" rx=".9" ry="1.1" fill="${LIP}"/>`,
  surprised: () => eyes(0, 0, 1.5, 2) + brows("M-5.8 -56 Q-3.6 -57.6 -1.6 -56.2 M1.6 -56.2 Q3.6 -57.6 5.8 -56", 0.7) + `<ellipse cy="-45.8" rx="1.3" ry="1.6" fill="${LIP}"/>`,
  worried: () => eyes(0, 0.2, 1.25, 1.6) + brows("M-6 -54 L-1.8 -55.8 M6 -54 L1.8 -55.8", 0.8) + line("M-2.2 -45.8 Q-1.1 -46.6 0 -45.8 Q1.1 -45 2.2 -45.8"),
  sad: () =>
    eyes(0, 0.6, 1.2, 1.4) + brows("M-6 -53.8 L-1.8 -55.6 M6 -53.8 L1.8 -55.6", 0.8) + line("M-2.3 -45.2 Q0 -46.9 2.3 -45.2") +
    `<path d="M-4.6 -49 Q-3.5 -48.4 -2.4 -49" stroke="#bfe3ff" stroke-width=".6" fill="none" opacity=".9"/>`,
  thoughtful: () => eyes(-0.4, -0.6, 1.2, 1.5) + brows("M-5.6 -55.4 Q-3.6 -56.4 -1.8 -55.6 M1.8 -54.6 L5.6 -54.8", 0.7) + line("M-.6 -46 Q1 -45.6 2.4 -46.4", LIP, 0.9),
  determined: () => eyes(0.3, 0, 1.25, 1.55) + brows("M-5.8 -55 L-1.8 -54.2 M5.8 -55 L1.8 -54.2", 0.9) + line("M-2 -46 Q0 -45.3 2 -46", LIP, 1),
  wistful: () => eyes(0, 0, 1.2, 1.5, false) + line("M-2 -46 H2"),
  stern: () => eyes(0, 0.5, 1.2, 1.4, false) + brows("M-6 -54.5 L-1.5 -53 M6 -54.5 L1.5 -53", 1.2) + line("M-2.5 -46 H2.5", LIP, 1.1),
  angry: () => eyes(0, 0.5, 1.2, 1.4, false) + brows("M-6 -55 L-1.5 -52.5 M6 -55 L1.5 -52.5", 1.3) + line("M-2.5 -45.5 Q0 -47.5 2.5 -45.5", LIP, 1.1),
  closed: () => line("M-5 -50.5 Q-3.5 -49 -2 -50.5 M2 -50.5 Q3.5 -49 5 -50.5", INK, 1.1) + line("M-2 -46 Q0 -47 2 -46"),
  eager: () => eyes(0, 0, 1.4, 1.9) + `<path d="M-5.5 -53.5 l-1 -1 M5.5 -53.5 l1 -1" stroke="${INK}" stroke-width=".8"/><ellipse cy="-46" rx="1.3" ry="1.5" fill="${LIP}"/>`,
  tired: () =>
    line("M-5 -51 H-2 M2 -51 H5", INK, 1.2) + `<path d="M-5 -50 Q-3.5 -48.8 -2 -50 M2 -50 Q3.5 -48.8 5 -50" stroke="${INK}" stroke-width=".7" fill="none" opacity=".6"/>
    <circle cy="-48.5" r="1.8" fill="#d9776f"/>` + line("M-2 -45.5 H2"),
};

// How much each expression tilts the head.
const FACE_TILT = { curious: -7, thoughtful: -5, sad: 6, worried: 3, surprised: -2 };

// The traveler's face in each place, before anything is said.
const TRAVELER_FACE = { rose: "calm", fox: "curious", rider: "worried", king: "determined", vain: "thoughtful", drinker: "sad" };

// Changes someone's expression on the stage, without redrawing the scene.
function setFace(kind, face) {
  const head = stage.querySelector(`.poke[data-poke="${kind}"] .head`);
  if (!head || !FACES[face]) return;
  head.querySelector(".face").innerHTML = FACES[face]();
  head.setAttribute("transform", `rotate(${(FACE_TILT[face] || 0) + Number(head.dataset.tilt || 0)} 0 -42)`);
}

// Where each arm's hand ends up, for a few poses. [left hand, right hand]
const POSES = {
  down: [[-13, -19], [13, -19]],
  staff: [[-15, -24], [13, -19]],
  camera: [[-6, -28], [6, -28]],
  throne: [[-20, -22], [20, -22]],
  throat: [[-13, -19], [1.5, -42]],
  panel: [[-13, -19], [15, -30]],
  table: [[-22, -22], [13, -19]],
};

function person({ robe, shade, face = "smile", tilt = 0, pose = "down", hands = SKIN, head = "", over = "", behind = "", front = "" }) {
  const [[lx, ly], [rx, ry]] = POSES[pose];
  // a sleeve: a darker outline first, so the arm shows against a robe of the same colour
  const arm = (sx, x, y, color) => {
    const d = `M${sx} -36 Q${(sx + x) / 2 + (x < 0 ? -2 : 2)} ${(y - 36) / 2 - 4} ${x} ${y}`;
    return `<path d="${d}" stroke="#000" stroke-opacity=".28" stroke-width="6.6" stroke-linecap="round" fill="none"/>
     <path d="${d}" stroke="${color}" stroke-width="5" stroke-linecap="round" fill="none"/>
     <circle cx="${x}" cy="${y}" r="2.9" fill="${hands}"/>`;
  };
  // a thin ink outline on the robe and head, like a pen line under watercolour
  const ink = `stroke="#1d1a33" stroke-opacity=".38" stroke-width=".8" stroke-linejoin="round"`;
  return `${behind}
    <ellipse cx="-5" cy="-.5" rx="4.2" ry="2" fill="#2e2622"/><ellipse cx="5" cy="-.5" rx="4.2" ry="2" fill="#2e2622"/>
    <path d="M-15 -1 Q-13 -24 -7 -40 Q0 -43 7 -40 Q13 -24 15 -1 Q0 2 -15 -1Z" fill="${robe}" ${ink}/>
    <path d="M3 -41.5 Q7 -40.5 7 -40 Q13 -24 15 -1 Q10 .6 5 .8 Q8 -20 3 -41.5Z" fill="${shade}"/>
    <path d="M-12 -10 Q-6 -8 -2 -12 M-10 -22 Q-7 -20 -5 -23" stroke="#fff" stroke-opacity=".12" stroke-width="1.2" fill="none" stroke-linecap="round"/>
    ${arm(-7, lx, ly, robe)}${arm(7, rx, ry, shade)}
    <rect x="-2.5" y="-44" width="5" height="5" fill="${SKIN}"/>
    ${over}
    <g class="head" data-tilt="${tilt}" transform="rotate(${tilt + (FACE_TILT[face] || 0)} 0 -42)">
      <circle cy="-52" r="10" fill="${SKIN}" ${ink}/>
      <circle cx="-6.5" cy="-47.5" r="2" fill="#f2a7a0" opacity=".55"/><circle cx="6.5" cy="-47.5" r="2" fill="#f2a7a0" opacity=".55"/>
      <g class="face">${FACES[face]()}</g>${head}
    </g>
    ${front}`;
}

// How far each figure reaches either side of its middle, where it meets the ground.
const FOOTING = { king: 27, rose: 10, dome: 29, fox: 17, wanderer: 19 };
const footing = (name, options) => (name === "rose" && options?.dome !== false ? FOOTING.dome : FOOTING[name] || 17);

// The planet curves away under anyone standing on it, so they stand a little nearer to us than its edge:
// far enough down that both of their feet are on the ground.
const standY = (x, w) => Math.max(groundY(x - w), groundY(x + w)) + 0.5;

// The soft shadow where a figure meets the ground. It lies along the slope and falls a little to the
// right, away from the sun. It's drawn apart from the figure, so it stays put when they bounce.
function shadow(name, x, options) {
  const w = footing(name, options);
  const oval = (dx, rx) =>
    `<ellipse cx="${dx + 3}" cy=".8" rx="${rx}" ry="${Math.min(5, rx * 0.22).toFixed(1)}" fill="url(#contact)" transform="rotate(${(slope(x + dx) * 0.8).toFixed(1)} ${dx} 0)"/>`;
  return `<g pointer-events="none" transform="translate(${x},${standY(x, w).toFixed(1)})">${oval(0, w * 1.2)}${name === "drinker" ? oval(-34, 19) : ""}</g>`;
}

// Wraps a figure: standing on the ground, gently breathing.
const figure = (name, x, inner, scale = 1) =>
  `<g transform="translate(${x},${standY(x, footing(name)).toFixed(1)})${scale === 1 ? "" : ` scale(${scale})`}"><g class="bob">${inner}</g></g>`;

const FIGURES = {
  // the traveler: tousled golden hair, a long blue coat with a belt and a little star pin,
  // and a red scarf with two tails in the wind. Their face changes with the story.
  traveler: (x, { face = "calm" } = {}) =>
    figure(
      "traveler",
      x,
      person({
        robe: "#4f7fbf",
        shade: "#3b6297",
        face,
        head: `<path d="M-10.4 -53 Q-11.5 -61 -6 -63.5 Q-4 -69.5 1 -66 Q4.5 -70.5 7.5 -65 Q12 -64.5 11 -58.5 Q12.8 -56 10.4 -52.5
                 Q9 -56.5 6.5 -57.2 Q7 -55 5.2 -54.6 Q4 -58 -0.5 -57.8 Q-1.5 -56 -3.8 -55.6 Q-3.6 -57.4 -5.4 -57.4 Q-8.6 -56.6 -10.4 -53Z"
                 fill="#f2c14e" stroke="#c98f22" stroke-width=".6" stroke-linejoin="round"/>
               <path d="M-6 -62 Q-2 -64.5 2.5 -63.2 M3.5 -64.5 Q6.5 -63.8 8.4 -61" stroke="#ffe08a" stroke-width="1" fill="none" stroke-linecap="round" opacity=".9"/>
               <path d="M-1.5 -66 Q-3 -70.5 0 -72.5 Q-.2 -69.6 1.6 -67.8" fill="#f2c14e" stroke="#c98f22" stroke-width=".5"/>`,
        over: `<path d="M-13.6 -15 Q0 -12.6 13.6 -15 L14 -12.4 Q0 -10 -14 -12.4Z" fill="#2f4f7f"/>
               <rect x="-2" y="-15.4" width="4" height="3.6" rx=".6" fill="none" stroke="#e8b04b" stroke-width=".8"/>
               <path d="M-6.5 -30 l.7 1.5 1.6 .2 -1.2 1.1 .3 1.6 -1.4 -.8 -1.4 .8 .3 -1.6 -1.2 -1.1 1.6 -.2Z" fill="#ffe08a"/>
               <path class="scarf" d="M-5 -39 Q-17 -40 -31 -49 Q-24 -38 -11 -35Z" fill="#e0604f"/>
               <path class="scarf" style="animation-delay:-.6s" d="M-6 -37 Q-15 -35 -26 -38 Q-19 -31 -9 -33.5Z" fill="#c94a3c"/>
               <path d="M-7 -41.5 Q0 -37.5 7 -41.5 Q6 -36.5 0 -35.5 Q-6 -36.5 -7 -41.5Z" fill="#e0604f" stroke="#a8392d" stroke-width=".5"/>
               <path d="M-4 -39.2 Q0 -37.6 4 -39.2" stroke="#f08a78" stroke-width=".7" fill="none"/>`,
      }),
    ),

  wanderer: (x) =>
    figure(
      "wanderer",
      x,
      person({
        robe: "#8a6a4f",
        shade: "#6e533c",
        face: "wistful",
        pose: "staff",
        behind: `<rect x="5" y="-41" width="13" height="18" rx="4" fill="#5c4532"/><path d="M7 -37 H16" stroke="#3e2f22" stroke-width="1"/>`,
        head: `<ellipse cy="-60" rx="15" ry="3.2" fill="#4a3b2e"/><path d="M-8 -60.5 Q-7.5 -71 0 -71 Q7.5 -71 8 -60.5Z" fill="#4a3b2e"/>
               <path d="M-8 -62.5 H8" stroke="#7a5c3a" stroke-width="1.6"/>`,
        front: `<path d="M-15 2 L-17.5 -52" stroke="#7a5c3a" stroke-width="2.4" stroke-linecap="round"/>`,
      }),
    ),

  king: (x) =>
    figure(
      "king",
      x,
      person({
        robe: "#6b3fa0",
        shade: "#55307f",
        face: "stern",
        pose: "throne",
        hands: "#fdf3ec", // white knuckles
        behind: `<path d="M-25 1 V-64 Q-25 -77 -12 -79 Q0 -88 12 -79 Q25 -77 25 -64 V1Z" fill="#d4a63a"/>
                 <path d="M-19 1 V-61 Q-19 -71 0 -74 Q19 -71 19 -61 V1Z" fill="#8c2f45"/>
                 <circle cy="-82" r="2.6" fill="#a8324a"/>`,
        over: `<path d="M-15 -2 Q0 1.5 15 -2" stroke="#f4f0e8" stroke-width="4.5" fill="none"/>
               <path d="M-8 -.5 h.1 M0 .5 h.1 M8 -.5 h.1" stroke="#2b2a33" stroke-width="1.6" stroke-linecap="round"/>
               <path d="M-7.5 -41 Q0 -36 7.5 -41 Q4 -35 0 -34.5 Q-4 -35 -7.5 -41Z" fill="#f4f0e8"/>
               <rect x="-29" y="-25" width="12" height="5" rx="2" fill="#d4a63a"/><rect x="17" y="-25" width="12" height="5" rx="2" fill="#d4a63a"/>
               <path d="M-21.5 -23 v2 M-19.5 -23 v2 M19.5 -23 v2 M21.5 -23 v2" stroke="#d8c3b5" stroke-width=".6"/>`,
        // the crown sits so low it covers the top of his head
        head: `<path d="M-10.5 -54 L-10.5 -63 L-5 -58.5 L0 -66 L5 -58.5 L10.5 -63 L10.5 -54Z" fill="#f2c94c" stroke="#b8902a" stroke-width=".8"/>
               <circle cy="-57" r="1.6" fill="#a8324a"/><circle cx="-6" cy="-56.5" r="1.1" fill="#4f7fbf"/><circle cx="6" cy="-56.5" r="1.1" fill="#4f7fbf"/>`,
      }),
    ),

  sad: (x) =>
    figure(
      "sad",
      x,
      person({
        robe: "#6c7a96",
        shade: "#56627a",
        face: "closed",
        tilt: 14,
        head: `<path d="M-10 -53 Q-9 -63 0 -63 Q9 -63 10 -53 Q5 -58 0 -57.5 Q-5 -58 -10 -53Z" fill="#5d5450"/>`,
        front: `<g><ellipse cy="-84" rx="15" ry="6" fill="#8f9ab0"/><circle cx="-7" cy="-87" r="6.5" fill="#8f9ab0"/><circle cx="4" cy="-90" r="8" fill="#9ca6bb"/></g>
                <g class="rain" stroke="#a9b8d4" stroke-width="1.2" stroke-linecap="round">
                  <path d="M-8 -77 l-.8 4"/><path style="animation-delay:.35s" d="M0 -77 l-.8 4"/><path style="animation-delay:.7s" d="M8 -77 l-.8 4"/>
                </g>`,
      }),
    ),

  busy: (x) =>
    figure(
      "busy",
      x,
      person({
        robe: "#4a4f57",
        shade: "#393d44",
        pose: "camera",
        over: `<path d="M-4 -41 L0 -37 L4 -41Z" fill="#fff"/><path d="M0 -38 L-2 -35 L0 -24 L2 -35Z" fill="#c0392b"/>
               <rect x="-8" y="-33" width="16" height="10" rx="2" fill="#222"/><circle cy="-28" r="3.6" fill="#6fa8d6" stroke="#555" stroke-width="1"/>
               <rect x="3" y="-35.5" width="4" height="2.5" fill="#444"/><circle class="flash" cx="5" cy="-35" r="7" fill="url(#glow)"/>`,
        head: `<ellipse cy="-59" rx="16" ry="3.6" fill="#e9d38f"/><path d="M-8 -59.5 Q-8 -69.5 0 -69.5 Q8 -69.5 8 -59.5Z" fill="#e9d38f"/>
               <path d="M-8 -61.5 H8" stroke="#c0392b" stroke-width="2"/>
               <path d="M13 -58.5 l1.5 5" stroke="#ddd" stroke-width=".7"/><rect x="12.5" y="-53.5" width="5" height="3.5" rx=".6" fill="#fff"/>`,
      }),
    ),

  rider: (x) =>
    figure(
      "rider",
      x,
      person({
        robe: "#7a5a3a",
        shade: "#5f452c",
        face: "angry",
        pose: "panel",
        over: `<path d="M-7 -41.5 Q0 -37.5 7 -41.5 L5 -36.5 Q0 -35 -5 -36.5Z" fill="#f1ece0"/>
               <path class="scarf-r" d="M5 -39 Q17 -40 26 -47 Q21 -37 10 -35Z" fill="#f1ece0"/>
               <g transform="rotate(24 18 -31)"><rect x="12" y="-35" width="13" height="8" rx="1" fill="#c0392b"/><path d="M14 -33 h8" stroke="#8e2a1f" stroke-width=".8"/></g>`,
        head: `<path d="M-10 -51 Q-10.5 -63.5 0 -63.5 Q10.5 -63.5 10 -51 L10 -47 Q8 -45 7 -48 L7 -54 L-7 -54 L-7 -48 Q-8 -45 -10 -47Z" fill="#5a3f28"/>
               <circle cx="-4" cy="-58" r="3.1" fill="#9fd3e6" stroke="#333" stroke-width="1.2"/><circle cx="4" cy="-58" r="3.1" fill="#9fd3e6" stroke="#333" stroke-width="1.2"/>
               <path d="M-1 -58 h2" stroke="#333" stroke-width="1.2"/>`,
        // a torn-off wing and a propeller blade in the sand beside him
        behind: `<g transform="translate(22,-3) rotate(17)"><path d="M0 0 L44 -4 L46 4 L2 8Z" fill="#c0392b"/><path d="M2 8 L46 4 L45 6 L3 10Z" fill="#8e2a1f"/></g>
                 <path d="M-40 1 L-34 -18 L-31 -17 L-36 1Z" fill="#b8b8b8"/>`,
      }),
    ),

  vain: (x) =>
    figure(
      "vain",
      x,
      person({
        robe: "#2a9d8f",
        shade: "#21796e",
        face: "eager",
        pose: "throat",
        over: `<circle cx="-2" cy="-30" r="1.3" fill="#f2c94c"/><circle cx="-2.5" cy="-22" r="1.3" fill="#f2c94c"/><circle cx="-3" cy="-14" r="1.3" fill="#f2c94c"/>`,
        head: `<rect x="-8" y="-79" width="16" height="19" rx="2" fill="#2b2b3a"/><ellipse cy="-60" rx="14.5" ry="3" fill="#2b2b3a"/>
               <rect x="-8" y="-65.5" width="16" height="3.2" fill="#e76f51"/>
               <path class="feather" d="M6 -75 Q19 -94 23 -81 Q15 -81 8 -71Z" fill="#f4a261"/>`,
      }),
    ),

  drinker: (x) =>
    figure(
      "drinker",
      x,
      person({
        robe: "#8e3b46",
        shade: "#71303a",
        face: "tired",
        tilt: 8,
        pose: "table",
        head: `<path d="M-10 -53 Q-10 -62 -2 -62.5 Q6 -63 10 -55 Q4 -57 -2 -57 Q-6 -56 -10 -53Z" fill="#4a3a33"/>`,
        // his table: bottles, a glass, and a few small things that aren't bottles
        behind: `<g transform="translate(-34,0)">
            <rect x="-16" y="-21" width="32" height="3.5" rx="1" fill="#8a5a33"/>
            <rect x="-12.5" y="-18" width="2.5" height="18" fill="#6e4628"/><rect x="10" y="-18" width="2.5" height="18" fill="#6e4628"/>
            <path d="M-13 -21 V-30 Q-13 -33 -11 -34 V-38 H-9 V-34 Q-7 -33 -7 -30 V-21Z" fill="#3e7a4f"/>
            <path d="M-6 -21 V-28 Q-6 -30 -4.5 -31 V-34 H-3 V-31 Q-1.5 -30 -1.5 -28 V-21Z" fill="#8c5a2b"/>
            <path d="M5 -21 L4 -28 H11 L10 -21Z" fill="#e8c87a" opacity=".85"/>
            <rect x="0" y="-23.5" width="3.5" height="2.5" rx=".8" fill="#c9c9c9"/><circle cx="-14.5" cy="-22.3" r="1.1" fill="#e9e3d3"/>
          </g>`,
      }),
    ),

  fox: (x) =>
    figure(
      "fox",
      x,
      `<path class="tail" d="M9 -3 Q31 -5 31 -23 Q25 -12 11 -12Z" fill="#e07b39"/>
       <path d="M27 -16 Q31 -18 31 -23 Q28 -17 24 -15Z" fill="#fff4e6"/>
       <path d="M-10 0 Q-15 -18 -6 -26 Q5 -30 11 -18 Q14 -8 12 0Z" fill="#e07b39"/>
       <path d="M-9 -1 Q-11.5 -16 -5 -22 Q-2 -12 -3 -1Z" fill="#fff4e6"/>
       <rect x="-8.5" y="-9" width="3.2" height="9" rx="1.6" fill="#c4612a"/><rect x="-2.5" y="-9" width="3.2" height="9" rx="1.6" fill="#c4612a"/>
       <ellipse cx="-7" cy="-.5" rx="2.4" ry="1.3" fill="#3b2418"/><ellipse cx="-1" cy="-.5" rx="2.4" ry="1.3" fill="#3b2418"/>
       <path d="M-11 -36 L-12.5 -51 L-4 -38.5Z" fill="#e07b39"/><path d="M-3.5 -38 L-.5 -52 L2 -35Z" fill="#e07b39"/>
       <path d="M-9.5 -41 L-11 -48 L-6.8 -42Z M-2.6 -40.5 L-.8 -48.5 L1 -40Z" fill="#7a3a18"/>
       <path d="M-18.5 -30 Q-14 -41 -5.5 -40.5 Q3 -40 3 -32 Q1 -24.5 -8 -24.5 Q-14.5 -24.5 -18.5 -30Z" fill="#e07b39"/>
       <path d="M-18.5 -30 L-26 -28.6 Q-20.5 -24.8 -13 -25.5 Q-15 -28 -18.5 -30Z" fill="#fff4e6"/>
       <circle cx="-26" cy="-28.8" r="1.4" fill="#222"/>
       <path d="M-12.5 -33 q1.6 -1.3 3.2 0" stroke="#222" stroke-width="1.2" fill="none" stroke-linecap="round"/>`,
      1.15,
    ),

  rose: (x, { dome = true, petals = 5, falling = false } = {}) => {
    // five petals, removed front-first as they fall; the bud in the middle is the last
    const PETALS = [
      "M0 -50 Q-13 -51.5 -10.5 -62 Q-5 -66.5 0 -60Z",
      "M0 -50 Q13 -51.5 10.5 -62 Q5 -66.5 0 -60Z",
      "M0 -45.5 Q-11.5 -46 -9.5 -56 Q-3 -55 0 -50Z",
      "M0 -45.5 Q11.5 -46 9.5 -56 Q3 -55 0 -50Z",
      "M-5.5 -54 Q-6 -60 0 -61.5 Q6 -60 5.5 -54 Q3 -48 0 -47.5 Q-3 -48 -5.5 -54Z",
    ];
    const drawOrder = [0, 1, 4, 2, 3]; // back petals, then the bud, then the front petals
    const fallOrder = [3, 2, 1, 0, 4]; // which petal falls first, second… and the bud last
    const gone = fallOrder.slice(0, Math.max(0, 5 - petals));
    const head = drawOrder
      .filter((i) => !gone.includes(i)).map((i) => `<path d="${PETALS[i]}" fill="url(#petal)" stroke="#8e2f3c" stroke-width=".5"/>`).join("");
    // the newest fallen petal can drift down from the flower as the scene opens
    const fallen = [[0, 0], [-35, 0.5], [-10, 1.5], [-26, 2], [-3, 3]] // where each one lands, from the first
      .slice(0, 5 - petals)
      .map(([x, y], i, all) => `<g transform="translate(${x},${y})"><path${falling && i === all.length - 1 ? ` class="petal-fall"` : ""} d="M14 -1 Q19 -6 24 -2 Q19 1 14 -1Z" fill="url(#petal)"/></g>`)
      .join("");
    const glass = dome
      ? `<path d="M-27 1 V-54 A27 27 0 0 1 27 -54 V1Z" fill="url(#glass)" stroke="#e8f4ff" stroke-opacity=".6" stroke-width="1.2"/>
         <path d="M-19 -50 Q-19 -70 -7 -76" stroke="#fff" stroke-opacity=".6" stroke-width="2.2" fill="none" stroke-linecap="round"/>
         <circle cy="-84" r="2.6" fill="#e8f4ff" opacity=".75"/><ellipse cy="1" rx="28" ry="2.4" fill="#e8f4ff" opacity=".35"/>`
      : "";
    return `<g transform="translate(${x},${standY(x, footing("rose", { dome })).toFixed(1)})">
       <g class="sway">
         <path d="M0 1 C -3 -17 3 -31 0 -47" stroke="#3f8a4a" stroke-width="2.6" fill="none"/>
         <path d="M-1 -10 l-5 -2.6 l4.6 -1.6Z M-.4 -16 l5.4 -2.6 l-5 -1.6Z M.2 -36 l-5.4 -2.6 l5.2 -1.6Z" fill="#2f6b37"/>
         <path d="M0 -20 Q-15 -28 -18 -15 Q-8 -13 0 -20Z" fill="url(#leaf)"/><path d="M0 -20 Q-9 -19 -15 -17" stroke="#2f6b37" stroke-width=".6" fill="none"/>
         <path d="M0 -31 Q15 -39 18 -26 Q8 -24 0 -31Z" fill="url(#leaf)"/><path d="M0 -31 Q9 -30 15 -28" stroke="#2f6b37" stroke-width=".6" fill="none"/>
         <path d="M-4 -46 Q0 -50 4 -46 Q0 -44 -4 -46Z" fill="#3f8a4a"/>
         ${head}
         ${petals > 0 ? `<path d="M-1.5 -55 Q1.5 -57.5 2 -54 Q.5 -52 -1 -53" stroke="#8e2f3c" stroke-width=".7" fill="none"/>` : ""}
       </g>${fallen}${glass}</g>`;
  },
};

// figures: a list of [figure name, x, options]
// The mood is the place, except when the sad one visits: then it rains, and the music turns.
let sceneNumber = 0;
function draw(place, figures) {
  sceneNumber += 1;
  activeConv = null; // meet() starts the next one
  window.PictureChat?.close();
  const mood = figures.some(([name]) => name === "sad") ? "sad" : place;
  if (!stage.querySelector("#world")) {
    // three layers that shift at different depths as the pointer moves (parallax), then effects
    // from tapping, and over everything a soft vignette and film grain, so it feels printed on paper
    stage.innerHTML = `${DEFS}<g id="par-sky">${SKY}</g><g id="par-mood"><g id="sky-mood"></g></g><g id="par-world"><g id="world"></g></g>
      <g id="fx" pointer-events="none"></g>
      <g pointer-events="none"><rect y="-140" width="400" height="370" fill="url(#vignette)"/>
      <rect y="-140" width="400" height="370" fill="url(#grain)" style="mix-blend-mode:overlay" opacity=".55"/></g>`;
    showTapHint();
  }
  if (stage.dataset.mood !== mood) {
    stage.dataset.mood = mood;
    stage.querySelector("#sky-mood").innerHTML = `<g class="fade-in">${SKY_MOODS[mood]()}</g>`;
  }
  lookAround.reset();
  let body = ""; // everyone who turns with the planet
  let walker = ""; // the player as the traveler: they stay in view and the planet turns under their feet
  for (let [name, x, options = {}] of figures) {
    if (name === "traveler" && !options.face) options = { ...options, face: TRAVELER_FACE[place] || "calm" };
    const markup = shadow(name, x, options) + poke(name, FIGURES[name](x, options));
    if (name === "traveler" && S.chosen && S.role === "traveler") walker = `<g class="walker">${markup}</g>`;
    else body += markup;
  }
  // the moth belongs to the drinker's lamp, so it turns too; rain and fireflies are in the air everywhere
  stage.querySelector("#world").innerHTML = `<g class="scene">${planet(place)}<g class="turn-world">${scenery(place)}${body}</g>${walker}
    <g pointer-events="none"${mood === "drinker" ? ' class="turn-world"' : ""}>${AMBIENT[mood]()}</g></g>`;
  // the people in the picture work with the keyboard too
  for (const [name] of figures) {
    const person = stage.querySelector(`.poke[data-poke="${name}"]`);
    person.setAttribute("tabindex", "0");
    person.setAttribute("role", "button");
    person.setAttribute("aria-label", S.chosen && name === S.role ? "You: say or think something" : `Talk with ${CHARS[name].name}`);
  }
  window.Sound?.setMood(mood);
  window.Backdrop?.setMood(mood);
}

// ---------------------------------------------------------------------------
// Touching the picture. Everyone and many things can be tapped: people bounce and show how they
// feel, volcanoes puff, mirrors flash, the lamp flickers, the sky scatters stars, the ground ripples.
// Each makes a note in the key of the place. The layers also shift a little with the pointer.
// ---------------------------------------------------------------------------
const SVGNS = "http://www.w3.org/2000/svg";

// what floats up when someone is tapped (or speaks)
const FEELINGS = {
  traveler: "✦", wanderer: "~", king: "!", sad: "…", busy: "✧", fox: "♪", rider: "!?", vain: "♡", drinker: "z", rose: "♥",
};

// On a wide screen the picture is the left-hand page of the book, so it's taller, with more sky.
const book = matchMedia("(min-width: 900px)");
const shapePicture = () => stage.setAttribute("viewBox", book.matches ? "0 -140 400 370" : "0 0 400 230");
book.addEventListener("change", shapePicture);
shapePicture();

function stagePoint(event) {
  const pt = stage.createSVGPoint();
  pt.x = event.clientX;
  pt.y = event.clientY;
  return pt.matrixTransform(stage.getScreenCTM().inverse());
}

// Adds a short-lived effect to the fx layer; it removes itself.
function fx(markup, ms = 1600) {
  const layer = stage.querySelector("#fx");
  if (!layer) return;
  const g = document.createElementNS(SVGNS, "g");
  g.innerHTML = markup;
  layer.append(g);
  setTimeout(() => g.remove(), ms);
}

// Where something is in the picture now, however far the planet has turned.
function boxInPicture(target) {
  const r = target.querySelector(".pokebody").getBoundingClientRect();
  const a = stagePoint({ clientX: r.left, clientY: r.top });
  const b = stagePoint({ clientX: r.right, clientY: r.bottom });
  return { x: a.x, y: a.y, width: b.x - a.x, height: b.y - a.y };
}

function bounce(target) {
  const body = target.querySelector(".pokebody");
  body.classList.remove("boing");
  void body.getBBox(); // restart the animation if it's already running
  body.classList.add("boing");
  setTimeout(() => body.classList.remove("boing"), 700);
}

function floatGlyph(x, y, glyph, color = "#fff8dc") {
  fx(`<text class="glyph" x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="middle" fill="${color}">${glyph}</text>`, 1500);
}

function sparkBurst(x, y, color = "#fff8dc", count = 8) {
  fx(
    many(count, (i) => {
      const a = (i / count) * Math.PI * 2 + R(0, 0.4);
      const d = R(10, 22);
      return `<g transform="translate(${x.toFixed(1)},${y.toFixed(1)})"><g class="spark" style="--x2:${(Math.cos(a) * d).toFixed(1)}px;--y2:${(Math.sin(a) * d).toFixed(1)}px">
        <path d="M0 -2.4 L.5 -.5 L2.4 0 L.5 .5 L0 2.4 L-.5 .5 L-2.4 0 L-.5 -.5Z" fill="${color}"/></g></g>`;
    }),
    1200,
  );
}

// Makes a figure react: bounce and show a feeling. `sound` is false when it's just them speaking.
function pokeFigure(kind, sound = true) {
  const target = stage.querySelector(`.poke[data-poke="${kind}"]`);
  if (!target) return;
  const box = boxInPicture(target);
  bounce(target);
  if (FEELINGS[kind]) floatGlyph(box.x + box.width / 2, box.y - 2, FEELINGS[kind]);
  if (sound) window.Sound?.cue("poke", { kind, height: Math.min(1, 1 - (box.y + box.height / 2) / 230) });
}

stage.addEventListener("click", (event) => {
  const p = stagePoint(event);
  const height = Math.min(1, 1 - p.y / 230);
  const target = event.target.closest(".poke");
  if (target) {
    const kind = target.dataset.poke;
    if (pickInPicture(target)) return;
    if (FEELINGS[kind]) {
      pokeFigure(kind);
      window.PictureChat?.open(kind);
      return;
    }
    bounce(target);
    const box = boxInPicture(target);
    const top = { x: box.x + box.width / 2, y: box.y };
    if (kind === "volcano") {
      fx(many(4, (i) => `<circle class="puff" style="animation-delay:${i * 0.12}s" cx="${(top.x + R(-3, 3)).toFixed(1)}" cy="${top.y.toFixed(1)}" r="${R(3, 5).toFixed(1)}" fill="#d8d0e4"/>`), 2200);
    } else if (kind === "mirror") {
      fx(`<circle class="flash-burst" cx="${top.x.toFixed(1)}" cy="${(box.y + box.height * 0.4).toFixed(1)}" r="26" fill="url(#glow)"/>`, 900);
      sparkBurst(top.x, box.y + box.height * 0.4, "#ffffff", 6);
    } else if (kind === "lamp") {
      target.classList.remove("jolt");
      void target.getBBox();
      target.classList.add("jolt");
    } else {
      sparkBurst(p.x, p.y, "#fff3c4", 5);
    }
    window.Sound?.cue("poke", { kind, height });
    return;
  }
  // the ground, or the sky
  const onGround = p.x > PLANET.cx - PLANET.r && p.x < PLANET.cx + PLANET.r && p.y > groundY(p.x);
  if (onGround) {
    fx(`<ellipse class="ripple" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" rx="10" ry="3" fill="none" stroke="#fff" stroke-width="1"/>`, 1200);
    window.Sound?.cue("poke", { kind: "ground", height });
  } else {
    sparkBurst(p.x, p.y);
    window.Sound?.cue("poke", { kind: "sky", height });
  }
});

stage.addEventListener("keydown", (event) => {
  const person = event.target.closest('.poke[role="button"]');
  if (!person || (event.key !== "Enter" && event.key !== " ")) return;
  event.preventDefault();
  if (pickInPicture(person)) return;
  pokeFigure(person.dataset.poke);
  window.PictureChat?.open(person.dataset.poke);
});

// ---------------------------------------------------------------------------
// Looking around: drag the picture sideways, or use the ‹ › buttons (click, or hold), to go round the
// planet. The ground turns at full speed, the sky more slowly, and both go all the way round.
// ---------------------------------------------------------------------------
const lookAround = (() => {
  const SKY_SPEED = 0.6;
  let aim = 0; // where we're turning to, in degrees
  let now = 0;
  let skyBase = 0; // the sky keeps its place from scene to scene, so it never jumps
  let running = false;

  function show() {
    const set = (selector, deg) =>
      stage.querySelectorAll(selector).forEach((el) => el.setAttribute("transform", `rotate(${deg.toFixed(2)} ${PLANET.cx} ${PLANET.cy})`));
    set(".turn-world", now);
    set(".turn-float", now * SKY_SPEED);
    set(".turn-sky", skyBase + now * SKY_SPEED);
  }
  function step() {
    now += (aim - now) * 0.14;
    const moving = Math.abs(aim - now) > 0.05;
    if (!moving) now = aim;
    show();
    stage.querySelector(".walker")?.classList.toggle("walking", moving && Math.abs(aim - now) > 0.6);
    running = moving;
    if (moving) requestAnimationFrame(step);
  }
  function turn(deg) {
    aim += deg;
    if (REDUCED) {
      now = aim;
      show();
    } else if (!running) {
      running = true;
      requestAnimationFrame(step);
    }
  }
  // a new scene starts facing the people in it
  function reset() {
    skyBase += now * SKY_SPEED;
    aim = now = 0;
    show();
  }

  // dragging: the ground follows the finger, and carries on a little when it's let go
  let drag = null;
  let dragged = false;
  stage.addEventListener("pointerdown", (event) => {
    if (event.button) return;
    drag = { id: event.pointerId, start: event.clientX, x: event.clientX, speed: 0, on: false };
    dragged = false;
  });
  stage.addEventListener("pointermove", (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    if (!drag.on) {
      if (Math.abs(event.clientX - drag.start) < 7) return; // a tap that wobbled, not a drag
      drag.on = dragged = true;
      drag.x = event.clientX;
      stage.setPointerCapture(drag.id);
      stage.classList.add("dragging");
    }
    const dx = ((event.clientX - drag.x) * 400) / stage.getBoundingClientRect().width;
    drag.x = event.clientX;
    const deg = (dx / PLANET.r) * (180 / Math.PI);
    drag.speed = drag.speed * 0.6 + deg * 0.4;
    turn(deg);
  });
  const drop = () => {
    if (drag?.on) turn(Math.max(-30, Math.min(30, drag.speed * 6)));
    drag = null;
    stage.classList.remove("dragging");
  };
  stage.addEventListener("pointerup", drop);
  stage.addEventListener("pointercancel", drop);
  // letting go of a drag isn't a tap on whatever is underneath
  stage.addEventListener(
    "click",
    (event) => {
      if (!dragged) return;
      dragged = false;
      event.stopImmediatePropagation();
    },
    true,
  );

  // the buttons: a click is one step, and holding one down keeps going
  for (const [id, way] of [["#look-left", 1], ["#look-right", -1]]) {
    const button = $(id);
    let holding = 0;
    let held = false;
    const stop = () => {
      clearInterval(holding);
      clearTimeout(holding);
    };
    button.addEventListener("pointerdown", () => {
      held = false;
      stop();
      holding = setTimeout(() => {
        held = true;
        holding = setInterval(() => turn(way * 1.4), 16);
      }, 300);
    });
    for (const end of ["pointerup", "pointerleave", "pointercancel", "blur"]) button.addEventListener(end, stop);
    button.addEventListener("click", () => {
      if (!held) turn(way * 24);
      held = false;
    });
  }

  return { turn, reset, angle: () => now };
})();

// Parallax: the sky drifts most, the planet a little the other way.
(() => {
  if (REDUCED) return;
  const aim = { x: 0, y: 0 };
  const now = { x: 0, y: 0 };
  stage.addEventListener("pointermove", (event) => {
    const r = stage.getBoundingClientRect();
    aim.x = ((event.clientX - r.left) / r.width) * 2 - 1;
    aim.y = ((event.clientY - r.top) / r.height) * 2 - 1;
  });
  stage.addEventListener("pointerleave", () => {
    aim.x = aim.y = 0;
  });
  const step = () => {
    now.x += (aim.x - now.x) * 0.06;
    now.y += (aim.y - now.y) * 0.06;
    const set = (id, depth) => {
      const el = stage.querySelector(id);
      if (el) el.setAttribute("transform", `translate(${(now.x * depth).toFixed(2)},${(now.y * depth * 0.6).toFixed(2)})`);
    };
    set("#par-sky", -7);
    set("#par-mood", -4);
    set("#par-world", 2.5);
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
})();

// The first time, a quiet hint that the picture can be touched.
function showTapHint() {
  fx(`<text class="hint" x="200" y="${book.matches ? -118 : 20}" text-anchor="middle">Drag to look around. Tap anyone to talk.</text>`, 7000);
}

const drawRose = (visitor, falling = false) =>
  draw("rose", [["rose", visitor ? 150 : 200, { petals: S.petals, falling }], ...(visitor ? [[visitor, 262]] : [])]);

// ---------------------------------------------------------------------------
// The story
// ---------------------------------------------------------------------------
async function start() {
  window.Voice?.stop();
  resetState();
  window.PictureChat?.reset();
  follow = true;
  logEl.replaceChildren();
  supportEl.hidden = true;
  draw("rose", [["rose", 160, { dome: false }], ["traveler", 245]]);

  await narrate(
    "Somewhere above the clouds there are planets so small you could walk all the way around one before your tea went cold.",
  );
  // Where what the player types goes: honest about it before they type anything.
  const info = window.CHAT_INFO;
  if (info && !info.local) {
    addLine("narration care", `(The characters' replies are written by an AI on ${info.way}. What you say to them is sent there to write each reply.)`);
  } else if (info) {
    addLine("narration care", `(The characters' replies are written by an AI running on this computer, with ${info.way}. What you type stays here.)`);
  }

  await choose([{ label: "Begin", value: "begin" }]);

  await narrate(
    "May the game count how you play, for this project? It counts how much you listen, skip and answer. Only numbers, never your words, and they stay in this browser.",
  );
  S.play.agreed = (await choose([{ label: "Yes, count", value: "yes" }, { label: "No, thank you", value: "no" }])) === "yes";

  // Saving is only offered when the records server is running (server/server.js).
  S.saving = false;
  if (await recordsServer) {
    await narrate(
      "This game can save what you type (your answers and your thoughts) along with what you choose to be called, so they can be read later for this project. Nothing else about you is saved.",
    );
    S.saving =
      (await choose([
        { label: "Save my answers", value: "yes" },
        { label: "Don't save them", value: "no" },
      ])) === "yes";
  }

  // step 1: whose eyes to see the story through
  await narrate(
    "On one of those planets, the little prince took care of a rose. The rose was pleased, but she felt stuck.",
    "Who will you be? Click the rose or the little traveler in the picture.",
  );
  S.path = await chooseInPicture([
    { label: "Be the rose", value: "rose" },
    { label: "Be the traveler", value: "traveler" },
  ]);
  S.role = S.path;
  S.chosen = true;

  await narrate("And what would you like to be called?");
  // the rose can simply be the rose, or have a name of its own
  const names =
    S.path === "rose"
      ? ["The rose", "Briar", "Rosalind", "Ember"].map((name) => ({ label: name, value: name === "The rose" ? "rose" : name }))
      : ["little prince", "little princess", "little traveler"].map((name) => ({ label: capitalize(name), value: name }));
  const called = await choose([...names, { label: "Something else…", value: "other" }]);
  if (called === "other") {
    const { text } = await ask({ placeholder: "Your name, or what you'd like to be called", buttons: [{ label: "That's me", value: "name", needsText: true }] });
    S.name = text.slice(0, 40);
    keep("You chose", `to be called ${S.name}`);
    S.calledThe = S.name;
  } else {
    S.name = called;
    S.calledThe = called === "rose" || S.path === "traveler" ? `the ${called}` : called;
  }

  await narrate(`Hello, ${S.name}.`);

  if (S.path === "rose") {
    await rosePath();
  } else {
    await travelerPath();
    await becomeTheRose();
    await rosePath();
  }
  await ending();
}

// ---------------------------------------------------------------------------
// The rose: visitors come to you
// ---------------------------------------------------------------------------
async function rosePath() {
  S.role = "rose";
  drawRose();
  if (S.hasTraveled) {
    await narrate(
      `Your roots are new, but your memories aren't: ${S.visited.map((id) => TRIPS[id].memory).join(", ")}.`,
      "Visitors begin to arrive.",
    );
  } else {
    await narrate(
      `You are a rose, and they call you ${S.calledThe}. You grow under a glass dome on a planet with three small volcanoes and a sunset every few minutes.`,
      "Every morning you're watered, and your glass is polished. You're pleased. You also feel stuck: roses can't go anywhere.",
      "Then, one day, visitors begin to come.",
    );
  }

  // each visit says whether the rose went away with that visitor, which ends the visits
  for (const visit of [visitWanderer, visitKing, visitSad, visitBusy]) {
    if (await visit()) return;
  }
}

// The rose can ask to be taken along. Not by the sad one: where he's going isn't somewhere to follow.
const TAKEN = {
  wanderer: {
    answer: "Me? Look after you? ...I've never looked after anything. Yes. Yes, come with me.",
    story: [
      "The traveler digs you up with both hands, very slowly, and the pack isn't empty anymore.",
      "They forget to water you on Tuesdays. They sing to you on Wednesdays, to make up for it. Nobody polishes your leaves, and you see forty-one planets.",
    ],
  },
  king: {
    answer: "Naturally. Everyone wishes to belong to us. You shall be the royal rose.",
    story: [
      "The king sets you on the arm of his throne, and drags you both away. On the road, a petal falls where he held you.",
      "You're admired every day. You have a title. His hand never lets go of the pot, and you notice that being carried everywhere is also a way of being stuck.",
    ],
  },
  busy: {
    answer: "Come along? With me? Well... there's room in the camera bag! Great idea. Great shot, too.",
    story: [
      "The busy man carries you in his camera bag, with your head sticking out.",
      "You see nine planets in four days, all of them quickly. On the fifth day you lose one of your leaves in the rush, and he puts down the camera to look for it. It's the first time he has missed a departure.",
    ],
  },
};

async function offerToGo(conv) {
  await narrate("They're getting ready to leave. You could stay, or ask to be taken along.");
  const answer = await choose([
    { label: "Stay here", value: "stay" },
    { label: "Ask to be taken along", value: "go" },
  ]);
  if (answer === "stay") return false;

  const { answer: written, story } = TAKEN[conv.id];
  playerSays(conv, "Will you take me with you?", { scripted: true });
  conv.history.push({ role: "user", content: "[The visitor says yes, in their own way, and will take the rose along.]" });
  await talk(conv, written);
  S.takenBy = conv.id;
  if (conv.id === "king") S.petals -= 1; // the petal he touched falls on the way
  draw("rose", [["rose", 165, { dome: false, petals: S.petals }], [conv.id, 235]]);
  await narrate(...story);
  return true;
}

async function visitWanderer() {
  drawRose("wanderer");
  await narrate("A traveler in a worn coat climbs your planet and sets down a pack that's almost empty.");
  if (S.hasTraveled) await narrate("You've seen that coat before. Back when you still had feet, this traveler was packing to leave.");
  const conv = meet("wanderer", "The other traveler arrives at the rose's planet.");
  await speak(conv, "wanderer:1");
  await speak(conv, "wanderer:2");
  await converse(conv, {
    placeholder: "What do you tell them?",
    lines: [
      "Really? I always thought being looked after was luck, like good weather. Either it finds you or it doesn't.",
      "Maybe it starts the other way round, then. Maybe I'd have to take care of something first, and see what comes back.",
      "I should go. Travelers always should. But I'll remember how you looked under the glass.",
    ],
  });
  if (await offerToGo(conv)) return true;

  // how they leave depends on how they felt at the end (the model's last MOOD)
  const feeling = leftFeeling("wanderer");
  await narrate(
    feeling === "heavier"
      ? "The traveler shoulders the pack and goes without looking back. You notice how light it is."
      : feeling === "lighter"
        ? "The traveler shoulders the pack and goes, humming. You notice how light it is, and that they don't seem to mind."
        : "The traveler shoulders the pack and goes. You notice how light it is.",
  );
  drawRose();
  await goodbye(conv);
}

async function visitKing() {
  drawRose("king");
  await narrate("A man arrives with a crown sunk deep into his head. He has dragged his throne all the way here; he won't let go of it, even to travel.");
  if (S.visited.includes("king")) await narrate("You know him. The last time you saw him, he ordered you to stay and be a king. He still hasn't let go of that throne.");
  const conv = meet("king", "The self-proclaimed king arrives at the rose's planet, dragging his throne.");
  await speak(conv, "king:1");
  await speak(conv, "king:2");

  const { text } = await ask({
    placeholder: "Tell him, kindly, not to…",
    suggestions: ["Please don't touch me.", "I'd rather you just looked.", "Kindly, no. I'm not yours to hold."],
    buttons: [{ label: "Say it", value: "say" }],
  });
  playerSays(conv, text || "Please don't touch me.", { scripted: !text });
  await talk(conv, "Don't? But we are a king, and you are beautiful. Beautiful things should be held by kings.");

  await happens(conv, "He reaches out anyway. His fingers close around your petals for a moment, and then he lets go, pleased with himself.");
  await converse(conv, {
    placeholder: "What do you say now?",
    leave: "Say nothing",
    lines: [
      "Why do you look at us like that? It was a compliment. We meant it as a compliment.",
      "We have held a great many beautiful things. None of them ever complained. Not out loud.",
    ],
  });
  if (await offerToGo(conv)) return true;
  await narrate("The king drags his throne away, humming.");
  drawRose();
  await goodbye(conv);
}

async function visitSad() {
  // A petal from the king's visit falls now, a little later, as in the story outline.
  S.petals -= 1;
  drawRose("sad", true);
  window.Sound?.cue("petal");
  await narrate("Later, a petal falls. It drifts down slowly and lands beside your roots.");
  await narrate("Someone comes very slowly up the side of your planet and sits down beside your dome.");
  if (S.hasTraveled) await narrate("It's the quiet man you saw staring at the sky, the morning you set out.");

  const conv = meet("sad", "The sad one arrives at the rose's planet and sits down beside the rose.");
  await speak(conv, "sad:1");
  await speak(conv, "sad:2");

  await converse(conv, {
    placeholder: "What do you say to him?",
    leave: "Say nothing",
    lines: [
      "...Maybe. I don't know anymore. I'm so tired. Not sleepy. Tired all the way down.",
      "Nobody's said anything like that to me in a long time. ...I should go.",
    ],
  });

  drawRose();
  // he always leaves, as in the story outline; whether he looks back depends on how he felt
  await narrate(
    leftFeeling("sad") === "lighter"
      ? "He stands up, slowly. At the edge of your planet he stops, and looks back at you once. Then he's gone."
      : "He stands up, slowly. He doesn't say where he's going. You watch him until you can't see him anymore.",
    "You wonder if he went on to end his life. You'll never know.",
  );
  addLine(
    "narration care",
    "If thoughts like his are close to you, you don't have to carry them alone. In Canada, call or text 9-8-8, any time. Elsewhere, findahelpline.com lists a line near you.",
  );
  await narrate("You wonder…");
  await goodbye(conv, await wonderAlone("The Sad One", "sad"));
}

async function visitBusy() {
  drawRose("busy");
  await narrate("Click. Click. Click. A man in a brand-new sun hat is photographing you from every side.");
  if (S.hasTraveled) await narrate("You saw him buying that hat, the morning you set out. It still has the price tag on.");
  const conv = meet("busy", "The busy man arrives at the rose's planet, taking photos.");
  await speak(conv, "busy:1");
  await speak(conv, "busy:2");
  await converse(conv, {
    placeholder: S.hasTraveled ? "You've been places now. What do you tell him?" : "You've never been anywhere… what do you tell him?",
    lines: S.hasTraveled
      ? [
          "Hold on, I'm writing this down. You've really been out there, haven't you? Which one would you go back to?",
          "Wait, you'd warn me off some of them? Huh. Nobody's ever told me where not to go.",
          "Look at the time! Four more planets before Tuesday. Thank you. Really.",
        ]
      : [
          "Nowhere? Not once? Huh. I can't decide if that's very sad or very wise.",
          "Hold still. Great shot. You'd be the best thing on anyone's list, you know.",
          "Look at the time! Four more planets before Tuesday. Thank you. Really.",
        ],
  });
  if (await offerToGo(conv)) return true;
  drawRose();
  await narrate(
    leftFeeling("busy") === "lighter"
      ? "He checks his watch. Then, for once, he lowers the camera and watches one whole sunset before he hurries off."
      : "He checks his watch and hurries off, still taking pictures.",
  );
  await goodbye(conv);
}

// ---------------------------------------------------------------------------
// The traveler: you visit them on their planets
// ---------------------------------------------------------------------------
async function travelerPath() {
  S.role = "traveler";
  draw("rose", [["rose", 160, { dome: true }], ["traveler", 245]]);
  await narrate(
    `You are ${S.calledThe}. You live on a planet with a rose who is a little proud, a little difficult, and very dear. You take care of her. She's pleased, but you can tell she feels stuck.`,
    "One morning you decide to travel.",
    "Before you go, you notice the planets nearby are emptying too. A traveler in a worn coat is packing. A tired, quiet man is staring at the sky. A busy man is buying a sun hat and a camera. They'll all be leaving soon.",
  );

  // step 2: the player chooses each planet, in any order, until they've seen them all or want to rest
  while (S.visited.length < Object.keys(TRIPS).length) {
    const next = await choosePlanet();
    if (next === "rest") break;
    S.visited.push(next);
    window.Sound?.cue("shimmer");
    await TRIPS[next].meet();
  }
}

// The planets the traveler can go to. x and y are where each one hangs in the sky (drawPlanets).
// `memory` is what the rose remembers of it later.
const TRIPS = {
  fox: { name: "The fox's planet", icon: "🦊", x: 52, y: 92, memory: "a fox in the long grass", meet: meetFox },
  rider: { name: "The plane rider's planet", icon: "✈️", x: 122, y: 46, memory: "a desert of plane parts", meet: meetRider },
  king: { name: "The king's planet", icon: "👑", x: 200, y: 66, memory: "a throne", meet: meetKing },
  vain: { name: "The planet of mirrors", icon: "🎩", x: 278, y: 46, memory: "a mirror", meet: meetVain },
  drinker: { name: "The drinker's planet", icon: "🍾", x: 348, y: 92, memory: "a table of bottles", meet: meetDrinker },
};

// Small planets in the sky, for choosing where to go. Ones already visited are dim, with a tick.
function drawPlanets() {
  const small = Object.entries(TRIPS)
    .map(([id, trip]) => {
      const p = PLANETS[id];
      const been = S.visited.includes(id);
      const body = `<radialGradient id="small-${id}" cx=".35" cy=".25" r=".85"><stop offset="0" stop-color="${p.light}"/><stop offset=".5" stop-color="${p.base}"/><stop offset="1" stop-color="${p.dark}"/></radialGradient>
        <circle cx="${trip.x}" cy="${trip.y}" r="26" fill="transparent"/>
        <circle cx="${trip.x}" cy="${trip.y}" r="18" fill="url(#small-${id})"/>
        <text x="${trip.x}" y="${trip.y + 5}" font-size="15" text-anchor="middle">${been ? "✓" : trip.icon}</text>`;
      return been ? `<g opacity=".45" pointer-events="none">${body}</g>` : poke(id, body);
    })
    .join("");
  stage.querySelector("#world .scene").insertAdjacentHTML("beforeend", `<g class="turn-float">${small}</g>`);
  for (const [id, trip] of Object.entries(TRIPS)) {
    const el = stage.querySelector(`.poke[data-poke="${id}"]`);
    el?.setAttribute("tabindex", "0");
    el?.setAttribute("role", "button");
    el?.setAttribute("aria-label", `Travel to ${trip.name}`);
  }
}

// Asks where to go next. The traveler stands at home at first, and after that on the planet just visited.
async function choosePlanet() {
  const last = S.visited.at(-1);
  showMood(null);
  if (last) draw(last, [["traveler", 200]]);
  else draw("rose", [["rose", 160, { dome: true }], ["traveler", 245]]);
  drawPlanets();
  await narrate(last ? "Where to now? Click a planet to travel there." : "Where will you go first? Click a planet to travel there.");
  const options = Object.entries(TRIPS)
    .filter(([id]) => !S.visited.includes(id))
    .map(([id, trip]) => ({ label: trip.name, value: id }));
  if (last) options.push({ label: "Stop and rest", value: "rest" });
  return chooseInPicture(options);
}

async function meetFox() {
  draw("fox", [["traveler", 150], ["fox", 255]]);
  await narrate("In a field of long grass, a fox watches you without coming any closer.");
  const conv = meet("fox", "The traveler arrives in the fox's field.");
  await speak(conv, "fox:1");
  await speak(conv, "fox:2");
  await converse(conv, {
    placeholder: "What do you tell the fox?",
    lines: [
      "Then you already know, or you will. Once something matters to you, it can hurt you. That's how you can tell it mattered.",
      "Listen to the grass. It only sounds like this at this hour. If you came at this hour every day, I'd start waiting for you.",
      "Go on, traveler. Foxes don't keep anyone. But I'll know the sound of your steps now.",
    ],
  });

  if (leftFeeling("fox") === "lighter") await narrate("The fox's tail sweeps the grass once, the way you'd wave.");
  await narrate("You think of the rose under her dome. You wonder if leaving hurt her, and whether the hurt means it was real.");
  await wonderAlone("The rose", "rose");
  await narrate("And you continue.");
}

async function meetRider() {
  draw("rider", [["traveler", 145], ["rider", 245]]);
  await narrate("On a planet of hot sand, a man in flying goggles is tearing his plane apart. A panel. A wire. A propeller blade, flung into the dunes.");
  const conv = meet("rider", "The traveler arrives in the plane rider's desert while he is tearing his plane apart.");
  playerSays(conv, "Why are you tearing your plane apart?", { scripted: true });
  says(conv, "Because I'm mad I landed.");
  playerSays(conv, "Why is that the plane's fault?", { scripted: true });
  says(conv, "...Nothing.");
  says(conv, "You know nothing.");

  const told = await wonder(conv, { tell: "Tell him", reply: "You don't get it. You weren't up there. Up there nothing could reach me." });
  if (told) {
    await converse(conv, {
      placeholder: "Say something else, or move on",
      lines: [
        "Every bolt in this thing kept me in the air. And then it put me down. Here. Of all places.",
        "...Just leave the struts. I don't want to look at them anymore.",
      ],
    });
  } else {
    await narrate("You keep it to yourself. He goes on pulling at the plane.");
  }
  const feeling = leftFeeling("rider");
  await narrate(
    feeling === "lighter"
      ? "He sets one piece down gently, instead of throwing it. You leave him in the sand with the pieces."
      : feeling === "heavier"
        ? "He flings another panel into the dunes. You leave him in the sand with the pieces."
        : "You leave him in the sand with the pieces.",
  );
}

async function meetKing() {
  draw("king", [["traveler", 145], ["king", 250]]);
  await narrate(
    "This planet is all throne. On it sits a king whose crown has sunk so deep into his head it looks grown there.",
    "His hands grip the arms of the throne so tightly his knuckles are white. His head must hurt. His hands must hurt.",
  );
  const conv = meet("king", "The traveler arrives at the king's planet. The king is gripping his throne.");
  says(conv, "You there. You must do as we say.");
  playerSays(conv, "Why?", { scripted: true });
  says(conv, "Because we are the king.");

  await wonder(conv, { tell: "Tell him", reply: "Our hands do not hurt. Our head does not hurt. Kings do not hurt." });

  await speak(conv, "king:command");
  const answer = await choose([
    { label: "Leave", value: "leave" },
    { label: "Answer him first", value: "answer" },
  ]);
  if (answer === "answer") {
    const { text } = await ask({ placeholder: "What do you tell him?", suggestions: Script.suggestions("king2"), buttons: [{ label: "Say it", value: "say", needsText: true }] });
    playerSays(conv, text);
    await talk(conv, "Nobody refuses a crown. ...Go, then. We command you to go. There. Now you are obeying us after all.");
  }
  await narrate(
    leftFeeling("king") === "lighter"
      ? "You leave. Behind you, one of his fingers loosens on the throne, just for a moment. Then it tightens again."
      : "You leave. Behind you, he grips the throne a little tighter.",
  );
}

async function meetVain() {
  draw("vain", [["traveler", 145], ["vain", 255]]);
  await narrate("On a planet made almost entirely of mirrors, a man in a magnificent hat turns to face you.");
  const conv = meet("vain", "The traveler arrives on the vain one's planet of mirrors.");
  await speak(conv, "vain:1");

  let reply = await ask({ placeholder: "Answer him…", suggestions: Script.suggestions("vain"), buttons: [{ label: "Say it", value: "say", needsText: true }] });
  playerSays(conv, reply.text);
  await talk(conv, "But truly? Look again. Even from this side? Even with the light like this?"); // he asks again

  reply = await ask({ placeholder: "Give him a compliment…", suggestions: ["Your eyes are kind.", "You have a lovely laugh.", "You look happiest when you forget the mirrors."], buttons: [{ label: "Say it", value: "say", needsText: true }] });
  playerSays(conv, reply.text);
  await happens(conv, "He scratches at his throat, as if something is stuck there.");
  await talk(conv, "You're only being polite. Everyone is only being polite."); // and yet he doubts you

  const told = await wonder(conv, {
    tell: "Tell him",
    reply: "...That isn't what I asked. Nobody's said anything to me that wasn't about the hat in a very long time.",
  });
  if (told) {
    await converse(conv, {
      placeholder: "Say something else, or move on",
      lines: ["Ask me something, then. Something that isn't about how I look. ...No. I can't think of an answer. Isn't that strange?"],
    });
  }
  await narrate(
    leftFeeling("vain") === "lighter"
      ? "You leave him in front of his mirrors. For a moment he isn't looking at them. He's looking after you, and he's stopped scratching his throat."
      : "You leave him turning in front of his mirrors.",
  );
}

async function meetDrinker() {
  draw("drinker", [["traveler", 135], ["drinker", 255]]);
  await narrate("At a small table crowded with bottles, a man is pouring himself another glass. Not everything on the table is a bottle.");
  const conv = meet("drinker", "The traveler arrives at the drinker's table.");
  await speak(conv, "drinker:1");

  const { text } = await ask({ placeholder: "What do you say? (You could ask him why he drinks.)", suggestions: Script.suggestions("drinker"), buttons: [{ label: "Say it", value: "say", needsText: true }] });
  playerSays(conv, text);
  await talk(conv, "Why do I drink? To forget that I'm ashamed. Ashamed of what? Of drinking. And it isn't only the bottles. You can see that.");

  await wonder(conv, { tell: "Tell him", reply: "...Maybe one day I'll stop. Not today. Go on, little one. Don't stay here." });
  await narrate(
    leftFeeling("drinker") === "heavier"
      ? "You leave him at his table. He's pouring another glass before you reach the edge of his planet."
      : "You leave him at his table. He watches you go, and doesn't pour another glass. Not yet.",
  );
}

async function becomeTheRose() {
  draw("rose", [["traveler", 200, { face: "thoughtful" }]]);
  await narrate("You travel a long way after that. The planets grow farther apart.");
  setFace("traveler", "surprised");
  await narrate("One evening you stop to rest, and when you try to stand, you can't. Your feet have become roots. Your arms have become leaves.");
  setFace("traveler", "closed");
  await narrate("Someone sets a glass dome over you, gently. After that, they come back every morning: they turn your soil, polish the glass, wipe each leaf. You're pleased. You also feel stuck.");
  S.hasTraveled = true;
  drawRose();
  window.Sound?.cue("shimmer");
  await narrate("You are the rose now.");
}

// ---------------------------------------------------------------------------
// The ending
// ---------------------------------------------------------------------------
async function ending() {
  if (!S.takenBy) drawRose(); // otherwise the picture stays with the one who took you
  await narrate(
    S.takenBy
      ? "Far behind you there's a small planet with three volcanoes, and an empty glass dome, still polished."
      : "The visitors stop coming for a while. Night falls over your little planet.",
    S.takenBy
      ? "You aren't stuck anymore. You wonder who is missing you, and whether it's the same thing as being free."
      : S.hasTraveled
      ? `You've been the one who leaves, and the one who is left.${S.visited.includes("fox") ? " Maybe that's what the fox meant." : ""}`
      : "You've never been anywhere. But the whole sky came to you, one visitor at a time.",
    S.petals > 0
      ? `You have ${S.petals} of your 5 petals.`
      : "You have no petals left. One was taken. The other four you lost by minding when somebody went. There's still a stem, three thorns and two leaves, and roots that know how to begin again.",
  );

  // How everyone felt when you left them: the score from the model's MOOD answers.
  const felt = Object.entries(S.moods);
  if (felt.length) {
    const lighter = felt.filter(([id]) => leftFeeling(id) === "lighter").length;
    await narrate(`You left ${lighter} of the ${felt.length} you talked with a little lighter than you found them.`);
    const list = document.createElement("ul");
    list.className = "thoughts";
    for (const [id, mood] of felt) {
      const item = document.createElement("li");
      item.textContent = `${Prompt.MOODS[mood]} ${CHARS[id].name}: ${mood}`;
      list.append(item);
    }
    logEl.append(list);
  }

  if (S.thoughts.length) {
    addLine("narration", "What you wondered along the way:");
    const list = document.createElement("ul");
    list.className = "thoughts";
    for (const thought of S.thoughts) {
      const item = document.createElement("li");
      item.textContent = `${thought.who}: "${thought.text}"${thought.told ? " (you told them)" : ""}`;
      list.append(item);
    }
    logEl.append(list);
    logEl.scrollTop = logEl.scrollHeight;
  }

  savePlay(true);
  const card = await lifePerspective();
  keep("How you played", PlayData.inWords(S.play));
  keep("Little Traveler", `You finished with ${S.petals} of your 5 petals.`);
  await Keepsake.show([...S.story], S.name, logEl);
  follow = false;
  if (card) logEl.scrollTop = card.offsetTop - logEl.offsetTop - 12;
  else logEl.scrollTop = logEl.scrollHeight;

  await choose([{ label: "Begin again", value: "again" }]);
  start();
}

// A playful picture of how the player sees things, from their own words and choices (perspective.js).
// Returns the card, or undefined if there isn't one.
async function lifePerspective() {
  // only what's really theirs: not the lines the story says for them, nor names and settings
  const setup = /^(Be the |Little (prince|princess|traveler)$|The rose$|Briar$|Rosalind$|Ember$|Something else|to be called |Yes, count|No, thank you|Save my answers|Don't save)/;
  const mine = S.story
    .filter(([n, who, text]) => /^You/.test(who) && !S.notMine.has(n) && !(who === "You chose" && setup.test(text)))
    .map(([, who, text]) => [who, text]);
  const written = mine.filter(([who]) => who !== "You chose");
  // someone who may be in real distress gets the help note, not a label
  if (written.some(([, text]) => DISTRESS.test(text))) return;
  const finished = S.path === "rose" ? !S.takenBy : S.visited.length === Object.keys(TRIPS).length;
  let result = null;
  if (written.length < 3) {
    await narrate("You kept most of your words to yourself, so your way of seeing stays a secret.");
  } else {
    if (typeof window.chat === "function" && aiState === "online") {
      const waiting = addLine("narration typing", "Looking at the stars to see how you see things…");
      try {
        agentBusy = true;
        result = Perspective.parse(await window.chat(Perspective.prompt(mine)), mine, finished);
      } catch (error) {
        console.warn("chat() failed:", error);
      } finally {
        agentBusy = false;
        waiting.remove();
      }
    }
    result ||= Perspective.count(mine, finished);
    const { title, text } = Perspective.describe(result);
    keep("Life perspective, just for fun", `${title}. ${text}`);
    for (const reason of Perspective.reasons(result, mine)) keep("Life perspective, because", reason);
  }
  keep("How you travelled", Perspective.habits(S.play).map(({ name, percent, shown, label }) => `${name}: ${label} (${shown ?? `${percent}%`})`).join(". "));
  const card = Perspective.card(result, mine, S.play, window.Voice?.isOn());
  logEl.append(card);
  return card;
}

// ---------------------------------------------------------------------------
// The model bar and the notes under the game
// ---------------------------------------------------------------------------
function setUpModelBar() {
  const info = window.CHAT_INFO;
  $("#model-name").textContent = info
    ? `Characters played by ${info.model}, running on ${info.way}.`
    : "No model connected (no chat() script in index.html), so the characters use their written lines.";
  $("#key-label").hidden = !info?.needsKey;
}

// Shows the real prompt for one moment (the fox, after the player's first line) in the notes.
async function showPromptExample() {
  if (!(await Prompt.ready)) return;
  const example = Prompt.build({
    id: "fox",
    name: CHARS.fox.name,
    player: { name: "little prince", role: "traveler", hasTraveled: false },
    history: [
      { role: "user", content: "[The traveler arrives in the fox's field.]" },
      { role: "assistant", content: Script.opener("fox:1") },
      { role: "assistant", content: Script.opener("fox:2") },
      { role: "user", content: "There's a rose I left behind." },
    ],
  });
  $("#prompt-example").textContent = example;
}

// webllm.js is a module, which loads after this file: wait for the page before reading CHAT_INFO.
window.addEventListener("load", () => {
  setUpModelBar();
  showPromptExample();
});

start();
