"""Build the public site: copy src/ to dist/ and add the tracking script to every HTML page.
Usage: python3 -I tools/build.py <repo_root>"""
import json, os, re, shutil, sys
root = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else ".")
src, dist = os.path.join(root, "src"), os.path.join(root, "dist")
cfg = json.load(open(os.path.join(root, "posthog.json")))
man = json.load(open(os.path.join(root, "manifest.json")))
cfg["version"] = man.get("version", "")
if os.path.exists(dist):
    shutil.rmtree(dist)
shutil.copytree(src, dist)
os.makedirs(os.path.join(dist, "js"), exist_ok=True)
shutil.copy(os.path.join(root, "tools", "track.js"), os.path.join(dist, "js", "track.js"))
n = 0
for d, _, files in os.walk(dist):
    for f in files:
        if not f.endswith(".html"):
            continue
        p = os.path.join(d, f)
        rel = os.path.relpath(dist, d)
        pre = "" if rel == "." else rel.replace(os.sep, "/") + "/"
        html = open(p, encoding="utf-8").read()
        tag = ('<script>window.__PH=%s;</script><script src="%sjs/track.js" defer></script>\n'
               % (json.dumps(cfg), pre))
        html, k = re.subn(r"</head>", tag + "</head>", html, count=1, flags=re.I)
        if k:
            n += 1
            open(p, "w", encoding="utf-8").write(html)
# public-only replacements (e.g. résumé without phone number), keyed to the source file they replace
import hashlib
ov = os.path.join(root, "overrides")
ovm = json.load(open(os.path.join(ov, "overrides.json"))) if os.path.exists(os.path.join(ov, "overrides.json")) else {}
for rel, want in ovm.items():
    have = hashlib.sha256(open(os.path.join(src, rel), "rb").read()).hexdigest()
    if have != want:
        print(f"WARNING: {rel} changed in the portfolio; public override is from an older version. Regenerate it.")
    shutil.copy(os.path.join(ov, rel), os.path.join(dist, rel))
open(os.path.join(dist, ".nojekyll"), "w").close()
print(f"built {n} pages into {dist}")
