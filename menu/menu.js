/* ===========================================
   MENU.JS – ouverture/fermeture du panneau latéral
=========================================== */
(function () {
  const toggle = document.getElementById('menuToggle');
  const overlay = document.getElementById('menuOverlay');
  const panel = document.getElementById('menuPanel');
  const closeBtn = document.getElementById('menuClose');
  if (!toggle || !overlay || !panel) return;

  function openMenu() {
    overlay.classList.add('open');
    panel.classList.add('open');
    toggle.setAttribute('aria-expanded', 'true');
  }
  function closeMenu() {
    overlay.classList.remove('open');
    panel.classList.remove('open');
    toggle.setAttribute('aria-expanded', 'false');
  }

  toggle.addEventListener('click', openMenu);
  overlay.addEventListener('click', closeMenu);
  if (closeBtn) closeBtn.addEventListener('click', closeMenu);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeMenu();
  });
})();
