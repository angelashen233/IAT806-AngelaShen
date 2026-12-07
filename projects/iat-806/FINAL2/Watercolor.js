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
  let { canvas, ctx, density } = sheet(box.w, box.h, how.density);
  ctx.translate(-box.x, -box.y);
  ctx.lineJoin = "round";
  ctx.lineWidth = 1;
  ctx.fillStyle = ctx.strokeStyle = rgb(c);

  // the shape is painted in three passes. Each pass wanders from the same start, and each thin layer
  // wanders a little more from its pass.
  let start = deform(resample(points, how.spread).map(([x, y]) => [x, y, 0.25 + rnd() * 0.4]), 1, rnd);
  let thin = Math.min(0.22, 2.4 / how.layers);
  for (let pass = 0; pass < 3; pass++) {
    let base = deform(start, 1, rnd);
    for (let i = 0; i < how.layers / 3; i++) {
      trace(ctx, deform(base, 3, rnd));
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
  pen.drawImage(canvas, box.x, box.y, box.w, box.h);
  pen.restore();
}

// A wash on a little picture of its own, to move about with what it belongs to.
// under: a flat colour painted first, cut exactly to the shape (paper, so the lines behind don't show).
function washSprite(points, c, how = {}, under = null) {
  let box = bounds(points, (how.spread ?? WASH.spread) * 3 + (how.wet || 0) * 2 + 4);
  let picture = sheet(box.w, box.h);
  picture.ctx.translate(-box.x, -box.y);
  if (under) {
    trace(picture.ctx, points);
    picture.ctx.fillStyle = rgb(under);
    picture.ctx.fill();
  }
  watercolour(picture.ctx, points, c, how);
  return { ...picture, ...box };
}

// draws a sprite on the canvas (with p5's translate, scale and rotate), moved by dx and dy
function showSprite(sprite, dx = 0, dy = 0, mix = "source-over") {
  let pen = drawingContext;
  pen.save();
  pen.globalCompositeOperation = mix;
  pen.drawImage(sprite.canvas, sprite.x + dx, sprite.y + dy, sprite.w, sprite.h);
  pen.restore();
}

// a sheet of paper to paint on, off the screen. Sharp on high-density screens.
function sheet(w, h, density = Math.min(2, window.devicePixelRatio || 1)) {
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
    let out = [];
    points.forEach((a, i) => {
      let b = points[(i + 1) % points.length];
      let len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      let v = (a[2] + b[2]) / 2;
      out.push(a, [(a[0] + b[0]) / 2 + rnd.gauss() * len * v, (a[1] + b[1]) / 2 + rnd.gauss() * len * v, v * (0.6 + rnd() * 0.5)]);
    });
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
  points.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y)));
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

// hue 0-360, saturation and brightness 0-100, to [r, g, b]
function hsbToRgb(h, s, b) {
  s /= 100;
  b /= 100;
  let f = (n) => {
    let k = (n + h / 60) % 6;
    return 255 * (b - b * s * Math.max(0, Math.min(k, 4 - k, 1)));
  };
  return [f(5), f(3), f(1)];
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
  next.gauss = () => Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next());
  return next;
}
