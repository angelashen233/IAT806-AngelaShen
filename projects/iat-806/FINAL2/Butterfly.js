// One butterfly: what one person shared.
// A new one flies in from the words, lands on the person's shoulder, rests there a while,
// and then goes to live on a flower, where anyone can find it.
const INK_HSB = [240, 20, 8]; // the same black as the other lines

class Butterfly {
  // isNew = false for butterflies that were saved earlier: they start on their flower.
  constructor(entry, isNew) {
    this.entry = entry;
    this.number = Number(entry.id.split("-")[1]) || 1; // always the same for this butterfly
    this.beat = this.number % 100;
    this.angle = ((this.number % 13) - 6) * 0.06;
    this.doing = isNew ? "arriving" : "home";
    this.rested = 0; // frames spent on the shoulder
    if (isNew) {
      this.x = width >= 900 ? width * 0.3 : width * 0.15;
      this.y = height * 0.4;
    } else {
      let flower = this.flower();
      this.x = flower.x;
      this.y = flower.y;
    }
  }

  flower() {
    // not under the bench, and not behind the questions
    let spots = landscape.flowers.filter(
      (spot) => abs(spot.x - sitter.x()) > 135 * sitter.size() && !(width >= 900 && spot.x < landscape.left() && spot.y < 640),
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

    if (this.doing === "arriving" && !this.flying) this.doing = "resting";
    if (this.doing === "resting") {
      this.rested += 1;
      if (this.rested > 600) this.doing = "home"; // about ten seconds
    }
  }

  size() {
    return this.doing === "home" ? constrain(height / 42, 11, 18) : constrain(height / 34, 14, 20);
  }

  contains(px, py) {
    return dist(this.x, this.y, px, py) < max(this.size() * 1.3, 14);
  }

  // a quick loop, a bit different for each butterfly
  wing(x, y, w, h) {
    beginShape();
    for (let i = 0; i < 14; i++) {
      let a = (i / 14) * TWO_PI;
      let r = 0.8 + noise(this.number % 50, i * 0.7, x) * 0.45;
      vertex(x + cos(a) * w * r, y + sin(a) * h * r);
    }
    endShape(CLOSE);
  }

  show(chosen) {
    // wings: 1 is open, close to 0 is folded
    let open = this.flying ? abs(sin(frameCount * 0.3 + this.beat)) : 0.62 + 0.38 * sin(frameCount * 0.035 + this.beat);
    if (calm) open = 0.9;
    let s = this.size();
    push();
    translate(this.x, this.y);
    rotate(this.angle);
    if (chosen) {
      noStroke();
      fill(255, 244, 200, 90);
      circle(0, 0, s * 3.6);
    }
    colorMode(HSB, 360, 100, 100, 100);
    let h = this.entry.hue;
    for (let side of [-1, 1]) {
      push();
      scale(side * max(open, 0.12), 1);
      stroke(...INK_HSB);
      strokeWeight(2.4);
      fill(h, 54, 96, 94);
      this.wing(s * 0.62, -s * 0.4, s * 0.58, s * 0.53); // upper wing
      fill((h + 26) % 360, 48, 98, 94);
      this.wing(s * 0.48, s * 0.42, s * 0.42, s * 0.4); // lower wing
      pop();
    }
    stroke(...INK_HSB);
    strokeWeight(s * 0.17);
    line(0, -s * 0.5, 0, s * 0.55);
    strokeWeight(2);
    line(0, -s * 0.5, -s * 0.26, -s * 0.95);
    line(0, -s * 0.5, s * 0.26, -s * 0.95);
    pop();
  }
}
