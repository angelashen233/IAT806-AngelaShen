// webllm.js: chat(prompt) runs the model inside the browser tab. Nothing to install.
// The first time, the page downloads the model (about 1 GB) and shows the progress.
// After that it's saved in the browser, and it starts in a few seconds. Needs Chrome or Edge.

import * as webllm from "https://esm.run/@mlc-ai/web-llm@0.2.89";

// If the tab is too slow or crashes, this is already the smallest model worth using.
const MODEL = "Llama-3.2-1B-Instruct-q4f16_1-MLC";

let engine = null; // the model, once it's loaded

// Shows the download and loading progress in the model bar (#model-status), if the page has one.
function showProgress(text) {
  const status = document.querySelector("#model-status");
  if (status) status.textContent = text;
}

async function chat(prompt) {
  if (!navigator.gpu) throw new Error("WebLLM needs WebGPU: use Chrome or Edge on a laptop.");
  // load the model the first time only; a second call while it's loading waits for the same one
  engine ??= webllm.CreateMLCEngine(MODEL, {
    initProgressCallback: (report) => showProgress(`Loading the model: ${Math.round(report.progress * 100)}%`),
  });
  const ready = await engine;
  showProgress("");
  const reply = await ready.chat.completions.create({
    messages: [{ role: "user", content: prompt }],
    max_tokens: 200, // stops a small model that won't stop talking
  });
  return reply.choices[0].message.content;
}

// This file is a module, so chat() has to be put on window for the other scripts to find it.
window.chat = chat;
window.CHAT_INFO = { way: "WebLLM", model: MODEL, needsKey: false, local: true, small: true };
