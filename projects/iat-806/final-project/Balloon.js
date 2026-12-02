// One reply, as a balloon.
// It starts as the words that were typed, flies round in an arc (like the arrow in my sketch),
// and turns into a balloon on the way. Then it's tied to the person's hand.
class Balloon {
  // reply is { id, text, time, hue }, from BalloonHistory.
  // arrived = true for replies that were already saved: they don't fly in again.
  constructor(reply, arrived) {
    this.reply = reply;
    this.x = replyX();
    this.y = replyY();
    this.r = map(reply.text.length, 1, 140, 24, 42, true); // longer replies make bigger balloons
    this.flight = arrived ? 1 : 0; // 0 = just typed, 1 = arrived
    this.settled = arrived;
    this.sway = random(1000); // so they don't all move together
    this.held = true; // tied to the hand, or floating free in the sky
  }

  // number is which balloon this is, counting back from the newest (0).
  // The newest ones are held; older ones float free, so the bunch never gets too big.
  move(number, hand, maxHeld) {
    this.held = number < maxHeld;
    let target = this.held ? this.placeInBunch(number, hand) : this.placeInSky(number - maxHeld);

    if (!calm) {
      target.x += (noise(this.sway, frameCount * 0.008) - 0.5) * 26;
      target.y += (noise(this.sway + 50, frameCount * 0.008) - 0.5) * 18;
    }

    if (this.flight < 1) {
      // along the arc: from the text box, under the person, out to the right, and up
      this.flight = min(1, this.flight + (calm ? 1 : 0.009));
      let t = this.flight * this.flight * (3 - 2 * this.flight); // starts and ends gently
      this.x = bezierPoint(replyX(), width * 0.55, width * 1.05, target.x, t);
      this.y = bezierPoint(replyY(), height * 1.1, height * 0.45, target.y, t);
    } else if (this.settled) {
      this.x = lerp(this.x, target.x, 0.06);
      this.y = lerp(this.y, target.y, 0.06);
    } else {
      this.settled = true;
    }
  }

  // a round bunch above the hand, filling outwards like the seeds of a sunflower.
  // the higher the person gets, the less sky is left above them, so the bunch gets flatter and wider.
  placeInBunch(number, hand) {
    let angle = number * 2.4;
    let away = sqrt(number / maxHeld); // 0 in the middle, 1 at the edge
    let tall = constrain((hand.y - 100) / 2, 45, 125);
    let wide = min(map(tall, 45, 125, 250, 165), width * 0.42);
    return {
      x: constrain(hand.x + cos(angle) * away * wide, 46, width - 46),
      y: hand.y - 52 - tall + sin(angle) * away * tall,
    };
  }

  placeInSky(number) {
    let left = width >= 900 ? width * 0.4 : 40; // not behind the question
    return {
      x: left + ((number * 0.7549 + 0.1) % 1) * (width - left - 40),
      y: 40 + ((number * 0.5698 + 0.2) % 1) * height * 0.5,
    };
  }

  // how big it's drawn right now: it blows up in the second half of the flight
  size() {
    let blownUp = map(this.flight, 0.45, 0.9, 0, 1, true);
    return this.r * blownUp * (this.held ? 1 : 0.55);
  }

  contains(px, py) {
    return dist(this.x, this.y, px, py) < max(this.size(), 14);
  }

  showString(hand) {
    if (!this.held || this.flight < 0.9) return;
    let knot = this.y + this.size() * 1.2;
    noFill();
    stroke(30, 30, 36, 170);
    strokeWeight(1.4);
    bezier(this.x, knot, this.x + 8, lerp(knot, hand.y, 0.4), hand.x - 8, lerp(knot, hand.y, 0.7), hand.x, hand.y);
  }

  show(chosen) {
    let s = this.size();
    if (s > 1) {
      push();
      translate(this.x, this.y);
      colorMode(HSB, 360, 100, 100, 100);
      fill(this.reply.hue, 58, 96, this.held ? 84 : 48);
      stroke(240, 12, 14, this.held ? 100 : 50);
      strokeWeight(chosen ? 4.5 : 2.4);
      ellipse(0, 0, s * 1.8, s * 2.15);
      triangle(0, s * 1.05, -s * 0.16, s * 1.26, s * 0.16, s * 1.26); // the knot
      noFill();
      stroke(0, 0, 100, 75); // the shine
      strokeWeight(2.4);
      arc(-s * 0.3, -s * 0.36, s * 0.7, s * 0.8, PI, PI + HALF_PI);
      pop();
    }
    // the words themselves, at the start of the flight
    let words = map(this.flight, 0.4, 0.65, 255, 0, true);
    if (words > 0) {
      noStroke();
      fill(27, 27, 31, words);
      textAlign(CENTER, CENTER);
      textSize(22);
      let short = this.reply.text.length > 34 ? this.reply.text.slice(0, 33) + "…" : this.reply.text;
      let half = textWidth(short) / 2 + 10;
      text(short, constrain(this.x, half, max(half, width - half)), this.y);
    }
  }
}
