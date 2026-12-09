// A second journal, hidden in the far left corner of the meadow under a Violet's Pride rose bush: you only
// find it by looking left, and it's locked with a birthday. It's much heavier than their diary. Its writer
// is tired and in pain and writes about not wanting to live, so it opens with a note first, and you choose
// whether to read it.
// Following the 9-8-8 media guidance there's nothing about how, and help is on the first and last pages.
// The words are kept exactly as they were written (Journal.txt), mistakes and all: the typing breaks
// down where the writer does.

const JOURNAL = [
  // the poem from the beginning (Intro.js) is its first page: what they feel, then what they ask
  ["The first page", FEELING.join("\n") + "\n\n" + ASKING.join("\n")],
  ["Day 1", "I have this problem\nI can't say I have problems\nMy mom would get mad at me for it\nthere is supposed to be nothing wrong with me\nwhen I was first born, she bore me a perfect body\nnothing should be wrong\nbesides how I try to destroy my self"],
  ["Day 2", "I can't be what she wants me to be\nshe just wants me to be better\nhealther, live a good life\nbut it's so hard to meet what she wants\nit's the details\nthe small mistakes\nI can't meet them\nand she gets mad\nshe is sick\nshe is not meant to be mad\nand I contribute to her being mad\nand that is bad\nI don't know how to fix this problem\nthis is problem me or from me or with me or becuasue of me"],
  ["Day 3", "I am tired."],
  ["Day 4", "I am tired."],
  ["Day 5", "I am tired."],
  ["Day 6", "Help me."],
  ["Day 7", "I don't know."],
  ["Day 8", "I don't know"],
  ["Day 9", "I don't know"],
  ["Day 10", "It hurts\n\nit hurt\nit hurt\nwhy is it like this\nI am tired\niam tired ti am tired ai a tiredai an tire di amd tired ai a mtired\n\nI am tired."],
  ["Day 11", "I know people will be sad if I am dead\nbut I own my mom my life\nand I seem to hurt her\nI can help myself or stop this\ncan I please di*\n\ncan I please do that\n\npleas e\nplease please plase plase I just\nI just am tried. help me .\nplease please plase please plase plae plase"],
  ["Day 12", "a lot of pepole in the world suffers\nit's selfish to suffer like this\nover small things\nshe said she wanted me to have a hpappy life\nbut I am so sorry\nI don't think I can\nI don't know how\nI am trying\ntrying so hard\nso hard\nso hard\nit's not that hard\nbut your make me feel like there is nothing\nnothing\njust nothing\nI can do\nthat will fix this\nI know I know\nit's just the small things\nwhy can't you EVER remember\never get better.\n\nI don't know mom\n\nI don't know\ni don't know\n\nI odnt dknow I kdnoweiod I donot know I wknoweohw I dokntl know\n\nplease I am sorry"],
  ["Day 13", "Can I leave\nI want to rest\nclose my eyes m yhead hurts\nhelp me\n\nplease."],
  ["Day 14", "I know friends will be sad if I di*\n\nmaybe for a while\n\nit's selfish thinking\n\nstupid thinking\nbut I don't know\nwhat to do\nI can leave\nbut I won't live with the guilt\nshe wants me to be with her\nbut I my heart hurts\nit hurts\nI am tired.\ntired.\ntired\ntried\ntired\ntried\ntired\ntired\ntireditrtierd\ntiredaitireid\nireid\nitres\nitires\ntiredtiss\nsorry\nI am really sorry."],
];

// after the last day: what the journal is asking for, and what anyone reading it can do
const JOURNAL_AFTER = [
  "The journal ends there.",
  "Almost every page asks for help, even the ones that only say \"I am tired\" or \"I don't know\". Hurting isn't selfish, and nobody has to earn rest by being perfect.",
  "If someone you know sounds like this, you can ask them, plainly, whether they're thinking about suicide. Asking doesn't put the idea in their head (Dazzi et al., 2014). Then listen, and stay with them while they reach out.",
  "If it sounds like you: you don't have to carry it alone. In Canada, call or text 9-8-8, any time. If you're in danger right now, call 9-1-1.",
];

