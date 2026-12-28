import { PageTurn } from './page-turn.js';
import { EditionTurnNavigator } from './edition-turn.js';

/* ==========================================================================
   Janine Makorre — Reusable Interactive Book Reader
   Cohesive book open/close FLIP motion, bidirectional 3D page turns,
   Work <-> About page-turn transitions, clickable TOC, deep links & swipe
   ========================================================================== */

const DATA_URL = './data/library.json?v=portfolio-closure-11';
const BOOK_OPEN_EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
const BOOK_CLOSE_EASE = 'cubic-bezier(0.28, 0.08, 0.22, 1)';
const BOOK_OPEN_DURATION = 440;
const BOOK_CLOSE_DURATION = 400;

let cachedLibraryData = null;
const readerBoundControls = new WeakSet();

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function createBookCoverButton(book) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'book-cover';
  btn.dataset.theme = book.theme;
  btn.dataset.bookId = book.id;
  btn.setAttribute('aria-haspopup', 'dialog');
  btn.setAttribute('aria-label', `Open ${book.title} book (${book.pages.length} pages)`);

  btn.innerHTML = `
    <span class="book-number">${escapeHtml(book.number)}</span>
    <span class="book-title">${escapeHtml(book.title)}</span>
    <span class="book-open-hint" aria-hidden="true">Open book →</span>
  `;

  return btn;
}

function renderZoomableImage(src, alt, caption = '', styleAttr = '') {
  return `
    <button
      type="button"
      class="visual-zoom-trigger"
      data-zoom-src="${escapeHtml(src)}"
      data-zoom-alt="${escapeHtml(alt)}"
      data-zoom-caption="${escapeHtml(caption)}"
      aria-label="Inspect larger image: ${escapeHtml(alt)}"
    >
      <img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}"${styleAttr} loading="eager" decoding="async">
      <span class="zoom-badge" aria-hidden="true">Zoom ⤢</span>
    </button>
  `;
}

function renderVisual(visual, extraClass = '') {
  if (!visual) return '';

  if (Array.isArray(visual.collage) && visual.collage.length) {
    const tiles = visual.collage
      .map((item) => {
        const pos = item.pos ? ` style="object-position: ${escapeHtml(item.pos)};"` : '';
        return `<div class="collage-tile">${renderZoomableImage(item.src, item.alt, visual.caption || item.alt, pos)}</div>`;
      })
      .join('');
    return `
      <figure>
        <div class="visual-frame visual-collage">${tiles}</div>
        ${visual.caption ? `<figcaption class="visual-caption">${escapeHtml(visual.caption)}</figcaption>` : ''}
      </figure>
    `;
  }

  if (!visual.src) return '';
  const fitClass = visual.fit === 'logo' ? 'fit-logo' : visual.fit === 'portrait' ? 'fit-portrait' : extraClass;

  if (visual.secondarySrc) {
    return `
      <figure>
        <div class="visual-frame visual-dual-stack ${fitClass}">
          ${renderZoomableImage(visual.src, visual.alt, visual.caption || visual.alt)}
          ${renderZoomableImage(visual.secondarySrc, visual.secondaryAlt || visual.alt, visual.caption || visual.secondaryAlt || visual.alt)}
        </div>
        ${visual.caption ? `<figcaption class="visual-caption">${escapeHtml(visual.caption)}</figcaption>` : ''}
      </figure>
    `;
  }

  return `
    <figure>
      <div class="visual-frame ${fitClass}">
        ${renderZoomableImage(visual.src, visual.alt, visual.caption || visual.alt)}
      </div>
      ${visual.caption ? `<figcaption class="visual-caption">${escapeHtml(visual.caption)}</figcaption>` : ''}
    </figure>
  `;
}

