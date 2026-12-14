// After someone replies, a butterfly flies over the view carrying a card with a QR code. It opens a page
// on their phone (draw.html) where they can draw, or take a photo of a drawing or of their handwriting,
// and the picture flies here, straight from the phone to this page (WebRTC, through PeerJS: its free
// server only introduces the two, the picture doesn't go through it). Or they can choose a photo on this
// computer. The picture is kept with their words (Garden.js), and shown when their butterfly is read.
//
// The QR code only works when this page is on the web (for example GitHub Pages), so the phone can open
// it too. Opened from a file or from localhost, only "choose a picture" is offered.
//
// There's also a cloud with a QR code in it, up in the view all the time (skyCode, below): anyone can
// scan it and send their words and a drawing from their phone, several people at once.

const Upload = (() => {
  const PEERJS = "https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js";
  const QR = "https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js";
  const SIZE = 240; // the picture is kept this big: enough to read handwriting, small enough to save
  const LONGEST = 240; // as long as the box on the page allows (index.html, #inspires)
  let peer = null;
  let waiting = new Map(); // entry id -> the chat message offering to draw it
  // (?qr shows the sky's code even from this computer, for trying it out: a phone on the same Wi-Fi can
  // open the page by this computer's address, 192.168..., which counts as online anyway)
  let online = (/^https?:$/.test(location.protocol) && !/^(localhost|127\.|\[::1\]|0\.0\.0\.0)/.test(location.hostname)) || new URLSearchParams(location.search).has("qr");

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
    peer.on("disconnected", () => setTimeout(() => peer.disconnected && !peer.destroyed && peer.reconnect(), 2000)); // keeps the same code working
    peer.on("connection", (conn) => {
      conn.on("data", async (data) => {
        if (data?.type === "want-view") return conn.send(kept ? { type: "view", image: kept } : { type: "no-view" }); // keep.html
        if (data?.type === "hello") return conn.send({ type: "question", text: askNow() }); // a phone from the sky's code (draw.html)
        if (data?.type === "reply") {
          replies = replies.then(() => fromPhone(conn, data)).catch(() => conn.send({ type: "not-a-picture" }));
          return;
        }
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

  // keeps a prepared picture with its words
  function keep(entry, picture) {
    entry.drawing = picture;
    // every third picture floats up into the sky as a cloud of its own instead (Landscape.js)
    entry.asCloud = garden.entries.filter((e) => e.drawing).length % 3 === 0;
    garden.save(); // if the browser won't keep it, it still flies for this visit
  }

  async function receive(id, image) {
    let picture = await prepare(image);
    if (!picture) return false;
    let entry = garden.entries.find((e) => e.id === id);
    if (!entry) return false;
    keep(entry, picture);
    let message = waiting.get(id);
    waiting.delete(id);
    message?.remove();
    window.Music?.cue("land", 200);
    chat("note", entry.asCloud ? "Your picture has floated up into the sky: look for it in a cloud." : "Your picture is flying now, with your words, on a butterfly's wings.");
    return true;
  }

  // A butterfly in the colours of theirs, its wings beating, with two threads down to the card it carries.
  function carrierWings(entry) {
    let mine = butterflies.find((b) => b.entry === entry);
    let [upper, lower] = mine ? [mine.colours.upper, mine.colours.lower] : [[244, 198, 74], [242, 150, 90]];
    let rgb = (c) => `rgb(${c.join(",")})`;
    let wing = (side) =>
      `<g class="wing ${side < 0 ? "left" : "right"}">` +
      `<path d="M0,-2 C${side * 14},-34 ${side * 50},-36 ${side * 46},-8 C${side * 44},4 ${side * 20},6 0,2 Z" fill="${rgb(upper)}"/>` +
      `<path d="M0,2 C${side * 22},6 ${side * 38},18 ${side * 30},32 C${side * 22},40 ${side * 6},24 0,6 Z" fill="${rgb(lower)}"/>` +
      `</g>`;
    return (
      `<svg class="carrier-wings" viewBox="-56 -46 112 120" aria-hidden="true">` +
      `<g stroke="#101014" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">` +
      wing(-1) + wing(1) +
      `<path d="M0,-12 L0,22" stroke-width="5"/><path d="M-1,-12 C-6,-24 -10,-30 -14,-34 M1,-12 C6,-24 10,-30 14,-34" fill="none"/>` +
      `<path d="M-2,20 L-26,72 M2,20 L26,72" stroke-width="1.2" stroke-dasharray="2 3" fill="none"/>` +
      `</g></svg>`
    );
  }

  // The offer, after they write: one of the butterflies flies over the view carrying a card with the QR code.
  async function offer(entry) {
    let message = document.createElement("div");
    message.className = "carrier";
    message.setAttribute("role", "dialog");
    message.setAttribute("aria-label", "A butterfly brought you a card");
    message.innerHTML = carrierWings(entry);
    let card = document.createElement("div");
    card.className = "carrier-card";
    message.append(card);
    let words = document.createElement("p");
    words.textContent = online
      ? "Add your own drawing or handwriting? Scan this with your phone. Draw there, or take a photo of your drawing or your words written on paper, and it will fly with what you said."
      : "Add your own drawing or handwriting? Choose a photo of it, and it will fly with what you said.";
    card.append(words);

    if (online) {
      let qr = document.createElement("div");
      qr.className = "qr";
      qr.textContent = "Making the code…";
      card.append(qr);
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
    pick.textContent = "Choose a photo";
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
    card.append(row);

    // only the newest reply can still be drawn
    for (let old of waiting.values()) old.remove();
    waiting.clear();
    waiting.set(entry.id, message);
    el("sketch-holder").parentElement.append(message);
    chat("note", "A butterfly is bringing you a card.");
  }

  // ---------------------------------------------------------------------------------------------
  // The cloud with a code in it. A light cloud near the top of the view holds a QR code, there the whole
  // time, so nobody has to type at this computer: scanning it opens draw.html on their phone, which asks
  // this page what the person in the grass is asking, and sends back their words, and a drawing if they
  // made one. Any number of phones can have it open at once: their replies are taken one at a time, in
  // the order they come, each its own butterfly.
  let replies = Promise.resolve();
  let lastFrom = new Map(); // which phone (its link's id) last sent, and when: not more than one every few seconds

  async function fromPhone(conn, data) {
    let words = typeof data.words === "string" ? data.words.trim().replace(/\s+/g, " ").slice(0, LONGEST) : "";
    if (!words) return conn.send({ type: "empty" });
    if (Date.now() - (lastFrom.get(conn.peer) || 0) < 8000) return conn.send({ type: "too-fast" });
    // the same care as the box on this page: if it sounds like they're struggling, their phone offers help
    // first, and they choose whether to send it (sketch.js, distress)
    if (!data.care && distress.test(words)) return conn.send({ type: "care" });
    let picture = data.image ? await prepare(data.image) : null;
    lastFrom.set(conn.peer, Date.now());
    share(words, { phone: true, picture });
    conn.send({ type: "got-it", drawn: !!picture });
  }

  // the code, drawn module by module in soft ink on the white of the cloud
  function drawCode(canvas, text) {
    let code = qrcode(0, "M");
    code.addData(text);
    code.make();
    let n = code.getModuleCount();
    let cell = 4;
    let quiet = 3; // the white border a scanner needs round it
    canvas.width = canvas.height = (n + quiet * 2) * cell;
    let pen = canvas.getContext("2d");
    pen.fillStyle = "rgba(255,255,255,0.96)";
    pen.fillRect(0, 0, canvas.width, canvas.height);
    pen.fillStyle = "#23232c";
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (code.isDark(r, c)) pen.fillRect((c + quiet) * cell, (r + quiet) * cell, cell, cell);
  }

  async function skyCode() {
    let cloud = el("sky-qr");
    cloud.hidden = !online;
    if (!online) return;
    try {
      let [p] = await Promise.all([listen(), load(QR)]);
      let link = new URL("draw.html", location.href);
      link.search = "";
      link.hash = new URLSearchParams({ to: p.id }).toString();
      drawCode(el("sky-qr-code"), link.href);
      el("sky-qr-link").href = link.href;
      cloud.classList.add("ready");
    } catch {
      el("sky-qr-words").textContent = "The phone link isn't working right now. You can still write below.";
    }
  }

  // ---------------------------------------------------------------------------------------------
  // Keeping the view: the whole scene as it is now, every butterfly and flower in it, as a picture. A
  // butterfly brings a card with another QR code: the phone opens keep.html, which asks this page for the
  // picture (the same way drawings come here, the other way round), and shows it to be saved. Or it can be
  // saved on this computer.
  let kept = null; // the picture, while the card is up

  // the view, on paper, with where it is and the day written underneath
  function viewPicture() {
    let view = document.querySelector("#sketch-holder canvas");
    let k = Math.min(1, 1600 / view.width);
    let w = Math.round(view.width * k);
    let h = Math.round(view.height * k);
    let under = Math.round(h * 0.08);
    let out = document.createElement("canvas");
    out.width = w;
    out.height = h + under;
    let pen = out.getContext("2d");
    pen.fillStyle = "#fdfdfb";
    pen.fillRect(0, 0, w, h + under);
    pen.drawImage(view, 0, 0, w, h);
    pen.fillStyle = "#101014";
    pen.font = `${Math.round(under * 0.42)}px "Covered By Your Grace", "Kalam", cursive`;
    pen.textBaseline = "middle";
    let place = (landscape.world?.name || "British Columbia") + ", B.C.";
    let day = new Date().toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
    pen.fillText(`${place}  ·  ${butterflies.length} butterflies  ·  ${day}`, under * 0.5, h + under * 0.5);
    return out.toDataURL("image/jpeg", 0.88);
  }

  function keepView() {
    document.querySelector(".carrier.keep")?.remove();
    kept = viewPicture();
    let message = document.createElement("div");
    message.className = "carrier keep";
    message.setAttribute("role", "dialog");
    message.setAttribute("aria-label", "A butterfly brought you the view, to keep");
    message.innerHTML = carrierWings(null);
    let card = document.createElement("div");
    card.className = "carrier-card";
    message.append(card);
    let preview = document.createElement("img");
    preview.className = "keep-preview";
    preview.src = kept;
    preview.alt = "The view as it is now, with every butterfly and flower in it";
    let words = document.createElement("p");
    words.textContent = online ? "Keep this view? Scan this with your phone to save it there, or save it here." : "Keep this view? Save it on this computer.";
    card.append(preview, words);
    if (online) {
      let qr = document.createElement("div");
      qr.className = "qr";
      qr.textContent = "Making the code…";
      card.append(qr);
      Promise.all([listen(), load(QR)])
        .then(([p]) => {
          let link = new URL("keep.html", location.href);
          link.hash = new URLSearchParams({ from: p.id }).toString();
          let code = qrcode(0, "M");
          code.addData(link.href);
          code.make();
          let img = document.createElement("img");
          img.src = code.createDataURL(4, 2);
          img.alt = "A QR code that opens the view on your phone, to save it";
          qr.replaceChildren(img);
        })
        .catch(() => qr.replaceChildren("The phone link isn't working right now. You can still save it here."));
    }
    let row = document.createElement("div");
    row.className = "row";
    let save = document.createElement("a");
    save.className = "pick";
    save.href = kept;
    save.download = "the-meadow-" + new Date().toISOString().slice(0, 10) + ".jpg";
    save.textContent = "Save it here";
    let close = document.createElement("button");
    close.type = "button";
    close.textContent = "Done";
    close.addEventListener("click", () => {
      message.remove();
      kept = null;
    });
    row.append(save, close);
    card.append(row);
    el("sketch-holder").parentElement.append(message);
    close.focus();
  }

  return { offer, keepView, skyCode, keep };
})();
