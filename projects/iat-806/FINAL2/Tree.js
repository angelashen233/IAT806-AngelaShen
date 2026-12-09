// The trees close by, grown procedurally from a table of trees that live in British Columbia, and the
// wind that moves them and the grass.
//
// Two growers make them all:
//   Conifer:   boughs up a trunk, with a crown shape (cone, spire, column or a pine's round top), how
//              the boughs sag and lift, what the foliage does (cedar fronds, weeping strands, a fir's
//              flat pads, a pine's needle tufts) and how the top grows (leaning, nodding, straight).
//   Broadleaf: a trunk that splits and splits again (recursive branching), each species with its own
//              angles, lengths and lean, ending in clumps of leaves; the bark drawn the way it looks.
// Every tree is different, even of the same kind. Which kinds grow depends on the place (FORESTS), and
// along the meadow a layer of noise for how wet the ground is picks between them, so cedars and alders
// gather where it's damp and pines and oaks where it's dry. (The layered-noise idea is from
// simeonradivoev's 2d-procgen, where one noise layer masks another; none of its code is used.)

// How hard the wind blows at x: about -0.6 to 1.4. Gusts come from the left and travel across.
function wind(x) {
  if (calm) return 0.2;
  return sin(frameCount * 0.02 - x * 0.004) * 0.35 + (noise(frameCount * 0.007 - x * 0.0012 + 50) - 0.3) * 1.5;
}

// --- the trees of B.C. -------------------------------------------------------------------------
// wet: the ground it likes, 0 dry to 1 wet. size: how tall, beside the others.
// Conifers: base (where the boughs start, up the trunk), boughs (how many a side), wide, profile, rise /
// sag / lift (the shape of a bough), hang (how deep its foliage is), foliage, leader, trunk, bark.
// Broadleaf: trunk (how long), width, splits, spread (radians), ratio (each branch to the last), depth,
// up (how much the branches turn upward), gnarl, clump (leaf clump sizes), clumps (their style), leaves.
const SPECIES = {
  "western red cedar": {
    form: "conifer", latin: "Thuja plicata", wet: 0.85, size: [0.95, 1.1],
    base: 0.2, boughs: [7, 10], wide: 0.36, profile: "cone", rise: [-0.01, 0.05], sag: [0.05, 0.1], lift: [0.02, 0.05], hang: [0.05, 0.085],
    foliage: "fronds", leader: "lean", trunk: [0.045, 0.085], bark: [156, 88, 64], barkLines: "stringy", green: [62, 112, 80], light: [96, 146, 92],
  },
  "yellow cedar": {
    form: "conifer", latin: "Callitropsis nootkatensis", wet: 0.75, size: [0.85, 1],
    base: 0.16, boughs: [8, 11], wide: 0.28, profile: "cone", rise: [0.01, 0.05], sag: [0.02, 0.05], lift: [0.005, 0.02], hang: [0.08, 0.13],
    foliage: "weep", leader: "nod", trunk: [0.04, 0.07], bark: [150, 122, 104], barkLines: "stringy", green: [86, 120, 96], light: [120, 150, 110],
  },
  "western hemlock": {
    form: "conifer", latin: "Tsuga heterophylla", wet: 0.8, size: [0.95, 1.1],
    base: 0.18, boughs: [8, 11], wide: 0.32, profile: "cone", rise: [-0.02, 0.02], sag: [0.07, 0.12], lift: [0, 0.02], hang: [0.035, 0.06],
    foliage: "lacy", leader: "nod", trunk: [0.038, 0.07], bark: [112, 84, 72], barkLines: "furrowed", green: [56, 100, 74], light: [88, 132, 92],
  },
  "Douglas fir": {
    form: "conifer", latin: "Pseudotsuga menziesii", wet: 0.45, size: [1, 1.15],
    base: 0.34, boughs: [6, 9], wide: 0.3, profile: "cone", rise: [-0.01, 0.03], sag: [0.01, 0.04], lift: [0.01, 0.03], hang: [0.03, 0.05],
    foliage: "pads", leader: "straight", trunk: [0.05, 0.09], bark: [120, 92, 78], barkLines: "furrowed", green: [70, 108, 72], light: [104, 138, 90],
  },
  "Sitka spruce": {
    form: "conifer", latin: "Picea sitchensis", wet: 0.9, size: [1, 1.15],
    base: 0.2, boughs: [7, 10], wide: 0.32, profile: "cone", rise: [-0.03, 0], sag: [0.02, 0.06], lift: [0.03, 0.06], hang: [0.03, 0.05],
    foliage: "pads", stiff: true, leader: "spike", trunk: [0.045, 0.08], bark: [138, 116, 100], barkLines: "plated", green: [72, 110, 100], light: [104, 140, 122],
  },
  "Engelmann spruce": {
    form: "conifer", latin: "Picea engelmannii", wet: 0.6, size: [0.95, 1.1],
    base: 0.12, boughs: [8, 11], wide: 0.24, profile: "spire", rise: [-0.03, 0], sag: [0.03, 0.06], lift: [0.02, 0.05], hang: [0.03, 0.045],
    foliage: "pads", stiff: true, leader: "spike", trunk: [0.035, 0.06], bark: [130, 110, 98], barkLines: "plated", green: [84, 118, 114], light: [112, 146, 136],
  },
  "subalpine fir": {
    form: "conifer", latin: "Abies lasiocarpa", wet: 0.55, size: [0.85, 1],
    base: 0.06, boughs: [9, 12], wide: 0.2, profile: "spire", rise: [-0.02, 0.01], sag: [0.02, 0.05], lift: [0.005, 0.02], hang: [0.025, 0.04],
    foliage: "pads", leader: "spike", trunk: [0.03, 0.05], bark: [150, 146, 140], barkLines: "smooth", green: [66, 104, 86], light: [96, 134, 108],
  },
  "lodgepole pine": {
    form: "conifer", latin: "Pinus contorta", wet: 0.3, size: [0.95, 1.1],
    base: 0.58, boughs: [3, 5], wide: 0.2, profile: "round", rise: [0.03, 0.08], sag: [0, 0.02], lift: [0.01, 0.03], hang: [0.045, 0.07],
    foliage: "tufts", leader: "flat", trunk: [0.028, 0.045], bark: [128, 100, 80], barkLines: "plated", green: [96, 124, 72], light: [124, 148, 84],
  },
  "ponderosa pine": {
    form: "conifer", latin: "Pinus ponderosa", wet: 0.1, size: [1, 1.12],
    base: 0.48, boughs: [3, 5], wide: 0.32, profile: "round", rise: [0.02, 0.07], sag: [0.01, 0.04], lift: [0.02, 0.04], hang: [0.06, 0.09],
    foliage: "tufts", leader: "flat", trunk: [0.045, 0.075], bark: [196, 130, 80], barkLines: "plated", green: [104, 132, 76], light: [132, 154, 88],
  },
  "western larch": {
    form: "conifer", latin: "Larix occidentalis", wet: 0.35, size: [0.95, 1.1],
    base: 0.36, boughs: [5, 8], wide: 0.2, profile: "cone", rise: [0, 0.04], sag: [0.02, 0.05], lift: [0.01, 0.03], hang: [0.03, 0.05],
    foliage: "tufts", sparse: true, leader: "straight", trunk: [0.04, 0.065], bark: [150, 96, 72], barkLines: "plated", green: [176, 168, 84], light: [208, 186, 96],
  },
  "bigleaf maple": {
    form: "broad", latin: "Acer macrophyllum", wet: 0.7, size: [0.85, 0.95],
    trunk: 0.34, width: 0.06, splits: 3, spread: 0.95, ratio: 0.72, depth: 3, up: 0.15, gnarl: 0.03, clump: [0.1, 0.16], clumps: "round",
    leaves: [[96, 146, 72], [122, 164, 80], [150, 172, 78], [196, 176, 72]], bark: [124, 104, 88], barkLines: "furrowed",
  },
  "red alder": {
    form: "broad", latin: "Alnus rubra", wet: 0.95, size: [0.8, 0.92],
    trunk: 0.42, width: 0.04, splits: 2, spread: 0.6, ratio: 0.72, depth: 4, up: 0.35, gnarl: 0.02, clump: [0.07, 0.11], clumps: "dots",
    leaves: [[84, 128, 70], [110, 148, 80]], bark: [184, 184, 174], barkLines: "patches",
  },
  "paper birch": {
    form: "broad", latin: "Betula papyrifera", wet: 0.6, size: [0.75, 0.88],
    trunk: 0.4, width: 0.035, splits: 2, spread: 0.55, ratio: 0.72, depth: 4, up: 0.3, gnarl: 0.025, clump: [0.06, 0.1], clumps: "dots",
    leaves: [[132, 170, 80], [196, 186, 80]], bark: [242, 240, 232], barkLines: "birch",
  },
  "trembling aspen": {
    form: "broad", latin: "Populus tremuloides", wet: 0.5, size: [0.8, 0.92],
    trunk: 0.5, width: 0.035, splits: 2, spread: 0.45, ratio: 0.68, depth: 3, up: 0.5, gnarl: 0.015, clump: [0.06, 0.09], clumps: "dots",
    leaves: [[150, 180, 80], [222, 196, 70]], bark: [214, 218, 200], barkLines: "aspen",
  },
  arbutus: {
    form: "broad", latin: "Arbutus menziesii", wet: 0.15, size: [0.68, 0.8],
    trunk: 0.22, width: 0.055, splits: 3, spread: 1.15, ratio: 0.78, depth: 3, up: 0.05, gnarl: 0.07, clump: [0.09, 0.13], clumps: "round",
    leaves: [[52, 98, 64], [74, 118, 70]], bark: [186, 84, 48], barkLines: "peel",
  },
  "Garry oak": {
    form: "broad", latin: "Quercus garryana", wet: 0.1, size: [0.68, 0.8],
    trunk: 0.3, width: 0.07, splits: 3, spread: 1.3, ratio: 0.7, depth: 3, up: -0.05, gnarl: 0.08, clump: [0.08, 0.12], clumps: "lobed",
    leaves: [[92, 120, 64], [120, 140, 70]], bark: [110, 104, 96], barkLines: "furrowed",
  },
  "black cottonwood": {
    form: "broad", latin: "Populus trichocarpa", wet: 0.85, size: [0.95, 1.08],
    trunk: 0.45, width: 0.06, splits: 2, spread: 0.5, ratio: 0.74, depth: 3, up: 0.45, gnarl: 0.02, clump: [0.09, 0.13], clumps: "round",
    leaves: [[88, 124, 72], [130, 150, 84]], bark: [128, 124, 112], barkLines: "furrowed",
  },
};

