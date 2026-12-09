// One butterfly: what one person shared.
// A new one flies in from the words, lands on the person's shoulder, rests there a while,
// and then goes to live on a flower, where anyone can find it.
const WING_SIZE = 24; // the size the watercolour on the wings is painted at: as big as a butterfly gets

// Wing shapes: the outline of one upper and one lower wing, with the body at (0, 0).
const SHAPES = {
  swallowtail: { upper: [[0, -0.1], [0.45, -1.05], [1.3, -1.1], [1.05, -0.3], [0.3, 0.05]], lower: [[0.05, 0], [0.85, 0], [0.8, 0.6], [0.72, 1.5], [0.55, 1.45], [0.45, 0.75], [0.05, 0.5]] },
  round: { upper: [[0, -0.1], [0.55, -1.05], [1.4, -0.95], [1.15, -0.1], [0.2, 0.08]], lower: [[0.05, 0], [1, 0.05], [0.95, 0.75], [0.4, 0.95], [0.03, 0.45]] },
  small: { upper: [[0, 0], [0.15, -0.85], [0.8, -1.05], [1.15, -0.5], [0.75, 0.05]], lower: [[0.05, 0], [0.8, -0.02], [0.85, 0.6], [0.35, 0.75]] },
  long: { upper: [[0, -0.12], [0.75, -1], [1.5, -0.85], [1.4, -0.25], [0.2, 0.08]], lower: [[0.05, 0], [0.95, 0], [0.85, 0.6], [0.3, 0.7], [0.03, 0.4]] },
  scalloped: { upper: [[0, -0.1], [0.35, -1.1], [0.75, -0.95], [1.3, -1.05], [1.1, -0.55], [1.3, -0.15], [0.2, 0.05]], lower: [[0.05, 0], [1.05, 0.05], [0.85, 0.4], [1, 0.75], [0.45, 1], [0.03, 0.45]] },
  broad: { upper: [[0, -0.1], [0.4, -1], [1.25, -1.05], [1.3, -0.4], [0.9, 0], [0.2, 0.06]], lower: [[0.05, 0], [0.95, 0], [1.05, 0.55], [0.65, 0.95], [0.05, 0.5]] },
};

