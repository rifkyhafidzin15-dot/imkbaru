const siteMotion = (() => {
  const animate = window.Motion?.animate;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const pageContent = document.querySelector('main');
  const siteDirectory = new URL('.', document.currentScript.src).href;
  const sitePages = new Set(['index.html', 'layanan.html', 'tentang.html', 'kontak.html']);
  const active = new Map();
  let scrollAnimation;
  let leavingPage = false;

  function play(element, keyframes, duration, onComplete) {
    if (!element) return;
    active.get(element)?.cancel();
    active.delete(element);
    if (!animate || (reducedMotion.matches && element !== pageContent)) {
      onComplete?.();
      return;
    }

    const ease = element === pageContent ? 'easeInOut' : 'easeOut';
    const animation = animate(element, keyframes, { duration, ease });
    active.set(element, animation);
    animation.then(() => {
      if (active.get(element) !== animation) return;
      active.delete(element);
      onComplete?.();
    });
  }

  reducedMotion.addEventListener('change', event => {
    if (!event.matches) return;
    for (const animation of active.values()) animation.complete();
    scrollAnimation?.complete();
  });

  function enterPage() {
    leavingPage = false;
    const finish = () => document.documentElement.classList.remove('page-enter-pending');
    if (!pageContent) return finish();
    const from = Number(getComputedStyle(pageContent).opacity);
    if (from === 1) return finish();
    play(pageContent, { opacity: [from, 1] }, reducedMotion.matches ? 0.12 : 0.27, finish);
  }

  function leavePage(destination) {
    if (leavingPage) return;
    leavingPage = true;
    stopScroll();

    const computed = getComputedStyle(pageContent);
    const fadeOpacity = Number(computed.getPropertyValue('--page-fade-opacity'));

    let navigated = false;
    const navigate = () => {
      if (navigated) return;
      navigated = true;
      clearTimeout(timeout);
      location.assign(destination.href);
    };
    const timeout = setTimeout(navigate, 145);
    play(pageContent, { opacity: [Number(computed.opacity), fadeOpacity] }, 0.10, navigate);
  }

  function markDestination(target) {
    if (!target) return;
    const element = target.matches('.catalog-card') ? target : target.querySelector('.form-title');
    play(element, { outlineColor: ['#b8560a', 'transparent'] }, 0.7);
  }

  function markCurrentHash() {
    markDestination(document.getElementById(location.hash.slice(1)));
  }

  function stopScroll() {
    scrollAnimation?.stop();
    scrollAnimation = undefined;
  }

  function followLocalAnchor(event, destination) {
    if (reducedMotion.matches || !destination.hash) return;
    const target = document.getElementById(destination.hash.slice(1));
    if (!target) return;
    event.preventDefault();
    if (location.hash !== destination.hash) history.pushState(null, '', destination.hash);
    target.tabIndex = -1;
    target.focus({ preventScroll: true });
    const start = window.scrollY;
    const margin = parseFloat(getComputedStyle(target).scrollMarginTop) || 0;
    const end = Math.max(0, start + target.getBoundingClientRect().top - margin);
    stopScroll();
    scrollAnimation = animate(start, end, {
      duration: 0.3,
      ease: 'easeOut',
      onUpdate: position => window.scrollTo(0, position)
    });
    const animation = scrollAnimation;
    animation.then(() => {
      if (scrollAnimation !== animation) return;
      scrollAnimation = undefined;
      markDestination(target);
    });
  }

  function followSiteLink(event) {
    const link = event.target.closest('a[href]');
    if (!link || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey ||
        event.shiftKey || event.altKey || (link.target && link.target !== '_self') ||
        link.hasAttribute('download')) return;

    const destination = new URL(link.href);
    if (destination.href.split('#')[0] === location.href.split('#')[0]) {
      followLocalAnchor(event, destination);
      return;
    }
    const file = destination.pathname.split('/').at(-1);
    if (reducedMotion.matches || !pageContent || !sitePages.has(file) ||
        new URL('.', destination).href !== siteDirectory) return;
    event.preventDefault();
    leavePage(destination);
  }

  function moveMenu(nav, from, open) {
    play(nav, { opacity: [from, open ? 1 : 0] }, 0.18, () => {
      nav.classList.remove('leaving');
      requestAnimationFrame(() => {
        if (!active.has(nav)) resetMenu(nav);
      });
    });
  }

  function resetMenu(nav) {
    active.get(nav)?.cancel();
    active.delete(nav);
    nav.style.removeProperty('opacity');
    nav.classList.remove('leaving');
  }

  function reveal(element) {
    play(element, { opacity: [0.8, 1] }, 0.18);
  }

  function toggleField(element, open) {
    if (element.inert === !open) return;
    const fromHeight = element.getBoundingClientRect().height;
    const fromOpacity = element.hidden ? 0 : Number(getComputedStyle(element).opacity);
    element.inert = !open;

    if (!animate || reducedMotion.matches) {
      element.hidden = !open;
      return;
    }

    element.hidden = false;
    const toHeight = open ? element.firstElementChild.getBoundingClientRect().height : 0;
    element.classList.add('field-transitioning');
    element.style.height = `${fromHeight}px`;
    element.style.opacity = String(fromOpacity);

    play(element, { height: [fromHeight, toHeight], opacity: [fromOpacity, open ? 1 : 0] }, 0.2, () => {
      element.hidden = !open;
      requestAnimationFrame(() => {
        if (active.has(element)) return;
        element.classList.remove('field-transitioning');
        element.style.removeProperty('height');
        element.style.removeProperty('opacity');
      });
    });
  }

  function openDialog(dialog) {
    play(dialog, {
      opacity: [0.65, 1],
      '--booking-backdrop': [0, 0.72]
    }, 0.21);
  }

  function confirmSelection(element) {
    play(element, { opacity: [0.9, 1] }, 0.16);
  }

  function watchMascots() {
    const mascots = document.querySelectorAll('.about-reason-art');
    if (!mascots.length || !window.IntersectionObserver || reducedMotion.matches) return;

    const observer = new IntersectionObserver(entries => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting) continue;
        observer.unobserve(target);
        target.querySelector('img').decode().catch(() => {}).then(() => {
          target.classList.remove('mascot-pending');
          play(target, { opacity: [0, 1], transform: ['translateY(5px)', 'none'] }, 0.26);
        });
      }
    }, { threshold: 0.2 });

    for (const mascot of mascots) {
      mascot.classList.add('mascot-pending');
      observer.observe(mascot);
    }
  }

  enterPage();

  if (animate) {
    markCurrentHash();
    watchMascots();
    window.addEventListener('pageshow', event => { if (event.persisted) enterPage(); });
    window.addEventListener('hashchange', markCurrentHash);
    window.addEventListener('wheel', stopScroll, { passive: true });
    window.addEventListener('touchstart', stopScroll, { passive: true });
    document.addEventListener('click', followSiteLink);

    for (const button of document.querySelectorAll('.button:not(.site-nav-book)')) {
      const press = () => play(button, { opacity: [0.92, 1] }, 0.14);
      button.addEventListener('pointerdown', press);
      button.addEventListener('click', event => { if (!event.detail) press(); });
    }

    for (const figure of document.querySelectorAll('.portfolio figure')) {
      const image = figure.querySelector('img');
      const fade = opacity => play(image, { opacity: [Number(getComputedStyle(image).opacity), opacity] }, 0.2);
      window.Motion.hover(figure, () => {
        fade(0.94);
        return () => fade(1);
      });
    }
  }

  return { moveMenu, resetMenu, reveal, toggleField, openDialog, confirmSelection };
})();