// A second notebook, under a stand of dead and dying trees far to the right. Its pages are the four reasons
// in the clouds (Woods.js), each in the kind of words people in that place often use, and then what people
// who lived through it say came after. They are NOT any real person's words: no one who died is quoted or
// imagined here. Nothing is said about how, and every page turns towards help (9-8-8 media guidance).
const REASONS_BOOK = [
  [
    "Tunnel vision (\"psychache\")",
    "Everything is narrow today.\nThere's the pain, and there's nothing else.\nI can't think about tomorrow, only about making it stop.\nPeople say there are other ways. I can't see them from here.",
    "Shneidman (1993) called this psychache: pain so loud that the mind narrows to one way out. The narrowing is part of the pain, not the truth about your life. Many people who came through a crisis say the walls moved back within hours or days, and that what helped was getting through the next one with someone beside them.",
  ],
  [
    "Feeling trapped, hopeless",
    "I've tried. I keep trying.\nIt's a room without a door.\nIt won't get better. It never gets better.\nI'm so tired of hoping.",
    "Hopelessness predicts suicide more closely than sadness does (Beck et al., 1985). But it's a feeling about the future, not a fact about it. People who got out of the room often say it was something small and near: the next hour, one phone call, one person who stayed.",
  ],
  [
    "A burden, and alone",
    "They'd be better off.\nAll I do is cost people things: time, money, worry.\nNobody would really notice.\nI don't want to bother anyone with this.",
    "Feeling like a burden and feeling you don't belong are two of the strongest pulls towards suicide (Joiner, 2005), and they are almost always wrong. The people around someone who dies are not relieved; they are shattered. One message, even \"I'm not okay\", starts to prove the feeling wrong.",
  ],
  [
    "Worn through",
    "I've been tired for years.\nNot sleepy. Worn through.\nI can't remember what okay felt like.\nI don't think anyone can fix a person this tired.",
    "Depression, other mental illness, pain and years of exhaustion make every one of these pages heavier, and they can be treated. Most people who survive a suicidal crisis or self-harm do not go on to die by suicide (Owens et al., 2002). Tired isn't the same as finished.",
  ],
];

const REASONS_BOOK_AFTER = [
  "The notebook ends there.",
  "A few dying trees aren't the whole forest. Every page in here is something people have lived through, and many say the worst of it passed sooner than they believed it could.",
  "If someone you know sounds like one of these pages, you can ask them plainly whether they're thinking about suicide. Asking doesn't put the idea there (Dazzi et al., 2014). Then listen, and stay with them while they reach out.",
  "If it sounds like you: you don't have to carry it alone. In Canada, call or text 9-8-8, any time. If you're in danger right now, call 9-1-1.",
];

// what the gate says, for each book (the rose's words are the ones in index.html)
const JOURNAL_GATES = {
  rose: [
    "The lock clicks open.",
    "It's heavy. The person who wrote it is in pain, and writes about not wanting to live. There's nothing about how. If you're not up for it right now, that's okay: it will still be here.",
  ],
  snags: [
    "Under the dead trees, someone left a notebook. Its pages are reasons.",
    "Each page is one of the reasons people come to feel they can't go on, in the kind of words people in that place often use, and then what people who lived through it say came after. These aren't any one real person's words, and there's nothing about how. If you're not up for it right now, that's okay: it will still be here.",
  ],
};

let journalBook = "rose"; // which book is open: "rose" (the person in the grass's own) or "snags"
let journalPage = 0;
let journalUnlocked = false; // once the lock is open, it stays open for this visit

function journalPages() {
  return journalBook === "snags" ? REASONS_BOOK : JOURNAL;
}

// The lock: a birthday, chosen on a calendar: December 26, 2002.
const JOURNAL_BIRTHDAY = { year: 2002, month: 12, day: 26 };

// The rose bush: in the near meadow, off to the left, so it's only in sight once you've looked left (two
// presses of ◀, or A, or a drag).
function journalRose() {
  let s = sitter.size() * 1.25;
  return { x: -panX() * 0.42, y: height * 0.93, s };
}