// The butterflies are eight that live in British Columbia, simplified: their real colours and the main
// marks on their wings, drawn in the same bold line as everything else.
// upper, lower: the colour of each wing. sand: the colour of the sand it pours, as [hue, saturation, brightness].
// Marks, in the wing's own size (1 is the length of a wing). "Round the edge" is t, from 0 to 1 round the outline;
// "in" is how far from the middle of the wing towards the edge, 0 to 1:
//   ["border", colour, width]                   a band along the edge, inside the line
//   ["stripes", colour, [t…], from, to, width]  lines from the edge towards the middle
//   ["spots", colour, [t…], in, size]
//   ["band", colour, [t, in], [t, in], width]   a band across the wing
//   ["tip", colour, t, size]                    a patch of colour at one place on the edge
const INK_RGB = [16, 16, 20];
const KINDS = [
  {
    name: "western tiger swallowtail", latin: "Papilio rutulus", shape: "swallowtail", upper: [250, 212, 72], lower: [250, 212, 72], sand: [48, 62, 96],
    marksUpper: [["stripes", INK_RGB, [0.3, 0.42, 0.54], 0.98, 0.3, 0.09], ["border", INK_RGB, 0.2]],
    marksLower: [["border", INK_RGB, 0.24], ["spots", [96, 136, 224], [0.42, 0.52], 0.78, 0.13], ["spots", [240, 140, 60], [0.62], 0.82, 0.13]],
  },
  {
    name: "pale swallowtail", latin: "Papilio eurymedon", shape: "swallowtail", upper: [244, 238, 214], lower: [244, 238, 214], sand: [45, 24, 96],
    marksUpper: [["stripes", INK_RGB, [0.28, 0.4, 0.52], 0.98, 0.25, 0.13], ["border", INK_RGB, 0.24]],
    marksLower: [["border", INK_RGB, 0.3], ["spots", [96, 136, 224], [0.45, 0.55], 0.75, 0.12]],
  },
  {
    name: "mourning cloak", latin: "Nymphalis antiopa", shape: "scalloped", upper: [104, 54, 58], lower: [104, 54, 58], sand: [352, 48, 52],
    marksUpper: [["border", [240, 216, 140], 0.2], ["spots", [110, 140, 232], [0.3, 0.4, 0.5, 0.6, 0.7, 0.8], 0.68, 0.08]],
    marksLower: [["border", [240, 216, 140], 0.2], ["spots", [110, 140, 232], [0.3, 0.45, 0.6, 0.75], 0.66, 0.08]],
  },
  {
    name: "Lorquin's admiral", latin: "Limenitis lorquini", shape: "round", upper: [50, 44, 46], lower: [50, 44, 46], sand: [18, 72, 92],
    marksUpper: [["tip", [236, 128, 52], 0.42, 0.62], ["band", [246, 244, 236], [0.15, 0.5], [0.62, 0.55], 0.2]],
    marksLower: [["band", [246, 244, 236], [0.05, 0.4], [0.5, 0.55], 0.22]],
  },
  {
    name: "painted lady", latin: "Vanessa cardui", shape: "broad", upper: [242, 150, 80], lower: [242, 150, 80], sand: [26, 64, 96],
    marksUpper: [["tip", INK_RGB, 0.4, 0.78], ["spots", [250, 250, 246], [0.36, 0.44], 0.86, 0.13], ["spots", INK_RGB, [0.62, 0.76], 0.45, 0.17]],
    marksLower: [["spots", INK_RGB, [0.35, 0.45, 0.55, 0.65], 0.8, 0.1]],
  },
  {
    name: "echo azure", latin: "Celastrina echo", shape: "small", upper: [150, 182, 240], lower: [172, 198, 244], sand: [218, 40, 95],
    marksUpper: [["border", INK_RGB, 0.08]],
    marksLower: [["border", INK_RGB, 0.07], ["spots", INK_RGB, [0.4, 0.55], 0.6, 0.06]],
  },
  {
    name: "Clodius parnassian", latin: "Parnassius clodius", shape: "long", upper: [246, 246, 240], lower: [246, 246, 240], sand: [0, 58, 90],
    marksUpper: [["spots", INK_RGB, [0.25, 0.45], 0.55, 0.17], ["border", [190, 196, 200], 0.1]],
    marksLower: [["spots", [222, 60, 60], [0.4, 0.62], 0.55, 0.2], ["spots", INK_RGB, [0.4, 0.62], 0.55, 0.07]],
  },
  {
    name: "Milbert's tortoiseshell", latin: "Aglais milberti", shape: "scalloped", upper: [76, 54, 46], lower: [76, 54, 46], sand: [32, 72, 94],
    marksUpper: [["border", [244, 162, 60], 0.34], ["border", INK_RGB, 0.08], ["spots", [244, 162, 60], [0.12, 0.2], 0.5, 0.13]],
    marksLower: [["border", [244, 162, 60], 0.34], ["border", INK_RGB, 0.08]],
  },
];

