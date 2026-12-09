// Under the leaf: research on how an answer like yours helps.
// When a butterfly settles on its flower, a bigleaf maple leaf (a B.C. tree) falls into the grass beside it.
// It's small, so you have to look closely to find it. Click it to read a piece of research about the kind
// of thing that person shared: people, nature, animals, making things, small pleasures, the future, or
// meaning. The kinds are the same as the person's themes in Replies.js (THEMES), in the same order.
// Each one says what was found, how far it can be trusted, how it helps, and where it's from.
"use strict";

const RESEARCH = [
  {
    // people
    them: "When someone wrote about the people they love, the person in the grass thought of their sister, and of being there for her.",
    survivors: "In interviews with 27 people who had survived a suicide attempt, 8 said that thinking of their family, and what their death would do to them, especially to young nieces and nephews they wanted to see grow up, held them back.",
    title: "People are a reason to stay",
    text: "A review of 148 studies followed more than 300,000 people for 7.5 years on average. People with stronger relationships were about 50% more likely to still be alive at the end.",
    limit: "It shows a link, not proof that friends cause a longer life, and most of the studies weren't about suicide.",
    help: "Feeling connected is one of the main things suicide prevention tries to protect. Thinking of the people you love, and telling someone, makes that connection a little stronger, for you and for whoever hears it.",
    source: "Holt-Lunstad, Smith & Layton (2010), Social relationships and mortality risk: a meta-analytic review. PLoS Medicine.",
  },
  {
    // nature
    them: "They work with plants, and they used to notice them. Someone naming a place outside turned their eyes from the ground to the lake.",
    title: "A walk outside quiets the loop",
    text: "38 city-dwellers each took a 90-minute walk, half through grassland and trees and half beside a busy road. After the nature walk, people went over their negative thoughts less, and a part of the brain linked to that kind of brooding was less active.",
    limit: "It's a small study of healthy adults after one walk. It doesn't show what happens to someone in a crisis.",
    help: "Going over the same painful thoughts again and again is part of what keeps people stuck. Remembering a place outside is a first step back to it.",
    source: "Bratman, Hamilton, Hahn, Daily & Gross (2015), Nature experience reduces rumination and subgenual prefrontal cortex activation. PNAS.",
  },
  {
    // animals
    them: "They thought of their sister’s dog, the one in the hats, waiting to see them.",
    survivors: "In interviews with 27 people who had survived a suicide attempt, having pets, and needing to care for them, also held people back.",
    title: "Being needed by an animal",
    text: "A review of 17 studies of people living with mental health problems found that pets helped them manage, especially in a crisis: they gave comfort, a break from symptoms, a daily routine, and the feeling of being needed.",
    limit: "Most of the studies were small, and some people also found pets a worry: the cost, or grief when a pet died.",
    help: "An animal doesn't ask you to explain yourself. It needs feeding tomorrow, and that small need can carry someone through a night.",
    source: "Brooks et al. (2018), The power of support from companion animals for people living with mental health problems: a systematic review and narrative synthesis. BMC Psychiatry.",
  },
  {
    // making things
    them: "They used to make things. Someone else’s making reminded them their hands still could.",
    title: "Making things is good for us",
    text: "The World Health Organization looked at over 3,000 studies of the arts and health. Making and enjoying music, art, writing, dance and stories was linked to preventing and helping with mental illness, and to coping with hard times.",
    limit: "The studies vary a lot in size and quality, and many look at a link rather than a cause.",
    help: "Making something gives your hands and attention somewhere to go, and gives you something to finish tomorrow. Even small, imperfect things count.",
    source: "Fancourt & Finn (2019), What is the evidence on the role of the arts in improving health and well-being? A scoping review. WHO Regional Office for Europe.",
  },
  {
    // small pleasures
    them: "They hadn’t been hungry in a while. Small, warm things are often the first to come back.",
    title: "Small good things, on purpose",
    text: "Behavioural activation is a treatment where people plan small, rewarding things into their days. A review of 26 trials, with 1,524 people, found it helped depression more than comparison conditions, and about as well as cognitive behavioural therapy.",
    limit: "It's about depression, not suicide on its own, and it's a planned treatment, not just a good breakfast.",
    help: "Warm soup, coffee with someone, baking: they aren't small to someone who's empty. Doing them on purpose is one of the ways people climb back.",
    source: "Ekers et al. (2014), Behavioural activation for depression; an update of meta-analysis of effectiveness and sub group analysis. PLoS ONE.",
  },
  {
    // the future
    them: "They hadn’t thought past this week in a long time. Someone else’s tomorrow made room to picture one of their own.",
    title: "Naming reasons to live",
    text: "Researchers asked people what kept them from ending their lives. People who had never been suicidal named more reasons for living than people who had been, and beliefs about being able to cope and having a future made the biggest difference.",
    limit: "It compares people at one time. Having reasons doesn't, on its own, mean someone is safe.",
    help: "Hope is something you can practise naming. A plan for tomorrow, even a small one, is a reason that points forward.",
    source: "Linehan, Goodstein, Nielsen & Chiles (1983), Reasons for staying alive when you are thinking of killing yourself: the Reasons for Living Inventory. Journal of Consulting and Clinical Psychology.",
  },
  {
    // meaning
    them: "It helped them to think they weren’t the only thing holding everything up.",
    title: "Something bigger, and people to share it",
    text: "A study followed 89,708 nurses in the United States from 1996 to 2010. Women who went to religious services once a week or more were about five times less likely to die by suicide than women who never went.",
    limit: "It shows a link, in mostly white, Christian women. It may be the community that helps as much as the belief.",
    help: "Meaning and belonging, something bigger than yourself and people who share it, protect people. It doesn't have to be religion.",
    source: "VanderWeele, Li, Tsai & Kawachi (2016), Association between religious service attendance and lower suicide rates among US women. JAMA Psychiatry.",
  },
];

