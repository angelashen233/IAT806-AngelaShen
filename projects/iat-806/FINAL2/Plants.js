// The small plants of the meadow: what grows at the foot of the trees, along the water, and out in the
// grass. All of them grow wild in British Columbia, and which ones you find depends on the kind of place
// (FORESTS in Tree.js: the wet coast, the drier south coast, the Rockies, the Interior).
//
//   by the trunks: sword ferns, cushions of moss, western trillium, bunchberry
//   by the water:  skunk cabbage, sedges, cattails, horsetails
//   in the grass:  Columbia (tiger) lilies, chocolate lilies, avalanche lilies, common camas, tall grasses
//
// Each is drawn in ink with a little colour, like the trees: pale before anyone has answered, and fuller
// as the colour comes into the view. Each is grown once, from the view's seed, and leans in the wind.

const PLANTS = {
  "sword fern": "Polystichum munitum",
  "step moss": "Hylocomium splendens",
  "western trillium": "Trillium ovatum",
  bunchberry: "Cornus canadensis",
  "skunk cabbage": "Lysichiton americanus",
  sedge: "Carex",
  cattail: "Typha latifolia",
  horsetail: "Equisetum",
  "Columbia lily": "Lilium columbianum",
  "chocolate lily": "Fritillaria affinis",
  "avalanche lily": "Erythronium grandiflorum",
  "common camas": "Camassia quamash",
  "tall grass": "bunchgrass",
  "fallen log": "a nurse log",
};

// what clicking one tells you
const PLANT_FACTS = {
  "sword fern": "Each leaflet has a little thumb at its base, like the hilt of a sword. It stays green all winter.",
  "step moss": "It grows one new step each year, so you can count its age, like a tree's rings.",
  "western trillium": "It opens white in early spring and turns pink as it ages.",
  bunchberry: "A tiny dogwood. Its flowers spring open in less than a millisecond and fling their pollen into the air.",
  "skunk cabbage": "One of the first things to bloom in the wet spring woods. Its musky smell calls in beetles.",
  sedge: "Sedges have edges: their stems are three-sided, unlike a grass's round ones.",
  cattail: "Red-winged blackbirds nest in them, and their fluff once stuffed pillows.",
  horsetail: "Its family is older than the dinosaurs.",
  "Columbia lily": "Orange, spotted, and nodding. Its bulbs were a food for many First Nations in B.C.",
  "chocolate lily": "Its bells are checkered brown and green. It grows in the meadows under Garry oaks.",
  "avalanche lily": "It blooms right at the edge of the melting snow, high in the mountains.",
  "common camas": "Its blue meadows were tended and harvested for their bulbs by Coast Salish peoples for thousands of years.",
  "tall grass": "Bunchgrass grows in tufts, and its deep roots hold the dry hillsides together.",
  "fallen log": "When a big tree falls in a B.C. forest it rots for centuries, and moss, ferns and young trees grow along it. Many of the coast's hemlocks started life on one.",
};

// where each grows, and how often, in each kind of place
const PLANT_MIX = {
  trunk: {
    coast: { "sword fern": 5, "step moss": 4, "western trillium": 2, bunchberry: 1 },
    "dry coast": { "sword fern": 3, "step moss": 2, "western trillium": 2, bunchberry: 1 },
    rockies: { "step moss": 3, bunchberry: 3, "sword fern": 1 },
    interior: { "step moss": 2, bunchberry: 2, "sword fern": 1 },
  },
  water: {
    coast: { "skunk cabbage": 3, sedge: 3, cattail: 2, horsetail: 2 },
    "dry coast": { cattail: 3, sedge: 3, horsetail: 1 },
    rockies: { sedge: 3, horsetail: 2, cattail: 1 },
    interior: { cattail: 3, sedge: 3, horsetail: 1 },
  },
  meadow: {
    coast: { "Columbia lily": 3, "tall grass": 4, "chocolate lily": 1 },
    "dry coast": { "common camas": 3, "chocolate lily": 3, "tall grass": 3, "Columbia lily": 1 },
    rockies: { "avalanche lily": 3, "Columbia lily": 2, "tall grass": 4 },
    interior: { "tall grass": 5, "Columbia lily": 2, "avalanche lily": 1 },
  },
};