function renderSpread(book, page, direction, pageIndex) {
  const dirClass = direction === 'prev' ? 'turn-prev' : '';
  const folio = String(pageIndex + 1).padStart(2, '0');

  if (page.type === 'opening') {
    return `
      <div class="spread ${dirClass}">
        <div class="page-left">
          <p class="page-eyebrow">${escapeHtml(page.eyebrow || book.title)}</p>
          <blockquote class="opening-quote">“${escapeHtml(page.quote)}”</blockquote>
        </div>
        <div class="page-right">
          <div class="editorial-main">
            <p class="page-eyebrow">${escapeHtml(book.number)} — ${escapeHtml(book.title)}</p>
            <h3 class="project-title">${escapeHtml(page.title)}</h3>
            <div class="editorial-rule" aria-hidden="true"></div>
            <p class="project-description">${escapeHtml(page.body)}</p>
          </div>
          <div class="editorial-footer">
            <p class="private-note">Turn the page or open Contents to browse each initiative.</p>
          </div>
        </div>
      </div>
    `;
  }

  if (page.type === 'life') {
    const extraFit = page.visual && page.visual.fit === 'portrait' ? '' : 'fit-art';
    return `
      <div class="spread ${dirClass}">
        <div class="page-left">
          ${renderVisual(page.visual, extraFit)}
        </div>
        <div class="page-right">
          <div class="editorial-main">
            <p class="page-eyebrow">Life Outside Work · ${folio}</p>
            <h3 class="project-title">${escapeHtml(page.title)}</h3>
            <div class="editorial-rule" aria-hidden="true"></div>
            <p class="project-description">${escapeHtml(page.description)}</p>
          </div>
          ${page.note ? `<div class="editorial-footer"><p class="private-note">${escapeHtml(page.note)}</p></div>` : '<div class="editorial-footer"><p class="private-note">Life Outside Work · Personal edition</p></div>'}
        </div>
      </div>
    `;
  }

  if (page.type === 'platform') {
    const isExternal = page.external !== false;
    const relAttrs = isExternal ? ' target="_blank" rel="noopener noreferrer"' : '';
    const arrow = isExternal ? ' ↗' : ' →';
    return `
      <div class="spread ${dirClass}">
        <div class="page-left">
          <div class="platform-emblem-card">
            <img src="${escapeHtml(page.icon)}" alt="" aria-hidden="true">
          </div>
        </div>
        <div class="page-right">
          <div class="editorial-main">
            <p class="page-eyebrow">Digital Footprint · ${folio}</p>
            <h3 class="project-title">${escapeHtml(page.title)}</h3>
            <p class="platform-handle">${escapeHtml(page.handle)}</p>
            <div class="editorial-rule" aria-hidden="true"></div>
            <p class="project-description">${escapeHtml(page.description)}</p>
          </div>
          <div class="editorial-footer">
            <div class="link-row">
              <a class="link-btn link-btn-primary" href="${escapeHtml(page.url)}"${relAttrs}>
                ${escapeHtml(page.cta)}${arrow}
              </a>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  const tagsLine = (page.tags || []).map(escapeHtml).join('  ·  ');

  const hasHighlights = Array.isArray(page.highlights) && page.highlights.length > 0;
  const highlightsHtml = hasHighlights
    ? `<ul class="project-highlights">${page.highlights
        .map((item) => `<li><strong>${escapeHtml(item.label)}:</strong> ${escapeHtml(item.text)}</li>`)
        .join('')}</ul>`
    : '';

  const linksHtml = (page.links || [])
    .map((link, idx) => {
      const variant = idx === 0 ? 'link-btn-primary' : 'link-btn-secondary';
      return `<a class="link-btn ${variant}" href="${escapeHtml(link.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(link.label)} ↗</a>`;
    })
    .join('');

  return `
    <div class="spread ${dirClass}${hasHighlights ? ' has-highlights' : ''}">
      <div class="page-left">
        ${renderVisual(page.visual)}
      </div>
      <div class="page-right">
        <div class="editorial-main">
          <p class="page-eyebrow">${escapeHtml(book.number)} — ${escapeHtml(book.title)}</p>
          <h3 class="project-title">${escapeHtml(page.title)}</h3>
          <div class="editorial-rule" aria-hidden="true"></div>
          <p class="project-description">${escapeHtml(page.description)}</p>
          ${highlightsHtml}
        </div>
        <div class="editorial-footer">
          <div class="project-colophon">
            ${page.status ? `<p class="colophon-status">${escapeHtml(page.status)}</p>` : ''}
            ${tagsLine ? `<p class="colophon-tags">${tagsLine}</p>` : ''}
          </div>
          <div class="link-row">
            ${linksHtml || (page.note ? `<p class="private-note">${escapeHtml(page.note)}</p>` : '')}
          </div>
        </div>
      </div>
    </div>
  `;
}

function preloadPageImages(page) {
  if (!page) return;
  const srcs = [];
  if (page.visual?.src) srcs.push(page.visual.src);
  if (page.visual?.secondarySrc) srcs.push(page.visual.secondarySrc);
  if (Array.isArray(page.visual?.collage)) {
    page.visual.collage.forEach((tile) => { if (tile.src) srcs.push(tile.src); });
  }
  if (page.icon) srcs.push(page.icon);
  srcs.forEach((src) => {
    const img = new Image();
    img.src = src;
  });
}

