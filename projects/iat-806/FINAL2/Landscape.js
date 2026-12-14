// The view, drawn like my sketch: a few marker lines on paper, with watercolour under them (Watercolor.js).
// It's British Columbia (Scenes.js): mountains in layers, a big lake, and the province's trees, grown
// procedurally (Tree.js). The world itself is grown new every visit from a segment map (World.js).
//
// It's drawn in depth layers, so you can look around (sketch.js, the camera):
//   back:   the sky, the sun, three ranges of mountains, the lake and the forest on its far shore
//   clouds: the clouds, which drift past at their own depth
//   fore:   the meadow, the grass, the trees close by, the bench, and everything on it
// Turning moves the near layers further than the far ones, and looking up brings the sky down into view.
//
// Each person who rests on the bench has a view of their own. When one has gone and the next arrives, the
// new view is sketched in: the lines first, sweeping across the paper, then the paint.
// It starts with no colour. Every answer to the person on the bench adds a little, and a flower where its
// butterfly lives.
const INK = [16, 16, 20];
const PAPER = [253, 253, 251];

// how far each layer moves when you look around: the near ones move most
// The clouds are in three layers: thin high streaks furthest off (high), the heaped clouds (clouds), and low
// banks drifting across the mountains, in front of them (low).
const DEPTH = { high: 0.55, clouds: 0.68, back: 0.8, low: 0.86, fore: 1 };

// Fog over everything far away: its lines show at 30%, so the bench, the person and the butterflies stand
// out, and the words you write over the view are easy to read.
const FOG = 0.3;
let inkFade = 1; // how strong the pen is right now: 1 close by, FOG far away

// what's been worked out about each range of mountains (Landscape.remember): forgotten with its world
const RANGE_MEMO = new WeakMap();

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
  g.stroke(...INK, 255 * inkFade);
  for (let i = 1; i <= parts; i++) {
    let to = shaky(lerp(x1, x2, i / parts), lerp(y1, y2, i / parts), much, other);
    g.strokeWeight(thick * (0.45 + noise(i * 0.13, x1, other) * 1.1));
    g.line(...from, ...to);
    from = to;
  }
}

// drawn along the points, going a little too far at each end, like a quick pen.
// range: [from, to] across the picture; parts outside it aren't drawn, since nobody can see them.
function penAlong(points, thick, much = 5, range = [-Infinity, Infinity]) {
  for (let i = 1; i < points.length; i++) {
    let [[x1, y1], [x2, y2]] = [points[i - 1], points[i]];
    if (max(x1, x2) < range[0] || min(x1, x2) > range[1]) continue;
    let over = 7 / max(1, dist(x1, y1, x2, y2));
    penLine(x1, y1, lerp(x1, x2, 1 + over), lerp(y1, y2, 1 + over), thick, much, i);
    penLine(lerp(x1, x2, 0.1), lerp(y1, y2, 0.1), lerp(x1, x2, 0.75), lerp(y1, y2, 0.75), thick * 0.35, much * 1.5, i + 20); // gone over again
  }
}

// a sheet of paper off the screen for a part of the world: (x0, y0) is its top left, in the world
function layerSheet(x0, y0, w, h, density = 1) {
  let s = sheet(w, h, density);
  s.ctx.translate(-x0, -y0);
  return { ...s, x0, y0 };
}

function showSheet(s, mix = "multiply", alpha = 1) {
  if (!s) return; // no colour yet
  let pen = drawingContext;
  pen.save();
  pen.globalCompositeOperation = mix;
  pen.globalAlpha *= alpha;
  pen.drawImage(s.canvas, s.x0, s.y0, s.w, s.h);
  pen.restore();
}

class Landscape {
  constructor() {
    this.light = -1; // how much colour there is, 0 to 1
    this.flowers = []; // places where a butterfly can live
    this.who = null; // whose view this is: the number of the person on the bench
    this.born = 0; // when this view started being sketched in, in milliseconds. 0: it was already there
    this.world = null; // what World.js grew for them
    this.trees = [];
    this.plants = [];
    this.near = []; // the trees and plants, back to front
  }

  get scene() {
    return SCENES[(this.who || 0) % SCENES.length];
  }

  // the line where the water meets the mountains
  horizon() {
    return height * 0.56;
  }

  // how wide the view straight ahead is: on a wide screen it doesn't stretch, the world just goes on
  wide() {
    return min(width, 1100);
  }

  left() {
    return (width - this.wide()) / 2;
  }

  // a place in the view: x in view widths (0 to 1 straight ahead), y in heights above the water
  at([x, y]) {
    return [this.left() + x * this.wide(), this.horizon() - y * height];
  }

  // the extra paper round the picture, for looking around
  padX() {
    return panX() * YAW_MAX + 60;
  }
  padY() {
    return panY() + 60;
  }

  // the part of the world, in view widths, that can ever be seen from here
  span() {
    return [(-this.padX() - this.left()) / this.wide() - 0.05, (width + this.padX() - this.left()) / this.wide() + 0.05];
  }

  // a range, cut to what can be seen, in the picture. up stretches it as it breathes. While a frame is
  // drawn (showBack), only the part on the screen now; when the washes are painted, all of it.
  range(points, up = 1) {
    let [from, to] = this.view || this.span();
    let i0 = max(0, floor((from - X_FROM) / X_STEP));
    let i1 = min(points.length - 1, ceil((to - X_FROM) / X_STEP));
    let out = [];
    for (let i = i0; i <= i1; i++) out.push(this.at([points[i][0], points[i][1] * up]));
    return out;
  }

  ridge(up = 1) {
    return this.range(this.world.near, up);
  }

  // the outline of a range down to the water, to paint
  body(points, up = 1) {
    let line = this.range(points, up);
    return [[line[0][0], this.horizon()], ...line, [line[line.length - 1][0], this.horizon()]];
  }

  // all the sky above a line of mountains
  above(line) {
    let top = -this.padY() - 20;
    return [[line[0][0], this.horizon()], ...line, [line[line.length - 1][0], this.horizon()], [line[line.length - 1][0], top], [line[0][0], top]];
  }

  // the skyline: wherever any range is highest
  skyline(up = 1, ranges = ["near", "mid", "far"]) {
    let w = this.world;
    let lines = ranges.map((name) => w[name]);
    let top = w.near.map(([x], i) => {
      let y = 0;
      for (let line of lines) if (line[i][1] > y) y = line[i][1];
      return [x, y];
    });
    return this.range(top, up);
  }

  // the big lake, from the far shore to the meadow, all the way round
  lake() {
    let [from, to] = this.span();
    let edge = [];
    for (let k = 0; k <= 16; k++) {
      let x = lerp(to, from, k / 16);
      edge.push([x, -0.11 - (noise(x * 3, 9) - 0.5) * 0.05]);
    }
    return [[from, 0], [to, 0], ...edge].map((point) => this.at(point));
  }

  // the sun comes up a little with every answer
  sunAt() {
    return this.at([this.world.sun, 0.05 + this.light * 0.3]);
  }