// Paints a wing's marks (see KINDS) on its picture, kept inside the wing. outline is at WING_SIZE.
function paintMarks(pen, outline, marks) {
  let n = outline.length;
  let middle = [0, 1].map((i) => outline.reduce((sum, point) => sum + point[i], 0) / n);
  // a place between the middle of the wing and a place round its edge
  let toward = (t, k) => [0, 1].map((i) => middle[i] + (outline[Math.floor(t * n) % n][i] - middle[i]) * k);
  let size = (part) => part * WING_SIZE;
  pen.save();
  trace(pen, outline);
  pen.clip();
  pen.globalAlpha = 0.92; // a little of the wash shows through, like paint
  pen.lineCap = pen.lineJoin = "round";
  for (let [kind, c, ...how] of marks) {
    pen.fillStyle = pen.strokeStyle = rgb(c);
    pen.beginPath();
    if (kind === "border") {
      pen.lineWidth = size(how[0]) * 2; // half of it is outside the wing, and clipped
      trace(pen, outline);
      pen.stroke();
    } else if (kind === "stripes") {
      let [where, from, to, wide] = how;
      pen.lineWidth = size(wide);
      for (let t of where) {
        pen.moveTo(...toward(t, from));
        pen.lineTo(...toward(t, to));
      }
      pen.stroke();
    } else if (kind === "spots") {
      let [where, out, r] = how;
      for (let t of where) {
        let [x, y] = toward(t, out);
        pen.moveTo(x + size(r) / 2, y);
        pen.arc(x, y, size(r) / 2, 0, Math.PI * 2);
      }
      pen.fill();
    } else if (kind === "band") {
      let [[t1, k1], [t2, k2], wide] = how;
      pen.lineWidth = size(wide);
      pen.moveTo(...toward(t1, k1));
      pen.lineTo(...toward(t2, k2));
      pen.stroke();
    } else if (kind === "tip") {
      let [t, r] = how;
      let [x, y] = toward(t, 1);
      pen.arc(x, y, size(r) / 2, 0, Math.PI * 2);
      pen.fill();
    }
  }
  pen.restore();
}

