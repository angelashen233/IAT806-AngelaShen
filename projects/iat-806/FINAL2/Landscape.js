// The view, drawn like my sketch: a few marker lines on paper, with watercolour under them (Watercolor.js).
// It starts with no colour. Every answer adds a little, and a flower where its butterfly lives.
const INK = [16, 16, 20];
const PAPER = [253, 253, 251];

// --- an unsteady hand ---------------------------------------------------
let wobbleMuch = 0.07; // how much the lines move. 0 is completely still
let wobbleEvery = 36; // how many frames until they move again. smaller is quicker

// How far a point strays from where it should be: a slow drift of the hand, and a small tremble.
function shaky(x, y, much, other = 0) {
  let again = (calm ? 0 : floor(frameCount / wobbleEvery) % 3) * wobbleMuch + other;
  let stray = (n) => (noise(x * 0.035 + n, y * 0.035 + n, again) - 0.5) * much * 2 + (noise(x * 0.3 + n, y * 0.3, again) - 0.5) * much * 0.45;
  return [x + stray(40), y + stray(90)];
}

// a line that wavers. g is where to draw it: the canvas, or a picture.
function roughLine(x1, y1, x2, y2, much = 5, other = 0, g = window) {
  let parts = max(2, ceil(dist(x1, y1, x2, y2) / 7));
  g.noFill();
  g.beginShape();
  for (let i = 0; i <= parts; i++) g.vertex(...shaky(lerp(x1, x2, i / parts), lerp(y1, y2, i / parts), much, other));
  g.endShape();
}

// a pen line: the hand presses harder in some places than others
function penLine(x1, y1, x2, y2, thick, much = 5, other = 0, g = window) {
  let parts = max(2, ceil(dist(x1, y1, x2, y2) / 6));
  let from = shaky(x1, y1, much, other);
  g.stroke(...INK);
  for (let i = 1; i <= parts; i++) {
    let to = shaky(lerp(x1, x2, i / parts), lerp(y1, y2, i / parts), much, other);
    g.strokeWeight(thick * (0.45 + noise(i * 0.13, x1, other) * 1.1));
    g.line(...from, ...to);
    from = to;
  }
}

class Landscape {
  constructor() {
    this.light = -1; // how much colour there is, 0 to 1
    this.flowers = []; // places where a butterfly can live
  }

  // the line where the water meets the mountains
  horizon() {
    return height * 0.62;
  }

  // the view is in the middle, with empty paper on both sides of a wide screen
  left() {
    return max(0, (width - 1040) / 2);
  }

  // a place in the view: x from 0 to 1 across it, y in heights above the horizon
  at([x, y]) {
    let start = this.left();
    return [start + x * (width - start * 2), this.horizon() - y * height];
  }

  // the mountains are one line. up stretches them as they breathe.
  ridge(up = 1) {
    return [[0.02, 0], [0.16, 0.13], [0.24, 0.08], [0.5, 0.4], [0.7, 0.14], [0.82, 0.25], [0.98, 0]].map(([x, y]) => this.at([x, y * up]));
  }

  // all the sky above the mountains: the sun is kept inside it, so it sets behind them
  aboveRidge(up = 1) {
    return [[0, this.horizon()], ...this.ridge(up), [width, this.horizon()], [width, 0], [0, 0]];
  }

  // the sun comes up a little with every answer
  sunAt() {
    return this.at([0.2, 0.06 + this.light * 0.26]);
  }

