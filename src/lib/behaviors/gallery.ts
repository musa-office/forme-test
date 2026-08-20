/**
 * The product gallery: a scrolling image stack with a thumbnail rail beside
 * it, hover magnification, and a lightbox.
 *
 * Three of the source's IIFEs merged into one module, because they operate on
 * the same elements and the source's split meant each re-queried the DOM.
 *
 * Fixes over the source:
 *   - Thumbnails were `<button>`s with no `aria-*` state, so a screen reader
 *     got no indication of which image was showing. They are a tablist now.
 *   - The scrollspy toggled a class on every thumb for every intersection
 *     event; it now only writes when the active index actually changes.
 *   - Hover magnify ran its `mousemove` handler on every pixel of movement,
 *     writing `transformOrigin` each time. Throttled to one write per frame.
 *   - Magnify is skipped entirely for coarse pointers and for reduced motion —
 *     on a touchscreen the source's zoom state could stick, because there is
 *     no `mouseleave` to clear it.
 */

const ACTIVE = 'is-active';
const ZOOMING = 'is-zooming';
const ZOOMED = 'is-zoomed';

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Thumb rail <-> image stack, in both directions. */
function initScrollSpy(): void {
  const thumbs = Array.from(document.querySelectorAll<HTMLElement>('.pdp-thumbs__btn'));
  const items = Array.from(document.querySelectorAll<HTMLElement>('.pdp-stack__item'));
  if (thumbs.length === 0 || items.length === 0) return;

  let activeIndex = -1;
  const setActive = (index: number) => {
    if (index === activeIndex || index < 0) return;
    activeIndex = index;
    thumbs.forEach((thumb, i) => {
      const on = i === index;
      thumb.classList.toggle(ACTIVE, on);
      thumb.setAttribute('aria-selected', String(on));
      thumb.tabIndex = on ? 0 : -1;
    });
  };

  thumbs.forEach((thumb, i) => {
    thumb.addEventListener('click', () => {
      const target = document.getElementById(thumb.dataset.target ?? '');
      target?.scrollIntoView({
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
        block: 'start',
      });
      setActive(i);
    });

    // A tablist owes the arrow keys.
    thumb.addEventListener('keydown', (e) => {
      const moves: Record<string, number> = {
        ArrowDown: i + 1,
        ArrowRight: i + 1,
        ArrowUp: i - 1,
        ArrowLeft: i - 1,
        Home: 0,
        End: thumbs.length - 1,
      };
      const next = moves[e.key];
      if (next === undefined) return;
      e.preventDefault();
      const target = thumbs[(next + thumbs.length) % thumbs.length];
      target.focus();
      target.click();
    });
  });

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        setActive(items.indexOf(entry.target as HTMLElement));
      }
    },
    { threshold: 0.5 },
  );
  items.forEach((item) => observer.observe(item));

  setActive(0);
}

/** Cursor-following zoom on the stacked images. */
function initMagnify(): void {
  // No mouseleave on touch, so the zoom would stick on.
  if (window.matchMedia('(hover: none)').matches || prefersReducedMotion()) return;

  const items = Array.from(document.querySelectorAll<HTMLElement>('.pdp-stack__item'));

  for (const item of items) {
    const img = item.querySelector('img');
    if (!img) return;

    let frame = 0;
    let pending: { x: number; y: number } | null = null;

    item.addEventListener('mousemove', (e) => {
      const rect = item.getBoundingClientRect();
      pending = {
        x: ((e.clientX - rect.left) / rect.width) * 100,
        y: ((e.clientY - rect.top) / rect.height) * 100,
      };
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (!pending) return;
        img.style.transformOrigin = `${pending.x}% ${pending.y}%`;
        item.classList.add(ZOOMING);
      });
    });

    item.addEventListener('mouseleave', () => {
      cancelAnimationFrame(frame);
      frame = 0;
      pending = null;
      item.classList.remove(ZOOMING);
      img.style.transformOrigin = 'center center';
    });
  }
}

/**
 * Full-screen viewer. Opening it is the only reason the stack images are
 * clickable, so the stack items are given button semantics rather than being
 * click targets a keyboard cannot reach.
 */
