// Watercolour. Each wash is painted once, into a picture that's kept, and only painted again when the
// view changes (when someone answers, or the window changes size). So it costs nothing per frame.
//
// What makes it look like watercolour (after Tyler Hobbs, "How to Hack a Painting", 2017):
//  - the edge is pushed in and out at random, again and again, so it's ragged like wet paint on paper;
//  - it's dozens of very thin layers, each a little different. Most of them cover the middle and only a
//    few reach the edge, so the colour is deep inside and soft at the outside;
//  - the edge of each layer is a little darker, where pigment gathers as the water dries;
//  - the pigment settles in the hollows of the paper, and the tops of the bumps stay pale (granulation);
//  - here and there, water ran back into a drying wash and pushed the paint out into a pale "bloom"
//    with a dark rim;
//  - wet-in-wet washes (the sky) are softened, as if they were painted on damp paper;
//  - washes are mixed by multiplying, like glazes: blue over yellow turns green, and layers only get darker.

// how: what kind of wash. All of it can be left out.
//   strength  0 to 1: how much paint. 0 paints nothing
//   spread    how far the edge wanders, in pixels
//   layers    how many thin layers
//   wet       how soft it is, in pixels of blur: for wet-in-wet
//   blooms    how many blooms
//   grain     0 to 1: how much the paper shows through
//   seed      the same seed paints the same wash
//   clip      a shape to keep the paint inside
//   mix       how it goes onto what's there: "multiply" (a glaze) unless it says otherwise
//   density   how sharp it's painted: 1 is enough for a big soft wash like the sky, and much quicker
const WASH = { strength: 1, spread: 12, layers: 30, wet: 0, blooms: 0, grain: 0.3, seed: 1, clip: null, mix: "multiply", density: undefined };