  // The watercolour under the lines (Watercolor.js). Sky, sun, lake and meadow are on one sheet, the
  // mountains on another, because they breathe and are stretched a little every frame.
  // There's more paint as more people answer.
  paintWashes() {
    let light = this.light;
    let start = this.left();
    let wide = width - start * 2;
    let base = this.horizon();
    let at = (point) => this.at(point);
    this.washes = sheet(width, height);
    this.hills = sheet(width, height);
    if (light <= 0) return;
    let pen = this.washes.ctx;

    // the sky, wet-in-wet: blue at the top, running into a warm glow above the horizon
    let sky = [[start + wide * 0.01, height * 0.03], [start + wide * 0.99, height * 0.05], [start + wide * 0.99, base], [start + wide * 0.01, base]];
    watercolour(pen, sky, [176, 204, 236], { strength: light * 0.6, spread: 28, layers: 24, wet: 8, grain: 0.25, seed: 1 });
    let glow = [[start + wide * 0.02, base - height * 0.25], [start + wide * 0.6, base - height * 0.17], [start + wide * 0.98, base - height * 0.12], [start + wide * 0.98, base], [start + wide * 0.02, base]];
    watercolour(pen, glow, [253, 218, 178], { strength: light * 0.65, spread: 30, layers: 24, wet: 12, grain: 0.2, seed: 2 });

    // the sun and the light round it, behind the mountains
    let [sx, sy] = this.sunAt();
    let size = height * 0.052;
    let clip = this.aboveRidge();
    watercolour(pen, oval(sx, sy, size * 2.4), [255, 226, 160], { strength: light * 0.7, spread: size * 0.5, layers: 20, wet: 14, grain: 0.15, clip, seed: 3 });
    watercolour(pen, oval(sx, sy, size), [250, 190, 60], { strength: light, spread: 4, layers: 30, blooms: 1, clip, seed: 4 });

    // the meadow, all the way across, with a cool shadow under the bench
    let meadow = [[8, base + height * 0.075], [width * 0.35, base + height * 0.09], [width * 0.7, base + height * 0.08], [width - 8, base + height * 0.07], [width - 8, height - 6], [8, height - 6]];
    watercolour(pen, meadow, [168, 204, 122], { strength: light * 0.5, spread: 24, layers: 24, wet: 3, blooms: 3, seed: 12 });
    let s = sitter.size();
    watercolour(pen, oval(sitter.x() - 8 * s, sitter.y() + 64 * s, 150 * s, 12 * s), [130, 140, 180], { strength: light * 0.45, spread: 6, layers: 18, seed: 13 });

    // the lake, the mountains' shadow in it, and the sun's path across it
    watercolour(pen, [[0.02, 0], [0.1, -0.07], [0.3, -0.1], [0.6, -0.085], [0.82, -0.09], [0.92, -0.06], [0.98, 0]].map(at), [110, 190, 215], { strength: light, spread: 9, blooms: 1, seed: 9 });
    watercolour(pen, [[0.3, 0], [0.72, 0], [0.64, -0.045], [0.4, -0.05]].map(at), [120, 140, 200], { strength: light * 0.4, spread: 8, layers: 18, wet: 4, seed: 10 });
    watercolour(pen, [[sx - size * 0.9, base + 4], [sx + size * 0.9, base + 4], [sx + size * 0.5, base + height * 0.085], [sx - size * 0.5, base + height * 0.085]], [250, 200, 90], { strength: light * 0.5, spread: 6, layers: 18, wet: 5, seed: 11 });

    // the mountains, and a darker glaze on the sides that face away from the sun
    let hills = this.hills.ctx;
    watercolour(hills, this.ridge(), [150, 165, 220], { strength: light * 0.85, spread: 12, layers: 36, blooms: 2, seed: 5 });
    [[[0.5, 0.4], [0.7, 0.14], [0.66, 0], [0.54, 0]], [[0.82, 0.25], [0.98, 0], [0.86, 0]], [[0.16, 0.13], [0.24, 0.08], [0.21, 0]]].forEach((side, i) =>
      watercolour(hills, side.map(at), [110, 118, 190], { strength: light * 0.45, spread: 8, layers: 24, seed: 6 + i }),
    );
  }

  paint(brightness) {
    this.light = brightness;
    if (!this.grain) this.makeGrain();
    randomSeed(8);
    this.flowers = [];
    let apart = constrain(width / 30, 25, 40); // room for a butterfly on each one
    for (let i = 0; i < 900 && this.flowers.length < 80; i++) {
      let spot = { x: random(22, width - 22), y: random(height * 0.75, height - 40) };
      if (this.flowers.some((other) => dist(other.x, other.y, spot.x, spot.y) < apart)) continue;
      this.flowers.push(spot);
    }
    this.drawStill();
  }

