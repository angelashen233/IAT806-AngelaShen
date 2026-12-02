// What Makes You Continue?
// Hangman, the other way round. Someone is stuck in the ground. Each reply becomes a balloon that lifts
// them, and fills in one letter of the word. Nobody can lose.
//
// Person.js: the person. Balloon.js: one reply. BalloonHistory.js: saves the replies.

let word = "CONTINUE";
let maxHeld = 18; // how many balloons the person holds. older ones float free in the sky.

let person;
let balloons = []; // oldest first
let balloonHistory;
let chosen = null; // the balloon being read
let hoverOn = null;

// people who have asked their computer for less movement get a still picture
let calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Words that might mean someone is in real danger. The reply isn't put up straight away: the page shows
// where to find help, and asks them whether they want to share it.
let distress =
  /\b(kill(ing)? myself|suicid\w*|end(ing)? (my|it all|my own) ?(life)?|want(ed)? to die|wanna die|hurt(ing)? myself|self[- ]?harm\w*|no reason to (live|continue)|don'?t want to (be here|live|continue)|nothing (makes|keeps) me)\b/i;

function setup() {
  let holder = document.getElementById("sketch-holder");
  let canvas = createCanvas(holder.clientWidth, canvasHeight());
  canvas.parent("sketch-holder");
  canvas.mousePressed(readBalloon); // only clicks on the canvas, not on the rest of the page
  textFont("Patrick Hand, Comic Sans MS, sans-serif");

  person = new Person();
  balloonHistory = new BalloonHistory();
  // everything saved earlier is already in the air
  for (let reply of balloonHistory.replies) balloons.push(new Balloon(reply, true));

  setUpPage();
  updatePage();
}

function canvasHeight() {
  return constrain(windowHeight - 340, 460, 760); // so the whole picture fits under the title
}

// where a reply starts its flight: beside the person on a wide screen, or under the form on a narrow one
function replyX() {
  return width >= 900 ? width * 0.2 : width * 0.3;
}
function replyY() {
  return width >= 900 ? height * 0.5 : 20;
}

// where the ground is
function ground() {
  return height - 120;
}

function windowResized() {
  resizeCanvas(document.getElementById("sketch-holder").clientWidth, canvasHeight());
}

function draw() {
  drawPaper();

  // only balloons that have arrived do any lifting
  let arrived = balloons.filter((balloon) => balloon.flight >= 1).length;
  person.move(arrived, word.length);
  let hand = person.hand();
  for (let i = 0; i < balloons.length; i++) {
    balloons[i].move(balloons.length - 1 - i, hand, maxHeld);
  }

  hoverOn = balloonAt(mouseX, mouseY);
  cursor(hoverOn ? HAND : ARROW);

  // free balloons are furthest away, then the strings, then the person, then the bunch
  for (let balloon of balloons) if (!balloon.held) balloon.show(balloon === chosen || balloon === hoverOn);
  for (let balloon of balloons) balloon.showString(hand);
  person.show(constrain(arrived / word.length, 0, 1));
  drawGround();
  for (let balloon of balloons) if (balloon.held) balloon.show(balloon === chosen || balloon === hoverOn);
  drawWord(arrived);
}

// lined paper, like the page the idea was drawn on
function drawPaper() {
  background(251, 248, 239);
  stroke(160, 185, 215, 110);
  strokeWeight(1);
  for (let y = 36; y < height; y += 36) line(0, y, width, y);
}

// the line of the ground, with the hole in the middle. the earth is see-through, so the legs show.
function drawGround() {
  let y = ground();
  noStroke();
  fill(120, 96, 70, 34);
  rect(0, y, width, height - y);
  stroke(27, 27, 31);
  strokeWeight(6);
  strokeCap(ROUND);
  line(0, y, width / 2 - 44, y);
  line(width / 2 + 44, y, width, y);
}

// the blanks from Hangman: one letter for each reply
function drawWord(arrived) {
  let gap = min(46, (width - 40) / word.length);
  let left = width / 2 - (gap * (word.length - 1)) / 2;
  let y = height - 30;
  textAlign(CENTER, BASELINE);
  textSize(gap * 0.85);
  for (let i = 0; i < word.length; i++) {
    stroke(27, 27, 31);
    strokeWeight(3);
    line(left + i * gap - gap * 0.34, y + 8, left + i * gap + gap * 0.34, y + 8);
    if (i < arrived) {
      noStroke();
      fill(27, 27, 31);
      text(word[i], left + i * gap, y);
    }
  }
}

// the balloon under this point, the one in front if there are several
function balloonAt(x, y) {
  for (let i = balloons.length - 1; i >= 0; i--) {
    if (balloons[i].flight >= 1 && balloons[i].held && balloons[i].contains(x, y)) return balloons[i];
  }
  for (let i = balloons.length - 1; i >= 0; i--) {
    if (balloons[i].flight >= 1 && balloons[i].contains(x, y)) return balloons[i];
  }
  return null;
}

function readBalloon() {
  openReply(balloonAt(mouseX, mouseY));
}

// ---------------------------------------------------------------------------
// The page round the sketch: the form, reading a reply, and saving
// ---------------------------------------------------------------------------
function el(id) {
  return document.getElementById(id);
}

function addReply(text) {
  balloons.push(new Balloon(balloonHistory.add(text), false));
  el("reply").value = "";
  el("care").hidden = true;
  updatePage();
}

function openReply(balloon) {
  chosen = balloon;
  el("reading").hidden = !balloon;
  if (balloon) el("reading-text").textContent = balloon.reply.text;
}

function removeReply(id) {
  balloonHistory.remove(id);
  balloons = balloons.filter((balloon) => balloon.reply.id !== id);
  openReply(null);
  updatePage();
}

function updatePage() {
  let n = balloons.length;
  let left = word.length - n;
  let message = "Nobody has replied yet. Yours would be the first balloon.";
  if (n > 0 && left > 0) message = n + (n === 1 ? " balloon. " : " balloons. ") + left + " more to lift them out.";
  if (n > 0 && left <= 0) message = n + " balloons. They're out of the ground.";
  if (!balloonHistory.working) message += " (This browser isn't saving, so use Save the replies before you close the page.)";
  el("count").textContent = message;

  // the same replies as a list, for screen readers and for anyone who'd rather read than click
  el("list").replaceChildren(
    ...balloonHistory.replies.map((reply) => {
      let item = document.createElement("li");
      item.textContent = reply.text;
      return item;
    }),
  );
  el("save-text").disabled = el("save-picture").disabled = el("start-again").disabled = n === 0;
}

function setUpPage() {
  el("form").addEventListener("submit", (event) => {
    event.preventDefault();
    let text = el("reply").value.trim().replace(/\s+/g, " ");
    if (!text) return;
    if (distress.test(text)) {
      el("care").hidden = false;
      el("care").focus();
      return;
    }
    addReply(text);
  });
  el("care-share").addEventListener("click", () => {
    let text = el("reply").value.trim().replace(/\s+/g, " ");
    if (text) addReply(text);
  });
  el("care-private").addEventListener("click", () => {
    el("reply").value = "";
    el("care").hidden = true;
  });

  el("reading-close").addEventListener("click", () => openReply(null));
  el("reading-remove").addEventListener("click", () => {
    if (chosen) removeReply(chosen.reply.id);
  });

  el("save-text").addEventListener("click", () => {
    let link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob(["﻿" + balloonHistory.asText()], { type: "text/plain;charset=utf-8" }));
    link.download = "what-makes-you-continue.txt";
    link.click();
  });
  el("save-picture").addEventListener("click", () => saveCanvas("what-makes-you-continue", "png"));
  el("start-again").addEventListener("click", () => {
    if (!confirm("Let all the balloons go? Save the replies first if you want to keep them.")) return;
    balloonHistory.clear();
    balloons = [];
    openReply(null);
    updatePage();
  });
}
