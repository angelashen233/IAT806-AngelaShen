// FINAL2: The Bench and the Butterflies
// Someone is resting on a bench with a beautiful view. They're empty and tired. What you share becomes a
// butterfly that lands on them and pours in a layer of sand. They talk with you, get their energy back,
// and in the end they get up and walk off into the day. The butterflies stay for the next visitor to find.
//
// Landscape.js: the view. Watercolor.js: the paint under the lines. Tree.js: the trees and the wind. Sitter.js: the person. Butterfly.js: one answer. Garden.js: saves the answers.
// Replies.js: what the person says back. Diary.js: their diary, a page for each layer of sand. Music.js: the music, which brightens as they do.
// moments (below): practising what to say. findings: the research, in general terms. The page's words about it are in index.html.

let landscape;
let sitter;
let garden;
let butterflies = [];
let chosen = null; // the butterfly being read
let hoverOn = null;
let saying = ""; // what the person is saying


// people who have asked their computer for less movement get a still picture
let calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// --- looking around --------------------------------------------------------
// The camera turns left and right (yaw, -1 to 1) and looks up (pitch, 0 to 1). Drag the view, use the arrow
// keys when it's focused, or the buttons under it. The near things move more than the far ones (Landscape.js).
let cam = { yaw: 0, pitch: 0, toYaw: 0, toPitch: 0, walk: 1, toWalk: 1 };

// --- walking forward ---------------------------------------------------------
// You can walk forward into the view (and back), or zoom in: the + and − buttons, the + and − keys, or
// pinching on a trackpad. Each layer comes closer by how near it is: the grass and the trees close by grow
// fast, the forest round the clearing less, and the mountains and clouds hardly at all, the way they do
// when you really walk towards them. walk: 1 where you started, up to WALK_MAX.
const WALK_MAX = 2.4;

function walk(by) {
  cam.toWalk = constrain(cam.toWalk + by, 1, WALK_MAX);
}

// how much bigger a layer at this depth is, walked in this far
function walkScale(depth = 1) {
  return 1 + (cam.walk - 1) * depth ** 3;
}

// what you walk towards: the middle of the view, a little below the far shore
function walkFocus() {
  return [width / 2, height * 0.62];
}

// a point on a layer at this depth, where it is on the screen walked in this far (or back, with undo)
function walked(depth, x, y, undo = false) {
  let [cx, cy] = walkFocus();
  let s = walkScale(depth);
  if (undo) s = 1 / s;
  return [cx + (x - cx) * s, cy + (y - cy) * s];
}

// brings the drawing that follows closer, for a layer at this depth (in a push() and pop())
function walkInto(depth) {
  let s = walkScale(depth);
  if (s === 1) return;
  let [cx, cy] = walkFocus();
  translate(cx, cy);
  scale(s);
  translate(-cx, -cy);
}
let press = null; // where a press on the view started, to tell a click from a drag

// how many whole turns you can look round each way (the world is grown that wide: World.js)
const YAW_MAX = 2;

// how far a whole turn, or a whole look up, moves the near things
function panX() {
  return max(width * 0.6, 320);
}
function panY() {
  return height * 0.75;
}

// how far a layer at this depth is moved on the screen right now
function lookShift(depth = 1) {
  return [-cam.yaw * panX() * depth, cam.pitch * panY()];
}

// from the near layer (where the bench, the butterflies and the trees are) to the screen, and back
// (walked in, the near layer is also bigger, about walkFocus())
function toScreen(x, y) {
  let [sx, sy] = lookShift();
  let [cx, cy] = walkFocus();
  let s = walkScale(1);
  return [cx + (x + sx - cx) * s, cy + (y + sy - cy) * s];
}
function fromScreen(x, y) {
  let [sx, sy] = lookShift();
  let [cx, cy] = walkFocus();
  let s = walkScale(1);
  return [cx + (x - cx) / s - sx, cy + (y - cy) / s - sy];
}

// The meadow goes all the way round, like a circle: look past the far right and you come back in from the
// far left, and keep going to find them again. At the place where it joins, the view turns through a
// moment of mist (paper), as if you'd turned round on the spot.
let turnedAt = -1e6; // when the view last went round the join, in milliseconds
function wrapYaw(yaw) {
  if (yaw <= YAW_MAX && yaw >= -YAW_MAX) return yaw;
  let round = yaw > YAW_MAX ? -2 * YAW_MAX : 2 * YAW_MAX;
  // the camera jumps with it, so it doesn't sweep all the way back across (but never past the painted edge)
  cam.yaw = constrain(cam.yaw + round, -YAW_MAX - 0.1, YAW_MAX + 0.1);
  if (press) press.yaw += round;
  turnedAt = millis();
  return yaw + round;
}

function showTurning() {
  let t = (millis() - turnedAt) / 650;
  if (t >= 1) return;
  noStroke();
  fill(...PAPER, 255 * (1 - t) * (1 - t));
  rect(0, 0, width, height);
}

