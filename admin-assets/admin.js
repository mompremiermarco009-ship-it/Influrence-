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

let chapterSeq = 0;
function addChapter() {
  chapterSeq++;
  const id = chapterSeq;
  const fieldId = 'chapter' + id;
  const wrap = document.createElement('div');
  wrap.className = 'chapter-block';
  wrap.id = 'chapter-' + id;
  wrap.dataset.chapterId = id;
  wrap.innerHTML = `
    <span class="chapter-num">Chapitre</span>
    <button type="button" class="remove-chapter" onclick="removeChapter(${id})"><i class="fa-solid fa-xmark"></i></button>
    <label>Titre du chapitre</label>
    <input type="text" name="chapterTitle_${id}" placeholder="Titre du chapitre" required>
    <label>Citation (optionnel)</label>
    <input type="text" name="chapterQuote_${id}" placeholder="Une citation affichée en haut du chapitre">
    <label>Image du chapitre</label>
    <div class="image-field" id="imgfield-${fieldId}">
      <div class="image-tabs">
        <div class="image-tab active" onclick="setImageTab('${fieldId}','import')">Importer</div>
        <div class="image-tab" onclick="setImageTab('${fieldId}','reuse')">Réutiliser une image</div>
      </div>
      <label class="file-drop" id="dropzone-${fieldId}">
        <input type="file" accept="image/*" name="chapterImageFile_${id}" onchange="handleUpload(this, '${fieldId}')">
        <div class="file-drop-label"><i class="fa-solid fa-image"></i> Importer une image pour ce chapitre</div>
      </label>
      <div class="reuse-grid" id="reusegrid-${fieldId}"></div>
      <input type="hidden" id="reuseval-${fieldId}" name="chapterImageReuse_${id}" value="">
      <img class="file-preview" id="preview-${fieldId}">
    </div>
    <label>Contenu</label>
    <textarea name="chapterContent_${id}" placeholder="&lt;p&gt;Le texte du chapitre...&lt;/p&gt;" required></textarea>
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

// ---------- Publication (git add / commit / push) ----------
const publishBtn = document.getElementById('publishBtn');
const publishStatus = document.getElementById('publishStatus');
if (publishBtn) {
  publishBtn.addEventListener('click', async () => {
    publishBtn.disabled = true;
    publishStatus.textContent = 'Publication en cours…';
    publishStatus.className = 'publish-status';
    try {
      const res = await fetch('/admin/publish?key=' + encodeURIComponent(ADMIN_KEY), { method: 'POST' });
      const data = await res.json();
      if (data.ok) {
        publishStatus.textContent = data.message || 'Publié ✔';
        publishStatus.className = 'publish-status ok';
      } else {
        publishStatus.textContent = data.message || 'Échec de la publication.';
        publishStatus.className = 'publish-status err';
      }
    } catch (err) {
      publishStatus.textContent = 'Erreur réseau : ' + err.message;
      publishStatus.className = 'publish-status err';
    }
    publishBtn.disabled = false;
  });
}

// démarre le formulaire de création avec un premier chapitre
if (document.getElementById('chapters-container')) addChapter();