  // The parts that stay still: far hills, trees, grass and the shade under the bench.
  // They're drawn once into a picture, and again when someone answers. There are more trees each time.
  drawStill() {
    if (this.still) this.still.remove();
    if (this.cloud) this.cloud.remove();
    let start = this.left();
    let wide = width - start * 2;
    let base = this.horizon();
    let g = (this.still = createGraphics(width, height));
    g.strokeCap(ROUND);
    this.paintWashes();

    // pine trees on the far shore, at both ends of the lake
    let many = 4 + round(this.light * 12);
    for (let i = 0; i < many; i++) {
      let x = start + wide * (i % 2 ? 0.95 - (i >> 1) * 0.026 - random(0.008) : 0.05 + (i >> 1) * 0.026 + random(0.008));
      let tall = height * random(0.055, 0.1);
      let foot = base + 2;
      let half = tall * 0.27;
      let needles = [[x - half * 1.1, foot - tall * 0.14], [x + 2, foot - tall], [x + half * 1.2, foot - tall * 0.1]];
      watercolour(g, needles, [70, 132, 104], { strength: this.light * 0.8, spread: 3, layers: 14, grain: 0.3, seed: 40 + i });
      penLine(x, foot, x, foot - tall, 2.2, 2, i, g);
      for (let n = 1; n <= 4; n++) {
        let y = foot - tall * (1 - n * 0.21);
        let w = (half * n) / 4;
        penLine(x - w, y + w * 0.35, x, y - w * 0.3, 2, 2, i + n, g);
        penLine(x, y - w * 0.3, x + w, y + w * 0.35, 2, 2, i + n + 5, g);
      }
    }

    // tufts of grass: the colour is still, and the blades move in show()
    this.tufts = [];
    for (let i = 0; i < width / 34; i++) {
      let x = random(14, width - 14);
      let y = random(height * 0.79, height - 10);
      if (abs(x - sitter.x()) < 185 * sitter.size()) continue;
      let [w, h] = [random(34, 70), random(6, 12)];
      watercolour(g, oval(x, y, w / 2, h / 2, 16), [126, 178, 96], { strength: this.light * 0.6, spread: 5, layers: 12, seed: 80 + i });
      this.tufts.push({ x: x, y: y, blades: [-5, -1, 3, 7].map((lean) => [lean, random(9, 17)]) });
    }

    // the two trees close by
    let tall = min(height * 0.62, 190 + width * 0.12);
    let side = width < 600 ? 14 : max(tall * 0.3, start * 0.62);
    this.trees = [
      new Tree(side, height * 0.83, tall, [128, 180, 92], 1),
      new Tree(width - side, height * 0.86, tall * 0.88, [244, 166, 186], -1),
    ];
    for (let tree of this.trees) tree.paint(this.light);

    // quick strokes of shade under the bench
    let s = sitter.size();
    for (let i = 0; i < 15; i++) {
      let x = sitter.x() + (-140 + i * 19) * s;
      penLine(x, sitter.y() + 69 * s, x + 24 * s, sitter.y() + 61 * s, 1.5, 3, i, g);
    }

    // one cloud, used twice
    let c = (this.cloud = createGraphics(190, 80));
    c.strokeCap(ROUND);
    c.noStroke();
    c.fill(...PAPER);
    for (let [x, y, size] of [[58, 48, 42], [95, 38, 58], [134, 48, 44]]) c.circle(x, y, size);
    let before = null;
    for (let [x, y, r, from, to] of [[55, 50, 22, 2.8, 4.9], [93, 40, 30, 3.6, 5.9], [135, 50, 23, 4.5, 6.7]]) {
      before = null;
      for (let a = from; a <= to + 0.01; a += (to - from) / 7) {
        let point = [x + cos(a) * r, y + sin(a) * r];
        if (before) penLine(...before, ...point, 2.6, 3, 2, c);
        before = point;
      }
    }
    penLine(30, 60, 160, 61, 2.6, 4, 1, c);
  }

