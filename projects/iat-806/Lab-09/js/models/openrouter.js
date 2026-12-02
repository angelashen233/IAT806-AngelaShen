// openrouter.js: chat(prompt) runs the model on OpenRouter's computers, like agent.js in class.
// The key comes from the key box on the page, never from this file: the site is public on GitHub.

const API_URL = "https://openrouter.ai/api/v1/chat/completions";
const MODEL = "nvidia/nemotron-3.5-super-vl:free";

async function chat(prompt) {
  const key = document.querySelector("#key").value.trim();
  if (!key) throw new Error("Paste your OpenRouter key in the key box first.");

  const response = await fetch(API_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: MODEL,
      messages: [{ role: "user", content: prompt }],
    }),
    signal: AbortSignal.timeout(90_000), // the free models can be slow when they're busy
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error?.message || `OpenRouter error ${response.status}`);
  return data.choices[0].message.content;
}

// So the page can say which model is answering, and show the key box.
window.CHAT_INFO = { way: "OpenRouter", model: MODEL, needsKey: true, local: false };