  // ---------------------------------------------------------------------------
  // Painting: the watercolour under the lines, painted once for each view and kept.
  // Sky and sun on one sheet, the mountains on another (they breathe and are stretched a little every
  // frame), the lake on a third, and the meadow on a fourth, which moves with the near things.
  // ---------------------------------------------------------------------------
  // (A step at a time: see work(). Before anyone has answered there's no colour, and no sheets at all.)
  // n: where the new sheets go (see stillSteps)
  *washSteps(n) {
    let light = this.light;
    let w = this.world;
    let base = this.horizon();
    let at = (point) => this.at(point);
    let [X0, X1] = [-this.padX(), width + this.padX()];
    let Y0 = -this.padY();
    n.skyWash = n.hillWash = n.waterWash = n.meadowWash = null;
    if (light <= 0) return;
    n.skyWash = layerSheet(X0, Y0, X1 - X0, base - Y0 + 10);
    n.hillWash = layerSheet(X0, Y0, X1 - X0, base - Y0 + 10);
    n.waterWash = layerSheet(X0, base - 10, X1 - X0, height * 0.22);
    n.meadowWash = layerSheet(X0, base, X1 - X0, height - base);
    let big = { density: 1, layers: 15 };

    // the sky, wet-in-wet: deep blue overhead, paler lower down, and a warm glow above the mountains
    let sky = n.skyWash.ctx;
    watercolour(sky, [[X0 + 10, Y0 + 10], [X1 - 10, Y0 + 10], [X1 - 10, base], [X0 + 10, base]], [176, 204, 236], { ...big, strength: light * 0.6, spread: 34, wet: 10, grain: 0.25, seed: 1 });
    yield;
    watercolour(sky, [[X0 + 10, Y0 + 10], [X1 - 10, Y0 + 10], [X1 - 10, height * 0.02], [X0 + 10, height * 0.08]], [140, 180, 232], { ...big, strength: light * 0.55, spread: 40, wet: 16, grain: 0.2, seed: 6 });
    yield;
    let [sx, sy] = this.sunAt();
    let glow = [[X0 + 10, base - height * 0.18], [sx - width * 0.3, base - height * 0.26], [sx, base - height * 0.34], [sx + width * 0.3, base - height * 0.26], [X1 - 10, base - height * 0.18], [X1 - 10, base], [X0 + 10, base]];
    watercolour(sky, glow, [253, 218, 178], { ...big, strength: light * 0.6, spread: 30, wet: 14, grain: 0.2, seed: 2 });
    yield;

    // the sun and the light round it, behind every range
    let size = height * 0.05;
    let clip = this.above(this.skyline());
    watercolour(sky, oval(sx, sy, size * 2.4), [255, 226, 160], { strength: light * 0.7, spread: size * 0.5, layers: 20, wet: 14, grain: 0.15, clip, seed: 3 });
    watercolour(sky, oval(sx, sy, size), [250, 190, 60], { strength: light, spread: 4, layers: 30, blooms: 1, clip, seed: 4 });
    yield;

    // the mountains: the far range pale and blue in the haze, the middle one deeper, the near one strongest,
    // each only where it shows above the ones in front. Then a darker glaze on the sides facing away from
    // the sun, and dark bare rock.
    let hills = n.hillWash.ctx;
    watercolour(hills, this.body(w.far), [184, 196, 230], { ...big, strength: light * 0.7, spread: 14, wet: 3, clip: this.above(this.skyline(1, ["near", "mid"])), seed: 15 });
    yield;
    watercolour(hills, this.body(w.mid), [158, 172, 220], { ...big, strength: light * 0.75, spread: 12, wet: 2, clip: this.above(this.ridge()), seed: 16 });
    yield;
    watercolour(hills, this.body(w.near), [134, 152, 208], { ...big, layers: 26, strength: light * 0.85, spread: 10, blooms: 3, seed: 5 });
    yield;
    let [from, to] = this.span();
    let shaded = this.peaks(w.near).filter((i) => w.near[i][0] > from && w.near[i][0] < to);
    for (let [n, i] of shaded.entries()) {
      watercolour(hills, shadowSide(w.near, i, w.sun).map(at), [100, 110, 180], { strength: light * 0.45, spread: 7, layers: 18, seed: 20 + n });
      if (n % 4 === 3) yield;
    }
    if (w.rock) watercolour(hills, [...w.rock, [w.rock[w.rock.length - 1][0], 0], [w.rock[0][0], 0]].map(at), [70, 70, 86], { strength: light * 0.7, spread: 4, layers: 24, seed: 30 });
    yield;

    // the lake, deeper further out, with the mountains upside down in it and the sun's path across it
    let water = n.waterWash.ctx;
    let lake = this.lake();
    watercolour(water, lake, w.lake, { ...big, layers: 26, strength: light, spread: 10, blooms: 3, seed: 9 });
    yield;
    watercolour(water, [[from, 0], [to, 0], [to, -0.04], [from, -0.035]].map(at), w.lake.map((part) => part * 0.8), { ...big, strength: light * 0.5, spread: 8, wet: 4, seed: 14 });
    yield;
    let mirrored = this.range(w.near).map(([x, y]) => [x, base + (base - y) * 0.32]);
    watercolour(water, [[mirrored[0][0], base], ...mirrored, [mirrored[mirrored.length - 1][0], base]], [118, 130, 190], { ...big, strength: light * 0.35, spread: 8, wet: 5, clip: lake, seed: 10 });
    watercolour(water, [[sx - size * 0.9, base + 4], [sx + size * 0.9, base + 4], [sx + size * 0.5, base + height * 0.12], [sx - size * 0.5, base + height * 0.12]], [250, 200, 90], { strength: light * 0.5, spread: 6, layers: 18, wet: 5, clip: lake, seed: 11 });
    yield;

    // the meadow, all the way round, with a cool shadow under the bench
    let meadow = n.meadowWash.ctx;
    let top = [[X0 + 8, base + height * 0.12], [width * 0.35, base + height * 0.14], [width * 0.7, base + height * 0.13], [X1 - 8, base + height * 0.115]];
    watercolour(meadow, [...top, [X1 - 8, height - 6], [X0 + 8, height - 6]], [168, 204, 122], { ...big, strength: light * 0.5, spread: 24, wet: 3, blooms: 5, seed: 12 });
    let s = sitter.size();
    watercolour(meadow, oval(sitter.x() - 8 * s, sitter.y() + 64 * s, 150 * s, 12 * s), [130, 140, 180], { strength: light * 0.45, spread: 6, layers: 18, seed: 13 });
  }

  // Paints the view for how much colour there is, and whose view it is. Slowly, it is painted a little
  // each frame by work(), and draw() waits for it.
  paint(brightness, who, slowly = false) {
    this.light = brightness;
    let fresh = this.who !== who;
    if (fresh) this.born = this.who === null || calm ? 0 : millis(); // a new view is sketched in
    this.who = who;
    if (!this.world || this.world.who !== who) this.world = { ...makeWorld(this.scene, who), who };
    if (!this.grain) this.makeGrain();
    randomSeed(8); // the flowers are in the same places in every view, so the butterflies keep their homes
    this.flowers = [];
    let apart = constrain(width / 30, 25, 40); // room for a butterfly on each one
    for (let i = 0; i < 900 && this.flowers.length < 80; i++) {
      let spot = { x: random(22, width - 22), y: random(height * 0.75, height - 40) };
      if (this.flowers.some((other) => dist(other.x, other.y, spot.x, spot.y) < apart)) continue;
      this.flowers.push(spot);
    }
    randomSeed((WORLD_SEED % 100000) + who * 17); // but the trees are new
    el("scene-name").textContent = this.world.name + ", British Columbia. Grown new for this visit from a map of the kind of place, not a real one.";
    this.job?.return(); // one still being painted is given up
    this.job = this.stillSteps();
    this.jobBorn = slowly ? fresh && !calm : this.born; // a new view, painted slowly, is sketched in once it's ready
    // only more colour, the same view at the same size: the old one stays up and keeps moving meanwhile
    this.jobQuiet = slowly && !fresh && this.paintedSize === width + "x" + height;
    if (!slowly) this.work(Infinity);
  }

  // Paints the still view a few milliseconds at a time, so the page can keep answering while it works.
  // Returns true once the view is finished.
  work(budget) {
    if (!this.job) return true;
    let stop = performance.now() + budget;
    while (performance.now() < stop) {
      if (this.job.next().done) {
        this.job = null;
        if (this.jobBorn) this.born = millis(); // the sketching-in starts when the paint is ready
        return true;
      }
    }
    return false;
  }

  // How far the new view has been sketched in: the lines sweep across first, then the paint comes in.
  sketched() {
    if (!this.born) return { ink: 1, paint: 1 };
    let t = millis() - this.born;
    return { ink: constrain(t / 2800, 0, 1), paint: constrain((t - 1800) / 2600, 0, 1) };
  }

  // keeps what's drawn to the part that has been sketched so far, with a ragged edge like a pencil's
  clipToSketched() {
    let { ink } = this.sketched();
    if (ink >= 1) return;
    let reach = ink * (width + 120) - 60;
    let edge = [[0, 0]];
    for (let y = 0; y <= height; y += 20) edge.push([reach + (noise(y * 0.02, 5) - 0.5) * 80, y]);
    edge.push([0, height]);
    trace(drawingContext, edge);
    drawingContext.clip();
  }

  // ---------------------------------------------------------------------------
  // The parts that stay still, drawn once into pictures, and again when someone answers: the forest on the
  // far shore, the clouds, the grass and the trees close by. (Under the bench is left clear: that's where
  // you write, index.html.)
  // ---------------------------------------------------------------------------
  // The new pictures are painted off to one side (n) while the old ones stay up, and swapped in when
  // they're all done: so when someone answers, the view keeps moving while its colour is painted.
  *stillSteps() {
    let n = {};
    let pictures = (of) => [of.still, of.shore, of.high, ...(of.cloudPictures || []), ...(of.lowClouds || []).map((c) => c.g), ...(of.walls || []).map((w) => w.g)];
    let done = false;
    try {
      yield* this.stillParts(n);
      done = true;
    } finally {
      if (!done) for (let picture of pictures(n)) picture?.remove(); // given up for a newer one (paint)
    }
    let old = pictures(this);
    if (n.near) for (let thing of this.near || []) thing.stamp?.g.remove(); // new trees: the old ones' stamps go
    Object.assign(this, n);
    for (let picture of old) picture?.remove();
    this.paintedSize = width + "x" + height;
  }

