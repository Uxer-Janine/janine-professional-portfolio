// Smooth, bidirectional physical page-turn transition between Work and About.
// Prefetches the sibling document on idle so transitions have zero blank frames,
// preserves real URLs and browser history (Back/Forward), and degrades cleanly
// to standard links when JavaScript is unavailable or reduced motion is active.

const EDITION_EASE = 'cubic-bezier(0.28, 0.08, 0.22, 1)';
const EDITION_DURATION = 520;

const docCache = new Map();

function normalizePath(urlObj) {
  let path = urlObj.pathname;
  if (path.endsWith('/')) path += 'index.html';
  return path;
}

function getEditionFromPath(pathname) {
  return pathname.toLowerCase().endsWith('/about.html') ? 'about' : 'work';
}

function isSameSiteEditionLink(anchor) {
  if (!anchor || anchor.target || anchor.hasAttribute('download')) return false;
  const href = anchor.getAttribute('href');
  if (!href || href.startsWith('#') || href.startsWith('mailto:')) return false;
  let url;
  try {
    url = new URL(anchor.href, window.location.href);
  } catch {
    return false;
  }
  if (url.origin !== window.location.origin) return false;
  const normalized = normalizePath(url).toLowerCase();
  return normalized.endsWith('/index.html') || normalized.endsWith('/about.html');
}

async function fetchEditionDocument(url) {
  const key = normalizePath(url);
  if (docCache.has(key)) return docCache.get(key);

  const response = await fetch(url.href, { credentials: 'same-origin' });
  if (!response.ok) throw new Error(`Failed to load ${url.pathname} (${response.status})`);
  const html = await response.text();
  const parsed = new DOMParser().parseFromString(html, 'text/html');
  const main = parsed.querySelector('main#main');
  if (!main) throw new Error(`Missing #main in ${url.pathname}`);

  const record = {
    title: parsed.title,
    edition: parsed.documentElement.dataset.edition || getEditionFromPath(key),
    mainHtml: main.innerHTML
  };
  docCache.set(key, record);
  return record;
}

export class EditionTurnNavigator {
  constructor({ onBeforeLeave, onPageMounted }) {
    this.onBeforeLeave = onBeforeLeave;
    this.onPageMounted = onPageMounted;
    this.transitioning = false;
    this.activeAnims = [];
    this.overlay = null;
    this.motion = matchMedia('(prefers-reduced-motion: reduce)');

    this.cacheCurrentDocument();
    this.bindEvents();
    this.prefetchSibling();
  }

  cacheCurrentDocument() {
    const currentUrl = new URL(window.location.href);
    const key = normalizePath(currentUrl);
    const main = document.querySelector('main#main');
    if (main) {
      docCache.set(key, {
        title: document.title,
        edition: document.documentElement.dataset.edition || getEditionFromPath(key),
        mainHtml: main.innerHTML
      });
    }
    if (!history.state || !history.state.edition) {
      history.replaceState(
        { edition: getEditionFromPath(key), path: key },
        '',
        window.location.href
      );
    }
  }

  prefetchSibling() {
    const currentEdition = getEditionFromPath(normalizePath(new URL(window.location.href)));
    const siblingHref = currentEdition === 'about' ? './index.html' : './about.html';
    const siblingUrl = new URL(siblingHref, window.location.href);

    const run = () => {
      fetchEditionDocument(siblingUrl).catch(() => { /* fallback to click-time fetch */ });
    };
    if ('requestIdleCallback' in window) {
      window.requestIdleCallback(run, { timeout: 1500 });
    } else {
      setTimeout(run, 400);
    }
  }

