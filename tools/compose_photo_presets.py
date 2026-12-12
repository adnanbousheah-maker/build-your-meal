"""Pre-compose the seed preset burgers from the photo pack, one image each.

A burger drawn from the photo pack is a stack of ~10 transparent photos; on the
menu that is ~30 downloads before the page settles. The seed presets never
change unless the restaurant edits them, so each one (and the hero on its
board) is composed once here, with the exact geometry the app uses
(stackGeometry in src/engine/stack.ts), at 240 and 480 px wide.

Writes assets/packs/photo/presets/<name>-{240,480}.webp and
src/components/pack/photo-shots.json (layer keys joined by "|" -> file base).
Run after changing the photo pack or a seed preset:

    python3 tools/compose_photo_presets.py
"""
import json
import os

from PIL import Image

PACK = "assets/packs/photo"
SEED = "data/seed/demo-restaurant.json"
OUT_JSON = "src/components/pack/photo-shots.json"
WIDTHS = (240, 480)


def geometry(metas):
    """Same as stackGeometry(): placements (bottom), minBottom, maxTop."""
    level, min_bottom, max_top, bottoms = 0, 0, 0, []
    for m in metas:
        bottom = level - (m["height"] - m["base"])
        min_bottom = min(min_bottom, bottom)
        max_top = max(max_top, bottom + m["height"])
        level += m["stack_height"]
        bottoms.append(bottom)
    return bottoms, min_bottom, max_top


def compose(manifest, keys, width):
    metas = [manifest["burger"][k] for k in keys]
    bottoms, min_bottom, max_top = geometry(metas)
    s = width / manifest["canvas_width"]
    canvas = Image.new("RGBA", (width, round((max_top - min_bottom) * s)), (0, 0, 0, 0))
    for m, bottom in zip(metas, bottoms):
        layer = Image.open(os.path.join(PACK, m["file"])).convert("RGBA")
        h = round(m["height"] * s)
        layer = layer.resize((width, h), Image.LANCZOS)
        top = round((max_top - (bottom + m["height"])) * s)
        canvas.alpha_composite(layer, (0, top))
    return canvas


def main():
    manifest = json.load(open(f"{PACK}/manifest.json", encoding="utf-8"))
    seed = json.load(open(SEED, encoding="utf-8"))
    builder = next(b for b in seed["builders"] if b["kind"] == "stack")
    stage = builder.get("stage_asset")
    presets = [p for p in seed["presets"] if p["builder"] == builder["key"]]
    hero = next((p for p in presets if p.get("badge")), presets[0])
    jobs = [(p["key"], list(p["layers"])) for p in presets]
    if stage:
        jobs.append((f"{hero['key']}-{stage}", [stage, *hero["layers"]]))
    os.makedirs(f"{PACK}/presets", exist_ok=True)
    shots = {}
    for name, keys in jobs:
        for w in WIDTHS:
            compose(manifest, keys, w).save(f"{PACK}/presets/{name}-{w}.webp", "WEBP", quality=80, method=6)
        shots["|".join(keys)] = f"presets/{name}"
        print(name, len(keys), "layers")
    out = {"pack": manifest["pack_id"], "widths": list(WIDTHS), "shots": shots}
    with open(OUT_JSON, "w", encoding="utf-8") as fh:
        json.dump(out, fh, indent=2)
        fh.write("\n")


if __name__ == "__main__":
    main()