// for any other answer: what a few kind words from someone can do
const RESEARCH_PLAIN = {
  them: "It was something they didn’t expect, and that was enough to make them look up.",
  title: "A few words from someone",
  text: "843 people had been in hospital for depression or thoughts of suicide and didn't go on with treatment. Some of them were sent short, caring letters, at least four times a year, for five years. In the first two years, fewer of the people who got letters died by suicide.",
  limit: "It's one study, and the difference faded in later years. Other studies of caring contacts have found mixed results.",
  help: "Your answer is a short message from a stranger, a bit like those letters. It doesn't have to be wise to matter: it says someone is thinking of them.",
  source: "Motto & Bostrom (2001), A randomized controlled trial of postcrisis suicide prevention. Psychiatric Services.",
};

// on every leaf: what any answer does, from people who survived a suicide attempt (Heesen et al., 2024)
const HEARD =
  "And any answer helps a little. People who had survived a suicide attempt described a narrowed, dazed state, and said it was sometimes broken by something from outside, like a friend calling or people arriving unexpectedly. They also spoke of the value of someone who listens, which eased their loneliness. A butterfly arriving with your words is that kind of interruption.";
const HEARD_SOURCE =
  "Heesen et al. (2024), The forever decision: a qualitative study among survivors of a suicide attempt. eClinicalMedicine, 69, 102449.";

// the research for one answer: the first of the person's themes it matches (Replies.js)
function researchFor(entry) {
  let text = [entry.inspires, entry.life].filter(Boolean).join(" ");
  let i = THEMES.indexOf(themeOf(text));
  return i >= 0 && RESEARCH[i] ? RESEARCH[i] : RESEARCH_PLAIN;
}

// ---------------------------------------------------------------------------
// The leaves
// ---------------------------------------------------------------------------
const LEAF_FALL = 170; // frames to fall