  // a small flower on a branch beside the place where a butterfly lives
  showFlower(x, y, kind, hue) {
    penLine(x, y, x + 2, y + 30, 2.4);
    penLine(x + 1, y + 23, x + 13, y + 13, 2.2, 4);
    penLine(x + 2, y + 26, x - 8, y + 19, 2.2, 4);
    push();
    translate(x + 14, y + 11);
    colorMode(HSB, 360, 100, 100);
    stroke(240, 20, 8);
    strokeWeight(1.6);
    fill((hue + 150) % 360, 42, 100);
    if (kind === 0) { // a daisy
      for (let a = 0; a < 6; a++) ellipse(cos((a * PI) / 3) * 4.4, sin((a * PI) / 3) * 4.4, 5.4, 5.4);
      fill(46, 70, 100);
      circle(0, 0, 4.5);
    } else if (kind === 1) { // a tulip
      this.shape([[-5, -7], [-2, -3], [0, -8], [3, -3], [6, -7], [5, 2], [0, 5], [-4, 2]]);
    } else if (kind === 2) { // a bell
      this.shape([[0, -4], [4, -1], [5, 5], [2, 4], [0, 7], [-2, 4], [-5, 5], [-4, -1]]);
    } else { // a round poppy
      this.shape([[-6, -2], [-2, -6], [3, -5], [7, -1], [4, 4], [-3, 4]]);
      fill(240, 20, 8);
      circle(0, -1, 3);
    }
    pop();
  }

