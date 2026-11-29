// Buzzword Meter background service worker: adds a right-click menu item
// on selected text ("Plain English") and asks the course's existing
// /api/ask endpoint (see ../api/ask.js and ../ai-chat.html) to explain it,
// then relays the answer to content.js so it can show a bubble on the page.
const ASK_ENDPOINT = 'https://oim3690-tau.vercel.app/api/ask';
const MENU_ID = 'buzzword-meter-explain';

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: MENU_ID,
    title: 'Explain in Plain English (Buzzword Meter)',
    contexts: ['selection'],
    documentUrlPatterns: ['https://jobs.lever.co/*']
  });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== MENU_ID || !tab?.id) return;

  const selection = (info.selectionText || '').trim();
  if (!selection) return;

  // Show a "Thinking…" bubble immediately; the real answer replaces it
  // once the fetch below resolves.
  chrome.tabs.sendMessage(tab.id, { type: 'buzzword-meter:explain-loading' });

  try {
    const prompt =
      'Explain the following sentence from a job posting in plain, ' +
      'simple English, in 2-3 short sentences. Avoid jargon.\n\n' +
      `Sentence: "${selection}"`;

    const response = await fetch(ASK_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: [{ role: 'user', content: prompt }] }),
      signal: AbortSignal.timeout(45000)
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data?.error?.message || `Request failed (${response.status}).`);
    }

    const text = (data.output ?? [])
      .filter(item => item.type === 'message')
      .flatMap(item => item.content ?? [])
      .filter(part => part.type === 'output_text')
      .map(part => part.text)
      .join('\n')
      .trim();

    chrome.tabs.sendMessage(tab.id, {
      type: 'buzzword-meter:explain-result',
      explanation: text || 'No explanation was returned.'
    });
  } catch (error) {
    const message =
      error.name === 'TimeoutError' || error.name === 'AbortError'
        ? 'The request took too long. Please try again.'
        : error.message || 'Could not reach the explanation service.';
    chrome.tabs.sendMessage(tab.id, { type: 'buzzword-meter:explain-result', error: message });
  }
});