// The understory: small trees and bushes, grown the same way, from several stems at the ground.
// stems: how many. fruit: berries or flowers dotted on the leaves [colour, how many a clump, how big].
Object.assign(SPECIES, {
  "vine maple": {
    form: "broad", small: true, latin: "Acer circinatum", wet: 0.75, size: [0.4, 0.55], stems: 3,
    trunk: 0.32, width: 0.025, splits: 2, spread: 0.9, ratio: 0.75, depth: 3, up: 0.1, gnarl: 0.04, clump: [0.09, 0.13], clumps: "round",
    leaves: [[120, 160, 74], [206, 120, 60], [222, 150, 64]], bark: [120, 128, 96], barkLines: "none",
  },
  "Pacific dogwood": {
    form: "broad", small: true, latin: "Cornus nuttallii", wet: 0.6, size: [0.5, 0.65],
    trunk: 0.35, width: 0.035, splits: 3, spread: 1, ratio: 0.72, depth: 3, up: 0.1, gnarl: 0.04, clump: [0.08, 0.12], clumps: "round",
    leaves: [[88, 130, 72], [110, 146, 80]], fruit: [[250, 248, 236], 3, 0.03], bark: [110, 100, 92], barkLines: "furrowed",
  },
  "young paper birch": {
    form: "broad", small: true, latin: "Betula papyrifera", wet: 0.6, size: [0.42, 0.58], stems: 3,
    trunk: 0.45, width: 0.028, splits: 2, spread: 0.5, ratio: 0.72, depth: 3, up: 0.35, gnarl: 0.02, clump: [0.07, 0.1], clumps: "dots",
    leaves: [[132, 170, 80], [196, 186, 80]], bark: [242, 240, 232], barkLines: "birch",
  },
  salal: {
    form: "broad", small: true, bush: true, latin: "Gaultheria shallon", wet: 0.7, size: [0.13, 0.2], stems: 5,
    trunk: 0.35, width: 0.02, splits: 2, spread: 0.8, ratio: 0.7, depth: 2, up: 0.1, gnarl: 0.03, clump: [0.16, 0.22], clumps: "round",
    leaves: [[52, 96, 60], [70, 112, 66]], fruit: [[238, 214, 216], 4, 0.012], bark: [110, 90, 70], barkLines: "none",
  },
  "Oregon grape": {
    form: "broad", small: true, bush: true, latin: "Berberis aquifolium", wet: 0.3, size: [0.13, 0.2], stems: 4,
    trunk: 0.4, width: 0.018, splits: 2, spread: 0.6, ratio: 0.7, depth: 2, up: 0.3, gnarl: 0.02, clump: [0.14, 0.2], clumps: "spiky",
    leaves: [[60, 104, 70], [150, 92, 72]], fruit: [[246, 206, 60], 4, 0.012], bark: [120, 100, 80], barkLines: "none",
  },
  salmonberry: {
    form: "broad", small: true, bush: true, latin: "Rubus spectabilis", wet: 0.9, size: [0.18, 0.26], stems: 5,
    trunk: 0.45, width: 0.016, splits: 2, spread: 0.7, ratio: 0.7, depth: 2, up: 0.25, gnarl: 0.03, clump: [0.12, 0.17], clumps: "dots",
    leaves: [[96, 140, 72], [120, 156, 80]], fruit: [[240, 140, 50], 4, 0.012], bark: [150, 110, 80], barkLines: "none",
  },
  "Nootka rose": {
    form: "broad", small: true, bush: true, latin: "Rosa nutkana", wet: 0.5, size: [0.15, 0.22], stems: 5,
    trunk: 0.4, width: 0.015, splits: 2, spread: 0.7, ratio: 0.7, depth: 2, up: 0.2, gnarl: 0.03, clump: [0.11, 0.15], clumps: "dots",
    leaves: [[86, 128, 72], [104, 140, 76]], fruit: [[236, 120, 170], 4, 0.016], bark: [140, 70, 60], barkLines: "none",
  },
  "red huckleberry": {
    form: "broad", small: true, bush: true, latin: "Vaccinium parvifolium", wet: 0.8, size: [0.16, 0.24], stems: 4,
    trunk: 0.4, width: 0.014, splits: 2, spread: 1, ratio: 0.72, depth: 3, up: 0.15, gnarl: 0.03, clump: [0.08, 0.11], clumps: "dots",
    leaves: [[120, 166, 90], [140, 176, 96]], fruit: [[220, 50, 50], 5, 0.01], bark: [96, 140, 80], barkLines: "none",
  },
  saskatoon: {
    form: "broad", small: true, bush: true, latin: "Amelanchier alnifolia", wet: 0.3, size: [0.25, 0.35], stems: 4,
    trunk: 0.45, width: 0.016, splits: 2, spread: 0.7, ratio: 0.72, depth: 3, up: 0.3, gnarl: 0.03, clump: [0.1, 0.14], clumps: "dots",
    leaves: [[100, 140, 80], [120, 150, 86]], fruit: [[252, 250, 244], 5, 0.014], bark: [120, 110, 104], barkLines: "none",
  },
  "red-osier dogwood": {
    form: "broad", small: true, bush: true, latin: "Cornus sericea", wet: 0.9, size: [0.2, 0.3], stems: 6,
    trunk: 0.45, width: 0.02, splits: 2, spread: 0.6, ratio: 0.72, depth: 2, up: 0.3, gnarl: 0.02, clump: [0.12, 0.16], clumps: "round",
    leaves: [[90, 130, 70], [180, 82, 70]], fruit: [[240, 240, 232], 3, 0.012], bark: [176, 60, 50], barkLines: "none",
  },
});