function journalRoseAt(px, py) {
  let { x, y, s } = journalRose();
  return abs(px - x) < 62 * s && py > y - 92 * s && py < y + 14 * s;
}

// A Violet's Pride rose (a floribunda from Weeks Roses): a rounded bush of glossy, dark green leaves with
// clusters of ruffled, lavender-violet flowers. It's grown once, from a seed, so it's the same every frame.
let roseBush = null;
function growRoseBush() {
  let rnd = makeRandom(1226);
  let r = (a, b) => a + rnd() * (b - a);
  let canes = [];
  for (let i = 0; i < 9; i++) {
    let a = lerp(-2.5, -0.64, i / 8) + r(-0.08, 0.08);
    let long = r(52, 80);
    canes.push([cos(a) * long * 0.95, sin(a) * long]);
  }
  // leaves fill a low dome, the ones at the back first
  let leaves = [];
  for (let i = 0; i < 70; i++) {
    let a = r(PI, TWO_PI);
    let d = sqrt(r(0.05, 1));
    leaves.push({ x: cos(a) * 58 * d, y: sin(a) * 66 * d - 8, turn: r(0, TWO_PI), size: r(7, 11), shade: r(-14, 14) });
  }
  leaves.sort((a, b) => a.y - b.y);
  // the flowers come in sprays of two or three, mostly round the top and the edges
  let flowers = [];
  for (let spray of [[-36, -50], [-4, -74], [30, -60], [50, -30], [-54, -24], [10, -40]]) {
    let many = floor(r(2, 4));
    for (let k = 0; k < many; k++) flowers.push({ x: spray[0] + r(-12, 12), y: spray[1] + r(-10, 8), size: r(8, 12.5), turn: r(0, TWO_PI), open: r(0.6, 1) });
  }
  return { canes, leaves, flowers };
}

// one ruffled flower: rings of petals, darker violet outside, paler towards the middle
function showRose(f, sway) {
  push();
  translate(f.x + sway, f.y);
  rotate(f.turn);
  let rings = [
    [1, 9, [126, 82, 172]],
    [0.72, 7, [156, 112, 198]],
    [0.46, 5, [186, 150, 220]],
  ];
  strokeWeight(1.1);
  for (let [k, [reach, petals, colour]] of rings.entries()) {
    fill(...colour);
    let size = f.size * reach * (k ? f.open : 1);
    beginShape();
    for (let i = 0; i <= petals * 6; i++) {
      let a = (i / (petals * 6)) * TWO_PI + k * 0.5;
      let ruffle = 1 - 0.18 * abs(sin(((i % 6) / 6) * PI)) + 0.06 * sin(i * 2.7); // each petal a scalloped lobe
      vertex(cos(a) * size * ruffle, sin(a) * size * ruffle * 0.86);
    }
    endShape(CLOSE);
  }
  noFill();
  beginShape();
  for (let a = 0; a < TWO_PI * 1.6; a += 0.4) vertex(cos(a) * (0.6 + a * 0.45), sin(a) * (0.6 + a * 0.45) * 0.86);
  endShape();
  pop();
}

