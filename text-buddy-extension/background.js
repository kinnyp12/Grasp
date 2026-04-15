// ── TextBuddy Background Service Worker ──
// Handles API requests so the content script doesn't need CORS permissions.

const PROMPTS = {
  summarise: (text) =>
    `Summarise the following text in 2-4 clear, concise sentences. Be direct. No preamble.\n\n"${text}"`,

  explain: (text) =>
    `Explain the following text simply, as if to a curious 16-year-old. Use plain language. No jargon. Be concise (3-5 sentences max).\n\n"${text}"`,

  translate: (text, lang) =>
    `Translate the following text into ${lang}. Output only the translation, nothing else.\n\n"${text}"`,
};

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'AI_REQUEST') {
    handleAIRequest(message).then(sendResponse).catch((err) =>
      sendResponse({ error: err.message })
    );
    return true; // keeps the message channel open for async response
  }
});

async function handleAIRequest({ action, text, lang }) {
  // Get API key from storage
  const { apiKey } = await chrome.storage.sync.get('apiKey');

  if (!apiKey) {
    return {
      error:
        'No API key found. Click the TextBuddy icon in your toolbar to add your Anthropic API key.',
    };
  }

  // Truncate very long selections
  const truncated = text.length > 3000 ? text.slice(0, 3000) + '…' : text;

  const prompt = PROMPTS[action]
    ? PROMPTS[action](truncated, lang)
    : `Do the following with this text: ${action}.\n\n"${truncated}"`;

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-haiku-4-5-20251001', // Fast & cheap for quick tasks
      max_tokens: 512,
      messages: [{ role: 'user', content: prompt }],
    }),
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    const msg = err?.error?.message || `HTTP ${response.status}`;
    throw new Error(msg);
  }

  const data = await response.json();
  const result = data?.content?.[0]?.text || 'No response received.';
  return { result };
}
