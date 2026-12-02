// The view, drawn like my sketch: a few marker lines on paper.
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
function penLine(x1, y1, x2, y2, thick, much = 5, other = 0) {
  let parts = max(2, ceil(dist(x1, y1, x2, y2) / 6));
  let from = shaky(x1, y1, much, other);
  stroke(...INK);
  for (let i = 1; i <= parts; i++) {
    let to = shaky(lerp(x1, x2, i / parts), lerp(y1, y2, i / parts), much, other);
    strokeWeight(thick * (0.45 + noise(i * 0.13, x1, other) * 1.1));
    line(...from, ...to);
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

  // on a wide screen the view starts to the right of the questions
  left() {
    return width >= 900 ? max(470, width * 0.36) : 0;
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
    let wide = width - start;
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

    // the sun comes up a little with every answer
    let sun = at([0.2, 0.06 + this.light * 0.26]);
    let sunSize = height * (0.052 + breath() * 0.01);
    let round = (r, turn) => Array.from({ length: 25 }, (_, i) => [sun[0] + cos((i / 24) * turn) * (r + i * 0.15), sun[1] + sin((i / 24) * turn) * r]);
    this.wash(round(sunSize, TWO_PI), [250, 190, 60]);
    this.ink(3);
    noFill();
    beginShape();
    for (let point of round(sunSize, TWO_PI * 1.06)) vertex(...shaky(...point, 4)); // it doesn't quite meet
    endShape();

    // the mountains are one line
    let ridge = [[0.02, 0], [0.16, 0.13], [0.24, 0.08], [0.5, 0.4], [0.68, 0.16], [0.82, 0.29], [1, 0.09]].map(([x, y]) => at([x, y * (1 + breath() * 0.035)])); // they breathe too
    noStroke();
    fill(...PAPER); // hides the part of the sun that's behind them
    this.shape([...ridge, [width, base]]);
    this.wash([...ridge, [width, base]], [150, 165, 220]);
    pen(ridge, 4, 7);
    // snow
    for (let [x, y, s] of [[0.5, 0.4, 1], [0.82, 0.29, 0.7]]) {
      let snow = [[-0.065, -0.08], [-0.025, -0.055], [0, -0.09], [0.03, -0.055], [0.051, -0.068]];
      let points = snow.map(([dx, dy]) => at([x + dx * s, (y + dy * s) * (1 + breath() * 0.035)]));
      pen(points, 3);
    }

    // the lake
    let shore = [[0.02, 0], [0.1, -0.07], [0.3, -0.1], [0.6, -0.085], [0.85, -0.11], [1, -0.1], [1, 0]].map(at);
    this.wash(shore, [110, 190, 215]);
    pen([at([0.02, 0]), [width, base]], 4, 6);
    for (let [x, y, long] of [[0.12, 0.03, 0.07], [0.72, 0.035, 0.08], [0.88, 0.065, 0.06]]) {
      let drift = calm ? 0 : sin(frameCount * 0.015 + x * 20) * 6;
      penLine(start + x * wide + drift, base + y * height, start + (x + long) * wide + drift, base + y * height + 3, 2.6, 4);
    }

    // a flower for each butterfly that has settled
    for (let butterfly of butterflies) {
      if (butterfly.doing !== "home") continue;
      let { x, y } = butterfly.flower();
      penLine(x, y, x + 2, y + 27, 2.6);
      penLine(x + 1, y + 21, x + 9, y + 12, 2.6, 4);
    }
  }

  // Watercolour: thin layers that don't quite line up, and a darker edge where the paint dries.
  // There's more paint as more people answer.
  wash(points, c) {
    if (this.light === 0) return;
    let edge = [];
    points.forEach(([x1, y1], i) => {
      let [x2, y2] = points[(i + 1) % points.length];
      let parts = max(1, ceil(dist(x1, y1, x2, y2) / 22));
      for (let n = 0; n < parts; n++) edge.push([lerp(x1, x2, n / parts), lerp(y1, y2, n / parts)]);
    });
    for (let i = 0; i < 5; i++) {
      if (i < 4) noStroke();
      else stroke(...c, 40 * this.light);
      strokeWeight(5);
      fill(...c, 8 + this.light * 30);
      this.shape(edge.map(([x, y]) => shaky(x, y, 9 + i * 5, 30 + i * 3)));
    }
    noStroke();
    // pools of paint, inside the shape
    push();
    drawingContext.beginPath();
    edge.forEach(([x, y]) => drawingContext.lineTo(x, y));
    drawingContext.closePath();
    drawingContext.clip();
    let xs = points.map(([x]) => x);
    let ys = points.map(([, y]) => y);
    for (let i = 0; i < 12; i++) {
      let [x, y] = [lerp(min(xs), max(xs), noise(i * 9.1, 3) * 1.6 - 0.3), lerp(min(ys), max(ys), noise(i * 7.3, 8) * 1.6 - 0.3)];
      let r = (max(ys) - min(ys)) * (0.15 + noise(i * 5) * 0.4);
      fill(...c, this.light * 20);
      this.shape(Array.from({ length: 28 }, (_, n) => {
        let a = (n / 28) * TWO_PI;
        let far = r * (0.6 + noise(cos(a) + 5, sin(a) + 5, i) * 0.9);
        return [x + cos(a) * far * 1.5, y + sin(a) * far];
      }));
    }
    pop();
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