// look somewhere: by how much, or straight back to them
function look(yaw, pitch, absolute = false) {
  cam.toYaw = absolute ? yaw : wrapYaw(cam.toYaw + yaw);
  cam.toPitch = constrain(absolute ? pitch : cam.toPitch + pitch, 0, 1);
  // cards opened on the view would be left behind
  if (!el("reading").classList.contains("in-list")) openButterfly(null);
  openResearch(null);
  el("cone").hidden = true;
}

function moveCamera() {
  let ease = calm ? 1 : 0.09;
  cam.yaw += (cam.toYaw - cam.yaw) * ease;
  cam.pitch += (cam.toPitch - cam.pitch) * ease;
  if (abs(cam.toYaw - cam.yaw) < 0.0005) cam.yaw = cam.toYaw;
  if (abs(cam.toPitch - cam.pitch) < 0.0005) cam.pitch = cam.toPitch;
  cam.walk += (cam.toWalk - cam.walk) * (calm ? 1 : 0.06); // a little slower: it's a walk
  if (abs(cam.toWalk - cam.walk) < 0.0005) cam.walk = cam.toWalk;
  // the way back only shows once they're out of sight (behind the chat panel counts as out of sight)
  let [bx, by] = toScreen(sitter.x(), sitter.y());
  let away = bx < 30 || bx > chatPanelEdge() - 30 || by < 0 || by > height - 10;
  if (el("look-back").hidden === away) el("look-back").hidden = !away;
  // and you can only tell them something when you're facing them (final2.css hides the box otherwise),
  // unless you've started writing: then it stays, so your words don't vanish
  let hide = away && !el("inspires").value.trim();
  if (document.body.classList.contains("turned-away") !== hide) {
    document.body.classList.toggle("turned-away", hide);
    if (hide && document.activeElement?.closest("#form")) document.activeElement.blur();
  }
}

// where the chat panel's left edge is on the view (or the view's right edge, when the chat is under it).
// Measured once, and again after a resize, not every frame: measuring makes the browser lay the page out.
let panelEdge = null;
function chatPanelEdge() {
  if (panelEdge === null) {
    if (document.body.classList.contains("intro") || el("chat").classList.contains("collapsed")) return width; // the chat isn't shown yet, or is folded away
    let panel = el("chat").getBoundingClientRect();
    let view = el("sketch-holder").getBoundingClientRect();
    panelEdge = panel.width && panel.left > view.left && panel.top < view.bottom ? panel.left - view.left : width;
  }
  return panelEdge;
}

// --- breathing ---------------------------------------------------------
// The person, the mountains and the sun all share one slow breath: 4 seconds in, 6 seconds out.
// "Breathe with them" adds words to it, for six breaths (a minute). Nobody has to hold their breath.
let breathIn = 4000;
let breathOut = 6000;
let breaths = 6;
let breathStart = 0; // when the first breath began, in milliseconds
let breathing = false; // true while someone is breathing along

// 0 is empty, 1 is full
function breath() {
  if (calm) return 0;
  let t = (millis() - breathStart) % (breathIn + breathOut);
  return t < breathIn ? (1 - cos((PI * t) / breathIn)) / 2 : (1 + cos((PI * (t - breathIn)) / breathOut)) / 2;
}

function breathe(start) {
  breathing = start;
  if (start) breathStart = millis();
  el("breathe").textContent = start ? "Stop" : "Breathe with them";
  el("breathe-note").hidden = !start;
  if (start) el("sketch-holder").scrollIntoView({ block: "nearest", behavior: calm ? "auto" : "smooth" });
  if (start) chat("note", "Six slow breaths together. Go at your own pace, or only watch.");
}

function breathWords() {
  let t = millis() - breathStart;
  let whole = breathIn + breathOut;
  if (t > breaths * whole + 5000) breathe(false);
  if (t > breaths * whole) return "That's all. Stay as long as you like.";
  return t % whole < breathIn ? "Breathe in" : "and slowly out";
}

