// Saves what people share. Each entry is one butterfly: { id, life, inspires, time, hue }.
// It's kept in this browser (localStorage), on this computer, so the next person here can find it.
// To share one meadow between everyone's phones, only this file would need to change.
class Garden {
  constructor() {
    this.key = "final2-butterflies";
    this.entries = [];
    this.working = true; // false if the browser won't save (a private window, for example)
    try {
      let saved = JSON.parse(localStorage.getItem(this.key));
      if (Array.isArray(saved)) this.entries = saved.filter((entry) => entry && entry.id);
    } catch {
      this.working = false;
    }
  }

  save() {
    try {
      localStorage.setItem(this.key, JSON.stringify(this.entries));
      this.working = true;
    } catch {
      this.working = false;
    }
  }

  add(life, inspires, asked) {
    let entry = {
      id: Date.now() + "-" + floor(random(100000)),
      spot: this.entries.reduce((most, entry) => max(most, entry.spot + 1 || 0), 0), // which flower is theirs
      life: life,
      inspires: inspires,
      asked: asked, // which of the poem's questions they answered
      time: new Date().toISOString(),
      hue: floor((this.entries.length * 137.5 + 24) % 360), // far from the last one's colour
    };
    this.entries.push(entry);
    this.save();
    return entry;
  }

  remove(id) {
    this.entries = this.entries.filter((entry) => entry.id !== id);
    this.save();
  }

  clear() {
    this.entries = [];
    this.save();
  }

  asText() {
    let parts = this.entries.map((entry, i) =>
      [
        "Butterfly " + (i + 1) + "  (" + new Date(entry.time).toLocaleString() + ")",
        entry.life ? "Why they choose the life they live: " + entry.life : "",
        entry.inspires ? (entry.asked || "What inspires you?") + " " + entry.inspires : "",
        "",
      ]
        .filter((line, n) => line || n === 3)
        .join("\r\n"),
    );
    return ["The Bench and the Butterflies", "", ...parts].join("\r\n");
  }
}