// the bush, and under it the corner of a small dark notebook, half in the grass
function showJournalRose(lit) {
  let { x, y, s } = journalRose();
  let [sx] = toScreen(x, y);
  if (sx < -90 * s || sx > width + 90 * s) return; // out of sight
  roseBush ??= growRoseBush();
  let sway = calm ? 0 : sin(frameCount * 0.03) * wind(x) * 2;
  push();
  translate(x, y);
  scale(s);
  strokeJoin(ROUND);
  strokeCap(ROUND);
  // a soft violet glow that comes and goes, so it can be found; brighter when the mouse is on it
  noStroke();
  fill(225, 205, 250, lit ? 150 : calm ? 60 : 45 + 35 * sin(frameCount * 0.04));
  ellipse(0, -38, 150, 112);
  stroke(...INK_RGB);
  // the canes, from one crown at the ground
  noFill();
  strokeWeight(2.2);
  for (let [cx, cy] of roseBush.canes) line(0, 0, cx * 0.9 + sway * 0.5, cy * 0.9);
  // the leaves: pointed ovals, glossy dark green, each with its middle vein
  strokeWeight(1.2);
  for (let leaf of roseBush.leaves) {
    push();
    translate(leaf.x + sway * (-leaf.y / 70), leaf.y);
    rotate(leaf.turn);
    fill(46 + leaf.shade * 0.4, 96 + leaf.shade, 60 + leaf.shade * 0.5);
    let n = leaf.size;
    beginShape();
    for (let i = 0; i <= 12; i++) {
      let t = (i / 12) * TWO_PI;
      vertex(cos(t) * n, sin(t) * n * 0.48 * (cos(t) > 0 ? 1 - cos(t) * 0.35 : 1)); // pointed at the tip
    }
    endShape(CLOSE);
    line(-n * 0.8, 0, n * 0.85, 0);
    pop();
  }
  // a shine on a few of them
  stroke(255, 255, 255, 140);
  strokeWeight(1.4);
  for (let leaf of roseBush.leaves.filter((_, i) => i % 7 === 3)) line(leaf.x - 3, leaf.y - 2, leaf.x + 2, leaf.y - 3.5);
  stroke(...INK_RGB);
  for (let f of roseBush.flowers) showRose(f, sway * (-f.y / 70));
  // the notebook, peeking out at the front, at an angle
  strokeWeight(2);
  fill(58, 52, 70);
  quad(8, -6, 44, -13, 49, 3, 12, 9);
  fill(246, 242, 232);
  quad(12, 9, 49, 3, 49, 6, 12.5, 12);
  pop();
}

// --- the dead and dying trees, far to the right ---------------------------
// Lodgepole pines killed by the mountain pine beetle, as BC has whole hillsides of: one still red with dead
// needles, two already grey snags with their bark gone and their tops snapped off. They're in the near
// meadow to the right, as far as the rose is to the left, and the notebook leans on the middle one.
function snagStand() {
  let s = sitter.size() * 1.25;
  return { x: width + panX() * 0.42, y: height * 0.93, s };
}

// the notebook, or the bottom of the trunks
function snagBookAt(px, py) {
  let { x, y, s } = snagStand();
  return abs(px - x) < 80 * s && py > y - 170 * s && py < y + 16 * s;
}

let snags = null;
function growSnags() {
  let rnd = makeRandom(988);
  let r = (a, b) => a + rnd() * (b - a);
  return [
    [-62, 0.95, "grey"],
    [70, 0.72, "grey"],
    [6, 1.3, "red"], // the dying one, at the front
  ].map(([dx, tall, kind]) => {
    let high = 330 * tall;
    let stubs = [];
    for (let i = 0; i < 11; i++) {
      let t = r(0.3, 0.94);
      stubs.push({ t, side: i % 2 ? 1 : -1, long: r(24, 62) * (1.2 - t * 0.6), droop: r(0.15, 0.6), fork: r(0.4, 0.7) });
    }
    let streaks = [];
    for (let i = 0; i < 8; i++) streaks.push({ x: r(-0.7, 0.7), t0: r(0, 0.5), t1: r(0.35, 0.95) });
    return { dx, high, lean: r(-0.05, 0.05), wide: r(13, 17), stubs, streaks, kind, top: [r(-1, 1), r(0.4, 1), r(-1, 1), r(0.3, 1)] };
  });
}

