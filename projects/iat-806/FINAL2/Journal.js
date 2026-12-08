// A second journal, hidden in the far left corner of the meadow under a Violet's Pride rose bush: you only
// find it by looking left, and it's locked with a birthday. It's much heavier than their diary. Its writer
// is tired and in pain and writes about not wanting to live, so it opens with a note first, and you choose
// whether to read it.
// Following the 9-8-8 media guidance there's nothing about how, and help is on the first and last pages.
// The words are kept exactly as they were written (Journal.txt), mistakes and all: the typing breaks
// down where the writer does.

const JOURNAL = [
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

let journalPage = 0;
let journalUnlocked = false; // once the lock is open, it stays open for this visit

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
  journalPage = constrain(page, 0, JOURNAL.length);
  let last = journalPage === JOURNAL.length;
  el("journal-day").textContent = last ? "" : JOURNAL[journalPage][0];
  let text = el("journal-text");
  if (last) {
    text.replaceChildren(
      ...JOURNAL_AFTER.map((line, i) => {
        let p = document.createElement("p");
        p.textContent = line;
        if (i === JOURNAL_AFTER.length - 1) p.className = "help";
        return p;
      }),
    );
  } else text.textContent = JOURNAL[journalPage][1];
  el("journal-where").textContent = last ? "" : "Page " + (journalPage + 1) + " of " + JOURNAL.length;
  el("journal-back").disabled = journalPage === 0;
  el("journal-next").disabled = last;
  el("journal-pages").scrollTop = 0;
}

function openJournal(open) {
  el("journal").hidden = !open;
  if (!open) return;
  // the lock, then the note, every time it's opened (the note even once the lock is open)
  el("journal-wrong").textContent = "";
  showJournalPart(journalUnlocked ? "gate" : "lock");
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
