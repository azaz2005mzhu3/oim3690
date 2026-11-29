// Buzzword Meter popup: lets the user manage their own buzzwords
// (chrome.storage.sync) and shows the saved company rankings
// (chrome.storage.local), highest score first.
const wordInput = document.getElementById('wordInput');
const addWordBtn = document.getElementById('addWordBtn');
const wordList = document.getElementById('wordList');
const companyList = document.getElementById('companyList');
const clearCompaniesBtn = document.getElementById('clearCompaniesBtn');

function renderWords(words) {
  wordList.replaceChildren();
  if (!words.length) {
    const li = document.createElement('li');
    li.className = 'empty';
    li.textContent = 'No custom buzzwords yet.';
    wordList.append(li);
    return;
  }
  words.forEach((word, index) => {
    const li = document.createElement('li');
    const span = document.createElement('span');
    span.textContent = word;
    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.textContent = 'Remove';
    removeBtn.addEventListener('click', () => removeWord(index));
    li.append(span, removeBtn);
    wordList.append(li);
  });
}

async function loadCustomWords() {
  const { customWords } = await chrome.storage.sync.get({ customWords: [] });
  renderWords(Array.isArray(customWords) ? customWords : []);
}

async function addWord() {
  const raw = wordInput.value.trim().toLowerCase();
  if (!raw) return;
  const { customWords } = await chrome.storage.sync.get({ customWords: [] });
  const words = Array.isArray(customWords) ? customWords : [];
  if (words.includes(raw)) {
    wordInput.value = '';
    return;
  }
  const updated = [...words, raw];
  await chrome.storage.sync.set({ customWords: updated });
  wordInput.value = '';
  wordInput.focus();
  renderWords(updated);
}

async function removeWord(index) {
  const { customWords } = await chrome.storage.sync.get({ customWords: [] });
  const words = Array.isArray(customWords) ? customWords : [];
  const updated = words.filter((_, i) => i !== index);
  await chrome.storage.sync.set({ customWords: updated });
  renderWords(updated);
}

addWordBtn.addEventListener('click', addWord);
wordInput.addEventListener('keydown', event => {
  if (event.key === 'Enter') addWord();
});

function renderCompanies(postings) {
  companyList.replaceChildren();
  if (!postings.length) {
    const li = document.createElement('li');
    li.className = 'empty';
    li.textContent = 'Visit a Lever posting to start ranking companies.';
    companyList.append(li);
    return;
  }
  postings.forEach((posting, index) => {
    const li = document.createElement('li');

    const rank = document.createElement('span');
    rank.className = 'rank';
    rank.textContent = `#${index + 1}`;

    const link = document.createElement('a');
    link.href = posting.url;
    link.target = '_blank';
    link.rel = 'noopener';
    link.textContent = `${posting.company} — ${posting.title}`;

    const score = document.createElement('span');
    score.className = 'score';
    score.textContent = `${posting.score} buzzword${posting.score === 1 ? '' : 's'}`;

    li.append(rank, link, score);
    companyList.append(li);
  });
}

async function loadCompanies() {
  const { postings } = await chrome.storage.local.get({ postings: [] });
  const sorted = [...(Array.isArray(postings) ? postings : [])].sort((a, b) => b.score - a.score);
  renderCompanies(sorted);
}

clearCompaniesBtn.addEventListener('click', async () => {
  await chrome.storage.local.set({ postings: [] });
  loadCompanies();
});

loadCustomWords();
loadCompanies();
