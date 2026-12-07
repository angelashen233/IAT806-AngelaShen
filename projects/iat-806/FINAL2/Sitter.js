// The person on the bench. They start lying down to rest: an empty outline, with the view showing through.
// Each answer pours in a layer of sand, in the colour of its butterfly, and gives them energy.
// They prop themselves up, sit, and sit tall. When they're full they stand up, wave, and walk off into the day.
// Then there's room for the next person.
//
// The line is inspired by Keith Haring: one bold outline, no face, and short lines for movement.
// The figure is my own.

// A pose says where each joint is. (0, 0) is the middle of the seat.
// left and right are [elbow, hand], leftLeg and rightLeg are [knee, foot, toe].
const POSES = {
  // on their back, one knee up and their hands on their belly
  lie: {
    head: [-118, -44], chest: [-50, -32], hip: [8, -32],
    left: [[-30, -24], [-4, -30]], right: [[-26, -58], [0, -46]],
    leftLeg: [[56, -96], [90, -20], [106, -19]], rightLeg: [[62, -19], [128, -19], [134, -38]],
  },
  prop: {
    head: [-92, -112], chest: [-62, -66], hip: [-10, -33],
    left: [[-96, -44], [-112, -18]], right: [[-30, -78], [6, -78]],
    leftLeg: [[34, -82], [64, -20], [78, -19]], rightLeg: [[46, -20], [104, -20], [108, -35]],
  },
  slump: {
    head: [-25, -117], chest: [-21, -72], hip: [-20, -26],
    left: [[-53, -46], [-53, -8]], right: [[13, -46], [13, -8]],
    leftLeg: [[-40, -4], [-40, 48], [-47, 51]], rightLeg: [[0, -4], [0, 48], [7, 51]],
  },
  // like my sketch: facing us, arms straight down, hands on the bench
  sit: {
    head: [-20, -138], chest: [-20, -86], hip: [-20, -26],
    left: [[-54, -54], [-54, -8]], right: [[14, -54], [14, -8]],
    leftLeg: [[-40, -4], [-40, 48], [-47, 51]], rightLeg: [[0, -4], [0, 48], [7, 51]],
  },
  stand: {
    head: [-20, -184], chest: [-20, -132], hip: [-20, -66],
    left: [[-56, -100], [-58, -56]], right: [[34, -150], [50, -196]],
    leftLeg: [[-38, -8], [-40, 48], [-48, 51]], rightLeg: [[-2, -8], [0, 48], [8, 51]],
  },
};

// The upright poses were drawn 20 to the left of the middle of the bench, so this moves them over.
function toMiddle(pose) {
  let move = (part) => (typeof part[0] === "number" ? [part[0] + 20, part[1]] : part.map(move));
  return Object.fromEntries(Object.entries(pose).map(([joint, part]) => [joint, move(part)]));
}
for (let name of ["slump", "sit", "stand"]) POSES[name] = toMiddle(POSES[name]);

// Which pose goes with how much energy. In between, they move from one to the next.
const ENERGY = [
  [0, "lie"],
  [3 / 12, "lie"],
  [4 / 12, "prop"],
  [5 / 12, "slump"],
  [0.62, "slump"],
  [0.8, "sit"],
  [1, "sit"],
];

class Sitter {
  constructor() {
    this.toFill = 12; // how many answers it takes to fill one person
    this.who = null; // which person this is: 0 for the first. decided in update()
    this.level = 0; // how full they are right now, 0 to 1
    this.doing = "resting"; // "resting", "leaving" or "gone"
    this.leaving = 0; // frames since they started to get up and go
    this.layers = "";
    this.pose = POSES.lie;

    // pictures to build the body in, where (0, 0) is the middle of the seat
    this.w = 380;
    this.h = 310;
    this.down = 238; // how far down the picture the seat is
    this.outline = this.makePicture();
    this.filled = this.makePicture();
    this.sand = createGraphics(this.w, 250);
  }

  makePicture() {
    let g = createGraphics(this.w, this.h);
    g.pixelDensity(2);
    g.translate(this.w / 2, this.down);
    return g;
  }

  x() {
    return width * 0.5;
  }
  // where the seat is, in the meadow
  y() {
    return height * 0.8;
  }
  size() {
    return min(constrain(height / 620, 0.75, 1.25), width / 350);
  }

