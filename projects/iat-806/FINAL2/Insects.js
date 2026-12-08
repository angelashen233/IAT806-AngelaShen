// The small lives of the meadow: dragonflies over the water's edge, little wild butterflies going from
// plant to plant, and bumble bees. They're all B.C. insects, and smaller and quicker than the butterflies
// that carry what people wrote, so they aren't mistaken for them. Click one and its name comes up.
//
// They live near wherever you're looking: one that's left far behind finds its way back into sight.

const INSECTS = {
  darner: { name: "common green darner", latin: "Anax junius", kind: "dragonfly", body: [74, 150, 120], tail: [70, 120, 200] },
  meadowhawk: { name: "cardinal meadowhawk", latin: "Sympetrum illotum", kind: "dragonfly", body: [178, 58, 40], tail: [200, 64, 44] },
  blue: { name: "Boisduval's blue", latin: "Icaricia icarioides", kind: "butterfly", wing: [126, 150, 226], edge: [70, 80, 120] },
  sulphur: { name: "orange sulphur", latin: "Colias eurytheme", kind: "butterfly", wing: [246, 182, 60], edge: [96, 70, 30] },
  crescent: { name: "Mylitta crescent", latin: "Phyciodes mylitta", kind: "butterfly", wing: [214, 120, 52], edge: [70, 40, 26] },
  bumblebee: { name: "yellow-faced bumble bee", latin: "Bombus vosnesenskii", kind: "bee" },
};

let insects = [];

class Insect {
  constructor(type, x, y) {
    this.type = type;
    this.sp = INSECTS[type];
    this.x = this.tx = x;
    this.y = this.ty = y;
    this.wait = random(30, 160); // frames before it moves on
    this.seed = random(1000);
    this.facing = 1;
  }

  title() {
    let { name, latin, kind } = this.sp;
    let what = kind === "dragonfly" ? "a dragonfly" : kind === "bee" ? "a bee" : "a small wild butterfly";
    return (/^[aeiou]/i.test(name) ? "An " : "A ") + name + " (" + latin + "), " + what + " of British Columbia.";
  }

  // where it can go next: dragonflies keep to the water's edge, the others visit the plants
  pickTarget() {
    let [left, right] = viewSpan();
    if (this.sp.kind === "dragonfly") {
      this.tx = constrain(this.x + random(-220, 220), left + 20, right - 20);
      this.ty = height * random(0.6, 0.72);
      return;
    }
    let flowers = landscape.plants.filter((p) => p.y > height * 0.74 && p.x > left && p.x < right);
    let to = flowers.length ? random(flowers) : null;
    this.tx = to ? to.x + random(-6, 6) : random(left + 30, right - 30);
    this.ty = to ? to.y - to.tall * random(0.75, 1) : height * random(0.76, 0.9);
  }

  update() {
    let [left, right] = viewSpan();
    // left far behind: it comes back from the nearer edge
    if (this.x < left - width * 0.6 || this.x > right + width * 0.6) {
      this.x = this.x < left ? left - 20 : right + 20;
      this.pickTarget();
    }
    if (calm) return;
    let away = dist(this.x, this.y, this.tx, this.ty);
    let t = frameCount * 0.05 + this.seed;
    if (away < 3) {
      // resting, or hovering in place
      if (this.sp.kind === "dragonfly") this.y += sin(t * 3) * 0.3;
      if (--this.wait <= 0) {
        this.pickTarget();
        this.wait = this.sp.kind === "dragonfly" ? random(50, 200) : random(90, 300);
      }
      return;
    }
    let speed = { dragonfly: 7, butterfly: 1.4, bee: 2.2 }[this.sp.kind];
    let step = min(speed, away);
    let [dx, dy] = [(this.tx - this.x) / away, (this.ty - this.y) / away];
    this.x += dx * step;
    this.y += dy * step;
    if (this.sp.kind === "butterfly") {
      this.x += (noise(this.seed, t) - 0.5) * 2.4;
      this.y += (noise(this.seed + 50, t) - 0.5) * 2.4 + sin(t * 4) * 0.6; // up and down as it flaps
    } else if (this.sp.kind === "bee") {
      this.x += sin(t * 5) * 0.9;
      this.y += cos(t * 7) * 0.7;
    }
    if (abs(dx) > 0.1) this.facing = dx > 0 ? 1 : -1;
  }

  moving() {
    return dist(this.x, this.y, this.tx, this.ty) >= 3 && !calm;
  }

  contains(px, py) {
    return dist(px, py, this.x, this.y) < 16 * insectSize();
  }

