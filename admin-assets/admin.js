/* ===========================================
   ADMIN.JS – utilisé uniquement par admin-server.js (local)
   window.__MEDIA__ et window.__ADMIN_KEY__ sont injectés par le serveur
=========================================== */
const mediaLibrary = window.__MEDIA__ || []; // [{url, name}]
const ADMIN_KEY = window.__ADMIN_KEY__ || '';

function previewSrc(el, src) {
  el.src = src;
  el.style.display = 'block';
}

function setImageTab(fieldId, tab) {
  const field = document.getElementById('imgfield-' + fieldId);
  const tabs = field.querySelectorAll('.image-tab');
  tabs.forEach(t => t.classList.remove('active'));
  const dropzone = document.getElementById('dropzone-' + fieldId);
  const reuseGrid = document.getElementById('reusegrid-' + fieldId);

  if (tab === 'import') {
    tabs[0].classList.add('active');
    dropzone.style.display = 'block';
    reuseGrid.classList.remove('active');
  } else {
    tabs[1].classList.add('active');
    dropzone.style.display = 'none';
    reuseGrid.classList.add('active');
    renderReuseGrid(fieldId);
  }
}

function renderReuseGrid(fieldId) {
  const grid = document.getElementById('reusegrid-' + fieldId);
  if (!mediaLibrary.length) {
    grid.innerHTML = '<div class="reuse-empty">Aucune image importée pour l\'instant. Importe une première image pour pouvoir la réutiliser ici.</div>';
    return;
  }
  grid.innerHTML = mediaLibrary.map((m, i) =>
    `<div class="reuse-thumb" data-path="${m.url}" onclick="selectReuse('${fieldId}', ${i})"><img src="${m.url}" loading="lazy"></div>`
  ).join('');
}

function selectReuse(fieldId, index) {
  const grid = document.getElementById('reusegrid-' + fieldId);
  grid.querySelectorAll('.reuse-thumb').forEach(t => t.classList.remove('selected'));
  grid.children[index].classList.add('selected');
  const path = mediaLibrary[index].url;
  previewSrc(document.getElementById('preview-' + fieldId), path);
  document.getElementById('reuseval-' + fieldId).value = path;
}

function handleUpload(input, fieldId) {
  if (input.files && input.files[0]) {
    const url = URL.createObjectURL(input.files[0]);
    previewSrc(document.getElementById('preview-' + fieldId), url);
    document.getElementById('reuseval-' + fieldId).value = ''; // upload prioritaire sur reuse
  }
}

function escForHtml(s) {
  return (s || '').toString()
    .replace(/&/g, '&amp;').replace(/"/g, '&quot;')
    .replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

let chapterSeq = 0;
function addChapter(prefill) {
  chapterSeq++;
  const id = chapterSeq;
  const fieldId = 'chapter' + id;
  const wrap = document.createElement('div');
  wrap.className = 'chapter-block';
  wrap.id = 'chapter-' + id;
  wrap.dataset.chapterId = id;
  const p = prefill || {};
  const titleVal = escForHtml(p.title);
  const quoteVal = escForHtml(p.quote);
  const contentVal = escForHtml(p.content);
  const imageVal = escForHtml(p.image);
  const hasImage = !!p.image;
  wrap.innerHTML = `
    <span class="chapter-num">Chapitre</span>
    <button type="button" class="remove-chapter" onclick="removeChapter(${id})"><i class="fa-solid fa-xmark"></i></button>
    <label>Titre du chapitre</label>
    <input type="text" name="chapterTitle_${id}" placeholder="Titre du chapitre" value="${titleVal}" required>
    <label>Citation (optionnel)</label>
    <input type="text" name="chapterQuote_${id}" placeholder="Une citation affichée en haut du chapitre" value="${quoteVal}">
    <label>Image du chapitre</label>
    <div class="image-field" id="imgfield-${fieldId}">
      <div class="image-tabs">
        <div class="image-tab active" onclick="setImageTab('${fieldId}','import')">Importer</div>
        <div class="image-tab" onclick="setImageTab('${fieldId}','reuse')">Réutiliser une image</div>
      </div>
      <label class="file-drop" id="dropzone-${fieldId}">
        <input type="file" accept="image/*" name="chapterImageFile_${id}" onchange="handleUpload(this, '${fieldId}')">
        <div class="file-drop-label"><i class="fa-solid fa-image"></i> ${hasImage ? "Importer pour remplacer (sinon l'image actuelle est gardée)" : 'Importer une image pour ce chapitre'}</div>
      </label>
      <div class="reuse-grid" id="reusegrid-${fieldId}"></div>
      <input type="hidden" id="reuseval-${fieldId}" name="chapterImageReuse_${id}" value="${imageVal}">
      <img class="file-preview" id="preview-${fieldId}" ${hasImage ? `src="${imageVal}" style="display:block"` : ''}>
    </div>
    <label>Contenu</label>
    <textarea name="chapterContent_${id}" placeholder="&lt;p&gt;Le texte du chapitre...&lt;/p&gt;" required>${contentVal}</textarea>
  `;
  document.getElementById('chapters-container').appendChild(wrap);
  updateChapterIds();
  renumberChapters();
}

function removeChapter(id) {
  const el = document.getElementById('chapter-' + id);
  if (el) el.remove();
  updateChapterIds();
  renumberChapters();
}

function updateChapterIds() {
  const ids = Array.from(document.querySelectorAll('.chapter-block')).map(el => el.dataset.chapterId);
  document.getElementById('chapterIds').value = ids.join(',');
}

function renumberChapters() {
  document.querySelectorAll('.chapter-block').forEach((el, i) => {
    el.querySelector('.chapter-num').textContent = 'Chapitre ' + (i + 1);
  });
}

// ---------- Publication par histoire (git add / commit / push) ----------
async function publishStory(btn) {
  const id = btn.dataset.id;
  const statusEl = document.querySelector('.story-publish-status[data-status-for="' + id + '"]');
  btn.disabled = true;
  if (statusEl) { statusEl.textContent = 'Publication en cours…'; statusEl.className = 'story-publish-status'; }
  try {
    const res = await fetch('/admin/publish/' + encodeURIComponent(id) + '?key=' + encodeURIComponent(ADMIN_KEY), { method: 'POST' });
    const data = await res.json();
    if (statusEl) {
      statusEl.textContent = data.message || (data.ok ? 'Publié ✔' : 'Échec.');
      statusEl.className = 'story-publish-status ' + (data.ok ? 'ok' : 'err');
    }
  } catch (err) {
    if (statusEl) {
      statusEl.textContent = 'Erreur réseau : ' + err.message;
      statusEl.className = 'story-publish-status err';
    }
  }
  btn.disabled = false;
}


// démarre le formulaire : pré-remplit les chapitres existants en mode édition,
// sinon démarre avec un premier chapitre vide en mode création
const editStory = window.__EDIT_STORY__ || null;
if (document.getElementById('chapters-container')) {
  if (editStory && Array.isArray(editStory.chapters) && editStory.chapters.length) {
    editStory.chapters.forEach(ch => addChapter(ch));
  } else {
    addChapter();
  }
}
