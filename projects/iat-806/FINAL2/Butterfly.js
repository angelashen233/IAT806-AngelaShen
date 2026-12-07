// One butterfly: what one person shared.
// A new one flies in from the words, lands on the person's shoulder, rests there a while,
// and then goes to live on a flower, where anyone can find it.
const INK_HSB = [240, 20, 8]; // the same black as the other lines
const WING_SIZE = 24; // the size the watercolour on the wings is painted at: as big as a butterfly gets

// The varieties. Each has the outline of one upper and one lower wing, and a pattern.
// They're drawn from imagination, loosely after real ones.
const KINDS = [
  { name: "swallowtail", pattern: "stripes", upper: [[0, -0.1], [0.45, -1.05], [1.3, -1.1], [1.05, -0.3], [0.3, 0.05]], lower: [[0.05, 0], [0.85, 0], [0.8, 0.6], [0.72, 1.5], [0.55, 1.45], [0.45, 0.75], [0.05, 0.5]] },
  { name: "monarch", pattern: "veins", upper: [[0, -0.1], [0.55, -1.05], [1.4, -0.95], [1.15, -0.1], [0.2, 0.08]], lower: [[0.05, 0], [1, 0.05], [0.95, 0.75], [0.4, 0.95], [0.03, 0.45]] },
  { name: "little blue", pattern: "dots", upper: [[0, 0], [0.15, -0.85], [0.8, -1.05], [1.15, -0.5], [0.75, 0.05]], lower: [[0.05, 0], [0.8, -0.02], [0.85, 0.6], [0.35, 0.75]] },
  { name: "longwing", pattern: "band", upper: [[0, -0.12], [0.85, -0.95], [1.75, -0.8], [1.6, -0.25], [0.2, 0.08]], lower: [[0.05, 0], [0.95, 0], [0.8, 0.5], [0.1, 0.5]] },
  { name: "comma", pattern: "dots", upper: [[0, -0.1], [0.35, -1.1], [0.75, -0.75], [1.25, -1.05], [1, -0.5], [1.25, -0.1], [0.2, 0.05]], lower: [[0.05, 0], [1.05, 0.05], [0.65, 0.35], [1, 0.75], [0.45, 1], [0.03, 0.45]] },
  { name: "peacock", pattern: "eyes", upper: [[0, -0.1], [0.4, -1], [1.25, -1.05], [1.3, -0.4], [0.9, 0], [0.2, 0.06]], lower: [[0.05, 0], [0.95, 0], [1.05, 0.55], [0.65, 0.95], [0.05, 0.5]] },
];

// rounds off the corners of an outline, the way a quick pen would
function soften(points) {
  for (let n = 0; n < 2; n++) {
    points = points.flatMap(([x, y], i) => {
      let [a, b] = points[(i + 1) % points.length];
      return [[x * 0.78 + a * 0.22, y * 0.78 + b * 0.22], [x * 0.22 + a * 0.78, y * 0.22 + b * 0.78]];
    });
  }
  return points;
}

class Butterfly {
  // isNew = false for butterflies that were saved earlier: they start on their flower.
  constructor(entry, isNew) {
    this.entry = entry;
    this.isNew = isNew;
    this.kind = KINDS[(entry.spot || 0) % KINDS.length]; // each new one is a different variety from the last
    let rough = (points) => soften(points.map(([x, y], i) => [x + (noise(entry.hue, i, x) - 0.5) * 0.16, y + (noise(entry.hue, i, y + 9) - 0.5) * 0.16]));
    this.upper = rough(this.kind.upper);
    this.lower = rough(this.kind.lower);
    this.number = Number(entry.id.split("-")[1]) || 1; // always the same for this butterfly
    this.beat = this.number % 100;
    this.angle = ((this.number % 13) - 6) * 0.06;
    this.doing = isNew ? "arriving" : "home";
    this.rested = 0; // frames spent on the shoulder
    if (isNew) {
      this.x = width / 2; // it comes down from where the words were written
      this.y = 10;
    } else {
      let flower = this.flower();
      this.x = flower.x;
      this.y = flower.y;
    }
  }

  flower() {
    // not under the bench
    let spots = landscape.flowers.filter(
      (spot) => abs(spot.x - sitter.x()) > (width < 500 ? 135 : 185) * sitter.size(),
    );
    // each has a flower of its own, spread over the meadow, until there are more butterflies than flowers
    let step = spots.length % 17 ? 17 : 19;
    return spots[((this.entry.spot || 0) * step) % spots.length] || { x: width / 2, y: height - 40 };
  }

