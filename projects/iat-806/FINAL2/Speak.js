// Speaking instead of typing: the browser turns the visitor's voice into words in the box (the Web Speech
// API). Only the words are kept, never the sound, so what they said goes through the same check for
// distress as typed words before anything is shared. They can read and change the words before replying.
// Chrome and Edge send the sound to their speech service to do this; the note under the button says so.
// Browsers without it (Firefox, for now) don't show the button.
"use strict";

(() => {
  const Listener = window.SpeechRecognition || window.webkitSpeechRecognition;
  const button = document.getElementById("speak");
  const note = document.getElementById("speak-note");
  const box = document.getElementById("inspires");
  if (!Listener || !button) return;
  button.hidden = false;

  let listener = null;
  let before = ""; // what was in the box before they started speaking

  function show(listening) {
    button.textContent = listening ? "■" : "🎤";
    button.setAttribute("aria-label", listening ? "Stop listening" : "Speak instead of typing");
    button.setAttribute("aria-pressed", String(listening));
    note.hidden = !listening;
    // the music steps back while they speak, unless the page is already offering help
    if (listening) window.Music?.duck(true);
    else if (document.getElementById("care").hidden) window.Music?.duck(false);
  }

  function start() {
    listener = new Listener();
    listener.lang = document.documentElement.lang === "en" ? "en-CA" : document.documentElement.lang;
    listener.interimResults = true; // the words appear as they speak
    listener.continuous = true;
    before = box.value.trim();
    listener.onresult = (event) => {
      let words = Array.from(event.results, (result) => result[0].transcript).join(" ").replace(/\s+/g, " ").trim();
      // the box holds 240 letters; typed or spoken, it's the same limit
      box.value = ((before ? before + " " : "") + words.charAt(0).toUpperCase() + words.slice(1)).slice(0, box.maxLength);
    };
    listener.onerror = (event) => {
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        document.getElementById("thanks").textContent = "The microphone isn't allowed here. You can type instead.";
      }
    };
    listener.onend = () => {
      listener = null;
      show(false);
      box.focus();
    };
    listener.start();
    show(true);
  }

  button.addEventListener("click", () => {
    document.getElementById("thanks").textContent = "";
    if (listener) listener.stop();
    else start();
  });
})();
