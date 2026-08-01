/* ===========================================
   READER.JS – moteur de lecture générique
   Les données de l'histoire (chapters, titre, etc.)
   sont injectées par le serveur dans window.__STORY__
=========================================== */

const story = window.__STORY__ || { id: 'unknown', chapters: [] };
const chapters = story.chapters;
const progressKey = `influrence-progress-${story.id}`;

const loader       = document.getElementById('loader');
const startBtn     = document.getElementById('startStory');
const book         = document.getElementById('book');
const chapterNum   = document.getElementById('chapter-number');
const title        = document.getElementById('chapter-title');
const quote        = document.getElementById('chapter-quote');
const content      = document.getElementById('chapter-content');
const image        = document.getElementById('chapter-image');
const progressBar  = document.getElementById('progressBar');
const prevBtn      = document.getElementById('prev');
const nextBtn      = document.getElementById('next');
const music        = document.getElementById('musicPlayer');
const musicBtn     = document.getElementById('musicButton');
const musicIcon    = musicBtn ? musicBtn.querySelector('i') : null;

let currentChapter = 0;
let lastProgress = 0;
let musicPlaying = false;

function displayChapter(index) {
  if (!chapters.length) {
    content.innerHTML = '<p>Cette histoire n\'a pas encore de chapitre publié.</p>';
    prevBtn.disabled = true;
    nextBtn.disabled = true;
    return;
  }
  if (index < 0 || index >= chapters.length) return;
  const ch = chapters[index];
  if (chapterNum) chapterNum.textContent = `Chapitre ${index + 1}`;
  title.textContent = ch.title;
  quote.textContent = ch.quote ? `« ${ch.quote} »` : '';
  content.innerHTML = ch.content;
  image.src = ch.image;
  image.alt = ch.title;

  const newProgress = ((index + 1) / chapters.length) * 100;
  if (Math.abs(newProgress - lastProgress) > 0.1) {
    lastProgress = newProgress;
    progressBar.style.transition = 'width 0.4s ease-out';
    progressBar.style.width = `${newProgress}%`;
  }
  content.style.opacity = '0';
  image.style.opacity = '0';
  setTimeout(() => { content.style.opacity = '1'; image.style.opacity = '1'; }, 200);
  prevBtn.disabled = index === 0;
  nextBtn.disabled = index === chapters.length - 1;

  if (index === chapters.length - 1) {
    localStorage.removeItem(progressKey);
  } else {
    localStorage.setItem(progressKey, index);
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function loadProgress() {
  const saved = localStorage.getItem(progressKey);
  if (saved !== null) {
    const parsed = parseInt(saved, 10);
    if (parsed >= 0 && parsed < chapters.length) currentChapter = parsed;
  }
  displayChapter(currentChapter);
}

nextBtn.addEventListener('click', () => {
  if (currentChapter < chapters.length - 1) {
    currentChapter++;
    displayChapter(currentChapter);
    if (currentChapter === chapters.length - 1) showFinalMessage();
  }
});
prevBtn.addEventListener('click', () => {
  if (currentChapter > 0) { currentChapter--; displayChapter(currentChapter); }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowRight' && currentChapter < chapters.length - 1) { currentChapter++; displayChapter(currentChapter); }
  if (e.key === 'ArrowLeft' && currentChapter > 0) { currentChapter--; displayChapter(currentChapter); }
});

let touchStartX = 0;
document.addEventListener('touchstart', (e) => { touchStartX = e.changedTouches[0].screenX; });
document.addEventListener('touchend', (e) => {
  const delta = e.changedTouches[0].screenX - touchStartX;
  if (delta < -80 && currentChapter < chapters.length - 1) { currentChapter++; displayChapter(currentChapter); }
  else if (delta > 80 && currentChapter > 0) { currentChapter--; displayChapter(currentChapter); }
});

startBtn.addEventListener('click', () => {
  if (music && !musicPlaying) {
    music.volume = 0.35;
    music.play().then(() => {
      musicPlaying = true;
      if (musicIcon) musicIcon.className = 'fa-solid fa-volume-high';
      if (musicBtn) musicBtn.style.background = 'var(--primary)';
    }).catch(err => console.warn('Musique bloquée par le navigateur:', err));
  }
  loader.style.transition = 'opacity 0.8s ease';
  loader.style.opacity = '0';
  setTimeout(() => { loader.style.display = 'none'; book.classList.remove('hidden'); loadProgress(); }, 800);
});

if (music && musicBtn && musicIcon) {
  music.volume = 0.35;
  musicBtn.addEventListener('click', () => {
    if (musicPlaying) {
      music.pause(); musicPlaying = false;
      musicIcon.className = 'fa-solid fa-music';
      musicBtn.style.background = 'rgba(255,255,255,.12)';
    } else {
      music.play().then(() => {
        musicPlaying = true;
        musicIcon.className = 'fa-solid fa-volume-high';
        musicBtn.style.background = 'var(--primary)';
      }).catch(err => console.warn('Erreur reprise musique:', err));
    }
  });
} else if (musicBtn) {
  musicBtn.style.display = 'none';
}

function createHeart() {
  const heart = document.createElement('div');
  heart.className = 'heart';
  heart.innerHTML = '❤️';
  heart.style.left = Math.random() * 100 + 'vw';
  heart.style.animationDuration = (Math.random() * 4 + 4) + 's';
  heart.style.fontSize = (Math.random() * 15 + 18) + 'px';
  document.body.appendChild(heart);
  setTimeout(() => heart.remove(), 9000);
}
const heartInterval = setInterval(createHeart, 1200);
document.addEventListener('visibilitychange', () => {
  // évite d'accumuler des cœurs en arrière-plan sur mobile
  if (document.hidden) clearInterval(heartInterval);
});

function showFinalMessage() {
  const old = document.querySelector('.final-message');
  if (old) old.remove();
  const box = document.createElement('div');
  box.className = 'final-message';
  box.innerHTML = `
    <h2>❤️ Merci ❤️</h2>
    <p>Si tu es arrivé·e jusqu'ici...</p>
    <p>Merci d'avoir pris le temps de lire cette histoire.</p>
    <p>À bientôt pour de nouveaux récits.</p>
    <p style="margin-top:25px;font-weight:bold;">— Influrence</p>
  `;
  box.style.cssText = `
    position: fixed; inset: 0; display: flex; flex-direction: column;
    align-items: center; justify-content: center;
    background: rgba(5,5,16,0.92); backdrop-filter: blur(12px);
    color: white; text-align: center; z-index: 10000;
    font-family: var(--font-text); padding: 30px; line-height: 1.8;
    animation: fadeUp 0.5s ease;
  `;
  document.body.appendChild(box);
  box.addEventListener('click', () => box.remove());
}

chapters.forEach(ch => {
  const img = new Image();
  img.src = ch.image;
});
console.log('%cInflurence – Lecteur prêt ❤️', 'color:#ff4d6d;font-size:22px;font-weight:bold;');
