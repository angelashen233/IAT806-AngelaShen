// ollama.js: chat(prompt) runs the model on your own computer, in the Ollama app.
// Same as openrouter.js, except the URL is localhost (your computer) and there's no key.
// Open the Ollama app first, and check http://localhost:11434 says "Ollama is running".

const API_URL = "http://localhost:11434/api/chat";
// The lab suggests gemma3:1b (`ollama pull gemma3:1b`). Change this to any model in `ollama list`.
const MODEL = "llama3.2:1b";

async function chat(prompt) {
  const response = await fetch(API_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: MODEL,
      messages: [{ role: "user", content: prompt }],
      stream: false, // one whole answer, not word by word
    }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || `Ollama error ${response.status}`);
  return data.message.content;
}

window.CHAT_INFO = { way: "Ollama", model: MODEL, needsKey: false, local: true };
