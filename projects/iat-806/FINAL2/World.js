// A new world for every view, every visit.
//
// The idea comes from Map2World (Chung, Lee, Xiang, Yang & Lee, "Segment Map Conditioned Text to 3D World
// Generation", https://github.com/robot0321/Map2World, MIT licence). There, a top-down segment map (which
// part is water, which is village, which is forest) is drawn first, and the 3D world is grown to fit it.
// Their models need a big graphics card, so nothing of theirs runs here. What's borrowed is the order of
// work:
//   1. a segment map: a strip of ground, seen from above, from the meadow out to the far mountains, split
//      into rows (meadow, lake, shore, near range, middle range, far range) and columns across the view.
//      Each cell gets a label: meadow, water, forest, beach, slope, rock, snow.
//   2. the world is built from the map: the height of each range, where the forest grows on the far shore,
//      where the snow lies and where bare rock comes through.
//   3. it's drawn in this sketch's own style (Landscape.js): pen lines and watercolour, in depth layers,
//      so the camera can turn and tilt and near things move more than far ones.
//
// Every page load picks a new seed, so the mountains, clouds and trees are never the same twice. Within one
// visit, each person on the bench keeps their own world while answers come in.
"use strict";

const WORLD_SEED = Math.floor(Math.random() * 1e9);

// x runs across the view: 0 and 1 are its edges when you look straight ahead. The world goes much further
// both ways, so there's always something there when you turn.
// (It reaches two whole turns each way: see YAW_MAX in sketch.js.)
const X_FROM = -3.4;
const X_TO = 4.4;
const X_STEP = 0.02;
const X_MORE = (X_TO - X_FROM) / 4.2; // how much more world there is than there used to be: as many peaks per view


const ease01 = (t) => {
  t = Math.max(0, Math.min(1, t));
  return t * t * (3 - 2 * t);
};

// smooth random values along a line: the same rnd gives the same hills
function noiseLine(rnd, cells = 80) {
  let values = Array.from({ length: cells + 2 }, () => rnd());
  return (x) => {
    let at = ((x - X_FROM) / (X_TO - X_FROM)) * cells;
    let i = Math.max(0, Math.min(cells, Math.floor(at)));
    let f = ease01(at - i);
    return values[i] + (values[i + 1] - values[i]) * f;
  };
}

// One range of mountains: a few big peaks, foothills between them so it never drops into the water,
// and a ridged edge of smaller crags. Points are [x, height above the water, as a part of the picture].
//   tall: how high the biggest peaks are. peaks: how many. wide: [narrowest, widest]. rough: how craggy.
//   hero: an x where the main peak stands. spire: an x for a bare rock spire.
function makeRange(rnd, { tall, peaks, wide, rough, hero, spire, twin = false, hills = 0.3 }) {
  let list = [];
  for (let k = 0; k < Math.round(peaks * X_MORE); k++) {
    list.push({ x: X_FROM + 0.2 + rnd() * (X_TO - X_FROM - 0.4), h: tall * (0.4 + rnd() * 0.5), w: wide[0] + rnd() * (wide[1] - wide[0]), sharp: 1 + rnd() * 0.5 });
  }
  if (hero !== undefined) list.push({ x: hero, h: tall * (1 + rnd() * 0.12), w: (wide[0] + wide[1]) / 2, sharp: 1.1 });
  if (hero !== undefined && twin) list.push({ x: hero + 0.1 + rnd() * 0.05, h: tall * (0.95 + rnd() * 0.12), w: (wide[0] + wide[1]) / 2, sharp: 1.1 });
  if (spire !== undefined) list.push({ x: spire, h: tall * 1.12, w: 0.03, sharp: 1.3 });
  let low = noiseLine(rnd, Math.round(30 * X_MORE));
  let crag = noiseLine(rnd, Math.round(260 * X_MORE));
  let points = [];
  for (let x = X_FROM; x <= X_TO + 1e-9; x += X_STEP) {
    let top = 0;
    let sum = 0;
    for (let p of list) {
      let g = p.h * Math.exp(-Math.pow(Math.abs(x - p.x) / p.w, p.sharp));
      top = Math.max(top, g);
      sum += g;
    }
    let h = top * 0.82 + Math.min(sum, tall) * 0.18 + tall * hills * (0.4 + 0.6 * low(x));
    let ridged = 1 - Math.abs(crag(x) * 2 - 1); // sharp crests, the way rock breaks
    h += tall * rough * (ridged - 0.5) * 0.3 * Math.min(1, h / tall + 0.2);
    h *= ease01((x - X_FROM) / 0.2) * ease01((X_TO - x) / 0.2);
    points.push([x, Math.max(0.003, h)]);
  }
  // the foothills and crags add up: bring the highest point back to about how tall it should be,
  // and never above the top of the picture
  let highest = Math.max(...points.map(([, y]) => y));
  let limit = Math.min(tall * 1.1, 0.46);
  if (highest > limit) for (let p of points) p[1] *= limit / highest;
  points[0][1] = 0;
  points[points.length - 1][1] = 0;
  return points;
}

