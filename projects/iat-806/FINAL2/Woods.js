// Things to find in the view, by clicking around it:
//  - the maple leaves in the grass carry the key word of each answer (Research.js). Click one and the word
//    floats up into a cloud.
//  - the clouds hold the research: click the glowing cloud to read how an answer like that helps.
//  - shake a cedar and it rustles. Sometimes a Douglas squirrel (the small squirrel of B.C.'s coastal
//    forests) drops a cone, and inside the cone is the start of an idea for what to write.
"use strict";

let skyWord = null; // { butterfly, word, from: [x, y], start, cloud }: the word on its way up, or in its cloud
window.skyWord = null;
let squirrel = null; // { tree, start, side }
let cone = null; // { x, y, fall, landed, hint }
let shakes = 0;

// ideas for what to write: a seed in each cone
const HINTS = [
  "A sound you'd miss if it stopped.",
  "Someone who'd notice if you didn't call.",
  "The first sip of something warm.",
  "A place you'd like to see in another season.",
  "Something you're making, or want to make.",
  "An animal that's glad when you come home.",
  "A smell from when you were little.",
  "Something you want to see how it turns out.",
  "A joke that still makes you laugh.",
  "The light at one time of day.",
  "A song you'd play for a friend.",
  "Something someone did for you that they've probably forgotten.",
];

// --- the words and the clouds --------------------------------------------
function sendWordUp(butterfly) {
  let word = keyWord(butterfly.entry);
  let { x, y } = leafNow(butterfly);
  // the nearest cloud on the screen that's in the sky you can see
  let [sx] = toScreen(x, y);
  let clouds = landscape.clouds();
  let seen = clouds.map((cloud, i) => i).filter((i) => clouds[i].y + clouds[i].h > 0 && clouds[i].x + clouds[i].w > 0 && clouds[i].x < width);
  if (!seen.length) seen = [0, 1];
  let middle = (i) => clouds[i].x + clouds[i].w / 2;
  let nearest = seen.reduce((best, i) => (abs(middle(i) - sx) < abs(middle(best) - sx) ? i : best), seen[0]);
  skyWord = window.skyWord = { butterfly, word, from: [x, y], start: calm ? -1e6 : frameCount, cloud: nearest };
  skyNote(word ? "“" + word + "” floated up into a cloud. Click the glowing cloud to read what research says about it." : "Its word floated up into a cloud. Click the glowing cloud to read the research.");
  openResearch(null);
}

function skyNote(text) {
  document.getElementById("sky-note").textContent = text;
}

// the word, rising from the leaf to its cloud, then written in the cloud
function showSkyWord() {
  if (!skyWord || !skyWord.word) return;
  let cloud = landscape.clouds()[skyWord.cloud];
  let to = fromScreen(...walked(DEPTH.clouds, cloud.x + cloud.w / 2, cloud.y + cloud.h * 0.6)); // the clouds are on the screen; the word is drawn with the near things
  let t = constrain((frameCount - skyWord.start) / 110, 0, 1);
  let ease = t * t * (3 - 2 * t);
  let x = lerp(skyWord.from[0], to[0], ease) + sin(t * 10) * 14 * (1 - t);
  let y = lerp(skyWord.from[1], to[1], ease);
  push();
  noStroke();
  fill(16, 16, 20);
  textFont("Covered By Your Grace");
  textAlign(CENTER, CENTER);
  textSize(lerp(18, 22, t));
  text(skyWord.word, x, y);
  pop();
}

// px and py are with the near things; the clouds are on the screen
function cloudAt(px, py) {
  [px, py] = walked(DEPTH.clouds, ...toScreen(px, py), true);
  return landscape.clouds().findIndex((c) => px > c.x && px < c.x + c.w && py > c.y - 6 && py < c.y + c.h + 6);
}

// Four of the clouds, the ones nearest straight ahead, each hold one of the reasons a person can come to
// feel like this: click one to read it. (Their short names are written faintly in them: Landscape.js.)
const CLOUD_REASONS = [
  {
    name: "tunnel vision",
    title: "Tunnel vision from acute distress (\"psychache\")",
    text: "Intense emotional pain, grief, shame, or burnout narrows a person's thinking so much that they lose the ability to imagine future relief or problem-solve, making permanent choices feel like the only escape from temporary pain.",
  },
  {
    name: "trapped",
    title: "Feeling trapped or hopeless",
    text: "When someone believes their situation, such as relationship loss, financial strain, family pressure, or ongoing trauma, will never improve, hopelessness takes over.",
  },
  {
    name: "a burden",
    title: "Perceived burdensomeness and isolation",
    text: "People struggling deeply often convince themselves that they are a burden to the people they love, or that nobody truly understands what they are carrying.",
  },
  {
    name: "exhausted",
    title: "Underlying mental health conditions or exhaustion",
    text: "Depression, severe anxiety, PTSD, sleep deprivation, and sudden emotional shocks alter brain chemistry and stress regulation, making everyday coping mechanisms feel completely depleted.",
  },
];