  *stillParts(n) {
    let w = this.world;
    let base = this.horizon();
    let [X0, X1] = [-this.padX(), width + this.padX()];
    yield* this.washSteps(n);
    // its own random numbers: the view keeps moving while this is painted, and may use p5's
    let rnd = makeRandom((WORLD_SEED % 100000) + w.who * 29 + 5);
    let rand = (a = 1, b) => (b === undefined ? rnd() * a : a + rnd() * (b - a));

    // firs and cedars along the far shore, where the map says there's forest. They and the clouds are far
    // away, so they're drawn in the fog.
    inkFade = FOG;
    let top = base - height * 0.14;
    let g = (n.shore = createGraphics(X1 - X0, base - top + 10));
    g.pixelDensity(Math.min(1.5, window.devicePixelRatio || 1)); // far off in the fog: it needn't be Retina-sharp, and it's very wide
    g.translate(-X0, -top);
    g.strokeCap(ROUND);
    let [from, to] = this.span();
    let i = 0;
    for (let x = from; x < to; x += 0.006 + rand(0.008)) {
      if (!w.forest(x) || rand() < 0.15 - this.light * 0.1) continue; // thick forest
      let [px] = this.at([x, 0]);
      let tall = height * rand(0.04, 0.085);
      let foot = base + 3;
      let half = tall * 0.24;
      let needles = [[px - half * 1.1, foot - tall * 0.12], [px + 1, foot - tall], [px + half * 1.15, foot - tall * 0.1]];
      watercolour(g, needles, [56 + rand(-10, 10), 112 + rand(-14, 10), 92], { strength: this.light * 0.85, spread: 3, layers: 6, grain: 0.3, seed: 40 + i });
      penLine(px, foot, px, foot - tall, 2, 2, i, g);
      for (let b = 1; b <= 4; b++) {
        let y = foot - tall * (1 - b * 0.21);
        let wid = (half * b) / 4;
        penLine(px - wid, y + wid * 0.45, px, y - wid * 0.2, 1.8, 2, i + b, g); // the branches hang down a little
        penLine(px, y - wid * 0.2, px + wid, y + wid * 0.45, 1.8, 2, i + b + 5, g);
      }
      i++;
      if (i % 40 === 0) {
        inkFade = 1; // (other things may draw between the steps)
        yield;
        inkFade = FOG;
      }
    }

    // the clouds, each its own shape
    n.cloudPictures = [];
    for (let [k, cloud] of w.clouds.entries()) {
      n.cloudPictures.push(this.drawCloud(cloud, k));
      if (k % 4 === 3) {
        inkFade = 1;
        yield;
        inkFade = FOG;
      }
    }
    // and the layers above and below them: thin high streaks, and low banks across the mountains
    yield* this.highSteps(n, X0, X1);
    yield* this.lowSteps(n, X0, X1);
    inkFade = 1;
    // the forest round the clearing: rows of trees at the meadow's edge, open in front of them
    yield* this.wallSteps(n, X0, X1);

    // tufts of grass, all the way round: the colour is still, and the blades move in showFore()
    let low = height * 0.74;
    g = n.still = createGraphics(X1 - X0, height - low);
    g.pixelDensity(1); // only soft paint, all the way round: on a Retina screen, 2x would be four times the memory for no difference
    g.translate(-X0, -low);
    g.strokeCap(ROUND);
    n.tufts = [];
    for (let k = 0; k < (X1 - X0) / 34; k++) {
      let x = rand(X0 + 14, X1 - 14);
      let y = rand(height * 0.79, height - 10);
      let [tw, th] = [rand(34, 70), rand(6, 12)];
      let blades = [-5, -1, 3, 7].map((lean) => [lean, rand(9, 17)]);
      if (abs(x - sitter.x()) < 185 * sitter.size()) continue;
      watercolour(g, oval(x, y, tw / 2, th / 2, 16), [126, 178, 96], { strength: this.light * 0.6, spread: 5, layers: 7, seed: 80 + k });
      n.tufts.push({ x, y, blades });
      if (k % 30 === 29 && this.light > 0) yield;
    }

    // An answer only brings more colour: the trees stay as they are, already painted (they're shown as
    // strong as the light is), so only a new person or a new window size grows new ones.
    let grownFor = w.who + " " + width + " " + height;
    if (this.grownFor === grownFor) return;
    n.grownFor = grownFor;

    // the trees close by: the trees of this kind of place (Tree.js), different every time, and more of
    // them round about, all the way out, for when you turn
    let tall = min(height * 0.78, 230 + width * 0.14);
    let side = width < 600 ? 18 : max(tall * 0.22, this.left() * 0.62 + 40);
    let spots = [{ x: side, y: height * 0.86, size: random(0.92, 1.06), turn: 1 }, { x: width - side, y: height * 0.87, size: random(0.8, 0.95), turn: -1 }];
    if (random() < 0.75) spots.push({ x: side + tall * random(0.18, 0.26), y: height * 0.8, size: random(0.52, 0.66), turn: 1 });
    if (random() < 0.45) spots.push({ x: width - side - tall * random(0.2, 0.28), y: height * 0.81, size: random(0.5, 0.62), turn: -1 });
    let around = round(YAW_MAX * 2.5); // a few for each turn, each way (fewer than before: quicker)
    for (let k = 0; k < around; k++) {
      let out = (k + random(0.3, 0.9)) / around * YAW_MAX * panX();
      spots.push({ x: -out, y: height * random(0.8, 0.9), size: random(0.6, 1.05), turn: random() < 0.5 ? 1 : -1 });
      out = (k + random(0.3, 0.9)) / around * YAW_MAX * panX();
      spots.push({ x: width + out, y: height * random(0.8, 0.9), size: random(0.6, 1.05), turn: random() < 0.5 ? 1 : -1 });
    }
    // and the understory: small trees and bushes, all along the meadow, but never in front of the bench
    let reach = YAW_MAX * panX();
    let clear = max(150, width * 0.2);
    for (let k = 0; k < round(6 + YAW_MAX * 4); k++) {
      let x = random(-reach, width + reach);
      if (abs(x - width / 2) < clear) continue;
      spots.push({ x, y: height * random(0.83, 0.94), size: random(0.85, 1.15), turn: random() < 0.5 ? 1 : -1, under: true });
    }
    spots.sort((a, b) => a.y - b.y); // the ones further back first
    // how wet the ground is along the meadow: a layer of noise that picks which trees grow where
    let soak = random(1000);
    n.trees = spots.map(({ x, y, size, turn, under }) => makeTree(x, y, tall * size, turn, w.woods, noise(soak + x * 0.0016), under));
    // the ferns, moss, lilies, sedges and grasses (Plants.js), and everything near, drawn back to front
    n.plants = growPlants(n.trees, w.woods, reach);
    n.near = [...n.trees, ...n.plants].sort((a, b) => a.y - b.y);
    // Their watercolour isn't painted all at once (there are dozens, all the way round): each is painted
    // when it first comes into sight, and the rest a few at a time while nothing else is happening.
  }

  // paints a tree's watercolour, once, if it hasn't been yet (with no colour yet, there's nothing to paint)
  ready(tree) {
    if (tree.painted || this.light <= 0) return;
    tree.paint();
    tree.painted = true;
  }

  // The trees' watercolour, a few milliseconds a frame, nearest to where you're looking first: when the
  // colour first comes, it's brushed into the trees one by one, and the frames never stall for it.
  paintAhead(budget = 8) {
    if (this.light <= 0) return;
    let start = performance.now();
    let [fx] = lookShift(DEPTH.fore);
    let middle = width / 2 - fx;
    let waiting = this.trees.filter((tree) => !tree.painted).sort((a, b) => abs(a.x - middle) - abs(b.x - middle));
    for (let tree of waiting) {
      if (performance.now() - start > budget) break;
      this.ready(tree);
    }
  }

