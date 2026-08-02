const express = require('express');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const { exec } = require('child_process');
const util = require('util');
const execAsync = util.promisify(exec);

const {
  ROOT,
  CATEGORIES,
  loadStories,
  saveStories,
  escapeHtml,
  slugify,
  pageShell
} = require('./lib/shared');

const app = express();
const PORT = process.env.ADMIN_PORT || 4000;
const ADMIN_KEY = process.env.ADMIN_KEY || 'change-me';

const IMAGES_UPLOAD_DIR = path.join(ROOT, 'assets', 'images', 'uploads');
const MUSIC_UPLOAD_DIR = path.join(ROOT, 'assets', 'music', 'uploads');
fs.mkdirSync(IMAGES_UPLOAD_DIR, { recursive: true });
fs.mkdirSync(MUSIC_UPLOAD_DIR, { recursive: true });

app.use(express.static(ROOT));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// ---------- Upload (multer) ----------
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, file.fieldname === 'musicFile' ? MUSIC_UPLOAD_DIR : IMAGES_UPLOAD_DIR);
  },
  filename: (req, file, cb) => {
    const safeName = file.originalname.toLowerCase().replace(/[^a-z0-9.\-]+/g, '-');
    cb(null, `${Date.now()}-${safeName}`);
  }
});
const upload = multer({ storage, limits: { fileSize: 25 * 1024 * 1024 } });

function fileFor(req, fieldname) {
  return (req.files || []).find(f => f.fieldname === fieldname);
}
function publicPathFor(file) {
  if (!file) return null;
  const rel = file.fieldname === 'musicFile' ? 'music/uploads' : 'images/uploads';
  return `/assets/${rel}/${file.filename}`;
}

// ---------- Bibliothèque d'images existantes (pour "réutiliser une image") ----------
function scanMedia() {
  const imagesDir = path.join(ROOT, 'assets', 'images');
  const results = [];
  function walk(dir, publicPrefix) {
    let entries = [];
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return; }
    for (const entry of entries) {
      if (entry.name.startsWith('.')) continue;
      const full = path.join(dir, entry.name);
      const publicPath = `${publicPrefix}/${entry.name}`;
      if (entry.isDirectory()) {
        walk(full, publicPath);
      } else if (/\.(png|jpe?g|gif|webp|svg)$/i.test(entry.name)) {
        results.push({ url: publicPath, name: entry.name });
      }
    }
  }
  walk(imagesDir, '/assets/images');
  return results.reverse(); // les plus récentes (uploads) en premier
}

// ---------- Auth ----------
function requireKey(req, res, next) {
  const key = req.query.key || req.body.key;
  if (key !== ADMIN_KEY) {
    return res.status(401).send(pageShell({
      title: 'Admin — Influrence',
      includeMenu: false,
      body: `
      <div class="admin-wrap" style="margin-top:140px">
        <div class="admin-card">
          <h2>Accès admin (local)</h2>
          ${(req.query.key || req.body.key) ? '<p class="admin-msg err">Clé incorrecte.</p>' : ''}
          <form method="GET" action="/admin">
            <label>Clé d'accès</label>
            <input type="password" name="key" required>
            <button type="submit">Entrer</button>
          </form>
        </div>
      </div>`,
      head: '<link rel="stylesheet" href="/admin-assets/admin.css">'
    }));
  }
  next();
}