  show() {
    let s = insectSize();
    push();
    translate(this.x, this.y);
    scale(s * this.facing, s);
    strokeJoin(ROUND);
    strokeCap(ROUND);
    let flap = this.moving() ? frameCount * 0.9 + this.seed : frameCount * 0.06 + this.seed;
    if (this.sp.kind === "dragonfly") showDragonfly(this.sp, flap, this.moving());
    else if (this.sp.kind === "bee") showBee(flap);
    else showLittleButterfly(this.sp, flap);
    pop();
  }
}

function insectSize() {
  return constrain(height / 720, 0.7, 1.3);
}

// the part of the near layer that's on the screen now
function viewSpan() {
  let [sx] = lookShift();
  return [-sx, width - sx];
}

// four see-through wings, a long thin tail in segments, big eyes
function showDragonfly(sp, flap, moving) {
  let beat = moving ? sin(flap) * 0.25 : 0;
  stroke(...INK);
  strokeWeight(0.9);
  fill(235, 245, 250, 110);
  for (let [x, lean] of [[2, -0.25], [-3, 0.2]]) {
    for (let side of [-1, 1]) {
      push();
      translate(x, 0);
      rotate(side * (HALF_PI - 0.12) + lean * side + beat * side);
      ellipse(0, -11, 4.2, 22);
      pop();
    }
  }
  // the tail, behind
  strokeWeight(1);
  fill(...sp.tail);
  for (let k = 0; k < 7; k++) ellipse(-7 - k * 3.6, 0, 4.4 - k * 0.25, 2.6 - k * 0.12);
  fill(...sp.body);
  ellipse(0, 0, 8, 5);
  fill(...sp.body.map((c) => c * 0.7));
  circle(5, -0.5, 5); // the eyes
}

// a small butterfly: wings open and close as it flies, and slowly when it rests
function showLittleButterfly(sp, flap) {
  let open = 0.25 + 0.75 * abs(sin(flap));
  stroke(...INK);
  strokeWeight(0.9);
  fill(...sp.wing);
  push();
  scale(open, 1);
  ellipse(-4, -3, 9, 10);
  ellipse(4, -3, 9, 10);
  ellipse(-3.2, 3.2, 6.5, 6.5);
  ellipse(3.2, 3.2, 6.5, 6.5);
  noFill();
  stroke(...sp.edge);
  strokeWeight(1.2);
  arc(-4, -3, 9, 10, PI * 0.8, PI * 1.6);
  arc(4, -3, 9, 10, -PI * 0.6, PI * 0.2);
  pop();
  stroke(...INK);
  strokeWeight(1.6);
  line(0, -4, 0, 5);
  strokeWeight(0.7);
  line(0, -4, -2, -8);
  line(0, -4, 2, -8);
}

// round and fuzzy: yellow face and front, a black band, a yellow stripe, and a blur of wings
function showBee(flap) {
  stroke(...INK);
  strokeWeight(0.9);
  fill(240, 244, 250, 140);
  let lift = sin(flap) * 2;
  ellipse(-1, -5 - lift, 6, 8);
  ellipse(2, -5 + lift, 5, 7);
  fill(30, 28, 30);
  ellipse(-2, 0, 10, 8);
  noStroke();
  fill(244, 200, 60);
  ellipse(1.5, -1, 4.5, 6); // the yellow front
  rect(-5.5, -1.5, 2, 4.5, 1); // and a yellow stripe near the end
  stroke(...INK);
  strokeWeight(0.9);
  fill(30, 28, 30);
  circle(4.5, 0, 4); // the head
}

// some of each, in sight of where the person lies
function wakeInsects() {
  if (insects.length) return;
  let [left, right] = viewSpan();
  let at = (band) => [random(left + 40, right - 40), height * random(...band)];
  for (let type of ["darner", "meadowhawk", "darner"]) insects.push(new Insect(type, ...at([0.6, 0.72])));
  for (let type of ["blue", "sulphur", "crescent", "blue", "sulphur"]) insects.push(new Insect(type, ...at([0.76, 0.9])));
  for (let k = 0; k < 2; k++) insects.push(new Insect("bumblebee", ...at([0.78, 0.92])));
}

function showInsects() {
  wakeInsects();
  for (let insect of insects) insect.update();
  let [left, right] = viewSpan();
  for (let insect of insects) if (insect.x > left - 30 && insect.x < right + 30) insect.show();
}

function insectAt(px, py) {
  return insects.find((insect) => insect.contains(px, py)) ?? null;
}