  // A cloud (its outline from World.js, makeCloud): paper-white, a soft grey wash along its base, warm
  // where the sun catches its top, and the pen round its edge, lighter along the bottom.
  // A heap of cloud is lit from above: the tops of its billows are paper-white (warm where the sun catches
  // them), it greys towards its flat base, and the side away from the sun is cooler. Where one billow sits
  // in front of another, the pen dips in a little way, so it looks round and heaped, not flat.
  drawCloud(cloud, k) {
    let c = createGraphics(200, 90);
    c.pixelDensity(Math.min(1.5, window.devicePixelRatio || 1));
    c.strokeCap(ROUND);
    c.noStroke();
    c.fill(...PAPER);
    c.beginShape();
    for (let p of cloud.outline) c.vertex(...p);
    c.endShape(CLOSE);
    let xs = cloud.outline.map((p) => p[0]);
    let ys = cloud.outline.map((p) => p[1]);
    let [first, last, top] = [min(...xs), max(...xs), min(...ys)];
    let base = cloud.flat;
    let tall = base - top;
    let light = this.light;
    let clip = cloud.outline;
    let shadeLeft = this.world.sun > cloud.x; // the sun's side is lit; the far side is in shade
    watercolour(c, [[first, base - tall * 0.5], [last, base - tall * 0.56], [last, base + 4], [first, base + 4]], [176, 184, 214], { strength: light * 0.45, spread: 5, layers: 12, wet: 4, clip, seed: 300 + k });
    watercolour(c, [[first + 4, base - 9], [last - 4, base - 11], [last - 10, base + 2], [first + 10, base + 2]], [140, 148, 190], { strength: light * 0.4, spread: 3, layers: 9, wet: 2, clip, seed: 340 + k });
    let side = shadeLeft ? first + (last - first) * 0.22 : last - (last - first) * 0.22;
    watercolour(c, oval(side, top + tall * 0.6, (last - first) * 0.22, tall * 0.4), [186, 192, 222], { strength: light * 0.3, spread: 6, layers: 9, wet: 5, clip, seed: 360 + k });
    watercolour(c, oval((first + last) / 2 + (shadeLeft ? 10 : -10), top + tall * 0.28, (last - first) * 0.3, tall * 0.16), [253, 214, 170], { strength: light * 0.35, spread: 6, layers: 9, wet: 3, clip, seed: 320 + k });
    // the billows: from a dip between two of them along the top, the pen goes a little way in and down
    let n = cloud.outline.length;
    let mx = (first + last) / 2;
    for (let i = 10; i < n; i += 10) {
      let [px, py] = cloud.outline[i];
      if (py > base - tall * 0.35 || (i / 10) % 2) continue; // only every other dip, along the top
      let inward = mx > px ? 1 : -1;
      c.strokeWeight(1.3);
      penLine(px, py, px + inward * tall * 0.16, py + tall * 0.2, 1.3, 1.5, i + k, c);
      penLine(px + inward * tall * 0.16, py + tall * 0.2, px + inward * tall * 0.2, py + tall * 0.38, 1, 1.5, i + k + 3, c);
    }
    for (let i = 0; i < n; i++) {
      let a = cloud.outline[i];
      let b = cloud.outline[(i + 1) % n];
      let low = a[1] > base - 5 && b[1] > base - 5;
      if (low && i % 3 === 0) continue; // the base, drawn broken and lighter
      penLine(...a, ...b, low ? 1.6 : 2.4, 2.5, i + k, c);
    }
    return c;
  }

  // The high layer, furthest off: thin streaks of cirrus right across the sky, a cool wash with the sun
  // warm in the ones near it, and the fine hooked strokes of mares' tails. One wide picture, all round.
  *highSteps(n, X0, X1) {
    let w = this.world;
    let rnd = makeRandom((WORLD_SEED % 100000) + w.who * 53 + 11);
    let top = (n.highTop = -this.padY());
    let bottom = this.horizon() - height * 0.3;
    let g = (n.high = createGraphics(X1 - X0, bottom - top));
    g.pixelDensity(1); // soft, far off and very wide
    g.translate(-X0, -top);
    g.strokeCap(ROUND);
    let [sx] = this.sunAt();
    let many = round((X1 - X0) / 150);
    inkFade = FOG * 0.75;
    for (let k = 0; k < many; k++) {
      let x = X0 + 80 + rnd() * (X1 - X0 - 160);
      let y = top + 40 + rnd() * (bottom - top - 80);
      let long = 110 + rnd() * 260;
      let thick = 3 + rnd() * 6;
      let tilt = (rnd() - 0.5) * 0.16;
      let streak = Array.from({ length: 18 }, (_, i) => {
        let a = (i / 18) * TWO_PI;
        return [x + cos(a) * long * 0.5, y + sin(a) * thick * (1 + 0.4 * cos(a * 2)) - cos(a) * long * 0.5 * tilt];
      });
      let warm = abs(x - sx) < width * 0.35;
      watercolour(g, streak, warm ? [252, 222, 196] : [198, 208, 232], { strength: this.light * 0.45, spread: thick, layers: 9, wet: 4, grain: 0.2, seed: 600 + k });
      // its tails: long fine strokes along it, each hooked up at its end
      for (let j = 0; j < 1 + floor(rnd() * 3); j++) {
        let off = (rnd() - 0.5) * thick * 2.4;
        let from = [x - long * (0.5 - rnd() * 0.2), y + off + long * 0.5 * tilt];
        let to = [x + long * (0.45 - rnd() * 0.15), y + off - long * 0.45 * tilt];
        penLine(...from, ...to, 1.1, 2.5, k * 5 + j, g);
        penLine(...to, to[0] + 10 + rnd() * 10, to[1] - 5 - rnd() * 6, 1, 1.5, k * 5 + j + 2, g);
      }
      if (k % 6 === 5) {
        inkFade = 1;
        yield;
        inkFade = FOG * 0.75;
      }
    }
    inkFade = FOG;
  }

  // The low layer, nearest of the clouds: long soft banks lying across the mountains' sides, in front of
  // them, so a range goes into cloud and out again. Paper, softened, so they hide what's behind them a
  // little; greyer along their base; the pen only along their tops, and broken.
  *lowSteps(n, X0, X1) {
    let w = this.world;
    let rnd = makeRandom((WORLD_SEED % 100000) + w.who * 97 + 23);
    n.lowClouds = [];
    let many = round((X1 - X0) / (this.wide() * 0.55));
    for (let k = 0; k < many; k++) {
      let long = this.wide() * (0.22 + rnd() * 0.24);
      let deep = long * (0.11 + rnd() * 0.05);
      let pad = 24;
      let g = createGraphics(ceil(long + pad * 2), ceil(deep + pad * 2));
      g.pixelDensity(1);
      g.strokeCap(ROUND);
      let pen = g.drawingContext;
      let base = pad + deep; // its flat bottom
      let heaps = 4 + floor(rnd() * 4);
      let tops = [];
      pen.save();
      pen.filter = "blur(5px)";
      pen.fillStyle = "rgba(253,253,251,0.9)";
      for (let i = 0; i < heaps; i++) {
        let cx = pad + long * ((i + 0.5) / heaps) + (rnd() - 0.5) * long * 0.06;
        let r = (long / heaps) * (0.6 + rnd() * 0.35);
        let up = deep * (0.45 + rnd() * 0.5) * (1 - abs(i / (heaps - 1) - 0.5) * 0.6); // higher in the middle
        pen.beginPath();
        pen.ellipse(cx, base - up * 0.5, r, up * 0.6 + 2, 0, 0, Math.PI * 2);
        pen.fill();
        tops.push([cx, base - up * 1.1, r]);
      }
      pen.fillRect(pad + long * 0.05, base - deep * 0.35, long * 0.9, deep * 0.35);
      pen.restore();
      // cut off below its base, so it lies flat
      pen.save();
      pen.globalCompositeOperation = "destination-out";
      pen.filter = "blur(3px)";
      pen.fillRect(0, base + 3, g.width, g.height);
      pen.restore();
      watercolour(g, [[pad, base - deep * 0.35], [pad + long, base - deep * 0.4], [pad + long, base + 2], [pad, base + 2]], [168, 176, 206], { strength: this.light * 0.4, spread: 4, layers: 9, wet: 5, mix: "source-atop", seed: 700 + k });
      inkFade = FOG * 0.8;
      for (let [i, [cx, cy, r]] of tops.entries()) {
        if (rnd() < 0.3) continue;
        let pts = Array.from({ length: 6 }, (_, j) => {
          let a = PI * (1.12 + (j / 5) * 0.76);
          return [cx + cos(a) * r * 0.8, cy + (sin(a) + 1) * (base - cy) * 0.5];
        });
        for (let j = 1; j < pts.length; j++) penLine(...pts[j - 1], ...pts[j], 1.4, 1.5, k * 9 + i + j, g);
      }
      inkFade = FOG;
      let x = X0 + ((k + 0.2 + rnd() * 0.6) / many) * (X1 - X0);
      let y = this.horizon() - height * (0.04 + rnd() * 0.1) - (pad + deep); // its base lies above the water
      n.lowClouds.push({ g, x: x - long / 2 - pad, y, pace: 0.0006 + rnd() * 0.0008, phase: rnd() * 6 });
      if (k % 2 === 1) {
        inkFade = 1;
        yield;
        inkFade = FOG;
      }
    }
  }

  // Someone's own drawing, floating as a cloud (Upload.js sends every third one up here): a big heaped
  // cloud, painted like the others, with their picture painted onto it, drifting slowly with the clouds.
  showDrawnClouds() {
    let drawn = butterflies.filter((b) => b.entry.asCloud && b.ownPicture());
    if (!drawn.length) return;
    this.drawnPuffs ??= new Map();
    let [sx, sy] = lookShift(DEPTH.clouds);
    drawn.forEach((b, k) => {
      let key = b.entry.id;
      let puff = this.drawnPuffs.get(key);
      if (!puff || puff.light !== this.light) {
        puff?.g.remove();
        let cloud = makeCloud(makeRandom(900 + k * 31), 0, 0);
        puff = { g: this.drawCloud(cloud, 60 + k), light: this.light };
        this.drawnPuffs.set(key, puff);
      }
      let w = min(320, this.wide() * 0.34);
      let h = w * 0.45;
      let [x] = this.at([0.14 + ((k * 0.37) % 0.78), 0]);
      x += sx - w / 2 + (calm ? 0 : sin(frameCount * 0.0013 + k * 2.1) * this.wide() * 0.05);
      let y = height * (0.02 + (k % 3) * 0.055) + sy;
      if (x > width || x + w < 0 || y > height) return;
      image(puff.g, x, y, w, h);
      let d = h * 1.05;
      let pen = drawingContext;
      pen.save();
      pen.globalCompositeOperation = "multiply"; // painted onto the cloud, like a glaze
      pen.globalAlpha = 0.92;
      pen.drawImage(b.ownPicture(), x + w / 2 - d / 2, y + h * 0.52 - d / 2, d, d);
      pen.restore();
    });
  }

