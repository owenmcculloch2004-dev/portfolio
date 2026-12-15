# Updating the site

Edit the files in `src/`, commit and push to `main`. GitHub Actions runs `tools/build.py`, which copies `src/` to `dist/`
and adds visit tracking to every page, then publishes `dist/` to GitHub Pages in about a minute.

Preview locally with `python -m http.server 8811 --directory src`.