// which reason a cloud holds, if it holds one (by the cloud's number in its world)
function cloudReason(i) {
  let clouds = landscape.world?.clouds;
  if (!clouds) return null;
  let front = clouds.map((c, k) => k).sort((a, b) => abs(clouds[a].x - 0.5) - abs(clouds[b].x - 0.5));
  let at = front.indexOf(i);
  return at >= 0 && at < CLOUD_REASONS.length ? CLOUD_REASONS[at] : null;
}

function openCloud(i) {
  let cloud = landscape.clouds()[i];
  let reason = cloudReason(i);
  if (reason && skyWord?.cloud !== i) {
    skyNote("");
    let [x, y] = walked(DEPTH.clouds, cloud.x + cloud.w / 2, cloud.y + cloud.h + 8);
    return openReason(reason, x, y);
  }
  if (!skyWord || skyWord.cloud !== i) {
    // no word up there yet: the newest leaf's word goes to this cloud
    let settled = butterflies.filter((b) => b.doing === "home");
    let newest = settled[settled.length - 1];
    if (!newest) return skyNote("The clouds hold the research. Once a butterfly settles on its flower, a maple leaf falls; click it to send its word up here.");
    let { x, y } = leafNow(newest);
    skyWord = window.skyWord = { butterfly: newest, word: keyWord(newest.entry), from: [x, y], start: -1e6, cloud: i };
  }
  skyNote("");
  openResearch(skyWord.butterfly, cloud.x + cloud.w / 2, cloud.y + cloud.h + 8);
}

// --- the trees, the squirrel and the cone ----------------------------------
function treeAt(px, py) {
  return landscape.trees.find((tree) => tree.contains(px, py)) ?? null;
}

// the nearest plant (the one furthest forward) under the pointer (Plants.js)
function plantAt(px, py) {
  let found = null;
  for (let plant of landscape.plants) if (plant.contains(px, py) && (!found || plant.y > found.y)) found = plant;
  return found;
}

function touchPlant(plant) {
  plant.shake();
  window.Music?.cue("rustle");
  skyNote(plant.note());
}

function shakeTree(tree) {
  tree.shake();
  window.Music?.cue("rustle");
  skyNote(tree.title() + ", a tree of British Columbia."); // which tree it is (Tree.js)
  shakes += 1;
  // the first shake always wakes a squirrel, then about every other one
  if (!tree.small && !squirrel && !(cone && !cone.landed) && (shakes === 1 || random() < 0.55)) {
    squirrel = { tree, start: frameCount, side: tree.x < width / 2 ? 1 : -1 };
  }
}

function squirrelAt() {
  let { tree, side } = squirrel;
  return tree.at(side * 0.16, 0.5);
}

function updateWoods() {
  if (squirrel) {
    let age = frameCount - squirrel.start;
    if (age === 55 || (calm && !cone)) {
      let [x, y] = squirrelAt();
      cone = { x: x + squirrel.side * 6, y: y + 6, fall: 0, landed: false, ground: squirrel.tree.y - 6 - random(0, 10), hint: HINTS[floor(random(HINTS.length))] };
    }
    if (age > 170) squirrel = null;
  }
  if (cone && !cone.landed) {
    cone.fall += 0.35;
    cone.y += cone.fall;
    if (cone.y >= cone.ground) {
      cone.y = cone.ground;
      cone.landed = true;
      window.Music?.cue("cone");
      skyNote("Something fell from the tree.");
    }
  }
}