class LibraryReader {
  constructor(books) {
    this.books = new Map();
    this.activeBook = null;
    this.pageIndex = 0;
    this.triggerEl = null;
    this.focusReturnEl = null;
    this.savedScrollY = 0;
    this.touchStartX = null;
    this.touchStartY = null;
    this.transitionToken = 0;
    this.shellAnims = [];
    this.coverFlap = null;
    this.motion = matchMedia('(prefers-reduced-motion: reduce)');

    this.modal = document.getElementById('book-modal');
    this.dialog = this.modal.querySelector('.book-dialog');
    this.backdrop = this.modal.querySelector('.book-backdrop');
    this.titleEl = document.getElementById('book-dialog-title');
    this.tocBtn = document.getElementById('toc-toggle-btn');
    this.tocDrawer = document.getElementById('book-toc-drawer');
    this.tocList = document.getElementById('book-toc-list');
    this.closeBtn = document.getElementById('close-book-btn');
    this.viewport = document.getElementById('book-spread-viewport');
    this.pageTurn = new PageTurn(this.viewport);
    this.prevBtn = document.getElementById('prev-page-btn');
    this.nextBtn = document.getElementById('next-page-btn');
    this.counterEl = document.getElementById('page-counter');
    this.dotsEl = document.getElementById('page-dots');
    this.liveEl = document.getElementById('book-live-region');

    this.lightboxItems = [];
    this.lightboxIndex = 0;
    this.lightboxMode = 'fit'; // 'fit' or numeric native-pixel zoom factor (1, 1.5, 2)
    this.lightboxTrigger = null;
    this.initLightbox();

    this.setBooks(books);
    this.bindEvents();
  }

  initLightbox() {
    const existing = document.getElementById('book-image-lightbox');
    if (existing) existing.remove();

    const lb = document.createElement('div');
    lb.id = 'book-image-lightbox';
    lb.className = 'image-lightbox';
    lb.setAttribute('role', 'dialog');
    lb.setAttribute('aria-modal', 'true');
    lb.setAttribute('aria-label', 'Zoomed image viewer');
    lb.hidden = true;
    lb.innerHTML = `
      <div class="lightbox-backdrop" aria-hidden="true"></div>
      <div class="lightbox-panel">
        <div class="lightbox-toolbar">
          <span class="lightbox-counter" id="lightbox-counter"></span>
          <div class="lightbox-actions">
            <button type="button" class="lightbox-btn" id="lightbox-zoom-out" aria-label="Zoom out">−</button>
            <button type="button" class="lightbox-btn lightbox-zoom-level" id="lightbox-zoom-reset" aria-label="Reset zoom to fit">Fit</button>
            <button type="button" class="lightbox-btn" id="lightbox-zoom-in" aria-label="Zoom in">+</button>
            <button type="button" class="lightbox-btn lightbox-close-btn" id="lightbox-close-btn" aria-label="Close zoomed image">Close ×</button>
          </div>
        </div>
        <div class="lightbox-stage" id="lightbox-stage">
          <button type="button" class="lightbox-nav-btn lightbox-prev" id="lightbox-prev-btn" aria-label="Previous image">←</button>
          <div class="lightbox-scroll-frame" id="lightbox-scroll-frame">
            <img class="lightbox-img" id="lightbox-img" alt="">
          </div>
          <button type="button" class="lightbox-nav-btn lightbox-next" id="lightbox-next-btn" aria-label="Next image">→</button>
        </div>
        <p class="lightbox-caption" id="lightbox-caption"></p>
      </div>
    `;
    this.modal.append(lb);

    this.lightbox = lb;
    this.lightboxBackdrop = lb.querySelector('.lightbox-backdrop');
    this.lightboxImg = lb.querySelector('#lightbox-img');
    this.lightboxScrollFrame = lb.querySelector('#lightbox-scroll-frame');
    this.lightboxCaption = lb.querySelector('#lightbox-caption');
    this.lightboxCounter = lb.querySelector('#lightbox-counter');
    this.lightboxZoomReset = lb.querySelector('#lightbox-zoom-reset');
    this.lightboxZoomIn = lb.querySelector('#lightbox-zoom-in');
    this.lightboxZoomOut = lb.querySelector('#lightbox-zoom-out');
    this.lightboxPrev = lb.querySelector('#lightbox-prev-btn');
    this.lightboxNext = lb.querySelector('#lightbox-next-btn');
    this.lightboxClose = lb.querySelector('#lightbox-close-btn');

    this.lightboxBackdrop.addEventListener('click', () => this.closeLightbox());
    this.lightboxClose.addEventListener('click', () => this.closeLightbox());
    this.lightboxZoomIn.addEventListener('click', () => this.stepLightboxZoom(1));
    this.lightboxZoomOut.addEventListener('click', () => this.stepLightboxZoom(-1));
    this.lightboxZoomReset.addEventListener('click', () => this.applyLightboxZoom('fit'));
    this.lightboxPrev.addEventListener('click', () => this.showLightboxItem(this.lightboxIndex - 1));
    this.lightboxNext.addEventListener('click', () => this.showLightboxItem(this.lightboxIndex + 1));

    this.lightboxImg.addEventListener('load', () => {
      if (this.isLightboxOpen()) this.applyLightboxZoom(this.lightboxMode);
    });

    this.lightboxImg.addEventListener('click', () => {
      if (this.lightboxMode === 'fit') {
        const { isDownscaled } = this.getLightboxMetrics();
        this.applyLightboxZoom(isDownscaled ? 1 : 1.5);
      } else {
        this.applyLightboxZoom('fit');
      }
    });
  }