// Words that might mean someone is in real danger. Their answer isn't saved straight away: the page shows
// where to find help, and asks what they'd like to do.
let distress =
  /\b(kill(ing)? myself|suicid\w*|end(ing)? (my|it all|my own) ?(life)?|want(ed)? to die|wanna die|hurt(ing)? myself|self[- ]?harm\w*|no reason to (live|continue)|don'?t want to (be here|live|continue)|(don'?t|didn'?t) choose to live|nothing (inspires|keeps) me)\b|^\W*(nothing|no ?one|nobody)( (really|at all|anymore|any more|right now|now))*\W*$/i;

// Practising what to say to a friend. Each choice is [what you say, what they say back, why].
// It comes from the questions in my notes: can you change someone's mind only by telling them they matter?
let moments = [
  {
    says: "Sorry I haven't replied. I've just been tired. It's nothing.",
    choices: [
      ["You matter so much to me.", "That's kind. I don't really feel it, though.", "It's a good thing to say. On its own, it can be hard for someone to believe when they feel empty. It lands better after they've felt heard."],
      ["Tired how? I've got time.", "Like everything is heavy. I haven't told anyone that.", "An open question, and time to answer it, shows you want to know."],
      ["Cheer up, it'll pass!", "Yeah. Probably.", "It's meant well, but it can close the conversation. You can always come back and ask again."],
    ],
  },
  {
    says: "Sometimes I don't see the point of any of it.",
    choices: [
      ["Are you thinking about suicide?", "…Sometimes. I was scared to say it.", "Asking directly is all right. A review of the research found no significant rise in suicidal thoughts from being asked, and talking may even reduce them."],
      ["But you have so much to live for!", "I know. That makes me feel worse.", "Giving someone your reasons can feel like an argument. Listen for theirs instead."],
      ["That sounds really heavy. I'm glad you told me.", "Thanks for not panicking.", "Staying calm and listening helps them keep talking. The next step is to ask directly about suicide, so you know how to help."],
    ],
  },
  {
    says: "I don't want to be a burden to you.",
    choices: [
      ["I promise I won't tell anyone.", "Okay.", "It's better not to promise this. You may need to bring in help to keep them safe, and you can be honest about that."],
      ["Could we call or text 9-8-8 together? I'll stay with you.", "Together? Okay. I think I could do that.", "Being there and helping them connect with support means neither of you carries it alone. If they're in danger right now, call 9-1-1 and stay with them."],
      ["What has helped you get through a day like this before?", "My sister's terrible jokes, honestly. I miss her.", "That's their own reason, and it's easier to believe than one you hand them. Then help them reach people and support, like their sister and 9-8-8."],
    ],
  },
];
let moment = 0;

// The research, generalized: no names, no methods, nobody's private words.
// Each one says what was found, how far it can be trusted, and something that can help.
let findings = {
  feeling: {
    title: "Feeling can be louder than thinking",
    text: "In one study, 205 people read made-up stories about suicide and rated what they thought was going on inside each person, from 1 to 7. They rated feeling higher than thinking.",
    bars: [
      ["Feeling", 4.62],
      ["Acting", 4.61],
      ["Thinking", 3.25],
    ],
    limit: "These are people's ideas about imagined stories, not measurements of anyone in crisis.",
    help: "When a feeling is that loud, you don't have to think your way out of it alone. Sitting with someone, or calling, gives thinking time to catch up.",
  },
  spill: {
    title: "One hurt can spill over everything",
    text: "A researcher read a diary kept for fifteen years by someone who later died by suicide. When the writer mentioned being hurt in love, he often went straight on to put down his own work, as if one hurt proved everything else was worthless.",
    limit: "This is one person's diary, read by one researcher. It can't tell us about everyone.",
    help: "One bad thing isn't a verdict on all of you. A friend can often see the parts that are still good when you can't.",
  },
  sound: {
    title: "Sounding fine isn't always being fine",
    text: "In a second study of the same diary, the writing in the last year used more positive words, and turned more towards himself.",
    limit: "It's still one person. Most people who sound happier really are happier.",
    help: "If you're worried about someone, it's all right to ask them directly. Talking openly about suicide makes it easier for people to ask for help.",
  },
  causes: {
    title: "There is never only one reason",
    text: "Suicide doesn't have a single cause. Many things come together, and that means many things can help: people, rest, treatment, safety, time.",
    limit: "This comes from the guidance of 9-8-8, Canada's Suicide Crisis Helpline.",
    help: "Suicide is preventable, and people do come through. Help doesn't have to fix everything to change something.",
  },
};

function setup() {
  let holder = el("sketch-holder");
  let canvas = createCanvas(holder.clientWidth, canvasHeight());
  canvas.parent("sketch-holder");
  // a press on the view: a click if it stays put, a look around if it's dragged
  canvas.mousePressed(() => {
    if (landscape.job && !landscape.jobQuiet) return; // still being painted: nothing to touch yet
    press ={ x: mouseX, y: mouseY, yaw: cam.toYaw, pitch: cam.toPitch, dragged: false };
  });
  frameRate(60);
  pixelDensity(Math.min(2, window.devicePixelRatio || 1)); // sharp ink on a Retina screen, while it can keep up (tuneDensity)

  landscape = new Landscape();
  sitter = new Sitter();
  garden = new Garden();
  repaint(true); // painted behind the landing card, a little each frame, so Begin answers straight away
  // what earlier visitors shared is already in the meadow
  for (let entry of garden.entries) butterflies.push(new Butterfly(entry, false));

  setUpPage();
  updatePage();
}

// which person is on the bench: before the sketch starts, the one still getting their energy back
function whoNow() {
  return sitter.who ?? floor(garden.entries.length / sitter.toFill);
}

// paints the view again: the colour, and whose view it is
function repaint(slowly = false) {
  landscape.paint(morning(), whoNow(), slowly);
  el("ask").textContent = askNow();
}

// each new person on the bench asks one of the poem's questions (Intro.js)
function askNow() {
  return QUESTIONS[whoNow() % QUESTIONS.length];
}

// the view fills the whole screen; on a narrow one, most of it, with the conversation under it (final2.css)
function canvasHeight() {
  return windowWidth >= 900 ? max(420, windowHeight) : constrain(windowHeight * 0.78, 380, 760);
}

// Repainting the view is the slow part, so it waits until the window has stopped changing size (dragging
// a window's edge, or a phone's address bar sliding away, sends dozens of these).
let resizing = null;
function windowResized() {
  let [w, h] = [el("sketch-holder").clientWidth, canvasHeight()];
  if (w === width && h === height) return;
  if (!el("reading").classList.contains("in-list")) openButterfly(null);
  openResearch(null);
  el("cone").hidden = true;
  resizeCanvas(w, h);
  panelEdge = null;
  clearTimeout(resizing);
  resizing = setTimeout(() => {
    repaint(true);
    placeWords();
  }, 250);
}

// How much colour the view has. Each person's view starts as a sketch, and every answer to them helps.
function morning() {
  let theirs = garden.entries.length - whoNow() * sitter.toFill;
  return constrain(theirs / sitter.toFill, 0, 1);
}

function mouseDragged() {
  if (!press) return;
  let [dx, dy] = [mouseX - press.x, mouseY - press.y];
  if (!press.dragged && dist(0, 0, dx, dy) < 7) return;
  if (!press.dragged) look(0, 0); // closes the cards
  press.dragged = true;
  // the world follows the hand: drag it right to look left, down to look up
  cam.toYaw = wrapYaw(press.yaw - dx / panX());
  cam.toPitch = constrain(press.pitch + dy / panY(), 0, 1);
  return false;
}

function mouseReleased() {
  if (!press) return;
  let wasDrag = press.dragged;
  press = null;
  if (wasDrag) return;
  let [mx, my] = fromScreen(mouseX, mouseY);
  let butterfly = butterflyAt(mx, my);
  let found = butterfly ? null : woodsAt(mx, my); // a cone, a leaf, a cloud or a tree (Woods.js)
  if (found?.kind !== "cloud") openResearch(null);
  openButterfly(butterfly);
  clickWoods(found);
}

let lastPointer = null;

// A Retina screen (a MacBook's) has four times the pixels to draw. If this computer can't keep the view
// smooth (most of three seconds' frames slower than 40 a second), the view is drawn a little less sharp:
// 2x, then 1.5x, then 1x. It only ever steps down, so it doesn't flicker back and forth.
let frameSamples = 0;
let slowFrames = 0;
let sampledFor = 0; // milliseconds
function tuneDensity() {
  if (document.hidden || pixelDensity() <= 1 || deltaTime > 500) return; // (a pause isn't slowness)
  frameSamples += 1;
  sampledFor += deltaTime;
  if (deltaTime > 1000 / 40) slowFrames += 1;
  if (sampledFor < 3000) return;
  if (slowFrames / frameSamples > 0.5) pixelDensity(max(1, pixelDensity() - 0.5));
  frameSamples = slowFrames = sampledFor = 0;
}

// Two fingers sideways on a trackpad (or Shift and the scroll wheel) turn the view, and going round the
// join works the same way. Up and down still scroll the page.
function mouseWheel(event) {
  let onView = mouseX >= 0 && mouseX <= width && mouseY >= 0 && mouseY <= height;
  if (!onView || document.body.classList.contains("intro") || (landscape.job && !landscape.jobQuiet)) return;
  // pinching on a trackpad (it comes as a wheel with Ctrl held), or Ctrl + the wheel: walk in and out
  if (event.ctrlKey) {
    walk(-event.deltaY * 0.012);
    return false;
  }
  if (abs(event.deltaX) <= abs(event.deltaY)) return;
  look(event.deltaX / panX(), 0);
  return false;
}

// It rains at the beginning: all through the opening, and on in the meadow until someone answers. Each
// answer brings colour, and the rain eases off as it comes (gone by about a third of the colour).
let rain = 1;
function rainNow() {
  let want = document.body.classList.contains("intro") ? 1 : constrain(1 - landscape.light * 3, 0, 1);
  rain += (want - rain) * (calm ? 1 : 0.01);
  return rain;
}

function draw() {
  // while the view is still being painted, keep painting it, and leave the last picture up meanwhile
  if (!landscape.work(document.body.classList.contains("intro") ? 30 : 12) && !landscape.jobQuiet) return;
  for (let butterfly of butterflies) butterfly.move();
  say(sitter.update(butterflies)); // the ones that have landed have poured their sand in
  if (sitter.who !== landscape.who) return repaint(true); // someone new on the bench: their view is sketched in
  moveCamera();

  clear();
  push();
  landscape.clipToSketched(); // a new view, and the person in it, appear as the lines sweep across
  landscape.showBack(); // the sky, the clouds, the mountains and the lake, each at its own depth
  landscape.showFog(); // softened by fog, so the near things stand out
  landscape.showMiddle(); // the forest round the clearing, row behind row, with fog lying in each
  push();
  walkInto(1);
  translate(...lookShift()); // then the near things
  landscape.showFore();
  sitter.show();
  pop();
  landscape.showGroundMist(); // and a thin mist low over the grass
  landscape.showRain(rainNow()); // it rains at the beginning, until the colour starts to come
  pop();

  placeWords();
  let [mx, my] = fromScreen(mouseX, mouseY);
  let onView = mouseX >= 0 && mouseX <= width && mouseY >= 0 && mouseY <= height;
  hoverOn = onView ? butterflyAt(mx, my) : null;
  let near = hoverOn || !onView ? null : woodsAt(mx, my);
  let pointer = press?.dragged ? "grabbing" : hoverOn || near ? HAND : onView ? "grab" : ARROW;
  if (pointer !== lastPointer) cursor((lastPointer = pointer));
  push();
  walkInto(1);
  translate(...lookShift());
  // the maple leaves in the grass, one for each butterfly that has settled, each with its key word (Research.js)
  updateWoods();
  for (let butterfly of butterflies) if (butterfly.doing === "home") showLeaf(butterfly, butterfly === near?.leaf || butterfly === skyWord?.butterfly);
  showWoods(near?.kind); // the squirrel, its cone, and a word floating up to a cloud (Woods.js)
  showInsects(); // dragonflies, little wild butterflies and bees (Insects.js)
  for (let butterfly of butterflies) butterfly.show(butterfly === chosen || butterfly === hoverOn);
  pop();
  landscape.showGrain();
  showTurning(); // the mist where the meadow joins round
  landscape.paintAhead();
  tuneDensity(); // the trees out of sight get their watercolour a few at a time (Landscape.js)

  // the music follows them, and where you're looking (Music.js)
  window.Music?.update({
    light: landscape.light,
    energy: sitter.level,
    breath: breath(),
    breathing,
    doing: sitter.doing,
    pouring: sitter.pouring,
    who: whoNow(),
    yaw: cam.yaw,
    pitch: cam.pitch,
  });
}

// shows what they say back (Replies.js), or the words for breathing
function say(answers) {
  let landed = butterflies.filter((butterfly) => butterfly.doing !== "arriving").slice(0, sitter.who * sitter.toFill + answers);
  updateDiary(landed.slice(sitter.who * sitter.toFill)); // a new page for each layer of sand (Diary.js)
  let words = sitter.doing === "gone" ? "(They got up, and went to have breakfast with a friend. There's room in the grass for someone else.)" : replyTo(answers, landed);
  let note = sitter.doing === "gone" && !breathing;
  if (breathing) words = breathWords();
  if (words === saying) return;
  saying = words;
  el("says").textContent = words;
  el("says").classList.toggle("note", note);
  if (breathing) return;
  updatePage();
  // and into the conversation
  if (note) chat("note", words.replace(/^\(|\)$/g, ""));
  else chat("them", words);
  // a new person asks their question once they've said hello
  if (askedBy !== whoNow() && sitter.doing === "resting") {
    askedBy = whoNow();
    chat("them", askNow() + " Can you please tell me about them?");
  }
}

// ---------------------------------------------------------------------------
// The conversation: what they say, what you say, and small notes, like a chat.
// Their words come after a moment of "typing", one at a time, in order.
// ---------------------------------------------------------------------------
let askedBy = null; // which person has asked their question
let chatQueue = Promise.resolve();
let lastPerson = null;

function chat(from, text) {
  if (!text) return;
  chatQueue = chatQueue.then(async () => {
    let log = el("chat-log");
    if (from === "them") {
      el("chat-typing").hidden = false;
      log.append(el("chat-typing"));
      log.scrollTop = log.scrollHeight;
      await new Promise((done) => setTimeout(done, calm ? 0 : constrain(text.length * 22, 500, 1600)));
      el("chat-typing").hidden = true;
    }
    // a line between people on the bench
    if (from === "them" && lastPerson !== null && lastPerson !== whoNow()) post("note", "Someone new lies down in the grass.");
    if (from === "them") lastPerson = whoNow();
    post(from, text);
  });
}

// shows or folds away the conversation. remember: keep the choice for next time.
function openChat(open, remember = true) {
  el("chat").classList.toggle("collapsed", !open);
  el("chat-toggle").setAttribute("aria-expanded", open);
  el("chat-toggle-words").textContent = open ? "Hide the conversation" : "Show the conversation";
  panelEdge = null; // the view's edge moves (chatPanelEdge)
  if (open) {
    el("chat-unread").hidden = true;
    el("chat-log").scrollTop = el("chat-log").scrollHeight;
  }
  if (remember) {
    try {
      localStorage.setItem("final2-chat-open", open);
    } catch {}
  }
}

function post(from, text) {
  if (from === "them" && el("chat").classList.contains("collapsed")) el("chat-unread").hidden = false; // they said something while it was folded
  let log = el("chat-log");
  let message = document.createElement("div");
  message.className = "message " + from;
  let words = document.createElement("p");
  words.textContent = text;
  message.append(words);
  log.append(message);
  while (log.querySelectorAll(".message:not(#chat-typing)").length > 80) log.querySelector(".message:not(#chat-typing)").remove();
  log.scrollTop = log.scrollHeight;
}

// a few ideas to start from, like the seeds in the cones (Woods.js)
function showChips() {
  let ideas = [...HINTS].sort(() => Math.random() - 0.5).slice(0, 3);
  el("chips").replaceChildren(
    ...ideas.map((idea) => {
      let chip = document.createElement("button");
      chip.type = "button";
      chip.textContent = idea;
      chip.addEventListener("click", () => {
        let box = el("inspires");
        box.placeholder = "Maybe… " + idea.charAt(0).toLowerCase() + idea.slice(1);
        box.focus();
      });
      return chip;
    }),
  );
}

// the words stay just above the person, as they sit up and walk
// (Every frame: all the sizes are read first and then all the places written, and only when they change,
// so the browser lays the page out at most once a frame.)
function placeWords() {
  let says = el("says");
  let form = el("form");
  let [sw, sh, fh] = [says.offsetWidth, says.offsetHeight, form.offsetHeight];
  let half = sw / 2 + 10;
  let { x, y } = sitter.wordsAt();
  [x, y] = toScreen(x, y);
  let [, under] = toScreen(sitter.x(), sitter.y() + 58 * sitter.size());
  // where you write: in the meadow just under the bench, and never off the bottom of the view
  setPlace(says, "left", constrain(x, half, max(half, width - half)));
  setPlace(says, "top", constrain(y - sh, 12, max(12, height - sh - 12)));
  setPlace(form, "top", constrain(under, 0, max(0, height - fh - 10)));
}

function setPlace(element, side, px) {
  let value = round(px) + "px";
  if (element.style[side] !== value) element.style[side] = value;
}

// the butterfly nearest to this point, if it's close enough to be clicked
function butterflyAt(x, y) {
  let nearest = null;
  for (let butterfly of butterflies) {
    if (!butterfly.contains(x, y)) continue;
    if (!nearest || dist(x, y, butterfly.x, butterfly.y) < dist(x, y, nearest.x, nearest.y)) nearest = butterfly;
  }
  return nearest;
}

// ---------------------------------------------------------------------------
// The page round the sketch
// ---------------------------------------------------------------------------
function el(id) {
  return document.getElementById(id);
}

function clean(id) {
  return el(id).value.trim().replace(/\s+/g, " ");
}

// What someone tells them becomes a butterfly. Typed in the box here, or sent from a phone through the
// cloud with the code in it (Upload.js, fromPhone: from.phone, and from.picture if they drew one).
function share(text = clean("inspires"), from = {}) {
  let inspires = text;
  if (!inspires) return;
  let entry = garden.add("", inspires, askNow());
  if (from.picture) Upload.keep(entry, from.picture); // drawn on the phone: it flies with the words from the start
  butterflies.push(new Butterfly(entry, true));
  repaint(true); // more colour, painted while the view keeps moving
  window.Music?.duck(false);
  window.Music?.cue("send");
  post("you", inspires);
  if (from.phone) {
    // (someone else may be looking round the view here: it isn't turned for them)
    chat("note", from.picture ? "Someone sent this from their phone, with a drawing. Its butterfly is on its way." : "Someone sent this from their phone. Its butterfly is on its way.");
    updatePage();
    return;
  }
  chat("note", "Your butterfly is on its way to them, with your sand.");
  // then they can draw it themselves, on their phone or from a picture (Upload.js)
  chatQueue = chatQueue.then(() => Upload.offer(entry));
  clearForm();
  updatePage();
  showChips();
  look(0, 0, true); // back to the bench, to watch it land
  el("sketch-holder").scrollIntoView({ block: "nearest", behavior: calm ? "auto" : "smooth" });
}

function clearForm() {
  el("inspires").value = "";
  el("care").hidden = true;
  window.Music?.duck(false);
}

// Shows what someone shared, right where it was clicked: beside the butterfly in the drawing,
// or under its button in the list.
function openButterfly(butterfly, inList = false) {
  chosen = butterfly;
  let reading = el("reading");
  reading.hidden = !butterfly;
  reading.classList.toggle("in-list", inList);
  for (let button of el("list").querySelectorAll("[data-id]")) {
    button.setAttribute("aria-expanded", inList && !!butterfly && button.dataset.id === butterfly.entry.id);
  }
  if (!butterfly) return;
  let kind = butterfly.name();
  el("reading-kind").textContent = butterfly.entry.drawing
    ? "A butterfly made from their own drawing or handwriting."
    : kind[0].toUpperCase() + kind.slice(1) + ", a butterfly that lives in British Columbia.";
  el("reading-picture").hidden = !butterfly.entry.drawing;
  if (butterfly.entry.drawing) el("reading-picture").src = butterfly.entry.drawing;
  el("reading-asked").textContent = butterfly.entry.asked || "What inspires them";
  el("reading-leaf").hidden = butterfly.doing !== "home" || inList; // its leaf has fallen once it's on its flower
  for (let part of ["life", "inspires"]) {
    el("reading-" + part).textContent = butterfly.entry[part] || "";
    el("reading-" + part + "-box").hidden = !butterfly.entry[part];
  }
  if (inList) {
    reading.style.left = reading.style.top = "";
    el("list").querySelector(`[data-id="${butterfly.entry.id}"]`).after(reading);
    return;
  }
  el("sketch-holder").after(reading);
  let [bx, by] = toScreen(butterfly.x, butterfly.y);
  let gap = butterfly.size() * 1.6;
  let below = by + gap;
  let fits = below + reading.offsetHeight < height;
  reading.style.left = constrain(bx - reading.offsetWidth / 2, 0, max(0, width - reading.offsetWidth)) + "px";
  reading.style.top = (fits ? below : max(0, by - gap - reading.offsetHeight)) + "px";
}


function openFinding(name) {
  let finding = findings[name];
  el("finding").hidden = !finding;
  if (!finding) return;
  for (let part of ["title", "text", "limit", "help"]) el("finding-" + part).textContent = finding[part];
  el("finding-bars").replaceChildren(
    ...(finding.bars || []).map(([label, score]) => {
      let row = document.createElement("div");
      let name = document.createElement("span");
      let bar = document.createElement("i");
      let number = document.createElement("b");
      name.textContent = label;
      bar.style.setProperty("--long", ((score - 1) / 6) * 100 + "%"); // the scale starts at 1
      number.textContent = score.toFixed(2);
      row.append(name, bar, number);
      return row;
    }),
  );
  el("finding-title").focus();
}

function showMoment(number) {
  moment = number;
  let done = number === moments.length;
  el("practice-step").textContent = done ? "The next morning" : "Moment " + (number + 1) + " of " + moments.length;
  el("practice-says").textContent = done
    ? "“I talked to someone, and I'm seeing them again this week. Are you still free for breakfast?”"
    : "“" + moments[number].says + "”";
  el("practice-answer").replaceChildren();
  el("practice-next").hidden = !done;
  el("practice-next").textContent = done ? "Practise again" : number === moments.length - 1 ? "The next morning" : "Next moment";
  if (done) {
    let words = document.createElement("p");
    words.textContent =
      "Can you change someone's mind only by telling them they matter? Maybe not only by telling them. You can show them: ask, listen, stay, help them find support, and check in again. You aren't responsible for having perfect words, and it's never all up to you.";
    el("practice-answer").append(words);
  }
  el("practice-choices").replaceChildren(
    ...(done ? [] : moments[number].choices).map(([say, reply, why]) => {
      let button = document.createElement("button");
      button.type = "button";
      button.textContent = say;
      button.addEventListener("click", () => {
        let they = document.createElement("p");
        let because = document.createElement("p");
        they.textContent = "“" + reply + "”";
        because.textContent = why;
        because.className = "help";
        button.classList.add("seen");
        el("practice-answer").replaceChildren(they, because);
        el("practice-next").hidden = false;
      });
      return button;
    }),
  );
}

// the same butterflies as buttons, for keyboards and screen readers
function updateList() {
  let ids = butterflies.map((butterfly) => butterfly.entry.id).join();
  if (ids === el("list").dataset.ids) return;
  el("list").dataset.ids = ids;
  let wasOpen = el("reading").classList.contains("in-list") ? chosen : null;
  el("sketch-holder").after(el("reading")); // keep it safe while the buttons are made again
  el("list").replaceChildren(
    ...butterflies.map((butterfly, i) => {
      let button = document.createElement("button");
      button.type = "button";
      button.textContent = "Butterfly " + (i + 1) + ": " + butterfly.kind.name;
      button.dataset.id = butterfly.entry.id;
      button.setAttribute("aria-expanded", "false");
      button.addEventListener("click", () => {
        let open = button.getAttribute("aria-expanded") === "true";
        openButterfly(open ? null : butterfly, !open);
      });
      return button;
    }),
  );
  if (wasOpen) openButterfly(wasOpen, true);
}

function updatePage() {
  let n = butterflies.length;
  let message = n === 0 ? "No butterflies yet. Yours would be the first." : n === 1 ? "1 butterfly in the meadow. Click it to read what someone shared." : n + " butterflies in the meadow. Click one to read what someone shared.";
  let up = floor(n / sitter.toFill);
  if (up > 0) message += up === 1 ? " 1 person has got up and gone into their day." : " " + up + " people have got up and gone into their day.";
  if (n % sitter.toFill > 0) message += " The one resting has " + (n % sitter.toFill) + " of " + sitter.toFill + " layers of sand.";
  if (!garden.working) message += " (This browser isn't saving, so use Save before you close the page.)";
  el("count").textContent = message;
  updateList();
  el("save").disabled = el("clear").disabled = n === 0;
}

function setUpPage() {
  // the beginning: the person on the bench, then my poem (Intro.js)
  Intro.start();

  // Enter sends, like a chat; Shift and Enter starts a new line
  el("inspires").addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      let form = el("form");
      if (form.requestSubmit) form.requestSubmit();
      else form.dispatchEvent(new Event("submit", { cancelable: true })); // Safari before 16
    }
  });
  showChips();

  // the menu closes when you click away from it, choose something in it, or press Escape
  let menu = el("menu");
  document.addEventListener("click", (event) => {
    if (menu.open && (!menu.contains(event.target) || event.target.closest(".menu-panel button:not(#sound), .menu-panel a"))) menu.open = false;
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && menu.open) {
      menu.open = false;
      menu.querySelector("summary").focus();
    }
  });

  // looking around: the buttons, and the arrow keys while the view is focused
  el("look-left").addEventListener("click", () => look(-0.34, 0));
  el("look-right").addEventListener("click", () => look(0.34, 0));
  el("look-up").addEventListener("click", () => look(0, cam.toPitch > 0.9 ? -1 : 0.5));
  el("look-back").addEventListener("click", () => look(0, 0, true));
  el("keep-view").addEventListener("click", () => Upload.keepView()); // the whole view, to keep (Upload.js)
  // the conversation folds away, to see more of the view; it stays how it was left, next time too
  el("chat-toggle").addEventListener("click", () => openChat(el("chat").classList.contains("collapsed")));
  let wasOpen = true;
  try {
    wasOpen = localStorage.getItem("final2-chat-open") !== "false";
  } catch {}
  openChat(wasOpen, false);
  el("sketch-holder").addEventListener("keydown", (event) => {
    let moves = { ArrowLeft: [-0.12, 0], ArrowRight: [0.12, 0], ArrowUp: [0, 0.12], ArrowDown: [0, -0.12] };
    if (event.key === "Home") look(0, 0, true);
    else if (moves[event.key]) look(...moves[event.key]);
    else return;
    event.preventDefault();
  });
  // W A S D look around from anywhere on the page, except while typing (hold a key to keep turning)
  document.addEventListener("keydown", (event) => {
    let wasd = { a: [-0.06, 0], d: [0.06, 0], w: [0, 0.06], s: [0, -0.06] }[event.key.toLowerCase()];
    if (!wasd || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.target.closest("input, textarea, select, [contenteditable]") || document.body.classList.contains("intro")) return;
    look(...wasd);
    event.preventDefault();
  });
  // + and − walk forward and back, from anywhere on the page, except while typing
  document.addEventListener("keydown", (event) => {
    let step = { "+": 0.2, "=": 0.2, "-": -0.2, _: -0.2 }[event.key];
    if (!step || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.target.closest("input, textarea, select, [contenteditable]") || document.body.classList.contains("intro")) return;
    walk(step);
    event.preventDefault();
  });
  el("walk-in").addEventListener("click", () => walk(0.35));
  el("walk-out").addEventListener("click", () => walk(-0.35));

  el("form").addEventListener("submit", (event) => {
    event.preventDefault();
    el("thanks").textContent = "";
    if (distress.test(clean("inspires"))) {
      el("care").hidden = false;
      el("care").focus();
      window.Music?.duck(true); // the music steps back while the page offers help
      return;
    }
    share();
  });
  el("breathe").addEventListener("click", () => breathe(!breathing));
  el("care-private").addEventListener("click", clearForm);
  el("care-share").addEventListener("click", () => share());
  Upload.skyCode(); // the cloud with the code in it, for sending from a phone (Upload.js)

  showMoment(0);
  setUpDiary();
  setUpJournal(); // the journal under the purple rose (Journal.js)
  Readings.setUp(); // real diaries, and what visitors disagree with (Readings.js)
  el("practice-next").addEventListener("click", () => {
    showMoment(moment === moments.length ? 0 : moment + 1);
    el("practice-says").focus();
  });

  for (let button of document.querySelectorAll("[data-finding]")) {
    button.addEventListener("click", () => {
      button.classList.add("seen");
      openFinding(button.dataset.finding);
    });
  }
  el("finding-close").addEventListener("click", () => openFinding(null));

  el("leaf-close").addEventListener("click", () => openResearch(null));
  setUpWoods();
  el("reading-close").addEventListener("click", () => {
    let button = el("list").querySelector('[aria-expanded="true"]');
    openButterfly(null);
    if (button) button.focus();
  });
  el("reading-remove").addEventListener("click", () => {
    if (!chosen || !confirm("Remove this butterfly, and what was shared with it?")) return;
    garden.remove(chosen.entry.id);
    butterflies = butterflies.filter((butterfly) => butterfly !== chosen);
    openButterfly(null);
    repaint(true); // more colour, painted while the view keeps moving
    updatePage();
  });

  el("save").addEventListener("click", () => {
    let link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob(["﻿" + garden.asText()], { type: "text/plain;charset=utf-8" }));
    link.download = "butterflies.txt";
    link.click();
  });
  el("clear").addEventListener("click", () => {
    if (!confirm("Let every butterfly go? Save first if you want to keep what was shared.")) return;
    garden.clear();
    butterflies = [];
    openButterfly(null);
    repaint(true); // more colour, painted while the view keeps moving
    updatePage();
  });
}