function pickPlant(where, forest) {
  let mix = Object.entries(PLANT_MIX[where][forest] || PLANT_MIX[where].coast);
  let pick = random(mix.reduce((sum, [, often]) => sum + often, 0));
  for (let [name, often] of mix) if ((pick -= often) <= 0) return name;
  return mix[0][0];
}

// a colour between the paper and the real one: how much depends on how much colour the view has
function plantTint(c, light) {
  let k = 0.3 + 0.7 * light;
  return c.map((part, i) => lerp(PAPER[i], part, k));
}

// a gently curving line from (x, y), long, at an angle from straight up, bending over as it goes
function bendLine(x, y, long, angle, bend = 0, steps = 6) {
  let points = [];
  for (let i = 0; i <= steps; i++) {
    let t = i / steps;
    let a = angle + bend * t;
    points.push([x + sin(a) * long * t, y - cos(a) * long * t]);
  }
  return points;
}

// a blade of grass or a long leaf: wide at the bottom, narrowing to a point, bending as it goes
function blade(x, y, long, angle, bend, wide) {
  let spine = bendLine(x, y, long, angle, bend, 6);
  let side = (sign) =>
    spine.map(([px, py], i) => {
      let [nx, ny] = spine[min(i + 1, spine.length - 1)];
      let [qx, qy] = spine[max(i - 1, 0)];
      let [dx, dy] = [nx - qx, ny - qy];
      let d = Math.hypot(dx, dy) || 1;
      let w = wide * (1 - i / (spine.length - 1)) * sign;
      return [px - (dy / d) * w, py + (dx / d) * w];
    });
  beginShape();
  for (let p of side(1)) vertex(...p);
  for (let p of side(-1).reverse()) vertex(...p);
  endShape(CLOSE);
  shadeHalf([...spine, ...side(-1).reverse()]);
}

// The shaded half of a leaf, a petal or a blade: a cool, see-through glaze down one side of its midrib, so
// it looks folded and lit from one side, not cut out of paper.
function shadeHalf(points) {
  push();
  noStroke();
  fill(18, 44, 28, 52);
  beginShape();
  for (let p of points) vertex(...p);
  endShape(CLOSE);
  pop();
}

// the pen round a plant: dark green once there's colour, softer than the ink; black ink before
function plantEdge(light) {
  return [lerp(INK[0], 34, light), lerp(INK[1], 60, light), lerp(INK[2], 36, light), 255 - 70 * light];
}

// a soft shadow on the ground under something, so it sits in the meadow: darkest right under it
function groundShadow(x, y, wide, deep, light) {
  let pen = drawingContext;
  pen.save();
  pen.translate(x, y);
  pen.scale(1, deep / wide);
  let g = pen.createRadialGradient(0, 0, 0, 0, 0, wide * 0.55);
  let a = (0.14 + 0.24 * light).toFixed(3);
  g.addColorStop(0, `rgba(40,60,36,${a})`);
  g.addColorStop(0.55, `rgba(50,72,44,${(a * 0.55).toFixed(3)})`);
  g.addColorStop(1, "rgba(60,80,50,0)");
  pen.fillStyle = g;
  pen.beginPath();
  pen.arc(0, 0, wide * 0.55, 0, Math.PI * 2);
  pen.fill();
  pen.restore();
}

function polyline(points) {
  beginShape();
  for (let p of points) vertex(...p);
  endShape();
}

// a leaf: a pointed oval from its base, along an angle
function leafShape(x, y, long, wide, angle) {
  let [ux, uy] = [sin(angle), -cos(angle)];
  let [vx, vy] = [-uy, ux];
  let half = [];
  beginShape();
  for (let i = 0; i <= 10; i++) {
    let t = i / 10;
    let w = sin(t * PI) * wide * (1 - t * 0.3);
    vertex(x + ux * long * t + vx * w, y + uy * long * t + vy * w);
  }
  for (let i = 10; i >= 0; i--) {
    let t = i / 10;
    let w = sin(t * PI) * wide * (1 - t * 0.3);
    vertex(x + ux * long * t - vx * w, y + uy * long * t - vy * w);
    half.push([x + ux * long * t - vx * w, y + uy * long * t - vy * w]);
  }
  endShape(CLOSE);
  // the shaded half, from the tip back down the midrib
  for (let i = 0; i <= 10; i++) half.push([x + ux * long * (i / 10), y + uy * long * (i / 10)]);
  shadeHalf(half);
}