  bindEvents() {
    document.addEventListener('click', (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
        return;
      }
      const anchor = e.target.closest('a[href]');
      if (!isSameSiteEditionLink(anchor)) return;

      const targetUrl = new URL(anchor.href, window.location.href);
      const currentPath = normalizePath(new URL(window.location.href));
      const targetPath = normalizePath(targetUrl);

      // Clicking the active page link should close any open book smoothly or scroll up gently
      if (targetPath === currentPath) {
        e.preventDefault();
        if (this.onBeforeLeave) this.onBeforeLeave();
        if (window.scrollY > 4) {
          window.scrollTo({ top: 0, behavior: this.motion.matches ? 'auto' : 'smooth' });
        }
        return;
      }

      e.preventDefault();
      this.navigate(targetUrl, true);
    });

    window.addEventListener('popstate', () => {
      const targetUrl = new URL(window.location.href);
      const targetEdition = getEditionFromPath(normalizePath(targetUrl));
      const currentEdition = document.documentElement.dataset.edition || 'work';
      if (targetEdition !== currentEdition) {
        this.navigate(targetUrl, false);
      }
    });
  }

  cancelMotion() {
    this.activeAnims.forEach((anim) => {
      try { anim.cancel(); } catch (_) { /* ignore */ }
    });
    this.activeAnims = [];
    if (this.overlay) {
      this.overlay.remove();
      this.overlay = null;
    }
    document.documentElement.classList.remove('is-edition-turning');
  }

  updateHeaderNav(targetEdition) {
    document.querySelectorAll('.primary-nav a').forEach((link) => {
      const url = new URL(link.href, window.location.href);
      const linkEdition = getEditionFromPath(normalizePath(url));
      if (linkEdition === targetEdition) {
        link.setAttribute('aria-current', 'page');
      } else {
        link.removeAttribute('aria-current');
      }
    });
  }

  async navigate(targetUrl, pushHistory) {
    if (this.transitioning) {
      this.cancelMotion();
    }
    this.transitioning = true;

    try {
      if (this.onBeforeLeave) this.onBeforeLeave();

      const currentMain = document.querySelector('main#main');
      if (!currentMain) {
        window.location.href = targetUrl.href;
        return;
      }

      const currentEdition = document.documentElement.dataset.edition === 'about' ? 'about' : 'work';
      const targetRecord = await fetchEditionDocument(targetUrl);
      const targetEdition = targetRecord.edition === 'about' ? 'about' : 'work';
      const direction = (currentEdition === 'work' && targetEdition === 'about') ? 'forward' : 'backward';

      const mainRect = currentMain.getBoundingClientRect();
      const outgoingSnapshot = currentMain.cloneNode(true);
      outgoingSnapshot.removeAttribute('id');
      outgoingSnapshot.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'));

      // Update real document state synchronously
      document.title = targetRecord.title;
      if (targetEdition === 'about') {
        document.documentElement.dataset.edition = 'about';
      } else {
        delete document.documentElement.dataset.edition;
      }
      this.updateHeaderNav(targetEdition);

      if (pushHistory) {
        history.pushState(
          { edition: targetEdition, path: normalizePath(targetUrl) },
          '',
          targetUrl.href
        );
      }

      // Mount incoming page content and bind its shelf books before animating
      currentMain.innerHTML = targetRecord.mainHtml;
      window.scrollTo({ top: 0, behavior: 'instant' });
      if (this.onPageMounted) {
        await this.onPageMounted(targetEdition);
      }

      if (!this.motion.matches) {
        await this.animateEditionTurn(currentMain, outgoingSnapshot, mainRect, direction);
      }

      // Announce & move focus cleanly to new page main landmark without visual focus jump
      currentMain.setAttribute('tabindex', '-1');
      currentMain.focus({ preventScroll: true });
      this.prefetchSibling();
    } catch (err) {
      console.error(err);
      window.location.href = targetUrl.href;
    } finally {
      this.transitioning = false;
    }
  }

  animateEditionTurn(liveMain, outgoingSnapshot, mainRect, direction) {
    return new Promise((resolve) => {
      const header = document.querySelector('.site-header');
      const topOffset = header ? header.getBoundingClientRect().bottom : Math.max(0, mainRect.top);
      const viewHeight = Math.max(window.innerHeight - topOffset, 420);

      const overlay = document.createElement('div');
      overlay.className = 'edition-turn-stage';
      overlay.setAttribute('aria-hidden', 'true');
      overlay.inert = true;
      overlay.style.top = `${topOffset}px`;
      overlay.style.height = `${viewHeight}px`;

      const incomingClone = liveMain.cloneNode(true);
      incomingClone.removeAttribute('id');
      incomingClone.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'));
      incomingClone.querySelectorAll('img').forEach((img) => { img.loading = 'eager'; });

      let primaryAnim;

      if (direction === 'forward') {
        // Work -> About: Outgoing Work sheet lifts cleanly from left binding over live About page
        const underShadow = document.createElement('div');
        underShadow.className = 'edition-under-shadow';

        const sheet = document.createElement('div');
        sheet.className = 'edition-turn-sheet edition-sheet-forward';
        sheet.append(outgoingSnapshot);

        overlay.append(underShadow, sheet);
        document.body.append(overlay);
        this.overlay = overlay;
        document.documentElement.classList.add('is-edition-turning');

        primaryAnim = sheet.animate(
          [
            { transform: 'rotateY(0deg)', opacity: 1, boxShadow: '6px 0 22px rgba(23,26,56,0.10)' },
            { transform: 'rotateY(-68deg)', opacity: 0.96, boxShadow: '28px 0 56px rgba(23,26,56,0.22)', offset: 0.56 },
            { transform: 'rotateY(-106deg)', opacity: 0, boxShadow: '8px 0 18px rgba(23,26,56,0.06)' }
          ],
          { duration: EDITION_DURATION, easing: EDITION_EASE, fill: 'forwards' }
        );

        const shadowAnim = underShadow.animate(
          [
            { opacity: 0.36 },
            { opacity: 0.14, offset: 0.52 },
            { opacity: 0 }
          ],
          { duration: EDITION_DURATION, easing: EDITION_EASE, fill: 'forwards' }
        );
        this.activeAnims = [primaryAnim, shadowAnim];
      } else {
        // About -> Work: Hold About underneath while incoming Work sheet folds smoothly back from left binding
        const hold = document.createElement('div');
        hold.className = 'edition-turn-hold';
        hold.append(outgoingSnapshot);

        const underShadow = document.createElement('div');
        underShadow.className = 'edition-under-shadow';
        hold.append(underShadow);

        const sheet = document.createElement('div');
        sheet.className = 'edition-turn-sheet edition-sheet-backward';
        sheet.append(incomingClone);

        overlay.append(hold, sheet);
        document.body.append(overlay);
        this.overlay = overlay;
        document.documentElement.classList.add('is-edition-turning');

        primaryAnim = sheet.animate(
          [
            { transform: 'rotateY(-104deg)', opacity: 0.14, boxShadow: '28px 0 52px rgba(23,26,56,0.22)' },
            { transform: 'rotateY(-36deg)', opacity: 0.96, boxShadow: '18px 0 38px rgba(23,26,56,0.16)', offset: 0.5 },
            { transform: 'rotateY(0deg)', opacity: 1, boxShadow: '0 0 0 rgba(23,26,56,0)' }
          ],
          { duration: EDITION_DURATION, easing: EDITION_EASE, fill: 'forwards' }
        );

        const shadowAnim = underShadow.animate(
          [
            { opacity: 0 },
            { opacity: 0.28, offset: 0.45 },
            { opacity: 0.08, offset: 0.85 },
            { opacity: 0 }
          ],
          { duration: EDITION_DURATION, easing: EDITION_EASE, fill: 'forwards' }
        );
        this.activeAnims = [primaryAnim, shadowAnim];
      }

      const done = () => {
        this.cancelMotion();
        resolve();
      };
      primaryAnim.addEventListener('finish', done, { once: true });
      setTimeout(done, EDITION_DURATION + 180);
    });
  }
}