  // where a butterfly lands: on them, or on the bench if they've gone
  shoulder() {
    let [x, y] = this.doing === "resting" ? [this.pose.chest[0] - 12, this.pose.chest[1] - 33] : [60, -80];
    return { x: this.x() + x * this.size(), y: this.y() + y * this.size() };
  }

  // where their words go: just above their head, or above the bench if they've gone
  wordsAt() {
    let [x, y] = this.doing === "gone" ? [0, -30] : [this.walked(), this.pose.head[1]];
    return { x: this.x() + x * this.size(), y: this.y() + (y - 76) * this.size() };
  }

  // ---------------------------------------------------------------------------
  // How full they are, and what they're doing
  // ---------------------------------------------------------------------------
  // all: every butterfly. The ones that have landed have given their sand.
  update(all) {
    let landed = all.filter((butterfly) => butterfly.doing !== "arriving");
    let firstTime = this.who === null;

    // Who's on the bench: when the page opens, whoever is still getting their energy back. If the last
    // person was full, it's a new one, with a new view.
    if (firstTime) this.meet(floor(all.length / this.toFill));
    else if (all.length < this.who * this.toFill) this.meet(floor(max(0, all.length - 1) / this.toFill)); // answers were removed
    // When someone has gone, the next person comes a few seconds later (sooner if there's already an answer
    // waiting for them), and their view is sketched in (Landscape.js).
    if (this.doing === "gone") {
      this.goneFor += 1;
      if (this.goneFor > (calm ? 90 : 200) || all.length > (this.who + 1) * this.toFill) this.meet(this.who + 1);
    }

    let mine = landed.slice(this.who * this.toFill, (this.who + 1) * this.toFill);
    if (this.doing !== "resting" && mine.length < this.toFill) this.doing = "resting"; // an answer was removed

    let hues = mine.map((butterfly) => butterfly.kind.sand); // each layer is the colour of its butterfly
    if (hues.join("|") !== this.layers) {
      this.layers = hues.join("|");
      this.sandColours = hues;
      this.paintSand(hues);
    }

    let goal = hues.length / this.toFill;
    if (firstTime && goal === 1) this.doing = "gone"; // they'd already left before this visitor came
    this.pouring = !calm && !firstTime && this.level < goal - 0.002;
    if (calm || firstTime || abs(this.level - goal) < 0.002) this.level = goal;
    else this.level += constrain(goal - this.level, -0.02, 0.0022);

    if (this.doing === "resting" && this.level === 1) {
      this.doing = "leaving";
      this.leaving = 0;
    }
    if (this.doing === "leaving") {
      this.leaving += 1;
      if (calm ? this.leaving > 240 : this.walked() > width) this.doing = "gone";
    }

    this.pose = this.poseNow();
    return hues.length;
  }

  meet(number) {
    this.who = number;
    this.doing = "resting";
    this.level = 0;
    this.leaving = 0;
    this.goneFor = 0; // frames since they left
  }

  // how far they've walked: first they stand up and wave
  walked() {
    return calm ? 0 : max(0, this.leaving - 190) * 1.9;
  }

  // ---------------------------------------------------------------------------
  // Poses
  // ---------------------------------------------------------------------------
  // somewhere between two poses: t is 0 for all of a, 1 for all of b
  between(a, b, t) {
    if (typeof a === "number") return lerp(a, b, t);
    if (Array.isArray(a)) return a.map((part, i) => this.between(part, b[i], t));
    let pose = {};
    for (let joint in a) pose[joint] = this.between(a[joint], b[joint], t);
    return pose;
  }

  poseNow() {
    if (this.doing === "leaving") {
      let up = calm ? 1 : constrain(this.leaving / 70, 0, 1);
      let pose = this.between(POSES.sit, POSES.stand, up * up * (3 - 2 * up));
      if (calm) return pose;
      if (this.walked() === 0) {
        pose.right[1][0] += sin(this.leaving * 0.2) * 14 * up; // the wave
        return pose;
      }
      return this.between(pose, this.step(), constrain((this.leaving - 190) / 25, 0, 1));
    }
    let i = ENERGY.findIndex(([energy]) => energy >= this.level);
    if (i <= 0) return POSES.lie;
    let [from, a] = ENERGY[i - 1];
    let [to, b] = ENERGY[i];
    let t = (this.level - from) / (to - from);
    return this.between(POSES[a], POSES[b], t * t * (3 - 2 * t));
  }

