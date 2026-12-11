# This repo is the source of the public site

Since Dec 11, 2026 the site is edited here, in `src/`. Do not run the artifact sync described below: it would
overwrite the Dec 11 restructure. The notes are kept for history only.

# Keeping the public site in step with the portfolio artifact

The portfolio is edited as a private Claude artifact (slug f85ce02a-17da-4e69-8d6a-4b1e6d44f4fd).
The public site is built from `src/`, which is a copy of that artifact's files.

After each republish of the artifact, a Claude session does this:
1. `list_files` on the artifact; save the JSON as /tmp/lf.json.
2. `python3 -I tools/diff.py . /tmp/lf.json` lists files to download and to remove.
3. `read_file` the listed paths (batches of up to 32, no max_bytes), copy each into `src/<path>`
   after checking its sha256; remove the dropped paths from `src/`.
4. `mv manifest.next.json manifest.json`, commit "Sync portfolio <version>", push to main.
GitHub Actions then rebuilds (adds tracking to every page) and redeploys in about a minute.

## Public-only overrides
`overrides/` holds files that replace their `src/` twin on the public site only. Today: the résumé PDF
with the phone number removed (Owen's call, Dec 10). If the build prints a WARNING that the résumé changed,
regenerate the override from the new PDF (drop the phone from the contact line) and update overrides.json.