// target: a p5 picture, or a canvas's pen (its 2D context). points: the outline. c: [r, g, b].
function watercolour(target, points, c, how = {}) {
  how = { ...WASH, ...how };
  if (how.strength <= 0 || points.length < 3) return;
  let rnd = makeRandom(how.seed * 7919 + 17);
  let box = bounds(points, how.spread * 3 + how.wet * 2 + 4);
  let { canvas, ctx, density, cw, ch } = scratchSheet(box.w, box.h, how.density);
  ctx.translate(-box.x, -box.y);
  ctx.lineJoin = "round";
  ctx.lineWidth = 1;
  ctx.fillStyle = ctx.strokeStyle = rgb(c);

  // the shape is painted in three passes. Each pass wanders from the same start, and each thin layer
  // wanders a little more from its pass.
  // Each layer is pushed about only until its edges are about 2 pixels long: finer than that can't be seen,
  // and it was most of the time spent painting (a tree's leaves had edges a fifth of a pixel long).
  let step = Math.max(how.spread, 3);
  let fine = Math.max(1, Math.min(3, Math.ceil(Math.log2(step / 16))));
  let start = deform(resample(points, step).map(([x, y]) => [x, y, 0.25 + rnd() * 0.4]), 1, rnd);
  let thin = Math.min(0.22, 2.4 / how.layers);
  for (let pass = 0; pass < 3; pass++) {
    let base = deform(start, 1, rnd);
    for (let i = 0; i < how.layers / 3; i++) {
      trace(ctx, deform(base, fine, rnd));
      ctx.globalAlpha = thin;
      ctx.fill();
      ctx.globalAlpha = thin * 0.9; // the drying edge
      ctx.stroke();
    }
  }

  // blooms: a pale patch, with its paint pushed out into a darker rim
  ctx.strokeStyle = rgb(c.map((part) => part * 0.82));
  for (let b = 0; b < how.blooms; b++) {
    let spot = somewhereInside(points, box, rnd);
    if (!spot) continue;
    let r = how.spread * (1.2 + rnd() * 2.2);
    trace(ctx, deform(oval(...spot, r, r * (0.7 + rnd() * 0.5), 14).map(([x, y]) => [x, y, 0.35]), 3, rnd));
    ctx.globalCompositeOperation = "destination-out";
    ctx.globalAlpha = 0.38;
    ctx.fill();
    ctx.globalCompositeOperation = "source-atop"; // only where there's paint
    ctx.globalAlpha = 0.6;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  // granulation: the tops of the paper's bumps lose some of their paint
  if (how.grain > 0) {
    ctx.globalCompositeOperation = "destination-out";
    ctx.globalAlpha = how.grain;
    ctx.fillStyle = ctx.createPattern(paperGrain(), "repeat");
    ctx.fillRect(box.x, box.y, box.w, box.h);
  }

  let pen = target.drawingContext || target;
  pen.save();
  if (how.clip) {
    trace(pen, how.clip);
    pen.clip();
  }
  pen.globalCompositeOperation = how.mix;
  pen.globalAlpha *= how.strength; // painted at full strength, then let through as much as there is
  if (how.wet) pen.filter = `blur(${how.wet * density}px)`;
  pen.drawImage(canvas, 0, 0, cw, ch, box.x, box.y, box.w, box.h);
  pen.restore();
}

// The wash is painted on a scratch sheet first, then laid down. It's the same sheet every time, made
// bigger when it has to be: making a new one for every wash was a good part of the time painting took.
let scratch = null;
function scratchSheet(w, h, density = Math.min(1.5, window.devicePixelRatio || 1)) {
  let cw = Math.max(1, Math.ceil(w * density));
  let ch = Math.max(1, Math.ceil(h * density));
  scratch ??= document.createElement("canvas");
  if (scratch.width < cw || scratch.height < ch) {
    scratch.width = Math.max(scratch.width, cw);
    scratch.height = Math.max(scratch.height, ch);
  }
  let ctx = scratch.getContext("2d");
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
  ctx.clearRect(0, 0, cw, ch);
  ctx.scale(density, density);
  return { canvas: scratch, ctx, density, cw, ch };
}

// A wash on a little picture of its own, to move about with what it belongs to.
// under: a flat colour painted first, cut exactly to the shape (paper, so the lines behind don't show).
// more: other washes glazed over it on the same picture, [points, colour, how] each: its shadows.
function washSprite(points, c, how = {}, under = null, more = []) {
  if (!under && (how.strength ?? WASH.strength) <= 0) return null; // nothing to paint: no picture at all
  let box = bounds(points, (how.spread ?? WASH.spread) * 3 + (how.wet || 0) * 2 + 4);
  let picture = sheet(box.w, box.h);
  picture.ctx.translate(-box.x, -box.y);
  if (under) {
    trace(picture.ctx, points);
    picture.ctx.fillStyle = rgb(under);
    picture.ctx.fill();
  }
  watercolour(picture.ctx, points, c, how);
  for (let [p, c2, how2] of more) watercolour(picture.ctx, p, c2, how2);
  return { ...picture, ...box };
}

// the side of a shape out of the sun, for its shadow: the shape moved down and in a little
function shadeOf(points, down, shrink = 0.85) {
  let cx = points.reduce((s, p) => s + p[0], 0) / points.length;
  let cy = points.reduce((s, p) => s + p[1], 0) / points.length;
  return points.map(([x, y]) => [cx + (x - cx) * shrink + down * 0.25, cy + (y - cy) * shrink + down]);
}

const darker = (c, k = 0.6) => c.map((part) => part * k);

// draws a sprite on the canvas (with p5's translate, scale and rotate), moved by dx and dy
// alpha: how much of it shows (a tree's paint is painted once, full, and shown as strong as the light is)
function showSprite(sprite, dx = 0, dy = 0, mix = "source-over", alpha = 1) {
  if (!sprite || alpha <= 0) return;
  let pen = drawingContext;
  pen.save();
  pen.globalCompositeOperation = mix;
  pen.globalAlpha *= alpha;
  pen.drawImage(sprite.canvas, sprite.x + dx, sprite.y + dy, sprite.w, sprite.h);
  pen.restore();
}

// A sheet of paper to paint on, off the screen. On a Retina screen (a MacBook's) it's 1.5x, not 2x: watercolour
// is soft anyway, and there are hundreds of these, so it's about half the memory and paints faster.
function sheet(w, h, density = Math.min(1.5, window.devicePixelRatio || 1)) {
  let canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.ceil(w * density));
  canvas.height = Math.max(1, Math.ceil(h * density));
  let ctx = canvas.getContext("2d");
  ctx.scale(density, density);
  return { canvas, ctx, density, w, h };
}

// ---------------------------------------------------------------------------
// Shapes
// ---------------------------------------------------------------------------
// Pushes the middle of each edge out or in, depth times. Each point is [x, y, how much it may wander];
// the new points may wander a bit less than the ones they came from.
function deform(points, depth, rnd) {
  for (let d = 0; d < depth; d++) {
    let n = points.length;
    let out = new Array(n * 2);
    for (let i = 0; i < n; i++) {
      let a = points[i];
      let b = points[i + 1 === n ? 0 : i + 1];
      let wander = Math.hypot(b[0] - a[0], b[1] - a[1]) * (a[2] + b[2]) * 0.5;
      out[i * 2] = a;
      out[i * 2 + 1] = [(a[0] + b[0]) / 2 + rnd.gauss() * wander, (a[1] + b[1]) / 2 + rnd.gauss() * wander, (a[2] + b[2]) * 0.5 * (0.6 + rnd() * 0.5)];
    }
    points = out;
  }
  return points;
}