function showSnag(t) {
  let { dx, high, lean, wide, kind } = t;
  let at = (k) => [dx + lean * high * k, -high * k]; // the middle of the trunk, k of the way up
  let half = (k) => wide * (1 - k * 0.6);
  let dead = kind === "grey";
  // the trunk: a flared foot, tapering up to a jagged break (the dying one keeps its pointed top)
  let [tx, ty] = at(1);
  fill(...(dead ? [176, 172, 164] : [118, 92, 72]));
  strokeWeight(2);
  beginShape();
  vertex(dx - wide * 1.6, 0);
  for (let k = 0.04; k <= 1; k += 0.08) vertex(at(k)[0] - half(k), at(k)[1]);
  if (dead) {
    let w = half(1);
    vertex(tx - w * 0.6, ty - t.top[1] * 18);
    vertex(tx + t.top[0] * w * 0.3, ty + 6);
    vertex(tx + w * 0.4, ty - t.top[3] * 30);
    vertex(tx + w * 0.8, ty + 4);
  } else vertex(tx, ty - 26);
  for (let k = 1; k >= 0.04; k -= 0.08) vertex(at(k)[0] + half(k), at(k)[1]);
  vertex(dx + wide * 1.6, 0);
  endShape(CLOSE);
  // shade down the right side, and the weathered grain (or the bark's cracks)
  noStroke();
  fill(...(dead ? [120, 118, 116, 90] : [60, 44, 36, 80]));
  beginShape();
  for (let k = 0.02; k <= 0.96; k += 0.08) vertex(at(k)[0] + half(k) * 0.25, at(k)[1]);
  for (let k = 0.96; k >= 0.02; k -= 0.08) vertex(at(k)[0] + half(k), at(k)[1]);
  endShape(CLOSE);
  stroke(...(dead ? [110, 106, 100] : [64, 46, 36]));
  strokeWeight(1);
  for (let g of t.streaks) {
    let [ax, ay] = at(g.t0);
    let [bx, by] = at(g.t1);
    line(ax + g.x * half(g.t0), ay, bx + g.x * half(g.t1) * 0.9, by);
  }
  // the branches, out from the trunk's edge: dry stubs, drooping, some with a twig off them
  stroke(...INK_RGB);
  strokeWeight(2.4);
  noFill();
  for (let b of t.stubs) {
    let [x, y] = at(b.t);
    let x0 = x + b.side * half(b.t) * 0.8;
    let ex = x0 + b.side * b.long;
    let ey = y + b.long * b.droop;
    line(x0, y, ex, ey);
    let fx = lerp(x0, ex, b.fork);
    let fy = lerp(y, ey, b.fork);
    strokeWeight(1.1);
    line(fx, fy, fx + b.side * b.long * 0.3, fy - b.long * 0.22);
    strokeWeight(2.4);
    // the dying one still holds its needles, rust-red, in thin clumps
    if (!dead) {
      push();
      noStroke();
      fill(178, 86, 44, 200);
      ellipse(lerp(x0, ex, 0.7), lerp(y, ey, 0.7) - 2, b.long * 0.8, b.long * 0.34);
      fill(150, 66, 34, 190);
      ellipse(ex, ey - 1, b.long * 0.5, b.long * 0.24);
      pop();
    }
  }
  // the beetles' little holes, and a woodpecker's on the grey ones
  noStroke();
  fill(...INK_RGB);
  for (let k = 0.15; k < 0.8; k += 0.11) circle(at(k)[0] + sin(k * 40) * half(k) * 0.5, at(k)[1], 2);
  if (dead) ellipse(at(0.55)[0] - half(0.55) * 0.3, at(0.55)[1], 7, 9);
}

function showSnags(lit) {
  let { x, y, s } = snagStand();
  let [sx] = toScreen(x, y);
  if (sx < -110 * s || sx > width + 110 * s) return; // out of sight
  snags ??= growSnags();
  push();
  translate(x, y);
  scale(s);
  strokeJoin(ROUND);
  strokeCap(ROUND);
  // a pale grey glow that comes and goes about the foot, so it can be found
  noStroke();
  fill(236, 232, 226, lit ? 170 : calm ? 70 : 55 + 35 * sin(frameCount * 0.035 + 1));
  ellipse(0, -30, 190, 110);
  for (let t of snags) showSnag(t);
  // fallen bark and needles round the foot
  stroke(...INK_RGB);
  strokeWeight(1.3);
  fill(150, 120, 96);
  quad(-40, 4, -22, 1, -20, 6, -38, 8);
  quad(44, 3, 58, 5, 56, 9, 42, 7);
  // the notebook, leaning on the dying tree: weathered, its cover gone pale
  strokeWeight(2);
  fill(132, 140, 124);
  quad(-6, -34, 24, -28, 22, 6, -10, 2);
  fill(246, 242, 232);
  quad(22, 6, 24, -28, 27, -26, 25, 7);
  stroke(...INK_RGB);
  strokeWeight(1.2);
  line(-2, -24, 16, -21);
  line(-3, -18, 14, -15.5);
  pop();
}

