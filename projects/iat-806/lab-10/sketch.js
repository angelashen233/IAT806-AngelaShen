// IAT 806 · Lab 10 · Designing for Change
// ------------------------------------------------------------
// A pond of fish. They swim about, follow whatever they're told to react to (the target), and you can
// pet them, feed them, or make a splash. Nothing here scares them. Three ideas keep it easy to change:
//   states:        one state, not a pile of true/false variables (STATES, update(), show())
//   a target:      draw() tells each fish what to react to; it doesn't care what it is
//   personalities: what makes kinds of fish different lives in personalities.js
//
// Added in this lab (each marked below with the idea it uses):
//   IDEA 1, states:         happy (petted or fed: it wiggles and blows a bubble with an affirmation in
//                           it), and dizzy (after darting off from a splash, it swims in loops).
//   IDEA 2, the target:     food sinks through the water, and each fish swims for whichever is closer,
//                           the food or the mouse. After a splash, the splash is what it darts from.
//   IDEA 3, a personality:  the Orbiter, a little angelfish that circles round what it follows
//                           (personalities.js).
//   BONUS: each personality has its own size; press C to give every fish a new personality.
//   LOOKS: the fish have a real fish shape, shading, scales, see-through fins and a bending tail; the Orbiter
//          is a striped angelfish. A clam on the sand opens and closes, and shows its pearl.
//          Every fish has its own tail, pattern, shape and colour shift. The bubbles look like real ones.
//          SEAWEED: kelp, sea grass and red seaweed sway alongside the green strands.
//   BUBBLE SOUNDS: bloops, made in the browser, for bubbles, food and splashes. M mutes.
//   LEVELS: 3 goals: feed the fish, make friends (pet 5), a happy pond (5 happy at once). R starts again.
//   GRAVITY: the food speeds up as it falls, but the water's drag keeps it slow, and it sways as it sinks.
//
// A click does what the buttons above the pond say (or keys 1, 2, 3): pet, feed, or splash.
// ------------------------------------------------------------

const STATES = {
  wandering: "wandering",
  chasing: "chasing",
  // the starter's "fleeing", made gentle: a fish darts off from a splash, the way fish do
  darting: "darting",
  // IDEA 1 (a state): dizzy, after darting
  dizzy: "dizzy",
  // IDEA 1 (a state): happy, after it's petted or fed
  happy: "happy",
};

// what the bubbles say
const AFFIRMATIONS = [
  "You matter.",
  "You are enough.",
  "Take your time.",
  "It's okay to rest.",
  "Small steps count.",
  "You're doing better than you think.",
  "Breathe. You're here.",
  "Someone is glad you exist.",
  "Be gentle with yourself.",
  "You don't have to be perfect.",
  "Today counts, even a slow one.",
  "You belong here.",
];

let fish = [];
let mode = "pet"; // what a click does: "pet", "feed" or "splash"

// LEVELS: 3 little goals, one after another. Each one uses something you can already do in the pond.
// count() says how far along you are; when it reaches goal, the level is done and the next one starts.
const LEVELS = [
  { name: "Feed the fish", goal: 5, how: "Feed mode (2): drop food. Each fish that eats is happy.", count: () => eaten },
  { name: "Make friends", goal: 5, how: "Pet mode (1): pet 5 different fish.", count: () => petted.size },
  {
    name: "A happy pond",
    goal: 5,
    how: "Make 5 fish happy at the same time (pet them or feed them, quickly!).",
    count: () => fish.filter((f) => f.state === STATES.happy).length,
  },
];
let level = 0; // which level you're on (0, 1 or 2), or 3 when they're all done
let eaten = 0; // food eaten this level
let petted = new Set(); // the fish petted this level (a Set only keeps each fish once)
let levelDoneAt = -1; // the frame the level was finished, or -1 while it's being played

// IDEA 2 (react to something else): the food in the water. Each piece is just an x and a y (and how
// fast it's falling), so it can be a target like the mouse is.
let foods = [];
// GRAVITY: how much faster the food falls each frame, and how much the water slows it (1 = not at all).
// Together they make it settle at about 0.5 pixels a frame: gravity * drag / (1 - drag).
let gravity = 0.015;
let waterDrag = 0.97;
let splashes = []; // rings spreading out where the water was splashed
let bubbles = []; // the affirmations, floating up
let specks = []; // little bubbles rising all the time, for the water

// THE CLAM: it sits on the sand and slowly opens and closes on its own. Open, it shows its pearl and lets
// out a few bubbles. A splash nearby snaps it shut. In pet mode, clicking it opens it, and the pearl blows
// you an affirmation. It's one object with a few numbers, like the food: x, how open it is (0 to 1), and
// the frame counts that say when it opens and when it has to stay shut.
let clam = { x: 0, w: 64, h: 26, open: 0, openUntil: 0, shutUntil: 0, nextOpen: 90, bubbled: false };

// BUBBLE SOUNDS: a "bloop" is made right here in the browser (Web Audio), so there are no sound files.
// It's a quick note that slides up in pitch and fades, which is what a bubble sounds like. Bigger bubbles
// are lower. Browsers only allow sound after a click or a key, so startSound() is called from those.
let sound = null; // the browser's sound maker, once it's allowed
let muted = false; // M turns the sound off and on

function startSound() {
  if (!sound) sound = new AudioContext();
  if (sound.state === "suspended") sound.resume();
}

// one bloop. size: 1 is a normal bubble, bigger is lower. volume: 0 to about 0.2.
function bloop(size = 1, volume = 0.12) {
  if (!sound || sound.state !== "running" || muted) return;
  let now = sound.currentTime;
  let note = sound.createOscillator();
  let loudness = sound.createGain();
  note.type = "sine";
  let start = random(380, 560) / size;
  note.frequency.setValueAtTime(start, now);
  note.frequency.exponentialRampToValueAtTime(start * 2.6, now + 0.08); // the slide up
  loudness.gain.setValueAtTime(0.0001, now);
  loudness.gain.exponentialRampToValueAtTime(volume, now + 0.01); // in quickly...
  loudness.gain.exponentialRampToValueAtTime(0.0001, now + 0.13); // ...and gone
  note.connect(loudness).connect(sound.destination);
  note.start(now);
  note.stop(now + 0.14);
}

