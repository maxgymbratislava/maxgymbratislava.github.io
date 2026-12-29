(() => {
  const viewer = document.getElementById('gallery-viewer');
  const links = [...document.querySelectorAll('.room-gallery .gallery a')];
  if (!viewer?.show || !links.length || !('inert' in HTMLElement.prototype)) return;

  const image = viewer.querySelector('.viewer-image');
  const label = viewer.querySelector('.viewer-status strong');
  const count = viewer.querySelector('.viewer-status span');
  const close = viewer.querySelector('.viewer-close');
  const background = [...document.querySelectorAll('body > :is(header,main,footer):not([inert])')];
  let index = 0, opener, start, observer;

  function display(i) {
    index = (i + links.length) % links.length;
    const link = links[index];
    const thumb = link.querySelector('img');
    image.alt = thumb.alt;
    image.src = link.href;
    label.textContent = 'MAXGYM ' + link.closest('section').querySelector('h2').textContent;
    count.textContent = (index + 1) + ' / ' + links.length;
  }

  // Leave the actual cookie interface available; never read or write a consent choice.
  function fit() {
    const panel = document.querySelector('.mg-consent:not([hidden])');
    const height = panel ? Math.max(0, panel.getBoundingClientRect().top - 4) : innerHeight;
    if (panel) viewer.style.setProperty('--available', height + 'px');
    else viewer.style.removeProperty('--available');
    viewer.toggleAttribute('data-short', !!panel && height < 460);
  }

  function dismiss() {
    if (!viewer.open) return;
    start = null;
    observer?.disconnect();
    window.removeEventListener('resize', fit);
    viewer.close();
    document.body.classList.remove('lightbox-open');
    background.forEach(el => { el.inert = false; });
    image.removeAttribute('src');
    opener.focus({preventScroll: true});
  }

  function open(event, i) {
    if (viewer.open || event.defaultPrevented || event.ctrlKey || event.metaKey ||
        event.altKey || event.shiftKey || event.button > 0) return;
    if (getComputedStyle(viewer).getPropertyValue('--viewer-ready').trim() !== '1') return;
    fit();
    try { viewer.show(); } catch { return; }
    event.preventDefault();
    opener = links[i];
    background.forEach(el => { el.inert = true; });
    document.body.classList.add('lightbox-open');
    display(i);
    close.focus({preventScroll: true});
    const panel = document.querySelector('.mg-consent');
    if (panel && window.ResizeObserver) {
      observer = new ResizeObserver(fit);
      observer.observe(panel);
    }
    window.addEventListener('resize', fit);
  }
  links.forEach((link, i) => {
    link.addEventListener('click', event => open(event, i));
    link.addEventListener('keydown', event => {
      if (event.key === ' ' && !event.repeat) open(event, i);
    });
  });
  close.addEventListener('click', dismiss);
  viewer.querySelector('.viewer-prev').addEventListener('click', () => display(index - 1));
  viewer.querySelector('.viewer-next').addEventListener('click', () => display(index + 1));
  viewer.addEventListener('click', event => { if (event.target === viewer) dismiss(); });
  viewer.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key === 'Escape') dismiss();
    else if (event.key === 'ArrowLeft') display(index - 1);
    else if (event.key === 'ArrowRight') display(index + 1);
    else return;
    event.preventDefault();
    event.stopPropagation();
  });

  // A second finger or a vertical pan disqualifies this gesture until the next touch.
  const unzoomed = () => (window.visualViewport?.scale ?? 1) <= 1.01;
  viewer.addEventListener('touchstart', event => {
    start = event.touches.length === 1 && event.target === image && unzoomed()
      ? event.touches[0] : null;
  }, {passive: true});
  viewer.addEventListener('touchmove', event => {
    if (!start) return;
    const t = event.touches[0];
    if (event.touches.length !== 1 || !unzoomed() ||
        Math.abs(t.clientY - start.clientY) > Math.max(12, Math.abs(t.clientX - start.clientX))) start = null;
  }, {passive: true});
  viewer.addEventListener('touchcancel', () => { start = null; }, {passive: true});
  viewer.addEventListener('touchend', event => {
    const first = start;
    start = null;
    if (!first || event.touches.length || !unzoomed()) return;
    const t = event.changedTouches[0];
    if (t.identifier !== first.identifier) return;
    const dx = t.clientX - first.clientX, dy = t.clientY - first.clientY;
    if (Math.abs(dx) >= 44 && Math.abs(dx) > 1.6 * Math.abs(dy)) display(index + (dx < 0 ? 1 : -1));
  }, {passive: true});
})();