class Plant {
  constructor(name, x, y, size) {
    this.name = name;
    this.x = x;
    this.y = y;
    this.s = size;
    this.turn = random() < 0.5 ? 1 : -1;
    this.r = Array.from({ length: 24 }, () => random()); // its own small differences
    // how tall and how wide it is, for knowing when it's out of sight
    let tall = { cattail: 95, "Columbia lily": 75, "common camas": 55, "tall grass": 50, horsetail: 45, "skunk cabbage": 45, "sword fern": 42, sedge: 34, "chocolate lily": 42, "avalanche lily": 34, "western trillium": 26, bunchberry: 12, "step moss": 10, "fallen log": 24 }[name];
    this.tall = tall * size;
    this.half = (name === "fallen log" ? 95 : max(30, tall * 0.7)) * size;
  }

  title() {
    return (/^[aeiou]/i.test(this.name) ? "An " : "A ") + this.name + " (" + PLANTS[this.name] + ")";
  }

  // what you learn when you click it
  note() {
    return this.title() + ". " + PLANT_FACTS[this.name];
  }

  contains(px, py) {
    return abs(px - this.x) < this.half * 0.75 && py < this.y + 6 && py > this.y - this.tall - 6;
  }

  // clicked: it springs back and forth, less each time
  shake() {
    this.shook = frameCount;
  }

  // how far it leans right now: with the wind, and springing back and forth when it's been clicked
  lean() {
    let age = frameCount - (this.shook ?? -1e6);
    let spring = calm || age > 90 ? 0 : sin(age * 0.5) * exp(-age / 22) * 0.3;
    return this.name === "fallen log" ? spring * 0.08 : (calm ? 0 : sin(frameCount * 0.03 + this.x * 0.03) * wind(this.x) * 0.06) + spring;
  }