  // little flecks where ink and paint miss the low parts of the paper
  makeGrain() {
    let size = 420;
    this.grain = createGraphics(size, size);
    this.grain.pixelDensity(1);
    this.grain.loadPixels();
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        let dip = noise(x * 0.32, y * 0.32, 7) + random(-0.13, 0.13);
        this.grain.pixels[(y * size + x) * 4 + 3] = dip > 0.66 ? 200 : dip > 0.57 ? 80 : 10;
      }
    }
    this.grain.updatePixels();
  }

  // lets the paper through everything that's been drawn
  showGrain() {
    let pen = drawingContext;
    pen.save();
    pen.globalCompositeOperation = "destination-out";
    for (let x = 0; x < width; x += 420) for (let y = 0; y < height; y += 420) pen.drawImage(this.grain.elt, x, y, 420, 420);
    pen.restore();
  }

  show() {
    clear();
    let start = this.left();
    let wide = width - start * 2;
    let base = this.horizon();
    let at = ([x, y]) => [start + x * wide, base - y * height];
    // drawn along the points, going a little too far at each end, like a quick pen
    let pen = (points, thick, much = 5) => {
      for (let i = 1; i < points.length; i++) {
        let [[x1, y1], [x2, y2]] = [points[i - 1], points[i]];
        let over = 7 / dist(x1, y1, x2, y2);
        penLine(x1, y1, lerp(x1, x2, 1 + over), lerp(y1, y2, 1 + over), thick, much, i);
        penLine(lerp(x1, x2, 0.1), lerp(y1, y2, 0.1), lerp(x1, x2, 0.75), lerp(y1, y2, 0.75), thick * 0.35, much * 1.5, i + 20); // gone over again, not quite in the same place
      }
    };
    strokeJoin(ROUND);
    strokeCap(ROUND);
    let up = 1 + breath() * 0.035; // how much the mountains have breathed in

    // the watercolour goes on first, under all the lines, like glazes: the mountains breathe with the rest
    push();
    drawingContext.globalCompositeOperation = "multiply";
    drawingContext.drawImage(this.washes.canvas, 0, 0, width, height);
    translate(0, base);
    scale(1, up);
    translate(0, -base);
    drawingContext.drawImage(this.hills.canvas, 0, 0, width, height);
    pop();

    // the sun comes up a little with every answer, and is hidden where it's behind the mountains
    let sun = this.sunAt();
    let sunSize = height * (0.052 + breath() * 0.01);
    let round = (r, turn) => Array.from({ length: 25 }, (_, i) => [sun[0] + cos((i / 24) * turn) * (r + i * 0.15), sun[1] + sin((i / 24) * turn) * r]);
    push();
    trace(drawingContext, this.aboveRidge(up));
    drawingContext.clip();
    this.ink(3);
    noFill();
    beginShape();
    for (let point of round(sunSize, TWO_PI * 1.06)) vertex(...shaky(...point, 4)); // it doesn't quite meet
    endShape();
    pop();

    // clouds, drifting very slowly
    for (let [x, y, size, pace] of [[0.3, 0.05, 1, 0.0021], [0.8, 0.12, 0.72, 0.0016]]) {
      let drift = calm ? 0 : sin(frameCount * pace + x * 9) * wide * 0.05;
      let w = min(190, wide * 0.3) * size;
      image(this.cloud, start + x * wide + drift - w / 2, height * y + 14, w, w * 0.42);
    }

    // birds come when it's light
    this.ink(2.2);
    for (let [i, [x, y]] of [[0.66, 0.2], [0.7, 0.17], [0.73, 0.215]].entries()) {
      if (this.light < 0.3 + i * 0.2) continue;
      let flap = calm ? 0 : sin(frameCount * 0.05 + i * 2) * 3;
      let [bx, by] = [start + x * wide, y * height];
      roughLine(bx - 10, by - 4 - flap, bx, by + 2, 2);
      roughLine(bx, by + 2, bx + 10, by - 5 - flap, 2);
    }

    // the mountains are one line. They breathe too.
    let ridge = this.ridge(up);
    // snow: the paint lifted off the tops, back to white paper
    for (let [x, y, s] of [[0.5, 0.4, 1], [0.82, 0.25, 0.6]]) {
      let snow = [[-0.065, -0.08], [-0.025, -0.055], [0, -0.09], [0.03, -0.055], [0.051, -0.068]];
      let points = snow.map(([dx, dy]) => at([x + dx * s, (y + dy * s) * up]));
      noStroke();
      fill(...PAPER, 235);
      this.shape([at([x, y * up]), ...points]);
      pen(points, 2.6);
    }
    pen(ridge, 4.5, 7);
    // a few strokes for the side that's in shadow
    this.ink(1.7);
    for (let [x, y, long] of [[0.545, 0.27, 0.11], [0.575, 0.235, 0.12], [0.605, 0.2, 0.1], [0.635, 0.165, 0.08], [0.855, 0.16, 0.07], [0.88, 0.12, 0.06], [0.2, 0.08, 0.04]]) {
      roughLine(...at([x, y * up]), ...at([x - 0.022, (y - long) * up]), 4, x * 9);
    }

    // the lake
    pen([at([0.02, 0]), at([0.98, 0])], 4, 6);
    for (let [x, y, long] of [[0.12, 0.03, 0.07], [0.72, 0.035, 0.08], [0.84, 0.06, 0.05]]) {
      let drift = calm ? 0 : sin(frameCount * 0.015 + x * 20) * 6;
      penLine(start + x * wide + drift, base + y * height, start + (x + long) * wide + drift, base + y * height + 3, 2.6, 4);
    }

    // the sun in the water
    strokeWeight(3);
    stroke(250, 190, 60, this.light * 210);
    for (let i = 0; i < 5; i++) {
      let long = (34 - i * 5) * (calm ? 1 : 0.8 + noise(i, frameCount * 0.01) * 0.5);
      roughLine(sun[0] - long, base + 9 + i * height * 0.015, sun[0] + long, base + 9 + i * height * 0.015, 3, i);
    }

    image(this.still, 0, 0);
    this.ink(1.7);
    for (let { x, y, blades } of this.tufts) {
      let lean = wind(x) * 7;
      for (let [out, tall] of blades) line(x + out * 0.4, y, x + out + lean * (tall / 12), y - tall);
    }
    for (let tree of this.trees) tree.show(this.light);

    // a flower for each butterfly that has settled
    for (let butterfly of butterflies) {
      if (butterfly.doing !== "home") continue;
      let { x, y } = butterfly.flower();
      this.showFlower(x, y, (butterfly.entry.spot || 0) % 4, butterfly.entry.hue);
    }
  }

  ink(thick) {
    stroke(...INK);
    strokeWeight(thick);
  }

  shape(points) {
    beginShape();
    for (let point of points) vertex(...point);
    endShape(CLOSE);
  }
}