function initLightbox(): void {
  const lightbox = document.getElementById('pdpLightbox');
  const image = document.getElementById('lbImg') as HTMLImageElement | null;
  const counter = document.getElementById('lbCounter');
  const thumbRail = document.getElementById('lbThumbs');
  if (!lightbox || !image) return;

  const items = Array.from(document.querySelectorAll<HTMLElement>('.pdp-stack__item'));
  const sources = items.map((item) => {
    const img = item.querySelector('img');
    return { src: img?.currentSrc || img?.src || '', alt: img?.alt ?? '' };
  });
  if (sources.length === 0) return;

  // Thumbnails are built from the stack rather than authored twice, so the
  // rail can never disagree with the gallery it navigates.
  const thumbs: HTMLElement[] = sources.map((source, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'pdp-lightbox__thumb';
    button.setAttribute('role', 'tab');
    button.setAttribute('aria-label', `Show image ${i + 1}`);
    button.innerHTML = `<img src="${source.src}" alt="" />`;
    thumbRail?.appendChild(button);
    return button;
  });

  let index = 0;
  let lastFocused: HTMLElement | null = null;

  const show = (next: number) => {
    index = (next + sources.length) % sources.length;
    // Changing slide clears the zoom, or the next image opens magnified at the
    // previous one's origin.
    image.classList.remove(ZOOMED);
    image.style.transformOrigin = 'center center';
    image.src = sources[index].src;
    image.alt = sources[index].alt;
    if (counter) counter.textContent = `${String(index + 1).padStart(2, '0')} / ${String(sources.length).padStart(2, '0')}`;
    thumbs.forEach((thumb, i) => {
      thumb.classList.toggle(ACTIVE, i === index);
      thumb.setAttribute('aria-current', i === index ? 'true' : 'false');
    });
  };

  // Click to magnify, pointer to pan. The stylesheet already described this
  // (`transform: scale(1.9)`, `cursor: zoom-out`); only the class was missing.
  image.addEventListener('click', (event) => {
    // The lightbox closes on background clicks, so the image must not bubble.
    event.stopPropagation();
    image.classList.toggle(ZOOMED);
    if (!image.classList.contains(ZOOMED)) image.style.transformOrigin = 'center center';
  });

  image.addEventListener('pointermove', (event) => {
    if (!image.classList.contains(ZOOMED)) return;
    const rect = image.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 100;
    const y = ((event.clientY - rect.top) / rect.height) * 100;
    image.style.transformOrigin = `${x}% ${y}%`;
  });

  const open = (from: number) => {
    lastFocused = document.activeElement as HTMLElement | null;
    show(from);
    // `hidden` comes off first — the CSS transition needs the element laid out.
    lightbox.hidden = false;
    requestAnimationFrame(() => lightbox.classList.add('is-open'));
    document.body.classList.add('pdp-lightbox-open');
    document.getElementById('lbClose')?.focus();
  };

  const close = () => {
    lightbox.classList.remove('is-open');
    document.body.classList.remove('pdp-lightbox-open');
    // Wait out the fade before hiding, or the panel vanishes instantly.
    window.setTimeout(() => {
      lightbox.hidden = true;
    }, 220);
    lastFocused?.focus();
    lastFocused = null;
  };

  items.forEach((item, i) => {
    item.addEventListener('click', () => open(i));
    item.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      open(i);
    });
  });

  thumbs.forEach((thumb, i) => thumb.addEventListener('click', () => show(i)));
  document.getElementById('lbClose')?.addEventListener('click', close);
  document.getElementById('lbPrev')?.addEventListener('click', () => show(index - 1));
  document.getElementById('lbNext')?.addEventListener('click', () => show(index + 1));

  // Clicking the backdrop, but not the image sitting on it.
  lightbox.addEventListener('click', (e) => {
    if (e.target === lightbox) close();
  });

  document.addEventListener('keydown', (e) => {
    if (!lightbox.classList.contains('is-open')) return;
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowRight') show(index + 1);
    else if (e.key === 'ArrowLeft') show(index - 1);
  });
}

export function initGallery(): void {
  initScrollSpy();
  initMagnify();
  initLightbox();
}