// where its leaf lies: in the grass beside the butterfly's flower, always the same for that butterfly
function leafRest(butterfly) {
  let { x, y } = butterfly.flower();
  let side = butterfly.number % 2 ? 1 : -1;
  return { x: x + side * (16 + (butterfly.number % 7) * 2), y: y + 30 + (butterfly.number % 5), turn: ((butterfly.number * 1.7) % TWO_PI) };
}

// where it is now: still falling, or lying in the grass
function leafNow(butterfly) {
  let rest = leafRest(butterfly);
  let t = calm ? 1 : constrain((frameCount - butterfly.homeAt) / LEAF_FALL, 0, 1);
  if (t >= 1) return { ...rest, down: true };
  let drop = 1 - (1 - t) * (1 - t); // slows as it reaches the ground
  return {
    x: rest.x + sin(t * 9 + butterfly.number) * 22 * (1 - t),
    y: rest.y - 170 * (1 - drop),
    turn: rest.turn + sin(t * 7) * 1.2 * (1 - t),
    down: false,
  };
}

// a bigleaf maple leaf: five lobes, in the yellow and orange it turns in the fall
const LEAF_LOBES = [
  [0, -1, 1],
  [0.95, -0.42, 0.78],
  [0.62, 0.62, 0.5],
  [-0.62, 0.62, 0.5],
  [-0.95, -0.42, 0.78],
];

function showLeaf(butterfly, lit) {
  let { x, y, turn, down } = leafNow(butterfly);
  // its key word, written in the grass beside it: faint, and darker when you're near
  let word = down ? keyWord(butterfly.entry) : "";
  if (word) {
    push();
    noStroke();
    fill(16, 16, 20, lit ? 255 : 120);
    textFont("Covered By Your Grace");
    textSize(lit ? 19 : 14);
    textAlign(x > width / 2 ? RIGHT : LEFT, CENTER);
    text(word, x + (x > width / 2 ? -14 : 14), y + 2);
    pop();
  }
  let s = leafSize(); // big enough to find, in its butterfly's colours, so you can tell whose it is
  push();
  translate(x, y);
  rotate(turn);
  if (lit) {
    noStroke();
    fill(255, 244, 200, 110);
    circle(0, 0, s * 4.2);
  }
  // the outline: a point at each lobe, a notch between
  let points = [];
  for (let i = 0; i < LEAF_LOBES.length; i++) {
    let [lx, ly, long] = LEAF_LOBES[i];
    let [nx, ny] = LEAF_LOBES[(i + 1) % LEAF_LOBES.length];
    let a = atan2(ly, lx);
    points.push([cos(a - 0.22) * s * long * 0.7, sin(a - 0.22) * s * long * 0.7]);
    points.push([lx * s * long * 1.25, ly * s * long * 1.25]);
    points.push([cos(a + 0.22) * s * long * 0.7, sin(a + 0.22) * s * long * 0.7]);
    if (i === 2) points.push([0, s * 0.5]); // where the stem joins
    else points.push([((lx + nx) / 2) * s * 0.42, ((ly + ny) / 2) * s * 0.42]);
  }
  let colour = butterfly.colours?.upper || [236, 150, 60];
  let deep = colour.map((part) => part * 0.55);
  noStroke();
  fill(30, 40, 24, 40);
  beginShape(); // its shadow on the grass
  for (let [px, py] of points) vertex(px + 2, py + 3);
  endShape(CLOSE);
  fill(...colour);
  stroke(...deep, 255);
  strokeWeight(1.6);
  strokeJoin(ROUND);
  beginShape();
  for (let [px, py] of points) vertex(px, py);
  endShape(CLOSE);
  // one half a little in shade, so it lies curled, not flat
  noStroke();
  fill(...deep, 70);
  beginShape();
  vertex(0, s * 0.5);
  for (let [px, py] of points) if (px > 0) vertex(px, py);
  endShape(CLOSE);
  // veins and stem, in its own darker colour
  stroke(...deep);
  strokeWeight(1.1);
  for (let [lx, ly, long] of LEAF_LOBES) line(0, s * 0.2, lx * s * long, ly * s * long);
  strokeWeight(1.8);
  line(0, s * 0.5, s * 0.15, s * 1.3);
  pop();
}

