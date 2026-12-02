// Buzzword Meter (Stage 1): counts corporate buzzwords in a Lever job
// posting's body text and shows the total in a banner at the top of the
// page. Highlighting each match and showing a per-word breakdown is added
// in Stage 2.
//
// Counting rules:
// - Case-insensitive: "Synergy", "SYNERGY" and "synergy" all count.
// - Whole-word/whole-phrase only: regex word boundaries (\b...\b) mean a
//   word like "class" will NOT match inside "classic", and "ninja" will
//   NOT match inside "ninjas" unless "ninjas" is also in the list.
// - Multi-word phrases (e.g. "fast-paced", "think outside the box") are
//   matched as that exact phrase, not as separate single words.
// - Longer phrases are matched before shorter ones so a phrase always wins
//   over a shorter word that happens to be part of it (no double count).
// - Each match is counted once; matches never overlap because every match
//   is removed from the search before continuing (via match.index/cursor).
(function () {
  // Built-in words and phrases to look for (checked case-insensitively).
  // Edit this array to add or remove buzzwords.
  const DEFAULT_BUZZWORDS = [
    'synergy', 'synergize', 'synergies', 'rockstar', 'ninja', 'guru',
    'disruptive', 'disruptor', 'self-starter', 'go-getter', 'fast-paced',
    'wear many hats', 'detail-oriented', 'team player',
    'think outside the box', 'hit the ground running', 'dynamic',
    'passionate', 'results-driven', 'proactive', 'innovative',
    'cutting-edge', 'best-in-class', 'world-class', 'game-changer',
    'thought leader', 'value-add', 'bandwidth', 'low-hanging fruit',
    'circle back', 'leverage', 'scalable', 'growth mindset', 'culture fit',
    'unicorn', 'move the needle', 'mission-critical', 'bleeding-edge',
    'empower', 'holistic', 'ecosystem', 'seamless', 'agile'
  ];

  const BANNER_ID = 'buzzword-meter-banner';

  function escapeRegExp(text) {
    return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  // Longest phrases first so multi-word matches win over short substrings
  // (e.g. "wear many hats" is tried before "wear").
  function buildRegex(words) {
    const unique = [...new Set(words.map(w => w.trim().toLowerCase()).filter(Boolean))];
    if (!unique.length) return null;
    const pattern = unique.sort((a, b) => b.length - a.length).map(escapeRegExp).join('|');
    return new RegExp(`\\b(${pattern})\\b`, 'gi');
  }

  // Tries to find the job posting's own body text, separate from the rest
  // of the page (header logo, "similar jobs" list, etc.). Lever's posting
  // page wraps the whole posting (title, requirements, apply form) in a
  // ".posting-page" container. Selectors are tried in priority order, one
  // at a time, instead of a single comma-separated query: the page header
  // also carries a generic ".section-wrapper" class and appears earlier in
  // the DOM, so a combined selector would incorrectly match the header
  // first. Falls back to <body> (and warns) if no known container is
  // found, so we never silently mislabel a whole job-list page's total as
  // a single posting's score.
  function findPostingBody() {
    const selectors = ['.posting-page', '.posting'];
    for (const selector of selectors) {
      const el = document.querySelector(selector);
      if (el) return { root: el, found: true };
    }
    console.warn(
      'Buzzword Meter: could not find a specific job posting body on this ' +
      'page (expected a Lever posting). Counting the whole page instead; ' +
      'the total may not represent a single posting.'
    );
    return { root: document.body, found: false };
  }

  // Counts every match under root WITHOUT touching the DOM (Stage 1 only
  // needs a total; Stage 2 adds the highlighting pass).
  function countMatches(root, regex) {
    if (!regex) return 0;
    let total = 0;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      regex.lastIndex = 0;
      const matches = node.nodeValue.match(regex);
      if (matches) total += matches.length;
    }
    return total;
  }

  function addBanner(total, bodyFound) {
    if (document.getElementById(BANNER_ID)) return; // never insert a second banner

    const banner = document.createElement('div');
    banner.id = BANNER_ID;
    banner.textContent = bodyFound
      ? `Buzzword Meter: ${total} buzzword${total === 1 ? '' : 's'} found in this posting`
      : `Buzzword Meter: ${total} buzzword${total === 1 ? '' : 's'} found ` +
        `(could not find a single posting's body on this page)`;

    document.body.prepend(banner);
  }

  // Read the posting body and count BEFORE inserting the banner, so the
  // banner's own text is never scanned or counted.
  (function run() {
    if (document.getElementById(BANNER_ID)) return; // guard against double-injection
    const regex = buildRegex(DEFAULT_BUZZWORDS);
    const { root, found } = findPostingBody();
    const total = countMatches(root, regex);
    addBanner(total, found);
  })();
})();
