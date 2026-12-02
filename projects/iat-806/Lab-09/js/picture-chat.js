// picture-chat.js: tap someone in the picture to type to them, right there in the picture.
//
// - Tap a character: you talk to them. It's the same conversation as the story's, so they remember it,
//   but it doesn't move the story on.
// - Tap yourself: you speak to whoever is with you. If you're alone, it's a thought, kept for the ending.
// - The rose and the little traveler answer too, when they aren't you.
// The replies come from the same place as the rest of the game: askAgent() in game.js, or a written line.
"use strict";

window.PictureChat = (() => {
  const panel = $("#picture-chat");
  const title = $("#picture-chat-title");
  const reply = $("#picture-chat-reply");
  const form = $("#picture-chat-form");
  const input = $("#picture-chat-input");
  const sendButton = form.querySelector("button");

  let talk = null; // who this bubble is for: { conv, self, scene }, conv is null for a thought
  let waiting = false;
  const ownConvs = new Map(); // conversations with someone the story isn't talking with right now

  // Who is being tapped, and so who hears what's typed.
  function whoHears(kind) {
    const self = S.chosen && kind === S.role;
    if (self) return { self, conv: activeConv };
    if (activeConv?.id === kind) return { self, conv: activeConv };
    if (!ownConvs.has(kind)) {
      ownConvs.set(kind, { id: kind, history: [{ role: "user", content: `[${CHARS[kind].name} notices a visitor and waits to hear what they'll say.]` }] });
    }
    return { self, conv: ownConvs.get(kind) };
  }

  // Puts the bubble's little tail above the one who was tapped.
  function pointAt(kind) {
    const figure = stage.querySelector(`.poke[data-poke="${kind}"]`).getBoundingClientRect();
    const bubble = panel.getBoundingClientRect();
    const x = figure.left + figure.width / 2 - bubble.left;
    panel.style.setProperty("--tail", `${Math.min(bubble.width - 20, Math.max(20, x)).toFixed(0)}px`);
  }

  function open(kind) {
    if (waiting) return; // someone is still answering
    const { self, conv } = whoHears(kind);
    talk = { conv, self, scene: sceneNumber };
    title.textContent = !conv ? "What are you thinking?" : self ? `You, to ${CHARS[conv.id].name}` : CHARS[kind].name;
    const last = conv?.history.filter((turn) => turn.role === "assistant").at(-1);
    reply.textContent = last ? last.content : "";
    input.value = "";
    input.placeholder = conv ? "Say something…" : "Type a thought…";
    sendButton.textContent = conv ? "Say" : "Keep";
    panel.hidden = false;
    pointAt(kind);
    reply.scrollTop = 0;
    input.focus({ preventScroll: true });
  }

  function close() {
    panel.hidden = true;
    talk = null;
  }

  // Without the AI: a reaction to what was said, or else something this character would say.
  function writtenReply(id, text) {
    return Script.react(id, text) || Script.smallTalk(id);
  }

  async function send(text) {
    if (!agentBusy || !talk.conv) S.play.picture.push(text.length);
    const { conv, scene } = talk;

    if (!conv) {
      S.thoughts.push({ who: "On your own", text, told: false });
      record("rose", "thought", text);
      addLine("thought", text);
      if (DISTRESS.test(text)) showSupport();
      reply.textContent = `You think: "${text}"`;
      input.value = "";
      return;
    }
    if (agentBusy) {
      reply.textContent = "(They're still thinking. Try again in a moment.)";
      return; // what was typed stays in the box
    }

    waiting = true;
    controls.inert = true; // the story waits for the answer
    sendButton.disabled = true;
    input.value = "";
    reply.textContent = "…";
    playerSays(conv, text);
    try {
      const answer = (await askAgent(conv)) || writtenReply(conv.id, text);
      noteOffline();
      if (scene !== sceneNumber) return; // the story has moved somewhere else meanwhile
      says(conv, answer);
      reply.textContent = answer;
      reply.scrollTop = 0;
    } finally {
      waiting = false;
      controls.inert = false;
      sendButton.disabled = false;
    }
    if (!panel.hidden) input.focus({ preventScroll: true });
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const text = input.value.trim();
    if (text && talk && !waiting) send(text);
  });
  $("#picture-chat-close").addEventListener("click", close);
  panel.addEventListener("keydown", (event) => {
    if (event.key === "Escape") close();
  });

  return {
    open,
    close,
    isOpen: () => !panel.hidden,
    reset() {
      ownConvs.clear();
      close();
    },
  };
})();
