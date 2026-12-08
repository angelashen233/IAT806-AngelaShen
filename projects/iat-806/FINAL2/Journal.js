// A second journal, hidden in the far left corner of the meadow under a purple rose: you only find it
// by looking left. It's much heavier than the diary on the bench. Its writer is tired and in pain and
// writes about not wanting to live, so it opens with a note first, and you choose whether to read it.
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

// the rose: in the near meadow, far to the left, so it's only in sight once you've looked left
function journalRose() {
  let s = sitter.size();
  return { x: -panX() * 0.72, y: height - 34 * s, s };
}

function journalRoseAt(px, py) {
  let { x, y, s } = journalRose();
  return abs(px - x) < 30 * s && py > y - 44 * s && py < y + 16 * s;
}

// a purple rose on a bent stem, and under it the corner of a small dark notebook, half in the grass
function showJournalRose(lit) {
  let { x, y, s } = journalRose();
  let [sx] = toScreen(x, y);
  if (sx < -80 || sx > width + 80) return; // out of sight
  push();
  translate(x, y);
  scale(s);
  if (lit) {
    noStroke();
    fill(235, 220, 250, 140);
    ellipse(0, -14, 76, 70);
  }
  stroke(...INK_RGB);
  strokeJoin(ROUND);
  strokeWeight(2);
  // the notebook, under it, at an angle
  fill(58, 52, 70);
  quad(-6, 4, 26, -2, 30, 12, -2, 16);
  fill(246, 242, 232);
  quad(-2, 16, 30, 12, 30, 14.5, -1.5, 18.5);
  // the stem, with a thorn and two leaves
  noFill();
  let sway = calm ? 0 : sin(frameCount * 0.03) * wind(x) * 1.5;
  bezier(2, 6, 0, -8, -6 + sway, -18, -4 + sway, -30);
  line(-1, -6, -5, -8);
  fill(92, 140, 84);
  beginShape();
  vertex(-1, -10);
  bezierVertex(8, -16, 14, -12, 16, -8);
  bezierVertex(10, -5, 4, -6, -1, -10);
  endShape();
  beginShape();
  vertex(-3, -18);
  bezierVertex(-12, -22, -17, -19, -19, -15);
  bezierVertex(-12, -13, -7, -14, -3, -18);
  endShape();
  // the rose: outer petals, then a spiral to the middle
  push();
  translate(-4 + sway, -36);
  fill(150, 96, 196);
  beginShape();
  for (let a = 0; a < TWO_PI; a += TWO_PI / 10) {
    let r = a % (TWO_PI / 5) < 0.01 ? 11 : 9;
    vertex(cos(a) * r, sin(a) * r * 0.85);
  }
  endShape(CLOSE);
  noFill();
  strokeWeight(1.6);
  beginShape();
  for (let a = 0; a < TWO_PI * 2.2; a += 0.35) vertex(cos(a) * (1 + a * 0.6), sin(a) * (1 + a * 0.6) * 0.85);
  endShape();
  pop();
  pop();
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
  // the note first, every time it's opened
  el("journal-gate").hidden = false;
  el("journal-pages").hidden = true;
  el("journal-read").focus({ preventScroll: true });
  el("sketch-holder").scrollIntoView({ block: "nearest", behavior: calm ? "auto" : "smooth" });
}

function setUpJournal() {
  el("journal-read").addEventListener("click", () => {
    el("journal-gate").hidden = true;
    el("journal-pages").hidden = false;
    showJournalPage(0);
    el("journal-next").focus({ preventScroll: true });
  });
  el("journal-not").addEventListener("click", () => openJournal(false));
  el("journal-close").addEventListener("click", () => openJournal(false));
  el("journal-back").addEventListener("click", () => showJournalPage(journalPage - 1));
  el("journal-next").addEventListener("click", () => showJournalPage(journalPage + 1));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !el("journal").hidden) openJournal(false);
  });
}
