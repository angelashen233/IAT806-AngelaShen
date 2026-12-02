// play-data.js: how people play, as numbers: did they listen or skip, did they answer, and how long were
// the answers? Never their words. It's kept only if the player agrees, and only in the browser they
// played in (there's no server). data.html shows it and turns it into a spreadsheet.
"use strict";

window.PlayData = (() => {
  const KEY = "little-traveler-data";
  const read = () => {
    try {
      const rows = JSON.parse(localStorage.getItem(KEY));
      return Array.isArray(rows) ? rows : [];
    } catch {
      return [];
    }
  };
  const percent = (part, whole) => (whole ? Math.round((part / whole) * 100) : 0);
  const average = (list) => (list.length ? Math.round((list.reduce((a, b) => a + b, 0) / list.length) * 10) / 10 : 0);

  // One playthrough. `lengths` has a number for every question: how many characters, 0 if it wasn't answered.
  function begin() {
    return { id: Math.random().toString(36).slice(2, 10), started: Date.now(), agreed: false, listened: 0, next: 0, skipped: 0, lengths: [], words: [], picture: [] };
  }

  // A row for the spreadsheet. `about` adds what the game knows: path, petals, voice, model, finished.
  function row(play, about = {}) {
    const lines = play.listened + play.next + play.skipped;
    const answers = play.lengths.filter(Boolean);
    return {
      playthrough: play.id,
      started: new Date(play.started).toISOString(),
      minutes: Math.round((Date.now() - play.started) / 6000) / 10,
      finished: about.finished ? "yes" : "no",
      path: about.path || "",
      voice: about.voice || "",
      model: about.model || "",
      lines,
      listened_to_the_end: play.listened,
      clicked_to_next: play.next,
      skipped_ahead: play.skipped,
      listened_percent: percent(play.listened, lines),
      questions: play.lengths.length,
      answered: answers.length,
      not_answered: play.lengths.length - answers.length,
      answered_percent: percent(answers.length, play.lengths.length),
      average_characters: average(answers),
      average_words: average(play.words),
      longest_answer: Math.max(0, ...answers),
      length_of_each: play.lengths.join(" "),
      messages_in_picture: play.picture.length,
      average_characters_in_picture: average(play.picture),
      petals: about.petals ?? "",
    };
  }

  // Saves after every question, so people who stop halfway are counted as well.
  function save(play, about) {
    if (!play.agreed) return;
    const rows = read().filter((r) => r.playthrough !== play.id);
    rows.push(row(play, about));
    try {
      localStorage.setItem(KEY, JSON.stringify(rows.slice(-1000)));
    } catch {}
  }

  function csv(rows) {
    if (!rows.length) return "";
    const columns = Object.keys(rows[0]);
    const cell = (value) => `"${String(value ?? "").replaceAll('"', '""')}"`;
    return "﻿" + [columns.join(","), ...rows.map((r) => columns.map((c) => cell(r[c])).join(","))].join("\r\n");
  }

  // For the player's own keepsake
  function inWords(play) {
    const r = row(play);
    return `You listened to ${r.listened_to_the_end} of ${r.lines} lines to the end (${r.listened_percent}%), and went past ${r.clicked_to_next + r.skipped_ahead}. You answered ${r.answered} of ${r.questions} questions (${r.answered_percent}%), with about ${r.average_words} words each time.`;
  }

  return { begin, row, save, read, csv, inWords, clear: () => localStorage.removeItem(KEY) };
})();
