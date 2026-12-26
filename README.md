# Janine Makorre — Personal Website

> **Designing with people. Building with data.**

A personal library website built with plain HTML, modular CSS, vanilla JavaScript, and a single JSON content file — designed to showcase work across four interactive books today and evolve smoothly into a permanent personal website over time.

---

## Structure

```text
.
├── index.html          # Work (default landing page — 4 interactive books)
├── about.html          # About (portrait, intro, life outside work, Digital Footprint book)
├── favicon.svg         # Brand monogram favicon
├── data/
│   └── library.json    # All book collections, project pages, and platform links
├── css/
│   └── styles.css      # Brand design tokens, tactile book covers, editorial spread & responsive CSS
├── js/
│   └── books.js        # Accessible book dialog, Contents drawer, deep links, keyboard & swipe controls
├── media/
│   ├── images/         # Portrait (solo.jpg)
│   ├── work/           # Authentic verified project visuals + PROVENANCE.md
│   ├── life/           # Real personal/community photo collages + custom Golf/Baking avatars
│   └── icons/          # MIT-licensed Bootstrap platform icons
├── robots.txt
└── sitemap.xml
```

### Archived Legacy Site
The previous multi-section portfolio (including older case-study pages, CVs, and planning inventories) is preserved unchanged on the `archive/legacy-portfolio` Git branch.

---

## Running Locally

Because `js/books.js` loads `./data/library.json` via `fetch()`, preview the site through a local static server rather than opening `index.html` via `file://`:

```bash
python -m http.server 8000
```

Then visit `http://localhost:8000/`.

---

## Managing Projects & Adding Future Collections

All content is separated from presentation inside `data/library.json`:

- **Add, edit, or reorder a project:** Update the `pages` array inside the relevant book in `workBooks`.
- **Add a new collection later** (e.g., *The Alchemist Hour*, *Research & Ideas*, *Learning in Public*): Append a new book object to `workBooks` (or create a dedicated page referencing a new key in `data/library.json`) with a unique `id`, `number`, `title`, `theme` (`navy`, `burgundy`, `blush`, `peach`, or `linen`), and `pages[]`.
- **Shareable deep links:** Every open page automatically updates the URL hash (for example `#data-ai/gaia-agent` or `#tech-human-rights/campus-shield`), allowing direct links to any project spread.
- **Asset traceability:** Whenever you add a visual to `media/work/`, record its origin in `media/work/PROVENANCE.md`.

---

## Migrating to a Custom Domain (Future)

All internal navigation, stylesheets, scripts, icons, and images use portable relative paths (`./...`), so no code rewrite is needed when moving off GitHub Pages' subpath.

When you purchase a personal domain (for example `janinemakorre.com`):

1. **Add DNS records at your registrar:**
   - For an apex domain (`janinemakorre.com`), add GitHub Pages `A` records (`185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`) and optionally `AAAA` records (`2606:50c0:8000::153` through `8003::153`).
   - For `www.janinemakorre.com`, add a `CNAME` record pointing to `uxer-janine.github.io`.
2. **Configure GitHub Pages:**
   - Go to **Repository Settings → Pages → Custom domain**, enter your domain, save (this creates a `CNAME` file at the repository root), and enable **Enforce HTTPS** once DNS propagates.
3. **Update absolute metadata URLs:**
   - Update the two `<loc>` entries in `sitemap.xml` and optionally add an absolute `og:url` / `og:image` in `index.html` and `about.html` pointing to your new domain.


## Page-turn interactions

Reader navigation uses `js/page-turn.js`: it commits the destination immediately,
then animates an inert copy of the outgoing leaf. Repeated input replaces that
copy, so navigation never waits on an animation queue. Closing, reopening,
resizing, and changing motion preferences remove pending decoration safely.
Desktop leaves pivot around the binding; mobile uses the stacked spread as one
leaf. Perspective, a slight skew, edge shading and shadows suggest paper curvature.

Work/About keeps ordinary document links and browser history. Native cross-document
View Transitions reuse the reader's `paperTurn` CSS keyframes, with opposite
pivots for each direction. No animation libraries or extra network requests were
added. Browsers without cross-document View Transitions use normal navigation.
Reduced-motion users receive immediate content changes without page turns.
The Book 4 slug remains `tech-human-rights` to preserve existing shared links;
its visible title and metadata are **Tech for Advocacy**.

### Validation

Verified in Chrome on desktop and at 390 × 844 CSS pixels:

- Next/Previous, repeated direction changes, Home/End and arrow keys.
- Contents jumps, page counters, boundary controls and existing deep links.
- Forward/backward touch swipes using browser touch-event emulation.
- Work/About links and browser Back/Forward retain the correct URLs and content.
- Reduced-motion emulation produces no animated reader leaves.
- Closing restores cover focus; background content is inert while the dialog is open.
- No horizontal document overflow; page content remains scrollable on mobile.
- JavaScript syntax checks and `git diff --check` pass. A comparison against the
  original library JSON confirms every content field is unchanged except Book 4's title.

Physical-device testing and other browser engines were not performed. Paper
curvature is a lightweight CSS approximation rather than a mesh simulation.

![Work library with renamed fourth book](docs/screenshots/work.jpg)
![About edition](docs/screenshots/about.jpg)
![Desktop book reader](docs/screenshots/book-turn.jpg)
![Mobile book reader](docs/screenshots/mobile-reader.jpg)
