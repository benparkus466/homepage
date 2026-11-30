# PARKUS

Personal site built as a catalogue of works. Every work is a bounded unit with an ID (`CATEGORY-SUBCATEGORY-YYYYMMDD`), a date, a scope and a citation line. Literary work lives in a separate imprint at `/letters/`. Earlier front pages are frozen under `/archive/`. Concepts used in the texts link to a glossary, Wikipedia-style.

Build: `python build.py` (Python 3.8+, standard library only) compiles `src/pages/` into plain static HTML in `public/`: shared header and footer, everything from `public/catalog.xml` pre-rendered, Open Graph tags. `python build.py --check` exits 1 if `public/` is out of date.

Run: `python -m http.server 8000 --directory public`, open http://localhost:8000.

No frontend framework, no runtime dependencies; what is deployed is `public/` as is. `catalog.xml` is the single index. See `CLAUDE.md` for the index format, the markup tags, how to add a work and how to deploy.