  // walking to the right
  step() {
    let swing = sin(this.leaving * 0.11);
    let leg = (s) => [
      [-18 + s * 20, -8 - max(0, s) * 5],
      [-20 + s * 34, 48 - max(0, cos(this.leaving * 0.11) * (s === swing ? 1 : -1)) * 12],
      [-4 + s * 34, 51 - max(0, cos(this.leaving * 0.11) * (s === swing ? 1 : -1)) * 14],
    ];
    let arm = (s) => [[-22 + s * 30, -96], [-8 + s * 46, -64]];
    let bob = abs(swing) * 4;
    return toMiddle({
      head: [-14, -184 + bob], chest: [-18, -132 + bob], hip: [-20, -66 + bob],
      left: arm(-swing), right: arm(swing),
      leftLeg: leg(swing), rightLeg: leg(-swing),
    });
  }

  // ---------------------------------------------------------------------------
  // Drawing
  // ---------------------------------------------------------------------------
  // the whole body, as thick rounded lines. extra makes it fatter all round.
  // shake is how unsteady the line is: the two sides of it shake differently, so it's thick and thin.
  drawBody(g, extra, shake = 0) {
    let p = this.pose;
    g.stroke(0);
    g.strokeCap(ROUND);
    let limb = (thick, ...points) => {
      g.strokeWeight(thick + extra * 2);
      for (let i = 1; i < points.length; i++) roughLine(...points[i - 1], ...points[i], 5, shake, g);
    };
    // the shoulders are a little out from the chest, across the line of the body
    let angle = atan2(p.hip[1] - p.chest[1], p.hip[0] - p.chest[0]) - HALF_PI;
    let from = (joint, side, out) => [joint[0] + cos(angle) * side * out, joint[1] + sin(angle) * side * out];
    g.noStroke();
    g.fill(0);
    g.beginShape();
    for (let a = 0; a < TWO_PI; a += 0.2) g.vertex(...shaky(p.head[0] + cos(a) * (22 + extra), p.head[1] + sin(a) * (26 + extra), 5, shake));
    g.endShape(CLOSE);
    g.stroke(0);
    limb(15, p.head, p.chest); // neck
    limb(42 + (this.doing === "resting" ? breath() * 9 : 0), p.chest, p.hip); // their chest fills as they breathe in
    limb(18, from(p.chest, -1, 12), ...p.left);
    limb(18, from(p.chest, 1, 12), ...p.right);
    limb(21, from(p.hip, -1, 10), ...p.leftLeg);
    limb(21, from(p.hip, 1, 10), ...p.rightLeg);
  }

  // a fat body with a thinner one rubbed out of the middle leaves one bold line all the way round
  makeOutline() {
    let g = this.outline;
    let mix = (how) => (g.drawingContext.globalCompositeOperation = how);
    g.clear();
    this.drawBody(g, 8.5);
    mix("source-in"); // a paper edge, so they stand out from the lines behind them
    g.noStroke();
    g.fill(...PAPER);
    g.rect(-this.w, -this.h, this.w * 2, this.h * 2);
    mix("source-over");
    this.drawBody(g, 6);
    mix("destination-out");
    this.drawBody(g, 0, 0.45);
    mix("source-over");
    this.drawArms(g);
  }

  // when they're sitting, a line shows where each arm is, the way it does in my sketch
  drawArms(g) {
    let p = this.pose;
    let upright = this.doing === "resting" && p.chest[1] < -60 ? constrain(1 - abs(p.hip[0] - p.chest[0]) / 14, 0, 1) : 0;
    if (upright === 0) return;
    g.stroke(0);
    g.strokeWeight(5 * upright);
    for (let [[elbow, hand], inner] of [[p.left, 10], [p.right, -10]]) roughLine(elbow[0] + inner, elbow[1] - 2, hand[0] + inner, hand[1] - 2, 5, 0, g);
  }