  getLightboxMetrics() {
    const img = this.lightboxImg;
    const isSvg = /\.svg(\?|$)/i.test(img.getAttribute('src') || '');
    const natW = isSvg ? Math.max(img.naturalWidth || 1200, 1200) : (img.naturalWidth || 0);
    const natH = isSvg ? Math.max(img.naturalHeight || 760, 760) : (img.naturalHeight || 0);
    const frameW = Math.max(280, this.lightboxScrollFrame.clientWidth - 20);
    const frameH = Math.max(240, Math.round(window.innerHeight * 0.73));
    const isDownscaled = natW > frameW || natH > frameH;
    return { isSvg, natW, natH, frameW, frameH, isDownscaled };
  }

  getZoomSteps() {
    const { isSvg, isDownscaled } = this.getLightboxMetrics();
    if (isSvg) return ['fit', 1, 1.5, 2, 2.5];
    // Preserve native image quality: step to exact 1:1 native pixels first, cap raster zoom at 200% native
    return isDownscaled ? ['fit', 1, 1.5, 2] : ['fit', 1.5, 2];
  }

  stepLightboxZoom(delta) {
    const steps = this.getZoomSteps();
    const currentIdx = Math.max(0, steps.indexOf(this.lightboxMode));
    const nextIdx = Math.max(0, Math.min(steps.length - 1, currentIdx + delta));
    this.applyLightboxZoom(steps[nextIdx]);
  }

  isLightboxOpen() {
    return Boolean(this.lightbox && !this.lightbox.hidden);
  }

  openLightboxFromTrigger(trigger) {
    const allTriggers = [...this.viewport.querySelectorAll('.spread .visual-zoom-trigger')];
    const items = allTriggers.map((btn) => ({
      src: btn.dataset.zoomSrc,
      alt: btn.dataset.zoomAlt || '',
      caption: btn.dataset.zoomCaption || ''
    }));
    if (!items.length) return;

    const startIdx = Math.max(0, allTriggers.indexOf(trigger));
    this.lightboxItems = items;
    this.lightboxTrigger = trigger;
    this.lightbox.hidden = false;
    this.showLightboxItem(startIdx);
    requestAnimationFrame(() => {
      if (!this.lightbox.hidden) this.lightbox.classList.add('is-open');
    });
    this.lightboxClose.focus({ preventScroll: true });
  }

  showLightboxItem(idx) {
    const total = this.lightboxItems.length;
    if (!total) return;
    this.lightboxIndex = (idx + total) % total;
    const item = this.lightboxItems[this.lightboxIndex];

    this.lightboxMode = 'fit';
    this.lightboxImg.src = item.src;
    this.lightboxImg.alt = item.alt;
    this.lightboxCaption.textContent = item.caption || item.alt;
    this.lightboxCounter.textContent = total > 1 ? `Image ${this.lightboxIndex + 1} of ${total}` : 'Image preview';
    this.lightboxPrev.hidden = total <= 1;
    this.lightboxNext.hidden = total <= 1;
    this.applyLightboxZoom('fit');
  }

  applyLightboxZoom(mode) {
    const steps = this.getZoomSteps();
    const targetMode = steps.includes(mode) ? mode : 'fit';
    this.lightboxMode = targetMode;

    const { isSvg, natW, natH } = this.getLightboxMetrics();
    const isZoomed = targetMode !== 'fit';

    this.lightboxImg.classList.toggle('is-zoomed', isZoomed);
    this.lightboxScrollFrame.classList.toggle('is-zoomed', isZoomed);

    if (isZoomed && natW > 0) {
      const pixelW = Math.round(natW * targetMode);
      this.lightboxImg.style.width = `${pixelW}px`;
      this.lightboxImg.style.maxWidth = 'none';
      this.lightboxImg.style.maxHeight = 'none';
      this.lightboxZoomReset.textContent = targetMode === 1 ? '100%' : `${Math.round(targetMode * 100)}%`;
    } else {
      // Fit mode: never upscale raster images beyond their crisp 1:1 native dimensions
      this.lightboxImg.style.width = '';
      this.lightboxImg.style.maxWidth = (!isSvg && natW > 0) ? `min(100%, ${natW}px)` : '100%';
      this.lightboxImg.style.maxHeight = (!isSvg && natH > 0) ? `min(73vh, ${natH}px)` : '73vh';
      this.lightboxZoomReset.textContent = 'Fit';
      this.lightboxScrollFrame.scrollTop = 0;
      this.lightboxScrollFrame.scrollLeft = 0;
    }

    const idx = steps.indexOf(targetMode);
    this.lightboxZoomOut.disabled = idx <= 0;
    this.lightboxZoomIn.disabled = idx >= steps.length - 1;
  }

  closeLightbox(restoreFocus = true) {
    if (!this.isLightboxOpen()) return;
    this.lightbox.classList.remove('is-open');
    this.lightbox.hidden = true;
    this.applyLightboxZoom('fit');
    if (restoreFocus && this.lightboxTrigger && this.lightboxTrigger.isConnected) {
      this.lightboxTrigger.focus({ preventScroll: true });
    }
    this.lightboxTrigger = null;
  }