// the small trees and bushes of each kind of place
const UNDERSTORY = {
  coast: { salal: 3, salmonberry: 2.5, "red huckleberry": 2, "Oregon grape": 1, "vine maple": 1.5, "Pacific dogwood": 1, "young paper birch": 0.6, "red-osier dogwood": 1 },
  "dry coast": { "Oregon grape": 2.5, salal: 2, "Nootka rose": 2, saskatoon: 1.5, "Pacific dogwood": 1.2, "young paper birch": 0.6 },
  rockies: { "young paper birch": 2, saskatoon: 1.5, "Nootka rose": 1.5, "red-osier dogwood": 2, "red huckleberry": 1 },
  interior: { saskatoon: 2.5, "Nootka rose": 2, "young paper birch": 2.5, "red-osier dogwood": 1.5, "Oregon grape": 1.5 },
};

// which trees grow where, and how often (Scenes.js names the forest)
const FORESTS = {
  coast: { "western red cedar": 4, "western hemlock": 3, "Douglas fir": 3, "Sitka spruce": 1.5, "yellow cedar": 1, "bigleaf maple": 2.5, "red alder": 2, arbutus: 0.8, "black cottonwood": 1 },
  "dry coast": { "Douglas fir": 3, arbutus: 2.5, "Garry oak": 2.5, "western red cedar": 2, "bigleaf maple": 2, "red alder": 1 },
  rockies: { "Engelmann spruce": 3, "subalpine fir": 3, "lodgepole pine": 3, "Douglas fir": 2, "western larch": 1.5, "trembling aspen": 2, "paper birch": 1 },
  interior: { "ponderosa pine": 3, "Douglas fir": 3, "western larch": 2, "lodgepole pine": 2, "trembling aspen": 2, "paper birch": 2, "black cottonwood": 1.5, "western red cedar": 1, "western hemlock": 1 },
};

// One tree for this spot: a kind from the forest, more likely the wetter or drier it is here (wet: 0 to 1).
// under: a small tree or a bush from the understory instead.
function makeTree(x, y, tall, turn, forest, wet, under = false) {
  let table = under ? UNDERSTORY : FORESTS;
  let mix = Object.entries(table[forest] || table.coast).map(([name, often]) => [name, often * max(0.05, 1.1 - abs(wet - SPECIES[name].wet) * 1.4)]);
  let pick = random(mix.reduce((sum, [, w]) => sum + w, 0));
  let name = mix[mix.length - 1][0];
  for (let [n, w] of mix) {
    if ((pick -= w) <= 0) {
      name = n;
      break;
    }
  }
  let sp = SPECIES[name];
  // True to scale with the person lying in the grass: B.C.'s cedars, firs, hemlocks and spruces grow 50 to
  // 70 metres tall, so they tower right up out of the top of the view (look up to see their tops); the big
  // broadleaf trees are tall too, though less so. The understory stays at the size it is.
  let giant = under ? 1 : sp.form === "conifer" ? (sp.profile === "round" ? 1.6 : 2.1) : 1.3;
  tall *= giant;
  let tree = sp.form === "broad" ? new Broadleaf(x, y, tall, turn, name) : new Conifer(x, y, tall, turn, name, giant);
  tree.growMoss(wet);
  return tree;
}

// the pen's colour: black ink with no colour yet, turning toward c as the colour comes (light 0 to 1)
const inkToward = (c, light) => INK.map((part, i) => lerp(part, c[i], constrain(light, 0, 1)));

const jitter = (c, much = 12) => c.map((part) => constrain(part + random(-much, much), 0, 255));
const range = ([a, b]) => random(a, b);