// a few bloops, one after another, like a little stream of bubbles
function bloops(count, size = 1, volume = 0.1) {
  for (let i = 0; i < count; i++) setTimeout(() => bloop(size * random(0.8, 1.2), volume), i * random(70, 130));
}

function setup() {
  let canvas = createCanvas(600, 400);
  canvas.parent("sketch-holder");
  for (let i = 0; i < 16; i++) {
    fish.push(new Fish(random(40, width - 40), random(60, height - 50), randomPersonality()));
  }
  for (let i = 0; i < 25; i++) specks.push({ x: random(width), y: random(height), r: random(2, 5), speed: random(0.3, 0.9) });
  clam.x = 30 + 5.5 * 68; // on the sand, halfway between the 6th and 7th weeds (see showWater)

  // the buttons that choose what a click does (index.html)
  for (let button of document.querySelectorAll("[data-mode]")) {
    button.addEventListener("click", () => setMode(button.dataset.mode));
  }
}

function setMode(next) {
  mode = next;
  for (let button of document.querySelectorAll("[data-mode]")) button.setAttribute("aria-pressed", button.dataset.mode === mode);
}

function draw() {
  showWater();
  updateClam();
  showClam(); // on the sand, behind the fish and the food

  // BUBBLE SOUNDS: now and then, a quiet bloop from somewhere in the pond
  if (random() < 0.006) bloop(random(0.8, 1.6), 0.04);

  let mouse = { x: mouseX, y: mouseY };

  // IDEA 2 (react to something else): the food sinks slowly, and rests on the bottom.
  // GRAVITY: each flake starts still and gravity speeds it up a little every frame, but the water holds it
  // back (drag), so it soon falls at a slow, steady speed. It sways side to side as it goes, like a flake.
  for (let food of foods) {
    let onBottom = food.y >= height - 18;
    if (!onBottom) {
      food.vy = (food.vy + gravity) * waterDrag;
      food.y = min(food.y + food.vy, height - 18);
      food.x += sin(frameCount * 0.05 + food.sway) * 0.35;
    }
    noStroke();
    fill(150, 100, 50);
    circle(food.x, food.y, 7);
    fill(200, 150, 90);
    circle(food.x - 1, food.y - 1, 3);
  }

  // the splashes: rings spreading out and fading
  for (let splash of splashes) {
    splash.age += 1;
    noFill();
    for (let k = 0; k < 3; k++) {
      let r = splash.age * 3 - k * 18;
      if (r <= 0) continue;
      stroke(255, 255, 255, map(splash.age, 0, 50, 220, 0));
      strokeWeight(2);
      ellipse(splash.x, splash.y, r * 2, r * 1.2);
    }
  }
  splashes = splashes.filter((s) => s.age < 50);

  for (let f of fish) {
    // IDEA 2 (react to something else): draw() picks each fish's target. Usually that's whichever is
    // closer, the mouse or a piece of food. A fish darting off from a splash is given the splash. The
    // Fish class doesn't know or care what the target is.
    let target = f.state === STATES.darting ? f.splashedAt : closest(f, [mouse, ...foods]);
    f.update(target);
    f.show(target);

    // IDEA 2: a fish that reaches the food eats it, and is happy (IDEA 1)
    if (f.state === STATES.chasing && target !== mouse && dist(f.x, f.y, target.x, target.y) < f.personality.size * 0.4) {
      foods.splice(foods.indexOf(target), 1);
      f.beHappy(random() < 0.5 ? random(AFFIRMATIONS) : null); // sometimes it says something, sometimes just bubbles
      eaten += 1; // LEVELS
    }
  }

  // the affirmations, floating up and wobbling, gone at the top
  for (let b of bubbles) {
    b.y -= 0.45;
    b.x += sin(frameCount * 0.04 + b.wobble) * 0.3;
    showBubble(b);
  }
  bubbles = bubbles.filter((b) => b.y > -40 && frameCount - b.born < 420);

  noStroke();
  fill(255);
  textSize(12);
  textAlign(LEFT, BASELINE);
  text("click to " + mode + " · 1 pet · 2 feed · 3 splash · F food · C new personalities · M " + (muted ? "unmute" : "mute"), 10, 20);

  updateLevel();
  showLevel();
}

// LEVELS: checks the goal every frame. When it's reached, it celebrates, and 3 seconds later the next level
// starts with its counts back at zero. After level 3, it stays on "all done" until you press R.
function updateLevel() {
  if (level >= LEVELS.length) return;
  if (levelDoneAt < 0 && LEVELS[level].count() >= LEVELS[level].goal) {
    levelDoneAt = frameCount;
    let last = level === LEVELS.length - 1;
    bubbles.push({ x: width / 2, y: height / 2, text: last ? "You did all 3 levels!" : "Level " + (level + 1) + " done!", born: frameCount, wobble: random(10) });
    for (let i = 0; i < 12; i++) specks.push({ x: width / 2 + random(-60, 60), y: height / 2 + random(0, 60), r: random(3, 8), speed: random(0.6, 1.4) });
    bloops(8, 1.2, 0.12); // BUBBLE SOUNDS: a happy burst
  }
  if (levelDoneAt >= 0 && frameCount - levelDoneAt > 180) {
    level += 1;
    eaten = 0;
    petted = new Set();
    levelDoneAt = -1;
  }
}

