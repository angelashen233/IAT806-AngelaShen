// prompt.js: the prompt each character's agent gets, and checking the answer before the game uses it.
//
// Every time a character speaks, the game builds one prompt from:
//   1. characters/world.md: the rules every character shares
//   2. characters/<character>.md: who this character is
//   3. a few facts about the player (what they're called, rose or traveler)
//   4. the whole conversation so far (the model forgets everything between calls, like adventure.js)
//   5. what to send back: a MOOD word and the line to SAY
// The answer then changes the game: the mood changes the character's face, the colours of the scene,
// and how some scenes end (game.js).
"use strict";

window.Prompt = (() => {
  // The moods the model can choose from, with the emoji the page shows for each.
  const MOODS = { happy: "🙂", calm: "😌", curious: "🤔", surprised: "😮", worried: "😟", sad: "😢", angry: "😠" };

  const PLACES = ["the fox's field", "the plane rider's desert", "the king's throne room", "the vain one's planet of mirrors", "the drinker's table"];

  // The character files, fetched once when the page loads. This needs a web server
  // (Live Server or GitHub Pages): opened straight from the folder, the files can't be read.
  const files = {};
  const ready = (async () => {
    try {
      const ids = ["world", "wanderer", "king", "sad", "busy", "fox", "rider", "vain", "drinker"];
      await Promise.all(
        ids.map(async (id) => {
          const res = await fetch(`characters/${id}.md`);
          if (!res.ok) throw new Error(`characters/${id}.md: ${res.status}`);
          files[id] = await res.text();
        }),
      );
      return true;
    } catch (error) {
      console.warn("Couldn't load the character files, so the AI is off:", error.message);
      return false;
    }
  })();

  function facts(player) {
    const lines = [
      `The player wants to be called: ${player.name}.`,
      player.role === "rose"
        ? "The player is the rose. You are visiting the rose's planet."
        : "The player is the traveler. They are visiting your planet.",
      "Don't guess the player's gender: call them by the name above, or \"you\".",
    ];
    if (player.role === "rose") {
      lines.push(
        player.hasTraveled
          ? `The rose was a traveler before becoming the rose, and has been to ${PLACES.join(", ")}.`
          : "The rose has never travelled, and has only ever known this one planet.",
      );
    }
    return `## Facts about the player\n\n${lines.join("\n")}`;
  }

  // The conversation so far, as a script: narration in [brackets], then who said what.
  function transcript(history, name, player) {
    return history
      .map((turn) => {
        if (turn.role === "assistant") return `${name}: "${turn.content}"`;
        if (turn.content.startsWith("[")) return turn.content;
        return `${player.name} (the player): "${turn.content}"`;
      })
      .join("\n");
  }

  // The whole prompt for one line. `say` is a line from the script to put in the character's own words.
  function build({ id, history, name, player, say }) {
    if (!files.world || !files[id]) return null;
    const task = say
      ? `Your next line is this one from the script: "${say}"\nSay it in your own words, as if for the first time. Keep its meaning, its feeling, and about its length.`
      : `Reply to what ${player.name} just said.`;
    return [
      files.world,
      "---",
      files[id],
      "---",
      facts(player),
      "---",
      `## The conversation so far\n\n${transcript(history, name, player)}`,
      `## Your turn, as ${name}\n\n${task}`,
      [
        "Answer in exactly this format: two lines, and nothing before or after them.",
        `MOOD: one word for how ${name} feels right now. Choose from: ${Object.keys(MOODS).join(", ")}.`,
        `SAY: what ${name} says out loud. One to three short sentences.`,
      ].join("\n"),
    ].join("\n\n");
  }

  // Checks the answer before the game uses it. Models don't always follow the format
  // (small ones less often), so this takes what it can and returns null if there's no usable line.
  // Returns { mood, line }: mood is one of MOODS, or null if the model didn't give a real one.
  function parse(raw, name) {
    if (typeof raw !== "string") return null;
    const text = raw.replace(/<think>[\s\S]*?<\/think>/gi, "").trim(); // some models think out loud first

    const moodMatch = text.match(/MOOD\s*[:=-]\s*\**\s*([a-z]+)/i);
    const word = moodMatch?.[1].toLowerCase();
    const mood = word && word in MOODS ? word : null;

    // the line: after SAY:, or else everything except the MOOD line
    const sayMatch = text.match(/SAY\s*[:=-]\s*([\s\S]+?)(?=\n\s*\**\s*MOOD\b|$)/i);
    let line = sayMatch ? sayMatch[1] : text.replace(/^.*MOOD.*$/gim, "");
    line = line
      .replace(/\*[^*]*\*/g, " ") // stage directions like *sighs*
      .replace(/\s+/g, " ")
      .trim();
    // a "The Fox:" in front of the line, or quotes around all of it
    const prefix = new RegExp(`^(${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}|the [a-z ]{2,20})\\s*:\\s*`, "i");
    line = line.replace(prefix, "").replace(/^["“'‘]+|["”'’]+$/g, "").trim();
    if (!line || /^(MOOD|SAY)\b/i.test(line)) return null;

    // keep it short: at most about 400 characters, cut at the end of a sentence
    if (line.length > 400) {
      const cut = line.slice(0, 400);
      const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("? "), cut.lastIndexOf("! "));
      line = end > 80 ? cut.slice(0, end + 1) : `${cut.trim()}…`;
    }
    return { mood, line };
  }

  return { MOODS, ready, build, parse };
})();