// What every tree does: bend in the wind, and shake when it's clicked.
class Woody {
  constructor(x, y, tall, turn, name) {
    this.name = name;
    this.sp = SPECIES[name];
    this.kind = name;
    Object.assign(this, { x, y, turn });
    this.tall = tall * range(this.sp.size);
  }

  // a place on the tree, bent by the wind: the top moves most. still: where it is with no wind.
  at(out, up, still = false) {
    let bend = still ? 0 : wind(this.x + out * this.tall) * this.tall * 0.04 * up * up + this.shaking() * this.tall * 0.05 * up;
    return [this.x + out * this.tall * this.turn + bend, this.y - up * this.tall + abs(bend) * 0.1];
  }

  // shaken by a click (Woods.js): it swings back and forth, less each time, for about two seconds
  shake() {
    this.shook = frameCount;
  }

  shaking() {
    let age = frameCount - (this.shook ?? -1e6);
    if (calm || age > 130) return 0;
    return sin(age * 0.45) * exp(-age / 30);
  }

  bend(up) {
    return this.at(0, up)[0] - this.at(0, up, true)[0];
  }

  // Moss, the wetter the ground the more: cushions up the shady side of the trunk and round its foot,
  // and on wet conifers, pale old man's beard lichen hanging from some of the boughs.
  growMoss(wet) {
    this.mossy = this.sp.bush ? 0 : constrain(wet * 1.5 - 0.25 + random(-0.2, 0.2), 0, 1);
    this.moss = Array.from({ length: round(this.mossy * 7) }, () => ({
      up: random(0.01, 0.32) * (this.sp.form === "broad" ? 1 : 0.8),
      across: random(-0.9, 0.2), // mostly on one side, the side out of the sun
      r: random(0.012, 0.024),
      dots: Array.from({ length: 4 }, () => [random(-1, 1), random(-0.6, 0.6)]),
    }));
    this.lichen = new Set();
    if (this.boughs && this.mossy > 0.45) for (let k = 0; k < this.boughs.length; k++) if (random() < this.mossy * 0.35) this.lichen.add(k);
  }

  trunkHalf() {
    return this.sp.form === "broad" ? this.trunkW * 0.5 : this.sp.trunk[0] * 0.5;
  }

  showMoss(light) {
    if (!this.moss.length) return;
    let t = this.tall;
    let colour = plantTint([104, 146, 56], light);
    let edge = inkToward([44, 74, 30], light); // a darker green, not black, once there's colour
    strokeJoin(ROUND);
    for (let m of this.moss) {
      let [x, y] = this.at(m.across * this.trunkHalf(), m.up);
      let r = m.r * t;
      fill(...colour);
      stroke(...edge);
      strokeWeight(max(0.8, t * 0.003));
      beginShape();
      for (let i = 0; i < 10; i++) {
        let a = (i / 10) * TWO_PI;
        let bump = i % 2 ? 0.75 : 1.05;
        vertex(x + cos(a) * r * bump, y + sin(a) * r * 0.7 * bump);
      }
      endShape(CLOSE);
      strokeWeight(max(1.2, t * 0.005));
      for (let [dx, dy] of m.dots) point(x + dx * r * 0.6, y + dy * r * 0.5);
    }
    // a mossy collar round the foot
    let w = this.trunkHalf() * t * (this.sp.stems || 1);
    fill(...colour);
    stroke(...edge);
    strokeWeight(max(0.8, t * 0.003));
    let [fx, fy] = this.at(0, 0, true);
    beginShape();
    for (let i = 0; i <= 12; i++) {
      let a = PI + (i / 12) * PI;
      vertex(fx + cos(a) * w * 1.7 * (1 + sin(i * 1.9) * 0.1), fy + sin(a) * w * 0.5 * this.mossy);
    }
    endShape(CLOSE);
  }

  // old man's beard: pale grey-green strands hanging from a bough
  showLichen(stem, move, light) {
    let t = this.tall;
    let [x, y] = move(stem[floor(stem.length * 0.6)]);
    stroke(...plantTint([186, 196, 160], light));
    strokeWeight(max(1, t * 0.0035));
    noFill();
    let sway = calm ? 0 : sin(frameCount * 0.04 + x * 0.1) * wind(this.x) * t * 0.004;
    for (let k = -2; k <= 2; k++) {
      let long = t * (0.035 + abs(k) * -0.005 + 0.012);
      beginShape();
      for (let i = 0; i <= 4; i++) vertex(x + k * t * 0.004 + sway * (i / 4) + sin(i * 2 + k) * t * 0.002, y + (long * i) / 4);
      endShape();
    }
  }

  // "a western red cedar (Thuja plicata)"
  title() {
    return (/^[aeiou]/i.test(this.name) ? "An " : "A ") + this.name + " (" + this.sp.latin + ")";
  }
}

// the smallest outline round some points (for a pine's tufts)
function hull(points) {
  let p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  let cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  let half = (list) => {
    let out = [];
    for (let q of list) {
      while (out.length >= 2 && cross(out[out.length - 2], out[out.length - 1], q) <= 0) out.pop();
      out.push(q);
    }
    out.pop();
    return out;
  };
  return [...half(p), ...half(p.reverse())];
}

// how wide a conifer's crown is, from the bottom of its boughs (u = 0) to the top (u = 1)
function crownProfile(kind, u) {
  if (kind === "spire") return 0.55 * pow(1 - u, 1.2) + 0.08;
  if (kind === "column") return 0.75 * (1 - pow(u, 3)) + 0.1;
  if (kind === "round") return 0.3 + 0.7 * sin(PI * min(1, 0.25 + u * 0.75));
  return pow(1 - u, 0.9) + 0.06;
}

