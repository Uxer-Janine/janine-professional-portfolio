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
