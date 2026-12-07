// "Read their diaries": short excerpts from the published diaries of people who died by suicide
// (diaries-data.js), where a visitor can mark a line they disagree with and write what they'd say back.
//
// What a visitor disagrees with is the thought, not the person. Hopeless thoughts often sound certain
// ("nothing will change", "it's all worthless"), and answering them, the way a friend might have, is
// practice for answering them in someone you know, or in yourself.
//
// Safety, following the 9-8-8 media guidance:
//  - the reader is in the research part (hidden if someone chose only the view), and it only opens after
//    a second, separate "I'd like to read them";
//  - a passage that mentions a means is never shown (MEANS below), whatever diaries-data.js says;
//  - 9-8-8 is always on the screen beside the words;
//  - an answer that sounds like the visitor is struggling isn't saved: they're shown where to find help.
"use strict";

const MEANS =
  /\b(jump\w*|bridges?|cliffs?|ledges?|pills?|overdos\w*|tablets?|guns?|pistols?|revolvers?|shoot\w*|shot|ropes?|hang\w*|nooses?|poison\w*|drown\w*|wrists?|razors?|blades?|trains?|tracks|gas|veronal|barbiturat\w*|sleeping pills?)\b/i;

const Readings = (() => {
  const KEY = "final2-disagree";
  let passages = [];
  let at = 0; // which passage is open
  let line = null; // which line someone is answering
  let answers = {}; // { passage key: { line number: [{ text, time }] } }

  const $ = (id) => document.getElementById(id);
  const keyOf = (passage) => passage.who + "|" + passage.date;
  // the passage split into its sentences, each one something to agree or disagree with
  const sentences = (text) => text.match(/[^.!?…]+[.!?…]*["”’)]*\s*/g) || [text];

  function load() {
    try {
      answers = JSON.parse(localStorage.getItem(KEY)) || {};
    } catch {
      answers = {};
    }
  }

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(answers));
    } catch {}
  }

  function show(n) {
    at = (n + passages.length) % passages.length;
    line = null;
    $("disagree").hidden = true;
    let passage = passages[at];
    $("passage-who").textContent = passage.who + (passage.years ? " (" + passage.years + ")" : "");
    $("passage-date").textContent = passage.date || "";
    $("passage-source").textContent = passage.source || "";
    $("passage-where").textContent = "Passage " + (at + 1) + " of " + passages.length;
    let said = answers[keyOf(passage)] || {};
    $("passage-text").replaceChildren(
      ...sentences(passage.text).map((sentence, i) => {
        let button = document.createElement("button");
        button.type = "button";
        button.className = "line";
        button.textContent = sentence.trim();
        let count = (said[i] || []).length;
        if (count) {
          button.classList.add("disagreed");
          let mark = document.createElement("span");
          mark.className = "count";
          mark.textContent = count === 1 ? "1 person disagreed" : count + " people disagreed";
          button.append(" ", mark);
        }
        button.setAttribute("aria-label", sentence.trim() + (count ? ". " + count + " disagreed. Answer this line." : ". Answer this line."));
        button.addEventListener("click", () => answer(i, sentence.trim()));
        return button;
      }),
    );
  }

  // opens the box for answering one line, with what others said back to it
  function answer(i, sentence) {
    line = i;
    $("disagree").hidden = false;
    $("disagree-line").textContent = "“" + sentence + "”";
    $("disagree-text").value = "";
    $("disagree-help").hidden = true;
    let said = ((answers[keyOf(passages[at])] || {})[i] || []).filter((one) => one.text).slice(-3).reverse();
    $("disagree-others").replaceChildren(
      ...said.map((one) => {
        let item = document.createElement("li");
        item.textContent = one.text;
        return item;
      }),
    );
    $("disagree-others-box").hidden = said.length === 0;
    $("disagree-text").focus();
  }

  function disagree() {
    if (line === null) return;
    let text = $("disagree-text").value.trim().replace(/\s+/g, " ");
    // words that sound like the visitor is struggling aren't saved or shown to anyone
    if (distress.test(text)) {
      $("disagree-help").hidden = false;
      $("disagree-help").focus();
      return;
    }
    let passage = (answers[keyOf(passages[at])] ??= {});
    (passage[line] ??= []).push({ text, time: new Date().toISOString() });
    save();
    let i = line;
    show(at);
    $("passage-text").children[i]?.focus();
    $("readings-thanks").textContent = text ? "Thank you. What you'd say back is saved with that line." : "Thank you. Your disagreement is counted.";
  }

  function setUp() {
    load();
    passages = DIARY_EXCERPTS.filter((passage) => {
      if (!passage || !passage.text || !passage.who) return false;
      let means = (passage.text.match(MEANS) || [])[0];
      if (means) console.warn("Readings.js: not showing a passage by " + passage.who + ", because it mentions “" + means + "”.");
      return !means;
    });
    $("readings-open").addEventListener("click", () => {
      $("readings-gate").hidden = true;
      $("readings").hidden = false;
      if (passages.length === 0) {
        $("readings-empty").hidden = false;
        $("passage").hidden = true;
        return;
      }
      show(0);
      $("passage-who").focus();
    });
    $("passage-back").addEventListener("click", () => show(at - 1));
    $("passage-next").addEventListener("click", () => show(at + 1));
    $("disagree-save").addEventListener("click", disagree);
    $("disagree-cancel").addEventListener("click", () => {
      $("disagree").hidden = true;
      $("passage-text").children[line]?.focus();
      line = null;
    });
    $("readings-close").addEventListener("click", () => {
      $("readings").hidden = true;
      $("readings-gate").hidden = false;
      $("readings-open").focus();
    });
  }

  return { setUp };
})();