// adds points along a closed outline, so no edge is longer than step
function resample(points, step) {
  let out = [];
  points.forEach(([x1, y1], i) => {
    let [x2, y2] = points[(i + 1) % points.length];
    let parts = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / Math.max(step, 1)));
    for (let n = 0; n < parts; n++) out.push([x1 + ((x2 - x1) * n) / parts, y1 + ((y2 - y1) * n) / parts]);
  });
  return out;
}

function oval(x, y, rx, ry = rx, many = 24) {
  return Array.from({ length: many }, (_, i) => [x + Math.cos((i / many) * Math.PI * 2) * rx, y + Math.sin((i / many) * Math.PI * 2) * ry]);
}

function trace(pen, points) {
  pen.beginPath();
  pen.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) pen.lineTo(points[i][0], points[i][1]);
  pen.closePath();
}

function bounds(points, pad) {
  let xs = points.map(([x]) => x);
  let ys = points.map(([, y]) => y);
  let x = Math.floor(Math.min(...xs) - pad);
  let y = Math.floor(Math.min(...ys) - pad);
  return { x, y, w: Math.ceil(Math.max(...xs) + pad) - x, h: Math.ceil(Math.max(...ys) + pad) - y };
}

// is the point inside the outline? (counts how many edges a line to the right of it crosses)
function inside(points, x, y) {
  let crossed = false;
  points.forEach(([x1, y1], i) => {
    let [x2, y2] = points[(i + 1) % points.length];
    if (y1 > y !== y2 > y && x < ((x2 - x1) * (y - y1)) / (y2 - y1) + x1) crossed = !crossed;
  });
  return crossed;
}

function somewhereInside(points, box, rnd) {
  for (let tries = 0; tries < 30; tries++) {
    let spot = [box.x + rnd() * box.w, box.y + rnd() * box.h];
    if (inside(points, ...spot)) return spot;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Paper and colour
// ---------------------------------------------------------------------------
// The bumps of the paper, as a tile that repeats without a seam: the tops are solid, the hollows clear.
let grainTile = null;
function paperGrain() {
  if (grainTile) return grainTile;
  let size = 256;
  grainTile = document.createElement("canvas");
  grainTile.width = grainTile.height = size;
  let pen = grainTile.getContext("2d");
  let picture = pen.createImageData(size, size);
  let rnd = makeRandom(99);
  let bump = (x, y) => noise(x * 0.09, y * 0.09, 30) * 0.6 + noise(x * 0.42, y * 0.42, 60) * 0.4;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // four copies, faded into each other, so the right edge matches the left and the top the bottom
      let [u, v] = [x / size, y / size];
      let height =
        bump(x, y) * (1 - u) * (1 - v) + bump(x + size, y) * u * (1 - v) + bump(x, y + size) * (1 - u) * v + bump(x + size, y + size) * u * v;
      height += (rnd() - 0.5) * 0.08;
      picture.data[(y * size + x) * 4 + 3] = Math.max(0, Math.min(200, (height - 0.47) * 700));
    }
  }
  pen.putImageData(picture, 0, 0);
  return grainTile;
}

function rgb(c) {
  return `rgb(${c.map((part) => Math.round(part)).join(",")})`;
}

// A random-number maker of its own, so painting doesn't change what p5's random() gives everything else.
function makeRandom(seed) {
  let s = seed >>> 0 || 1;
  let next = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  // bell-curve numbers, read from a table made once, starting somewhere of this seed's own: painting asks
  // for millions of them, and working each out was a third of the time it took
  let k = Math.floor(next() * GAUSS.length);
  next.gauss = () => GAUSS[(k = (k + 1) & (GAUSS.length - 1))];
  return next;
}

const GAUSS = (() => {
  let rnd = makeRandomPlain(4242);
  let table = new Float32Array(1 << 15);
  for (let i = 0; i < table.length; i += 2) {
    let r = Math.sqrt(-2 * Math.log(1 - rnd()));
    let a = 2 * Math.PI * rnd();
    table[i] = r * Math.cos(a);
    table[i + 1] = r * Math.sin(a);
  }
  return table;
})();

function makeRandomPlain(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
