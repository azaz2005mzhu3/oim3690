# Buzzword Meter

A Chrome extension (Manifest V3, plain JavaScript) for
[Lever](https://jobs.lever.co) job postings. It implements all four "Pick a
Direction" ideas from class:

1. **Highlight them** — every buzzword match is wrapped in a `<mark>` right
   in the posting text, and the banner's "Show breakdown by word" panel
   lists how many times each word/phrase appeared.
2. **Your own words** — the popup has an "Add" box to save your own
   buzzwords/phrases with `chrome.storage.sync`; they're merged with the
   built-in list and counted and highlighted the same way.
3. **Rank the companies** — every posting you open is scored and saved
   (company, job title, URL, score) with `chrome.storage.local`; the popup
   lists them highest-score first.
4. **Plain English** — select any sentence on a posting, right-click, and
   choose **Explain in Plain English (Buzzword Meter)**. A bubble near the
   selection shows the model's explanation.

## Files

- [manifest.json](./manifest.json) — Manifest V3. `content_scripts` still
  only match `https://jobs.lever.co/*`. Adds `"storage"` and
  `"contextMenus"` permissions, `host_permissions` for the course's Vercel
  API (needed for the background service worker's cross-origin `fetch`),
  a `background.service_worker`, and a popup `action`.
- [content.js](./content.js) — merges the built-in `DEFAULT_BUZZWORDS`
  list with the user's custom words from `chrome.storage.sync`, walks the
  page's text nodes with a `TreeWalker` (skipping `<script>`/`<style>`/etc.),
  wraps every match in `<mark class="buzzword-hit">`, tallies a per-word
  count, inserts the banner (summary + breakdown), saves this posting's
  score to `chrome.storage.local` for the company ranking, and listens for
  `buzzword-meter:explain-*` messages from `background.js` to show the
  plain-English explanation bubble near the text you selected.
- [content.css](./content.css) — styles the banner (unchanged, still
  `position: static` at the very top of `<body>`), the breakdown list, the
  `mark.buzzword-hit` highlight, and the floating explanation bubble.
- [background.js](./background.js) — service worker. Creates the
  **Explain in Plain English** context menu item (shown only when text is
  selected on a `jobs.lever.co` page). On click, it sends a "loading"
  message to the tab, calls the course's existing `/api/ask` endpoint (see
  [../api/ask.js](../api/ask.js) and [../ai-chat.html](../ai-chat.html))
  with the selected sentence, then sends the result (or an error) back to
  `content.js`.
- [popup.html](./popup.html) / [popup.css](./popup.css) /
  [popup.js](./popup.js) — the toolbar popup. "My Buzzwords" adds/removes
  words in `chrome.storage.sync` (`customWords`). "Company Rankings" reads
  `chrome.storage.local` (`postings`), sorts by score descending, and links
  back to each posting; "Clear rankings" empties that list.

## How to load it

1. Open `chrome://extensions`.
2. Turn on **Developer mode** (top right).
3. Click **Load unpacked** and select this `buzzword-meter` folder.

## How to test it

1. Open any posting on `https://jobs.lever.co/...` (search
   "site:jobs.lever.co" for a live listing, since postings change often).
2. **Highlight them**: confirm a yellow banner at the very top reads
   `Buzzword Meter: N buzzwords found in this posting`, buzzwords in the
   posting body are visibly highlighted, and "Show breakdown by word"
   lists each matched word with its count.
3. **Your own words**: open the extension popup, add a word that appears
   in the current posting (e.g. a common phrase from it), reload the
   posting tab, and confirm the count/highlighting now include it.
4. **Rank the companies**: open two or three different postings, then open
   the popup's "Company Rankings" — confirm each shows up with its score,
   sorted highest first, and that the link opens the right posting.
   "Clear rankings" should empty the list.
5. **Plain English**: select a sentence in the posting, right-click, choose
   **Explain in Plain English (Buzzword Meter)**, confirm a "Thinking…"
   bubble appears near the selection and is replaced by an explanation (or
   a readable error if the API call fails). Close it with the `×` button.
6. Click links, buttons, and try the application form on the page to
   confirm nothing is broken or covered by the banner/bubble.
7. Visit a non-Lever site and confirm the content script does not run
   there (no banner, no console errors).
