// IAT 806 · Lab 10 · personalities
// ------------------------------------------------------------
// Everything that makes one kind of creature different from another lives here. The creature never asks
// which kind it is: it just asks its personality how to chase, how to flee, what colour it is.
// A new kind of creature is one new class here, plus one word in randomPersonality().
// ------------------------------------------------------------

// What every personality has: a colour, how fast it flees, a chase(), and a flee() that runs straight
// away from the target.
class Personality {
  // BONUS (personalities): each personality has its own size too, not only its own colour. This is the
  // only place size had to be added: show() in sketch.js asks the personality for it.
  // FLOWERS: and its own number of petals, the same way.
  constructor(colour, fleeSpeed, size = 44, petals = 6) {
    this.colour = colour;
    this.fleeSpeed = fleeSpeed;
    this.size = size;
    this.petals = petals;
  }

  chase(creature, target) {
    creature.x = lerp(creature.x, target.x, 0.03);
    creature.y = lerp(creature.y, target.y, 0.03);
  }

  flee(creature, target) {
    let angle = atan2(creature.y - target.y, creature.x - target.x);
    creature.x += cos(angle) * this.fleeSpeed;
    creature.y += sin(angle) * this.fleeSpeed;
  }
}

// Brave: yellow, flees slowly, chases fast
class Brave extends Personality {
  constructor() {
    super([255, 200, 0], 2, 52, 8); // big, like a sunflower, with 8 petals
  }

  chase(creature, target) {
    creature.x = lerp(creature.x, target.x, 0.05);
    creature.y = lerp(creature.y, target.y, 0.05);
  }
}

// Timid: blue, flees fast, chases slowly
class Timid extends Personality {
  constructor() {
    super([140, 190, 255], 5, 40, 5); // smaller, with 5 petals, like a forget-me-not
  }

  chase(creature, target) {
    creature.x = lerp(creature.x, target.x, 0.015);
    creature.y = lerp(creature.y, target.y, 0.015);
  }
}

// IDEA 3 (a new personality): the Orbiter. It never touches what it's chasing: it circles round it at
// a distance, like a little moon. Each creature remembers where it is on its circle (orbit), and moves
// a bit further round every frame. It flees like everyone else, with flee() from Personality.
class Orbiter extends Personality {
  constructor() {
    super([190, 130, 230], 3, 34, 4); // purple, the smallest, with 4 petals
    this.stripes = true; // it's drawn as a little angelfish: taller, with tall fins and stripes
  }

  chase(creature, target) {
    // where it is on the circle: the first time, wherever it happens to be
    if (creature.orbit === undefined) creature.orbit = atan2(creature.y - target.y, creature.x - target.x);
    creature.orbit += 0.05;
    let around = 55; // how far out it circles
    let x = target.x + cos(creature.orbit) * around;
    let y = target.y + sin(creature.orbit) * around;
    creature.x = lerp(creature.x, x, 0.12);
    creature.y = lerp(creature.y, y, 0.12);
  }
}

// picks one at random. IDEA 3: Orbiter added to the list.
function randomPersonality() {
  let kinds = [Brave, Timid, Orbiter];
  let Kind = random(kinds);
  return new Kind();
}
