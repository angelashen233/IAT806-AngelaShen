// The trees close by are western red cedars, the tree of the B.C. coast, and the wind that moves them
// and the grass.
// A cedar's top leans over, its branches sweep down and turn up at the ends (like a J), flat sprays of
// foliage hang from them like fringes, and its trunk is reddish, stringy, and wide and fluted at the foot.

// How hard the wind blows at x: about -0.6 to 1.4. Gusts come from the left and travel across.
function wind(x) {
  if (calm) return 0.2;
  return sin(frameCount * 0.02 - x * 0.004) * 0.35 + (noise(frameCount * 0.007 - x * 0.0012 + 50) - 0.3) * 1.5;
}

const CEDAR_GREEN = [62, 112, 80];
const CEDAR_LIGHT = [96, 146, 92];
const CEDAR_BARK = [156, 88, 64];

// What every tree does: bend in the wind, and shake when it's clicked.
class Woody {
  constructor(x, y, tall, turn) {
    Object.assign(this, { x, y, tall, turn });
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
}

class Tree extends Woody {
  // x and y: the foot of the trunk. tall: how tall. turn: -1 mirrors it.
  constructor(x, y, tall, turn) {
    super(x, y, tall, turn);
    this.kind = "cedar";
    // the branches, from the bottom up: how high, how far out, and a little difference between them.
    // Every cedar is a little different: how many tiers, how wide, how far its fringes hang.
    let many = floor(random(7, 12));
    let wide = random(0.85, 1.2);
    let droop = random(0.8, 1.3);
    this.tiers = Array.from({ length: many }, (_, k) => {
      let up = 0.22 + (k / many) * 0.7;
      let out = (0.34 * (1 - (up - 0.22) / 0.78) + 0.05) * random(0.8, 1.2) * wide;
      return { up, out, hang: random(0.05, 0.09) * droop, sides: [-1, 1].map((side) => side * random(0.85, 1.15)) };
    });
    this.green = CEDAR_GREEN.map((part) => part + random(-12, 12));
    this.light = CEDAR_LIGHT.map((part) => part + random(-12, 12));
  }

  // whether a point is on the tree: inside its outline, roughly
  contains(px, py) {
    let up = (this.y - py) / this.tall;
    if (up < 0 || up > 1) return false;
    let half = (0.34 * (1 - max(0, up - 0.22) / 0.78) + 0.08) * this.tall;
    return abs(px - this.x) < half;
  }

  trunk(still = false) {
    return [[-0.08, 0], [-0.045, 0.035], [-0.028, 0.14], [-0.02, 0.32], [0.02, 0.32], [0.026, 0.14], [0.042, 0.035], [0.085, 0]].map(([out, up]) => this.at(out, up, still));
  }

  // One branch: the line it grows along, sweeping down and turning up at the end, and the spray of
  // foliage hanging under it, with a scalloped edge. side: -1 or 1 (with a little difference).
  branch({ up, out, hang }, side, still = false) {
    let along = (f) => [side * out * f, up - 0.075 * f + 0.03 * max(0, f - 0.8) / 0.2]; // the J
    let line = [0, 0.3, 0.6, 0.85, 1].map(along);
    let fringe = [1, 0.86, 0.72, 0.58, 0.44, 0.3, 0.16, 0.04].map((f, n) => {
      let [o, u] = along(f);
      return [o, u - hang * (0.45 + f * 0.55) * (n % 2 ? 0.7 : 1)];
    });
    let spray = [...line.map(([o, u]) => [o, u + 0.012]), ...fringe];
    let place = ([o, u]) => this.at(o, u, still);
    return { line: line.map(place), spray: spray.map(place), fringe: fringe.map(place) };
  }

  // the top, leaning over the way a cedar's leader does
  leader(still = false) {
    return [[0, 0.9], [0.008, 0.96], [0.03, 1], [0.055, 0.975], [0.065, 0.955]].map(([o, u]) => this.at(o, u, still));
  }