// LEVELS: a small panel in the top-right corner: which level, what to do, and a bar showing how far along.
function showLevel() {
  let w = 210;
  let x = width - w - 10;
  let y = 30;
  push();
  noStroke();
  fill(255, 255, 255, 200);
  rect(x, y, w, 70, 12);
  fill(20, 50, 80);
  textAlign(LEFT, TOP);
  if (level >= LEVELS.length) {
    textSize(13);
    textStyle(BOLD);
    text("All 3 levels done!", x + 12, y + 12);
    textStyle(NORMAL);
    textSize(11);
    text("Press R to play them again.", x + 12, y + 34);
    pop();
    return;
  }
  let current = LEVELS[level];
  let done = min(current.count(), current.goal);
  textSize(13);
  textStyle(BOLD);
  text("LEVEL " + (level + 1) + " of 3 · " + current.name, x + 12, y + 9);
  textStyle(NORMAL);
  textSize(10);
  text(current.how, x + 12, y + 27, w - 24);
  //the bar: blue fills up as you go, and turns green when the level's done
  fill(200, 225, 240);
  rect(x + 12, y + 54, w - 60, 8, 4);
  fill(levelDoneAt >= 0 ? color(90, 200, 120) : color(60, 150, 220));
  rect(x + 12, y + 54, (w - 60) * (done / current.goal), 8, 4);
  fill(20, 50, 80);
  textAlign(RIGHT, TOP);
  textSize(11);
  text(done + " / " + current.goal, x + w - 12, y + 51);
  pop();
}

// the water: deep blue down to the bottom, light coming down from above, weeds, and little bubbles
function showWater() {
  let ctx = drawingContext;
  let water = ctx.createLinearGradient(0, 0, 0, height);
  water.addColorStop(0, "#7cc6e8");
  water.addColorStop(1, "#1f5f8b");
  ctx.fillStyle = water;
  ctx.fillRect(0, 0, width, height);

  // light coming down
  noStroke();
  for (let i = 0; i < 4; i++) {
    let x = width * (0.15 + i * 0.25) + sin(frameCount * 0.01 + i) * 20;
    fill(255, 255, 255, 18);
    quad(x - 20, 0, x + 30, 0, x + 90, height, x - 10, height);
  }

  // the sand and the weeds, waving
  fill(214, 196, 150);
  rect(0, height - 14, width, 14);
  showSeaweed(); // SEAWEED: the 3 other kinds, behind the green strands
  stroke(60, 140, 90);
  strokeWeight(4);
  noFill();
  for (let i = 0; i < 9; i++) {
    let x = 30 + i * 68;
    beginShape();
    for (let k = 0; k <= 6; k++) vertex(x + sin(frameCount * 0.03 + k * 0.6 + i) * k * 2, height - 14 - k * (12 + (i % 3) * 5));
    endShape();
  }

  // little bubbles rising. BUBBLES: bigger ones rise faster, they zig-zag a little, and they grow as they
  // go up (there's less water pressing on them nearer the top), like real ones.
  for (let s of specks) {
    s.y -= s.speed * (0.7 + s.r * 0.12);
    if (s.y < -10) {
      s.y = height + 5;
      s.x = random(width);
    }
    let rise = 1 - s.y / height; //0 at the bottom, 1 at the top
    let r = (s.r / 2) * (1 + rise * 0.5);
    realBubble(s.x + sin(frameCount * 0.06 + s.r * 3) * 2.5, s.y, r, r, s.r);
  }
}

// SEAWEED: 3 more kinds, as well as the green strands: kelp, sea grass and red seaweed. Each is placed by
// its x on the sand, away from the clam (which is between x 372 and 436). They all sway with frameCount, each
// in its own time (seed), so they don't move together.
function showSeaweed() {
  for (let x of [64, 545]) kelp(x, 230, x * 0.1);
  for (let x of [205, 478]) seaGrass(x, x * 0.1);
  for (let x of [135, 300]) redSeaweed(x, x * 0.1);
}

// KELP: a tall olive-brown stalk, with leafy blades on alternate sides and a little round float at the
// base of each blade (real kelp has these, to hold it up). It sways more the higher up it goes.
function kelp(x, tall, seed) {
  let ground = height - 14;
  let points = [];
  for (let k = 0; k <= 10; k++) {
    let sway = sin(frameCount * 0.02 + k * 0.35 + seed) * k * 1.6;
    points.push({ x: x + sway, y: ground - (k * tall) / 10 });
  }
  stroke(110, 95, 40);
  strokeWeight(3);
  noFill();
  beginShape();
  for (let pt of points) vertex(pt.x, pt.y);
  endShape();

  for (let k = 2; k <= 10; k += 1) {
    let side = k % 2 === 0 ? 1 : -1; //left, right, left, ...
    let pt = points[k];
    push();
    translate(pt.x, pt.y);
    rotate(side * 0.9 + sin(frameCount * 0.03 + k + seed) * 0.15);
    noStroke();
    fill(150, 130, 50, 220);
    ellipse(side * 15, 0, 32, 9); //the blade
    stroke(110, 95, 40, 160);
    strokeWeight(1);
    line(side * 2, 0, side * 28, 0); //its middle line
    noStroke();
    fill(185, 160, 70);
    circle(side * 2, 0, 6); //the float
    pop();
  }
}

// SEA GRASS: a clump of thin bright blades, each its own height, waving in its own time, and narrowing to
// a point (each piece of a blade is drawn a little thinner than the one below it).
function seaGrass(x, seed) {
  let ground = height - 14;
  stroke(90, 190, 110);
  for (let b = 0; b < 7; b++) {
    let baseX = x + (b - 3) * 4;
    let tall = 40 + ((b * 37) % 5) * 7; //different heights, but the same every frame
    let lean = (b - 3) * 0.6;
    let px = baseX;
    let py = ground;
    for (let k = 1; k <= 6; k++) {
      let sway = sin(frameCount * 0.04 + b * 0.8 + seed + k * 0.3) * k * 1.2;
      let nx = baseX + lean * k + sway;
      let ny = ground - (k * tall) / 6;
      strokeWeight(3 - k * 0.4);
      line(px, py, nx, ny);
      px = nx;
      py = ny;
    }
  }
}

