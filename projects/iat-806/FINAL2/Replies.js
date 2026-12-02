// What the person on the bench says.
// They don't say how they feel. They're curious: they repeat a bit of what you wrote, and connect it with
// something an earlier visitor left in the meadow. There's no AI: it looks for a word two answers share.

const SMALL_WORDS = new Set(
  "about after again also always because been before being could does doing don't down each even every everything feel from gets give going good have having help here into i'm it's just keep kind know life like live lives living long look love made make makes many more most much myself never only other over people person really reason reasons same seeing some someone something still such than that that's their them then there these they thing things think this those through time very want wants what when where which while will with without would year years your choose inspires inspire inspired".split(" "),
);

const QUESTIONS = ["Where did that start?", "Who else knows that about you?", "When did you last do that?", "What does that look like on an ordinary day?", "Is it the same as it was a few years ago?"];

// the words in an answer that say what it's about
function bigWords(text) {
  return (text.toLowerCase().replace(/’/g, "'").match(/[\p{L}']{4,}/gu) || []).filter((word) => !SMALL_WORDS.has(word));
}

// a short piece of what someone wrote, in quotation marks
function quote(text) {
  let short = text.length <= 48 ? text.replace(/[.\s]+$/, "") : text.slice(0, 46).replace(/\s+\S*$/, "") + "…";
  return "“" + short + "”";
}

function parts(entry) {
  return [entry.life, entry.inspires].filter(Boolean);
}

// answers that sound like someone is struggling are never repeated out loud
function canQuote(entry) {
  return parts(entry).length > 0 && !distress.test(parts(entry).join(" . "));
}

// looks through the saved answers for one that shares a word with this one
function findAnother(entry, earlier) {
  let mine = new Set(bigWords(parts(entry).join(" ")));
  let same = parts(entry).map((text) => text.toLowerCase());
  let others = earlier.filter((other) => canQuote(other) && !parts(other).some((text) => same.includes(text.toLowerCase())));
  for (let other of [...others].reverse()) {
    for (let text of parts(other)) {
      let word = bigWords(text).find((word) => mine.has(word));
      if (word) return { text: text, word: word };
    }
  }
  if (others.length === 0) return null;
  return { text: parts(others[(earlier.length * 7) % others.length])[0] };
}

// answers: how many this person has been given. landed: every butterfly that has reached them, oldest first.
function replyTo(answers, landed) {
  let last = landed[landed.length - 1];

  // nobody has answered since the page opened
  if (!last || !last.isNew || answers === 0) {
    let known = landed.filter((butterfly) => canQuote(butterfly.entry));
    if (known.length === 0) return "Hi. I'm resting here for a bit. What would you tell me?";
    return "Hi. Someone before you told me " + quote(parts(known[known.length - 1].entry)[0]) + ". What about you?";
  }

  let entry = last.entry;
  if (!canQuote(entry)) return "Thank you for telling me. You don't have to carry that by yourself. There's a number below, and a person who'll answer.";

  let said = quote(parts(entry)[0]);
  if (answers === sitter.toFill) return "I'm off to have breakfast with a friend. I'll tell them about " + said + ". See you around!";
  if (answers === 4) return said + "? That's interesting. Hang on, let me prop myself up.";
  if (answers === 5) return "Let me sit up for this. " + said + ". " + QUESTIONS[0];

  let another = findAnother(entry, landed.slice(0, -1).map((butterfly) => butterfly.entry));
  if (another && another.word) return "That's interesting. Someone else mentioned “" + another.word + "” too: " + quote(another.text) + ".";
  if (another && answers % 2 === 0) return "That's interesting. You said " + said + ", and someone before you said " + quote(another.text) + ".";
  return said + ". That's interesting. " + QUESTIONS[landed.length % QUESTIONS.length];
}