  move() {
    let target = this.doing === "home" ? this.flower() : sitter.shoulder();
    let away = dist(this.x, this.y, target.x, target.y);

    if (calm) {
      this.x = target.x;
      this.y = target.y;
      away = 0;
    } else if (away > 2) {
      // it flutters more when it's further away, and steadies to land
      let speed = constrain(away * 0.028, 0.5, 3.4);
      let flutter = constrain(away / 70, 0, 1) * 2.6;
      this.x += ((target.x - this.x) / away) * speed + (noise(this.number, frameCount * 0.025) - 0.5) * 2 * flutter;
      this.y += ((target.y - this.y) / away) * speed + (noise(this.number + 90, frameCount * 0.025) - 0.5) * 2 * flutter;
    }
    this.flying = away > 6;

    if (this.doing === "arriving" && !this.flying) {
      this.doing = "resting";
      window.Music?.cue("land", this.entry.hue); // its colour chooses the note
    }
    if (this.doing === "resting") {
      this.rested += 1;
      if (this.rested > 600) this.doing = "home"; // about ten seconds
    }
  }

  size() {
    return this.doing === "home" ? constrain(height / 36, 12, 18) : constrain(height / 28, 16, 23);
  }

  contains(px, py) {
    return dist(this.x, this.y, px, py) < max(this.size() * 1.3, 14);
  }

  // The watercolour for its wings, painted once at WING_SIZE, on paper so the lines behind don't show.
  // It's stretched as they open and close, and when the butterfly is smaller on its flower.
  paintWings() {
    let h = this.entry.hue;
    let big = (outline) => outline.map(([x, y]) => [x * WING_SIZE, y * WING_SIZE]);
    let how = { spread: 1.6, layers: 18, grain: 0.35 };
    this.paint = {
      upper: washSprite(big(this.upper), hsbToRgb(h, 56, 97), { ...how, seed: this.number }, PAPER),
      lower: washSprite(big(this.lower), hsbToRgb((h + 28) % 360, 56, 97), { ...how, seed: this.number + 1 }, PAPER),
    };
  }

  // one wing, then its pattern
  wing(outline, s, hue, paint) {
    push();
    scale(s / WING_SIZE);
    showSprite(paint);
    pop();
    stroke(...INK_HSB);
    strokeWeight(2.2);
    noFill();
    beginShape();
    for (let [x, y] of outline) vertex(x * s, y * s);
    endShape(CLOSE);

    let middle = [0, 1].map((n) => outline.reduce((sum, point) => sum + point[n], 0) / outline.length);
    // a place between the middle of the wing and one of the points round its edge
    let toEdge = (i, t) => [0, 1].map((n) => lerp(middle[n], outline[floor(i * outline.length) % outline.length][n], t) * s);
    let pattern = this.kind.pattern;
    strokeWeight(1.3);
    if (pattern === "veins") for (let i of [0.25, 0.4, 0.55, 0.7]) line(0, 0, ...toEdge(i, 0.95));
    if (pattern === "stripes") for (let i of [0.3, 0.42, 0.54]) line(...toEdge(i, 0.95), ...toEdge(i, 0.35));
    noStroke();
    if (pattern === "veins" || pattern === "dots") {
      fill(...(pattern === "veins" ? [0, 0, 100] : INK_HSB));
      for (let i of [0.22, 0.34, 0.46, 0.58, 0.7]) circle(...toEdge(i, 0.72), s * 0.13);
    }
    if (pattern === "band") {
      stroke((hue + 180) % 360, 25, 100);
      strokeWeight(s * 0.2);
      line(...toEdge(0.28, 0.6), ...toEdge(0.8, 0.5));
    }
    if (pattern === "eyes") {
      for (let [c, size] of [[[48, 60, 100], 0.52], [INK_HSB, 0.32], [[200, 40, 100], 0.13]]) {
        fill(...c);
        circle(middle[0] * 1.15 * s, middle[1] * 1.15 * s, size * s);
      }
    }
  }

  show(chosen) {
    // wings: 1 is open, close to 0 is folded
    let open = this.flying ? abs(sin(frameCount * 0.3 + this.beat)) : 0.62 + 0.38 * sin(frameCount * 0.035 + this.beat);
    if (calm) open = 0.9;
    let s = this.size();
    if (!this.paint) this.paintWings();
    push();
    translate(this.x, this.y);
    rotate(this.angle);
    if (chosen) {
      noStroke();
      fill(255, 244, 200, 90);
      circle(0, 0, s * 3.6);
    }
    colorMode(HSB, 360, 100, 100, 100);
    let h = this.entry.hue;
    for (let side of [-1, 1]) {
      push();
      scale(side * max(open, 0.12), 1);
      this.wing(this.lower, s, (h + 28) % 360, this.paint.lower);
      this.wing(this.upper, s, h, this.paint.upper);
      pop();
    }
    stroke(...INK_HSB);
    strokeWeight(s * 0.17);
    line(0, -s * 0.5, 0, s * 0.55);
    strokeWeight(2);
    line(0, -s * 0.5, -s * 0.26, -s * 0.95);
    line(0, -s * 0.5, s * 0.26, -s * 0.95);
    pop();
  }
}
