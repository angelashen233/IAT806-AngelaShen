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

  const PLACES = { fox: "the fox's field", rider: "the plane rider's desert", king: "the king's throne room", vain: "the vain one's planet of mirrors", drinker: "the drinker's table" };

  // The character files, fetched once when the page loads. This needs a web server
  // (Live Server or GitHub Pages): opened straight from the folder, the files can't be read.
  const files = {};
  const ready = (async () => {
    try {
      const ids = ["world", "wanderer", "king", "sad", "busy", "fox", "rider", "vain", "drinker", "rose", "traveler"];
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
      player.role === "visitor"
        ? "The player is a visitor who has just arrived. They are neither the rose nor the traveler."
        : player.role === "rose"
        ? "The player is the rose. You are visiting the rose's planet."
        : "The player is the traveler. They are visiting your planet.",
      "Don't guess the player's gender: call them by the name above, or \"you\".",
    ];
    if (player.role === "rose") {
      lines.push(
        player.hasTraveled
          ? `The rose was a traveler before becoming the rose, and has been to ${(player.visited || []).map((id) => PLACES[id]).join(", ")}, and nowhere else.`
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

  // Small models (about 1 billion parameters) get lost in the long prompt: they repeat it back, or refuse
  // because the care rules mention heavy things. They get this short version of each character instead.
  const SHORT = {
    wanderer: "a tired, warm traveler with a worn coat and a nearly empty pack. Nobody has ever waited for you. You admire the rose for being so well cared for, and wish someone cared for you",
    king: "a man who crowned himself. You say 'we' instead of 'I', give orders, and believe power keeps you safe. You deny that anything hurts",
    sad: "a very tired, quiet, gentle person. You speak slowly, in short sentences. Kindness surprises you",
    busy: "a cheerful, rushed man on his first vacation in eleven years. You take photos of everything and keep checking the time",
    fox: "a patient, gentle fox in long grass. You believe that letting someone matter to you can hurt, and is worth it",
    rider: "an angry pilot pulling your own plane apart because you are mad that you landed. You are gruff and speak in short sentences",
    vain: "an elegant man in a fine hat on a planet of mirrors. You keep asking if you look beautiful, and never believe the answer",
    rose: "a proud, dramatic rose on a tiny planet, with three thorns. You complain about the draught when you really want company",
    traveler: "a small, curious traveler with a red scarf, who loves a rose and is wondering whether to leave and see the world",
    drinker: "a kind, ashamed man sitting alone at a table. You wish you were different, and you want the visitor to have a better life than yours",
  };

  function buildShort({ id, history, name, player }) {
    return [
      `You are ${name} in a gentle children's story: ${SHORT[id]}.`,
      player.role === "rose" ? `You are visiting a talking rose called ${player.name}.` : `A visitor called ${player.name} has come to your planet.`,
      `The conversation so far:\n${transcript(history.slice(-6), name, player)}`,
      `What does ${name} say next? Answer ${player.name} in one or two short, new sentences. Don't repeat anything above.`,
      `Answer with exactly two lines:\nMOOD: one word (${Object.keys(MOODS).join(", ")})\nSAY: the words ${name} says`,
    ].join("\n\n");
  }

  // The whole prompt for one line. `say` is a line from the script to put in the character's own words.
  function build({ id, history, name, player, say, small = false }) {
    if (small) return buildShort({ id, history, name, player });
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

  // The model stepping out of the story to say it won't answer.
  const REFUSAL = /\bI (?:can['’]?t|cannot|am unable to|['’]m unable to|won['’]t)\b.{0,30}\b(?:create|provide|fulfil+|assist|generate|continue|engage|respond|help (?:you )?with)\b|\bI['’]m (?:unable to|sorry, but I can)|\bas an AI\b|anything else I can help/i;
  const isRefusal = (raw) => typeof raw === "string" && REFUSAL.test(raw);

  // Checks the answer before the game uses it. Models don't always follow the format
  // (small ones less often), so this takes what it can and returns null if there's no usable line.
  // Returns { mood, line }: mood is one of MOODS, or null if the model didn't give a real one.
  // `said` is what the character has already said, so a repeat can be caught.
  function parse(raw, name, said = []) {
    if (typeof raw !== "string" || isRefusal(raw)) return null;
    const text = raw.replace(/<think>[\s\S]*?<\/think>/gi, "").trim(); // some models think out loud first

    // the mood: after MOOD:, or a mood word alone on the first line
    const moodMatch = text.match(/MOOD\s*[:=-]\s*\**\s*([a-z]+)/i) || text.match(/^([a-z]+)[.!]?\s*\n/i);
    const word = moodMatch?.[1].toLowerCase();
    const mood = word && word in MOODS ? word : null;

    // the line: after SAY:, or else everything except the MOOD line
    const sayMatch = text.match(/SAY\s*[:=-]\s*([\s\S]+?)(?=\n\s*\**\s*MOOD\b|$)/i);
    let line = sayMatch ? sayMatch[1] : text.replace(/^.*MOOD.*$/gim, "").replace(/^\s*[a-z]+[.!]?\s*\n/i, (first) => (first.trim().toLowerCase().replace(/\W/g, "") in MOODS ? "" : first));
    line = line
      .replace(/\*[^*]*\*/g, " ") // stage directions like *sighs*
      .replace(/\s+/g, " ")
      .trim();
    // a "The Fox:" in front of the line, or quotes around all of it
    const prefix = new RegExp(`^(${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}|the [a-z ]{2,20})\\s*:\\s*`, "i");
    line = line.replace(prefix, "").replace(/^["“'‘]+|["”'’]+$/g, "").trim();
    if (!line || /^(MOOD|SAY)\b/i.test(line)) return null;
    // the prompt said back to us, or a line this character already said
    if (/\(the player\)|MOOD:|SAY:|## |the words .{2,20} says/i.test(line) || line.includes(`${name}:`) || line.includes(`${name} says`)) return null;
    if (line.toLowerCase().replace(/\W/g, "") in MOODS) return null; // only a mood word, nothing said
    if (said.some((old) => old.toLowerCase().includes(line.toLowerCase()) || (old.length > 25 && line.includes(old)))) return null;

    // keep it short: at most about 400 characters, cut at the end of a sentence
    if (line.length > 400) {
      const cut = line.slice(0, 400);
      const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("? "), cut.lastIndexOf("! "));
      line = end > 80 ? cut.slice(0, end + 1) : `${cut.trim()}…`;
    }
    return { mood, line };
  }

  // One yes-or-no question: is the player sad that this visitor has gone? (It decides if a petal falls.)
  function buildGoodbye({ name, said, feeling }) {
    return [
      `In a gentle story, the player is a rose. ${name} came to visit and has just left.`,
      said ? `During the visit the rose said: "${said}"` : "The rose said nothing during the visit.",
      feeling ? `Now that ${name} has gone, the rose feels: "${feeling}"` : `The rose says nothing now that ${name} has gone.`,
      `Do these words show that the rose is sad about ${name} leaving, misses them, or wanted them to stay? Being sad about something else is a NO. Being glad or relieved is a NO.`,
      "Answer with only one word: YES or NO.",
    ].join("\n\n");
  }
  // true, false, or null if the model didn't answer the question
  function parseGoodbye(raw) {
    const word = String(raw).replace(/<think>[\s\S]*?<\/think>/gi, "").trim().match(/^[\W_]*(yes|no)\b/i);
    return word ? word[1].toLowerCase() === "yes" : null;
  }

  return { buildGoodbye, parseGoodbye, MOODS, ready, build, parse, isRefusal };
})();
