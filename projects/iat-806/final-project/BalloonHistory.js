// The "DB" in my sketch: every reply, saved as it's added, so it's all still there at the end of class.
// It's kept in this browser (localStorage), on this computer. GitHub Pages has no database of its own.
// To share one sky between everyone's phones, only this file would need to change.
class BalloonHistory {
  constructor() {
    this.key = "what-makes-you-continue";
    this.replies = [];
    this.working = true; // false if the browser won't save (a private window, for example)
    try {
      let saved = JSON.parse(localStorage.getItem(this.key));
      if (Array.isArray(saved)) this.replies = saved.filter((reply) => reply && typeof reply.text === "string");
    } catch {
      this.working = false;
    }
  }

  save() {
    try {
      localStorage.setItem(this.key, JSON.stringify(this.replies));
      this.working = true;
    } catch {
      this.working = false;
    }
  }

  add(text) {
    let reply = {
      id: Date.now() + "-" + floor(random(100000)),
      text: text,
      time: new Date().toISOString(),
      hue: floor((this.replies.length * 137.5) % 360), // a new colour each time, far from the last one
    };
    this.replies.push(reply);
    this.save();
    return reply;
  }

  remove(id) {
    this.replies = this.replies.filter((reply) => reply.id !== id);
    this.save();
  }

  clear() {
    this.replies = [];
    this.save();
  }

  // a text file anyone can open
  asText() {
    let lines = this.replies.map((reply, i) => i + 1 + ". " + reply.text + "  (" + new Date(reply.time).toLocaleString() + ")");
    return ["What makes you continue?", this.replies.length + " replies", "", ...lines, ""].join("\r\n");
  }
}
