"""Build the 'photo' burger asset pack from AI-generated photos.

Input: raw photos (one ingredient per image, side view, flat background) in a
folder (the committed sources are in tools/photo_src/),
named <asset_key>.png or .jpg. Output: assets/packs/photo with transparent
WebP layers (800 px wide = 2x canvas_width 400, plus a 400 px copy in
burger/sm/ for small pictures) and a manifest that follows the pack contract
(assets/README.md): height, base and stack_height measured from the cut-out
itself. The manifest says "style": "photo", so the app shows these photos
everywhere instead of the 3D models.

Any key without a photo falls back to the studio pack's SVG (copied as is,
same geometry), so the pack is always complete.

    python3 tools/process_photo_pack.py <raw_dir> [assets/packs/photo]
"""
import json
import os
import shutil
import sys

import numpy as np
from PIL import Image, ImageFilter

RAW = sys.argv[1]
OUT = sys.argv[2] if len(sys.argv) > 2 else "assets/packs/photo"
STUDIO = "assets/packs/studio"
PX = 800  # output width in px
SCALE = PX / 400  # px per canvas unit

# Subject width as a fraction of the canvas, per category.
WIDTH = {"bun_top": 0.98, "bun_bottom": 0.98, "protein": 0.94, "cheese": 0.96, "veg": 0.92,
         "sauce": 0.92, "extra": 0.92, "stage": 1.0}
WIDTH_KEY = {"lettuce": 0.98}
# How much of a layer's visible body the next layer sits on (the rest is covered by
# the layer above). Thin, soft layers (sauce, cheese, leaves) nestle in; a patty doesn't.
STACK = {"protein": 0.84, "cheese": 0.4, "veg": 0.58, "sauce": 0.3, "extra": 0.6}


def key_background(img: Image.Image, tol: float) -> np.ndarray:
    """Alpha mask (0..1) of the subject: flood-fill the flat background from the border."""
    rgb = np.asarray(img.convert("RGB")).astype(np.float32)
    h, w, _ = rgb.shape
    border = np.concatenate([rgb[0], rgb[-1], rgb[:, 0], rgb[:, -1]])
    bg = np.median(border, axis=0)
    dist = np.sqrt(((rgb - bg) ** 2).sum(axis=2))
    near = dist < tol
    if bg.mean() > 200:
        # White sweep: soft grey contact shadows are background too (bright and unsaturated).
        spread = rgb.max(axis=2) - rgb.min(axis=2)
        near |= (rgb.min(axis=2) > 196) & (spread < 16)
    # Flood fill from every border pixel that is near the bg colour (BFS on a boolean grid).
    seen = np.zeros((h, w), bool)
    stack = [(y, x) for x in range(w) for y in (0, h - 1) if near[y, x]]
    stack += [(y, x) for y in range(h) for x in (0, w - 1) if near[y, x]]
    for y, x in stack:
        seen[y, x] = True
    while stack:
        y, x = stack.pop()
        for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
            if 0 <= ny < h and 0 <= nx < w and not seen[ny, nx] and near[ny, nx]:
                seen[ny, nx] = True
                stack.append((ny, nx))
    subject = ~seen
    # Keep the largest connected blob (plus anything touching it) and drop specks.
    subject = largest_component(subject)
    mask = Image.fromarray((subject * 255).astype(np.uint8))
    mask = mask.filter(ImageFilter.MinFilter(3))  # erode 1 px (kills the bg fringe)
    mask = mask.filter(ImageFilter.GaussianBlur(1.5))  # feather
    alpha = np.asarray(mask).astype(np.float32) / 255
    # Soft edge: pixels close to the bg colour fade a little more.
    edge = np.clip(dist / (tol * 2.2), 0, 1)
    return np.minimum(alpha, np.maximum(edge, (alpha > 0.98)))


