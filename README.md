# Parkus

The site is divided into Headquarters (`/hq/`), Projects (`/1co/`), Essays (`/2co/`), and Miscellany (`/3co/`). Headquarters includes the home page, Index, Wiki, Contact, CV, and Archives. The HQ directory is at `/hq/home/`. Company rules are collected at `/hq/rules/`. Legacy `#rules` links on company pages lead to the corresponding section. Korean editions use the same paths under `/ko/`. Earlier versions are frozen under `/archive/ARCHIVE-*/`.

Build: `python build.py` (Python 3.8+, standard library only) compiles `src/pages/` into plain static HTML in `public/`: shared header and footer, everything from `public/catalog.xml` pre-rendered, Open Graph tags. `python build.py --check` exits 1 if `public/` is out of date.

Run: `python -m http.server 8000 --directory public`, open http://localhost:8000.

No frontend framework, no runtime dependencies; what is deployed is `public/` as is, plus one small Worker, `worker/index.js`, which fetches the prices for FX Spread and keeps the bids and the messages from the contact form at `/api/*`. To see the whole site with prices on this computer, run `npx wrangler dev --port 8732`. `catalog.xml` is the single index. See `CLAUDE.md` for the index format, the markup tags, how to add a work and how to deploy.

## QUATERNIO notation

[AGENTS.md](AGENTS.md) contains the shared editing rules for contributors and assistants. [src/notation.xml](src/notation.xml) defines the notebook type codes, notation reference, and palette. The build generates the live palette stylesheet and validates each XML note's tags, attributes, dates, and references.

Write new works in `src/notes/<catalogue-id>.xml` and include the note in the work page with `<pv-note ref="catalogue-id"></pv-note>`. Use `YYYY-MM-DD` for stored dates and keep note, topic, paragraph and figure IDs stable. Figure labels count from one after each `<topic>`. For cross-page links, use paths relative to `public/`, with the target filename and an optional fragment.

```xml
<note id="notation-example" type="나" date="2026-04-02" title="표기법 예시">
  <topic id="references">연결과 참조</topic>
  <p id="first">See <link href="#references">the topic</link> and <cite>인간과 상징</cite>.</p>
</note>
```

See [the full example](src/notes/notation-example.xml) and open `/examples/notation.html` after building. The original notebook image is linked from `/hq/archives/`. The sixteen-proposition essay is in the second company. Its old address redirects and its anchors carry over.

Use `var(--bg)` and `var(--paper)` for surfaces, `var(--link)` for link text, and `var(--accent)` for interactive emphasis. The link role resolves to the body text color. Run `python build.py` and `python build.py --check` before submitting an edit. The same check runs in GitHub Actions.
