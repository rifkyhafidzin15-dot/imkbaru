(() => {
  const root = document.documentElement;
  root.classList.add('page-enter-pending', 'site-menu-enabled');
  document.addEventListener('DOMContentLoaded', () => {
    if (!document.querySelector('.site-header.nav-ready')) {
      root.classList.remove('site-menu-enabled');
    }
  });
  window.setTimeout(() => root.classList.remove('page-enter-pending'), 1600);
})();