// ---------- Formulaire histoire (partagé entre création et édition) ----------
function storyFormHtml({ key, actionUrl, submitLabel, story }) {
  const categoryOptions = CATEGORIES.filter(c => c.value !== 'all')
    .map(c => `<option value="${c.value}" ${story && story.category === c.value ? 'selected' : ''}>${c.label}</option>`).join('');

  const coverVal = story ? escapeHtml(story.cover || '') : '';
  const coverPreview = coverVal ? `src="${coverVal}" style="display:block"` : '';

  return `
      <form method="POST" action="${actionUrl}?key=${encodeURIComponent(key)}" enctype="multipart/form-data">
        <label>Titre</label>
        <input type="text" name="title" placeholder="Le titre de l'histoire" value="${story ? escapeHtml(story.title) : ''}" required>
        <label>Auteur</label>
        <input type="text" name="author" placeholder="Nom de l'auteur" value="${story ? escapeHtml(story.author) : ''}" required>

        <label>Catégorie</label>
        <select name="category">${categoryOptions}</select>

        <label>Dédicace</label>
        <input type="text" name="dedication" placeholder="Dédiée à..." value="${story ? escapeHtml(story.dedication || '') : ''}">

        <label>Description</label>
        <textarea name="description" placeholder="Courte description affichée sur la carte du hub" style="min-height:80px">${story ? escapeHtml(story.description || '') : ''}</textarea>

        <label>Image de couverture</label>
        <div class="image-field" id="imgfield-cover">
          <div class="image-tabs">
            <div class="image-tab active" onclick="setImageTab('cover','import')">Importer</div>
            <div class="image-tab" onclick="setImageTab('cover','reuse')">Réutiliser une image</div>
          </div>
          <label class="file-drop" id="dropzone-cover">
            <input type="file" accept="image/*" name="coverImageFile" onchange="handleUpload(this, 'cover')">
            <div class="file-drop-label"><i class="fa-solid fa-image"></i> ${story ? "Cliquer pour remplacer l'image (ou laisser vide pour garder l'actuelle)" : 'Cliquer pour importer une image (ou laisser vide pour une couverture par défaut)'}</div>
          </label>
          <div class="reuse-grid" id="reusegrid-cover"></div>
          <input type="hidden" id="reuseval-cover" name="coverImageReuse" value="${coverVal}">
          <img class="file-preview" id="preview-cover" ${coverPreview}>
        </div>

        <label>Musique de fond (optionnel)</label>
        <label class="file-drop">
          <input type="file" accept="audio/*" name="musicFile">
          <div class="file-drop-label"><i class="fa-solid fa-music"></i> ${story && story.music ? 'Une musique est déjà définie — importer ici la remplace' : 'Cliquer pour importer un fichier audio'}</div>
        </label>

        <input type="hidden" id="chapterIds" name="chapterIds" value="">
        <div id="chapters-container"></div>
        <button type="button" class="add-chapter-btn" onclick="addChapter()"><i class="fa-solid fa-plus"></i> Ajouter un chapitre</button>

        <button type="submit">${submitLabel}</button>
      </form>`;
}

// ---------- Dashboard ----------
app.get('/admin', requireKey, (req, res) => {
  const key = req.query.key;
  const stories = loadStories();
  const media = scanMedia();
  const msg = req.query.msg ? `<p class="admin-msg ok">${escapeHtml(req.query.msg)}</p>` : '';
  const err = req.query.err ? `<p class="admin-msg err">${escapeHtml(req.query.err)}</p>` : '';

  const rows = stories.map(s => `
    <div class="admin-card">
      <h2>${escapeHtml(s.title)} <span style="opacity:.6;font-size:.8rem">(${escapeHtml(s.category)})</span></h2>
      <p style="opacity:.75;margin-bottom:10px">par ${escapeHtml(s.author)} · ${s.chapters.length} chapitre(s)</p>
      <a href="http://localhost:3000/story/${encodeURIComponent(s.id)}" target="_blank" style="color:#ff9ac2">Voir la page publique (site local) →</a>
      <div class="admin-card-actions" style="margin-top:12px;display:flex;gap:10px;align-items:center;flex-wrap:wrap">
        <a class="story-edit-btn" href="/admin/edit/${encodeURIComponent(s.id)}?key=${encodeURIComponent(key)}">Modifier</a>
        <form method="POST" action="/admin/delete?key=${encodeURIComponent(key)}" onsubmit="return confirm('Supprimer cette histoire ?')">
          <input type="hidden" name="id" value="${escapeHtml(s.id)}">
          <button type="submit" style="background:rgba(255,90,90,0.25)">Supprimer</button>
        </form>
        <button type="button" class="story-publish-btn" data-id="${escapeHtml(s.id)}" onclick="publishStory(this)">
          <i class="fa-solid fa-cloud-arrow-up"></i> Publier
        </button>
        <span class="story-publish-status" data-status-for="${escapeHtml(s.id)}"></span>
      </div>
    </div>`).join('\n');

  const categoryOptions = CATEGORIES.filter(c => c.value !== 'all')
    .map(c => `<option value="${c.value}">${c.label}</option>`).join('');

  const body = `
  <div class="admin-wrap">
    <h1 class="page-title" style="margin-top:20px">Panel Influrence <span style="font-size:1rem;opacity:.6">(local)</span></h1>
    ${msg}${err}

    <div class="admin-card">
      <h2>Ajouter une histoire</h2>
      ${storyFormHtml({ key, actionUrl: '/admin/add', submitLabel: "Créer l'histoire", story: null })}
    </div>

    <h2 class="page-subtitle" style="text-align:left;margin:40px 0 15px">Histoires existantes</h2>
    ${rows || '<p style="opacity:.7">Aucune histoire pour le moment.</p>'}
  </div>

  <script>
    window.__ADMIN_KEY__ = ${JSON.stringify(key)};
    window.__MEDIA__ = ${JSON.stringify(media)};
  </script>
  <script src="/admin-assets/admin.js"></script>`;

  res.send(pageShell({
    title: 'Admin — Influrence',
    includeMenu: false,
    body,
    head: '<link rel="stylesheet" href="/admin-assets/admin.css">'
  }));
});

