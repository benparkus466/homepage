# PARKUS

Personal site built as a catalogue of works. Every work is a bounded unit with an ID (`CATEGORY-SUBCATEGORY-YYYYMMDD`), a date, a scope and a citation line. Literary work lives in a separate imprint at `/letters/`. Earlier front pages are frozen under `/archive/`. Concepts used in the texts link to a glossary, Wikipedia-style.

Run: `python3 -m http.server 8000` in this folder, open http://localhost:8000 (a server is required: pages read `catalog.xml`).

No build step, no dependencies. `catalog.xml` is the single index. See `CLAUDE.md` for the index format, the markup tags, how to add a work and how to deploy.
