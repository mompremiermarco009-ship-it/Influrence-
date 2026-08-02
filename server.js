const express = require('express');
const path = require('path');
const {
  CATEGORIES,
  loadStories,
  escapeHtml,
  safeJsonForScript,
  pageShell
} = require('./lib/shared');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.static(__dirname));

// ---------- Hub ----------
app.get('/', (req, res) => {
  const stories = loadStories();
  const requested = req.query.category;
  const activeCategory = CATEGORIES.some(c => c.value === requested) ? requested : 'all';
  const activeLabel = CATEGORIES.find(c => c.value === activeCategory)?.label;

  const cards = stories.length
    ? stories
        .filter(s => activeCategory === 'all' || s.category === activeCategory)
        .map(s => `
    <a href="/story/${encodeURIComponent(s.id)}" class="story-card" data-category="${escapeHtml(s.category)}">
      <img src="${escapeHtml(s.cover)}" alt="${escapeHtml(s.title)}" loading="lazy">
      <div class="story-card-content">
        <h2>${escapeHtml(s.title)}</h2>
        <p class="author">par ${escapeHtml(s.author)}</p>
        <p>${escapeHtml(s.description)}</p>
      </div>
    </a>`).join('\n')
    : '';

  const emptyState = !stories.length
    ? `<div class="empty-state"><p>Aucune histoire publiée pour le moment.</p></div>`
    : (activeCategory !== 'all' && !stories.some(s => s.category === activeCategory)
        ? `<div class="empty-state"><p>Aucune histoire dans « ${escapeHtml(activeLabel)} » pour le moment.</p></div>`
        : '');

  const filterNote = activeCategory !== 'all'
    ? `<p class="page-subtitle" style="margin-top:-10px;font-size:1rem"><a href="/" class="back-link"><i class="fa-solid fa-arrow-left"></i> Tout voir</a> · ${escapeHtml(activeLabel)}</p>`
    : '';

  const body = `
  <h1 class="page-title">✨ Influrence</h1>
  <p class="page-subtitle">Des histoires, des pensées, des émotions</p>
  ${filterNote}

  <div class="stories-grid">
    ${cards}${emptyState}
  </div>

  <footer>
    <div class="footer-content">
      <h2>Influrence</h2>
      <p>Des récits qui touchent l'âme.</p>
      <small>© Marco 2026</small>
    </div>
  </footer>`;

  res.send(pageShell({ title: 'Influrence', body, activeCategory }));
});

// ---------- Story reader ----------
app.get('/story/:id', (req, res) => {
  const stories = loadStories();
  const story = stories.find(s => s.id === req.params.id);
  if (!story) {
    return res.status(404).send(pageShell({
      title: 'Introuvable — Influrence',
      body: `<div class="admin-wrap"><div class="admin-card"><h2>Histoire introuvable</h2><p>Retour au <a href="/" style="color:#ff9ac2">hub</a>.</p></div></div>`
    }));
  }

  const musicTag = story.music
    ? `<audio id="musicPlayer" loop><source src="${escapeHtml(story.music)}" type="audio/mpeg"></audio>
  <button id="musicButton"><i class="fa-solid fa-music"></i></button>`
    : '';

  const body = `
  <a href="/" class="back-button" aria-label="Retour au hub"><i class="fa-solid fa-arrow-left"></i></a>

  <div id="loader">
    <div class="loader-content">
      <h1 class="loader-title">${escapeHtml(story.title)}</h1>
      <p class="loader-author">par ${escapeHtml(story.author)}</p>
      <p class="loader-dedication">${escapeHtml(story.dedication || '')}</p>
      <div class="loader-line"></div>
      <p class="loader-text">${escapeHtml(story.description || '')}</p>
      <button id="startStory">Commencer</button>
    </div>
  </div>

  ${musicTag}

  <div id="progressContainer">
    <div id="progressBar"></div>
  </div>

  <main id="book" class="hidden">
    <header class="chapter-header">
      <span id="chapter-number">Chapitre 1</span>
      <h1 id="chapter-title"></h1>
      <p id="chapter-quote"></p>
    </header>
    <section class="chapter-image">
      <img id="chapter-image" src="" alt="Illustration" decoding="async">
    </section>
    <section id="chapter-content"></section>
    <div class="navigation">
      <button id="prev"><i class="fa-solid fa-arrow-left"></i> Précédent</button>
      <button id="next">Suivant <i class="fa-solid fa-arrow-right"></i></button>
    </div>
  </main>

  <footer>
    <div class="footer-content">
      <h2>${escapeHtml(story.title)}</h2>
      <p>${escapeHtml(story.description || '')}</p>
      <small>© Marco 2026</small>
    </div>
  </footer>

  <script>window.__STORY__ = ${safeJsonForScript(story)};</script>
  <script src="/reader.js"></script>`;

  res.send(pageShell({ title: `${story.title} — Influrence`, body }));
});

// ---------- 404 ----------
app.use((req, res) => {
  res.status(404).send(pageShell({
    title: 'Page introuvable — Influrence',
    body: `<div class="admin-wrap"><div class="admin-card"><h2>404</h2><p>Cette page n'existe pas. <a href="/" style="color:#ff9ac2">Retour au hub</a>.</p></div></div>`
  }));
});

app.listen(PORT, () => {
  console.log(`🚀 Influrence en ligne sur http://localhost:${PORT}`);
});