def largest_component(mask: np.ndarray) -> np.ndarray:
    h, w = mask.shape
    labels = np.zeros((h, w), np.int32)
    sizes = [0]
    cur = 0
    ys, xs = np.nonzero(mask)
    for y0, x0 in zip(ys, xs):
        if labels[y0, x0]:
            continue
        cur += 1
        n = 0
        stack = [(y0, x0)]
        labels[y0, x0] = cur
        while stack:
            y, x = stack.pop()
            n += 1
            for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
                if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not labels[ny, nx]:
                    labels[ny, nx] = cur
                    stack.append((ny, nx))
        sizes.append(n)
    if cur == 0:
        return mask
    biggest = int(np.argmax(sizes))
    keep = {biggest} | {i for i, s in enumerate(sizes) if i and s > 0.02 * sizes[biggest]}
    return np.isin(labels, list(keep))


def tilt_degrees(alpha: np.ndarray) -> float:
    """Tilt of the subject from the slope of its top and bottom edges (middle 70%)."""
    cols = np.nonzero((alpha > 0.5).any(axis=0))[0]
    x0, x1 = cols.min(), cols.max()
    xs, tops, bots = [], [], []
    for x in range(int(x0 + 0.15 * (x1 - x0)), int(x1 - 0.15 * (x1 - x0)), 4):
        ys = np.nonzero(alpha[:, x] > 0.5)[0]
        if len(ys):
            xs.append(x), tops.append(ys.min()), bots.append(ys.max())
    if len(xs) < 10:
        return 0.0
    k = (np.polyfit(xs, tops, 1)[0] + np.polyfit(xs, bots, 1)[0]) / 2
    return float(np.degrees(np.arctan(k)))