  // The forest round the clearing. They lie in a clearing in the woods: two rows of firs, cedars and
  // hemlocks stand close together along the meadow's far edge, the back row smaller and lost in the fog,
  // the front row tall. In front of them the trees open, so you see out across the lake to the mountains;
  // turn, and it's forest all round. Painted once, each row on its own picture, at its own depth.
  *wallSteps(n, X0, X1) {
    let rnd = makeRandom((WORLD_SEED % 100000) + this.world.who * 41 + 3);
    let rand = (a, b) => a + rnd() * (b - a);
    let middle = sitter.x();
    let rows = [
      { depth: 0.9, base: 0.69, tall: [0.14, 0.28], step: [9, 20], gap: 0.3, fade: FOG * 1.5, green: [70, 110, 94], strength: 0.6, weight: 1.3, mist: 0.17 },
      { depth: 0.95, base: 0.75, tall: [0.3, 0.56], step: [16, 34], gap: 0.46, fade: 0.62, green: [52, 94, 72], strength: 0.8, weight: 1.9, mist: 0.22 },
    ];
    n.walls = [];
    for (let [k, row] of rows.entries()) {
      // where the trees stand: thick away from the opening in front of the person, and taller there
      let trees = [];
      for (let x = X0; x < X1; x += rand(...row.step)) {
        let away = abs(x - middle) / this.wide();
        let thick = constrain((away - row.gap) / 0.22, 0, 1);
        thick = thick * thick * (3 - 2 * thick);
        if (rnd() > thick * 0.95 + 0.02) continue;
        let tall = height * rand(...row.tall) * (0.7 + 0.45 * thick);
        trees.push({ x, y: height * row.base + rnd() * height * 0.02, tall, half: tall * rand(0.15, 0.21), seed: 1000 + k * 500 + trees.length });
      }
      trees.sort((a, b) => a.y - b.y);
      let top = height * (row.base - row.tall[1] * 1.2) - 10;
      let bottom = height * (row.base + 0.03);
      let g = createGraphics(X1 - X0, bottom - top);
      g.pixelDensity(1); // soft and far: one to one is plenty, and it's very wide
      g.translate(-X0, -top);
      g.strokeJoin(ROUND);
      g.strokeCap(ROUND);
      for (let [i, t] of trees.entries()) {
        // a spire of drooping boughs: their tips, and a notch in between each
        let side = (s) => {
          let points = [];
          for (let b = 1; b <= 7; b++) {
            let f = b / 7;
            let yy = t.y - t.tall * (1 - f * 0.86);
            let w = t.half * pow(f, 0.85) * rand(0.8, 1.15);
            points.push([t.x + s * w * 0.3, yy - t.tall * 0.02], [t.x + s * w, yy + w * 0.3]);
          }
          return points;
        };
        let outline = [[t.x, t.y - t.tall], ...side(1), [t.x + t.half * 0.2, t.y - t.tall * 0.1], [t.x - t.half * 0.2, t.y - t.tall * 0.1], ...side(-1).reverse()];
        g.noStroke();
        g.fill(...PAPER); // paper first, so the trees behind don't show through
        g.beginShape();
        for (let p of outline) g.vertex(...p);
        g.endShape(CLOSE);
        let tint = row.green.map((c) => c + rand(-12, 12));
        watercolour(g, outline, tint, { strength: this.light * row.strength, spread: 3, layers: 4, grain: 0.3, seed: t.seed });
        if (this.light > 0 && k === 1) watercolour(g, shadeOf(outline, t.half * 0.35, 0.75), darker(tint, 0.55), { strength: this.light * 0.4, spread: 2, layers: 3, clip: outline, seed: t.seed + 7 }); // (the far row is too far for it to show)
        g.stroke(...INK, 255 * row.fade);
        g.strokeWeight(row.weight);
        g.noFill();
        g.beginShape();
        for (let p of outline) g.vertex(...p);
        g.endShape(CLOSE);
        g.strokeWeight(row.weight * 1.2);
        g.line(t.x, t.y, t.x, t.y - t.tall * 0.12); // the trunk at its foot
        if (i % 24 === 23) yield;
      }
      n.walls.push({ g, x0: X0, y0: top, depth: row.depth, base: height * row.base, mist: height * row.mist });
      yield;
    }
  }

  // The forest rows, each with fog lying in it (called after showFog, before the near things). Each layer
  // of trees stands a little out of the fog behind it, so the forest goes back and back.
  showMiddle() {
    for (let [k, wall] of (this.walls || []).entries()) {
      let [sx, sy] = lookShift(wall.depth);
      push();
      walkInto(wall.depth);
      image(wall.g, wall.x0 + sx, wall.y0 + sy);
      this.fogBand(wall.base + sy, wall.mist, sx, k, 0.7 - k * 0.12);
      pop();
    }
  }

  // a layer of fog lying along the ground at y: thickest low down, thinning upwards, with soft banks
  // drifting through it. shift: how far its layer has moved as you look round.
  fogBand(y, deep, shift, k, much) {
    let pen = drawingContext;
    pen.save();
    let fog = pen.createLinearGradient(0, y - deep, 0, y + deep * 0.3);
    fog.addColorStop(0, "rgba(240,244,247,0)");
    fog.addColorStop(0.7, `rgba(240,244,247,${much})`);
    fog.addColorStop(1, `rgba(240,244,247,${much * 0.3})`);
    pen.fillStyle = fog;
    pen.fillRect(0, y - deep, width, deep * 1.3);
    let span = width * 1.8;
    for (let b = 0; b < 4; b++) {
      let drift = calm ? 0 : frameCount * (0.15 + b * 0.04 + k * 0.05);
      let x = ((((b * 0.47 + k * 0.2) * span + drift + shift) % span) + span) % span - width * 0.4;
      let r = width * (0.18 + (b % 2) * 0.08);
      let bank = pen.createRadialGradient(x, y - deep * 0.25, 0, x, y - deep * 0.25, r);
      bank.addColorStop(0, `rgba(240,244,247,${much * 0.8})`);
      bank.addColorStop(1, "rgba(240,244,247,0)");
      pen.fillStyle = bank;
      pen.beginPath();
      pen.ellipse(x, y - deep * 0.25, r, deep * 0.55, 0, 0, Math.PI * 2);
      pen.fill();
    }
    pen.restore();
  }

  // Mist on the ground in the clearing, in front of everything: low, thin, drifting slowly, so the grass
  // and the feet of the trees go soft. Drawn on the screen, after the near things (sketch.js).
  showGroundMist() {
    let [fx] = lookShift(DEPTH.fore);
    this.fogBand(height * 0.97, height * 0.22, fx * 0.1, 2, 0.4);
  }

  // Rain, at the beginning: grey over the sky, and drops falling slantwise in three layers, the far ones
  // short and faint, the near ones long and dark, with little splashes in the grass. level: 0 to 1.
  showRain(level) {
    if (level <= 0.01) return;
    this.drops ??= Array.from({ length: 260 }, (_, i) => ({ x: Math.random(), y: Math.random(), z: [0.35, 0.65, 1][i % 3] }));
    let pen = drawingContext;
    pen.save();
    let grey = pen.createLinearGradient(0, 0, 0, height * 0.75);
    grey.addColorStop(0, `rgba(120,128,142,${0.28 * level})`);
    grey.addColorStop(1, `rgba(150,156,168,${0.08 * level})`);
    pen.fillStyle = grey;
    pen.globalCompositeOperation = "multiply";
    pen.fillRect(0, 0, width, height);
    pen.restore();
    strokeCap(ROUND);
    let slant = 0.22;
    let many = floor(this.drops.length * level);
    for (let k = 0; k < many; k++) {
      let d = this.drops[k];
      if (!calm) {
        d.y += (0.012 + 0.016 * d.z) * (0.8 + 0.4 * level);
        d.x -= (0.012 + 0.016 * d.z) * slant * (height / width);
        if (d.y > 1) {
          d.y -= 1.05;
          d.x = Math.random() * 1.1;
        }
        if (d.x < -0.05) d.x += 1.1;
      }
      let long = height * (0.018 + 0.03 * d.z);
      let [x, y] = [d.x * width, d.y * height];
      stroke(...INK, (50 + 110 * d.z) * level);
      strokeWeight(0.6 + 0.9 * d.z);
      line(x, y, x + long * slant, y - long);
    }
    // splashes: a few small marks in the grass, here and there, each frame
    if (!calm) {
      stroke(...INK, 120 * level);
      strokeWeight(1);
      for (let k = 0; k < 14 * level; k++) {
        let x = Math.random() * width;
        let y = height * (0.74 + Math.random() * 0.25);
        line(x - 3, y - 2, x - 1, y);
        line(x + 1, y, x + 3, y - 2);
      }
    }
  }