// RED SEAWEED: feathery red fronds that split in two, and again, and again (a branch draws two smaller
// branches, until depth runs out), with a small round tip on the end of each.
function redSeaweed(x, seed) {
  let ground = height - 14;
  for (let lean of [-0.35, 0.05, 0.4]) branch(x + lean * 10, ground, 26, -HALF_PI + lean, 4, seed);
}

function branch(x, y, len, angle, depth, seed) {
  angle += sin(frameCount * 0.025 + depth + seed) * 0.06; //the sway
  let ex = x + cos(angle) * len;
  let ey = y + sin(angle) * len;
  stroke(200, 70, 90);
  strokeWeight(depth * 0.6 + 0.8);
  line(x, y, ex, ey);
  if (depth > 0) {
    branch(ex, ey, len * 0.72, angle - 0.45, depth - 1, seed);
    branch(ex, ey, len * 0.72, angle + 0.4, depth - 1, seed);
  } else {
    noStroke();
    fill(235, 110, 130);
    circle(ex, ey, 4);
  }
}

// BUBBLES: reference: Goubet, V. Bubble (Python, OpenGL and Vispy), https://github.com/VictorGoubet/Bubble,
// a simulation of bubbles that move, collide and split. None of its code is used here.
// BUBBLES: one bubble, drawn to look like a real one. It's clear in the middle with a bright rim (you see
// through air, but light bounces off its edge), it has a soft shine at the top and a small one at the
// bottom, a faint rainbow along its edge, and it wobbles a little. rx and ry are its width and height
// (radii); seed makes each one wobble in its own time. Uses the canvas's own drawing commands, for the
// see-through shading.
function realBubble(x, y, rx, ry, seed) {
  let ctx = drawingContext;
  let wobble = sin(frameCount * 0.12 + seed * 7) * 0.06;
  let w = rx * (1 + wobble);
  let h = ry * (1 - wobble);
  let r = min(w, h);
  ctx.save();
  ctx.translate(x, y);

  // the body: almost clear in the middle, brighter towards the edge
  let body = ctx.createRadialGradient(-w * 0.2, -h * 0.25, r * 0.1, 0, 0, max(w, h));
  body.addColorStop(0, "rgba(255, 255, 255, 0.04)");
  body.addColorStop(0.75, "rgba(210, 240, 255, 0.10)");
  body.addColorStop(1, "rgba(255, 255, 255, 0.42)");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(0, 0, w, h, 0, 0, TWO_PI);
  ctx.fill();

  // the rim
  ctx.lineWidth = max(0.7, r * 0.07);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.65)";
  ctx.stroke();

  // a faint rainbow along the edge (only on bigger ones, where you'd see it)
  if (r > 4) {
    ctx.lineWidth = max(0.8, r * 0.06);
    ctx.strokeStyle = "rgba(255, 170, 225, 0.35)";
    ctx.beginPath();
    ctx.ellipse(0, 0, w * 0.9, h * 0.9, 0, 0.2, 1.4);
    ctx.stroke();
    ctx.strokeStyle = "rgba(150, 240, 230, 0.35)";
    ctx.beginPath();
    ctx.ellipse(0, 0, w * 0.9, h * 0.9, 0, 1.6, 2.8);
    ctx.stroke();
  }

  // the shine at the top left, and a small one at the bottom right
  ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
  ctx.beginPath();
  ctx.ellipse(-w * 0.38, -h * 0.42, max(0.8, w * 0.26), max(0.5, h * 0.14), -0.6, 0, TWO_PI);
  ctx.fill();
  if (r > 3) {
    ctx.fillStyle = "rgba(255, 255, 255, 0.5)";
    ctx.beginPath();
    ctx.arc(w * 0.38, h * 0.4, r * 0.08, 0, TWO_PI);
    ctx.fill();
  }
  ctx.restore();
}

// GRAVITY: a new flake of food, still (vy = 0, its falling speed) until gravity gets it going.
// sway makes each one drift side to side in its own time.
function newFood(x, y) {
  return { x: x, y: y, vy: 0, sway: random(TWO_PI) };
}

// THE CLAM: where its middle is (for clicks and splashes).
function clamMiddle() {
  return { x: clam.x, y: height - 14 - clam.h * 0.3 };
}

// THE CLAM: opens for about 4 seconds, then rests closed for about 3, over and over. It opens slowly and
// snaps shut quickly, like a real one.
function updateClam() {
  if (frameCount > clam.nextOpen) {
    clam.openUntil = frameCount + 240;
    clam.nextOpen = frameCount + 240 + 180;
    clam.bubbled = false;
  }
  let wantOpen = frameCount < clam.openUntil && frameCount > clam.shutUntil;
  clam.open = lerp(clam.open, wantOpen ? 1 : 0, wantOpen ? 0.04 : 0.2);

  // once it's wide open, a few bubbles float up out of it (once each time it opens)
  if (clam.open > 0.8 && !clam.bubbled) {
    clam.bubbled = true;
    let m = clamMiddle();
    for (let i = 0; i < 4; i++) specks.push({ x: m.x + random(-8, 8), y: m.y - 10 - i * 8, r: random(3, 6), speed: random(0.6, 1.1) });
    bloops(4, 1.3, 0.08); // BUBBLE SOUNDS
  }
}

// a point on a curve with 4 control points (t from 0 to 1), for the clam's ridges
function curvePoint(a, b, c, d, t) {
  let u = 1 - t;
  return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
}