def process(key: str, path: str, category: str, tol: float):
    img = Image.open(path).convert("RGB")
    # Work at a manageable size for the flood fill.
    if img.width > 1400:
        img = img.resize((1400, round(img.height * 1400 / img.width)), Image.LANCZOS)
    alpha = key_background(img, tol)
    # Level a slightly tilted subject (straight side view is the pack contract).
    tilt = tilt_degrees(alpha)
    if 0.6 < abs(tilt) < 8:
        a = np.asarray(img)
        bg = tuple(int(v) for v in np.median(np.concatenate([a[0], a[-1], a[:, 0], a[:, -1]]), axis=0))
        img = img.rotate(tilt, resample=Image.BICUBIC, expand=True, fillcolor=bg)
        alpha = key_background(img, tol)
        print(f"  {key}: levelled {tilt:.1f}°")
    rgb = np.asarray(img).astype(np.int16)
    if np.median(np.concatenate([rgb[0], rgb[-1]]), axis=0).mean() > 200:
        # Grey contact shadow / reflection right under the subject (white sweep only).
        ys = np.nonzero((alpha > 0.5).any(axis=1))[0]
        if len(ys):
            y0 = ys.max() - int((ys.max() - ys.min()) * 0.15)
            spread = rgb.max(axis=2) - rgb.min(axis=2)
            grey = (spread < 14) & (rgb.min(axis=2) > 110)
            grey[:y0] = False
            # Only grey that touches the outside (grow the transparent area into it),
            # so pale crumb or cheese inside the subject is never punched through.
            clear = alpha < 0.5
            for _ in range(40):
                grown = np.asarray(Image.fromarray(clear.astype(np.uint8) * 255).filter(ImageFilter.MaxFilter(3))) > 0
                nxt = clear | (grown & grey)
                if (nxt == clear).all():
                    break
                clear = nxt
            alpha = np.where(clear & grey, 0, alpha)
    rgba = np.dstack([np.asarray(img), (alpha * 255).astype(np.uint8)])
    cut = Image.fromarray(rgba, "RGBA")
    ys, xs = np.nonzero(alpha > 0.08)
    cut = cut.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
    frac = WIDTH_KEY.get(key, WIDTH.get(category, 0.92))
    target_w = round(PX * frac)
    target_h = max(1, round(cut.height * target_w / cut.width))
    cut = cut.resize((target_w, target_h), Image.LANCZOS)
    pad = 4
    canvas = Image.new("RGBA", (PX, target_h + 2 * pad), (0, 0, 0, 0))
    canvas.paste(cut, ((PX - target_w) // 2, pad), cut)
    # Make the height even so canvas units are whole numbers.
    if canvas.height % 2:
        c2 = Image.new("RGBA", (PX, canvas.height + 1), (0, 0, 0, 0))
        c2.paste(canvas, (0, 0))
        canvas = c2
    return canvas


def geometry(canvas: Image.Image, category: str):
    a = np.asarray(canvas)[:, :, 3] > 128
    cov = a.sum(axis=1).astype(np.float32)
    body = np.nonzero(cov >= 0.55 * cov.max())[0]
    top, bottom = int(body.min()), int(body.max()) + 1
    h = canvas.height
    thick = bottom - top
    if category == "stage":
        base, stack = round(h * 0.8), round(h * 0.55)
    elif category == "bun_top":
        base, stack = bottom, thick
    elif category == "bun_bottom":
        base, stack = bottom, round(thick * 0.9)
    else:
        base, stack = bottom, max(8, round(thick * STACK.get(category, 0.7)))
    u = lambda px: round(px / SCALE)  # noqa: E731
    return {"height": u(h), "base": min(u(base), u(h)), "stack_height": min(u(stack), u(base))}


def main():
    studio = json.load(open(f"{STUDIO}/manifest.json", encoding="utf-8"))
    os.makedirs(f"{OUT}/burger/sm", exist_ok=True)
    tol_dark = {"cheese_mozzarella", "cheese_swiss", "sauce_mayo", "sauce_garlic", "onion", "egg", "cheese_halloumi"}
    manifest = {
        "pack_id": "photo",
        "name": {"ar": "صور واقعية", "en": "Photo"},
        "version": 2,
        "style": "photo",
        "license": "AI-generated for this project with Google Gemini (Nano Banana) via Composio; "
        "mozzarella is the cheddar photo recoloured. Free to use in this app. "
        "Keys without a photo use the studio pack's original SVG.",
        "canvas_width": 400,
        "light": "top-left",
        "burger": {},
        "drink": {},
    }
    photos = []
    for key, meta in studio["burger"].items():
        raw = next((p for p in (os.path.join(RAW, f"{key}.{ext}") for ext in ("png", "jpg")) if os.path.exists(p)), "")
        entry = {"name": meta["name"], "category": meta["category"]}
        if raw:
            tol = 26 if key in tol_dark else 30
            canvas = process(key, raw, meta["category"], tol)
            canvas.save(f"{OUT}/burger/{key}.webp", "WEBP", quality=82, method=6)
            # Half-size copy for small pictures (cards, menu, thumbnails): exactly 1/2.
            small = canvas.resize((PX // 2, canvas.height // 2), Image.LANCZOS)
            small.save(f"{OUT}/burger/sm/{key}.webp", "WEBP", quality=80, method=6)
            entry = {"file": f"burger/{key}.webp", "file_sm": f"burger/sm/{key}.webp",
                     **geometry(canvas, meta["category"]), **entry}
            photos.append(key)
        else:
            src = f"{STUDIO}/{meta['file']}"
            shutil.copy(src, f"{OUT}/burger/{os.path.basename(src)}")
            entry = {"file": meta["file"], "height": meta["height"], "base": meta["base"],
                     "stack_height": meta["stack_height"], **entry}
        manifest["burger"][key] = entry
    with open(f"{OUT}/manifest.json", "w", encoding="utf-8") as fh:
        json.dump(manifest, fh, ensure_ascii=False, indent=2)
    print(f"photo pack: {len(photos)} photos, {len(manifest['burger']) - len(photos)} studio SVG fallbacks")
    for k in photos:
        print(" ", k, manifest["burger"][k])


if __name__ == "__main__":
    main()
