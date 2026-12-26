// Content changes synchronously; a disposable, inert paper leaf supplies motion.
// Repeated input cancels only the decoration, never the requested navigation.
export class PageTurn {
  constructor(viewport) {
    this.viewport = viewport;
    this.motion = matchMedia('(prefers-reduced-motion: reduce)');
    this.motion.addEventListener('change', () => this.cancel());
    window.addEventListener('resize', () => this.cancel());
  }

  cancel() {
    this.leaf?.remove();
    this.leaf = null;
  }

  render(update, direction, animate = true) {
    this.cancel();
    const spread = this.viewport.querySelector('.spread');
    let leaf;
    if (animate && spread && !this.motion.matches) {
      const desktop = matchMedia('(min-width: 860px)').matches;
      const source = desktop
        ? spread.querySelector(direction === 'prev' ? '.page-left' : '.page-right')
        : spread;
      leaf = source.cloneNode(true);
      leaf.removeAttribute('id');
      leaf.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));
      leaf.classList.add('turn-leaf');
      leaf.classList.toggle('turn-leaf-prev', direction === 'prev');
      leaf.setAttribute('aria-hidden', 'true');
      leaf.inert = true;
      const bounds = source.getBoundingClientRect();
      const frame = this.viewport.getBoundingClientRect();
      Object.assign(leaf.style, {
        left: `${bounds.left - frame.left}px`,
        top: `${bounds.top - frame.top}px`,
        width: `${bounds.width}px`, height: `${bounds.height}px`
      });
    }
    update();
    if (!leaf) return;
    this.leaf = leaf;
    this.viewport.append(leaf);
    const finish = () => {
      leaf.remove();
      if (this.leaf === leaf) this.leaf = null;
    };
    leaf.addEventListener('animationend', finish, { once: true });
    // Also clean up if a background tab, CSS override or resize interrupts motion.
    setTimeout(finish, 650);
  }
}
