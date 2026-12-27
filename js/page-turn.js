// Bidirectional 3D physical page-turn motion built on synchronous DOM updates.
// Desktop (>= 860px) renders a true two-sided turning sheet anchored at the
// center spine; mobile renders a full-width single-leaf turn. Repeated input
// cancels only in-flight decorative motion, never requested navigation.

const PAGE_EASE = 'cubic-bezier(0.28, 0.08, 0.22, 1)';
const DESKTOP_DURATION = 520;
const MOBILE_DURATION = 420;

function sanitizeClone(node) {
  const clone = node.cloneNode(true);
  clone.removeAttribute('id');
  clone.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'));
  clone.querySelectorAll('img').forEach((img) => {
    img.loading = 'eager';
    img.decoding = 'sync';
  });
  return clone;
}

export class PageTurn {
  constructor(viewport) {
    this.viewport = viewport;
    this.stage = null;
    this.animations = [];
    this.cleanupTimer = null;
    this.motion = matchMedia('(prefers-reduced-motion: reduce)');
    this.onCancel = () => this.cancel();
    this.motion.addEventListener('change', this.onCancel);
    window.addEventListener('resize', this.onCancel);
  }

  cancel() {
    if (this.cleanupTimer) {
      clearTimeout(this.cleanupTimer);
      this.cleanupTimer = null;
    }
    this.animations.forEach((anim) => {
      try { anim.cancel(); } catch (_) { /* ignore */ }
    });
    this.animations = [];
    if (this.stage) {
      this.stage.remove();
      this.stage = null;
    }
    this.viewport.classList.remove('is-turning');
  }

  render(update, direction = 'next', animate = true) {
    this.cancel();

    const oldSpread = this.viewport.querySelector('.spread');
    const canAnimate = animate && oldSpread && !this.motion.matches;

    if (!canAnimate) {
      update();
      return;
    }

    const desktop = matchMedia('(min-width: 860px)').matches;
    const frameRect = this.viewport.getBoundingClientRect();

    if (desktop) {
      this.renderDesktopTurn(oldSpread, frameRect, update, direction);
    } else {
      this.renderMobileTurn(oldSpread, frameRect, update, direction);
    }
  }

  renderDesktopTurn(oldSpread, frameRect, update, direction) {
    const oldLeft = oldSpread.querySelector('.page-left');
    const oldRight = oldSpread.querySelector('.page-right');
    if (!oldLeft || !oldRight) {
      update();
      return;
    }

    const leftRect = oldLeft.getBoundingClientRect();
    const rightRect = oldRight.getBoundingClientRect();
    const scrollTop = this.viewport.scrollTop;

    const oldLeftClone = sanitizeClone(oldLeft);
    const oldRightClone = sanitizeClone(oldRight);

    // Commit new spread synchronously for immediate accessibility & focus stability
    update();

    const newSpread = this.viewport.querySelector('.spread');
    const newLeft = newSpread?.querySelector('.page-left');
    const newRight = newSpread?.querySelector('.page-right');
    if (!newLeft || !newRight) return;

    const newLeftClone = sanitizeClone(newLeft);
    const newRightClone = sanitizeClone(newRight);

    const isPrev = direction === 'prev';
    const stageHeight = Math.max(frameRect.height, newSpread.offsetHeight, leftRect.height, rightRect.height);
    const stage = document.createElement('div');
    stage.className = 'turn-stage turn-stage-desktop';
    stage.setAttribute('aria-hidden', 'true');
    stage.inert = true;
    stage.style.top = '0px';
    stage.style.height = `${stageHeight}px`;

    const leftBox = {
      left: `${leftRect.left - frameRect.left}px`,
      top: '0px',
      width: `${leftRect.width}px`,
      height: `${stageHeight}px`
    };
    const rightBox = {
      left: `${rightRect.left - frameRect.left}px`,
      top: '0px',
      width: `${rightRect.width}px`,
      height: `${stageHeight}px`
    };

    // Hold the stationary destination half underneath until the turning sheet lands
    const hold = document.createElement('div');
    hold.className = 'turn-hold';
    Object.assign(hold.style, isPrev ? rightBox : leftBox);
    hold.append(isPrev ? oldRightClone : oldLeftClone);

    // Dynamic shadow cast onto the stationary side as the leaf closes over it
    const holdShadow = document.createElement('div');
    holdShadow.className = `turn-cast-shadow ${isPrev ? 'turn-cast-right' : 'turn-cast-left'}`;
    hold.append(holdShadow);

    // Subtle lift shadow on the newly uncovered side
    const revealShadow = document.createElement('div');
    revealShadow.className = `turn-reveal-shadow ${isPrev ? 'turn-reveal-left' : 'turn-reveal-right'}`;
    Object.assign(revealShadow.style, isPrev ? leftBox : rightBox);

    // True double-sided 3D turning leaf anchored on the center spine
    const sheet = document.createElement('div');
    sheet.className = `turn-sheet ${isPrev ? 'turn-sheet-prev' : 'turn-sheet-next'}`;
    Object.assign(sheet.style, isPrev ? leftBox : rightBox);

    const frontFace = document.createElement('div');
    frontFace.className = 'turn-face turn-face-front';
    frontFace.append(isPrev ? oldLeftClone : oldRightClone);

    const backFace = document.createElement('div');
    backFace.className = 'turn-face turn-face-back';
    backFace.append(isPrev ? newRightClone : newLeftClone);

    sheet.append(frontFace, backFace);
    stage.append(hold, revealShadow, sheet);

    this.stage = stage;
    this.viewport.classList.add('is-turning');
    this.viewport.append(stage);

    const endAngle = isPrev ? 180 : -180;
    const midAngle = isPrev ? 90 : -90;

    const sheetAnim = sheet.animate(
      [
        { transform: 'rotateY(0deg)', boxShadow: isPrev ? '-2px 4px 10px rgba(23,26,56,0.06)' : '2px 4px 10px rgba(23,26,56,0.06)' },
        { transform: `rotateY(${midAngle}deg)`, boxShadow: isPrev ? '-24px 10px 36px rgba(23,26,56,0.22)' : '24px 10px 36px rgba(23,26,56,0.22)', offset: 0.5 },
        { transform: `rotateY(${endAngle}deg)`, boxShadow: '0 2px 6px rgba(23,26,56,0.04)' }
      ],
      { duration: DESKTOP_DURATION, easing: PAGE_EASE, fill: 'forwards' }
    );

    const revealAnim = revealShadow.animate(
      [
        { opacity: 0.42 },
        { opacity: 0.14, offset: 0.55 },
        { opacity: 0 }
      ],
      { duration: DESKTOP_DURATION, easing: PAGE_EASE, fill: 'forwards' }
    );

    const holdShadowAnim = holdShadow.animate(
      [
        { opacity: 0 },
        { opacity: 0.34, offset: 0.5 },
        { opacity: 0.08, offset: 0.88 },
        { opacity: 0 }
      ],
      { duration: DESKTOP_DURATION, easing: PAGE_EASE, fill: 'forwards' }
    );

    this.animations = [sheetAnim, revealAnim, holdShadowAnim];
    this.scheduleFinish(stage, sheetAnim, DESKTOP_DURATION + 140);
  }