// ===================================================================================================
class Conifer extends Woody {
  // giant: how much taller than it used to be drawn. An old giant is slim for its height, and its lower
  // boughs have long since fallen, leaving a tall bare trunk.
  constructor(x, y, tall, turn, name, giant = 1) {
    super(x, y, tall, turn, name);
    let sp = this.sp;
    this.base = min(0.6, sp.base + (giant - 1) * 0.14 + random(-0.04, 0.04));
    let many = floor(range(sp.boughs) * (1 + (giant - 1) * 0.4)); // and more boughs up its height
    let wide = random(0.85, 1.15) / pow(giant, 0.75);
    this.boughs = [];
    for (let k = 0; k < many; k++) {
      for (let side of [-1, 1]) {
        if (k > 1 && random() < 0.12) continue; // a gap, where a bough broke off
        let u = (k + (side > 0 ? 0.5 : 0)) / many;
        let up = lerp(this.base, 0.9, u) + random(-0.015, 0.015);
        if (up > 0.92) continue;
        let out = (sp.wide * crownProfile(sp.profile, u) + 0.04) * random(0.75, 1.2) * wide;
        let b = {
          up, out, side,
          rise: range(sp.rise),
          sag: range(sp.sag) * (0.6 + out * 1.6),
          lift: range(sp.lift),
          hang: (range(sp.hang) * (0.7 + out)) / sqrt(giant),
          light: random() < 0.45,
        };
        let n = (lo, hi) => floor(random(lo, hi));
        if (sp.foliage === "fronds" || sp.foliage === "lacy") {
          let count = sp.foliage === "lacy" ? n(6, 10) : n(4, 8);
          b.bits = Array.from({ length: count }, (_, i) => ({ f: lerp(0.22, 0.95, i / (count - 1)) + random(-0.05, 0.05), long: random(0.5, 1.2), lean: random(0.45, 1.1), ticks: n(2, 4) }));
        } else if (sp.foliage === "weep") {
          let count = n(5, 9);
          b.bits = Array.from({ length: count }, (_, i) => ({ f: lerp(0.25, 1, i / (count - 1)) + random(-0.04, 0.04), long: random(0.6, 1.25) }));
        } else if (sp.foliage === "pads") {
          b.bits = Array.from({ length: n(4, 7) }, () => random(0.75, 1.25));
        } else {
          let count = sp.sparse ? n(2, 4) : n(2, 5);
          b.bits = Array.from({ length: count }, (_, i) => ({ f: lerp(0.55, 1, count === 1 ? 1 : i / (count - 1)) + random(-0.05, 0.05), size: random(0.7, 1.2), tip: random(-0.6, 0.6) }));
        }
        this.boughs.push(b);
      }
    }
    this.boughs.sort((a, b) => b.up - a.up); // the top first, so the lower ones are in front
    this.green = jitter(sp.green);
    this.light = jitter(sp.light);
    this.trunkTop = max(0.32, this.base + 0.06);
    this.slim = 1 / pow(giant, 0.75);
  }

  contains(px, py) {
    let up = (this.y - py) / this.tall;
    if (up < 0 || up > 1) return false;
    if (up < this.base) return abs(px - this.x) < max(this.sp.trunk[1], 0.05) * this.tall;
    let u = (up - this.base) / (0.95 - this.base);
    return abs(px - this.x) < (this.sp.wide * this.slim * crownProfile(this.sp.profile, min(1, u)) + 0.06) * this.tall;
  }

  trunk(still = false) {
    let [w, flare] = this.sp.trunk;
    let top = this.trunkTop;
    return [[-flare, 0], [-w * 1.1, 0.035], [-w * 0.72, top * 0.45], [-w * 0.48, top], [w * 0.48, top], [w * 0.72, top * 0.45], [w * 1.1, 0.035], [flare, 0]].map(([o, u]) => this.at(o, u, still));
  }

  // One bough: the line it grows along (out, sagging, and lifting at the tip), the outline of its foliage
  // to paint, and the pen lines for the foliage, all in the tree's own measure until the end.
  branch(b, still = false) {
    let { up, out, side, rise, sag, lift, hang } = b;
    let along = (f) => [side * out * f, up + rise * f - sag * pow(f, 1.5) + lift * pow(max(0, (f - 0.68) / 0.32), 2)];
    let fs = [0, 0.12, 0.25, 0.38, 0.5, 0.62, 0.74, 0.86, 1];
    let line = fs.map(along);
    let lines = []; // the foliage's pen lines
    let ticks = []; // and its short marks
    let spray;
    let style = this.sp.foliage;

    if (style === "fronds" || style === "lacy") {
      // fronds droop off the bough, out along it first: a cedar's flat sprays, or a hemlock's finer ones
      let depth = (f) => hang * pow(sin(PI * constrain((f - 0.06) / 0.98, 0, 1)), 0.7);
      let top = fs.map((f) => { let [o, u] = along(f); return [o, u + depth(f) * 0.22]; });
      let fronds = b.bits.map(({ f, long, lean }) => {
        let [o, u] = along(f);
        let d = max(depth(f), hang * 0.25) * long;
        return [[o, u], [o + side * d * lean * 0.45, u - d * 0.3], [o + side * d * lean * 0.7, u - d * 0.68], [o + side * d * lean * 0.78, u - d]];
      });
      lines = fronds;
      b.bits.forEach(({ ticks: many }, n) => {
        let p = fronds[n];
        for (let i = 0; i < many; i++) {
          let [x1, y1] = p[1 + (i % 3)];
          let s = (i % 2 ? -1 : 1) * side;
          ticks.push([[x1, y1], [x1 + s * hang * 0.18, y1 - hang * 0.2]]);
        }
      });
      spray = [...top, ...[...fronds].reverse().map((p) => p[p.length - 1]), line[0]];
    } else if (style === "weep") {
      // long strands hanging straight down from the bough, like a curtain: a yellow cedar
      let strands = b.bits.map(({ f, long }) => {
        let [o, u] = along(f);
        let d = hang * long * (0.5 + f * 0.6);
        return [[o, u], [o + side * 0.004, u - d * 0.5], [o + side * 0.01, u - d]];
      });
      lines = strands;
      for (let s of strands) for (let k = 1; k < 3; k++) {
        let [x1, y1] = s[k];
        ticks.push([[x1, y1], [x1 - hang * 0.12, y1 + hang * 0.1]], [[x1, y1], [x1 + hang * 0.12, y1 + hang * 0.1]]);
      }
      let top = fs.map((f) => { let [o, u] = along(f); return [o, u + hang * 0.12]; });
      spray = [...top, ...[...strands].reverse().map((s) => s[2]), line[0]];
    } else if (style === "pads") {
      // a flat layer of foliage along the bough, its top edge in soft bumps: a fir's or a spruce's
      let bumps = b.bits;
      let topEdge = [];
      let under = [];
      for (let i = 0; i <= bumps.length * 2; i++) {
        let f = lerp(0.12, 1.04, i / (bumps.length * 2));
        let [o, u] = along(min(f, 1));
        o += side * out * max(0, f - 1);
        let bump = i % 2 ? bumps[(i - 1) / 2] : 0.55;
        let thick = hang * (1 - f * 0.45);
        topEdge.push([o, u + thick * bump]);
        under.push([o, u - thick * 0.45]);
      }
      lines = [topEdge];
      let stiff = this.sp.stiff;
      for (let i = 1; i < under.length; i += 2) {
        let [o, u] = under[i];
        ticks.push([[o, u], [o + side * hang * (stiff ? 0.25 : 0.1), u - hang * (stiff ? 0.25 : 0.35)]]);
      }
      spray = [...topEdge, ...under.reverse()];
    } else {
      // tufts of long needles near the ends of the branches: a pine's, or a larch's
      let circles = [];
      for (let { f, size, tip } of b.bits) {
        let [o, u] = along(f);
        let r = hang * size;
        let c = [o + side * r * 0.3, u + r * 0.35];
        lines.push([[o, u], c]); // the twig out to it
        for (let k = 0; k < (this.sp.sparse ? 6 : 9); k++) {
          let a = lerp(-0.4, PI + 0.4, k / (this.sp.sparse ? 5 : 8)) + tip * 0.3;
          ticks.push([c, [c[0] + cos(a) * r, c[1] + sin(a) * r * 0.85]]);
        }
        for (let k = 0; k < 8; k++) circles.push([c[0] + cos((k / 8) * TWO_PI) * r * 0.95, c[1] + sin((k / 8) * TWO_PI) * r * 0.8]);
      }
      spray = hull(circles);
    }

    let place = ([o, u]) => this.at(o, u, still);
    return {
      line: line.map(place),
      spray: spray.map(place),
      lines: lines.map((l) => l.map(place)),
      ticks: ticks.map((t) => t.map(place)),
    };
  }

