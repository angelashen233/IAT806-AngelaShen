// keepsake.js: everything said and chosen in one playthrough, to keep.
// - At the end of the game: a Download button, and QR codes to take it away on a phone.
// - keepsake.html, which the QR codes open, uses the same file to read them.
//
// There's no server, so nothing is uploaded: the words themselves are packed into the QR codes, in the
// part of the link after #, which browsers never send to a website. One code can't hold a whole
// story, so there are a few. The player's own words and choices, and what the rose and the little traveler
// said, come first; the other characters' lines follow. The phone puts them back in order.
"use strict";

window.Keepsake = (() => {
  const MAX = 1700; // digits in one code: more than this gets hard for a phone to scan

  // Where the codes lead. A phone can't open this computer's own address (Live Server), so from there
  // they point to the published page instead. Change this if the site moves.
  const PUBLISHED = "https://angelashen233.github.io/IAT806-AngelaShen/projects/iat-806/Lab-09/keepsake.html";
  const isLocal = location.protocol === "file:" || /^(localhost|127\.|\[::1\]|192\.168\.|10\.)/.test(location.hostname);
  const page = () => (isLocal ? PUBLISHED : new URL("keepsake.html", location.href).href.split(/[?#]/)[0]);

  // --- packing words into a link, and back ------------------------------------
  async function pipe(bytes, stream) {
    return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
  }
  async function pack(data) {
    const bytes = await pipe(new TextEncoder().encode(JSON.stringify(data)), new CompressionStream("deflate-raw"));
    // as one very long number: QR codes have a special, smaller way to write digits
    return BigInt(`0x01${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}`).toString();
  }
  async function unpack(text) {
    if (!/^\d{3,5000}$/.test(text)) throw new Error("not a story");
    const hex = BigInt(text).toString(16).slice(1); // without the 1 in front that kept any zeros
    const bytes = Uint8Array.from(hex.match(/../g), (pair) => parseInt(pair, 16));
    return JSON.parse(new TextDecoder().decode(await pipe(bytes, new DecompressionStream("deflate-raw"))));
  }

  // entries: [order in the story, who, words]. Splits them into links that each fit one code.
  async function links(entries, name, base) {
    const id = Math.random().toString(36).slice(2, 8);
    const mine = ([, who]) => /^(You|The Rose|The Little Traveler|Life perspective)/.test(who);
    const ordered = [...entries.filter(mine), ...entries.filter((entry) => !mine(entry))];
    const parts = [];
    let part = [];
    for (const entry of ordered) {
      const bigger = [...part, entry];
      if (part.length && (await pack({ i: id, p: 99, n: 99, name, e: bigger })).length > MAX) {
        parts.push(part);
        part = [entry];
      } else {
        part = bigger;
      }
    }
    if (part.length) parts.push(part);
    return Promise.all(parts.map(async (e, p) => `${base}#d=${await pack({ i: id, p: p + 1, n: parts.length, name, e })}`));
  }

  // --- the keepsake as a text file ---------------------------------------------
  const asText = (entries, name) =>
    [`Little Traveler: the story of ${name}`, "", ...[...entries].sort((a, b) => a[0] - b[0]).map(([, who, text]) => `${who}: ${text}`), ""].join("\r\n");

  function download(entries, name) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["﻿" + asText(entries, name)], { type: "text/plain;charset=utf-8" }));
    a.download = "little-traveler-story.txt";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }

  // --- the end of the game -------------------------------------------------------
  function drawCode(canvas, link) {
    const qr = qrcode(0, "L"); // 0: the smallest size that fits
    const [start, digits] = link.split(/(?<=#d=)/);
    qr.addData(start);
    qr.addData(digits, "Numeric");
    qr.make();
    const n = qr.getModuleCount();
    const cell = Math.max(4, Math.floor(400 / (n + 8)));
    canvas.width = canvas.height = (n + 8) * cell; // 4 blank squares all round, which scanners need
    const c = canvas.getContext("2d");
    c.fillStyle = "#fff";
    c.fillRect(0, 0, canvas.width, canvas.height);
    c.fillStyle = "#000";
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) c.fillRect((x + 4) * cell, (y + 4) * cell, cell, cell);
  }

  async function show(entries, name, into) {
    const box = document.createElement("section");
    box.className = "keepsake";
    const add = (tag, text, className = "") => {
      const el = document.createElement(tag);
      el.textContent = text;
      el.className = className;
      box.append(el);
      return el;
    };
    add("h3", "Keep your story");
    add("p", "Everything you said and chose, and everything that was said to you.");
    const save = add("button", "Download it here", "primary");
    save.type = "button";
    save.addEventListener("click", () => download(entries, name));
    into.append(box);

    let codes;
    try {
      codes = await links(entries, name, page());
    } catch (error) {
      console.warn("No QR codes:", error);
      add("p", "(This browser can't make the QR codes, but the download has everything.)");
      return;
    }
    const caption = add("p", "");
    const canvas = add("canvas", "");
    canvas.setAttribute("role", "img");
    const row = add("div", "", "choices");
    let at = 0;
    const turn = (by) => {
      at = (at + by + codes.length) % codes.length;
      drawCode(canvas, codes[at]);
      caption.textContent =
        codes.length === 1
          ? "Or scan this with your phone to download it there."
          : `Or scan these with your phone, one after another, to download it there. Code ${at + 1} of ${codes.length}${at ? "" : " starts with your own words and choices"}.`;
      canvas.setAttribute("aria-label", `QR code ${at + 1} of ${codes.length}`);
    };
    if (codes.length > 1) {
      for (const [label, by] of [["‹ Code before", -1], ["Next code ›", 1]]) {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = label;
        button.addEventListener("click", () => turn(by));
        row.append(button);
      }
    }
    turn(0);
    add("p", "The codes hold your words themselves, and nothing is uploaded. Anyone who scans them can read your story.", "small");
    // The page the codes open has to be published. If it isn't there yet, say so, instead of leaving a dead code.
    const answer = await fetch(page(), { method: "HEAD" }).catch(() => null);
    if (answer && answer.status === 404) {
      add("p", "These codes won't open yet: keepsake.html isn't on the published site. Commit and sync the game first. Until then, use Download.", "warning");
    }
  }

  return { pack, unpack, links, asText, download, show };
})();
