// The beginning. From my drafts:
//  - "Draft-idealization.jpeg": the person on the bench, close up, and what they feel, one line at a time,
//    until "I… need to be understood." Then "expand on the view: to the left, to the right, around the
//    person on the bench."
//  - "Poem_slide_questions.jpg": the questions, one at a time, ending with "Can you please tell me about them?"
// Then the page comes in, and the visitor can answer.
// "Begin" also lets the music start (browsers need a click first). "Skip" goes straight to the view.
"use strict";

// what they feel (only my spelling is corrected). It was the start of the intro; it's the first page of
// the journal under the rose bush now (Journal.js), and the intro asks only the questions.
const FEELING = [
  "I want to die.",
  "I want this to end.",
  "I want to stop hurting.",
  "I want to leave.",
  "I want to be gone.",
  "I want to no longer exist.",
  "I want nothing.",
  "I want to leave it all.",
  "I want peace.",
  "I… need to be understood.",
];

// my poem's questions (only the grammar is corrected)
const ASKING = [
  "What do you love about this world?",
  "What allows you to stay?",
  "What inspires you?",
  "What reminds you that this was life.",
  "That this is life.",
  "Can you please tell me about them?",
];

// the questions a visitor answers: each new person on the bench asks one of them (sketch.js, askNow())
// Why these: "Having a purpose in life is one of the most fundamental human needs." Thinking about what you
// value and love is the first step of "life crafting". Schippers, M. C., & Ziegler, N. (2019). Life crafting as
// a way to find purpose and meaning in life. Frontiers in Psychology, 10, 2778.
// https://doi.org/10.3389/fpsyg.2019.02778 (https://pmc.ncbi.nlm.nih.gov/articles/PMC6923189/, CC BY 4.0)
const QUESTIONS = ["What do you love about this world?", "What allows you to stay?", "What inspires you?", "What reminds you that this is life?"];

const Intro = (() => {
  let running = false;
  let stopped = false;
  const $ = (id) => document.getElementById(id);
  // (this file runs before sketch.js, so it asks about reduced motion itself)
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const wait = (ms) => new Promise((done) => setTimeout(done, still ? Math.min(ms, 1800) : ms));

  // one line in the middle of the view: it comes in, stays, and goes
  async function show(text, stay, last = false) {
    if (stopped) return;
    let words = $("intro-words");
    words.textContent = text;
    words.classList.toggle("last", last);
    words.classList.add("in");
    await wait(stay);
    if (stopped) return;
    words.classList.remove("in");
    await wait(900);
  }

  async function run() {
    running = true;
    document.body.classList.add("close"); // close up on the person in the grass
    await wait(2600);
    if (stopped) return;
    // the view opens out around them (what they feel is in the journal now, its first page: Journal.js)
    document.body.classList.remove("close");
    await wait(4200);
    for (let [i, line] of ASKING.entries()) await show(line, i === ASKING.length - 1 ? 3600 : 2600, i === ASKING.length - 1);
    finish();
  }

  function finish() {
    if (!document.body.classList.contains("intro")) return;
    stopped = true;
    running = false;
    document.body.classList.remove("intro", "close");
    document.body.classList.add("arrived");
    window.dispatchEvent(new Event("resize")); // the view goes back to its own column (p5 windowResized)
    $("intro-start").hidden = true;
    $("intro-words").classList.remove("in");
    $("skip-intro").hidden = true;
    $("inspires").focus({ preventScroll: true });
  }

  // The buttons work as soon as the page is read, before p5 has even arrived: the poem is only words, and
  // the view is painted behind it meanwhile (the page starts as <body class="intro">, index.html).
  $("intro-begin").addEventListener("click", () => {
    $("intro-start").hidden = true;
    $("skip-intro").hidden = false;
    run();
  });
  $("intro-skip").addEventListener("click", finish);
  $("skip-intro").addEventListener("click", finish);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && running) finish();
  });
  $("intro-begin").focus();

  // once the sketch is set up: nothing left to do unless the card is still waiting
  function start() {
    if (document.body.classList.contains("intro") && !running) $("intro-begin").focus({ preventScroll: true });
  }

  return { start };
})();
