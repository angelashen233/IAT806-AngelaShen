// ollama.js: chat(prompt) runs the model on your own computer, in the Ollama app.
// Same as openrouter.js, except the URL is localhost (your computer) and there's no key.
// Open the Ollama app first, and check http://localhost:11434 says "Ollama is running".

const API_URL = "http://localhost:11434/api/chat";
// Change this to any model in `ollama list`. qwen3:8b stays in character but can take 20 to 50 seconds;
// 1b models (llama3.2:1b, or the lab's gemma3:1b) are quick, but often can't follow the format.
const MODEL = "qwen3:8b";

async function chat(prompt) {
  const response = await fetch(API_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: MODEL,
      messages: [{ role: "user", content: prompt }],
      stream: false, // one whole answer, not word by word
      think: false, // models like qwen3 otherwise think for a long time first
      options: { num_predict: 200 }, // stops a small model that won't stop talking
    }),
    signal: AbortSignal.timeout(120_000), // the first answer is slow, while the model loads
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || `Ollama error ${response.status}`);
  return data.message.content;
}

// small: models up to about 3b get a shorter prompt (prompt.js).
window.CHAT_INFO = { way: "Ollama", model: MODEL, needsKey: false, local: true, small: /:(0\.\d+|[1-3](\.\d+)?)b/.test(MODEL) };
