// Buzzword Meter: counts corporate buzzwords on a Lever job posting page,
// highlights every match in place, folds in the user's own words from
// chrome.storage, saves each posting's score for the popup's company
// ranking, and displays the plain-English explanation that background.js
// fetches when the user right-clicks a selection.
(function () {
  // Built-in words and phrases to look for (checked case-insensitively).
  // The user can add more from the popup; those are merged in at runtime.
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

  // Never touch the contents of these tags while highlighting.
  const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'INPUT']);

  function escapeRegExp(text) {
    return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  // Longest phrases first so multi-word matches win over short substrings.
  function buildRegex(words) {
    const unique = [...new Set(words.map(w => w.trim().toLowerCase()).filter(Boolean))];
    if (!unique.length) return null;
    const pattern = unique.sort((a, b) => b.length - a.length).map(escapeRegExp).join('|');
    return new RegExp(`\\b(${pattern})\\b`, 'gi');
  }

  async function getCustomWords() {
    try {
      const { customWords } = await chrome.storage.sync.get({ customWords: [] });
      return Array.isArray(customWords) ? customWords : [];
    } catch {
      return [];
    }
  }

  // Collects text nodes under root that contain at least one match, so we
  // can wrap them afterward without a live TreeWalker fighting DOM edits.
  function collectMatchingTextNodes(root, regex) {
    const nodes = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const parent = node.parentElement;
        if (!parent || SKIP_TAGS.has(parent.tagName)) return NodeFilter.FILTER_REJECT;
        regex.lastIndex = 0; // global regex .test() is stateful; reset each time
        return regex.test(node.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
      }
    });
    let node;
    while ((node = walker.nextNode())) nodes.push(node);
    return nodes;
  }

  // Wraps every match in <mark class="buzzword-hit">, tallying a per-word
  // count as it goes, and returns that tally.
  function highlightAndCount(root, regex) {
    const counts = new Map();
    if (!regex) return counts;
    const nodes = collectMatchingTextNodes(root, regex);
    for (const node of nodes) {
      const text = node.nodeValue;
      regex.lastIndex = 0;
      const matches = [...text.matchAll(regex)];
      if (!matches.length) continue;

      const frag = document.createDocumentFragment();
      let cursor = 0;
      for (const match of matches) {
        const word = match[0];
        const key = word.toLowerCase();
        counts.set(key, (counts.get(key) || 0) + 1);
        if (match.index > cursor) frag.append(text.slice(cursor, match.index));
        const mark = document.createElement('mark');
        mark.className = 'buzzword-hit';
        mark.textContent = word;
        frag.append(mark);
        cursor = match.index + word.length;
      }
      if (cursor < text.length) frag.append(text.slice(cursor));
      node.replaceWith(frag);
    }
    return counts;
  }

  function addBanner(total, counts) {
    const banner = document.createElement('div');
    banner.id = 'buzzword-meter-banner';

    const summary = document.createElement('div');
    summary.className = 'bm-summary';
    summary.textContent =
      `Buzzword Meter: ${total} buzzword${total === 1 ? '' : 's'} found in this posting`;
    banner.append(summary);

    if (total > 0) {
      const details = document.createElement('details');
      details.className = 'bm-breakdown';
      const toggle = document.createElement('summary');
      toggle.textContent = 'Show breakdown by word';
      details.append(toggle);

      const list = document.createElement('ul');
      [...counts.entries()]
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .forEach(([word, count]) => {
          const li = document.createElement('li');
          li.textContent = `${word}: ${count}`;
          list.append(li);
        });
      details.append(list);
      banner.append(details);
    }

    document.body.prepend(banner);
  }

  // Lever posting titles are usually "Company - Job Title"; fall back to
  // the URL slug (jobs.lever.co/<company>/...) when that isn't the case.
  function getCompanyName() {
    const titleParts = document.title.split(' - ').map(s => s.trim()).filter(Boolean);
    if (titleParts.length > 1) return titleParts[0];
    const slug = location.pathname.split('/').filter(Boolean)[0];
    if (slug) return slug.replace(/[-_]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
    return 'Unknown Company';
  }

  function getJobTitle() {
    const heading = document.querySelector('.posting-headline h2, h2');
    if (heading && heading.textContent.trim()) return heading.textContent.trim();
    const titleParts = document.title.split(' - ').map(s => s.trim()).filter(Boolean);
    return titleParts.length > 1 ? titleParts.slice(1).join(' - ') : (titleParts[0] || 'Untitled posting');
  }

  // Saves (or updates) this posting's score so the popup can rank companies
  // highest-score first. Keyed by URL so revisiting a posting updates it
  // instead of adding a duplicate row.
  async function saveCompanyScore(total) {
    try {
      const url = location.href;
      const { postings } = await chrome.storage.local.get({ postings: [] });
      const next = (Array.isArray(postings) ? postings : []).filter(p => p.url !== url);
      next.push({
        company: getCompanyName(),
        title: getJobTitle(),
        url,
        score: total,
        date: new Date().toISOString()
      });
      await chrome.storage.local.set({ postings: next });
    } catch (err) {
      console.warn('Buzzword Meter: could not save company score', err);
    }
  }

  // --- "Plain English" explanation bubble, filled in by background.js ---

  let lastSelectionRect = null;
  let explainBubble = null;

  // Selection is still available when the context menu opens; the message
  // with the actual explanation arrives later, after the fetch resolves.
  document.addEventListener('contextmenu', () => {
    const selection = window.getSelection();
    if (selection && selection.rangeCount && !selection.isCollapsed) {
      lastSelectionRect = selection.getRangeAt(0).getBoundingClientRect();
    }
  });

  function showExplainBubble(text, { loading = false } = {}) {
    if (!explainBubble) {
      explainBubble = document.createElement('div');
      explainBubble.id = 'buzzword-meter-explain';

      const closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.className = 'bm-explain-close';
      closeBtn.textContent = '\u00d7';
      closeBtn.setAttribute('aria-label', 'Close explanation');
      closeBtn.addEventListener('click', () => {
        explainBubble.remove();
        explainBubble = null;
      });

      const body = document.createElement('div');
      body.className = 'bm-explain-body';

      explainBubble.append(closeBtn, body);
      document.body.append(explainBubble);
    }

    explainBubble.classList.toggle('bm-explain-loading', loading);
    explainBubble.querySelector('.bm-explain-body').textContent = text;

    if (lastSelectionRect && lastSelectionRect.width) {
      explainBubble.style.top = `${Math.max(8, lastSelectionRect.bottom + 8)}px`;
      explainBubble.style.left = `${Math.max(8, lastSelectionRect.left)}px`;
    } else {
      explainBubble.style.top = '60px';
      explainBubble.style.left = '20px';
    }
  }

  chrome.runtime.onMessage.addListener((message) => {
    if (message?.type === 'buzzword-meter:explain-loading') {
      showExplainBubble('Thinking…', { loading: true });
    } else if (message?.type === 'buzzword-meter:explain-result') {
      showExplainBubble(message.error ? `Error: ${message.error}` : message.explanation);
    }
  });

  // --- Run the count/highlight/save pipeline ---

  (async function run() {
    // Read custom words and build the regex before touching the DOM, so
    // the banner's own text is never picked up by the count.
    const customWords = await getCustomWords();
    const regex = buildRegex([...DEFAULT_BUZZWORDS, ...customWords]);
    const counts = highlightAndCount(document.body, regex);
    const total = [...counts.values()].reduce((sum, n) => sum + n, 0);

    addBanner(total, counts);
    saveCompanyScore(total);
  })();
})();