  // (drawn once, with no wind, into its stamp: Landscape.js, makeStamp, which leans it as it's shown)
  show(light) {
    let r = this.r;
    groundShadow(this.x, this.y + 1, this.half * 1.2, 7 * this.s, light);
    push();
    translate(this.x, this.y);
    rotate(this.lean());
    scale(this.s * this.turn, this.s);
    strokeCap(ROUND);
    strokeJoin(ROUND);
    let edge = plantEdge(light);
    let ink = (w) => {
      stroke(...edge);
      strokeWeight(w * (1 - 0.2 * light));
    };
    let green = plantTint([78 + r[0] * 30, 126 + r[1] * 26, 70], light);
    let pale = plantTint([140, 156, 86], light);

    switch (this.name) {
      case "fallen log": {
        // a nurse log: an old trunk lying in the grass, its bark furrowed, the cut end showing its rings,
        // moss along its back, and ferns and a little hemlock growing out of it
        let top = [];
        for (let i = 0; i <= 12; i++) {
          let x = lerp(-90, 84, i / 12);
          top.push([x, -20 + (i / 12) * 4 + sin(i * 1.7 + r[5] * 6) * 1.2]);
        }
        fill(...plantTint([128, 98, 74], light));
        ink(1.6);
        beginShape();
        for (let p of top) vertex(...p);
        vertex(86, 0);
        vertex(-90, 0);
        endShape(CLOSE);
        shadeHalf([[-90, -8], [86, -6], [86, 0], [-90, 0]]); // its underside, in shade
        ink(0.9);
        for (let k = 0; k < 4; k++) {
          let y = -16 + k * 4;
          line(-80 + r[k] * 20, y, 40 + r[k + 4] * 30, y + 1); // furrows along the bark
        }
        // the cut end: pale wood and its rings
        fill(...plantTint([220, 190, 142], light));
        ink(1.4);
        ellipse(86, -8, 12, 17);
        noFill();
        ink(0.7);
        ellipse(86, -8, 7, 10);
        ellipse(86, -8, 3, 4);
        // a broken branch
        ink(2);
        line(-34, -18, -44, -30);
        // moss along its back
        fill(...plantTint([104, 150, 56], light));
        ink(1);
        for (let k = 0; k < 7; k++) {
          let [x, y] = top[1 + k];
          ellipse(x + 3, y + 1, 18 + r[k] * 8, 7 + r[k + 7] * 3);
        }
        // a sword fern and a young hemlock growing out of it
        stroke(...green);
        strokeWeight(1.8);
        for (let i = 0; i < 5; i++) {
          let frond = bendLine(-58, -20, 18 + r[i] * 6, lerp(-1, 1, i / 4) * 0.7, lerp(-1, 1, i / 4) * 0.8, 6);
          for (let k = 1; k < frond.length - 1; k++) {
            let [x, y] = frond[k];
            line(x, y, x - 3, y - 1);
            line(x, y, x + 3, y - 1);
          }
          ink(0.9);
          noFill();
          polyline(frond);
          stroke(...green);
          strokeWeight(1.8);
        }
        fill(...plantTint([60, 108, 80], light));
        ink(1);
        for (let k = 0; k < 4; k++) triangle(14 - (5 - k) * 2.4, -20 - k * 6, 14 + (5 - k) * 2.4, -20 - k * 6, 14, -30 - k * 6);
        break;
      }
      case "sword fern": {
        // arching fronds, each with a row of little leaflets down both sides
        let many = 7 + floor(r[2] * 3);
        for (let i = 0; i < many; i++) {
          let a = lerp(-1.25, 1.25, i / (many - 1)) + (r[i % 24] - 0.5) * 0.2;
          let frond = bendLine(0, 0, 36 + r[(i + 5) % 24] * 12, a * 0.7, a * 0.9, 8);
          stroke(...green);
          strokeWeight(2.6);
          for (let k = 1; k < frond.length - 1; k++) {
            let [x, y] = frond[k];
            let [nx, ny] = frond[k + 1];
            let [dx, dy] = [nx - x, ny - y];
            let len = 6 * (1 - k / frond.length);
            line(x, y, x - dy * len * 0.18, y + dx * len * 0.18);
            line(x, y, x + dy * len * 0.18, y - dx * len * 0.18);
          }
          ink(1.2);
          noFill();
          polyline(frond);
        }
        break;
      }
      case "step moss": {
        // a soft cushion, with the stipple of its little stems
        fill(...plantTint([112, 150, 58], light));
        ink(1.2);
        beginShape();
        for (let i = 0; i <= 14; i++) {
          let a = PI + (i / 14) * PI;
          let bump = 1 + sin(i * 2.3 + r[3] * 6) * 0.12;
          vertex(cos(a) * 16 * bump, sin(a) * 8 * bump);
        }
        endShape(CLOSE);
        stroke(...edge);
        strokeWeight(1.6);
        for (let i = 0; i < 9; i++) point((r[i] - 0.5) * 24, -r[(i + 9) % 24] * 6 - 1);
        break;
      }
      case "western trillium": {
        // three broad leaves, and three white petals over them
        ink(1.4);
        line(0, 0, 0, -16);
        fill(...green);
        for (let k = 0; k < 3; k++) leafShape(0, -16, 13, 5, -1.9 + k * 1.9 + 0.1);
        fill(...plantTint([252, 246, 246], light));
        for (let k = 0; k < 3; k++) leafShape(0, -19, 9, 3.4, -1.05 + k * 1.05);
        fill(...plantTint([236, 220, 120], light));
        circle(0, -19, 3);
        break;
      }
      case "bunchberry": {
        // a little rosette of leaves, with a white four-bract flower in the middle
        fill(...green);
        ink(1.1);
        for (let k = 0; k < 6; k++) leafShape(0, -2, 9, 3.5, (k / 6) * TWO_PI * 0.5 - 1.3);
        fill(...plantTint([252, 250, 244], light));
        for (let k = 0; k < 4; k++) leafShape(0, -5, 5, 2.4, (k / 4) * TWO_PI);
        fill(...plantTint([120, 140, 70], light));
        circle(0, -5, 2);
        break;
      }
      case "skunk cabbage": {
        // big paddle leaves round a yellow hood
        fill(...green);
        ink(1.4);
        for (let k = 0; k < 4; k++) leafShape(0, 0, 36 + r[k] * 10, 9, -0.75 + k * 0.5);
        fill(...plantTint([246, 204, 56], light));
        beginShape();
        for (let [x, y] of [[-5, 0], [-7, -12], [-5, -24], [0, -30], [5, -22], [6, -10], [4, 0]]) vertex(x, y);
        endShape(CLOSE);
        fill(...plantTint([196, 170, 60], light));
        ellipse(0, -12, 3.5, 12);
        break;
      }
      case "sedge": {
        // a fountain of narrow blades, the inner ones darker
        ink(0.8);
        for (let k = 0; k < 14; k++) {
          let middle = 1 - abs(k / 13 - 0.5) * 2;
          fill(...plantTint([126 - middle * 30, 146 - middle * 16, 78], light));
          blade((k - 6.5) * 0.6, 0, 24 + r[k] * 14 + middle * 8, (k / 13 - 0.5) * 1.3, (k / 13 - 0.5) * 1.2, 1.8);
        }
        break;
      }
      case "cattail": {
        // tall flat blades, and a brown head on a stalk, with its spike above
        ink(1);
        for (let k = 0; k < 6; k++) {
          fill(...plantTint([82 + k * 8, 128 + k * 4, 72], light));
          blade(-4 + k * 1.6, 0, 66 + r[k] * 28, (k / 5 - 0.5) * 0.45, (k / 5 - 0.5) * (r[k + 8] < 0.3 ? 1.4 : 0.5), 3);
        }
        let heads = r[6] < 0.5 ? 1 : 2;
        for (let k = 0; k < heads; k++) {
          let x = k ? 6 : -1;
          let top = -(80 + r[7 + k] * 14);
          ink(1.4);
          line(x, 0, x, top);
          fill(...plantTint([122, 78, 46], light));
          rect(x - 3, top + 6, 6, 16, 3);
          line(x, top + 6, x, top - 4);
        }
        break;
      }
      case "horsetail": {
        // jointed stems, each joint with a whorl of fine green lines
        noFill();
        for (let k = 0; k < 4; k++) {
          let x = (k - 1.5) * 5;
          let tall = 30 + r[k] * 16;
          ink(1.4);
          line(x, 0, x, -tall);
          stroke(...green);
          strokeWeight(1.3);
          for (let y = -6; y > -tall + 4; y -= 5) {
            line(x, y, x - 6, y + 4);
            line(x, y, x + 6, y + 4);
          }
          ink(1);
          for (let y = -6; y > -tall + 4; y -= 10) line(x - 1.5, y, x + 1.5, y);
        }
        break;
      }
      case "Columbia lily":
      case "avalanche lily":
      case "chocolate lily": {
        // a stem with narrow leaves, and nodding flowers whose petals curl back
        let tall = { "Columbia lily": 66, "avalanche lily": 28, "chocolate lily": 36 }[this.name] + r[3] * 10;
        let colour = { "Columbia lily": [236, 124, 42], "avalanche lily": [246, 206, 58], "chocolate lily": [104, 62, 72] }[this.name];
        ink(1.4);
        noFill();
        let stem = bendLine(0, 0, tall, 0.04, 0.12, 6);
        polyline(stem);
        fill(...green);
        for (let k = 0; k < 3; k++) {
          let [x, y] = stem[1 + k];
          leafShape(x, y, 12, 2.4, k % 2 ? 1.1 : -1.1);
        }
        let [tx, ty] = stem[stem.length - 1];
        let flowers = this.name === "Columbia lily" ? 2 + floor(r[4] * 2) : 1;
        for (let k = 0; k < flowers; k++) {
          let side = k === 0 ? 0 : k % 2 ? -1 : 1;
          let [fx, fy] = [tx + side * 9, ty + (k ? 6 : 0)];
          ink(1.2);
          noFill();
          polyline([[tx, ty], [fx + side * 2, fy - 4], [fx, fy + 2]]); // the stalk, bent over
          fill(...plantTint(colour, light));
          if (this.name === "chocolate lily") {
            // a bell, hanging, checkered
            beginShape();
            for (let [x, y] of [[-4, 2], [-6, 9], [-5, 15], [0, 13], [5, 15], [6, 9], [4, 2]]) vertex(fx + x, fy + y);
            endShape(CLOSE);
            stroke(...plantTint([190, 186, 96], light));
            strokeWeight(1.4);
            for (let [x, y] of [[-2, 7], [2, 9], [-3, 12], [3, 12]]) point(fx + x, fy + y);
          } else {
            // six petals, hanging down from the stalk and curling back up
            for (let p = 0; p < 6; p++) {
              let a = lerp(-1.2, 1.2, p / 5);
              leafShape(fx, fy + 2, 11, 2.6, PI + a);
            }
            if (this.name === "Columbia lily") {
              stroke(...edge);
              strokeWeight(1.5);
              for (let p = 0; p < 4; p++) point(fx - 4 + p * 2.6, fy + 6 + (p % 2) * 2);
            }
            ink(1);
            for (let p = -1; p <= 1; p++) line(fx, fy + 2, fx + p * 2, fy + 12); // the stamens
          }
        }
        break;
      }
      case "common camas": {
        // grassy leaves, and a stalk of blue-violet stars, opening from the bottom up
        fill(...green);
        ink(0.9);
        for (let k = 0; k < 4; k++) blade(0, 0, 26 + r[k] * 8, (k / 3 - 0.5) * 0.9, (k / 3 - 0.5) * 0.7, 2.2);
        ink(1.3);
        line(0, 0, 0, -52);
        fill(...plantTint([118, 112, 206], light));
        strokeWeight(0.9);
        for (let k = 0; k < 6; k++) {
          let y = -30 - k * 4.4;
          let x = k % 2 ? 4 : -4;
          let size = 4.6 - k * 0.45;
          beginShape();
          for (let i = 0; i < 12; i++) {
            let a = (i / 12) * TWO_PI;
            let rr = i % 2 ? size * 0.4 : size;
            vertex(x + cos(a) * rr, y + sin(a) * rr);
          }
          endShape(CLOSE);
        }
        break;
      }
      default: {
        // tall grass: a clump of blades, and seed heads on long stems
        ink(0.8);
        for (let k = 0; k < 11; k++) {
          fill(...plantTint(k % 3 ? [150, 162, 92] : [176, 170, 104], light)); // some blades already drying
          blade((k - 5) * 0.8, 0, 26 + r[k] * 18, (k / 10 - 0.5) * 1.2, (k / 10 - 0.5) * 1.1, 1.7);
        }
        ink(1);
        for (let k = 0; k < 3; k++) {
          let stem = bendLine(0, 0, 44 + r[10 + k] * 10, (k - 1) * 0.18, (k - 1) * 0.3, 5);
          polyline(stem);
          let [x, y] = stem[stem.length - 1];
          fill(...plantTint([212, 190, 126], light));
          ellipse(x, y + 3, 4, 10);
          noFill();
        }
      }
    }
    pop();
  }
}