// what clicking the bush does: the lock first, unless it's already open
function tryJournalLock(event) {
  event.preventDefault();
  let value = el("journal-birthday").value; // "yyyy-mm-dd" from the calendar
  let [year, month, day] = value.split("-").map(Number);
  let { year: y, month: m, day: d } = JOURNAL_BIRTHDAY;
  if (year === y && month === m && day === d) {
    journalUnlocked = true;
    el("journal-wrong").textContent = "";
    showJournalPart("gate");
    return;
  }
  el("journal-wrong").textContent = value ? "The lock doesn't move. Not that birthday." : "Choose a day on the calendar first.";
}

// which part of the journal shows: the lock, the note, or the pages
function showJournalPart(part) {
  el("journal-lock").hidden = part !== "lock";
  el("journal-gate").hidden = part !== "gate";
  el("journal-pages").hidden = part !== "pages";
  let first = { lock: "journal-birthday", gate: "journal-read", pages: "journal-next" }[part];
  el(first).focus({ preventScroll: true });
}

function showJournalPage(page) {
  let pages = journalPages();
  let ending = journalBook === "snags" ? REASONS_BOOK_AFTER : JOURNAL_AFTER;
  journalPage = constrain(page, 0, pages.length);
  let last = journalPage === pages.length;
  el("journal-day").textContent = last ? "" : pages[journalPage][0];
  let text = el("journal-text");
  let para = (words, kind) => {
    let p = document.createElement(kind === "words" ? "div" : "p");
    p.textContent = words;
    if (kind && kind !== "words") p.className = kind;
    return p;
  };
  if (last) {
    text.replaceChildren(...ending.map((line, i) => para(line, i === ending.length - 1 ? "help" : "")));
  } else if (pages[journalPage][2]) {
    // a page of reasons: the words, whose they are (no one's), then what came after
    text.replaceChildren(
      para(pages[journalPage][1], "words"),
      para("Not one person's words: the kind of thing many people describe.", "who"),
      para(pages[journalPage][2], "after"),
    );
  } else text.textContent = pages[journalPage][1];
  el("journal-where").textContent = last ? "" : "Page " + (journalPage + 1) + " of " + pages.length;
  el("journal-back").disabled = journalPage === 0;
  el("journal-next").disabled = last;
  el("journal-pages").scrollTop = 0;
}

function openJournal(open, book = "rose") {
  el("journal").hidden = !open;
  if (!open) return;
  journalBook = book;
  let snags = book === "snags";
  el("journal").setAttribute("aria-label", snags ? "A notebook under the dead trees" : "A journal hidden under a rose bush");
  el("journal-gate-first").textContent = JOURNAL_GATES[book][0];
  el("journal-gate-note").textContent = JOURNAL_GATES[book][1];
  // the lock (the rose's book only), then the note, every time it's opened
  el("journal-wrong").textContent = "";
  showJournalPart(snags || journalUnlocked ? "gate" : "lock");
  el("sketch-holder").scrollIntoView({ block: "nearest", behavior: calm ? "auto" : "smooth" });
}

function setUpJournal() {
  el("journal-lock").addEventListener("submit", tryJournalLock);
  el("journal-leave").addEventListener("click", () => openJournal(false));
  el("journal-read").addEventListener("click", () => {
    showJournalPart("pages");
    showJournalPage(0);
  });
  el("journal-not").addEventListener("click", () => openJournal(false));
  el("journal-close").addEventListener("click", () => openJournal(false));
  el("journal-back").addEventListener("click", () => showJournalPage(journalPage - 1));
  el("journal-next").addEventListener("click", () => showJournalPage(journalPage + 1));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !el("journal").hidden) openJournal(false);
  });
}