// ---------- Modifier une histoire (formulaire pré-rempli) ----------
app.get('/admin/edit/:id', requireKey, (req, res) => {
  const key = req.query.key;
  const stories = loadStories();
  const story = stories.find(s => s.id === req.params.id);
  if (!story) {
    return res.redirect(`/admin?key=${encodeURIComponent(key)}&err=${encodeURIComponent('Histoire introuvable.')}`);
  }
  const media = scanMedia();
  const err = req.query.err ? `<p class="admin-msg err">${escapeHtml(req.query.err)}</p>` : '';

  const body = `
  <div class="admin-wrap">
    <h1 class="page-title" style="margin-top:20px">Modifier « ${escapeHtml(story.title)} »</h1>
    <p style="margin:10px 0 20px"><a href="/admin?key=${encodeURIComponent(key)}" style="color:#ff9ac2">← Retour au panel</a></p>
    ${err}
    <div class="admin-card">
      ${storyFormHtml({ key, actionUrl: `/admin/edit/${encodeURIComponent(story.id)}`, submitLabel: 'Enregistrer les modifications', story })}
    </div>
  </div>

  <script>
    window.__ADMIN_KEY__ = ${JSON.stringify(key)};
    window.__MEDIA__ = ${JSON.stringify(media)};
    window.__EDIT_STORY__ = ${JSON.stringify(story)};
  </script>
  <script src="/admin-assets/admin.js"></script>`;

  res.send(pageShell({
    title: 'Modifier — Influrence',
    includeMenu: false,
    body,
    head: '<link rel="stylesheet" href="/admin-assets/admin.css">'
  }));
});

// ---------- Créer une histoire ----------
app.post('/admin/add', requireKey, upload.any(), async (req, res) => {
  const key = req.query.key;
  try {
    const stories = loadStories();
    const { title, author, category, dedication, description, chapterIds } = req.body;
    if (!title || !author || !chapterIds) {
      return res.redirect(`/admin?key=${encodeURIComponent(key)}&err=${encodeURIComponent('Titre, auteur et au moins un chapitre sont obligatoires.')}`);
    }

    const id = slugify(title, stories.map(s => s.id));
    const cat = CATEGORIES.some(c => c.value === category) ? category : 'histoire';
    const defaultCover = `/assets/images/placeholder-${cat}.svg`;

    const coverFile = fileFor(req, 'coverImageFile');
    const cover = publicPathFor(coverFile) || req.body.coverImageReuse || defaultCover;

    const musicFile = fileFor(req, 'musicFile');
    const music = publicPathFor(musicFile) || '';

    const ids = chapterIds.split(',').map(s => s.trim()).filter(Boolean);
    if (!ids.length) {
      return res.redirect(`/admin?key=${encodeURIComponent(key)}&err=${encodeURIComponent('Ajoute au moins un chapitre.')}`);
    }

    const chapters = ids.map(chId => {
      const chFile = fileFor(req, `chapterImageFile_${chId}`);
      const chImage = publicPathFor(chFile) || req.body[`chapterImageReuse_${chId}`] || cover;
      return {
        title: req.body[`chapterTitle_${chId}`] || 'Chapitre',
        quote: req.body[`chapterQuote_${chId}`] || '',
        image: chImage,
        content: req.body[`chapterContent_${chId}`] || ''
      };
    });

    stories.push({
      id, category: cat, title, author,
      dedication: dedication || '',
      description: description || '',
      cover, music, chapters
    });
    saveStories(stories);

    res.redirect(`/admin?key=${encodeURIComponent(key)}&msg=${encodeURIComponent('Histoire créée en local : ' + title + '. Pense à cliquer sur « Publier » quand elle est prête.')}`);
  } catch (err) {
    console.error(err);
    res.redirect(`/admin?key=${encodeURIComponent(key)}&err=${encodeURIComponent('Erreur : ' + err.message)}`);
  }
});

