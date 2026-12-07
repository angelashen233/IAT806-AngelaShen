// What the person on the bench says.
// They don't say how they feel. They're curious: they repeat a bit of what you wrote, and connect it with
// something an earlier visitor left in the meadow. There's no AI: it looks for a word two answers share.

const SMALL_WORDS = new Set(
  "about after again also always because been before being could does doing don't down each even every everything feel from gets give going good have having help here into i'm it's just keep kind know life like live lives living long look love made make makes many more most much myself never only other over people person really reason reasons same seeing some someone something still such than that that's their them then there these they thing things think this those through time very want wants what when where which while will with without would year years your choose inspires inspire inspired".split(" "),
);

// They don't ask anything: the page has one question, and this isn't another.
// {said} is what you wrote, {other} is what someone before you wrote, {word} is a word you both used.
// Each kind of reply has lines for when they're lying down (low), sitting up (mid) and nearly full (high).

// when nothing you wrote matches a theme
const PLAIN = {
  low: ["{said}. Mm. I'm still listening.", "{said}. I'll hold on to that for a bit.", "Oh. {said}. That's a nice thing to carry around.", "{said}. I didn't expect that."],
  mid: ["{said}. I'd like to hear more about that.", "{said}. Huh. I hadn't thought of that one.", "{said}. There's a story in that, I can tell.", "{said}. I used to feel a bit like that."],
  high: ["{said}! I think I'd like that too.", "{said}. That one made me smile. Really.", "{said}. I'm going to try that this week.", "{said}. Thank you. I'm keeping that one."],
};

// when what you wrote is about something they know (the same person as in Diary.js: Sam, who has a sister
// with a dog, and works at a plant nursery)
const THEMES = [
  {
    words: /\b(famil\w*|friends?|mom|mum|mother|dad|father|sisters?|brothers?|kids?|child\w*|sons?|daughters?|grand\w*|partner|wife|husband|people|cousins?|aunts?|uncles?|baby|babies)\b/i,
    low: ["{said}. People. I forget about them when I'm this tired.", "{said}. I've been keeping to myself. Maybe I shouldn't."],
    mid: ["{said}. My sister would say something like that.", "{said}. Funny how one person can change a whole day."],
    high: ["{said}. I think I'll call my sister after this.", "{said}. I'm meeting a friend later, you know."],
  },
  {
    words: /\b(nature|trees?|forests?|oceans?|seas?|beach\w*|mountains?|lakes?|rivers?|sun\w*|rain\w*|snow|sky|stars?|moon|gardens?|flowers?|plants?|walk\w*|hik\w*|outside|outdoors|birds?|seasons?|spring|autumn|fall)\b/i,
    low: ["{said}. Like this view, maybe.", "{said}. I can see a bit of that from here."],
    mid: ["{said}. I work with plants. I used to notice them more.", "{said}. The lake looks different when you say that."],
    high: ["{said}. I want to walk by the water after this.", "{said}. I'm going to go outside more. Not only to this bench."],
  },
  {
    words: /\b(dogs?|cats?|pets?|puppy|puppies|kittens?|horses?|animals?)\b/i,
    low: ["{said}. My sister's dog would agree.", "{said}. Animals don't ask how you are. They just stay."],
    mid: ["{said}. My sister's dog wears hats. She sends me pictures.", "{said}. I could do with a dog leaning on me right now."],
    high: ["{said}. I should go and see that dog in its hat.", "{said}. Okay, I'm smiling. You win."],
  },
  {
    words: /\b(music|songs?|sing\w*|guitar|piano|danc\w*|art|paint\w*|draw\w*|writ\w*|books?|read\w*|poem\w*|poetry|creat\w*|mak\w*|build\w*|knit\w*|craft\w*|photo\w*|films?|movies?)\b/i,
    low: ["{said}. I used to make things.", "{said}. I can almost hear it from here."],
    mid: ["{said}. Maybe I'll try that again. Slowly.", "{said}. That's a good thing to have in your hands."],
    high: ["{said}. I want to make something today. Even something small.", "{said}. I'd forgotten I liked that. Thank you."],
  },
  {
    words: /\b(food|coffee|tea|cook\w*|bak\w*|breakfast|lunch|dinner|eat\w*|chocolate|cake|bread|pizza|soup)\b/i,
    low: ["{said}. I haven't been hungry in a while.", "{said}. That sounds warm."],
    mid: ["{said}. Okay, now I'm a little hungry.", "{said}. Someone made me soup once when I was sad. I still think about it."],
    high: ["{said}. Breakfast. That settles it.", "{said}. I'm going to eat something good today."],
  },
  {
    words: /\b(tomorrow|future|hope\w*|dreams?|goals?|travel\w*|trips?|someday|plans?|grow\w*|learn\w*|school|change)\b/i,
    low: ["{said}. Tomorrow feels far away right now. But okay.", "{said}. I'll try to picture it."],
    mid: ["{said}. I'd like to see that.", "{said}. I hadn't thought past this week in a long time."],
    high: ["{said}. I want to be around for that.", "{said}. Let's both see how it turns out."],
  },
  {
    words: /\b(god|faith|pray\w*|church|mosque|temple|spirit\w*|grace|meaning|purpose|believ\w*)\b/i,
    low: ["{said}. Something bigger than this bench. Hm.", "{said}. I'll sit with that."],
    mid: ["{said}. My grandmother used to say something like that.", "{said}. It helps to think you're not the only thing holding everything up."],
    high: ["{said}. I think I needed to hear that today.", "{said}. Thank you for sharing something that close."],
  },
];

