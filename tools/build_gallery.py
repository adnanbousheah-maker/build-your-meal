import json, sys, os
pack = sys.argv[1]; out = sys.argv[2]; base = os.path.dirname(os.path.abspath(__file__)) + "/../animations"
m = json.load(open(f"{pack}/manifest.json"))
svgs = {}
for g in ("burger", "drink"):
    for k, e in m[g].items():
        svgs[k] = open(f"{pack}/{e['file']}").read()
t = open(f"{base}/gallery.template.html").read()
t = (t.replace("__CSS__", open(f"{base}/animations.css").read())
      .replace("__JS__", open(f"{base}/animations.js").read())
      .replace("__PACK__", json.dumps(m, ensure_ascii=False))
      .replace("__SVGS__", json.dumps(svgs, ensure_ascii=False)))
open(out, "w").write(t); print(out, len(t)//1024, "KB")
