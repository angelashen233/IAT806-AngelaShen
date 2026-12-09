// The person lying in the grass. They start on their back, resting: an empty outline, with the view showing
// through. Each answer pours in a layer of sand, in the colour of its butterfly, and gives them energy.
// They prop themselves up on an elbow, sit up cross-legged, and sit tall. When they're full they stand up,
// wave, and walk off into the day. Then there's room in the grass for the next person.
//
// The line is inspired by Keith Haring: one bold outline, no face, and short lines for movement.
// The figure is my own.

// A pose says where each joint is. (0, 0) is the middle of where they lie; the ground is at y = 58.
// left and right are [elbow, hand], leftLeg and rightLeg are [knee, foot, toe].
const GROUND = 58;
const POSES = {
  // on their back in the grass, one knee up and their hands on their belly
  lie: {
    head: [-118, 20], chest: [-50, 32], hip: [8, 32],
    left: [[-30, 40], [-4, 34]], right: [[-26, 6], [0, 18]],
    leftLeg: [[56, -32], [90, 44], [106, 45]], rightLeg: [[62, 45], [128, 45], [134, 26]],
  },
  // up on one elbow
  prop: {
    head: [-92, -48], chest: [-62, -2], hip: [-10, 31],
    left: [[-96, 20], [-112, 46]], right: [[-30, -14], [6, -14]],
    leftLeg: [[34, -18], [64, 44], [78, 45]], rightLeg: [[46, 44], [104, 44], [108, 29]],
  },
  // sitting up cross-legged, facing us, still bent over a little
  slump: {
    head: [-4, -64], chest: [-2, -16], hip: [0, 30],
    left: [[-30, 8], [-38, 36]], right: [[30, 8], [38, 36]],
    leftLeg: [[-48, 40], [8, 46], [18, 44]], rightLeg: [[48, 40], [-8, 46], [-18, 44]],
  },
  // like my sketch: facing us, sitting tall, hands on their knees
  sit: {
    head: [0, -84], chest: [0, -30], hip: [0, 30],
    left: [[-34, -4], [-44, 32]], right: [[34, -4], [44, 32]],
    leftLeg: [[-48, 40], [8, 46], [18, 44]], rightLeg: [[48, 40], [-8, 46], [-18, 44]],
  },
  stand: {
    head: [0, -184], chest: [0, -132], hip: [0, -66],
    left: [[-36, -100], [-38, -56]], right: [[54, -150], [70, -196]],
    leftLeg: [[-18, -8], [-20, 48], [-28, 51]], rightLeg: [[18, -8], [20, 48], [28, 51]],
  },
};

// moves a pose over (the walk was drawn 20 to the left of the middle)
function toMiddle(pose) {
  let move = (part) => (typeof part[0] === "number" ? [part[0] + 20, part[1]] : part.map(move));
  return Object.fromEntries(Object.entries(pose).map(([joint, part]) => [joint, move(part)]));
}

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
  // where they lie, in the meadow (the ground is GROUND below this)
  y() {
    return height * 0.7; // high enough that the place you write, in the grass below them, doesn't cover them
  }
  size() {
    // small beside the trees, the way a person lying in a B.C. meadow is under 60-metre firs
    return min(constrain(height / 620, 0.75, 1.25), width / 350) * 0.7;
  }

  // where a butterfly lands: on them, or in the flattened grass where they lay if they've gone
  shoulder() {
    let [x, y] = this.doing === "resting" ? [this.pose.chest[0] - 12, this.pose.chest[1] - 33] : [10, 30];
    return { x: this.x() + x * this.size(), y: this.y() + y * this.size() };
  }

  // where their words go: just above their head, or above the grass where they lay if they've gone
  wordsAt() {
    let [x, y] = this.doing === "gone" ? [0, 20] : [this.walked(), this.pose.head[1]];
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
    let upright = this.doing === "resting" && p.hip[1] - p.chest[1] > 50 ? constrain(1 - abs(p.hip[0] - p.chest[0]) / 14, 0, 1) : 0;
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

    // the grass they lie in: a few taller blades round them, bent where they lay
    this.showGrassBed();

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

  // a patch of meadow under them: a soft line of ground, and blades of grass that lean in the wind
  showGrassBed() {
    stroke(...INK_RGB);
    noFill();
    penLine(-176, GROUND, 180, GROUND - 2, 2.5, 4, 3);
    let lean = calm ? 0 : sin(frameCount * 0.025) * wind(this.x()) * 4;
    for (let i = 0; i < 34; i++) {
      let x = -170 + i * 10.4 + sin(i * 7.3) * 4;
      let tall = 12 + abs(sin(i * 3.1)) * 16;
      let flat = this.doing === "gone" ? 1 : abs(x) < 120 ? 0.45 : 1; // pressed down where they lie
      penLine(x, GROUND, x + (sin(i * 5.7) * 5 + lean) * flat, GROUND - tall * flat, 1.6, 2, i);
    }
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