  // the low banks, at their depth, drifting a little (called at the end of showBack)
  showLow() {
    push();
    walkInto(DEPTH.low);
    let [lx, ly] = lookShift(DEPTH.low);
    for (let c of this.lowClouds || []) {
      let drift = calm ? 0 : sin(frameCount * c.pace + c.phase) * this.wide() * 0.06;
      let x = c.x + lx + drift;
      if (x > width || x + c.g.width < 0) continue;
      image(c.g, x, c.y + ly);
    }
    pop();
  }

  // A small flower on a branch, where a butterfly lives. It grows from what someone wrote: grow goes from
  // 0 (a shoot coming out of the ground) to 1 (open), and it leans with the wind.
  showFlower(x, y, kind, hue, grow = 1) {
    if (grow <= 0) return;
    push();
    translate(x + 2, y + 30); // from where it comes out of the ground
    rotate(calm ? 0 : sin(frameCount * 0.03 + x * 0.05) * wind(x) * 0.05);
    scale(0.25 + 0.75 * grow, grow);
    translate(-x - 2, -y - 30);
    // two long leaves at its foot, and the stem curving up to the flower, thinner as it goes
    let green = plantTint([88, 138, 70], this.light);
    stroke(...INK);
    strokeWeight(1.1);
    fill(...green);
    blade(x + 1, y + 30, 16, -0.85, 0.55, 2.8);
    blade(x + 3, y + 30, 13, 0.75, -0.35, 2.4);
    noFill();
    let stem = Array.from({ length: 7 }, (_, i) => {
      let t = i / 6;
      return [lerp(lerp(x + 2, x + 1, t), lerp(x + 1, x + 14, t), t), lerp(lerp(y + 30, y + 16, t), lerp(y + 16, y + 11, t), t)];
    });
    for (let i = 1; i < stem.length; i++) {
      strokeWeight(lerp(2.4, 1.3, i / 6));
      line(...stem[i - 1], ...stem[i]);
    }
    push();
    translate(x + 14, y + 11);
    colorMode(HSB, 360, 100, 100, 1);
    let h = (hue + 150) % 360;
    let petal = [h, 38 + 20 * this.light, 100];
    let shade = [h, 58 + 20 * this.light, 74];
    stroke(240, 20, 8);
    strokeWeight(0.9);
    if (kind === 0) { // an aster: a ring of narrow petals, the back ones in shade, and a domed yellow middle
      for (let ring = 0; ring < 2; ring++) {
        fill(...(ring ? petal : shade));
        for (let a = 0; a < 12; a++) {
          let turn = ((a + ring * 0.5) / 12) * TWO_PI;
          push();
          rotate(turn);
          ellipse(4.8 - ring * 0.4, 0, 7.4 - ring * 0.8, 2.4);
          pop();
        }
      }
      fill(44, 80, 98);
      circle(0, 0, 5);
      noStroke();
      fill(30, 90, 62);
      for (let d = 0; d < 5; d++) circle(cos(d * 1.3) * 1.2, sin(d * 1.3) * 1.2 + 0.4, 0.9);
    } else if (kind === 1) { // a tulip: a cup of three petals, the two behind darker, one in front, a line down it
      fill(...shade);
      leafShape(-1.5, 5, 12, 3.6, -0.42);
      leafShape(1.5, 5, 12, 3.6, 0.42);
      fill(...petal);
      leafShape(0, 5.5, 12.5, 4.4, 0);
      noFill();
      strokeWeight(0.6);
      line(0, 4, 0, -4);
    } else if (kind === 2) { // a harebell: a bell hanging from a bent stalk, its mouth flared into five points
      noFill();
      strokeWeight(1.1);
      line(-2, -6, 1, -3);
      fill(...petal);
      strokeWeight(0.9);
      this.shape([[-1, -4], [3, -4], [5, 1], [7.5, 5], [5, 4.5], [3.5, 7], [1, 5], [-1.5, 7], [-3, 4.5], [-5.5, 5.5], [-3.5, 1]]);
      noStroke();
      fill(...shade, 0.8);
      ellipse(1, 5, 6, 2.2); // the shadow inside its mouth
    } else { // a poppy: four broad crinkled petals, darker where they meet, and a dark middle ringed with stamens
      for (let a = 0; a < 4; a++) {
        push();
        rotate((a / 4) * TWO_PI + 0.4);
        fill(...(a % 2 ? petal : shade));
        beginShape();
        for (let i = 0; i <= 8; i++) {
          let t = (i / 8) * PI;
          let r = 6.6 * (1 + (i % 2 ? 0.06 : 0));
          vertex(cos(t - HALF_PI) * r * 0.75 + 3.2, sin(t - HALF_PI) * r);
        }
        endShape(CLOSE);
        pop();
      }
      noStroke();
      fill(h, 70, 40, 0.5);
      circle(0, 0, 6);
      fill(110, 50, 22);
      circle(0, 0, 3);
      fill(240, 20, 8);
      for (let d = 0; d < 8; d++) circle(cos((d / 8) * TWO_PI) * 2.6, sin((d / 8) * TWO_PI) * 2.6, 0.9);
    }
    pop();
    pop();
  }

  // where the clouds are now, on the screen: { x, y, w, h } of each
  clouds() {
    if (!this.world) return [];
    let [sx, sy] = lookShift(DEPTH.clouds);
    return this.world.clouds.map((cloud, i) => {
      let drift = calm ? 0 : sin(frameCount * cloud.pace + i * 2.3) * this.wide() * 0.05;
      let w = min(200, this.wide() * 0.3) * cloud.size;
      let [x] = this.at([cloud.x, 0]);
      return { x: x + drift - w / 2 + sx, y: height * cloud.y + 14 + sy, w, h: w * 0.45 };
    });
  }

  // Little flecks where ink and paint miss the low parts of the paper: 420 x 420 of noise, made once and
  // kept as a picture (assets/grain.png), so it's loaded rather than worked out pixel by pixel (that was
  // a fifth of a second). It was made with:
  //   for each pixel: dip = noise(x * 0.32, y * 0.32, 7) + random(-0.13, 0.13)
  //                   alpha = dip > 0.66 ? 200 : dip > 0.57 ? 80 : 10
  makeGrain() {
    this.grain = new Image();
    this.grain.src = "assets/grain.png";
  }

  // lets the paper through everything that's been drawn
  showGrain() {
    if (!this.grain.complete || !this.grain.naturalWidth) return; // (still coming)
    let pen = drawingContext;
    pen.save();
    pen.globalCompositeOperation = "destination-out";
    for (let x = 0; x < width; x += 420) for (let y = 0; y < height; y += 420) pen.drawImage(this.grain, x, y, 420, 420);
    pen.restore();
  }