// a Douglas squirrel: small, reddish brown on the back, pale orange underneath, with a big curled tail
function showSquirrel() {
  if (!squirrel) return;
  let age = frameCount - squirrel.start;
  let grow = calm ? 1 : constrain(min(age / 22, (170 - age) / 22), 0, 1);
  if (grow <= 0) return;
  let [x, y] = squirrelAt();
  let s = constrain(height / 55, 10, 15) * grow;
  push();
  translate(x, y - s * 0.4);
  scale(-squirrel.side, 1); // it faces out from the trunk
  stroke(...INK_RGB);
  strokeWeight(1.6);
  strokeJoin(ROUND);
  // the tail, curled up behind
  fill(140, 84, 52);
  beginShape();
  for (let a = 0; a <= 1.001; a += 0.1) vertex(s * (0.8 + sin(a * 4) * 0.55), -s * (a * 1.6 - 0.3));
  for (let a = 1; a >= -0.001; a -= 0.1) vertex(s * (1.25 + sin(a * 4) * 0.6), -s * (a * 1.5 - 0.35));
  endShape(CLOSE);
  // body and belly
  ellipse(0, 0, s * 1.6, s * 1.1);
  fill(226, 168, 110);
  ellipse(-s * 0.35, s * 0.12, s * 0.7, s * 0.6);
  // head, ear and eye
  fill(140, 84, 52);
  circle(-s * 0.75, -s * 0.55, s * 0.85);
  triangle(-s * 0.62, -s * 0.9, -s * 0.48, -s * 1.22, -s * 0.38, -s * 0.84);
  noStroke();
  fill(...INK_RGB);
  circle(-s * 0.9, -s * 0.62, s * 0.16);
  // holding the cone until it drops it
  if (age < 55 && !calm) {
    translate(-s * 0.95, s * 0.05);
    showCone(s * 0.55);
  }
  pop();
}

function showCone(s, lit = false) {
  push();
  if (lit) {
    noStroke();
    fill(255, 244, 200, 130);
    circle(0, 0, s * 4);
  }
  stroke(...INK_RGB);
  strokeWeight(1.3);
  fill(150, 104, 62);
  ellipse(0, 0, s * 1.1, s * 1.7);
  noFill();
  for (let k = -1; k <= 1; k++) arc(0, k * s * 0.4, s * 1.1, s * 0.5, 0, PI);
  pop();
}

function showWoods(lit) {
  showDiaryBook(lit === "diary");
  showJournalRose(lit === "journal");
  showSnags(lit === "snags"); // the dead trees and their notebook, far to the right (Journal.js)
  showSquirrel();
  if (cone) {
    push();
    translate(cone.x, cone.y);
    if (!cone.landed) rotate(cone.fall * 0.3);
    showCone(constrain(height / 90, 6, 9), lit === "cone");
    pop();
  }
  showSkyWord();
}

function coneAt(px, py) {
  return cone && cone.landed && dist(px, py, cone.x, cone.y) < 16;
}

function openCone() {
  let card = document.getElementById("cone");
  document.getElementById("cone-hint").textContent = cone.hint;
  card.hidden = false;
  let [cx, cy] = toScreen(cone.x, cone.y);
  card.style.left = constrain(cx - card.offsetWidth / 2, 0, max(0, width - card.offsetWidth)) + "px";
  card.style.top = max(0, cy - card.offsetHeight - 16) + "px";
  skyNote("");
}

function setUpWoods() {
  document.getElementById("cone-use").addEventListener("click", () => {
    let box = document.getElementById("inspires");
    box.placeholder = "Maybe… " + cone.hint.charAt(0).toLowerCase() + cone.hint.slice(1);
    document.getElementById("cone").hidden = true;
    cone = null;
    box.focus();
  });
  document.getElementById("cone-close").addEventListener("click", () => {
    document.getElementById("cone").hidden = true;
  });
}

// what a click on the view finds, from the smallest thing up: a cone, a leaf, a cloud, a tree
function woodsAt(px, py) {
  if (diaryBookAt(px, py)) return { kind: "diary" }; // the little book by the bench (Diary.js)
  if (journalRoseAt(px, py)) return { kind: "journal" }; // the journal under the purple rose (Journal.js)
  if (snagBookAt(px, py)) return { kind: "snags" }; // the notebook under the dead trees (Journal.js)
  if (coneAt(px, py)) return { kind: "cone" };
  let leaf = leafAt(px, py);
  if (leaf) return { kind: "leaf", leaf };
  let cloud = cloudAt(px, py);
  if (cloud >= 0) return { kind: "cloud", cloud };
  let insect = insectAt(px, py); // a dragonfly, a little butterfly or a bee (Insects.js)
  if (insect) return { kind: "insect", insect };
  let plant = plantAt(px, py); // a plant is in front of the trunk it grows by
  if (plant) return { kind: "plant", plant };
  let tree = treeAt(px, py);
  if (tree) return { kind: "tree", tree };
  return null;
}

function clickWoods(found) {
  document.getElementById("cone").hidden = true;
  if (!found) return;
  if (found.kind === "diary") openDiary(true);
  if (found.kind === "journal") openJournal(true);
  if (found.kind === "snags") openJournal(true, "snags");
  if (found.kind === "cone") openCone();
  if (found.kind === "leaf") sendWordUp(found.leaf);
  if (found.kind === "cloud") openCloud(found.cloud);
  if (found.kind === "tree") shakeTree(found.tree);
  if (found.kind === "plant") touchPlant(found.plant);
  if (found.kind === "insect") skyNote(found.insect.title());
}