// the height of a range at x
function heightAt(points, x) {
  let i = Math.max(0, Math.min(points.length - 2, Math.floor((x - X_FROM) / X_STEP)));
  let [x1, y1] = points[i];
  let [x2, y2] = points[i + 1];
  return y1 + ((y2 - y1) * (x - x1)) / (x2 - x1 || 1);
}

// A cloud's outline, in the cloud's own little picture (200 by 90). The method is Eric Arnebäck's
// cloud_gen (github.com/Erkaman/cloud_gen, MIT), in vectors: points round an ellipse, and between each
// two a curve (a cubic Bézier) whose handles are pushed outward along the edge's normal and jittered, so
// each edge swells into a hump. Here the edges along the bottom hardly swell, for a cumulus's flat base.
function makeCloud(rnd, x, y) {
  let cx = 100;
  let cy = 50;
  let rx = 52 + rnd() * 22;
  let ry = 14 + rnd() * 10;
  let many = 7 + Math.floor(rnd() * 6);
  let start = rnd() * Math.PI * 2;
  let ring = Array.from({ length: many }, (_, k) => {
    let a = start + (k / many) * Math.PI * 2 + (rnd() - 0.5) * 0.25;
    return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry];
  });
  let outline = [];
  for (let k = 0; k < many; k++) {
    let p0 = ring[k];
    let p1 = ring[(k + 1) % many];
    let dx = p1[0] - p0[0];
    let dy = p1[1] - p0[1];
    let long = Math.hypot(dx, dy) || 1;
    let n = [dy / long, -dx / long];
    let mid = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2];
    if ((mid[0] - cx) * n[0] + (mid[1] - cy) * n[1] < 0) n = [-n[0], -n[1]]; // outward
    let low = p0[1] > cy + ry * 0.25 && p1[1] > cy + ry * 0.25; // along the bottom
    let hump = long * (low ? 0.08 : 0.45 + rnd() * 0.45);
    let jig = () => (rnd() - 0.5) * long * 0.25;
    let c0 = [p0[0] + n[0] * hump + jig(), p0[1] + n[1] * hump + jig()];
    let c1 = [p1[0] + n[0] * hump + jig(), p1[1] + n[1] * hump + jig()];
    for (let i = 0; i < 10; i++) {
      let t = i / 10;
      let u = 1 - t;
      let b = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
      outline.push([0, 1].map((j) => b[0] * p0[j] + b[1] * c0[j] + b[2] * c1[j] + b[3] * p1[j]));
    }
  }
  // fit it in its picture, with room for the pen
  let xs = outline.map((p) => p[0]);
  let ys = outline.map((p) => p[1]);
  let [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  let k = Math.min(184 / (x1 - x0), 76 / (y1 - y0), 1);
  outline = outline.map(([px, py]) => [100 + (px - (x0 + x1) / 2) * k, 84 - (y1 - py) * k]);
  let flat = Math.max(...outline.map((p) => p[1]));
  return { x, y, size: 0.65 + rnd() * 0.6, pace: 0.0012 + rnd() * 0.0016, outline, flat };
}

