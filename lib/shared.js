const path = require('path');
const fs = require('fs');

const ROOT = path.join(__dirname, '..');
const DATA_FILE = path.join(ROOT, 'data', 'stories.json');

const CATEGORIES = [
  { value: 'all', label: 'Tout' },
  { value: 'histoire', label: 'Histoires' },
  { value: 'blague', label: 'Blagues' },
  { value: 'pensee', label: 'Pensées' },
  { value: 'sigma', label: 'Sigma' },
  { value: 'conseil', label: 'Conseils' },
  { value: 'recit', label: 'Récits' },
  { value: 'poeme', label: 'Poèmes' }
];

// ---------- Données ----------
function loadStories() {
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    return JSON.parse(raw);
  } catch (err) {
    console.error('Erreur lecture data/stories.json :', err.message);
    return [];
  }
}

function saveStories(stories) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(stories, null, 2), 'utf8');
}

// ---------- Utilitaires ----------
function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function slugify(text, existingIds = []) {
  let base = String(text)
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '') || 'histoire';
  let id = base;
  let n = 2;
  while (existingIds.includes(id)) { id = `${base}-${n}`; n++; }
  return id;
}

function safeJsonForScript(data) {
  // évite qu'un </script> ou des caractères unicode ne cassent la page
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

// ---------- Menu (trois barres, en haut à gauche) ----------
function menuMarkup(activeCategory) {
  const links = CATEGORIES.map(c => {
    const href = c.value === 'all' ? '/' : `/?category=${c.value}`;
    const isActive = (activeCategory || 'all') === c.value;
    return `<a href="${href}"${isActive ? ' class="active"' : ''}>${escapeHtml(c.label)}</a>`;
  }).join('\n      ');

  return `
  <button class="menu-toggle" id="menuToggle" aria-label="Ouvrir le menu" aria-expanded="false">
    <i class="fa-solid fa-bars"></i>
  </button>
  <div class="menu-overlay" id="menuOverlay"></div>
  <aside class="menu-panel" id="menuPanel">
    <button class="menu-close" id="menuClose" aria-label="Fermer le menu"><i class="fa-solid fa-xmark"></i></button>
    <h2>Influrence</h2>
    <p class="menu-subtitle">Des histoires, des pensées, des émotions</p>
    <nav>
      ${links}
    </nav>
  </aside>`;
}

// ---------- Gabarit de page ----------
function pageShell({ title = 'Influrence', body, head = '', includeMenu = true, activeCategory = 'all' }) {
  return `<!doctype html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(title)}</title>
  <link rel="icon" href="/assets/icons/favicon.ico" sizes="32x32">
  <link rel="icon" href="/assets/icons/icon-512.png" type="image/png" sizes="512x512">
  <link rel="apple-touch-icon" href="/assets/icons/apple-touch-icon.png">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Cinzel:wght@400;600;700&family=Poppins:wght@300;400;500;600&family=Cormorant+Garamond:wght@400;600&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.7.2/css/all.min.css">
  <link rel="stylesheet" href="/style.css">
  ${includeMenu ? '<link rel="stylesheet" href="/menu/menu.css">' : ''}
  ${head}
</head>
<body>
  <div id="stars"></div>
  <div id="shooting-stars"></div>
  <div id="particles"></div>
  ${includeMenu ? menuMarkup(activeCategory) : ''}
  ${body}
  ${includeMenu ? '<script src="/menu/menu.js"></script>' : ''}
</body>
</html>`;
}

module.exports = {
  ROOT,
  DATA_FILE,
  CATEGORIES,
  loadStories,
  saveStories,
  escapeHtml,
  slugify,
  safeJsonForScript,
  menuMarkup,
  pageShell
};
