"""Compare the artifact's current file list with manifest.json.
Usage: python3 -I tools/diff.py <repo_root> <list_files.json>
Prints the paths to download, the paths to remove, and writes manifest.next.json."""
import json, os, sys
root, lf = sys.argv[1], sys.argv[2]
man = json.load(open(os.path.join(root, "manifest.json")))
cur = json.load(open(lf))
new = {f["path"]: f["sha256"] for f in cur["files"] if f.get("sha256")}
old = man["files"]
get = sorted(p for p, h in new.items() if old.get(p) != h)
drop = sorted(p for p in old if p not in new)
json.dump({"artifact": man["artifact"], "version": cur["version"], "files": new},
          open(os.path.join(root, "manifest.next.json"), "w"), indent=1)
print(json.dumps({"version": cur["version"], "download": get, "remove": drop}, indent=1))