  // the top: a cedar's leans over, a hemlock's nods right over, a fir's or a spruce's points straight up
  leader(still = false) {
    let shape = {
      lean: [[0, 0.9], [0.008, 0.96], [0.03, 1], [0.055, 0.975], [0.065, 0.955]],
      nod: [[0, 0.88], [0.01, 0.95], [0.04, 0.99], [0.075, 0.97], [0.09, 0.925]],
      straight: [[0, 0.88], [0.002, 0.94], [0, 1]],
      spike: [[0, 0.88], [0.003, 1.01]],
    }[this.sp.leader];
    return shape ? shape.map(([o, u]) => this.at(o, u, still)) : null;
  }

  // Painted once, at full strength, and shown as strong as the light is (show), so an answer never has to
  // paint it again. The light comes from the left: the trunk's right side is in shadow, and every bough
  // has a darker underside, so the tree looks round, not flat.
  paint() {
    let seed = round(this.x);
    let t = this.tall;
    let trunk = this.trunk(true);
    let [w, flare] = this.sp.trunk;
    let top = this.trunkTop;
    let shadowSide = [[0, top], [w * 0.48, top], [w * 0.72, top * 0.45], [w * 1.1, 0.035], [flare, 0], [0, 0]].map(([o, u]) => this.at(o * this.turn, u, true));
    this.trunkPaint = washSprite(trunk, this.sp.bark, { strength: 0.75, spread: 3, layers: 12, seed }, null, [
      [shadowSide, darker(this.sp.bark, 0.55), { strength: 0.6, spread: 2, layers: 9, seed: seed + 500 }],
    ]);
    this.sprayPaint = this.boughs.map((b, k) => {
      let spray = this.branch(b, true).spray;
      let colour = b.light ? this.light : this.green;
      let deep = t * b.hang * 0.45;
      return washSprite(spray, colour, { strength: 0.72 + (k % 3) * 0.08, spread: t * 0.014, layers: 11, seed: seed + k + 1 }, null, [
        [shadeOf(spray, deep, 0.8), darker(colour, 0.5), { strength: 0.55, spread: t * 0.01, layers: 7, clip: spray, seed: seed + k + 300 }],
      ]);
    });
  }

  barkMarks(thick) {
    let style = this.sp.barkLines;
    let top = this.trunkTop;
    let [w] = this.sp.trunk;
    stroke(...INK);
    strokeWeight(thick * 0.45);
    if (style === "stringy") {
      for (let out of [-0.75, -0.3, 0.18, 0.6]) roughLine(...this.at(out * w * 1.3, 0.01), ...this.at(out * w * 0.6, top * 0.95), 2, out * 99);
    } else if (style === "furrowed") {
      for (let out of [-0.55, -0.1, 0.4]) for (let k = 0; k < 3; k++) {
        let u = top * (0.08 + k * 0.3);
        roughLine(...this.at(out * w, u), ...this.at(out * w * 0.95, u + top * 0.2), 2, out * 31 + k);
      }
    } else if (style === "plated") {
      for (let k = 0; k < 7; k++) {
        let u = top * (0.06 + k * 0.13);
        let o = (k % 2 ? -0.35 : 0.1) * w;
        line(...this.at(o - w * 0.3, u), ...this.at(o + w * 0.3, u + 0.004));
      }
    } else {
      for (let k = 0; k < 2; k++) line(...this.at(-w * 0.2, top * (0.3 + k * 0.35)), ...this.at(w * 0.2, top * (0.3 + k * 0.35)));
    }
  }

  show(light) {
    let t = this.tall;
    let thick = max(2, t * 0.008);

    // the trunk, all the way up behind the boughs: paper first, so the lines behind don't show through
    noStroke();
    fill(...PAPER);
    let trunk = this.trunk();
    landscape.shape(trunk);
    showSprite(this.trunkPaint, this.bend(0.15), 0, "multiply", light);
    for (let [a, b] of [[0, 1], [1, 2], [2, 3], [7, 6], [6, 5], [5, 4]]) penLine(...trunk[a], ...trunk[b], thick, 3, a);
    penLine(...this.at(0, this.trunkTop), ...this.at(0, this.sp.leader === "flat" ? 0.86 : 0.9), thick * 0.9, 3, 7);
    this.barkMarks(thick);
    this.showMoss(light);

    // with colour, the pen in the foliage is a deep green and the boughs' a dark brown, not black ink, so
    // the tree reads as needles and wood rather than a wire drawing
    let leafInk = inkToward(darker(this.green, 0.42), light);
    let woodInk = inkToward(darker(this.sp.bark, 0.38), light * 0.85);
    for (let [k, b] of this.boughs.entries()) {
      let { line: stem, spray, lines, ticks } = this.branch(b);
      let flutter = calm ? 0 : sin(frameCount * 0.05 + k * 1.3) * wind(this.x) * 1.4;
      let move = ([x, y], f = 1) => [x + flutter * f, y];
      noStroke();
      fill(...PAPER);
      landscape.shape(spray.map((p) => move(p)));
      showSprite(this.sprayPaint?.[k], this.bend(b.up) + flutter, 0, "multiply", light);
      stroke(...woodInk);
      noFill();
      // the bough: thick at the trunk, thin at the tip
      for (let i = 0; i < stem.length - 1; i++) {
        strokeWeight(thick * lerp(1, 0.3, i / (stem.length - 1)) * (1 - 0.25 * light));
        line(...move(stem[i]), ...move(stem[i + 1]));
      }
      // the foliage sways a little more than the bough
      stroke(...leafInk);
      strokeWeight(thick * (0.45 - 0.12 * light));
      for (let l of lines) {
        beginShape();
        for (let p of l) vertex(...move(p, 1.15));
        endShape();
      }
      // the needles: each mark, and with colour a second fainter one beside it, so the spray looks full
      strokeWeight(thick * 0.3);
      for (let [p, q] of ticks) line(...move(p, 1.2), ...move(q, 1.2));
      if (light > 0) {
        stroke(...leafInk.slice(0, 3), 150 * light);
        strokeWeight(thick * 0.22);
        let nudge = thick * 1.2;
        for (let [p, q] of ticks) line(...move([p[0] + nudge, p[1] + nudge * 0.4], 1.2), ...move([q[0] + nudge, q[1] + nudge * 0.6], 1.2));
      }
      if (this.lichen.has(k)) this.showLichen(stem, move, light);
    }

    let top = this.leader();
    if (top) {
      stroke(...INK);
      strokeWeight(thick * 0.8);
      noFill();
      beginShape();
      for (let [x, y] of top) vertex(x, y);
      endShape();
      if (this.sp.leader === "straight" || this.sp.leader === "spike") {
        strokeWeight(thick * 0.35);
        for (let u of [0.92, 0.96]) {
          let [x, y] = this.at(0, u);
          line(x, y, x - t * 0.02, y + t * 0.015);
          line(x, y, x + t * 0.02, y + t * 0.015);
        }
      }
    }
  }
}

