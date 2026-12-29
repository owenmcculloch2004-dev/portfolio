"""Build the public site: copy src/ to dist/ and write the tracking script into the head of every HTML page.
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
track = open(os.path.join(root, "tools", "track.js"), encoding="utf-8").read().strip()
assert "</script" not in track.lower()
n = moved = 0
for d, _, files in os.walk(dist):
    for f in files:
        if not f.endswith(".html"):
            continue
        p = os.path.join(d, f)
        rel = os.path.relpath(dist, d)
        pre = "" if rel == "." else rel.replace(os.sep, "/") + "/"
        html = open(p, encoding="utf-8").read()
        # Pages that only forward to the new site: forward at once, keep ?ref= and say which old page was used.
        m = re.search(r'http-equiv="refresh" content="0; url=([^"#?]+)(#[^"]*)?"', html)
        if m:
            old = os.path.relpath(p, dist).replace(os.sep, "/")
            js = ("<script>(function(){var q=new URLSearchParams(location.search),r='';try{r=document.referrer?new URL(document.referrer).host+'/':'';}catch(e){}"
                  "q.set('via',r+%s);location.replace(%s+'?'+q+(location.hash||%s));})();</script>"
                  % (json.dumps(old), json.dumps(m.group(1)), json.dumps(m.group(2) or "")))
            html, k = re.subn(r"(<meta charset=[^>]*>)", lambda x: x.group(1) + js, html, count=1, flags=re.I)
            moved += k
        else:
            # Early in the head and inline, so a visit counts before the rest of the page has downloaded.
            tag = "<script>window.__PH=%s;\n%s</script>\n" % (json.dumps(dict(cfg, home="" if os.path.relpath(p, dist) == "index.html" else pre + "index.html")), track)
            html, k = re.subn(r"(<meta charset=[^>]*>)", lambda x: x.group(1) + "\n" + tag, html, count=1, flags=re.I)
            n += k
        if not k:
            sys.exit("no <meta charset> to anchor tracking in " + p)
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
print(f"built {n} tracked pages and {moved} forwarding pages into {dist}")
