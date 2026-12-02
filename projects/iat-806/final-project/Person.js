// The person in the ground. They start stuck up to the hips, and every reply lifts them.
// In Hangman, wrong guesses finish the drawing. Here the whole person is there from the start,
// and nothing anyone writes can make them sink.
class Person {
  constructor() {
    this.lift = 0; // how many pixels they've come up
  }

  // replies: how many balloons have arrived. toBeFree: how many it takes to get out of the ground.
  move(replies, toBeFree) {
    let goal;
    if (replies <= toBeFree) {
      goal = (replies / toBeFree) * 112; // 88 pixels of leg, and a bit of air
    } else {
      // after that they keep rising, more slowly, and never out of the picture
      goal = 112 + (1 - exp(-(replies - toBeFree) / 14)) * max(0, ground() - 430);
    }
    this.lift = calm ? goal : lerp(this.lift, goal, 0.025);
  }

  hipY() {
    let float = this.lift > 92 && !calm ? sin(frameCount * 0.03) * 5 : 0;
    return ground() - this.lift + float;
  }

  // where the strings are tied
  hand() {
    return { x: width / 2 - 46, y: this.hipY() - 122 };
  }

  show(happiness) {
    let x = width / 2;
    let y = this.hipY();
    let dangle = calm ? 0 : sin(frameCount * 0.035) * constrain(this.lift / 112, 0, 1) * 6;

    stroke(27, 27, 31);
    strokeWeight(5);
    fill(251, 248, 239);

    // legs
    this.limb(x - 14, y - 4, x - 15 + dangle, y + 84);
    this.limb(x + 14, y - 4, x + 15 + dangle * 0.6, y + 84);

    // body, like the round-shouldered one in my sketch
    strokeWeight(5);
    rect(x - 31, y - 86, 62, 90, 30, 30, 10, 10);

    // the arm that holds the strings, and the one that doesn't
    let hand = this.hand();
    noFill();
    bezier(x - 27, y - 64, x - 50, y - 72, x - 52, y - 96, hand.x, hand.y);
    let wave = happiness > 0.95 && !calm ? sin(frameCount * 0.12) * 8 : 0;
    let down = 1 - happiness; // the other arm comes up as they get lighter
    bezier(x + 27, y - 64, x + 46, y - 52, x + 50, lerp(y - 78, y - 24, down), x + 52 + wave, lerp(y - 106, y - 8, down));

    // head
    fill(251, 248, 239);
    circle(x, y - 112, 50);
    noStroke();
    fill(27, 27, 31);
    circle(x - 8, y - 115, 5);
    circle(x + 8, y - 115, 5);
    // the mouth goes from a flat line to a smile
    noFill();
    stroke(27, 27, 31);
    strokeWeight(3);
    let smile = happiness * 9;
    bezier(x - 9, y - 102, x - 4, y - 102 + smile, x + 4, y - 102 + smile, x + 9, y - 102);
  }

  // a leg: a thick black line with a thinner paper-coloured one inside, so it has an outline
  limb(x1, y1, x2, y2) {
    strokeCap(ROUND);
    stroke(27, 27, 31);
    strokeWeight(22);
    line(x1, y1, x2, y2);
    stroke(251, 248, 239);
    strokeWeight(12);
    line(x1, y1, x2, y2);
    stroke(27, 27, 31);
  }
}