// ---------- Enregistrer les modifications d'une histoire ----------
app.post('/admin/edit/:id', requireKey, upload.any(), async (req, res) => {
  const key = req.query.key;
  try {
    const stories = loadStories();
    const idx = stories.findIndex(s => s.id === req.params.id);
    if (idx === -1) {
      return res.redirect(`/admin?key=${encodeURIComponent(key)}&err=${encodeURIComponent('Histoire introuvable.')}`);
    }
    const existing = stories[idx];
    const { title, author, category, dedication, description, chapterIds } = req.body;
    if (!title || !author || !chapterIds) {
      return res.redirect(`/admin/edit/${encodeURIComponent(existing.id)}?key=${encodeURIComponent(key)}&err=${encodeURIComponent('Titre, auteur et au moins un chapitre sont obligatoires.')}`);
    }

    const cat = CATEGORIES.some(c => c.value === category) ? category : existing.category;

    const coverFile = fileFor(req, 'coverImageFile');
    const cover = publicPathFor(coverFile) || req.body.coverImageReuse || existing.cover;

    const musicFile = fileFor(req, 'musicFile');
    const music = publicPathFor(musicFile) || existing.music || '';

    const ids = chapterIds.split(',').map(s => s.trim()).filter(Boolean);
    if (!ids.length) {
      return res.redirect(`/admin/edit/${encodeURIComponent(existing.id)}?key=${encodeURIComponent(key)}&err=${encodeURIComponent('Ajoute au moins un chapitre.')}`);
    }

    const chapters = ids.map(chId => {
      const chFile = fileFor(req, `chapterImageFile_${chId}`);
      const chImage = publicPathFor(chFile) || req.body[`chapterImageReuse_${chId}`] || cover;
      return {
        title: req.body[`chapterTitle_${chId}`] || 'Chapitre',
        quote: req.body[`chapterQuote_${chId}`] || '',
        image: chImage,
        content: req.body[`chapterContent_${chId}`] || ''
      };
    });

    stories[idx] = {
      ...existing,
      category: cat, title, author,
      dedication: dedication || '',
      description: description || '',
      cover, music, chapters
    };
    saveStories(stories);

    res.redirect(`/admin?key=${encodeURIComponent(key)}&msg=${encodeURIComponent('Histoire modifiée en local : ' + title + '. Pense à cliquer sur « Publier » quand elle est prête.')}`);
  } catch (err) {
    console.error(err);
    res.redirect(`/admin?key=${encodeURIComponent(key)}&err=${encodeURIComponent('Erreur : ' + err.message)}`);
  }
});

// ---------- Supprimer une histoire ----------
app.post('/admin/delete', requireKey, (req, res) => {
  const stories = loadStories().filter(s => s.id !== req.body.id);
  saveStories(stories);
  res.redirect(`/admin?key=${encodeURIComponent(req.query.key)}&msg=${encodeURIComponent('Histoire supprimée en local. Clique sur « Publier » pour l\'enlever aussi du site officiel.')}`);
});

// ---------- Publier (git add / commit / push) ----------
// ---------- Publication (git add / commit / push) ----------
async function publishChanges(label) {
  if (!fs.existsSync(path.join(ROOT, '.git'))) {
    return { ok: false, message: "Ce dossier n'est pas un dépôt Git. Fais d'abord `git init` et connecte-le à GitHub." };
  }
  try {
    await execAsync('git add -A', { cwd: ROOT });

    const stamp = new Date().toLocaleString('fr-FR');
    try {
      await execAsync(`git commit -m "${label || 'Mise à jour du contenu'} — ${stamp}"`, { cwd: ROOT });
    } catch (commitErr) {
      const out = (commitErr.stdout || '') + (commitErr.stderr || '');
      if (/nothing to commit/i.test(out)) {
        return { ok: true, message: 'Rien à publier — aucun changement.', pushed: false };
      }
      throw commitErr;
    }

    await execAsync('git push', { cwd: ROOT });
    return { ok: true, message: 'Publié ! Render va redéployer automatiquement dans un instant.', pushed: true };
  } catch (err) {
    console.error(err);
    const detail = (err.stderr || err.message || '').toString().trim().split('\n').slice(-3).join(' ');
    return { ok: false, message: 'Créé en local, mais la publication a échoué : ' + detail };
  }
}

app.post('/admin/publish', requireKey, async (req, res) => {
  const result = await publishChanges();
  res.json(result);
});

// Publication ciblée sur une histoire précise (déclenchée par son bouton dans la liste)
app.post('/admin/publish/:id', requireKey, async (req, res) => {
  const stories = loadStories();
  const story = stories.find(s => s.id === req.params.id);
  const label = story ? `Publication : ${story.title}` : 'Publication';
  const result = await publishChanges(label);
  res.json(result);
});

app.listen(PORT, () => {
  console.log(`🛠️  Admin Influrence (local) sur http://localhost:${PORT}/admin`);
  if (ADMIN_KEY === 'change-me') {
    console.warn("⚠️  ADMIN_KEY par défaut — définis-en une dans un fichier .env avant usage réel.");
  }
});