  renderMobileTurn(oldSpread, frameRect, update, direction) {
    const isPrev = direction === 'prev';
    const scrollTop = this.viewport.scrollTop;
    const oldClone = sanitizeClone(oldSpread);

    update();

    const newSpread = this.viewport.querySelector('.spread');
    if (!newSpread) return;

    const stage = document.createElement('div');
    stage.className = 'turn-stage turn-stage-mobile';
    stage.setAttribute('aria-hidden', 'true');
    stage.inert = true;
    stage.style.top = `${scrollTop}px`;
    stage.style.height = `${frameRect.height}px`;

    if (!isPrev) {
      // Forward: outgoing single page lifts from the left spine to reveal new page
      const leaf = document.createElement('div');
      leaf.className = 'turn-mobile-leaf';
      leaf.append(oldClone);
      stage.append(leaf);

      this.stage = stage;
      this.viewport.classList.add('is-turning');
      this.viewport.append(stage);

      const leafAnim = leaf.animate(
        [
          { transform: 'rotateY(0deg)', opacity: 1, boxShadow: '4px 6px 18px rgba(23,26,56,0.12)' },
          { transform: 'rotateY(-64deg)', opacity: 0.96, boxShadow: '22px 10px 36px rgba(23,26,56,0.22)', offset: 0.58 },
          { transform: 'rotateY(-102deg)', opacity: 0, boxShadow: '6px 4px 12px rgba(23,26,56,0.06)' }
        ],
        { duration: MOBILE_DURATION, easing: PAGE_EASE, fill: 'forwards' }
      );
      this.animations = [leafAnim];
      this.scheduleFinish(stage, leafAnim, MOBILE_DURATION + 140);
    } else {
      // Backward: hold old page underneath while incoming page folds cleanly down from left spine
      const newClone = sanitizeClone(newSpread);
      const hold = document.createElement('div');
      hold.className = 'turn-mobile-hold';
      hold.append(oldClone);

      const leaf = document.createElement('div');
      leaf.className = 'turn-mobile-leaf';
      leaf.append(newClone);

      stage.append(hold, leaf);
      this.stage = stage;
      this.viewport.classList.add('is-turning');
      this.viewport.append(stage);

      const leafAnim = leaf.animate(
        [
          { transform: 'rotateY(-98deg)', opacity: 0.15, boxShadow: '22px 10px 34px rgba(23,26,56,0.22)' },
          { transform: 'rotateY(-36deg)', opacity: 0.96, boxShadow: '14px 8px 26px rgba(23,26,56,0.16)', offset: 0.48 },
          { transform: 'rotateY(0deg)', opacity: 1, boxShadow: '0 0 0 rgba(23,26,56,0)' }
        ],
        { duration: MOBILE_DURATION, easing: PAGE_EASE, fill: 'forwards' }
      );
      this.animations = [leafAnim];
      this.scheduleFinish(stage, leafAnim, MOBILE_DURATION + 140);
    }
  }

  scheduleFinish(stage, primaryAnim, fallbackMs) {
    const finish = () => {
      if (this.stage === stage) {
        this.cancel();
      }
    };
    primaryAnim.addEventListener('finish', finish, { once: true });
    this.cleanupTimer = setTimeout(finish, fallbackMs);
  }
}