function leafSize() {
  return constrain(height / 46, 13, 20);
}

// the leaf at this point, if there is one close enough to click
function leafAt(px, py) {
  let found = null;
  for (let butterfly of butterflies) {
    if (butterfly.doing !== "home") continue;
    let { x, y } = leafNow(butterfly);
    if (dist(px, py, x, y) < leafSize() * 1.4 &&(!found || dist(px, py, x, y) < dist(px, py, ...found.at))) found = { butterfly, at: [x, y] };
  }
  return found?.butterfly ?? null;
}

// the word an answer is about: the word that matched one of the person's themes, or its biggest word.
// Nothing for an answer that sounds like someone is struggling (canQuote, Replies.js).
function keyWord(entry) {
  if (!canQuote(entry)) return "";
  let text = parts(entry).join(" ");
  let theme = themeOf(text);
  if (theme) return text.match(theme.words)[0].toLowerCase();
  return bigWords(text)[0] || text.split(/\s+/)[0].toLowerCase().slice(0, 16);
}

// shows the research for this butterfly's answer, under the point (x, y): a cloud (Woods.js)
// one of the reasons a cloud holds (Woods.js, CLOUD_REASONS), on the same card as the research
function openReason(reason, x, y) {
  let card = document.getElementById("leaf");
  card.hidden = false;
  card.classList.add("reason"); // (the research's own headings are hidden: final2.css)
  document.getElementById("leaf-help-head").textContent = "What can help";
  document.getElementById("leaf-said").textContent = "Why someone might come to feel this way";
  document.getElementById("leaf-title").textContent = reason.title;
  document.getElementById("leaf-text").textContent = reason.text;
  document.getElementById("leaf-help").textContent = "It can change: the pain, the narrowing and the exhaustion can all ease with support, even when that's hard to believe from inside them. If this sounds like you or someone you know, in Canada you can call or text 9-8-8, any time.";
  for (let part of ["limit", "them", "heard"]) document.getElementById("leaf-" + part).textContent = "";
  document.getElementById("leaf-survivors").hidden = true;
  document.getElementById("leaf-source").textContent = "Ideas from: Shneidman (1993), on psychache; Beck et al. (1985), on hopelessness; Joiner (2005), on perceived burdensomeness and belonging.";
  card.style.left = constrain(x - card.offsetWidth / 2, 0, max(0, width - card.offsetWidth)) + "px";
  card.style.top = constrain(y, 0, max(0, height - card.offsetHeight)) + "px";
  window.Music?.cue("land", 40);
}

function openResearch(butterfly, x = 0, y = 0) {
  let card = document.getElementById("leaf");
  card.hidden = !butterfly;
  if (!butterfly) return;
  card.classList.remove("reason");
  document.getElementById("leaf-help-head").textContent = "How this helps people";
  let found = researchFor(butterfly.entry);
  let said = butterfly.entry.inspires || butterfly.entry.life || "";
  document.getElementById("leaf-said").textContent = said ? "Someone shared: “" + said + "”" : "";
  for (let part of ["title", "text", "help", "limit", "them"]) document.getElementById("leaf-" + part).textContent = found[part];
  document.getElementById("leaf-survivors").textContent = found.survivors || "";
  document.getElementById("leaf-survivors").hidden = !found.survivors;
  document.getElementById("leaf-heard").textContent = HEARD;
  document.getElementById("leaf-source").textContent = "Sources: " + found.source + " " + HEARD_SOURCE;
  card.style.left = constrain(x - card.offsetWidth / 2, 0, max(0, width - card.offsetWidth)) + "px";
  card.style.top = constrain(y, 0, max(0, height - card.offsetHeight)) + "px";
  window.Music?.cue("land", 40);
}
