// After someone replies, they can draw the butterfly themselves: a QR code in the chat opens a drawing
// page on their phone (draw.html), and what they draw flies here, straight from the phone to this page
// (WebRTC, through PeerJS: its free server only introduces the two, the picture doesn't go through it).
// Or they can choose a picture on this computer. The drawing is kept with their words (Garden.js).
//
// The QR code only works when this page is on the web (for example GitHub Pages), so the phone can open
// it too. Opened from a file or from localhost, only "choose a picture" is offered.

const Upload = (() => {
  const PEERJS = "https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js";
  const QR = "https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js";
  const SIZE = 160; // the drawing is kept this big: enough for a butterfly, small enough to save
  let peer = null;
  let waiting = new Map(); // entry id -> the chat message offering to draw it
  let online = /^https?:$/.test(location.protocol) && !/^(localhost|127\.|\[::1\]|0\.0\.0\.0)/.test(location.hostname);

  function load(src) {
    return new Promise((done, fail) => {
      if (document.querySelector(`script[src="${src}"]`)) return done();
      let script = document.createElement("script");
      script.src = src;
      script.onload = done;
      script.onerror = fail;
      document.head.append(script);
    });
  }

  // one connection for the whole visit: the phone finds this page by its id
  async function listen() {
    if (peer) return peer.id ? peer : new Promise((done) => peer.on("open", () => done(peer)));
    await load(PEERJS);
    peer = new Peer("bench-" + Math.random().toString(36).slice(2, 10));
    peer.on("connection", (conn) => {
      conn.on("data", async (data) => {
        if (!data || data.type !== "drawing" || !waiting.has(data.entry)) return;
        let ok = await receive(data.entry, data.image);
        conn.send({ type: ok ? "got-it" : "not-a-picture" });
      });
    });
    peer.on("error", () => {
      for (let message of waiting.values()) message.querySelector(".qr")?.replaceChildren("The phone link isn't working right now. You can still choose a picture below.");
    });
    return new Promise((done) => peer.on("open", () => done(peer)));
  }

  // Makes any picture into a small butterfly: fitted into a square, and white paper made see-through,
  // so a photo of a drawing on paper works as well as one drawn on the phone.
  function prepare(source) {
    return new Promise((done) => {
      if (typeof source !== "string" || !/^data:image\/(png|jpeg|webp);base64,/.test(source) || source.length > 4e6) return done(null);
      let image = new Image();
      image.onload = () => {
        let canvas = document.createElement("canvas");
        canvas.width = canvas.height = SIZE;
        let pen = canvas.getContext("2d");
        let k = Math.min(SIZE / image.width, SIZE / image.height);
        let w = image.width * k;
        let h = image.height * k;
        pen.drawImage(image, (SIZE - w) / 2, (SIZE - h) / 2, w, h);
        let pixels = pen.getImageData(0, 0, SIZE, SIZE);
        let d = pixels.data;
        for (let i = 0; i < d.length; i += 4) {
          let light = Math.min(d[i], d[i + 1], d[i + 2]);
          if (light > 200) d[i + 3] = Math.round(d[i + 3] * Math.max(0, (235 - light) / 35)); // paper fades out
        }
        pen.putImageData(pixels, 0, 0);
        done(canvas.toDataURL("image/png"));
      };
      image.onerror = () => done(null);
      image.src = source;
    });
  }

  async function receive(id, image) {
    let picture = await prepare(image);
    if (!picture) return false;
    let entry = garden.entries.find((e) => e.id === id);
    if (!entry) return false;
    entry.drawing = picture;
    garden.save(); // if the browser won't keep it, it still flies for this visit
    let message = waiting.get(id);
    waiting.delete(id);
    message?.remove();
    window.Music?.cue("land", 200);
    chat("note", "Your drawing is flying now, with your words.");
    return true;
  }

  // the offer in the chat, under what they wrote
  async function offer(entry) {
    let log = el("chat-log");
    let message = document.createElement("div");
    message.className = "message note draw-offer";
    let words = document.createElement("p");
    words.textContent = online
      ? "Want to draw your butterfly? Scan this with your phone, draw it there or take a photo of one on paper, and it will fly with your words."
      : "Want to draw your butterfly? Choose a picture of one, and it will fly with your words.";
    message.append(words);

    if (online) {
      let qr = document.createElement("div");
      qr.className = "qr";
      qr.textContent = "Making the code…";
      message.append(qr);
      Promise.all([listen(), load(QR)])
        .then(([p]) => {
          let link = new URL("draw.html", location.href);
          link.hash = new URLSearchParams({ to: p.id, entry: entry.id }).toString();
          let code = qrcode(0, "M");
          code.addData(link.href);
          code.make();
          let img = document.createElement("img");
          img.src = code.createDataURL(4, 2);
          img.alt = "A QR code that opens a page for drawing your butterfly on your phone";
          let open = document.createElement("a");
          open.href = link.href;
          open.target = "_blank";
          open.rel = "noopener";
          open.className = "small";
          open.textContent = "or open it here";
          qr.replaceChildren(img, open);
        })
        .catch(() => qr.replaceChildren("The phone link isn't working right now. You can still choose a picture below."));
    }

    let row = document.createElement("div");
    row.className = "row";
    let pick = document.createElement("label");
    pick.className = "pick";
    pick.textContent = "Choose a picture";
    let file = document.createElement("input");
    file.type = "file";
    file.accept = "image/*";
    file.addEventListener("change", () => {
      let chosen = file.files[0];
      if (!chosen) return;
      let reader = new FileReader();
      reader.onload = async () => {
        if (!(await receive(entry.id, reader.result))) words.textContent = "That picture didn't work. Try a PNG or JPEG?";
      };
      reader.readAsDataURL(chosen);
    });
    pick.append(file);
    let no = document.createElement("button");
    no.type = "button";
    no.textContent = "No, thanks";
    no.addEventListener("click", () => {
      waiting.delete(entry.id);
      message.remove();
    });
    row.append(pick, no);
    message.append(row);

    // only the newest reply can still be drawn
    for (let old of waiting.values()) old.remove();
    waiting.clear();
    waiting.set(entry.id, message);
    log.append(message);
    log.scrollTop = log.scrollHeight;
  }

  return { offer };
})();