// The whole world for one person on the bench.
// style: one of SCENES (Scenes.js), the kind of place. who: which person, so each has their own.
function makeWorld(style, who) {
  let rnd = makeRandom(WORLD_SEED + who * 7919 + 13);
  let pick = (a, b) => a + rnd() * (b - a);
  let hero = pick(0.25, 0.75);

  let near = makeRange(rnd, {
    tall: pick(...style.tall),
    peaks: Math.round(pick(...style.peaks)),
    wide: style.wide,
    rough: style.rough,
    hero,
    spire: style.spire && rnd() < 0.8 ? pick(0.1, 0.9) : undefined,
    twin: !!style.twin,
    hills: style.hills,
  });
  let mid = makeRange(rnd, { tall: pick(...style.tall) * 0.95, peaks: Math.round(pick(...style.peaks)) + 2, wide: style.wide, rough: style.rough * 0.7, hills: style.hills + 0.1 });
  let far = makeRange(rnd, { tall: pick(...style.tall) * 1.15, peaks: Math.round(pick(...style.peaks)) + 4, wide: [style.wide[0] * 1.4, style.wide[1] * 1.6], rough: style.rough * 0.5, hills: 0.25 });

  let tallest = Math.max(...near.map(([, y]) => y));
  let snow = tallest * pick(...style.snow);

  // a bare rock spire, if there is one: the narrow peak and the points just round it
  let rock = null;
  if (style.spire) {
    let top = near.reduce((best, p, i) => (p[1] > near[best][1] ? i : best), 0);
    let spireAt = near.findIndex((p, i) => i > 2 && i < near.length - 3 && p[1] > near[i - 2][1] * 1.25 && p[1] > near[i + 2][1] * 1.25 && p[1] > tallest * 0.75);
    let i = spireAt > 0 ? spireAt : top;
    rock = near.slice(i - 2, i + 3);
  }

  // rock bands across the mountains, the way they lie in the Rockies
  let strata = null;
  if (style.strata) {
    let many = 4 + Math.floor(rnd() * 3);
    let tilt = pick(-0.05, 0.05);
    strata = Array.from({ length: many }, (_, k) => [tallest * (0.15 + (k / many) * 0.8), tilt + pick(-0.01, 0.01)]);
  }

  // --- the segment map, from the ranges -------------------------------------
  let forest = noiseLine(rnd, Math.round(60 * X_MORE));
  let cols = [];
  for (let x = X_FROM; x <= X_TO + 1e-9; x += 0.1) cols.push(x);
  let label = (points, x, snowLine) => {
    let h = heightAt(points, x);
    if (rock && x >= rock[0][0] && x <= rock[rock.length - 1][0] && points === near) return "rock";
    return h > snowLine ? "snow" : "slope";
  };
  let map = {
    cols,
    rows: {
      meadow: cols.map(() => "meadow"),
      lake: cols.map(() => "water"),
      shore: cols.map((x) => (forest(x) > 0.42 ? "forest" : "beach")),
      near: cols.map((x) => label(near, x, snow)),
      mid: cols.map((x) => label(mid, x, snow * 0.95)),
      far: cols.map((x) => label(far, x, snow * 1.05)),
    },
  };

  // clouds: two where you'll see them straight away (they hold the research, Woods.js), and more round
  // about and up above, for when you look around and up
  let clouds = [makeCloud(rnd, pick(0.22, 0.38), pick(0.04, 0.1)), makeCloud(rnd, pick(0.68, 0.84), pick(0.08, 0.14))];
  let more = Math.round((5 + Math.floor(rnd() * 5)) * X_MORE);
  for (let k = 0; k < more; k++) clouds.push(makeCloud(rnd, pick(X_FROM + 0.6, X_TO - 0.6), pick(-0.62, 0.12)));

  return {
    name: style.name,
    near,
    mid,
    far,
    snow,
    rock,
    strata,
    lake: style.lake.map((part) => part + pick(-10, 10)),
    sun: pick(0.12, 0.88),
    map,
    forest: (x) => forest(x) > 0.42,
    clouds,
    woods: style.forest, // which trees grow here (FORESTS in Tree.js)
  };
}
