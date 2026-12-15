// Small Gemini API helpers using fetch (no extra npm package needed).
// Needs GEMINI_API_KEY in server/.env (and on Render). Never send this key to the browser.

const BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const EMBED_MODEL = process.env.GEMINI_EMBED_MODEL || 'gemini-embedding-001';
export const EMBED_DIMS = 768; // must match numDimensions in the Atlas vector index

const key = () => {
  const k = process.env.GEMINI_API_KEY;
  if (!k) throw Object.assign(new Error('GEMINI_API_KEY is missing in server/.env'), { status: 503 });
  return k;
};

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// Calls Gemini. If Google is busy (500/503), waits and tries again, up to 3 times.
async function call(model, method, body) {
  for (let attempt = 1; ; attempt += 1) {
    const res = await fetch(`${BASE}/${model}:${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key() },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(25_000),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) return data;

    const msg = data?.error?.message || `Gemini error ${res.status}`;
    console.error(`Gemini: ${res.status} ${msg}${attempt < 3 && res.status >= 500 ? ' (trying again)' : ''}`);
    if (res.status >= 500 && attempt < 3) {
      await wait(attempt * 1500); // 1.5 s, then 3 s
      continue;
    }
    // 429 = free quota used up for now; 5xx = Google busy
    const busy = res.status === 429 || res.status >= 500;
    throw Object.assign(new Error(busy ? 'The assistant is busy right now. Please try again in a minute.' : 'The assistant is not available right now.'), { status: 503 });
  }
}

// Turns text into a list of numbers. Use task 'RETRIEVAL_DOCUMENT' for knowledge, 'RETRIEVAL_QUERY' for questions.
export async function embed(text, task = 'RETRIEVAL_DOCUMENT') {
  const data = await call(EMBED_MODEL, 'embedContent', {
    model: `models/${EMBED_MODEL}`,
    content: { parts: [{ text: String(text).slice(0, 6000) }] },
    taskType: task,
    outputDimensionality: EMBED_DIMS,
  });
  const values = data?.embedding?.values;
  if (!Array.isArray(values) || values.length !== EMBED_DIMS) throw Object.assign(new Error('Could not read the embedding'), { status: 503 });
  return normalize(values);
}

// Asks Gemini for a JSON reply. Returns the parsed object.
export async function generateJSON({ system, prompt, maxTokens = 2048 }) {
  const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
  const data = await call(model, 'generateContent', {
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: { responseMimeType: 'application/json', temperature: 0.2, maxOutputTokens: maxTokens },
  });
  const text = (data?.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('');
  try {
    return JSON.parse(text);
  } catch {
    throw Object.assign(new Error('The assistant gave an unclear reply. Please ask again.'), { status: 503 });
  }
}

// Unit length, so cosine similarity = dot product
export function normalize(v) {
  const len = Math.sqrt(v.reduce((s, x) => s + x * x, 0)) || 1;
  return v.map((x) => x / len);
}

export function cosine(a, b) {
  let s = 0;
  for (let i = 0; i < a.length; i += 1) s += a[i] * b[i];
  return s;
}
