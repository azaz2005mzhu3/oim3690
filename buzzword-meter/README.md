# Buzzword Meter

A Chrome extension (Manifest V3, plain JavaScript, no frameworks/CDN) for
[Lever](https://jobs.lever.co) job postings. Being built stage by stage
for a class assignment; see the stage-by-stage log below for what's done
and what's still pending real Chrome testing.

> **Note on history:** an earlier version of this folder (from a previous
> assignment) also added a custom-word list, a company-ranking popup, and
> a right-click "Explain in Plain English" menu. Those features are out of
> scope for this assignment and were removed to keep the extension focused
> on exactly what's described below (see Stage 0 cleanup note).

## Current scope (Stage 1 + Stage 2)

1. **Count buzzwords** — `content.js` scans the job posting's body text for
   a built-in list of buzzwords/phrases and shows the total in a banner at
   the top of the page.
2. **Highlight them** *(Pick a Direction choice for this assignment)* —
   every match is wrapped in `<mark>` in the posting text, and the banner
   shows a per-word breakdown next to the total.

Stage 3+ (confirming the course's Ask AI backend, adding a popup button
that explains selected text, the `host_permissions` experiment, and
personalizing the prompt for job requirements) will be added in later
stages of this same folder — see the root [README.md](../README.md) and
this file's "Stage log" section as each stage is completed.

## Files

- [manifest.json](./manifest.json) — Manifest V3. Only `content_scripts`
  for now (`matches: ["https://jobs.lever.co/*"]`); no extra permissions,
  no `host_permissions`, no background script, no popup — because nothing
  in Stage 1/2 needs them. Stage 4 will add a popup (`action`) and
  `host_permissions` for the course's Vercel API, explained when that's
  built.
- [content.js](./content.js) — defines `DEFAULT_BUZZWORDS`, finds the
  posting's own body (`.posting-page` on Lever, with a fallback + console
  warning if that's not found), counts matches, highlights each one with
  `<mark class="buzzword-hit">`, and inserts the banner (total + per-word
  breakdown) at the very top of `<body>`.
- [content.css](./content.css) — styles the banner, breakdown list, and
  `mark.buzzword-hit` highlight. `position: static` keeps the banner in
  normal page flow (pushes content down instead of covering it).

## Counting rules

- **Case-insensitive**: "Synergy", "SYNERGY", and "synergy" all count as
  the same word.
- **Whole word/phrase only**: the regex uses `\b...\b` (word boundaries),
  so `"class"` will **not** match inside `"classic"`, and `"ninja"` will
  **not** match inside `"ninjas"` (unless `"ninjas"` is also in the list).
- **Phrases**: multi-word entries like `"fast-paced"` or
  `"think outside the box"` are matched as that exact phrase, not as
  separate words.
- **Hyphenated words**: `\b` treats the hyphen as a boundary character, so
  `"self-starter"` is matched as one phrase token, not two words glued
  together.
- **Overlap**: the word list is sorted longest-first before building the
  regex, so a longer phrase always wins over a shorter word that's part of
  it (e.g. `"wear many hats"` is tried before a bare `"wear"` would be).
  Each character of the text is only ever claimed by one match (tracked via
  `match.index`/`cursor`), so the same text can't be counted twice.
- **No matches**: if nothing in the list appears on the page, the banner
  shows `0`.

## How to load it

1. Save all files in this folder.
2. Open `chrome://extensions`.
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and select this `buzzword-meter` folder.

## manifest.json walkthrough

- `manifest_version` is on **line 2**, value `3` (Manifest V3, as required).
- `content_scripts[0].matches` is on **line 7**, value
  `["https://jobs.lever.co/*"]`.
- This means `content.js`/`content.css` only run on pages whose URL starts
  with `https://jobs.lever.co/` — any path after that (e.g.
  `/spotify/<job-id>`) still matches, because `*` matches anything. Pages
  on other domains (even ones related to the same company, like
  `lifeatspotify.com`) do **not** match and never get the content script.

## Predictions vs. actual results

| Test | Prediction (before testing) | Actual result |
|---|---|---|
| `https://jobs.lever.co/spotify/...` (a real posting page under this path) | Content script **should run** — banner appears at the top. | Pending — waiting for your Chrome test. |
| `https://www.lifeatspotify.com/jobs` | Does **not** match `https://jobs.lever.co/*` — content script should **not** run, no banner. | Pending — waiting for your Chrome test. |

## Stage log

- **Stage 0 (cleanup)**: removed `background.js`, `popup.html`,
  `popup.js`, `popup.css`, and the `storage`/`contextMenus` permissions
  that belonged to the previous assignment's extra features (custom
  words, company ranking, right-click AI menu) — not part of this
  assignment's scope. `buzzword.css` is an unused leftover file from that
  earlier version (not referenced by `manifest.json`); it will be removed
  during the Stage 7 final cleanup unless it turns out to be needed.
- **Stage 1 (basic counter)**: ✅ code written. Banner shows the total
  only (no highlighting yet — that's Stage 2). **Pending**: real Chrome
  test, adding one missing buzzword found on a real posting.
- **Stage 2 (Highlight them)**: not started yet — will add highlighting
  and the per-word breakdown after Stage 1 is verified.
- **Stage 3–7**: not started yet.

## Known limitation

If a page matches `https://jobs.lever.co/*` but isn't a single job
posting (e.g. a company's full job list page), `findPostingBody()` won't
find a `.posting-page` element and falls back to counting the whole
`<body>`. In that case the banner text explicitly says
"(could not find a single posting's body on this page)" instead of
"in this posting", so the number is never mislabeled as one job's score.