// a number from any text, always the same for the same text
function hashText(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

// The same kind, but never quite the same butterfly: its marks sit a little differently and are a
// little bigger or smaller, and now and then it has a spot the others don't.
function varyMarks(marks, rnd) {
  let near = (v, much) => v + (rnd() - 0.5) * 2 * much;
  let more = (v) => v * (0.8 + rnd() * 0.4);
  let varied = marks.map(([kind, c, ...how]) => {
    c = c === INK_RGB ? c : c.map((part) => constrain(Math.round(near(part, 14)), 0, 255));
    if (kind === "border") return [kind, c, more(how[0])];
    if (kind === "stripes") return [kind, c, how[0].map((t) => near(t, 0.03)), how[1], near(how[2], 0.06), more(how[3])];
    if (kind === "spots") return [kind, c, how[0].map((t) => near(t, 0.035)), near(how[1], 0.06), more(how[2])];
    if (kind === "band") return [kind, c, [near(how[0][0], 0.03), how[0][1]], [near(how[1][0], 0.03), how[1][1]], more(how[2])];
    if (kind === "tip") return [kind, c, near(how[0], 0.04), more(how[1])];
    return [kind, c, ...how];
  });
  let spots = varied.find(([kind]) => kind === "spots");
  if (spots && rnd() < 0.35) varied.push(["spots", spots[1], [rnd()], 0.45 + rnd() * 0.4, spots[4] * 0.7]);
  return varied;
}

// rounds off the corners of an outline, the way a quick pen would
function soften(points) {
  for (let n = 0; n < 2; n++) {
    points = points.flatMap(([x, y], i) => {
      let [a, b] = points[(i + 1) % points.length];
      return [[x * 0.78 + a * 0.22, y * 0.78 + b * 0.22], [x * 0.22 + a * 0.78, y * 0.22 + b * 0.78]];
    });
  }
  return points;
}

class Butterfly {
  // isNew = false for butterflies that were saved earlier: they start on their flower.
  constructor(entry, isNew) {
    this.entry = entry;
    this.isNew = isNew;
    this.kind = KINDS[(entry.spot || 0) % KINDS.length]; // each new one is a different B.C. butterfly from the last
    // ...and no two are ever quite the same, even of the same kind: everything below comes from its own id
    let rnd = makeRandom(hashText(String(entry.id)));
    let wide = 0.88 + rnd() * 0.26;
    let tall = 0.88 + rnd() * 0.26;
    let hind = 0.85 + rnd() * 0.3; // how big the lower wings are, beside the upper ones
    let rough = (points, k = 1) => soften(points.map(([x, y]) => [(x + (rnd() - 0.5) * 0.16) * wide * k, (y + (rnd() - 0.5) * 0.16) * tall * k]));
    this.upper = rough(SHAPES[this.kind.shape].upper);
    this.lower = rough(SHAPES[this.kind.shape].lower, hind);
    let tint = (c) => {
      let light = (rnd() - 0.5) * 24;
      return c.map((part) => constrain(Math.round(part + light + (rnd() - 0.5) * 18), 0, 255));
    };
    this.colours = { upper: tint(this.kind.upper), lower: tint(this.kind.lower) };
    this.marks = { upper: varyMarks(this.kind.marksUpper, rnd), lower: varyMarks(this.kind.marksLower, rnd) };
    // the more someone wrote, the bigger their butterfly: a word or two makes a small one, a few lines a
    // big one (up to about two and a half times as wide)
    let said = ((entry.inspires || "") + " " + (entry.life || "")).trim().length;
    this.grow = (0.9 + rnd() * 0.2) * (0.7 + 1.1 * Math.min(1, Math.sqrt(said / 320)));
    this.feelers = [0.85 + rnd() * 0.3, 0.2 + rnd() * 0.12];
    this.number = Number(entry.id.split("-")[1]) || 1; // always the same for this butterfly
    this.beat = this.number % 100;
    this.angle = ((this.number % 13) - 6) * 0.06;
    this.doing = isNew ? "arriving" : "home";
    this.rested = 0; // frames spent on the shoulder
    this.homeAt = -1e6; // the frame it settled on its flower, when its maple leaf falls (Research.js)
    this.sownAt = isNew ? frameCount : -1e6; // when its flower began to grow from what was written
    if (isNew) {
      this.x = width / 2; // it comes down from where the words were written
      this.y = 10;
    } else {
      let flower = this.flower();
      this.x = flower.x;
      this.y = flower.y;
    }
  }

  flower() {
    // not where the person lies
    let spots = landscape.flowers.filter(
      (spot) => abs(spot.x - sitter.x()) > (width < 500 ? 135 : 185) * sitter.size(),
    );
    // each has a flower of its own, spread over the meadow, until there are more butterflies than flowers
    let step = spots.length % 17 ? 17 : 19;
    return spots[((this.entry.spot || 0) * step) % spots.length] || { x: width / 2, y: height - 40 };
  }

  move() {
    let target = this.doing === "home" ? this.flower() : sitter.shoulder();
    let away = dist(this.x, this.y, target.x, target.y);

    if (calm) {
      this.x = target.x;
      this.y = target.y;
      away = 0;
    } else if (away > 2) {
      // it flutters more when it's further away, and steadies to land
      let speed = constrain(away * 0.028, 0.5, 3.4);
      let flutter = constrain(away / 70, 0, 1) * 2.6;
      this.x += ((target.x - this.x) / away) * speed + (noise(this.number, frameCount * 0.025) - 0.5) * 2 * flutter;
      this.y += ((target.y - this.y) / away) * speed + (noise(this.number + 90, frameCount * 0.025) - 0.5) * 2 * flutter;
    }
    this.flying = away > 6;

    if (this.doing === "arriving" && !this.flying) {
      this.doing = "resting";
      window.Music?.cue("land", this.kind.sand[0]); // its colour chooses the note
    }
    if (this.doing === "resting") {
      this.rested += 1;
      if (this.rested > 600) {
        this.doing = "home"; // about ten seconds
        this.homeAt = frameCount;
      }
    }
  }

  size() {
    let own = this.drawing() ? 1.35 : 1; // one carrying someone's own drawing is bigger, so it can be seen
    return (this.doing === "home" ? constrain(height / 32, 14, 21) : constrain(height / 25, 18, 27)) * this.grow * own;
  }

  contains(px, py) {
    return dist(this.x, this.y, px, py) < max(this.size() * 1.3, 14);
  }

  // The watercolour for its wings, painted once at WING_SIZE, on paper so the lines behind don't show.
  // It's stretched as they open and close, and when the butterfly is smaller on its flower.
  paintWings() {
    let big = (outline) => outline.map(([x, y]) => [x * WING_SIZE, y * WING_SIZE]);
    let how = { spread: 1.6, layers: 18, grain: 0.35 };
    let paint = (outline, c, marks, seed) => {
      let sprite = washSprite(big(outline), c, { ...how, seed }, PAPER);
      paintMarks(sprite.ctx, big(outline), marks);
      return sprite;
    };
    this.paint = {
      upper: paint(this.upper, this.colours.upper, this.marks.upper, this.number),
      lower: paint(this.lower, this.colours.lower, this.marks.lower, this.number + 1),
    };
  }

  // one wing: its paint, then the line round it
  wing(outline, s, paint) {
    push();
    scale(s / WING_SIZE);
    showSprite(paint);
    pop();
    stroke(...INK_RGB);
    strokeWeight(2.2);
    noFill();
    beginShape();
    for (let [x, y] of outline) vertex(x * s, y * s);
    endShape(CLOSE);
  }

  // "a western tiger swallowtail (Papilio rutulus)"
  name() {
    let a = /^[aeiou]/i.test(this.kind.name) ? "an " : "a ";
    return a + this.kind.name + " (" + this.kind.latin + ")";
  }

  show(chosen) {
    // wings: 1 is open, close to 0 is folded
    let open = this.flying ? abs(sin(frameCount * 0.3 + this.beat)) : 0.62 + 0.38 * sin(frameCount * 0.035 + this.beat);
    if (calm) open = 0.9;
    let s = this.size();
    if (!this.paint) this.paintWings();
    push();
    translate(this.x, this.y);
    rotate(this.angle);
    if (chosen) {
      noStroke();
      fill(255, 244, 200, 90);
      circle(0, 0, s * 3.6);
    }
    let drawing = this.drawing();
    if (drawing) {
      // their own drawing, big enough to see what they made: the left half is the left wing and the right
      // half the right, opening and closing about the middle, slowly, so it can be looked at
      let big = s * 2.2;
      let w = drawing.width;
      let h = drawing.height;
      let wide = this.flying ? 0.35 + 0.65 * abs(sin(frameCount * 0.12 + this.beat)) : max(open, 0.7);
      if (calm) wide = 1;
      noStroke();
      fill(16, 16, 20, 30);
      ellipse(3, big * 1.15, big * 1.6 * wide, big * 0.22); // its shadow
      for (let side of [-1, 1]) {
        push();
        scale(wide, 1);
        drawingContext.drawImage(drawing, side < 0 ? 0 : w / 2, 0, w / 2, h, side < 0 ? -big : 0, -big, big, big * 2);
        pop();
      }
      stroke(...INK_RGB);
      strokeWeight(s * 0.14);
      line(0, -big * 0.45, 0, big * 0.5); // a body down the middle, so it reads as a butterfly
      strokeWeight(1.6);
      line(0, -big * 0.45, -big * 0.18, -big * 0.75);
      line(0, -big * 0.45, big * 0.18, -big * 0.75);
    } else {
      for (let side of [-1, 1]) {
        push();
        scale(side * max(open, 0.12), 1);
        this.wing(this.lower, s, this.paint.lower);
        this.wing(this.upper, s, this.paint.upper);
        pop();
      }
      stroke(...INK_RGB);
      strokeWeight(s * 0.17);
      line(0, -s * 0.5, 0, s * 0.55);
      let [long, apart] = this.feelers;
      strokeWeight(2);
      line(0, -s * 0.5, -s * apart, -s * (0.5 + 0.45 * long));
      line(0, -s * 0.5, s * apart, -s * (0.5 + 0.45 * long));
    }
    pop();
  }

  // the picture of their own butterfly, if they drew one (Upload.js): loaded once, when it's there
  drawing() {
    return this.entry.asCloud ? null : this.ownPicture(); // (some float as clouds instead: Landscape.js)
  }

  ownPicture() {
    let source = this.entry.drawing;
    if (!source) return null;
    if (this.picture?.src !== source) {
      this.picture = new Image();
      this.picture.src = source;
    }
    return this.picture.complete && this.picture.naturalWidth ? this.picture : null;
  }
}