  setBooks(books) {
    this.books = new Map(books.map((b) => [b.id, b]));
  }

  cancelShellMotion() {
    this.shellAnims.forEach((anim) => {
      try { anim.cancel(); } catch (_) { /* ignore */ }
    });
    this.shellAnims = [];
    if (this.coverFlap) {
      this.coverFlap.remove();
      this.coverFlap = null;
    }
    this.dialog.style.transform = '';
    this.dialog.style.opacity = '';
    this.backdrop.style.opacity = '';
  }

  createCoverFlap(book) {
    const flap = document.createElement('div');
    flap.className = 'book-cover-flap';
    flap.dataset.theme = book.theme;
    flap.setAttribute('aria-hidden', 'true');
    flap.innerHTML = `
      <span class="book-flap-number">${escapeHtml(book.number)}</span>
      <span class="book-flap-title">${escapeHtml(book.title)}</span>
    `;
    return flap;
  }

  computeFlipTransform(triggerEl) {
    if (!triggerEl || !triggerEl.isConnected) return null;
    const triggerRect = triggerEl.getBoundingClientRect();
    const dialogRect = this.dialog.getBoundingClientRect();
    if (!triggerRect.width || !dialogRect.width) return null;

    const dx = (triggerRect.left + triggerRect.width / 2) - (dialogRect.left + dialogRect.width / 2);
    const dy = (triggerRect.top + triggerRect.height / 2) - (dialogRect.top + dialogRect.height / 2);
    const sx = Math.max(0.22, Math.min(0.92, triggerRect.width / dialogRect.width));
    const sy = Math.max(0.24, Math.min(0.92, triggerRect.height / dialogRect.height));
    return { dx, dy, sx, sy };
  }

  bindEvents() {
    this.backdrop.addEventListener('click', () => this.close());
    this.closeBtn.addEventListener('click', () => this.close());
    this.prevBtn.addEventListener('click', () => this.goTo(this.pageIndex - 1, 'prev'));
    this.nextBtn.addEventListener('click', () => this.goTo(this.pageIndex + 1, 'next'));

    this.tocBtn.addEventListener('click', () => {
      const isHidden = this.tocDrawer.hidden;
      this.tocDrawer.hidden = !isHidden;
      this.tocBtn.setAttribute('aria-expanded', String(isHidden));
    });

    this.viewport.addEventListener('click', (e) => {
      const trigger = e.target.closest('.visual-zoom-trigger');
      if (!trigger || !this.viewport.contains(trigger) || trigger.closest('.turn-stage')) return;
      this.openLightboxFromTrigger(trigger);
    });

    document.addEventListener('keydown', (e) => {
      if (!this.activeBook) return;
      if (this.isLightboxOpen()) {
        if (e.key === 'Escape') {
          e.preventDefault();
          this.closeLightbox(true);
        } else if (e.key === 'ArrowRight' && this.lightboxItems.length > 1) {
          e.preventDefault();
          this.showLightboxItem(this.lightboxIndex + 1);
        } else if (e.key === 'ArrowLeft' && this.lightboxItems.length > 1) {
          e.preventDefault();
          this.showLightboxItem(this.lightboxIndex - 1);
        } else if (e.key === '+' || e.key === '=') {
          e.preventDefault();
          this.stepLightboxZoom(1);
        } else if (e.key === '-') {
          e.preventDefault();
          this.stepLightboxZoom(-1);
        } else if (e.key === '0') {
          e.preventDefault();
          this.applyLightboxZoom('fit');
        }
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        this.close();
      } else if (e.key === 'ArrowRight') {
        if (this.pageIndex < this.activeBook.pages.length - 1) {
          e.preventDefault();
          this.goTo(this.pageIndex + 1, 'next');
        }
      } else if (e.key === 'ArrowLeft') {
        if (this.pageIndex > 0) {
          e.preventDefault();
          this.goTo(this.pageIndex - 1, 'prev');
        }
      } else if (e.key === 'Home') {
        e.preventDefault();
        this.goTo(0, 'prev');
      } else if (e.key === 'End') {
        e.preventDefault();
        this.goTo(this.activeBook.pages.length - 1, 'next');
      } else if (e.key === 'Tab') {
        this.trapFocus(e);
      }
    });

    this.viewport.addEventListener('touchstart', (e) => {
      if (e.touches.length !== 1) return;
      this.touchStartX = e.touches[0].clientX;
      this.touchStartY = e.touches[0].clientY;
    }, { passive: true });

    this.viewport.addEventListener('touchend', (e) => {
      if (this.touchStartX === null || !this.activeBook) return;
      const dx = e.changedTouches[0].clientX - this.touchStartX;
      const dy = e.changedTouches[0].clientY - this.touchStartY;
      this.touchStartX = null;
      this.touchStartY = null;

      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        if (dx < 0 && this.pageIndex < this.activeBook.pages.length - 1) {
          this.goTo(this.pageIndex + 1, 'next');
        } else if (dx > 0 && this.pageIndex > 0) {
          this.goTo(this.pageIndex - 1, 'prev');
        }
      }
    }, { passive: true });