  // the sand, cut to the shape of the body and to how full they are
  makeFilled() {
    let g = this.filled;
    let mix = (how) => (g.drawingContext.globalCompositeOperation = how);
    g.clear();
    this.drawBody(g, 1);
    let { top, bottom } = this.reach();
    mix("source-in"); // the empty part is paper
    g.noStroke();
    g.fill(...PAPER);
    g.rect(-this.w, -this.h, this.w * 2, this.h * 2);
    mix("source-atop");
    g.image(this.sand, -this.w / 2, top, this.w, bottom - top); // stretched to however tall they are now
    mix("source-over");
  }

  // the highest and lowest parts of them
  reach() {
    let p = this.pose;
    let ys = [p.head[1] - 26, p.chest[1] - 25, p.hip[1] + 25, ...[...p.left, ...p.right].map(([, y]) => y - 11)];
    let feet = [...p.leftLeg, ...p.rightLeg].map(([, y]) => y + 13);
    return { top: min(...ys, ...feet.map((y) => y - 24)), bottom: max(...ys, ...feet) };
  }

  // paints the layers, first answer at the bottom. The part that isn't full yet stays empty.
  paintSand(hues) {
    let g = this.sand;
    g.clear();
    g.push();
    g.colorMode(HSB, 360, 100, 100, 100);
    g.noStroke();
    let edge = (i, x) => 250 - (i / this.toFill) * 250 + (i === 0 ? 10 : i === this.toFill ? -10 : sin(x * 0.05 + i * 2) * 3);
    hues.forEach(([hue, sat, bright], i) => {
      g.fill(hue, sat, bright);
      g.beginShape();
      for (let x = 0; x <= this.w; x += 5) g.vertex(x, edge(i + 1, x));
      for (let x = this.w; x >= 0; x -= 5) g.vertex(x, edge(i, x) + 1);
      g.endShape(CLOSE);
      for (let n = 0; n < 1000; n++) {
        let x = random(this.w);
        g.fill((hue + random(-9, 9) + 360) % 360, constrain(sat * random(0.7, 1.3), 0, 100), constrain(bright * random([0.75, 0.88, 1.05]), 0, 100), 85);
        g.circle(x, random(edge(i + 1, x), edge(i, x)), random(0.9, 2));
      }
    });
    g.pop();
  }

  show() {
    push();
    translate(this.x(), this.y());
    scale(this.size());
    strokeJoin(ROUND);
    strokeCap(ROUND);

    // the bench is one line, with two legs
    penLine(-170, -1, 166, 2, 9, 5);
    penLine(-164, 3, 150, 0, 3, 7, 9);
    for (let x of [-126, 126]) penLine(x, 0, x * 1.04, 58, 6, 6);

    if (this.doing !== "gone") {
      this.makeOutline();
      this.makeFilled();
      translate(this.walked(), 0);
      this.showMovement();
      image(this.filled, -this.w / 2, -this.down);
      if (this.pouring) this.showPouring();
      image(this.outline, -this.w / 2, -this.down);
    }
    pop();
  }

  // short lines round the head: more of them as they get their energy back
  showMovement() {
    let many = this.level < 0.3 ? 0 : round(this.level * 11); // none while they're lying down
    let reach = calm ? 0 : sin(frameCount * 0.06) * 3;
    let [x, y] = this.pose.head;
    for (let i = 0; i < many; i++) {
      let angle = PI + (PI * (i + 0.5)) / 11;
      for (let [c, thick] of [[color(...PAPER), 10], [color(16, 16, 20), 5.5]]) {
        stroke(c);
        strokeWeight(thick);
        line(x + cos(angle) * 44, y + sin(angle) * 44, x + cos(angle) * (58 + reach), y + sin(angle) * (58 + reach));
      }
    }
  }

  // grains of sand falling from the butterfly into them
  showPouring() {
    let [x, y] = this.pose.chest;
    colorMode(HSB, 360, 100, 100, 100);
    noStroke();
    let [hue, sat, bright] = this.sandColours[this.sandColours.length - 1];
    for (let i = 0; i < 26; i++) {
      let t = (i / 26 + frameCount * 0.02) % 1;
      fill(hue, constrain(sat - 8 + (i % 3) * 10, 0, 100), bright);
      circle(x - 12 + sin(i * 12.9) * 4, lerp(y - 20, y + 20, t * t), 2.3);
    }
    colorMode(RGB, 255);
  }
}