  // The watercolour for the trunk and each spray of foliage, painted once, the way they are with no wind.
  // In show() each moves with its branch, and runs a little past the lines.
  paint(light) {
    let seed = round(this.x);
    this.trunkPaint = washSprite(this.trunk(true), CEDAR_BARK, { strength: light * 0.75, spread: 3, layers: 16, seed });
    this.sprayPaint = this.tiers.map((tier, k) =>
      tier.sides.map((side, n) =>
        washSprite(this.branch(tier, side, true).spray, k % 2 ? this.light : this.green, {
          strength: light * (0.75 + (k % 3) * 0.08),
          spread: this.tall * 0.012,
          layers: 18,
          seed: seed + k * 2 + n + 1,
        }),
      ),
    );
  }

  show(light) {
    let t = this.tall;
    let thick = max(2, t * 0.008);

    // the trunk, all the way up behind the branches: paper first, so the lines behind don't show through
    noStroke();
    fill(...PAPER);
    let trunk = this.trunk();
    landscape.shape(trunk);
    showSprite(this.trunkPaint, this.bend(0.15), 0, "multiply");
    for (let [a, b] of [[0, 1], [1, 2], [2, 3], [7, 6], [6, 5], [5, 4]]) penLine(...trunk[a], ...trunk[b], thick, 3, a);
    penLine(...this.at(0, 0.32), ...this.at(0, 0.92), thick * 0.9, 3, 7);
    // the stringy bark
    stroke(...INK);
    strokeWeight(thick * 0.45);
    for (let out of [-0.03, -0.012, 0.008, 0.026]) roughLine(...this.at(out * 1.3, 0.01), ...this.at(out * 0.6, 0.3), 2, out * 99);

    // the branches from the top down, so the lower ones are in front
    for (let k = this.tiers.length - 1; k >= 0; k--) {
      let tier = this.tiers[k];
      tier.sides.forEach((side, n) => {
        let { line: stem, spray, fringe } = this.branch(tier, side);
        let flutter = calm ? 0 : sin(frameCount * 0.05 + k * 1.3 + n) * wind(this.x) * 1.4;
        noStroke();
        fill(...PAPER);
        landscape.shape(spray.map(([x, y]) => [x + flutter, y]));
        showSprite(this.sprayPaint[k][n], this.bend(tier.up) + flutter, 0, "multiply");
        // the branch, then the scalloped edge of the hanging foliage, and a few short strokes inside it
        stroke(...INK);
        strokeWeight(thick * 0.9);
        noFill();
        beginShape();
        for (let [x, y] of stem) vertex(x + flutter, y);
        endShape();
        strokeWeight(thick * 0.6);
        beginShape();
        for (let [x, y] of fringe) vertex(x + flutter, y);
        endShape();
        for (let i = 1; i < fringe.length - 1; i += 2) {
          let [x, y] = fringe[i];
          line(x + flutter, y - t * 0.006, x + flutter + t * 0.004, y - t * 0.03);
        }
      });
    }

    // the leaning top
    stroke(...INK);
    strokeWeight(thick * 0.8);
    noFill();
    beginShape();
    for (let [x, y] of this.leader()) vertex(x, y);
    endShape();
  }
}

// A bigleaf maple, the big broadleaf tree of the B.C. coast: a short, thick trunk that splits into a few
// great limbs, and a wide, rounded crown made of clumps of leaves. Every one grows differently.
const MAPLE_LEAVES = [
  [96, 146, 72],
  [122, 164, 80],
  [150, 172, 78],
  [196, 176, 72], // the first leaves turning
];
const MAPLE_BARK = [124, 104, 88];

class Maple extends Woody {
  constructor(x, y, tall, turn) {
    super(x, y, tall, turn);
    this.kind = "maple";
    let many = floor(random(3, 6));
    let spread = random(0.24, 0.36);
    this.limbs = Array.from({ length: many }, (_, k) => {
      let across = many === 1 ? 0 : lerp(-spread, spread, k / (many - 1)) + random(-0.04, 0.04);
      return { from: random(0.3, 0.42), out: across, up: random(0.62, 0.84) - abs(across) * 0.35 };
    });
    let clump = (out, up, r) => ({ out, up, r, bumps: Array.from({ length: 12 }, () => random(0.8, 1.12)), tint: floor(random(MAPLE_LEAVES.length - (random() < 0.7 ? 1 : 0))) });
    this.clumps = [];
    for (let limb of this.limbs) {
      let n = floor(random(2, 4));
      for (let k = 0; k < n; k++) this.clumps.push(clump(limb.out + random(-0.09, 0.09), limb.up + random(-0.05, 0.11), random(0.1, 0.16)));
    }
    this.clumps.push(clump(random(-0.05, 0.05), random(0.88, 0.96), random(0.12, 0.16)));
    this.clumps.sort((a, b) => b.up - a.up); // the top first, so the lower clumps are in front
  }