// when someone before you used the same word
const SAME_WORD = [
  "{said}. Someone else mentioned “{word}” too: {other}.",
  "You said {said}. Someone before you said {other}. You both wrote “{word}”.",
  "{said}… and someone else said {other}. “{word}” keeps coming up.",
];
// when it puts your words next to someone else's
const SIDE_BY_SIDE = [
  "You said {said}, and someone before you said {other}. I like them side by side.",
  "{said}. Someone else told me {other}. You'd get along.",
];
// the moments when they move
const PROP = ["{said}. Hang on, let me prop myself up.", "{said}. Wait, I want to see you properly. Let me prop myself up."];
const SIT = ["Let me sit up for this. {said}.", "I'm sitting up. Tell me again: {said}."];
const LEAVE = [
  "I'm off to have breakfast with a friend. I'll tell them about {said}. See you around!",
  "I'm actually hungry. I'm going for breakfast with a friend, and I'll tell them {said}. Thank you.",
];
// when you come back and nobody has answered yet: a different earlier answer each visit
const HELLO = ["Hi. Someone before you told me {said}. I keep thinking about it.", "Hi. I'm resting. Somebody left {said} in the meadow.", "Oh, hello. Someone told me {said} earlier."];
const visit = Math.floor(Math.random() * 1000); // chosen once, when the page opens

// A number from some text that's always the same for the same text. It chooses between lines, so a
// reply stays the same while it's on the screen (this runs every frame) but differs from answer to answer.
function seedOf(text) {
  let h = 7;
  for (let c of String(text)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
}

function fillIn(line, said, other = "", word = "") {
  return line.replace("{said}", said).replace("{other}", other).replace("{word}", word);
}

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
    if (known.length === 0) return "Hi. I'm resting here for a bit. I'm listening.";
    let earlier = known[visit % known.length].entry;
    return fillIn(HELLO[visit % HELLO.length], quote(parts(earlier)[0]));
  }

  let entry = last.entry;
  if (!canQuote(entry)) return "Thank you for telling me. You don't have to carry that by yourself. There's a number below, and a person who'll answer.";

  let said = quote(parts(entry)[0]);
  let seed = seedOf(entry.id + parts(entry).join());
  let choose = (lines) => lines[seed % lines.length];
  if (answers === sitter.toFill) return fillIn(choose(LEAVE), said);
  if (answers === 4) return fillIn(choose(PROP), said);
  if (answers === 5) return fillIn(choose(SIT), said);

  // how they're feeling: lying down, sitting up, or nearly ready to go
  let mood = answers <= 3 ? "low" : answers <= 8 ? "mid" : "high";
  let theme = THEMES.find((theme) => theme.words.test(parts(entry).join(" ")));
  let another = findAnother(entry, landed.slice(0, -1).map((butterfly) => butterfly.entry));

  // a word in common with someone earlier, but not every time: sometimes they answer you on your own
  if (another && another.word && (seed % 3 !== 0 || !theme)) return fillIn(choose(SAME_WORD), said, quote(another.text), another.word);
  if (theme) return fillIn(choose(theme[mood]), said);
  if (another && seed % 2 === 0) return fillIn(choose(SIDE_BY_SIDE), said, quote(another.text));
  return fillIn(choose(PLAIN[mood]), said);
}