  // ---------------------------------------------------------------------------
  // Every frame. showBack() is called with nothing moved; it moves its own layers. showFore() is called
  // with the near layer already moved into place (sketch.js).
  // ---------------------------------------------------------------------------
  showBack() {
    let w = this.world;
    let base = this.horizon();
    let up = 1 + breath() * 0.035; // how much the mountains have breathed in
    let at = ([x, y]) => this.at([x, y * up]);
    let [bx, by] = lookShift(DEPTH.back);
    let seen = [-bx - 30, width - bx + 30]; // what's on the screen, in this layer
    this.view = seen.map((sx, i) => (sx - this.left()) / this.wide() + (i ? 0.1 : -0.1)); // the same, in the world
    let paint = this.sketched().paint;
    strokeJoin(ROUND);
    strokeCap(ROUND);
    inkFade = FOG; // everything far away is in the fog (showFog() is drawn over it after, in sketch.js)

    push();
    walkInto(DEPTH.back);
    translate(bx, by);
    // the sky and the sun's paint
    showSheet(this.skyWash, "multiply", paint);

    // the sun, and the far range, hidden where they're behind the ranges in front
    let sun = this.sunAt();
    let sunSize = height * (0.05 + breath() * 0.01);
    let round = (r, turn) => Array.from({ length: 25 }, (_, i) => [sun[0] + cos((i / 24) * turn) * (r + i * 0.15), sun[1] + sin((i / 24) * turn) * r]);
    push();
    trace(drawingContext, this.above(this.skyline(up)));
    drawingContext.clip();
    this.ink(3);
    noFill();
    beginShape();
    for (let point of round(sunSize, TWO_PI * 1.06)) vertex(...shaky(...point, 4)); // it doesn't quite meet
    endShape();
    pop();

    // birds come when it's light
    this.ink(2.2);
    for (let [i, [x, y]] of [[0.66, 0.16], [0.7, 0.13], [0.73, 0.175], [0.18, 0.05], [0.21, 0.03]].entries()) {
      if (this.light < 0.3 + (i % 3) * 0.2) continue;
      let flap = calm ? 0 : sin(frameCount * 0.05 + i * 2) * 3;
      let [px, py] = [this.at([x, 0])[0] + (calm ? 0 : sin(frameCount * 0.004 + i) * 30), y * height];
      roughLine(px - 10, py - 4 - flap, px, py + 2, 2);
      roughLine(px, py + 2, px + 10, py - 5 - flap, 2);
    }
    pop();

    // the high streaks, furthest off and slowest, only where there's sky (behind every range)
    if (this.high) {
      let [hx, hy] = lookShift(DEPTH.high);
      let drift = calm ? 0 : sin(frameCount * 0.0007) * this.wide() * 0.04;
      push();
      walkInto(DEPTH.back);
      translate(bx, by);
      trace(drawingContext, this.above(this.skyline(up)));
      drawingContext.clip();
      image(this.high, -this.padX() + hx - bx + drift, this.highTop + hy - by);
      pop();
    }

    // clouds, drifting at their own depth. They hold the research (Woods.js): one glows when a word is
    // carried up to it.
    push();
    walkInto(DEPTH.clouds);
    for (let [i, cloud] of this.clouds().entries()) {
      if (cloud.x > width || cloud.x + cloud.w < 0 || cloud.y > height || cloud.y + cloud.h < 0) continue;
      if (window.skyWord?.cloud === i) {
        noStroke();
        fill(255, 240, 190, 120 + 50 * sin(frameCount * 0.06));
        ellipse(cloud.x + cloud.w / 2, cloud.y + cloud.h / 2, cloud.w * 1.25, cloud.h * 1.6);
      }
      image(this.cloudPictures[i], cloud.x, cloud.y, cloud.w, cloud.h);
      // the clouds that hold a reason (Woods.js) have its name written faintly in them
      let reason = cloudReason(i);
      if (reason) {
        push();
        noStroke();
        fill(...INK, 120);
        textFont("Covered By Your Grace");
        textSize(constrain(cloud.w * 0.12, 13, 22));
        textAlign(CENTER, CENTER);
        text(reason.name, cloud.x + cloud.w / 2, cloud.y + cloud.h * 0.6);
        pop();
      }
    }
    this.showDrawnClouds();
    pop();

    push();
    walkInto(DEPTH.back);
    translate(bx, by);
    // the mountains' paint, breathing with the rest
    push();
    translate(0, base);
    scale(1, up);
    translate(0, -base);
    showSheet(this.hillWash, "multiply", paint);
    pop();

    // the ranges' ink, drawn once (rangeInk), breathing with their paint
    push();
    translate(0, base);
    scale(1, up);
    translate(0, -base);
    let ranges = this.rangeInk();
    image(ranges.g, ranges.x, ranges.y);
    pop();

    // the lake: its paint, the far shore, and ripples drifting
    showSheet(this.waterWash, "multiply", paint);
    penAlong([[seen[0], base], [seen[1], base]], 4, 6);
    for (let [x, y, long] of [[0.1, 0.03, 0.08], [0.42, 0.075, 0.07], [0.7, 0.04, 0.09], [0.86, 0.09, 0.05], [0.22, 0.1, 0.06], [-0.3, 0.05, 0.08], [1.25, 0.07, 0.07], [-0.7, 0.09, 0.06], [1.6, 0.04, 0.08]]) {
      let drift = calm ? 0 : sin(frameCount * 0.015 + x * 20) * 6;
      let [x1, y1] = this.at([x, -y]);
      if (x1 > seen[1] || x1 + long * this.wide() < seen[0]) continue;
      penLine(x1 + drift, y1, x1 + long * this.wide() + drift, y1 + 3, 2.4, 4);
    }

    // the sun in the water
    strokeWeight(3);
    stroke(250, 190, 60, this.light * 210);
    for (let i = 0; i < 6; i++) {
      let long = (34 - i * 5) * (calm ? 1 : 0.8 + noise(i, frameCount * 0.01) * 0.5);
      roughLine(sun[0] - long, base + 9 + i * height * 0.017, sun[0] + long, base + 9 + i * height * 0.017, 3, i);
    }

    // the forest on the far shore
    image(this.shore, -this.padX(), base - height * 0.14);
    pop();
    this.showLow(); // and low banks of cloud across the mountains, in front of them
    inkFade = 1;
    this.view = null;
  }

  showFore() {
    showSheet(this.meadowWash, "multiply", this.sketched().paint);
    image(this.still, -this.padX(), height * 0.74);
    this.ink(1.7);
    let [fx] = lookShift(DEPTH.fore);
    for (let { x, y, blades } of this.tufts) {
      if (x + fx < -30 || x + fx > width + 30) continue;
      let lean = wind(x) * 7;
      for (let [out, tall] of blades) line(x + out * 0.4, y, x + out + lean * (tall / 12), y - tall);
    }
    // the trees and plants: each one a picture drawn once (a stamp), swayed as a whole by the wind
    let stale = [];
    for (let thing of this.near) {
      let [x0, , w] = this.stampBox(thing);
      if (x0 + fx > width || x0 + w + fx < 0) continue;
      if (!(thing instanceof Plant)) groundShadow(thing.x + thing.tall * 0.04, thing.y + 2, thing.tall * (thing.sp.bush ? 0.9 : 0.32), thing.tall * 0.035, this.light);
      if (!thing.stamp) this.makeStamp(thing);
      else if (thing.stamp.light !== this.light) stale.push(thing);
      this.showStamp(thing);
    }
    // more colour has come: the ones in sight are drawn again, a few each frame (the old ones stay up meanwhile)
    let start = performance.now();
    for (let thing of stale) {
      if (performance.now() - start > 6) break;
      this.makeStamp(thing);
    }
    this.forgetStamps(fx);

    // a flower for everything anyone has written: it starts growing as soon as it's sent, and is open by
    // the time its butterfly comes to live on it
    for (let butterfly of butterflies) {
      let { x, y } = butterfly.flower();
      let t = calm ? 1 : constrain((frameCount - butterfly.sownAt) / 240, 0, 1);
      this.showFlower(x, y, (butterfly.entry.spot || 0) % 4, butterfly.entry.hue, t * t * (3 - 2 * t));
    }
  }

  // ---------------------------------------------------------------------------
  // Stamps. Drawing a tree's hundreds of pen strokes every frame was most of the time a frame took, so each
  // tree and plant close by is drawn once, with no wind, into its own picture, and every frame only that
  // picture is shown, leaning with the wind (Tree.js, wind) and springing when it's shaken. It's drawn
  // again when the colour changes. The ones far out of sight are let go, so the memory stays bounded.
  // ---------------------------------------------------------------------------
  // the part of the near layer a thing's stamp covers: [x, y, w, h]
  stampBox(thing) {
    if (thing.box) return thing.box;
    if (thing instanceof Plant) {
      let half = thing.half * 1.35 + 14;
      let up = thing.tall * 1.6 + 24;
      return (thing.box = [thing.x - half, thing.y - up, half * 2, up + 16 * thing.s]);
    }
    let half = thing.tall * (thing.sp.bush ? 1.25 : 0.66) + 10; // bushes are wider than they're tall
    let up = thing.tall * 1.08 + 14;
    return (thing.box = [thing.x - half, thing.y - up, half * 2, up + 20]);
  }

  // draws the thing into its stamp: p5's drawing is pointed at the stamp's picture while it draws, so the
  // thing draws itself exactly as it would on the view
  makeStamp(thing) {
    if (!(thing instanceof Plant)) this.ready(thing); // its watercolour first
    let [x0, y0, w, h] = this.stampBox(thing);
    let s = thing.stamp;
    if (!s) {
      let g = createGraphics(ceil(w), ceil(h));
      g.pixelDensity(Math.min(1.5, window.devicePixelRatio || 1)); // ink, so sharper than the paint, but not 2x: memory
      s = thing.stamp = { g, pixels: g.width * g.height * g.pixelDensity() ** 2 };
    } else s.g.clear();
    let app = p5.instance;
    let view = app._renderer;
    let windy = calm;
    calm = true; // no wind, no shaking: it's swayed as a whole when it's shown
    app._renderer = s.g._renderer;
    try {
      push();
      translate(-x0, -y0);
      thing.show(this.light);
      pop();
    } finally {
      app._renderer = view;
      calm = windy;
    }
    s.light = this.light;
  }

  // shows the stamp, leaning: a tree's top moves with the wind (a shear, so its foot stays put), a plant
  // turns about its foot
  showStamp(thing) {
    let s = thing.stamp;
    s.used = frameCount;
    let [x0, y0, w, h] = this.stampBox(thing);
    let pen = drawingContext;
    pen.save();
    pen.translate(thing.x, thing.y);
    if (thing instanceof Plant) pen.rotate(thing.lean());
    else if (!calm) pen.transform(1, 0, -((wind(thing.x) - 0.2) * 0.04 + thing.shaking() * 0.05), 1, 0, 0);
    pen.drawImage(s.g.elt, x0 - thing.x, y0 - thing.y, w, h);
    pen.restore();
  }