    window.addEventListener('hashchange', () => this.openFromHash());
  }

  trapFocus(e) {
    const focusables = [...this.dialog.querySelectorAll(
      'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )].filter((el) => el.getClientRects().length);
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];

    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  setBackgroundInert(flag) {
    document.querySelectorAll('body > header, body > main, body > footer').forEach((el) => {
      el.inert = flag;
    });
  }

  open(bookId, pageIndex = 0, triggerEl = null, updateHash = true) {
    const book = this.books.get(bookId);
    if (!book) return;

    this.transitionToken += 1;
    const token = this.transitionToken;
    this.pageTurn.cancel();
    this.cancelShellMotion();

    if (!this.activeBook) {
      this.savedScrollY = window.scrollY;
    }

    if (this.triggerEl && this.triggerEl !== triggerEl) {
      this.triggerEl.classList.remove('is-lifted');
    }

    this.activeBook = book;
    this.pageIndex = Math.max(0, Math.min(pageIndex, book.pages.length - 1));
    this.triggerEl = triggerEl || document.querySelector(`[data-book-id="${bookId}"]`);
    this.focusReturnEl = this.triggerEl;

    this.titleEl.textContent = `${book.number} · ${book.title}`;
    this.dialog.dataset.bookTheme = book.theme;
    this.tocDrawer.hidden = true;
    this.tocBtn.setAttribute('aria-expanded', 'false');

    this.buildToc();
    this.buildDots();
    this.renderCurrent('next', updateHash, false);

    this.modal.hidden = false;
    this.modal.classList.remove('is-closing');
    this.modal.classList.add('is-open');
    document.body.classList.add('modal-open');
    this.setBackgroundInert(true);

    if (this.triggerEl) {
      this.triggerEl.classList.add('is-lifted');
    }

    if (!this.motion.matches) {
      const flip = this.computeFlipTransform(this.triggerEl);
      const fromTransform = flip
        ? `translate(${flip.dx}px, ${flip.dy}px) scale(${flip.sx}, ${flip.sy}) perspective(1800px) rotateY(-12deg)`
        : 'translateY(18px) scale(0.94) perspective(1800px) rotateY(-10deg)';

      const dialogAnim = this.dialog.animate(
        [
          { transform: fromTransform, opacity: 0.45 },
          { transform: 'translate(0px, 0px) scale(1, 1) perspective(1800px) rotateY(0deg)', opacity: 1 }
        ],
        { duration: BOOK_OPEN_DURATION, easing: BOOK_OPEN_EASE, fill: 'both' }
      );

      const backdropAnim = this.backdrop.animate(
        [{ opacity: 0 }, { opacity: 1 }],
        { duration: 300, easing: BOOK_OPEN_EASE, fill: 'both' }
      );

      // Tactile hinged cover swings open over the spread as the book lifts off the shelf
      const flap = this.createCoverFlap(book);
      this.coverFlap = flap;
      this.dialog.append(flap);
      const flapAnim = flap.animate(
        [
          { transform: 'perspective(1800px) rotateY(0deg)', opacity: 1 },
          { transform: 'perspective(1800px) rotateY(-88deg)', opacity: 0.85, offset: 0.58 },
          { transform: 'perspective(1800px) rotateY(-140deg)', opacity: 0 }
        ],
        { duration: BOOK_OPEN_DURATION, easing: BOOK_OPEN_EASE, fill: 'forwards' }
      );

      this.shellAnims = [dialogAnim, backdropAnim, flapAnim];
      const cleanup = () => {
        if (this.transitionToken !== token) return;
        this.cancelShellMotion();
      };
      dialogAnim.addEventListener('finish', cleanup, { once: true });
      setTimeout(cleanup, BOOK_OPEN_DURATION + 120);
    }

    this.closeBtn.focus({ preventScroll: true });
  }

  close(immediate = false) {
    if (!this.activeBook) return;

    this.transitionToken += 1;
    const token = this.transitionToken;
    const closingBook = this.activeBook;
    const returnTrigger = this.triggerEl;
    const returnFocus = this.focusReturnEl || returnTrigger;
    const scrollYToRestore = this.savedScrollY;

    this.closeLightbox(false);
    this.pageTurn.cancel();
    this.cancelShellMotion();
    this.activeBook = null;
    this.tocDrawer.hidden = true;
    this.tocBtn.setAttribute('aria-expanded', 'false');

    if (window.location.hash) {
      history.replaceState(history.state, '', window.location.pathname + window.location.search);
    }

    const finalizeClose = () => {
      if (this.transitionToken !== token) return;
      this.cancelShellMotion();
      this.modal.classList.remove('is-open', 'is-closing');
      this.modal.hidden = true;
      document.body.classList.remove('modal-open');
      this.setBackgroundInert(false);

      if (returnTrigger) {
        returnTrigger.classList.remove('is-lifted');
      }
      if (Math.abs(window.scrollY - scrollYToRestore) > 2) {
        window.scrollTo({ top: scrollYToRestore, behavior: 'instant' });
      }
      if (!immediate && returnFocus && returnFocus.isConnected) {
        returnFocus.focus({ preventScroll: true });
      }
    };

    if (immediate || this.motion.matches) {
      finalizeClose();
      return;
    }

    this.modal.classList.add('is-closing');

    // Measure live shelf target so the book glides cleanly back to its original slot
    const flip = this.computeFlipTransform(returnTrigger);
    const toTransform = flip
      ? `translate(${flip.dx}px, ${flip.dy}px) scale(${flip.sx}, ${flip.sy}) perspective(1800px) rotateY(10deg)`
      : 'translateY(18px) scale(0.92) perspective(1800px) rotateY(10deg)';

    // Hinged cover sweeps shut first, then the closed book settles back onto the shelf
    const flap = this.createCoverFlap(closingBook);
    this.coverFlap = flap;
    this.dialog.append(flap);

    const flapAnim = flap.animate(
      [
        { transform: 'perspective(1800px) rotateY(-136deg)', opacity: 0 },
        { transform: 'perspective(1800px) rotateY(-56deg)', opacity: 0.92, offset: 0.32 },
        { transform: 'perspective(1800px) rotateY(0deg)', opacity: 1, offset: 0.62 },
        { transform: 'perspective(1800px) rotateY(0deg)', opacity: 1 }
      ],
      { duration: BOOK_CLOSE_DURATION, easing: BOOK_CLOSE_EASE, fill: 'forwards' }
    );

    const dialogAnim = this.dialog.animate(
      [
        { transform: 'translate(0px, 0px) scale(1, 1) perspective(1800px) rotateY(0deg)', opacity: 1 },
        { transform: 'translate(0px, 2px) scale(0.985, 0.985) perspective(1800px) rotateY(3deg)', opacity: 1, offset: 0.28 },
        { transform: toTransform, opacity: 0 }
      ],
      { duration: BOOK_CLOSE_DURATION, easing: BOOK_CLOSE_EASE, fill: 'forwards' }
    );

    const backdropAnim = this.backdrop.animate(
      [
        { opacity: 1 },
        { opacity: 0.72, offset: 0.35 },
        { opacity: 0 }
      ],
      { duration: BOOK_CLOSE_DURATION, easing: BOOK_CLOSE_EASE, fill: 'forwards' }
    );

    this.shellAnims = [flapAnim, dialogAnim, backdropAnim];
    dialogAnim.addEventListener('finish', finalizeClose, { once: true });
    setTimeout(finalizeClose, BOOK_CLOSE_DURATION + 140);
  }

  buildToc() {
    this.tocList.innerHTML = '';
    this.activeBook.pages.forEach((page, idx) => {
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'toc-item-btn';
      btn.innerHTML = `<span class="toc-num">${String(idx + 1).padStart(2, '0')}</span><span>${escapeHtml(page.title)}</span>`;
      btn.addEventListener('click', () => {
        const dir = idx < this.pageIndex ? 'prev' : 'next';
        this.goTo(idx, dir);
        this.tocDrawer.hidden = true;
        this.tocBtn.setAttribute('aria-expanded', 'false');
      });
      li.appendChild(btn);
      this.tocList.appendChild(li);
    });
  }

  buildDots() {
    this.dotsEl.innerHTML = '';
    this.activeBook.pages.forEach((page, idx) => {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 'page-dot';
      dot.setAttribute('aria-label', `Go to page ${idx + 1}: ${page.title}`);
      dot.addEventListener('click', () => {
        const dir = idx < this.pageIndex ? 'prev' : 'next';
        this.goTo(idx, dir);
      });
      this.dotsEl.appendChild(dot);
    });
  }

  goTo(newIndex, direction = 'next') {
    if (!this.activeBook) return;
    this.closeLightbox(false);
    const clamped = Math.max(0, Math.min(newIndex, this.activeBook.pages.length - 1));
    if (clamped === this.pageIndex && this.viewport.innerHTML) return;
    this.pageIndex = clamped;
    this.renderCurrent(direction, true, true);
  }

  renderCurrent(direction, updateHash, animate = false) {
    const book = this.activeBook;
    const page = book.pages[this.pageIndex];
    const total = book.pages.length;

    const hadFocus = this.viewport.contains(document.activeElement);
    this.pageTurn.render(() => {
      this.viewport.innerHTML = renderSpread(book, page, direction, this.pageIndex);
      this.viewport.scrollTop = 0;
    }, direction, animate);
    if (hadFocus) this.viewport.focus({ preventScroll: true });

    // Preload immediate neighbor pages so subsequent page turns never show blank images
    preloadPageImages(book.pages[this.pageIndex + 1]);
    preloadPageImages(book.pages[this.pageIndex - 1]);

    this.prevBtn.disabled = this.pageIndex === 0;
    this.nextBtn.disabled = this.pageIndex === total - 1;
    if (document.activeElement?.disabled) this.viewport.focus({ preventScroll: true });
    this.counterEl.textContent = `Page ${this.pageIndex + 1} of ${total}`;

    this.tocList.querySelectorAll('.toc-item-btn').forEach((btn, idx) => {
      btn.setAttribute('aria-current', idx === this.pageIndex ? 'true' : 'false');
    });
    this.dotsEl.querySelectorAll('.page-dot').forEach((dot, idx) => {
      dot.setAttribute('aria-current', idx === this.pageIndex ? 'true' : 'false');
    });

    if (this.liveEl) {
      this.liveEl.textContent = `${book.title}, page ${this.pageIndex + 1} of ${total}: ${page.title}`;
    }

    if (updateHash) {
      const targetHash = `#${book.id}/${page.id}`;
      if (window.location.hash !== targetHash) {
        history.replaceState(history.state, '', targetHash);
      }
    }
  }

  openFromHash() {
    const raw = window.location.hash.replace(/^#/, '');
    if (!raw) {
      if (this.activeBook) this.close();
      return;
    }
    const [bookId, pageId] = raw.split('/');
    const book = this.books.get(bookId);
    if (!book) return;
    let idx = 0;
    if (pageId) {
      const found = book.pages.findIndex((p) => p.id === pageId);
      if (found >= 0) idx = found;
    }
    this.open(bookId, idx, null, false);
  }
}

async function loadLibraryData() {
  if (cachedLibraryData) return cachedLibraryData;
  const response = await fetch(DATA_URL);
  if (!response.ok) throw new Error(`Failed to load library data (${response.status})`);
  cachedLibraryData = await response.json();
  return cachedLibraryData;
}

function mountBooksForCurrentPage(data, reader) {
  const workShelf = document.getElementById('work-book-shelf');
  const aboutShelf = document.getElementById('about-book-shelf');
  const availableBooks = [];

  if (workShelf) {
    data.workBooks.forEach((book) => availableBooks.push(book));
    // Fallback if a page ever lacks pre-rendered semantic covers
    if (!workShelf.querySelector('.book-cover')) {
      workShelf.innerHTML = '';
      data.workBooks.forEach((book) => workShelf.appendChild(createBookCoverButton(book)));
    }
  }

  if (aboutShelf) {
    [data.lifeBook, data.footprintBook].filter(Boolean).forEach((book) => availableBooks.push(book));
    if (!aboutShelf.querySelector('.book-cover')) {
      aboutShelf.innerHTML = '';
      [data.lifeBook, data.footprintBook].filter(Boolean).forEach((book) => {
        aboutShelf.appendChild(createBookCoverButton(book));
      });
    }
  }

  reader.setBooks(availableBooks);

  // Hydrate pre-rendered semantic book covers in place (preserves raw HTML & prevents layout shift)
  document.querySelectorAll('.book-cover[data-book-id]').forEach((btn) => {
    if (readerBoundControls.has(btn)) return;
    readerBoundControls.add(btn);
    btn.addEventListener('click', () => {
      reader.open(btn.dataset.bookId, 0, btn, true);
    });
  });

  // Hydrate direct project titles in the editorial indexes to jump straight to that spread
  document.querySelectorAll('.project-open-trigger[data-book-id]').forEach((btn) => {
    if (readerBoundControls.has(btn)) return;
    readerBoundControls.add(btn);
    btn.addEventListener('click', () => {
      const bookId = btn.dataset.bookId;
      const pageId = btn.dataset.pageId;
      const book = reader.books.get(bookId);
      if (!book) return;
      const idx = pageId ? Math.max(0, book.pages.findIndex((p) => p.id === pageId)) : 0;
      const coverEl = document.querySelector(`.book-cover[data-book-id="${bookId}"]`);
      reader.open(bookId, idx, coverEl || btn, true);
      reader.focusReturnEl = btn;
    });
  });
}

async function initLibrary() {
  const workShelf = document.getElementById('work-book-shelf');
  const aboutShelf = document.getElementById('about-book-shelf');
  if (!workShelf && !aboutShelf) return;

  try {
    const data = await loadLibraryData();
    const reader = new LibraryReader([]);
    mountBooksForCurrentPage(data, reader);

    new EditionTurnNavigator({
      onBeforeLeave: () => {
        if (reader.activeBook) reader.close(true);
      },
      onPageMounted: async () => {
        const latestData = await loadLibraryData();
        mountBooksForCurrentPage(latestData, reader);
      }
    });

    reader.openFromHash();
  } catch (err) {
    console.error(err);
    // Progressive fallback: preserve the semantic HTML catalog instead of wiping it!
    document.documentElement.classList.remove('js');
  }
}

document.addEventListener('DOMContentLoaded', initLibrary);
