// The trees close by, and the wind that moves them, the grass and the loose leaves.

// How hard the wind blows at x: about -0.6 to 1.4. Gusts come from the left and travel across.
function wind(x) {
  if (calm) return 0.2;
  return sin(frameCount * 0.02 - x * 0.004) * 0.35 + (noise(frameCount * 0.007 - x * 0.0012 + 50) - 0.3) * 1.5;
}

// Where the leaves are: [how far out, how high, how big]. 1 is the height of the tree.
const CLUMPS = [[-0.2, 0.6, 0.13], [0.2, 0.64, 0.13], [-0.14, 0.78, 0.15], [0.13, 0.82, 0.15], [0, 0.94, 0.13], [0, 0.7, 0.16]];

class Tree {
  // x and y: the foot of the trunk. c: the colour of its leaves. turn: -1 mirrors it.
  constructor(x, y, tall, c, turn) {
    Object.assign(this, { x, y, tall, c, turn });
    this.leaves = Array.from({ length: 5 }, (_, i) => ({ start: i * 210 + (turn > 0 ? 0 : 100), out: random(-0.2, 0.2), up: random(0.55, 0.9) }));
  }

  // a place on the tree, bent by the wind: the top moves most
  at(out, up) {
    let bend = wind(this.x + out * this.tall) * this.tall * 0.05 * up * up;
    return [this.x + out * this.tall * this.turn + bend, this.y - up * this.tall + abs(bend) * 0.12];
  }

  show(light) {
    let t = this.tall;
    // the trunk and branches: paper first, so the lines behind don't show through
    noStroke();
    fill(...PAPER);
    let trunk = [this.at(-0.05, 0), this.at(-0.022, 0.3), this.at(-0.016, 0.62), this.at(0.016, 0.62), this.at(0.026, 0.3), this.at(0.055, 0)];
    landscape.shape(trunk);
    fill(150, 104, 74, light * 170);
    landscape.shape(trunk);
    let thick = max(2, t * 0.011);
    for (let [a, b] of [[0, 1], [1, 2], [5, 4], [4, 3]]) penLine(...trunk[a], ...trunk[b], thick, 3, a);
    for (let [out, up, from] of [[-0.18, 0.6, 0.36], [0.18, 0.62, 0.42]]) penLine(...this.at(0, from), ...this.at(out, up), thick * 1.2, 4, up);
    for (let [out, up] of [[0.004, 0.14], [-0.008, 0.25], [0.01, 0.33]]) penLine(...this.at(out, up), ...this.at(out + 0.006, up + 0.05), thick * 0.5, 2, up);

    // the leaves: each clump is a bumpy loop that shivers a little
    CLUMPS.forEach(([out, up, size], i) => {
      let [x, y] = this.at(out, up);
      let flutter = calm ? 0 : sin(frameCount * 0.06 + i * 1.7) * wind(this.x) * 1.6;
      let edge = Array.from({ length: 34 }, (_, n) => {
        let a = (n / 34) * TWO_PI;
        let r = size * t * (0.86 + abs(sin(a * 4.5 + i)) * 0.2 + noise(i * 5, n * 0.5, t) * 0.12);
        return [x + cos(a) * r * 1.12 + flutter, y + sin(a) * r * 0.92];
      });
      noStroke();
      fill(...PAPER);
      landscape.shape(edge);
      fill(...this.c, light * (105 + (i % 3) * 28));
      landscape.shape(edge);
      stroke(...INK);
      strokeWeight(thick * 0.9);
      noFill();
      beginShape();
      for (let n = 2; n < 33; n++) vertex(...edge[(n + i * 5) % 34]); // the loop doesn't quite close
      endShape();
      strokeWeight(thick * 0.6);
      for (let [dx, dy] of [[-0.35, 0.1], [0.2, -0.25], [0.3, 0.35]]) {
        let [lx, ly] = [x + dx * size * t + flutter, y + dy * size * t];
        line(lx, ly, lx + t * 0.012, ly + t * 0.014);
        line(lx + t * 0.012, ly + t * 0.014, lx + t * 0.026, ly + t * 0.004);
      }
    });

    if (!calm) this.showLoose(light);
  }

  // leaves that come off and drift down to the grass
  showLoose(light) {
    strokeWeight(1.4);
    stroke(...INK);
    for (let leaf of this.leaves) {
      let age = ((frameCount + leaf.start) % 1050) / 620;
      if (age > 1) continue;
      let x = this.x + leaf.out * this.tall * this.turn + age * this.tall * 0.6 + sin(age * 16) * 11;
      let y = this.y - leaf.up * this.tall * (1 - age);
      push();
      translate(x, y);
      rotate(sin(age * 16 + 1) * 1.1);
      fill(...(light > 0 ? lerp3(PAPER, this.c, light) : PAPER));
      ellipse(0, 0, 9, 4.6);
      pop();
    }
  }
}

function lerp3(a, b, t) {
  return a.map((part, i) => lerp(part, b[i], t));
}