// ===================================================================================================
class Broadleaf extends Woody {
  constructor(x, y, tall, turn, name) {
    super(x, y, tall, turn, name);
    let sp = this.sp;
    this.small = !!sp.small; // small trees and bushes: no squirrels in these (Woods.js)
    this.limbs = [];
    this.clumps = [];
    let clump = (out, up, r) => ({
      out, up, r,
      bumps: Array.from({ length: 12 }, (_, i) =>
        sp.clumps === "lobed" && i % 3 === 0 ? random(0.7, 0.82) : sp.clumps === "spiky" ? (i % 2 ? random(1.02, 1.16) : random(0.74, 0.86)) : random(0.82, 1.12),
      ),
      tint: floor(random(sp.leaves.length - (sp.leaves.length > 2 && random() < 0.7 ? 1 : 0))),
      // berries or flowers, where they sit on the clump (in its own size)
      fruit: sp.fruit ? Array.from({ length: floor(random(1, sp.fruit[1] + 1)) }, () => [random(-0.6, 0.6), random(-0.55, 0.45)]) : [],
    });
    // a branch, then the branches that split from its end, and theirs, until it's twigs and leaves
    let grow = (o, u, angle, long, width, depth) => {
      let end = [o + cos(angle) * long, u + sin(angle) * long];
      let kink = random(-1, 1) * sp.gnarl;
      let mid = [(o + end[0]) / 2 - sin(angle) * kink, (u + end[1]) / 2 + cos(angle) * kink];
      this.limbs.push({ points: [[o, u], mid, end], width, depth });
      if (depth >= sp.depth) {
        this.clumps.push(clump(end[0], end[1], range(sp.clump)));
        if (random() < 0.4) this.clumps.push(clump(mid[0] + random(-0.03, 0.03), mid[1] + random(0, 0.04), range(sp.clump) * 0.8));
        return;
      }
      let many = sp.splits + (random() < 0.25 ? 1 : 0) - (depth > 0 && random() < 0.35 ? 1 : 0);
      many = max(depth === 0 ? 2 : 1, many);
      for (let i = 0; i < many; i++) {
        let a = angle + (many === 1 ? random(-0.35, 0.35) : sp.spread * (i / (many - 1) - 0.5)) + random(-0.2, 0.2);
        a = constrain(lerp(a, HALF_PI, sp.up), 0.08, PI - 0.08);
        grow(end[0], end[1], a, long * sp.ratio * random(0.82, 1.1), width * 0.64, depth + 1);
      }
    };
    // one trunk, or several stems fanning out from the ground (a clump of birches, a bush)
    let stems = sp.stems || 1;
    for (let s = 0; s < stems; s++) {
      let across = stems === 1 ? 0 : s / (stems - 1) - 0.5;
      grow(across * sp.width * 2, 0, HALF_PI + across * (sp.bush ? 1.4 : 0.6) + random(-0.07, 0.07), sp.trunk * random(stems === 1 ? 0.9 : 0.7, 1.1), sp.width, 0);
    }
    // fit it to its height
    let top = max(...this.clumps.map((c) => c.up + c.r * 0.8));
    let k = 0.98 / top;
    for (let limb of this.limbs) limb.points = limb.points.map(([o, u]) => [o * k, u * k]);
    for (let c of this.clumps) Object.assign(c, { out: c.out * k, up: c.up * k, r: c.r * k });
    this.trunkW = sp.width * k;
    this.clumps.sort((a, b) => b.up - a.up); // the top first, so the lower clumps are in front
  }

  contains(px, py) {
    let up = (this.y - py) / this.tall;
    if (abs(px - this.x) < this.trunkW * this.tall && up > 0 && up < 0.45) return true;
    return this.clumps.some((c) => {
      let [cx, cy] = this.at(c.out, c.up, true);
      return dist(px, py, cx, cy) < c.r * this.tall * 1.05;
    });
  }

  // the outline of a clump of leaves: round, with a soft bump for every bunch
  clumpOutline(c, still = false) {
    let [cx, cy] = this.at(c.out, c.up, still);
    let r = c.r * this.tall;
    let points = [];
    c.bumps.forEach((b, i) => {
      let a = (i / c.bumps.length) * TWO_PI;
      let half = (0.5 / c.bumps.length) * TWO_PI;
      points.push([cx + cos(a) * r * b, cy + sin(a) * r * b * 0.82]);
      points.push([cx + cos(a + half) * r * b * 0.9, cy + sin(a + half) * r * b * 0.74]);
    });
    return points;
  }

  // Painted once, at full strength (see Conifer's). Each clump of leaves has a shaded underside, and the
  // inside of the crown is dark, so you see into the tree between the clumps, past the branches.
  paint() {
    let seed = round(this.x);
    let t = this.tall;
    let deep = darker(this.sp.leaves[0], 0.45);
    if (this.clumps.length > 2) {
      let middles = this.clumps.flatMap((c) => {
        let [cx, cy] = this.at(c.out, c.up, true);
        let r = c.r * t * 0.6;
        return [[cx - r, cy], [cx + r, cy], [cx, cy - r], [cx, cy + r * 0.8]];
      });
      this.crownPaint = washSprite(hull(middles), deep, { strength: 0.5, spread: t * 0.02, layers: 10, wet: 3, seed: seed + 900 });
    }
    this.clumpPaint = this.clumps.map((c, k) => {
      let outline = this.clumpOutline(c, true);
      let colour = this.sp.leaves[c.tint];
      let r = c.r * t;
      return washSprite(outline, colour, { strength: 0.8, spread: t * 0.014, layers: 11, blooms: 1, seed: seed + k + 1 }, null, [
        [shadeOf(outline, r * 0.38, 0.78), darker(colour, 0.52), { strength: 0.6, spread: t * 0.01, layers: 7, clip: outline, seed: seed + k + 400 }],
      ]);
    });
  }