// THE CLAM, from the side: the hinge on the left, the bottom shell like a bowl, the top shell like a lid
// that tips up around the hinge. Between them: its pale pink inside and a glowing pearl.
function showClam() {
  let w = clam.w;
  let h = clam.h;
  let ctx = drawingContext;
  push();
  translate(clam.x - w / 2, height - 14 - h * 0.3); // (0, 0) is now the hinge; the shells meet along y = 0
  ctx.save();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = "rgba(90, 50, 60, 0.8)";

  // one shell: down (the bowl, 1) or up (the lid, -1), with ridges fanning out from the hinge
  let shell = (way, depth) => {
    let c1 = [w * 0.1, way * h * depth];
    let c2 = [w * 0.85, way * h * (depth + 0.1)];
    let shade = ctx.createLinearGradient(0, 0, 0, way * h * depth);
    shade.addColorStop(0, "rgb(250, 214, 205)");
    shade.addColorStop(1, "rgb(214, 150, 150)");
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(c1[0], c1[1], c2[0], c2[1], w, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.save();
    ctx.strokeStyle = "rgba(160, 95, 100, 0.55)";
    for (let k = 1; k < 7; k++) {
      let t = k / 7;
      ctx.beginPath();
      ctx.moveTo(w * 0.06, 0);
      ctx.lineTo(curvePoint(0, c1[0], c2[0], w, t), curvePoint(0, c1[1], c2[1], 0, t) * 0.92);
      ctx.stroke();
    }
    ctx.restore();
  };

  shell(1, 0.7); // the bottom shell

  // inside: the pale pink lining and the pearl, which glows more the wider it opens
  if (clam.open > 0.05) {
    ctx.fillStyle = "rgba(255, 228, 232, 0.95)";
    ctx.beginPath();
    ctx.ellipse(w * 0.52, 0, w * 0.44, h * 0.35 * clam.open, 0, PI, TWO_PI);
    ctx.fill();
    ctx.save();
    ctx.shadowColor = "rgba(255, 255, 255, 0.9)";
    ctx.shadowBlur = 14 * clam.open;
    let pearl = ctx.createRadialGradient(w * 0.52, -h * 0.22, 1, w * 0.55, -h * 0.17, h * 0.3);
    pearl.addColorStop(0, "rgb(255, 255, 255)");
    pearl.addColorStop(1, "rgb(222, 215, 235)");
    ctx.fillStyle = pearl;
    ctx.beginPath();
    ctx.arc(w * 0.55, -h * 0.17, h * 0.27, 0, TWO_PI);
    ctx.fill();
    ctx.restore();
  }

  // the top shell, tipped open round the hinge
  ctx.save();
  ctx.rotate(-clam.open * 0.8);
  shell(-1, 0.85);
  ctx.restore();

  ctx.restore();
  pop();
}

// an affirmation in a bubble: round and see-through, with a shine
// BUBBLES: the same real-looking bubble as the little ones, stretched to fit the words. It's a little
// frosted inside so the words are easy to read through it.
function showBubble(b) {
  textSize(12);
  let w = max(40, textWidth(b.text) + 26);
  let h = 34;
  let ctx = drawingContext;
  ctx.save();
  ctx.fillStyle = "rgba(255, 255, 255, 0.28)";
  ctx.beginPath();
  ctx.ellipse(b.x, b.y, w / 2 - 2, h / 2 - 2, 0, 0, TWO_PI);
  ctx.fill();
  ctx.restore();
  realBubble(b.x, b.y, w / 2, h / 2, b.wobble);
  noStroke();
  fill(20, 50, 80);
  textAlign(CENTER, CENTER);
  text(b.text, b.x, b.y + 1);
}

// IDEA 2: the nearest of some things (each with an x and a y) to a fish
function closest(f, things) {
  let best = things[0];
  for (let thing of things) {
    if (dist(f.x, f.y, thing.x, thing.y) < dist(f.x, f.y, best.x, best.y)) best = thing;
  }
  return best;
}

// the fish under the mouse, if there is one (the nearest)
function fishAt(x, y) {
  let found = null;
  for (let f of fish) {
    let d = dist(f.x, f.y, x, y);
    if (d < f.personality.size * 0.6 && (!found || d < dist(found.x, found.y, x, y))) found = f;
  }
  return found;
}

function mousePressed() {
  startSound(); // BUBBLE SOUNDS: allowed from the first click
  // only clicks in the pond (not on the buttons)
  if (mouseX < 0 || mouseX > width || mouseY < 0 || mouseY > height) return;

  // pet: the fish you touch is happy, and blows you a bubble with an affirmation in it (IDEA 1)
  if (mode === "pet") {
    // THE CLAM: petting it opens it, and its pearl blows you an affirmation
    let m = clamMiddle();
    if (dist(mouseX, mouseY, m.x, m.y) < clam.w * 0.6) {
      clam.openUntil = frameCount + 240;
      clam.nextOpen = frameCount + 420;
      clam.shutUntil = 0;
      clam.bubbled = false;
      bubbles.push({ x: m.x, y: m.y - 30, text: random(AFFIRMATIONS), born: frameCount, wobble: random(10) });
      bloop(1.8, 0.14); // BUBBLE SOUNDS
      return;
    }
    let f = fishAt(mouseX, mouseY);
    if (f) {
      f.beHappy(random(AFFIRMATIONS));
      petted.add(f); // LEVELS
    }
  }

  // feed: a few flakes, where you clicked (IDEA 2: something new to swim to)
  if (mode === "feed") {
    for (let i = 0; i < 3; i++) foods.push(newFood(mouseX + random(-12, 12), mouseY + random(-6, 6)));
    bloops(2, 2, 0.08); // BUBBLE SOUNDS: a low plop as the food goes in
  }

  // splash: rings on the water, and the fish nearby dart off (IDEA 2: the splash is their target),
  // then they're dizzy for a bit (IDEA 1)
  if (mode === "splash") {
    let at = { x: mouseX, y: mouseY };
    splashes.push({ x: mouseX, y: mouseY, age: 0 });
    bloops(6, 0.9, 0.12); // BUBBLE SOUNDS: a burst of bubbles
    // THE CLAM: a splash nearby snaps it shut for a couple of seconds
    let m = clamMiddle();
    if (dist(m.x, m.y, at.x, at.y) < 150) clam.shutUntil = frameCount + 120;
    for (let f of fish) {
      if (dist(f.x, f.y, at.x, at.y) < 150) {
        f.state = STATES.darting;
        f.splashedAt = at;
      }
    }
  }
}

function keyPressed() {
  startSound(); // BUBBLE SOUNDS: allowed from the first key, too
  if (key === "m" || key === "M") muted = !muted; // BUBBLE SOUNDS: M mutes and unmutes
  // LEVELS: R starts again from level 1
  if (key === "r" || key === "R") {
    level = 0;
    eaten = 0;
    petted = new Set();
    levelDoneAt = -1;
  }
  if (key === "1") setMode("pet");
  if (key === "2") setMode("feed");
  if (key === "3") setMode("splash");
  // IDEA 2: F drops food where the mouse is (somewhere random if the mouse isn't over the pond)
  if (key === "f" || key === "F") {
    let inside = mouseX > 0 && mouseX < width && mouseY > 0 && mouseY < height;
    foods.push(inside ? newFood(mouseX, mouseY) : newFood(random(20, width - 20), 30));
    bloop(2, 0.08); // BUBBLE SOUNDS: a low plop
  }
  // BONUS: C gives every fish a new personality while it runs. Nothing else has to change.
  if (key === "c" || key === "C") {
    for (let f of fish) f.personality = randomPersonality();
  }
}

class Fish {
  constructor(x, y, personality) {
    this.x = x;
    this.y = y;
    this.personality = personality;
    this.state = STATES.wandering;
    this.heading = random(TWO_PI); // which way it's swimming while it wanders
    this.facing = 1; // 1: facing right, -1: facing left
    this.tilt = 0;

    // LOOKS: every fish looks a bit different from the others, even with the same personality: its own
    // tail, pattern, body shape and a small shift in colour. It belongs to the fish, not the personality,
    // so a fish keeps its look when C gives it a new personality.
    this.look = {
      tail: random(["forked", "round", "fan"]),
      pattern: random(["plain", "spots", "band", "lines", "twoTone"]),
      long: random(0.9, 1.15), // longer or shorter
      tall: random(0.88, 1.12), // taller or slimmer
      shift: [random(-30, 30), random(-30, 30), random(-30, 30)], // a little more red, green or blue
      spots: Array.from({ length: 6 }, () => [random(-0.3, 0.3), random(-0.2, 0.2), random(0.04, 0.08)]),
    };
  }

  // IDEA 1 (a state): the way in to happy, from a pet or a meal. It blows a bubble (with words, if
  // there are some), and after about two seconds it swims on.
  beHappy(words) {
    this.state = STATES.happy;
    this.happyUntil = frameCount + 120;
    let mouth = this.x + this.facing * this.personality.size * 0.5;
    if (words) bubbles.push({ x: mouth, y: this.y - 24, text: words, born: frameCount, wobble: random(10) });
    else for (let i = 0; i < 3; i++) specks.push({ x: mouth + random(-4, 4), y: this.y - i * 8, r: random(3, 6), speed: random(0.6, 1) });
    // BUBBLE SOUNDS: one big bloop for a bubble with words in it, a little stream for the small ones
    if (words) bloop(1.8, 0.14);
    else bloops(3, 1, 0.1);
  }

  update(target) {
    let [px, py] = [this.x, this.y];
    let d = dist(this.x, this.y, target.x, target.y);

    switch (this.state) {
      // swimming about: a gentle heading that turns a little, and turns back from the edges
      case STATES.wandering:
        this.heading += random(-0.08, 0.08);
        if (this.x < 40) this.heading = lerpAngle(this.heading, 0, 0.1);
        if (this.x > width - 40) this.heading = lerpAngle(this.heading, PI, 0.1);
        if (this.y < 50) this.heading = lerpAngle(this.heading, HALF_PI, 0.1);
        if (this.y > height - 50) this.heading = lerpAngle(this.heading, -HALF_PI, 0.1);
        this.x += cos(this.heading) * 0.9;
        this.y += sin(this.heading) * 0.5;
        if (d < 100) {
          this.state = STATES.chasing;
        }
        break;

      case STATES.chasing:
        this.personality.chase(this, target); // "you're a personality: how do I chase?"
        if (d > 150) {
          this.state = STATES.wandering;
        }
        break;

      // darting off from a splash, the starter's flee: each personality its own speed
      case STATES.darting:
        this.personality.flee(this, target);
        // IDEA 1 (a state): the way in to dizzy. Once it's far enough away, it doesn't go straight back
        // to wandering: it's dizzy for about two seconds (120 frames) first.
        if (d > 160) {
          this.state = STATES.dizzy;
          this.dizzyUntil = frameCount + 120;
          this.spin = random(TWO_PI);
        }
        break;

      // IDEA 1 (a state): dizzy. It swims round in little loops, a bit wobbly, and follows nothing. The
      // way out: when the time is up, it wanders again.
      case STATES.dizzy:
        this.spin += 0.2;
        this.x += cos(this.spin) * 2 + random(-0.5, 0.5);
        this.y += sin(this.spin) * 1.2 + random(-0.5, 0.5);
        if (frameCount > this.dizzyUntil) {
          this.state = STATES.wandering;
        }
        break;

      // IDEA 1 (a state): happy. It wiggles where it is. The way out: after a while, it wanders again.
      case STATES.happy:
        this.x += sin(frameCount * 0.4) * 0.6;
        this.y += cos(frameCount * 0.2) * 0.3;
        if (frameCount > this.happyUntil) {
          this.state = STATES.wandering;
        }
        break;
    }

    this.x = constrain(this.x, 25, width - 25);
    this.y = constrain(this.y, 35, height - 30);

    // which way it faces, and how much it tilts, from how it moved
    let dx = this.x - px;
    let dy = this.y - py;
    if (abs(dx) > 0.15) this.facing = dx > 0 ? 1 : -1;
    this.tilt = lerp(this.tilt, constrain(dy * 0.25, -0.5, 0.5), 0.15);
  }

  // A fish: a real fish shape (not an oval), darker on its back and pale on its belly, with scales, a shine,
  // see-through fins with lines in them, a forked tail that bends as it swims, and an eye that glints.
  // Orbiters are little angelfish: taller, with tall fins and stripes. Happy, it smiles and blushes;
  // dizzy, its eye rolls and stars circle over it.
  // The body and tail use the canvas's own curve commands (drawingContext), because p5 2's bezierVertex()
  // works differently from the older one; ctx.save() and ctx.restore() keep them from upsetting p5's colours.
  show(target) {
    // BONUS: the size comes from the personality, like the colour
    let s = this.personality.size;
    let look = this.look; //LOOKS: this fish's own tail, pattern, shape and colour shift
    let colour = this.personality.colour.map((c, i) => constrain(c + look.shift[i], 0, 255));
    let dark = colour.map((c) => c * 0.62); //its back, fins and tail
    let belly = colour.map((c) => c * 0.45 + 140); //a paler version, for underneath
    let angel = this.personality.stripes; //the Orbiter: a little angelfish
    let tall = (angel ? 1.3 : 1) * look.tall; //how tall its body is, compared with an ordinary fish

    //the swish: faster when it darts, or wiggles when happy
    let wagSpeed = this.state === STATES.darting ? 0.7 : this.state === STATES.happy ? 0.45 : 0.18;
    let swing = sin(frameCount * wagSpeed + this.x * 0.03); //-1 to 1
    let bend = swing * s * 0.13; //how far the tail bends up or down
    let rgba = (c, a) => "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + a + ")";
    let outline = "rgba(20, 40, 60, 0.8)";

    push();
    translate(this.x, this.y);
    scale(this.facing, 1);
    rotate(this.tilt * this.facing);
    scale(look.long, 1); //LOOKS: a longer or shorter fish
    let ctx = drawingContext;
    ctx.save();
    ctx.lineWidth = 1.2;
    ctx.lineJoin = "round";
    ctx.strokeStyle = outline;

    // the tail, bending with the swish. LOOKS: each fish has one of 3 kinds.
    ctx.fillStyle = rgba(dark, 0.9);
    ctx.beginPath();
    ctx.moveTo(-s * 0.36, -s * 0.05);
    if (look.tail === "forked") {
      //two pointed lobes with a notch between them
      ctx.quadraticCurveTo(-s * 0.56, -s * 0.08 + bend * 0.5, -s * 0.82, -s * 0.34 * tall + bend); //out to the top tip
      ctx.quadraticCurveTo(-s * 0.68, -s * 0.06 + bend, -s * 0.64, bend * 0.9); //in to the notch
      ctx.quadraticCurveTo(-s * 0.68, s * 0.06 + bend, -s * 0.82, s * 0.34 * tall + bend); //out to the bottom tip
    } else if (look.tail === "round") {
      //one rounded paddle, like a goldfish's
      ctx.quadraticCurveTo(-s * 0.5, -s * 0.26 * tall + bend * 0.5, -s * 0.72, -s * 0.2 * tall + bend);
      ctx.quadraticCurveTo(-s * 0.86, bend, -s * 0.72, s * 0.2 * tall + bend);
    } else {
      //a wide fan with a straight, slightly wavy edge
      ctx.lineTo(-s * 0.78, -s * 0.32 * tall + bend);
      ctx.quadraticCurveTo(-s * 0.74, bend, -s * 0.78, s * 0.32 * tall + bend);
    }
    ctx.quadraticCurveTo(-s * 0.56, s * 0.08 + bend * 0.5, -s * 0.36, s * 0.05);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    //lines in the tail, fanning out
    ctx.strokeStyle = rgba(colour, 0.6);
    for (let k = -2; k <= 2; k++) {
      ctx.beginPath();
      ctx.moveTo(-s * 0.4, 0);
      ctx.lineTo(-s * 0.72, k * s * 0.11 * tall + bend * 0.95);
      ctx.stroke();
    }

    // the fin on top (tall on an angelfish), and the one underneath: see-through, with lines in them
    let topFin = angel ? 0.72 : 0.44;
    let underFin = angel ? 0.62 : 0.36;
    ctx.fillStyle = rgba(dark, 0.7);
    ctx.strokeStyle = outline;
    ctx.beginPath();
    ctx.moveTo(-s * 0.26, -s * 0.2 * tall);
    ctx.quadraticCurveTo(-s * 0.22, -s * topFin, -s * 0.38 + swing * 2, -s * topFin); //swept back, swaying a little
    ctx.quadraticCurveTo(-s * 0.02, -s * topFin * 0.8, s * 0.14, -s * 0.26 * tall);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-s * 0.2, s * 0.2 * tall);
    ctx.quadraticCurveTo(-s * 0.18, s * underFin, -s * 0.32 - swing * 2, s * underFin);
    ctx.quadraticCurveTo(-s * 0.04, s * underFin * 0.75, s * 0.06, s * 0.24 * tall);
    ctx.fill();
    ctx.stroke();

    // the body: round at the front, narrowing to the tail
    let body = () => {
      ctx.beginPath();
      ctx.moveTo(-s * 0.4, -s * 0.06);
      ctx.bezierCurveTo(-s * 0.22, -s * 0.34 * tall, s * 0.28, -s * 0.36 * tall, s * 0.5, -s * 0.03);
      ctx.quadraticCurveTo(s * 0.53, 0, s * 0.5, s * 0.03); //the nose
      ctx.bezierCurveTo(s * 0.28, s * 0.34 * tall, -s * 0.22, s * 0.3 * tall, -s * 0.4, s * 0.06);
      ctx.closePath();
    };
    //dark back, its own colour in the middle, a pale belly
    let shade = ctx.createLinearGradient(0, -s * 0.34 * tall, 0, s * 0.32 * tall);
    shade.addColorStop(0, rgba(dark, 1));
    shade.addColorStop(0.45, rgba(colour, 1));
    shade.addColorStop(1, rgba(belly, 1));
    ctx.fillStyle = shade;
    body();
    ctx.fill();

    //everything drawn now stays inside the body: scales, stripes, the gill and a shine
    ctx.save();
    body();
    ctx.clip();
    ctx.strokeStyle = rgba(dark, 0.45);
    ctx.lineWidth = 1;
    for (let row = -2; row <= 2; row++) {
      for (let col = 0; col < 5; col++) {
        ctx.beginPath();
        ctx.arc(-s * 0.3 + col * s * 0.11 + (row % 2) * s * 0.055, row * s * 0.09 * tall, s * 0.06, -HALF_PI, HALF_PI);
        ctx.stroke();
      }
    }
    if (angel) {
      //an angelfish's dark stripes, top to bottom
      ctx.fillStyle = "rgba(40, 30, 60, 0.55)";
      for (let x of [-s * 0.2, s * 0.06]) ctx.fillRect(x, -s * 0.5, s * 0.07, s);
    } else if (look.pattern === "spots") {
      //LOOKS: dark spots, each fish's in its own places
      ctx.fillStyle = rgba(dark, 0.7);
      for (let [x, y, r] of look.spots) {
        ctx.beginPath();
        ctx.arc(x * s, y * s * tall, r * s, 0, TWO_PI);
        ctx.fill();
      }
    } else if (look.pattern === "band") {
      //LOOKS: one wide pale band round its middle
      ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
      ctx.fillRect(-s * 0.08, -s * 0.5, s * 0.12, s);
    } else if (look.pattern === "lines") {
      //LOOKS: thin dark lines from nose to tail
      ctx.strokeStyle = rgba(dark, 0.6);
      ctx.lineWidth = max(1, s * 0.025);
      for (let y of [-0.1, 0, 0.1]) {
        ctx.beginPath();
        ctx.moveTo(-s * 0.4, y * s * tall);
        ctx.lineTo(s * 0.45, y * s * tall * 0.6);
        ctx.stroke();
      }
    } else if (look.pattern === "twoTone") {
      //LOOKS: a different-coloured back half, like a two-tone fish
      ctx.fillStyle = rgba([colour[2], colour[0], colour[1]], 0.45);
      ctx.fillRect(-s * 0.5, -s * 0.5, s * 0.35, s);
    }
    ctx.strokeStyle = rgba(dark, 0.8); //the gill
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(s * 0.08, 0, s * 0.18 * tall, -0.9, 0.9);
    ctx.stroke();
    ctx.fillStyle = "rgba(255, 255, 255, 0.35)"; //the shine along its back
    ctx.beginPath();
    ctx.ellipse(s * 0.04, -s * 0.17 * tall, s * 0.22, s * 0.045, -0.08, 0, TWO_PI);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = outline; //the outline, on top
    ctx.lineWidth = 1.2;
    body();
    ctx.stroke();

    // the side fin, flapping
    ctx.save();
    ctx.translate(s * 0.04, s * 0.08);
    ctx.rotate(0.5 + sin(frameCount * 0.25) * 0.3);
    ctx.fillStyle = rgba(dark, 0.4); //see-through, so it doesn't look like a dark spot on its side
    ctx.strokeStyle = rgba(dark, 0.8);
    ctx.beginPath();
    ctx.ellipse(-s * 0.08, 0, s * 0.11, s * 0.045, 0, 0, TWO_PI);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.restore();

    // the eye
    let ex = s * 0.27;
    let ey = -s * 0.07;
    stroke(20, 40, 60);
    strokeWeight(1.2);
    if (this.state === STATES.happy) {
      // a smiling eye, and a blush
      noFill();
      strokeWeight(1.6);
      arc(ex, ey + s * 0.02, s * 0.12, s * 0.1, PI, TWO_PI);
      noStroke();
      fill(255, 140, 160, 160);
      ellipse(ex - s * 0.02, ey + s * 0.12, s * 0.12, s * 0.06);
    } else {
      fill(255);
      circle(ex, ey, s * 0.17);
      // IDEA 1 (a state): dizzy looks different: the eye rolls round and round
      let look = this.state === STATES.dizzy ? frameCount * 0.3 : atan2(target.y - this.y, (target.x - this.x) * this.facing);
      let px = ex + cos(look) * s * 0.03;
      let py = ey + sin(look) * s * 0.03;
      noStroke();
      fill(...dark); //the coloured ring round the pupil
      circle(px, py, s * 0.11);
      fill(0);
      circle(px, py, s * 0.065);
      fill(255); //the glint
      circle(px + s * 0.018, py - s * 0.018, s * 0.03);
    }
    // the mouth
    stroke(20, 40, 60);
    strokeWeight(1.2);
    noFill();
    arc(s * 0.46, s * 0.04, s * 0.08, s * 0.08, this.state === STATES.happy ? 0 : HALF_PI, this.state === STATES.happy ? PI : PI + HALF_PI);
    pop();

    // IDEA 1 (a state): little stars circling over a dizzy fish
    if (this.state === STATES.dizzy) {
      noStroke();
      fill(250, 220, 80);
      for (let i = 0; i < 3; i++) {
        let a = frameCount * 0.1 + (i * TWO_PI) / 3;
        star(this.x + cos(a) * s * 0.5, this.y - s * 0.55 + sin(a) * s * 0.15, 3.5);
      }
    }
  }
}

// turns an angle a little towards another, the short way round
function lerpAngle(a, b, t) {
  let diff = atan2(sin(b - a), cos(b - a));
  return a + diff * t;
}

// IDEA 1: a little four-pointed star, for the dizzy look
function star(x, y, r) {
  beginShape();
  for (let i = 0; i < 8; i++) {
    let a = (i * TWO_PI) / 8;
    let reach = i % 2 === 0 ? r * 2 : r * 0.6;
    vertex(x + cos(a) * reach, y + sin(a) * reach);
  }
  endShape(CLOSE);
}