// Grows the plants for a view: round the foot of the trees, along the water's edge, and out in the grass,
// all the way round. Not where the person lies.
function growPlants(trees, forest, reach) {
  let plants = [];
  let size = constrain(height / 640, 0.75, 1.35);
  let clear = (x) => abs(x - sitter.x()) > 190 * sitter.size();
  for (let tree of trees) {
    if (tree.sp.bush) continue;
    let many = floor(random(1, 3));
    for (let k = 0; k < many; k++) {
      let x = tree.x + random([-1, 1]) * tree.tall * random(0.03, 0.14);
      if (clear(x)) plants.push(new Plant(pickPlant("trunk", forest), x, tree.y + random(2, 10), size * random(0.8, 1.15)));
    }
  }
  for (let x = -reach; x < width + reach; x += random(90, 200)) {
    if (clear(x)) plants.push(new Plant(pickPlant("water", forest), x, height * random(0.668, 0.7), size * random(0.7, 0.95)));
  }
  // fallen logs, mossy, here and there along the edge of the trees, all the way round
  for (let x = -reach + random(200); x < width + reach; x += random(380, 760)) {
    let y = height * random(0.8, 0.9);
    if (abs(x - sitter.x()) > 300 * sitter.size() && abs(x - width / 2) > 160) plants.push(new Plant("fallen log", x, y, size * random(0.85, 1.2)));
  }
  for (let x = -reach; x < width + reach; x += random(110, 240)) {
    if (clear(x)) plants.push(new Plant(pickPlant("meadow", forest), x, height * random(0.76, 0.95), size * random(0.85, 1.2)));
  }
  return plants;
}
