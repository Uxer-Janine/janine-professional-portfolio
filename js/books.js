import { PageTurn } from './page-turn.js';
import { EditionTurnNavigator } from './edition-turn.js';

/* ==========================================================================
   Janine Makorre — Reusable Interactive Book Reader
   Cohesive book open/close FLIP motion, bidirectional 3D page turns,
   Work <-> About page-turn transitions, clickable TOC, deep links & swipe
   ========================================================================== */

const DATA_URL = './data/library.json?v=paper-turn-2';
const BOOK_OPEN_EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
const BOOK_CLOSE_EASE = 'cubic-bezier(0.28, 0.08, 0.22, 1)';
const BOOK_OPEN_DURATION = 440;
const BOOK_CLOSE_DURATION = 400;

let cachedLibraryData = null;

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

function renderVisual(visual, extraClass = '') {
  if (!visual) return '';

  if (Array.isArray(visual.collage) && visual.collage.length) {
    const tiles = visual.collage
      .map((item) => {
        const pos = item.pos ? ` style="object-position: ${escapeHtml(item.pos)};"` : '';
        return `<div class="collage-tile"><img src="${escapeHtml(item.src)}" alt="${escapeHtml(item.alt)}"${pos} loading="eager" decoding="async"></div>`;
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
          <img src="${escapeHtml(visual.src)}" alt="${escapeHtml(visual.alt)}" loading="eager" decoding="async">
          <img src="${escapeHtml(visual.secondarySrc)}" alt="${escapeHtml(visual.secondaryAlt || visual.alt)}" loading="eager" decoding="async">
        </div>
        ${visual.caption ? `<figcaption class="visual-caption">${escapeHtml(visual.caption)}</figcaption>` : ''}
      </figure>
    `;
  }

  return `
    <figure>
      <div class="visual-frame ${fitClass}">
        <img src="${escapeHtml(visual.src)}" alt="${escapeHtml(visual.alt)}" loading="eager" decoding="async">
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

    this.setBooks(books);
    this.bindEvents();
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

    document.addEventListener('keydown', (e) => {
      if (!this.activeBook) return;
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
    const scrollYToRestore = this.savedScrollY;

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
      if (!immediate && returnTrigger && returnTrigger.isConnected) {
        returnTrigger.focus({ preventScroll: true });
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
    workShelf.innerHTML = '';
    data.workBooks.forEach((book) => {
      availableBooks.push(book);
      workShelf.appendChild(createBookCoverButton(book));
    });
  }

  if (aboutShelf) {
    aboutShelf.innerHTML = '';
    [data.lifeBook, data.footprintBook].filter(Boolean).forEach((book) => {
      availableBooks.push(book);
      aboutShelf.appendChild(createBookCoverButton(book));
    });
  }

  reader.setBooks(availableBooks);

  document.querySelectorAll('.book-cover').forEach((btn) => {
    btn.addEventListener('click', () => {
      reader.open(btn.dataset.bookId, 0, btn, true);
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
    const target = workShelf || aboutShelf;
    if (target) {
      target.innerHTML = '<p class="shelf-cue">Unable to load books. Open this site via a local web server or GitHub Pages.</p>';
    }
  }
}

document.addEventListener('DOMContentLoaded', initLibrary);