  contains(px, py) {
    if (abs(px - this.x) < this.tall * 0.06 && py < this.y && py > this.y - this.tall * 0.4) return true;
    return this.clumps.some((c) => {
      let [cx, cy] = this.at(c.out, c.up, true);
      return dist(px, py, cx, cy) < c.r * this.tall * 1.05;
    });
  }

  trunk(still = false) {
    return [[-0.075, 0], [-0.045, 0.04], [-0.034, 0.2], [-0.03, 0.38], [0.03, 0.38], [0.036, 0.2], [0.048, 0.04], [0.08, 0]].map(([out, up]) => this.at(out, up, still));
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

  paint(light) {
    let seed = round(this.x);
    this.trunkPaint = washSprite(this.trunk(true), MAPLE_BARK, { strength: light * 0.7, spread: 3, layers: 16, seed });
    this.clumpPaint = this.clumps.map((c, k) =>
      washSprite(this.clumpOutline(c, true), MAPLE_LEAVES[c.tint], { strength: light * 0.8, spread: this.tall * 0.014, layers: 18, blooms: 1, seed: seed + k + 1 }),
    );
  }

  show(light) {
    let t = this.tall;
    let thick = max(2, t * 0.009);

    noStroke();
    fill(...PAPER);
    let trunk = this.trunk();
    landscape.shape(trunk);
    showSprite(this.trunkPaint, this.bend(0.15), 0, "multiply");
    for (let [a, b] of [[0, 1], [1, 2], [2, 3], [7, 6], [6, 5], [5, 4]]) penLine(...trunk[a], ...trunk[b], thick, 3, a);
    stroke(...INK);
    strokeWeight(thick * 0.4);
    for (let out of [-0.02, 0.0, 0.02]) roughLine(...this.at(out * 1.4, 0.02), ...this.at(out, 0.34), 2, out * 77 + 3);

    // the great limbs, under the leaves
    for (let [k, limb] of this.limbs.entries()) {
      penLine(...this.at(0, limb.from), ...this.at(limb.out, limb.up), thick * 1.1, 3, k + 11);
      penLine(...this.at(limb.out * 0.6, lerp(limb.from, limb.up, 0.6)), ...this.at(limb.out * 1.3, limb.up + 0.07), thick * 0.6, 3, k + 21);
    }

    // the clumps of leaves, each moving a little on its own
    for (let [k, c] of this.clumps.entries()) {
      let flutter = calm ? 0 : sin(frameCount * 0.045 + k * 1.7) * wind(this.x) * 1.6;
      let outline = this.clumpOutline(c).map(([x, y]) => [x + flutter, y]);
      noStroke();
      fill(...PAPER);
      landscape.shape(outline);
      showSprite(this.clumpPaint[k], this.bend(c.up) + flutter, 0, "multiply");
      stroke(...INK);
      strokeWeight(thick * 0.6);
      noFill();
      // the line goes most of the way round, the way a quick pen does
      beginShape();
      for (let i = 0; i < outline.length * 0.88; i++) vertex(...outline[i]);
      endShape();
      // a few leaves inside: small open v's
      strokeWeight(thick * 0.4);
      let [cx, cy] = this.at(c.out, c.up);
      for (let n = 0; n < 3; n++) {
        let lx = cx + flutter + (n - 1) * c.r * t * 0.45;
        let ly = cy + ((n % 2) - 0.3) * c.r * t * 0.35;
        line(lx - 4, ly - 3, lx, ly + 1);
        line(lx, ly + 1, lx + 4, ly - 3);
      }
    }
  }
}

function lerp3(a, b, t) {
  return a.map((part, i) => lerp(part, b[i], t));
}