  // the bark, the way each one looks: a birch's dark marks, an aspen's "eyes", an arbutus peeling red
  barkMarks(trunk, thick) {
    let style = this.sp.barkLines;
    if (style === "none") return;
    let w = this.trunkW;
    let [[o0, u0], , [o1, u1]] = trunk.points;
    let on = (f, across) => this.at(lerp(o0, o1, f) + across * w, lerp(u0, u1, f));
    strokeCap(ROUND);
    if (style === "birch" || style === "aspen") {
      stroke(...INK);
      for (let k = 0; k < 7; k++) {
        let f = 0.08 + k * 0.13;
        let a = k % 2 ? -0.4 : 0.15;
        strokeWeight(style === "birch" ? thick * 0.55 : thick * 0.7);
        let [x1, y1] = on(f, a - 0.18);
        let [x2, y2] = on(f, a + (style === "birch" ? 0.3 : 0.12));
        line(x1, y1, x2, y2);
      }
    } else if (style === "peel") {
      stroke(232, 160, 110);
      strokeWeight(thick * 0.6);
      for (let k = 0; k < 4; k++) {
        let [x1, y1] = on(0.15 + k * 0.2, -0.3);
        let [x2, y2] = on(0.25 + k * 0.2, 0.25);
        line(x1, y1, x2, y2);
      }
    } else if (style === "patches") {
      noStroke();
      fill(222, 224, 214);
      for (let k = 0; k < 4; k++) {
        let [x, y] = on(0.15 + k * 0.22, k % 2 ? 0.2 : -0.2);
        ellipse(x, y, w * this.tall * 0.7, w * this.tall * 0.35);
      }
    } else {
      stroke(...INK);
      strokeWeight(thick * 0.4);
      for (let across of [-0.25, 0.1, 0.35]) roughLine(...on(0.05, across), ...on(0.85, across * 0.8), 2, across * 77 + 3);
    }
  }

  show(light) {
    let t = this.tall;
    let thick = max(2, t * 0.009);
    let paths = this.limbs.map((limb) => ({ ...limb, at: limb.points.map(([o, u]) => this.at(o, u)) }));
    let woodInk = inkToward(darker(this.sp.bark, 0.35), light * 0.85);
    let leafInk = inkToward(darker(this.sp.leaves[0], 0.4), light);
    showSprite(this.crownPaint, this.bend(0.7), 0, "multiply", light); // the shade inside the crown, behind the limbs
    strokeCap(ROUND);
    strokeJoin(ROUND);
    noFill();
    // each limb in ink, a little wider, then in its bark colour inside, so the ink shows as its edges
    for (let pass of [0, 1]) {
      for (let { at, width } of paths) {
        let w = width * t;
        if (pass === 1 && w < 3) continue; // twigs are just ink
        if (pass === 0) stroke(...woodInk);
        else stroke(...this.sp.bark);
        strokeWeight(pass === 0 ? max(1.4, w + 2.5) : w - 0.5);
        beginShape();
        for (let p of at) vertex(...p);
        endShape();
      }
    }
    // the roots spreading at the foot of a tree, and the bark on each trunk
    if (!this.sp.bush) {
      stroke(...INK);
      strokeWeight(thick * 0.8);
      let w = this.trunkW * (this.sp.stems || 1);
      line(...this.at(-w * 0.5, 0.05), ...this.at(-w * 1.3, 0));
      line(...this.at(w * 0.5, 0.05), ...this.at(w * 1.3, 0));
    }
    for (let limb of this.limbs) if (limb.depth === 0) this.barkMarks(limb, thick);
    this.showMoss(light);

    // the clumps of leaves, each moving a little on its own
    for (let [k, c] of this.clumps.entries()) {
      let flutter = calm ? 0 : sin(frameCount * 0.045 + k * 1.7) * wind(this.x) * 1.6;
      let outline = this.clumpOutline(c).map(([x, y]) => [x + flutter, y]);
      noStroke();
      fill(...PAPER);
      landscape.shape(outline);
      showSprite(this.clumpPaint?.[k], this.bend(c.up) + flutter, 0, "multiply", light); // (its shaded underside is in the paint)
      let [cx, cy] = this.at(c.out, c.up);
      let r = c.r * t;
      noStroke();
      fill(255, 250, 220, 46 * light); // a little sunlight along its top
      ellipse(cx + flutter - r * 0.15, cy - r * 0.38, r * 0.9, r * 0.32);
      stroke(...leafInk);
      strokeWeight(thick * (0.6 - 0.2 * light));
      noFill();
      // the line goes most of the way round, the way a quick pen does
      beginShape();
      for (let i = 0; i < outline.length * 0.88; i++) vertex(...outline[i]);
      endShape();
      // a few leaves inside: a maple's open v's, small leaves for an alder or a birch, an oak's lobes
      strokeWeight(thick * 0.35);
      for (let n = 0; n < 7; n++) {
        // scattered over the clump, more of them below, where the leaves hang in its shade
        let a = n * 2.4 + k;
        let far = r * (0.15 + 0.5 * ((c.bumps[n] - 0.7) / 0.46));
        let lx = cx + flutter + cos(a) * far;
        let ly = cy + sin(a) * far * 0.7 + r * 0.08;
        if (this.sp.clumps === "dots") {
          line(lx - 2, ly, lx + 2, ly + 2);
        } else if (this.sp.clumps === "spiky") {
          // a holly-like leaf: a little zigzag
          beginShape();
          for (let z = 0; z < 4; z++) vertex(lx - 4 + z * 2.7, ly + (z % 2 ? -2 : 1));
          endShape();
        } else if (this.sp.clumps === "lobed") {
          arc(lx, ly, 7, 6, 0, PI);
        } else {
          line(lx - 4, ly - 3, lx, ly + 1);
          line(lx, ly + 1, lx + 4, ly - 3);
        }
      }
      // its berries or flowers
      if (c.fruit.length) {
        let [colour, , big] = this.sp.fruit;
        fill(...colour);
        stroke(...INK);
        strokeWeight(1.2);
        let d = max(4, big * t * 2);
        for (let [fx, fy] of c.fruit) circle(cx + flutter + fx * r, cy + fy * r, d);
        noFill();
      }
    }
  }
}