  // lets go of the stamps furthest out of sight once there are too many pixels in them
  forgetStamps(fx) {
    if (frameCount % 30) return;
    let kept = this.near.filter((t) => t.stamp);
    let total = kept.reduce((sum, t) => sum + t.stamp.pixels, 0);
    if (total < 40e6) return;
    let middle = width / 2 - fx;
    kept.sort((a, b) => abs(b.x - middle) - abs(a.x - middle));
    for (let t of kept) {
      if (total < 28e6) break;
      if (t.stamp.used === frameCount) continue; // in sight
      total -= t.stamp.pixels;
      t.stamp.g.remove();
      t.stamp = null;
    }
  }

  // A range's peaks, snow caps and shaded sides never change while its world is shown, so they're
  // worked out once (Scenes.js) and kept with the range, not looked for again every frame.
  remember(points, key, make) {
    let kept = RANGE_MEMO.get(points);
    if (!kept) RANGE_MEMO.set(points, (kept = new Map()));
    if (!kept.has(key)) kept.set(key, make());
    return kept.get(key);
  }

  peaks(points) {
    return this.remember(points, "peaks", () => majorPeaks(points));
  }

  // The three ranges' pen work (and their snow), all the way round, drawn once into one picture for each
  // view and size: it was most of what the far layer took each frame. Shown breathing (showBack).
  rangeInk() {
    let w = this.world;
    let key = w.who + " " + w.name + " " + width + "x" + height;
    if (this.ranges?.key === key) return this.ranges;
    this.ranges?.g.remove();
    let [X0, X1] = [-this.padX(), width + this.padX()];
    let top = -this.padY();
    let g = createGraphics(ceil(X1 - X0), ceil(this.horizon() - top + 12));
    g.pixelDensity(1); // far off, in the fog, and very wide
    let app = p5.instance;
    let view = app._renderer;
    let [fade, seenBefore] = [inkFade, this.view];
    app._renderer = g._renderer;
    try {
      push();
      translate(-X0, -top);
      strokeJoin(ROUND);
      strokeCap(ROUND);
      inkFade = FOG;
      this.view = null; // all of it, not only what's in sight
      let at = (p) => this.at(p);
      let seen = [X0, X1];
      // the far range: thin and grey, only above the ranges in front
      push();
      trace(drawingContext, this.above(this.skyline(1, ["near", "mid"])));
      drawingContext.clip();
      stroke(...INK, 120 * inkFade);
      strokeWeight(1.5);
      let far = this.range(w.far);
      for (let k = 1; k < far.length; k++) roughLine(...far[k - 1], ...far[k], 4, k + 50);
      this.showSnow(w.far, w.snow * 1.05, at, seen, 180, false);
      pop();
      // the middle range: a little stronger
      push();
      trace(drawingContext, this.above(this.ridge()));
      drawingContext.clip();
      stroke(...INK, 170 * inkFade);
      strokeWeight(2.2);
      let mid = this.range(w.mid);
      for (let k = 1; k < mid.length; k++) roughLine(...mid[k - 1], ...mid[k], 5, k + 120);
      this.showSnow(w.mid, w.snow * 0.95, at, seen, 215, false);
      pop();
      this.showMountains(1, at, seen);
      pop();
    } finally {
      app._renderer = view;
      inkFade = fade;
      this.view = seenBefore;
    }
    return (this.ranges = { key, g, x: X0, y: top });
  }

  // snow and ice on the high peaks of a range. fade: how white. edged: whether the pen goes round it.
  showSnow(points, snowLine, at, seen, fade = 235, edged = true) {
    let rock = this.world.rock;
    for (let i of this.peaks(points)) {
      if (points[i][1] < snowLine) continue;
      if (rock && points === this.world.near && points[i][0] >= rock[0][0] && points[i][0] <= rock[rock.length - 1][0]) continue;
      let cap = this.remember(points, "snow " + i + " " + snowLine, () => snowCap(points, i, snowLine));
      if (!cap) continue;
      cap = cap.map(at);
      if (cap[cap.length - 1][0] < seen[0] || cap[0][0] > seen[1]) continue;
      noStroke();
      fill(...PAPER, fade);
      this.shape(cap);
      if (edged) {
        let ridgeLength = cap.length - 5; // the cap follows the ridge, then comes back along its ragged edge
        penAlong([...cap.slice(ridgeLength - 1), cap[0]], 2.2);
      }
    }
  }

  // the near range: rock bands, snow and ice on the high peaks, bare rock, the line, and shading
  showMountains(up, at, seen) {
    let w = this.world;
    let ridge = this.ridge(up);

    // rock bands, inside the mountains only
    if (w.strata) {
      push();
      trace(drawingContext, [[ridge[0][0], this.horizon()], ...ridge, [ridge[ridge.length - 1][0], this.horizon()]]);
      drawingContext.clip();
      stroke(...INK, 170 * inkFade);
      strokeWeight(1.6);
      w.strata.forEach(([y, tilt], i) => {
        let [x1, y1] = at([this.span()[0], y + tilt]);
        let [x2, y2] = at([this.span()[1], y - tilt]);
        roughLine(max(x1, seen[0]), lerp(y1, y2, (max(x1, seen[0]) - x1) / (x2 - x1)), min(x2, seen[1]), lerp(y1, y2, (min(x2, seen[1]) - x1) / (x2 - x1)), 4, i + 70);
      });
      pop();
    }

    // snow: the paint lifted off the tops, back to white paper, with a ragged edge where it melts
    this.showSnow(w.near, w.snow, at, seen);

    penAlong(ridge, 4.5, 7, seen);

    // shading: short strokes down the sides that face away from the sun
    this.ink(1.5);
    for (let i of this.peaks(w.near)) {
      let [px] = at(w.near[i]);
      if (px < seen[0] - 100 || px > seen[1] + 100) continue;
      let side = this.remember(w.near, "shade " + i, () => shadowSide(w.near, i, w.sun));
      let ridgePart = side.slice(0, -2);
      for (let k = 1; k <= 4; k++) {
        let [x, y] = ridgePart[min(ridgePart.length - 1, round((k / 5) * (ridgePart.length - 1)))];
        let [fx, fy] = between([x, y], side[side.length - 2], 0.3);
        roughLine(...at([x, y - 0.01]), ...at([fx, fy]), 3, i * 9 + k);
      }
    }

    // a bare rock spire: dark, with lines down it
    if (w.rock) {
      this.ink(1.6);
      let x1 = w.rock[0][0];
      let x2 = w.rock[w.rock.length - 1][0];
      let top = max(...w.rock.map(([, y]) => y));
      for (let k = 1; k <= 5; k++) {
        let x = lerp(x1, x2, k / 6);
        let high = heightAt(w.near, x) * (1 - abs(k / 6 - 0.5) * 0.2);
        roughLine(...at([x, high - 0.02]), ...at([x - 0.005, top * 0.45]), 2, k + 90);
      }
    }
  }

  ink(thick) {
    stroke(...INK, 255 * inkFade);
    strokeWeight(thick);
  }

  // Fog lying on the lake and round the foot of the mountains, thinning upwards, with a few soft banks
  // drifting slowly through it. Drawn over the far things, under the near ones.
  showFog() {
    let pen = drawingContext;
    let base = this.horizon() + lookShift()[1];
    let fog = pen.createLinearGradient(0, base - height * 0.4, 0, base + height * 0.16);
    fog.addColorStop(0, "rgba(253,253,251,0)");
    fog.addColorStop(0.55, "rgba(244,247,249,0.42)");
    fog.addColorStop(0.75, "rgba(244,247,249,0.64)");
    fog.addColorStop(1, "rgba(253,253,251,0.15)");
    pen.save();
    pen.fillStyle = fog;
    pen.fillRect(0, base - height * 0.4, width, height * 0.56);
    // the banks: wide soft ovals, at the depth of the mountains
    let [bx] = lookShift(DEPTH.back);
    for (let k = 0; k < 5; k++) {
      let drift = calm ? 0 : frameCount * (0.12 + k * 0.03);
      let x = ((k * 0.37 * width + drift + bx) % (width * 1.6) + width * 1.6) % (width * 1.6) - width * 0.3;
      let y = base - height * (0.02 + (k % 3) * 0.05);
      let r = width * (0.22 + (k % 2) * 0.1);
      let bank = pen.createRadialGradient(x, y, 0, x, y, r);
      bank.addColorStop(0, "rgba(244,247,249,0.5)");
      bank.addColorStop(1, "rgba(253,253,251,0)");
      pen.fillStyle = bank;
      pen.beginPath();
      pen.ellipse(x, y, r, r * 0.18, 0, 0, Math.PI * 2);
      pen.fill();
    }
    pen.restore();
  }

  shape(points) {
    beginShape();
    for (let point of points) vertex(...point);
    endShape(CLOSE);
  }
}
